/**
 * content.js - Runs in the ISOLATED extension context on twitter.com and x.com.
 * Extracts profile metadata (handle, user ID, high-resolution avatar URL)
 * and bridges communication between inject.js (MAIN world) and the background service worker.
 */

(function () {
  'use strict';

  const ext = globalThis.browser || globalThis.chrome;

  // Inject inject.js into page MAIN world via web_accessible_resources (CSP-safe in Firefox 115+)
  function injectPageScript() {
    try {
      if (document.getElementById('__xdow_inject_script__')) return;
      const script = document.createElement('script');
      script.id = '__xdow_inject_script__';
      script.src = ext.runtime.getURL('inject.js');
      script.async = false;
      script.onload = () => {
        try { script.remove(); } catch (e) {}
      };
      (document.head || document.documentElement).appendChild(script);
    } catch (e) {}
  }

  injectPageScript();

  // Excluded system paths on Twitter/X that are not user profiles
  const EXCLUDED_PATHS = new Set([
    'home',
    'explore',
    'notifications',
    'messages',
    'settings',
    'i',
    'compose',
    'search',
    'login',
    'signup',
    'tos',
    'privacy',
    'logout',
    'hashtag',
    'lists',
    'bookmarks',
    'verified-choose'
  ]);

  /**
   * Extracts the screen name (handle) from the current URL path.
   */
  function extractProfileHandle() {
    const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '');
    if (!pathname) return null;

    const parts = pathname.split('/');
    const firstSegment = parts[0];

    if (!firstSegment || EXCLUDED_PATHS.has(firstSegment.toLowerCase())) {
      return null;
    }

    if (/^[a-zA-Z0-9_]{1,15}$/.test(firstSegment)) {
      return firstSegment;
    }

    return null;
  }

  /**
   * Upgrades avatar URLs from _normal, _bigger, _mini, _200x200 to _400x400 high resolution.
   */
  function upgradeAvatarUrl(url) {
    if (!url || typeof url !== 'string') return null;
    // Replace size indicator with _400x400 for crisp high-res quality
    return url.replace(/_(normal|bigger|mini|200x200)(\.[a-z0-9]+)(\?.*)?$/i, '_400x400$2$3');
  }

  /**
   * Dynamic High-Resolution Profile Picture Extractor from DOM:
   * 1. meta[property="og:image"]
   * 2. Header avatar link (a[href$="/photo"] img)
   * 3. data-testid="UserAvatar-Container" or data-testid*="UserAvatar" img
   * 4. JSON-LD structured data
   * 5. Fallback: Any pbs.twimg.com/profile_images image in primaryColumn or document
   */
  function extractAvatarUrlFromDOM() {
    // Strategy 1: OpenGraph meta tag (usually points to high-res profile photo on user pages)
    const ogImage = document.querySelector('meta[property="og:image"]');
    if (ogImage) {
      const content = ogImage.getAttribute('content');
      if (content && content.includes('profile_images')) {
        return upgradeAvatarUrl(content);
      }
    }

    // Strategy 2: Profile photo link element on user profile header
    const profileLinkImg = document.querySelector('a[href$="/photo"] img[src*="profile_images"]');
    if (profileLinkImg && profileLinkImg.src) {
      return upgradeAvatarUrl(profileLinkImg.src);
    }

    // Strategy 3: UserAvatar testid container
    const avatarTestIdImg = document.querySelector('[data-testid*="UserAvatar"] img[src*="profile_images"]');
    if (avatarTestIdImg && avatarTestIdImg.src) {
      return upgradeAvatarUrl(avatarTestIdImg.src);
    }

    // Strategy 4: Profile header image inside primary column
    const primaryImg = document.querySelector('div[data-testid="primaryColumn"] img[src*="profile_images"]');
    if (primaryImg && primaryImg.src) {
      return upgradeAvatarUrl(primaryImg.src);
    }

    // Strategy 5: JSON-LD Structured Data
    try {
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (const script of scripts) {
        if (!script.textContent) continue;
        const data = JSON.parse(script.textContent);
        const cand =
          data.image?.contentUrl ||
          data.image?.thumbnailUrl ||
          (typeof data.image === 'string' ? data.image : null);

        if (cand && cand.includes('profile_images')) {
          return upgradeAvatarUrl(cand);
        }
      }
    } catch (e) {}

    // Strategy 6: Fallback OpenGraph even if it doesn't contain 'profile_images'
    if (ogImage) {
      const content = ogImage.getAttribute('content');
      if (content && content.startsWith('http') && !content.includes('abs.twimg.com/responsive-web')) {
        return content;
      }
    }

    // Strategy 7: Any profile image on page
    const anyAvatar = document.querySelector('img[src*="pbs.twimg.com/profile_images"]');
    if (anyAvatar && anyAvatar.src) {
      return upgradeAvatarUrl(anyAvatar.src);
    }

    return null;
  }

  /**
   * Primary Method: Instant DOM Extraction of Logged-in User's Avatar.
   * Extracts avatar from the sidebar account switcher or navigation on x.com / twitter.com.
   */
  function extractLoggedInUserAvatarFromDOM() {
    const selectors = [
      '[data-testid="SideNav_AccountSwitcher_Button"] img[src*="pbs.twimg.com/profile_images"]',
      '[data-testid="SideNav_AccountSwitcher_Button"] img',
      '[data-testid*="AccountSwitcher"] img[src*="pbs.twimg.com/profile_images"]',
      '[data-testid*="AccountSwitcher"] img',
      '[aria-label*="Account menu" i] img[src*="pbs.twimg.com/profile_images"]',
      'header nav a[href*="/"] img[src*="pbs.twimg.com/profile_images"]',
      'nav[role="navigation"] [role="button"] img[src*="pbs.twimg.com/profile_images"]'
    ];

    for (const sel of selectors) {
      const img = document.querySelector(sel);
      if (img && img.src && !img.src.includes('default_profile')) {
        return upgradeAvatarUrl(img.src);
      }
    }

    return null;
  }

  /**
   * User ID (rest_id) extraction from DOM:
   * 1. Follow/Unfollow button testid: data-testid="<userId>-follow"
   * 2. UserActions button testid: data-testid="<userId>-userActions"
   * 3. JSON-LD structured data schema
   * 4. Meta tags (al:android:url, al:ios:url, twitter:user_id)
   * 5. Intent links (/intent/user?user_id=...)
   */
  function extractUserIdFromDOM() {
    // 1. Follow / Unfollow buttons
    const followBtn = document.querySelector('[data-testid$="-follow"], [data-testid$="-unfollow"]');
    if (followBtn) {
      const testId = followBtn.getAttribute('data-testid');
      const match = testId.match(/^(\d+)-(un)?follow$/);
      if (match && match[1]) return match[1];
    }

    // 2. User Actions menu button
    const userActionBtn = document.querySelector('[data-testid$="-userActions"]');
    if (userActionBtn) {
      const match = userActionBtn.getAttribute('data-testid').match(/^(\d+)-userActions$/);
      if (match && match[1]) return match[1];
    }

    // 3. JSON-LD schema
    try {
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (const script of scripts) {
        if (!script.textContent) continue;
        const data = JSON.parse(script.textContent);
        const cand =
          data.identifier ||
          data.author?.identifier ||
          data.mainEntity?.identifier ||
          data.user_id;

        if (cand && /^\d+$/.test(String(cand))) return String(cand);
      }
    } catch (e) {}

    // 4. Meta tags
    const metaTags = document.querySelectorAll(
      'meta[content*="twitter://user?id="], meta[content*="&id="], meta[name="twitter:user_id"], meta[property="twitter:user_id"]'
    );
    for (const meta of metaTags) {
      const content = meta.getAttribute('content') || '';
      const match = content.match(/id=(\d+)/) || content.match(/^(\d+)$/);
      if (match && match[1]) return match[1];
    }

    // 5. Intent links
    const intentLink = document.querySelector('a[href*="/intent/user?user_id="]');
    if (intentLink) {
      const match = intentLink.href.match(/user_id=(\d+)/);
      if (match && match[1]) return match[1];
    }

    return null;
  }

  // Cache of users intercepted from GraphQL responses by inject.js
  const interceptedUsers = {};

  function getProfileContext() {
    const handle = extractProfileHandle();
    const cachedUser = handle ? interceptedUsers[handle.toLowerCase()] : null;
    const userId = extractUserIdFromDOM() || cachedUser?.userId || null;
    const avatarUrl = extractAvatarUrlFromDOM() || (cachedUser?.avatarUrl ? upgradeAvatarUrl(cachedUser.avatarUrl) : null);
    const loggedInAvatarUrl = extractLoggedInUserAvatarFromDOM();

    // Cache logged-in avatar if found
    if (loggedInAvatarUrl) {
      try {
        Promise.resolve(ext.storage.local.set({ cachedMyAvatar: loggedInAvatarUrl })).catch(() => {});
      } catch (e) {}
    }

    return {
      isProfile: Boolean(handle),
      handle: handle,
      userId: userId,
      avatarUrl: avatarUrl,
      loggedInAvatarUrl: loggedInAvatarUrl,
      url: window.location.href
    };
  }

  // Forward intercepted queries and resolved users from inject.js to background
  window.addEventListener('message', (event) => {
    if (
      event.source === window &&
      event.data &&
      event.data.source === 'TWITTER_IMAGE_DOWNLOADER_INJECT'
    ) {
      const payload = event.data.data;
      if (payload) {
        if (payload.resolvedUsers && typeof payload.resolvedUsers === 'object') {
          Object.assign(interceptedUsers, payload.resolvedUsers);
        }
        try {
          Promise.resolve(
            ext.runtime.sendMessage({
              action: 'STORE_INTERCEPTED_CREDENTIALS',
              payload: {
                bearerToken: payload.bearerToken,
                queryIds: payload.queryIds,
                features: payload.features,
                resolvedUsers: payload.resolvedUsers
              }
            })
          ).catch(() => {});
        } catch (e) {}
      }
    }
  });

  // Handle messages from popup
  ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'GET_PAGE_INFO') {
      sendResponse(getProfileContext());
      return true;
    }
    if (message.action === 'GET_LOGGED_IN_USER_DOM') {
      const loggedInAvatarUrl = extractLoggedInUserAvatarFromDOM();
      if (loggedInAvatarUrl) {
        try {
          Promise.resolve(ext.storage.local.set({ cachedMyAvatar: loggedInAvatarUrl })).catch(() => {});
        } catch (e) {}
      }
      sendResponse({ loggedInAvatarUrl: loggedInAvatarUrl });
      return true;
    }
  });

  // Try caching logged-in avatar once DOM is ready (content.js runs at document_start)
  function cacheInitialAvatarAndRequest() {
    try {
      const initialAvatar = extractLoggedInUserAvatarFromDOM();
      if (initialAvatar) {
        Promise.resolve(ext.storage.local.set({ cachedMyAvatar: initialAvatar })).catch(() => {});
      }
    } catch (e) {}

    window.postMessage(
      {
        source: 'TWITTER_IMAGE_DOWNLOADER_CONTENT',
        action: 'REQUEST_CREDENTIALS_AND_QUERIES'
      },
      '*'
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', cacheInitialAvatarAndRequest, { once: true });
  } else {
    cacheInitialAvatarAndRequest();
  }

  // ============================================================================
  // IDM-Style Floating Download Button for Tweet Images & Videos (Strict No-GIF)
  // Styles are loaded via CSP-safe content.css registered in manifest.json
  // ============================================================================
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function createSvgIcon(kind) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    if (kind === 'done') {
      const poly = document.createElementNS(SVG_NS, 'polyline');
      poly.setAttribute('points', '20 6 9 17 4 12');
      svg.appendChild(poly);
      return svg;
    }

    if (kind === 'error') {
      const line1 = document.createElementNS(SVG_NS, 'line');
      line1.setAttribute('x1', '12');
      line1.setAttribute('y1', '7');
      line1.setAttribute('x2', '12');
      line1.setAttribute('y2', '13');
      const dot = document.createElementNS(SVG_NS, 'line');
      dot.setAttribute('x1', '12');
      dot.setAttribute('y1', '17');
      dot.setAttribute('x2', '12.01');
      dot.setAttribute('y2', '17');
      svg.appendChild(line1);
      svg.appendChild(dot);
      return svg;
    }

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4');
    const poly = document.createElementNS(SVG_NS, 'polyline');
    poly.setAttribute('points', '7 10 12 15 17 10');
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', '12');
    line.setAttribute('y1', '15');
    line.setAttribute('x2', '12');
    line.setAttribute('y2', '3');
    svg.appendChild(path);
    svg.appendChild(poly);
    svg.appendChild(line);
    return svg;
  }

  function setButtonState(btn, state, tooltip) {
    btn.setAttribute('data-state', state);
    if (tooltip) btn.title = tooltip;
    if (state === 'loading') {
      const spinner = document.createElement('span');
      spinner.className = 'xdow-dl-spinner';
      btn.replaceChildren(spinner);
    } else if (state === 'done') {
      btn.replaceChildren(createSvgIcon('done'));
    } else if (state === 'error') {
      btn.replaceChildren(createSvgIcon('error'));
    } else {
      btn.replaceChildren(createSvgIcon('download'));
    }
  }

  /**
   * Reliably detects Twitter GIF containers so they are strictly excluded.
   */
  function isGifMedia(el, host) {
    const scope =
      el.closest?.('[data-testid="videoComponent"]') ||
      el.closest?.('[data-testid="videoPlayer"]') ||
      el.closest?.('[data-testid="tweetPhoto"]') ||
      host ||
      el;

    if (el.tagName === 'VIDEO') {
      const poster = el.getAttribute('poster') || el.poster || '';
      const src = el.getAttribute('src') || el.currentSrc || '';
      if (poster.includes('tweet_video') || src.includes('tweet_video')) return true;
      for (const s of el.querySelectorAll('source')) {
        if ((s.getAttribute('src') || '').includes('tweet_video')) return true;
      }
    }

    if (scope && scope.querySelector) {
      if (scope.querySelector('[aria-label*="GIF" i]')) return true;

      for (const span of scope.querySelectorAll('span')) {
        if (span.textContent && span.textContent.trim().toUpperCase() === 'GIF') {
          return true;
        }
      }

      for (const v of scope.querySelectorAll('video')) {
        const poster = v.getAttribute('poster') || v.poster || '';
        const src = v.getAttribute('src') || v.currentSrc || '';
        if (poster.includes('tweet_video') || src.includes('tweet_video')) return true;
        for (const s of v.querySelectorAll('source')) {
          if ((s.getAttribute('src') || '').includes('tweet_video')) return true;
        }
      }

      for (const img of scope.querySelectorAll('img')) {
        const s = img.getAttribute('src') || img.src || '';
        if (s.includes('tweet_video_thumb')) return true;
      }
    }

    return false;
  }

  /**
   * Extracts { username, tweetId } from the closest article or current /status/ URL.
   */
  function extractTweetMeta(el) {
    const article = el.closest?.('article');
    if (article) {
      const timeLink = article.querySelector('a[href*="/status/"] time')?.closest('a');
      const candidates = timeLink
        ? [timeLink, ...article.querySelectorAll('a[href*="/status/"]')]
        : Array.from(article.querySelectorAll('a[href*="/status/"]'));

      for (const link of candidates) {
        const href = link.getAttribute('href') || '';
        const match = href.match(/^\/([^/]+)\/status\/(\d+)/);
        if (match) {
          return { username: match[1], tweetId: match[2] };
        }
      }
    }

    const pathMatch = window.location.pathname.match(/^\/([^/]+)\/status\/(\d+)/);
    if (pathMatch) {
      return { username: pathMatch[1], tweetId: pathMatch[2] };
    }

    return { username: extractProfileHandle() || 'x_media', tweetId: null };
  }

  async function sendSingleDownloadMessage(payload) {
    try {
      const res = await ext.runtime.sendMessage(payload);
      return res || { ok: false, error: 'No response from background.' };
    } catch (err) {
      return { ok: false, error: err?.message || 'Extension message failed.' };
    }
  }

  const injectedHosts = new WeakSet();

  function attachFloatingButton(host, mediaEl, mediaType) {
    if (!host || !mediaEl) return false;
    if (injectedHosts.has(host) || host.querySelector(':scope > .xdow-dl-btn')) return false;
    if (host.closest('[data-testid="card.wrapper"]')) return false;
    if (isGifMedia(mediaEl, host)) return false;

    if (mediaType === 'video') {
      if (host.querySelector('.xdow-dl-btn')) return false;
      const parentBtn = host.parentElement?.closest?.('[data-testid="videoPlayer"], [data-testid="videoComponent"]');
      if (parentBtn && parentBtn !== host && parentBtn.querySelector(':scope > .xdow-dl-btn')) {
        return false;
      }
    }

    const computedPos = window.getComputedStyle(host).position;
    if (computedPos === 'static') {
      host.style.position = 'relative';
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'xdow-dl-btn';
    btn.setAttribute('data-state', 'idle');
    btn.setAttribute('aria-label', mediaType === 'video' ? 'Download video (XDow)' : 'Download image (XDow)');
    btn.title = mediaType === 'video' ? 'Download video (XDow)' : 'Download original image (XDow)';
    btn.appendChild(createSvgIcon('download'));

    const blockNav = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    btn.addEventListener('pointerdown', blockNav);
    btn.addEventListener('mousedown', blockNav);

    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();

      if (btn.getAttribute('data-state') === 'loading') return;

      if (isGifMedia(mediaEl, host)) {
        btn.remove();
        injectedHosts.delete(host);
        return;
      }

      const meta = extractTweetMeta(host);
      const article = host.closest('article');
      let mediaIndex = 1;
      let payload;

      if (mediaType === 'image') {
        const photoUrl = mediaEl.src || mediaEl.getAttribute('src');
        if (!photoUrl || !photoUrl.includes('pbs.twimg.com/media/')) {
          setButtonState(btn, 'error', 'Image source not found');
          setTimeout(() => setButtonState(btn, 'idle', 'Download original image (XDow)'), 2500);
          return;
        }
        if (article) {
          const allImgs = Array.from(article.querySelectorAll('img[src*="pbs.twimg.com/media/"]'));
          const foundIdx = allImgs.indexOf(mediaEl);
          if (foundIdx >= 0) mediaIndex = foundIdx + 1;
        }
        payload = {
          action: 'DOWNLOAD_SINGLE_MEDIA',
          mediaType: 'image',
          url: photoUrl,
          username: meta.username,
          tweetId: meta.tweetId,
          mediaIndex
        };
      } else {
        if (!meta.tweetId) {
          setButtonState(btn, 'error', 'Could not locate tweet ID');
          setTimeout(() => setButtonState(btn, 'idle', 'Download video (XDow)'), 2500);
          return;
        }
        if (article) {
          const allVideos = Array.from(article.querySelectorAll('video')).filter(
            (v) => !isGifMedia(v, v.parentElement)
          );
          const foundIdx = allVideos.indexOf(mediaEl);
          if (foundIdx >= 0) mediaIndex = foundIdx + 1;
        }
        payload = {
          action: 'DOWNLOAD_SINGLE_MEDIA',
          mediaType: 'video',
          username: meta.username,
          tweetId: meta.tweetId,
          mediaIndex
        };
      }

      setButtonState(btn, 'loading', 'Downloading...');
      const res = await sendSingleDownloadMessage(payload);

      if (res && res.ok) {
        setButtonState(btn, 'done', res.filename ? `Saved: ${res.filename}` : 'Downloaded');
        setTimeout(() => {
          setButtonState(
            btn,
            'idle',
            mediaType === 'video' ? 'Download video (XDow)' : 'Download original image (XDow)'
          );
        }, 1500);
      } else {
        setButtonState(btn, 'error', res?.error || 'Download failed');
        setTimeout(() => {
          setButtonState(
            btn,
            'idle',
            mediaType === 'video' ? 'Download video (XDow)' : 'Download original image (XDow)'
          );
        }, 2500);
      }
    });

    host.appendChild(btn);
    injectedHosts.add(host);
    return true;
  }

  let lastLoggedButtonCount = -1;

  function scanMedia() {
    if (!document.body) return;

    // 1. Videos: query all <video> elements directly (+ [data-testid="videoPlayer"] fallback)
    const videos = document.querySelectorAll('video');
    for (const video of videos) {
      const host =
        video.closest('[data-testid="videoPlayer"]') ||
        video.closest('[data-testid="videoComponent"]') ||
        video.parentElement;
      if (!host) continue;
      if (isGifMedia(video, host)) continue;
      attachFloatingButton(host, video, 'video');
    }

    const videoPlayers = document.querySelectorAll('[data-testid="videoPlayer"]');
    for (const vp of videoPlayers) {
      if (injectedHosts.has(vp) || vp.querySelector(':scope > .xdow-dl-btn')) continue;
      if (isGifMedia(vp, vp)) continue;
      attachFloatingButton(vp, vp, 'video');
    }

    // 2. Photos: query all img[src*="pbs.twimg.com/media/"] directly
    const mediaImgs = document.querySelectorAll('img[src*="pbs.twimg.com/media/"]');
    for (const img of mediaImgs) {
      if (img.closest('[data-testid="card.wrapper"]')) continue;
      if (img.closest('[data-testid="Tweet-User-Avatar"]')) continue;

      const rect = img.getBoundingClientRect();
      const w = rect.width || img.naturalWidth || img.width || 0;
      const h = rect.height || img.naturalHeight || img.height || 0;
      if (w < 80 || h < 80) continue;

      const host =
        img.closest('[data-testid="tweetPhoto"]') ||
        img.closest('a[href*="/photo/"]') ||
        img.parentElement;
      if (!host) continue;
      if (host.querySelector('video')) continue;
      if (isGifMedia(img, host)) continue;

      attachFloatingButton(host, img, 'image');
    }

    const count = document.querySelectorAll('.xdow-dl-btn').length;
    if (count !== lastLoggedButtonCount) {
      lastLoggedButtonCount = count;
      console.debug('[XDow] Active media buttons:', count);
    }
  }

  let scanTimer = null;
  function scheduleMediaScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scanMedia();
    }, 150);
  }

  function initFloatingButtons() {
    if (!document.body) return;
    console.debug('[XDow] Floating media buttons initialized');
    scanMedia();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if ((m.addedNodes && m.addedNodes.length > 0) || m.type === 'attributes') {
          scheduleMediaScan();
          break;
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src']
    });

    // Lightweight periodic rescan for SPA navigation and lazy hydration
    setInterval(scanMedia, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFloatingButtons, { once: true });
  } else {
    initFloatingButtons();
  }
})();
