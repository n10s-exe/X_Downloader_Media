/**
 * background.js - Full-Featured Twitter/X Media Downloader Service Worker.
 * "X Downloader Media" - Single JSZip In-Memory Archiver.
 * Supports Profile Media Archiving and Independent Account Backup (Bookmarks & Likes).
 * Fetches original images, highest-bitrate MP4 videos, and reposts.
 * Bundles all selected media into a single JSZip instance and triggers ONE download.
 */

import JSZip from './lib/jszip.js';

// Standard Twitter Web Client Bearer token
const TWITTER_BEARER_TOKEN =
  'Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA';

// Fallback GraphQL query IDs for UserMedia
const USER_MEDIA_QUERY_IDS = [
  '7_ZP_xN3Bcq1I2QkK5yc2w',
  '2ICDjqPd81cCtonQEV2O0Q',
  'WzHNnGMd5zeekmfl9sZ-dQ',
  'k9oN9Zqj9u0J2O-o6eZ5fQ',
  'TXSp1xS1M_14-zX3Qy7B7Q',
  'A3TgGAPcr58mmBcu7ppcwA',
  'e-2pAeeG-m1vVfU2k_yq8w',
  'XicnWRbyQ3WgVYKYgsHN1Q'
];

// Fallback GraphQL query IDs for UserByScreenName
const USER_BY_SCREEN_NAME_QUERY_IDS = [
  'G3KGOASz96M-Qu0nwmGXNg',
  'sLVLhk0bGj3MVFEKTdax1w',
  'CgrrOldPft4MOIWoMlHW8w',
  'oUZZZ8nludyvTrFtFtGncQ',
  'k5vtQF5VJYZBQJDqlqICwA'
];

// Fallback GraphQL query IDs for UserByRestId
const USER_BY_REST_ID_QUERY_IDS = [
  'xc8f1g2ipSd6jhWMHXHA3A',
  '1x-tqK9gY7-yR1x4v8K4kg',
  'L2pDnd9hk445h1p6z8Qk8w',
  'Vf8si2dfv1zEjPf2D_qPrg',
  'GazOglASt9vG86c125q_oQ',
  't-BPm4KxuhGKnOOPBqq5IQ',
  'WzHNnGMd5zeekmfl9sZ-dQ'
];

// Fallback GraphQL query IDs for Bookmarks
const BOOKMARKS_QUERY_IDS = [
  't2_mK2_8i32P_rM9_yQ9vQ',
  'q_b7hQ2H27o5dG6mKsm3gA',
  'nhadxY2V6K8cE9Zg0b171Q',
  't2gA720P55B1v171Q12345',
  'X8vB_Y9Z4QvE_39wKqVj2g',
  'rvvf9z0vU5m4p0t3H-K_tw',
  'q9h4sU23eP0b_5aB2vC_zw',
  '2p_EKnY8cW5u-pT3e9Q7gA',
  'W4_79jZq9u0J2O-o6eZ5fQ'
];

// Fallback GraphQL query IDs for Likes / UserLikedTweets
const LIKES_QUERY_IDS = [
  'aeI4G1i9h_5_cQ-4uH4z_A',
  'aM_H9r0v5P2u_89_Kz1234',
  'v19y8Y6i-q0z_B5n7aB8g',
  'lIdX741F-VjP81Zk3e8K-g',
  'TXSp1xS1M_14-zX3Qy7B7Q',
  'q_b7hQ2H27o5dG6mKsm3gA',
  '2ICDjqPd81cCtonQEV2O0Q'
];

// Fallback GraphQL query IDs for single-tweet video resolution (IDM floating button)
const TWEET_RESULT_BY_REST_ID_QUERY_IDS = [
  'zAz9764BcLZOJ0JU2wrd1A',
  '0hWvDhmW8YQ-S_ib3azIrw',
  'DJS3BdhUhcaEpZ7B7irJDg',
  'oSBAzPwnB3u5R9KqxIFfmQ'
];

const TWEET_DETAIL_QUERY_IDS = [
  'nBS-WpgA6ZG0CyNHD517Sg',
  'xOhkmRac04YFZmOzU9PJHg',
  'B9_KmbkIOwb6j3hR6e0P2g',
  'VWFGpvAGkZMGRKGe3GFFnA'
];

// Required Twitter GraphQL UserMedia feature flags
const GRAPHQL_FEATURES = {
  responsive_web_graphql_exclude_directive_enabled: true,
  verified_phone_label_enabled: false,
  creator_subscriptions_tweet_preview_api_enabled: true,
  responsive_web_graphql_timeline_navigation_enabled: true,
  responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
  c9s_tweet_anatomy_moderator_badge_enabled: true,
  tweetypie_unmention_optimization_enabled: true,
  responsive_web_edit_tweet_api_enabled: true,
  graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
  view_counts_everywhere_api_enabled: true,
  longform_notetweets_consumption_enabled: true,
  responsive_web_twitter_article_tweet_consumption_enabled: true,
  tweet_awards_web_tipping_enabled: false,
  freedom_of_speech_not_reach_fetch_enabled: true,
  standardized_nudges_misinfo: true,
  tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
  rweb_video_timestamps_enabled: true,
  longform_notetweets_rich_text_read_enabled: true,
  longform_notetweets_inline_media_enabled: true,
  responsive_web_media_download_video_enabled: false,
  responsive_web_enhance_cards_enabled: false
};

// Global Job State
let jobState = {
  jobType: 'profile', // 'profile' | 'backup'
  downloadMode: 'zip', // 'zip' | 'single'
  status: 'idle', // 'idle' | 'resolving' | 'fetching' | 'buffering' | 'zipping' | 'downloading' | 'completed' | 'paused' | 'error'
  handle: '',
  twitterHandle: '',
  backupFilename: 'My_Account_Backup.zip',
  outputFilename: '',
  userId: '',
  avatarUrl: '',
  totalFound: 0,
  totalImages: 0,
  totalVideos: 0,
  totalLinks: 0,
  totalBuffered: 0,
  zipProgress: 0,
  pagesFetched: 0,
  currentCursor: null,
  recentThumbnails: [],
  errorMessage: null,
  errorCode: null,
  logMessage: 'Ready to download'
};

let abortRequested = false;
let dynamicConfig = { bearerToken: null, queryIds: {}, features: null, resolvedUsers: {} };

function createTypedError(message, code) {
  const err = new Error(message);
  err.code = code || 'UNKNOWN';
  return err;
}

function isNetworkError(err) {
  if (!err) return false;
  return (
    err instanceof TypeError ||
    /failed to fetch|networkerror|network request failed|load failed|err_internet_disconnected/i.test(
      err.message || ''
    )
  );
}

// Track active Blob URL downloads so we can revoke URLs & close offscreen doc immediately on completion
const activeBlobDownloads = new Map();

async function closeOffscreenIfIdle() {
  if (!chrome.offscreen || typeof chrome.offscreen.closeDocument !== 'function') return;
  for (const entry of activeBlobDownloads.values()) {
    if (entry.isOffscreen) return; // Still an active offscreen download
  }
  try {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    }).catch(() => []);
    if (existing.length > 0) {
      await chrome.offscreen.closeDocument();
    }
  } catch (e) {}
}

function cleanupBlobDownload(downloadId) {
  const entry = activeBlobDownloads.get(downloadId);
  if (!entry) return;
  activeBlobDownloads.delete(downloadId);
  if (entry.timer) clearTimeout(entry.timer);

  if (entry.isOffscreen) {
    if (entry.blobUrl) {
      chrome.runtime.sendMessage({
        target: 'offscreen',
        action: 'REVOKE_BLOB_URL',
        blobUrl: entry.blobUrl
      }).catch(() => {});
    }
    setTimeout(() => {
      closeOffscreenIfIdle();
    }, 500);
  } else if (entry.blobUrl) {
    try {
      URL.revokeObjectURL(entry.blobUrl);
    } catch (e) {}
  }
}

chrome.downloads.onChanged.addListener((delta) => {
  if (!delta || typeof delta.id !== 'number') return;
  if (
    delta.state &&
    (delta.state.current === 'complete' || delta.state.current === 'interrupted')
  ) {
    cleanupBlobDownload(delta.id);
  }
});

let badgeClearTimer = null;

/**
 * Derives the canonical persistent `activeJob` snapshot from `jobState`
 * so popup hydration and chrome.storage.session always have one unified schema.
 */
function buildActiveJob() {
  const phase = jobState.status || 'idle';
  let canonicalStatus = 'idle';
  let statusTextKey = jobState.jobType === 'backup' ? 'statusReadyBackup' : 'statusReady';
  let progressPercent = 0;

  switch (phase) {
    case 'resolving':
    case 'fetching':
      canonicalStatus = 'running';
      statusTextKey = jobState.jobType === 'backup' ? 'statusScanningBackup' : 'statusScanningApi';
      progressPercent = 20;
      break;
    case 'buffering':
      canonicalStatus = 'running';
      statusTextKey = 'statusBuffering';
      progressPercent = jobState.totalFound > 0
        ? Math.min(85, Math.max(15, Math.round((jobState.totalBuffered / Math.max(jobState.totalFound, 1)) * 85)))
        : 25;
      break;
    case 'zipping':
      canonicalStatus = 'packaging';
      statusTextKey = 'statusZipping';
      progressPercent = Math.min(99, Math.max(85, Math.round(85 + (jobState.zipProgress || 0) * 0.14)));
      break;
    case 'downloading':
      canonicalStatus = 'packaging';
      statusTextKey = 'statusDownloading';
      progressPercent = 95;
      break;
    case 'completed':
      canonicalStatus = 'completed';
      statusTextKey = jobState.errorCode === 'NO_MEDIA' ? 'statusNoMedia' : 'statusComplete';
      progressPercent = 100;
      break;
    case 'error':
      canonicalStatus = 'error';
      statusTextKey = 'statusError';
      progressPercent = 0;
      break;
    case 'cancelled':
      canonicalStatus = 'cancelled';
      statusTextKey = 'statusCancelled';
      progressPercent = 0;
      break;
    case 'idle':
    default:
      canonicalStatus = 'idle';
      statusTextKey = jobState.jobType === 'backup' ? 'statusReadyBackup' : 'statusReady';
      progressPercent = 0;
      break;
  }

  return {
    // Canonical v6.2.0 persistent activeJob fields
    status: canonicalStatus, // 'idle' | 'running' | 'packaging' | 'completed' | 'error' | 'cancelled'
    phase,                   // fine-grained internal phase
    mode: jobState.jobType || 'profile', // 'profile' | 'backup'
    downloadMode: jobState.downloadMode || 'zip',
    targetHandle: jobState.handle || jobState.twitterHandle || '',
    targetAvatar: jobState.avatarUrl || '',
    targetId: jobState.userId || '',
    progressPercent,
    statusTextKey,
    totalCount: jobState.totalFound || 0,
    imageCount: jobState.totalImages || 0,
    videoCount: jobState.totalVideos || 0,
    linkCount: jobState.totalLinks || 0,
    bufferedCount: jobState.totalBuffered || 0,
    bufferedPreviewUrls: jobState.recentThumbnails || [],
    outputFilename: jobState.outputFilename || '',
    // Legacy compatibility fields
    jobType: jobState.jobType || 'profile',
    handle: jobState.handle || '',
    twitterHandle: jobState.twitterHandle || '',
    backupFilename: jobState.backupFilename || 'My_Account_Backup.zip',
    userId: jobState.userId || '',
    avatarUrl: jobState.avatarUrl || '',
    totalFound: jobState.totalFound || 0,
    totalImages: jobState.totalImages || 0,
    totalVideos: jobState.totalVideos || 0,
    totalLinks: jobState.totalLinks || 0,
    totalBuffered: jobState.totalBuffered || 0,
    zipProgress: jobState.zipProgress || 0,
    recentThumbnails: jobState.recentThumbnails || [],
    errorMessage: jobState.errorMessage || null,
    errorCode: jobState.errorCode || null,
    logMessage: jobState.logMessage || ''
  };
}

/**
 * Updates the toolbar extension icon badge (monochrome #18181b bg, #ffffff text)
 * so the user can track background progress while browsing other tabs.
 */
function updateActionBadge(activeJob) {
  if (!chrome.action || typeof chrome.action.setBadgeText !== 'function') return;

  if (badgeClearTimer) {
    clearTimeout(badgeClearTimer);
    badgeClearTimer = null;
  }

  try {
    chrome.action.setBadgeBackgroundColor({ color: '#18181b' }).catch?.(() => {});
    if (typeof chrome.action.setBadgeTextColor === 'function') {
      chrome.action.setBadgeTextColor({ color: '#ffffff' }).catch?.(() => {});
    }

    if (activeJob.status === 'running' || activeJob.status === 'packaging') {
      let badgeText = '...';
      if (
        (activeJob.phase === 'buffering' || activeJob.phase === 'zipping' || activeJob.phase === 'downloading') &&
        activeJob.progressPercent > 0
      ) {
        badgeText = `${activeJob.progressPercent}%`;
      } else if (activeJob.downloadMode === 'links' && activeJob.linkCount > 0) {
        badgeText = activeJob.linkCount > 999 ? '999+' : String(activeJob.linkCount);
      } else if (activeJob.totalCount > 0) {
        badgeText = activeJob.totalCount > 999 ? '999+' : String(activeJob.totalCount);
      }
      chrome.action.setBadgeText({ text: badgeText }).catch?.(() => {});
    } else if (activeJob.status === 'completed' && activeJob.errorCode !== 'NO_MEDIA') {
      chrome.action.setBadgeText({ text: '✓' }).catch?.(() => {});
      badgeClearTimer = setTimeout(() => {
        chrome.action.setBadgeText({ text: '' }).catch?.(() => {});
        badgeClearTimer = null;
      }, 4000);
    } else {
      // Clear immediately on idle, cancelled, error, or empty results
      chrome.action.setBadgeText({ text: '' }).catch?.(() => {});
    }
  } catch (e) {}
}

let activeJob = buildActiveJob();

// Hydrate last session job state on service worker wake-up
if (chrome.storage?.session) {
  chrome.storage.session.get(['activeJob']).then((res) => {
    if (res?.activeJob && activeJob.status === 'idle') {
      const saved = res.activeJob;
      // Only hydrate terminal states on cold SW restart (a running job cannot survive a SW kill)
      if (saved.status === 'completed' || saved.status === 'error' || saved.status === 'cancelled') {
        activeJob = saved;
      }
    }
  }).catch(() => {});
}

function saveState() {
  activeJob = buildActiveJob();
  if (chrome.storage?.session) {
    chrome.storage.session.set({ activeJob }).catch(() => {});
  }
  chrome.storage.local.set({ savedJobState: activeJob }).catch?.(() => {});
}

function broadcastState(logOverride) {
  if (logOverride) jobState.logMessage = logOverride;
  saveState();
  updateActionBadge(activeJob);
  chrome.runtime.sendMessage({ action: 'JOB_PROGRESS', activeJob, state: activeJob }).catch(() => {});
}

let currentDownloadFilename = null;
let currentDownloadId = null;

/**
 * Enforces dynamic filename on all extension downloads, preventing Chromium
 * from falling back to generic "download.zip" or "download (1).zip".
 */
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  if (item.byExtensionId !== chrome.runtime.id) return;

  const isOurDownload =
    item.byExtensionId === chrome.runtime.id ||
    (currentDownloadId && item.id === currentDownloadId) ||
    (item.url && (item.url.startsWith('blob:') || item.url.startsWith('data:application/zip')));

  if (isOurDownload) {
    let desiredFilename;
    if (jobState.jobType === 'backup') {
      desiredFilename = currentDownloadFilename || jobState.backupFilename || 'My_Account_Backup.zip';
    } else {
      const handle = String(jobState.handle || jobState.twitterHandle || 'Twitter')
        .replace(/^@+/, '')
        .replace(/[^a-zA-Z0-9_]/g, '') || 'Twitter';
      desiredFilename = currentDownloadFilename || `${handle}_Media.zip`;
    }

    suggest({ filename: desiredFilename, conflictAction: 'uniquify' });
    currentDownloadFilename = null;
    return; // Synchronous return
  }

  suggest();
});

/**
 * Upgrades avatar URLs to high resolution (_400x400)
 */
function upgradeAvatarUrl(url) {
  if (!url || typeof url !== 'string') return null;
  return url.replace(/_(normal|bigger|mini|200x200)(\.[a-z0-9]+)(\?.*)?$/i, '_400x400$2$3');
}

/**
 * Extracts active session cookies (ct0, auth_token, twid) across both x.com and twitter.com,
 * keeping cookies paired with their matching origin whenever possible.
 */
async function extractSessionCookies() {
  async function readDomainCookies(domain) {
    const url = `https://${domain}`;
    let ct0 = null;
    let authToken = null;
    let twid = null;

    try {
      const [c1, c2, c3] = await Promise.all([
        chrome.cookies.get({ url, name: 'ct0' }).catch(() => null),
        chrome.cookies.get({ url, name: 'auth_token' }).catch(() => null),
        chrome.cookies.get({ url, name: 'twid' }).catch(() => null)
      ]);
      if (c1?.value) ct0 = c1.value;
      if (c2?.value) authToken = c2.value;
      if (c3?.value) twid = c3.value;
    } catch (e) {}

    if (!ct0 || !authToken || !twid) {
      try {
        const all = await chrome.cookies.getAll({ domain });
        for (const c of all) {
          if (c.name === 'ct0' && !ct0 && c.value) ct0 = c.value;
          if (c.name === 'auth_token' && !authToken && c.value) authToken = c.value;
          if (c.name === 'twid' && !twid && c.value) twid = c.value;
        }
      } catch (e) {}
    }

    return { ct0, authToken, twid, baseUrl: url };
  }

  // 1. Prefer x.com when both ct0 and auth_token are present on x.com
  const xSession = await readDomainCookies('x.com');
  if (xSession.ct0 && xSession.authToken) {
    return xSession;
  }

  // 2. Next prefer twitter.com when both ct0 and auth_token are present on twitter.com
  const twSession = await readDomainCookies('twitter.com');
  if (twSession.ct0 && twSession.authToken) {
    return twSession;
  }

  // 3. Fallback: merge whatever partial cookies exist across both domains
  return {
    ct0: xSession.ct0 || twSession.ct0 || null,
    authToken: xSession.authToken || twSession.authToken || null,
    twid: xSession.twid || twSession.twid || null,
    baseUrl: xSession.authToken || xSession.ct0 ? 'https://x.com' : 'https://twitter.com'
  };
}

function buildApiHeaders(ct0) {
  return {
    'authorization': dynamicConfig.bearerToken || TWITTER_BEARER_TOKEN,
    'x-csrf-token': ct0,
    'x-twitter-auth-type': 'OAuth2Session',
    'x-twitter-active-user': 'yes',
    'content-type': 'application/json'
  };
}

// Cache for authenticated user profile info
let cachedAuthUser = null;

/**
 * Resolves current authenticated user credentials (ID, handle, avatar).
 */
async function getAuthenticatedUser(session) {
  let userId = null;
  let screenName = null;
  let avatarUrl = null;

  // 1. Extract userId from twid cookie if present
  if (session.twid) {
    try {
      const decoded = decodeURIComponent(session.twid);
      const match = decoded.match(/u[=:]\s*(\d+)/i) || decoded.match(/\d{5,25}/);
      if (match) {
        userId = match[1] || match[0];
      }
    } catch (e) {}
  }

  // 2. Direct REST API: verify_credentials endpoint
  const verifyEndpoints = [
    'https://x.com/i/api/1.1/account/verify_credentials.json',
    'https://twitter.com/i/api/1.1/account/verify_credentials.json',
    `${session.baseUrl}/i/api/1.1/account/verify_credentials.json`,
    'https://api.twitter.com/1.1/account/verify_credentials.json',
    `${session.baseUrl}/1.1/account/verify_credentials.json`
  ];

  for (const endpoint of verifyEndpoints) {
    try {
      const headers = {
        'authorization': TWITTER_BEARER_TOKEN,
        'x-csrf-token': session.ct0,
        'x-twitter-auth-type': 'OAuth2Session',
        'x-twitter-active-user': 'yes',
        'content-type': 'application/json'
      };
      const resp = await fetch(endpoint, {
        method: 'GET',
        headers: headers,
        credentials: 'include'
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.id_str) userId = data.id_str;
        if (data.screen_name) screenName = data.screen_name;
        if (data.profile_image_url_https) {
          avatarUrl = upgradeAvatarUrl(data.profile_image_url_https);
        }
        if (avatarUrl) break;
      }
    } catch (e) {}
  }

  // 3. Fallback: GraphQL UserByRestId using userId
  if ((!avatarUrl || !screenName) && userId) {
    const queryIds = [
      dynamicConfig.queryIds['UserByRestId'],
      ...USER_BY_REST_ID_QUERY_IDS
    ].filter(Boolean);

    const variables = { userId: userId, withSafetyModeUserFields: true };
    const features = dynamicConfig.features || GRAPHQL_FEATURES;

    for (const qId of queryIds) {
      try {
        const gqlUrl = `${session.baseUrl}/i/api/graphql/${qId}/UserByRestId?variables=${encodeURIComponent(
          JSON.stringify(variables)
        )}&features=${encodeURIComponent(JSON.stringify(features))}`;
        const resp = await fetch(gqlUrl, {
          method: 'GET',
          headers: buildApiHeaders(session.ct0),
          credentials: 'include'
        });
        if (resp.ok) {
          const json = await resp.json();
          const userResult = json?.data?.user?.result;
          const rawAvatar =
            userResult?.avatar?.imageURL ||
            userResult?.legacy?.profile_image_url_https;
          if (rawAvatar && !avatarUrl) {
            avatarUrl = upgradeAvatarUrl(rawAvatar);
          }
          if (!screenName) {
            screenName = userResult?.legacy?.screen_name || userResult?.core?.screen_name;
          }
          if (avatarUrl) break;
        }
      } catch (e) {}
    }
  }

  // 4. Fallback: users/show.json REST endpoint
  if ((!avatarUrl || !screenName) && userId) {
    try {
      const headers = buildApiHeaders(session.ct0);
      const resp = await fetch(`${session.baseUrl}/1.1/users/show.json?user_id=${userId}`, {
        method: 'GET',
        headers: headers,
        credentials: 'include'
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.profile_image_url_https && !avatarUrl) {
          avatarUrl = upgradeAvatarUrl(data.profile_image_url_https);
        }
        if (data.screen_name && !screenName) {
          screenName = data.screen_name;
        }
      }
    } catch (e) {}
  }

  const result = { userId, screenName, avatarUrl };
  if (avatarUrl || userId || screenName) {
    cachedAuthUser = result;
  }
  if (avatarUrl) {
    try {
      chrome.storage.local.set({ cachedMyAvatar: avatarUrl });
    } catch (e) {}
  }

  return result;
}

/**
 * Resolves Twitter numeric user ID from screen name (handle).
 * Order:
 *   0. Intercepted GraphQL cache from inject.js (instant, zero network calls)
 *   1. GraphQL UserByScreenName (with live intercepted queryId first, then fallbacks)
 *   2. Legacy REST v1.1 users/show.json fallback (non-fatal on 403/404)
 * Never falsely reports AUTH_EXPIRED unless X explicitly returns 401 (or 403 across all GraphQL calls).
 */
async function resolveUserId(handle, session) {
  const normalizedHandle = String(handle || '').replace(/^@+/, '').trim();
  const cached = dynamicConfig.resolvedUsers[normalizedHandle.toLowerCase()];
  if (cached && cached.userId) {
    const avatar = cached.avatarUrl ? upgradeAvatarUrl(cached.avatarUrl) : null;
    if (avatar && !jobState.avatarUrl) jobState.avatarUrl = avatar;
    return { userId: cached.userId, avatarUrl: avatar };
  }

  const headers = buildApiHeaders(session.ct0);
  let lastError = null;
  let lastHttpStatus = null;
  let gqlAttempted = 0;
  let gqlForbiddenCount = 0;

  // Method 1 (Primary): GraphQL UserByScreenName
  const queryIds = Array.from(
    new Set([dynamicConfig.queryIds['UserByScreenName'], ...USER_BY_SCREEN_NAME_QUERY_IDS].filter(Boolean))
  );
  const variables = { screen_name: normalizedHandle, withSafetyModeUserFields: true };
  const features = dynamicConfig.features || GRAPHQL_FEATURES;

  for (const qId of queryIds) {
    gqlAttempted++;
    try {
      const gqlUrl = `${session.baseUrl}/i/api/graphql/${qId}/UserByScreenName?variables=${encodeURIComponent(
        JSON.stringify(variables)
      )}&features=${encodeURIComponent(JSON.stringify(features))}`;
      const resp = await fetch(gqlUrl, { method: 'GET', headers, credentials: 'include' });
      lastHttpStatus = resp.status;

      if (resp.status === 401) {
        throw createTypedError('HTTP 401: Authentication expired. Please log into X/Twitter and refresh.', 'AUTH_EXPIRED');
      }
      if (resp.status === 429) {
        throw createTypedError('HTTP 429: Rate limit reached. Please wait ~15 minutes and try again.', 'RATE_LIMIT');
      }
      if (resp.status === 403) {
        gqlForbiddenCount++;
        console.warn(`[TwitterDownloader] UserByScreenName (${qId}) returned HTTP 403`);
        lastError = new Error(`HTTP 403 from UserByScreenName (${qId})`);
        continue;
      }
      if (resp.status === 404 || resp.status === 400) {
        console.warn(`[TwitterDownloader] UserByScreenName (${qId}) returned HTTP ${resp.status}`);
        lastError = new Error(`HTTP ${resp.status} from UserByScreenName (${qId})`);
        continue;
      }
      if (resp.ok) {
        const json = await resp.json();
        const userResult = json?.data?.user?.result;
        const userId = userResult?.rest_id;
        const rawAvatar = userResult?.legacy?.profile_image_url_https || userResult?.avatar?.imageURL;
        const avatar = rawAvatar ? upgradeAvatarUrl(rawAvatar) : null;
        if (avatar && !jobState.avatarUrl) {
          jobState.avatarUrl = avatar;
        }
        if (userId) {
          dynamicConfig.resolvedUsers[normalizedHandle.toLowerCase()] = {
            userId: String(userId),
            screenName: normalizedHandle,
            avatarUrl: avatar
          };
          return { userId: String(userId), avatarUrl: avatar };
        }
        if (json?.errors?.length) {
          const msg = json.errors[0].message || 'GraphQL error';
          console.warn(`[TwitterDownloader] UserByScreenName (${qId}) GraphQL error:`, msg);
          lastError = new Error(`GraphQL: ${msg}`);
        }
      } else {
        lastError = new Error(`HTTP ${resp.status}: ${resp.statusText}`);
      }
    } catch (err) {
      if (err.code === 'AUTH_EXPIRED' || err.code === 'RATE_LIMIT') throw err;
      if (isNetworkError(err)) {
        throw createTypedError('Network error while contacting X/Twitter. Check your connection.', 'NETWORK_ERROR');
      }
      console.warn(`[TwitterDownloader] UserByScreenName (${qId}) error:`, err);
      lastError = err;
    }
  }

  // Method 2 (Fallback): REST 1.1 users/show.json (non-fatal on 403/404 since X deprecated v1.1)
  const restEndpoints = [
    `${session.baseUrl}/i/api/1.1/users/show.json?screen_name=${encodeURIComponent(normalizedHandle)}`,
    `${session.baseUrl}/1.1/users/show.json?screen_name=${encodeURIComponent(normalizedHandle)}`
  ];
  for (const url of restEndpoints) {
    try {
      const resp = await fetch(url, { method: 'GET', headers, credentials: 'include' });
      if (resp.ok) {
        const data = await resp.json();
        if (data.id_str) {
          const avatar = data.profile_image_url_https ? upgradeAvatarUrl(data.profile_image_url_https) : null;
          if (avatar && !jobState.avatarUrl) {
            jobState.avatarUrl = avatar;
          }
          dynamicConfig.resolvedUsers[normalizedHandle.toLowerCase()] = {
            userId: String(data.id_str),
            screenName: normalizedHandle,
            avatarUrl: avatar
          };
          return { userId: String(data.id_str), avatarUrl: avatar };
        }
      }
    } catch (err) {
      if (isNetworkError(err)) {
        throw createTypedError('Network error while contacting X/Twitter. Check your connection.', 'NETWORK_ERROR');
      }
    }
  }

  if (gqlAttempted > 0 && gqlForbiddenCount === gqlAttempted) {
    throw createTypedError(
      'HTTP 403: X rejected GraphQL UserByScreenName request. Refresh the X tab or re-login.',
      'AUTH_EXPIRED'
    );
  }

  const detail = lastError?.message || (lastHttpStatus ? `HTTP ${lastHttpStatus}` : 'Unknown error');
  throw createTypedError(
    `Could not resolve @${normalizedHandle} (${detail}).`,
    'RESOLVE_FAILED'
  );
}

/**
 * Rewrites image URLs to original highest resolution.
 */
function toOriginalQualityUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    let format = 'jpg';
    let baseId = url.pathname.split('/').pop();

    if (url.searchParams.has('format')) {
      format = url.searchParams.get('format') || 'jpg';
      url.searchParams.set('name', 'orig');
      return { url: url.toString(), format, baseId };
    }

    const match = url.pathname.match(/\.(jpg|jpeg|png|webp)$/i);
    if (match) {
      format = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      baseId = url.pathname.replace(/\.(jpg|jpeg|png|webp)$/i, '').split('/').pop();
      url.pathname = url.pathname.replace(/\.(jpg|jpeg|png|webp)$/i, '');
      url.searchParams.set('format', format);
      url.searchParams.set('name', 'orig');
      return { url: url.toString(), format, baseId };
    }

    url.searchParams.set('name', 'orig');
    return { url: url.toString(), format: 'jpg', baseId };
  } catch (err) {
    return { url: rawUrl, format: 'jpg', baseId: 'img_' + Date.now() };
  }
}

/**
 * Parses video_info.variants and selects the .mp4 URL with the highest bitrate.
 */
function getBestVideoVariant(videoInfo) {
  if (!videoInfo || !Array.isArray(videoInfo.variants)) return null;

  const mp4Variants = videoInfo.variants.filter(
    (v) => v.content_type === 'video/mp4' && typeof v.url === 'string'
  );

  if (mp4Variants.length === 0) return null;

  mp4Variants.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  return mp4Variants[0].url;
}

/**
 * Extracts media items from a single Tweet object.
 */
function extractMediaFromTweet(tweet, isRepost = false, options = {}) {
  const mediaList = [];
  if (!tweet || !tweet.legacy) return mediaList;

  const rawMedia =
    tweet.legacy.extended_entities?.media ||
    tweet.legacy.entities?.media ||
    [];

  const tweetId = tweet.rest_id || tweet.legacy.id_str || 'tweet';
  const prefix = isRepost ? `RT_${tweetId}` : `${tweetId}`;

  for (let i = 0; i < rawMedia.length; i++) {
    const item = rawMedia[i];

    // CASE 1: Static Image / Photo
    if (item.type === 'photo') {
      if (options.includeImages === false) continue;

      const rawUrl = item.media_url_https || item.media_url;
      if (!rawUrl) continue;

      const orig = toOriginalQualityUrl(rawUrl);
      const mediaId = item.id_str || orig.baseId || `${tweetId}_${i + 1}`;
      const ext = orig.format || 'jpg';
      const filename = `${prefix}_img_${orig.baseId}.${ext}`;

      mediaList.push({
        id: `${tweetId}_img_${i}`,
        mediaId: mediaId,
        ext: ext,
        type: 'image',
        originalUrl: orig.url,
        thumbnailUrl: orig.url,
        filename: filename,
        tweetId: tweetId,
        isRepost: isRepost
      });
    }

    // CASE 2: Video or Animated GIF
    else if (item.type === 'video' || item.type === 'animated_gif') {
      if (options.includeVideos === false) continue;

      const bestVideoUrl = getBestVideoVariant(item.video_info);
      if (!bestVideoUrl) continue;

      const posterUrl = item.media_url_https || item.media_url;
      const mediaId = item.id_str || `vid_${i + 1}`;
      const filename = `${prefix}_video_${mediaId}.mp4`;

      mediaList.push({
        id: `${tweetId}_vid_${i}`,
        mediaId: mediaId,
        ext: 'mp4',
        type: 'video',
        originalUrl: bestVideoUrl,
        thumbnailUrl: posterUrl,
        filename: filename,
        tweetId: tweetId,
        isRepost: isRepost
      });
    }
  }

  return mediaList;
}

/**
 * Extracts a clean canonical X post URL for a tweet (including text-only tweets).
 */
function extractTweetCanonicalUrl(tweet) {
  if (!tweet || typeof tweet !== 'object') return null;
  const tweetId = tweet.rest_id || tweet.legacy?.id_str;
  if (!tweetId || !/^\d+$/.test(String(tweetId))) return null;

  const userResult = tweet.core?.user_results?.result;
  const rawScreenName =
    userResult?.legacy?.screen_name ||
    userResult?.core?.screen_name ||
    tweet.user?.screen_name ||
    null;

  const cleanScreenName = rawScreenName
    ? String(rawScreenName).replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '')
    : '';

  return cleanScreenName
    ? `https://x.com/${cleanScreenName}/status/${tweetId}`
    : `https://x.com/i/status/${tweetId}`;
}

/**
 * Deep recursive walker to extract media AND/OR canonical tweet links from timeline responses.
 */
function parseUserMediaResponse(json, options = {}) {
  const mediaItems = [];
  const tweetLinks = [];
  const seenLinkIds = new Set();
  const extractMedia = options.extractMedia !== false;
  const extractLinks = options.extractLinks === true;
  let nextCursor = null;

  if (!json || typeof json !== 'object') return { mediaItems, tweetLinks, nextCursor };

  function collectLink(tweetObj) {
    if (!extractLinks || !tweetObj) return;
    const tid = tweetObj.rest_id || tweetObj.legacy?.id_str;
    if (!tid || seenLinkIds.has(String(tid))) return;
    const url = extractTweetCanonicalUrl(tweetObj);
    if (url) {
      seenLinkIds.add(String(tid));
      tweetLinks.push(url);
    }
  }

  function walk(node, insideQuoted = false) {
    if (!node || typeof node !== 'object') return;

    // Check for Bottom cursor
    if (
      (node.cursorType === 'Bottom' ||
        (typeof node.entryId === 'string' && node.entryId.startsWith('cursor-bottom'))) &&
      (node.value || node.itemContent?.value)
    ) {
      nextCursor = node.value || node.itemContent?.value;
    }

    // Check for TimelineTweet
    if (node.itemType === 'TimelineTweet' || node.__typename === 'TimelineTweet') {
      const tweetResult = node.tweet_results?.result || node.tweetResult?.result;
      if (tweetResult) {
        const tweet = tweetResult.__typename === 'TweetWithVisibilityResults'
          ? tweetResult.tweet
          : tweetResult;

        if (tweet) {
          if (!insideQuoted) collectLink(tweet);

          if (extractMedia && tweet.legacy) {
            if (tweet.legacy.retweeted_status_result) {
              if (options.includeReposts !== false) {
                const rtResult = tweet.legacy.retweeted_status_result.result;
                const originalTweet = rtResult?.__typename === 'TweetWithVisibilityResults'
                  ? rtResult.tweet
                  : rtResult;

                if (originalTweet) {
                  const rtMedia = extractMediaFromTweet(originalTweet, true, options);
                  for (const m of rtMedia) mediaItems.push(m);
                }
              }
            } else {
              const directMedia = extractMediaFromTweet(tweet, false, options);
              for (const m of directMedia) mediaItems.push(m);
            }
          }
        }
      }
    }

    // Direct Tweet node
    if (node.__typename === 'Tweet' && node.legacy) {
      if (!insideQuoted) collectLink(node);

      if (extractMedia) {
        if (node.legacy.retweeted_status_result) {
          if (options.includeReposts !== false) {
            const rtResult = node.legacy.retweeted_status_result.result;
            const originalTweet = rtResult?.__typename === 'TweetWithVisibilityResults'
              ? rtResult.tweet
              : rtResult;

            if (originalTweet) {
              const rtMedia = extractMediaFromTweet(originalTweet, true, options);
              for (const m of rtMedia) mediaItems.push(m);
            }
          }
        } else {
          const directMedia = extractMediaFromTweet(node, false, options);
          for (const m of directMedia) mediaItems.push(m);
        }
      }
    }

    if (Array.isArray(node)) {
      for (const item of node) walk(item, insideQuoted);
    } else {
      for (const key of Object.keys(node)) {
        const isQuoteKey = key === 'quoted_status_result' || key === 'retweeted_status_result';
        walk(node[key], insideQuoted || isQuoteKey);
      }
    }
  }

  walk(json.data || json, false);
  return { mediaItems, tweetLinks, nextCursor };
}

/**
 * Fetches a single page of profile UserMedia via GraphQL.
 */
async function fetchUserMediaPage(userId, cursor, session, options) {
  const headers = buildApiHeaders(session.ct0);
  const queryIds = [dynamicConfig.queryIds['UserMedia'], ...USER_MEDIA_QUERY_IDS].filter(Boolean);

  const variables = {
    userId: userId,
    count: 40,
    includePromotedContent: false,
    withClientEventToken: false,
    withBirdwatchNotes: false,
    withVoice: false,
    withV2Timeline: true
  };
  if (cursor) variables.cursor = cursor;

  const features = dynamicConfig.features || GRAPHQL_FEATURES;
  let lastError = null;

  for (const qId of queryIds) {
    try {
      const url = `${session.baseUrl}/i/api/graphql/${qId}/UserMedia?variables=${encodeURIComponent(
        JSON.stringify(variables)
      )}&features=${encodeURIComponent(JSON.stringify(features))}`;

      const resp = await fetch(url, {
        method: 'GET',
        headers: headers,
        credentials: 'include'
      });

      if (resp.status === 401) {
        throw createTypedError('HTTP 401: Authentication expired. Please re-login to X/Twitter.', 'AUTH_EXPIRED');
      }
      if (resp.status === 429) {
        throw createTypedError('HTTP 429: Rate limit reached. Please wait ~15 minutes and try again.', 'RATE_LIMIT');
      }
      if (resp.status === 403 || resp.status === 404 || resp.status === 400) {
        lastError = new Error(`HTTP ${resp.status} from UserMedia (${qId})`);
        continue;
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);

      const json = await resp.json();
      if (json.errors && json.errors.length > 0 && !json.data) {
        const msg = json.errors[0].message || '';
        if (msg.includes('Cannot find query') || msg.includes('not provided')) continue;
        throw new Error(msg);
      }

      return parseUserMediaResponse(json, options);
    } catch (err) {
      if (err.code === 'AUTH_EXPIRED' || err.code === 'RATE_LIMIT') throw err;
      if (isNetworkError(err)) {
        throw createTypedError('Network error while scanning X/Twitter. Check your internet connection.', 'NETWORK_ERROR');
      }
      lastError = err;
    }
  }

  throw lastError || new Error('Could not query UserMedia with available GraphQL query IDs.');
}

/**
 * Fetches a single page of personal Bookmarks via GraphQL.
 */
async function fetchBookmarksPage(cursor, session, options) {
  const headers = buildApiHeaders(session.ct0);
  const queryIds = [dynamicConfig.queryIds['Bookmarks'], ...BOOKMARKS_QUERY_IDS].filter(Boolean);

  const variables = {
    count: 40,
    includePromotedContent: false
  };
  if (cursor) variables.cursor = cursor;

  const features = dynamicConfig.features || GRAPHQL_FEATURES;
  let lastError = null;

  for (const qId of queryIds) {
    try {
      const url = `${session.baseUrl}/i/api/graphql/${qId}/Bookmarks?variables=${encodeURIComponent(
        JSON.stringify(variables)
      )}&features=${encodeURIComponent(JSON.stringify(features))}`;

      const resp = await fetch(url, {
        method: 'GET',
        headers: headers,
        credentials: 'include'
      });

      if (resp.status === 401) {
        throw createTypedError('HTTP 401: Authentication expired. Please re-login to X/Twitter.', 'AUTH_EXPIRED');
      }
      if (resp.status === 429) {
        throw createTypedError('HTTP 429: Rate limit reached. Please wait ~15 minutes and try again.', 'RATE_LIMIT');
      }
      if (resp.status === 403 || resp.status === 404 || resp.status === 400) {
        lastError = new Error(`HTTP ${resp.status} from Bookmarks (${qId})`);
        continue;
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);

      const json = await resp.json();
      if (json.errors && json.errors.length > 0 && !json.data) {
        const msg = json.errors[0].message || '';
        if (msg.includes('Cannot find query') || msg.includes('not provided')) continue;
        throw new Error(msg);
      }

      return parseUserMediaResponse(json, options);
    } catch (err) {
      if (err.code === 'AUTH_EXPIRED' || err.code === 'RATE_LIMIT') throw err;
      if (isNetworkError(err)) {
        throw createTypedError('Network error while scanning Bookmarks. Check your internet connection.', 'NETWORK_ERROR');
      }
      lastError = err;
    }
  }

  throw lastError || new Error('Could not query Bookmarks with available GraphQL query IDs.');
}

/**
 * Fetches a single page of personal Likes via GraphQL.
 */
async function fetchLikesPage(userId, cursor, session, options) {
  const headers = buildApiHeaders(session.ct0);
  const queryIds = [
    dynamicConfig.queryIds['Likes'],
    dynamicConfig.queryIds['UserLikedTweets'],
    ...LIKES_QUERY_IDS
  ].filter(Boolean);

  const variables = {
    userId: userId,
    count: 40,
    includePromotedContent: false
  };
  if (cursor) variables.cursor = cursor;

  const features = dynamicConfig.features || GRAPHQL_FEATURES;
  let lastError = null;

  for (const qId of queryIds) {
    for (const opName of ['Likes', 'UserLikedTweets']) {
      try {
        const url = `${session.baseUrl}/i/api/graphql/${qId}/${opName}?variables=${encodeURIComponent(
          JSON.stringify(variables)
        )}&features=${encodeURIComponent(JSON.stringify(features))}`;

        const resp = await fetch(url, {
          method: 'GET',
          headers: headers,
          credentials: 'include'
        });

        if (resp.status === 401) {
          throw createTypedError('HTTP 401: Authentication expired. Please re-login to X/Twitter.', 'AUTH_EXPIRED');
        }
        if (resp.status === 429) {
          throw createTypedError('HTTP 429: Rate limit reached. Please wait ~15 minutes and try again.', 'RATE_LIMIT');
        }
        if (resp.status === 403 || resp.status === 404 || resp.status === 400) {
          lastError = new Error(`HTTP ${resp.status} from ${opName} (${qId})`);
          continue;
        }
        if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);

        const json = await resp.json();
        if (json.errors && json.errors.length > 0 && !json.data) {
          const msg = json.errors[0].message || '';
          if (msg.includes('Cannot find query') || msg.includes('not provided')) continue;
          throw new Error(msg);
        }

        return parseUserMediaResponse(json, options);
      } catch (err) {
        if (err.code === 'AUTH_EXPIRED' || err.code === 'RATE_LIMIT') throw err;
        if (isNetworkError(err)) {
          throw createTypedError('Network error while scanning Likes. Check your internet connection.', 'NETWORK_ERROR');
        }
        lastError = err;
      }
    }
  }

  throw lastError || new Error('Could not query Likes with available GraphQL query IDs.');
}

/**
 * Builds a clean filename for direct single-file downloads (bypassing JSZip).
 */
function buildSingleFilename(mediaItem, mode, handle) {
  const cleanMediaId =
    String(mediaItem.mediaId || mediaItem.tweetId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '') ||
    String(Date.now());
  const cleanExt =
    String(mediaItem.ext || (mediaItem.type === 'video' ? 'mp4' : 'jpg'))
      .replace(/[^a-zA-Z0-9]/g, '')
      .toLowerCase() || (mediaItem.type === 'video' ? 'mp4' : 'jpg');

  if (mode === 'backup') {
    return `My_Account_Backup_${cleanMediaId}.${cleanExt}`;
  }

  const cleanHandle =
    String(handle || jobState.handle || 'Twitter')
      .trim()
      .replace(/^@+/, '')
      .replace(/[^a-zA-Z0-9_]/g, '') || 'Twitter';

  return `${cleanHandle}_${cleanMediaId}.${cleanExt}`;
}

/**
 * Downloads a single media item directly via chrome.downloads.download (no JSZip).
 */
async function triggerDirectFileDownload(mediaItem, filename) {
  currentDownloadFilename = filename;

  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url: mediaItem.originalUrl,
        filename: filename,
        conflictAction: 'uniquify',
        saveAs: true
      },
      (downloadId) => {
        if (chrome.runtime.lastError) {
          currentDownloadFilename = null;
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          currentDownloadId = downloadId;
          resolve(downloadId);
        }
      }
    );
  });
}

/**
 * Ensures the offscreen document (offscreen.html) is open for Blob URL creation.
 */
async function ensureOffscreenDocument(justification = 'Create validated Blob URLs for downloads') {
  if (!chrome.offscreen) return false;
  try {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    }).catch(() => []);
    if (existing.length > 0) return true;

    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['BLOBS'],
      justification
    });
    return true;
  } catch (err) {
    // Handle race where another call already created the document
    if (String(err?.message || '').includes('Only a single offscreen document')) {
      return true;
    }
    console.warn('[TwitterDownloader] Failed to create offscreen document:', err);
    return false;
  }
}

/**
 * Initiates a chrome.downloads.download for a Blob URL and registers its downloadId
 * so the Blob URL (and offscreen document) are ONLY cleaned up after chrome.downloads.onChanged
 * reports 'complete' or 'interrupted' (with a safe 120s fallback timeout).
 */
async function downloadBlobUrlSafely(blobUrl, filename, isOffscreen) {
  currentDownloadFilename = filename;

  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url: blobUrl,
        filename: filename,
        conflictAction: 'uniquify',
        saveAs: true
      },
      (downloadId) => {
        if (chrome.runtime.lastError || typeof downloadId !== 'number') {
          const errMsg = chrome.runtime.lastError?.message || 'Download failed to start.';
          currentDownloadFilename = null;
          // Immediately revoke leaked Blob URL on start failure
          if (isOffscreen) {
            chrome.runtime.sendMessage({
              target: 'offscreen',
              action: 'REVOKE_BLOB_URL',
              blobUrl
            }).catch(() => {});
            setTimeout(() => closeOffscreenIfIdle(), 300);
          } else {
            try { URL.revokeObjectURL(blobUrl); } catch (e) {}
          }
          reject(new Error(errMsg));
          return;
        }

        currentDownloadId = downloadId;
        // Safe fallback timer (120s) — primary cleanup happens in chrome.downloads.onChanged
        const safetyTimer = setTimeout(() => {
          cleanupBlobDownload(downloadId);
        }, 120000);

        activeBlobDownloads.set(downloadId, {
          blobUrl,
          isOffscreen,
          timer: safetyTimer
        });

        resolve(downloadId);
      }
    );
  });
}

/**
 * Downloads a UTF-8 plain text file directly via validated Offscreen/SW Blob URL (no JSZip).
 * Blob URL revocation waits for chrome.downloads.onChanged ('complete' / 'interrupted').
 */
async function triggerTextFileDownload(textContent, filename) {
  const finalFilename = filename || 'My_Account_Links.txt';
  const content = String(textContent || '');
  if (content.length === 0) {
    throw createTypedError('Export text content is empty (0 bytes).', 'BUFFER_FAILED');
  }

  // METHOD 1: Offscreen Document creates Blob URL, Service Worker downloads & tracks completion
  if (await ensureOffscreenDocument('Create Blob URL for plain text links export')) {
    try {
      const res = await chrome.runtime.sendMessage({
        target: 'offscreen',
        action: 'CREATE_TEXT_BLOB',
        textContent: content
      });

      if (res && res.ok && res.blobUrl && res.size > 0) {
        await downloadBlobUrlSafely(res.blobUrl, finalFilename, true);
        return;
      }
    } catch (e) {
      console.warn('[TwitterDownloader] Offscreen text Blob failed, trying fallback:', e);
      await closeOffscreenIfIdle();
    }
  }

  // METHOD 2: Direct Service Worker Blob URL (if available)
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const txtBlob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    if (txtBlob.size === 0) {
      throw createTypedError('Generated text Blob is empty (0 bytes).', 'BUFFER_FAILED');
    }
    const txtBlobUrl = URL.createObjectURL(txtBlob);
    await downloadBlobUrlSafely(txtBlobUrl, finalFilename, false);
    return;
  }

  // METHOD 3: UTF-8 Data URL fallback
  currentDownloadFilename = finalFilename;
  const dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(content)}`;
  await new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url: dataUrl,
        filename: finalFilename,
        conflictAction: 'uniquify',
        saveAs: true
      },
      (id) => {
        if (chrome.runtime.lastError) {
          currentDownloadFilename = null;
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          currentDownloadId = id;
          resolve(id);
        }
      }
    );
  });
}

/**
 * Fetches media & builds a validated ZIP archive directly inside offscreen.js
 * (never passing binary ArrayBuffers through chrome.runtime.sendMessage),
 * then triggers chrome.downloads.download from the service worker and tracks
 * completion via chrome.downloads.onChanged before revoking the Blob URL.
 */
async function buildAndDownloadZip(mediaList, textFiles, zipFilename, cleanHandle) {
  const finalFilename = zipFilename || `${cleanHandle || 'Twitter'}_Media.zip`;

  // PRIMARY: Offscreen Document fetches binary ArrayBuffers, builds ZIP, validates size > 22
  if (await ensureOffscreenDocument('Fetch media binaries and create validated ZIP Blob URL')) {
    const serializableMedia = (mediaList || []).map((m) => ({
      id: m.id,
      originalUrl: m.originalUrl,
      thumbnailUrl: m.thumbnailUrl,
      filename: m.filename,
      type: m.type
    }));

    const res = await chrome.runtime.sendMessage({
      target: 'offscreen',
      action: 'BUILD_AND_CREATE_ZIP_BLOB',
      mediaItems: serializableMedia,
      textFiles: textFiles || []
    });

    if (res?.aborted || abortRequested) {
      await closeOffscreenIfIdle();
      return { aborted: true };
    }

    if (!res || !res.ok || !res.blobUrl || !(res.size > 22)) {
      await closeOffscreenIfIdle();
      throw createTypedError(
        res?.error || 'Generated ZIP archive was empty (0 bytes). Aborted download.',
        res?.errorCode || 'BUFFER_FAILED'
      );
    }

    if (typeof res.bufferedCount === 'number') {
      jobState.totalBuffered = res.bufferedCount;
    }

    broadcastState(`Downloading ${finalFilename}...`);
    await downloadBlobUrlSafely(res.blobUrl, finalFilename, true);
    return { aborted: false, size: res.size };
  }

  // FALLBACK (only if chrome.offscreen API is unavailable): build in Service Worker
  let zip = new JSZip();
  let zipBytes = null;
  try {
    if (mediaList && mediaList.length > 0) {
      jobState.status = 'buffering';
      await bufferAllMediaIntoZip(mediaList, zip);
      if (abortRequested) return { aborted: true };
    }

    for (const tf of textFiles || []) {
      if (tf && tf.filename && typeof tf.content === 'string' && tf.content.length > 0) {
        zip.file(tf.filename, tf.content);
      }
    }

    if (zip.length === 0) {
      throw createTypedError(
        'Failed to download media files. Check your network connection and try again.',
        'BUFFER_FAILED'
      );
    }

    jobState.status = 'zipping';
    zipBytes = await zip.generateAsync({ type: 'uint8array' }, (progress) => {
      jobState.zipProgress = progress.percent;
      broadcastState(`Compressing ZIP: ${progress.percent}% (${progress.currentIndex}/${progress.total})`);
    });
  } finally {
    if (zip) {
      zip.clear();
      zip = null;
    }
  }

  if (!zipBytes || zipBytes.byteLength <= 22) {
    throw createTypedError('Generated ZIP archive is empty (0 bytes). Aborted download.', 'BUFFER_FAILED');
  }

  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const zipBlob = new Blob([zipBytes], { type: 'application/zip' });
    zipBytes = null;
    if (zipBlob.size <= 22) {
      throw createTypedError('Generated ZIP Blob is empty (0 bytes). Aborted download.', 'BUFFER_FAILED');
    }
    const zipBlobUrl = URL.createObjectURL(zipBlob);
    await downloadBlobUrlSafely(zipBlobUrl, finalFilename, false);
    return { aborted: false, size: zipBlob.size };
  }

  // Last-resort Base64 Data URL
  let binary = '';
  const len = zipBytes.byteLength;
  const chunkSize = 0x8000;
  for (let i = 0; i < len; i += chunkSize) {
    binary += String.fromCharCode.apply(null, zipBytes.subarray(i, Math.min(i + chunkSize, len)));
  }
  const dataUrl = `data:application/zip;base64,${btoa(binary)}`;
  zipBytes = null;

  currentDownloadFilename = finalFilename;
  await new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url: dataUrl,
        filename: finalFilename,
        conflictAction: 'uniquify',
        saveAs: true
      },
      (id) => {
        if (chrome.runtime.lastError) {
          currentDownloadFilename = null;
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          currentDownloadId = id;
          resolve(id);
        }
      }
    );
  });

  return { aborted: false, size: len };
}

/**
 * Concurrently buffers ALL selected media files into a single JSZip instance.
 */
async function bufferAllMediaIntoZip(mediaList, zip) {
  const CONCURRENT_FETCH = 5;
  let fetchIdx = 0;

  async function fetchWorker() {
    while (fetchIdx < mediaList.length && !abortRequested) {
      const item = mediaList[fetchIdx++];
      try {
        const resp = await fetch(item.originalUrl);
        if (resp.ok) {
          const buffer = await resp.arrayBuffer();
          zip.file(item.filename, buffer);
          jobState.totalBuffered++;

          if (item.thumbnailUrl && !jobState.recentThumbnails.some((t) => t.id === item.id)) {
            jobState.recentThumbnails.unshift({
              id: item.id,
              url: item.thumbnailUrl,
              filename: item.filename,
              type: item.type
            });
            if (jobState.recentThumbnails.length > 8) jobState.recentThumbnails.pop();
          }

          const pct = Math.round((jobState.totalBuffered / mediaList.length) * 100);
          broadcastState(
            `Buffering media: ${jobState.totalBuffered}/${mediaList.length} (${pct}% in RAM)...`
          );
        }
      } catch (e) {
        console.warn(`Failed to buffer ${item.filename}:`, e);
      }
    }
  }

  const workers = [];
  for (let i = 0; i < CONCURRENT_FETCH; i++) workers.push(fetchWorker());
  await Promise.all(workers);
}

/**
 * MODE 1: Profile Downloader (Single ZIP Batching):
 * 1. Paginates through all pages in background, collecting all media items.
 * 2. Buffers ALL items into a single JSZip instance in memory.
 * 3. Generates one final [twitterHandle]_Media.zip archive.
 * 4. Triggers ONE single download prompt with dynamic file naming.
 */
async function startExtractionJob(twitterHandle, existingUserId, userOptions, avatarUrl = '') {
  abortRequested = false;

  const cleanTwitterHandle = String(twitterHandle || jobState.handle || 'Twitter')
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '') || 'Twitter';

  const options = Object.assign(
    {
      includeImages: true,
      includeVideos: true,
      includeReposts: true,
      maxLimitEnabled: false,
      maxLimitCount: 100
    },
    userOptions
  );
  options.maxLimitCount = Math.max(1, parseInt(options.maxLimitCount, 10) || 100);

  jobState = {
    jobType: 'profile',
    downloadMode: options.maxLimitEnabled && options.maxLimitCount === 1 ? 'single' : 'zip',
    status: 'resolving',
    handle: cleanTwitterHandle,
    twitterHandle: cleanTwitterHandle,
    backupFilename: `${cleanTwitterHandle}_Media.zip`,
    outputFilename: '',
    userId: existingUserId || '',
    avatarUrl: avatarUrl || jobState.avatarUrl || '',
    totalFound: 0,
    totalImages: 0,
    totalVideos: 0,
    totalLinks: 0,
    totalBuffered: 0,
    zipProgress: 0,
    pagesFetched: 0,
    currentCursor: null,
    recentThumbnails: [],
    errorMessage: null,
    errorCode: null,
    logMessage: 'Extracting active session credentials...'
  };
  broadcastState();

  try {
    const session = await extractSessionCookies();
    if (!session.ct0) {
      throw createTypedError("Missing 'ct0' CSRF cookie. Please log into Twitter/X.", 'AUTH_EXPIRED');
    }
    if (!session.authToken) {
      throw createTypedError("Missing 'auth_token' cookie. Please log into Twitter/X.", 'AUTH_EXPIRED');
    }

    if (!jobState.userId) {
      const resolved = await resolveUserId(cleanTwitterHandle, session);
      jobState.userId = resolved.userId;
      if (resolved.avatarUrl && !jobState.avatarUrl) {
        jobState.avatarUrl = resolved.avatarUrl;
      }
    }

    jobState.status = 'fetching';
    broadcastState(`Authenticated as active session. Scanning media for @${cleanTwitterHandle}...`);

    let cursor = null;
    let previousCursor = null;
    const seenMediaUrls = new Set();
    const allMedia = [];
    let hasMorePages = true;

    // STEP 1: Scan all pages using GraphQL pagination
    while (hasMorePages && !abortRequested) {
      if (jobState.status === 'paused') {
        broadcastState('Job paused by user.');
        return;
      }

      jobState.pagesFetched++;
      broadcastState(`Scanning page ${jobState.pagesFetched}... (${allMedia.length} media found)`);

      const pageResult = await fetchUserMediaPage(jobState.userId, cursor, session, options);

      let newOnPage = 0;
      for (const item of pageResult.mediaItems) {
        if (!seenMediaUrls.has(item.originalUrl)) {
          seenMediaUrls.add(item.originalUrl);
          allMedia.push(item);
          newOnPage++;

          if (item.type === 'image') jobState.totalImages++;
          else if (item.type === 'video') jobState.totalVideos++;

          if (options.maxLimitEnabled && allMedia.length >= options.maxLimitCount) {
            break;
          }
        }
      }

      jobState.totalFound = allMedia.length;
      cursor = pageResult.nextCursor;
      jobState.currentCursor = cursor;

      broadcastState(
        `Page ${jobState.pagesFetched}: Found ${newOnPage} media (Total: ${allMedia.length} | Images: ${jobState.totalImages}, Videos: ${jobState.totalVideos})`
      );

      // Early break if max limit reached
      if (options.maxLimitEnabled && allMedia.length >= options.maxLimitCount) {
        broadcastState(
          `Reached max limit of ${options.maxLimitCount} items. Preparing download...`
        );
        hasMorePages = false;
        break;
      }

      if (!cursor || cursor === previousCursor || cursor.startsWith('0|')) {
        hasMorePages = false;
        break;
      }
      if (newOnPage === 0 && pageResult.mediaItems.length === 0) {
        hasMorePages = false;
        break;
      }

      previousCursor = cursor;
      await new Promise((r) => setTimeout(r, 650));
    }

    if (options.maxLimitEnabled && allMedia.length > options.maxLimitCount) {
      allMedia.length = options.maxLimitCount;
      jobState.totalFound = allMedia.length;
      jobState.totalImages = allMedia.filter((m) => m.type === 'image').length;
      jobState.totalVideos = allMedia.filter((m) => m.type === 'video').length;
    }

    if (abortRequested) {
      jobState.status = 'cancelled';
      broadcastState('Job cancelled.');
      return;
    }

    if (allMedia.length === 0) {
      jobState.status = 'completed';
      jobState.errorCode = 'NO_MEDIA';
      jobState.outputFilename = '';
      broadcastState(`Scan complete: No matching media found for @${cleanTwitterHandle} with current filters.`);
      return;
    }

    // SMART SINGLE-FILE PATH: Bypass JSZip completely when strictly 1 item is extracted
    if (allMedia.length === 1) {
      const singleItem = allMedia[0];
      const singleFilename = buildSingleFilename(singleItem, 'profile', cleanTwitterHandle);

      jobState.downloadMode = 'single';
      jobState.outputFilename = singleFilename;
      jobState.status = 'downloading';
      jobState.totalBuffered = 1;
      jobState.zipProgress = 100;

      if (singleItem.thumbnailUrl) {
        jobState.recentThumbnails = [
          {
            id: singleItem.id,
            url: singleItem.thumbnailUrl,
            filename: singleFilename,
            type: singleItem.type
          }
        ];
      }

      broadcastState(`Downloading direct file: ${singleFilename}...`);
      await triggerDirectFileDownload(singleItem, singleFilename);

      jobState.status = 'completed';
      broadcastState(`Done! Downloaded direct file '${singleFilename}' (No ZIP needed).`);
      return;
    }

    // STEP 2: Fetch, validate, and package all media directly inside offscreen.js (2+ items)
    jobState.downloadMode = 'zip';
    const zipFilename = `${cleanTwitterHandle}_Media.zip`;
    jobState.outputFilename = zipFilename;
    jobState.status = 'buffering';
    broadcastState(`Buffering ${allMedia.length} media files...`);

    const zipResult = await buildAndDownloadZip(allMedia, [], zipFilename, cleanTwitterHandle);
    if (zipResult.aborted || abortRequested) {
      jobState.status = 'cancelled';
      broadcastState('Job cancelled.');
      return;
    }

    jobState.status = 'completed';
    broadcastState(
      `Done! Downloaded ${jobState.totalBuffered} files in single '${zipFilename}' (Images: ${jobState.totalImages}, Videos: ${jobState.totalVideos})`
    );
  } catch (err) {
    console.error('[TwitterDownloader] Job failed:', err);
    jobState.status = 'error';
    jobState.errorCode = err.code || (isNetworkError(err) ? 'NETWORK_ERROR' : 'UNKNOWN');
    jobState.errorMessage = err.message;
    broadcastState(`Error: ${err.message}`);
  }
}

/**
 * MODE 2: Independent Account Backup (Bookmarks & Likes — Media or Links .txt):
 * Supports Media-only, Links-only (.txt), and Mixed (Media + .txt inside ZIP) exports.
 */
async function startBackupJob(userOptions) {
  abortRequested = false;

  const options = Object.assign(
    {
      backupBookmarks: true,
      backupLikes: true,
      bookmarksMode: 'media', // 'media' | 'links'
      likesMode: 'media',     // 'media' | 'links'
      includeImages: true,
      includeVideos: true,
      maxLimitEnabled: false,
      maxLimitCount: 100
    },
    userOptions
  );
  options.maxLimitCount = Math.max(1, parseInt(options.maxLimitCount, 10) || 100);

  const bmLinksMode = Boolean(options.backupBookmarks && options.bookmarksMode === 'links');
  const bmMediaMode = Boolean(options.backupBookmarks && options.bookmarksMode !== 'links');
  const lkLinksMode = Boolean(options.backupLikes && options.likesMode === 'links');
  const lkMediaMode = Boolean(options.backupLikes && options.likesMode !== 'links');

  const isLinksOnly = (bmLinksMode || lkLinksMode) && !bmMediaMode && !lkMediaMode;
  const isMixedMode = (bmLinksMode || lkLinksMode) && (bmMediaMode || lkMediaMode);

  let initialFilename = 'My_Account_Backup.zip';
  if (isLinksOnly) {
    if (bmLinksMode && lkLinksMode) initialFilename = 'My_Account_Links.txt';
    else if (bmLinksMode) initialFilename = 'My_Bookmarks_Links.txt';
    else initialFilename = 'My_Likes_Links.txt';
  }

  jobState = {
    jobType: 'backup',
    downloadMode: isLinksOnly
      ? 'links'
      : (options.maxLimitEnabled && options.maxLimitCount === 1 && !isMixedMode ? 'single' : 'zip'),
    status: 'resolving',
    handle: 'My_Account',
    twitterHandle: 'My_Account',
    backupFilename: initialFilename,
    outputFilename: '',
    userId: '',
    avatarUrl: jobState.avatarUrl || '',
    totalFound: 0,
    totalImages: 0,
    totalVideos: 0,
    totalLinks: 0,
    totalBuffered: 0,
    zipProgress: 0,
    pagesFetched: 0,
    currentCursor: null,
    recentThumbnails: [],
    errorMessage: null,
    errorCode: null,
    logMessage: 'Authenticating private session for account backup...'
  };
  broadcastState();

  try {
    const session = await extractSessionCookies();
    if (!session.ct0) {
      throw createTypedError("Missing 'ct0' CSRF cookie. Please log into Twitter/X.", 'AUTH_EXPIRED');
    }
    if (!session.authToken) {
      throw createTypedError("Missing 'auth_token' cookie. Please log into Twitter/X.", 'AUTH_EXPIRED');
    }

    // Resolve authenticated account user profile
    const authUser = await getAuthenticatedUser(session);
    if (authUser.userId) jobState.userId = authUser.userId;
    if (authUser.screenName) {
      jobState.handle = authUser.screenName;
      jobState.twitterHandle = authUser.screenName;
    }
    if (authUser.avatarUrl && !jobState.avatarUrl) {
      jobState.avatarUrl = authUser.avatarUrl;
    }

    const seenMediaUrls = new Set();
    const allMedia = [];
    const seenBookmarkLinks = new Set();
    const bookmarkLinks = [];
    const seenLikeLinks = new Set();
    const likeLinks = [];

    // STEP 1: BACKUP BOOKMARKS (Media OR Links)
    if (options.backupBookmarks && !abortRequested) {
      jobState.status = 'fetching';
      broadcastState(bmLinksMode ? 'Extracting Bookmark links...' : 'Fetching Bookmarks media...');

      let cursor = null;
      let prevCursor = null;
      let hasMore = true;
      let bmPages = 0;

      const bmFetchOpts = {
        ...options,
        extractMedia: bmMediaMode,
        extractLinks: bmLinksMode
      };

      while (hasMore && !abortRequested) {
        bmPages++;
        jobState.pagesFetched++;
        broadcastState(
          bmLinksMode
            ? `Scanning Bookmarks page ${bmPages}... (${bookmarkLinks.length} links)`
            : `Scanning Bookmarks page ${bmPages}... (${allMedia.length} media)`
        );

        const pageResult = await fetchBookmarksPage(cursor, session, bmFetchOpts);
        let newCount = 0;

        if (bmLinksMode) {
          for (const link of pageResult.tweetLinks || []) {
            if (!seenBookmarkLinks.has(link)) {
              seenBookmarkLinks.add(link);
              bookmarkLinks.push(link);
              newCount++;
              if (options.maxLimitEnabled && bookmarkLinks.length >= options.maxLimitCount) {
                break;
              }
            }
          }
          jobState.totalLinks = bookmarkLinks.length + likeLinks.length;
        } else {
          for (const item of pageResult.mediaItems) {
            if (!seenMediaUrls.has(item.originalUrl)) {
              seenMediaUrls.add(item.originalUrl);
              item.filename = `Bookmarks_${item.filename}`;
              allMedia.push(item);
              newCount++;

              if (item.type === 'image') jobState.totalImages++;
              else if (item.type === 'video') jobState.totalVideos++;

              if (options.maxLimitEnabled && allMedia.length >= options.maxLimitCount) {
                break;
              }
            }
          }
          jobState.totalFound = allMedia.length;
        }

        cursor = pageResult.nextCursor;
        jobState.currentCursor = cursor;

        broadcastState(
          bmLinksMode
            ? `Bookmarks Page ${bmPages}: ${bookmarkLinks.length} links collected`
            : `Bookmarks Page ${bmPages}: Found ${newCount} media (Total: ${allMedia.length})`
        );

        if (
          options.maxLimitEnabled &&
          (bmLinksMode
            ? bookmarkLinks.length >= options.maxLimitCount
            : allMedia.length >= options.maxLimitCount)
        ) {
          hasMore = false;
          break;
        }

        if (!cursor || cursor === prevCursor || cursor.startsWith('0|')) {
          hasMore = false;
          break;
        }
        const pageEmpty = bmLinksMode
          ? (pageResult.tweetLinks || []).length === 0
          : pageResult.mediaItems.length === 0;
        if (newCount === 0 && pageEmpty) {
          hasMore = false;
          break;
        }

        prevCursor = cursor;
        await new Promise((r) => setTimeout(r, 650));
      }
    }

    // STEP 2: BACKUP LIKES (Media OR Links)
    const canFetchLikes =
      options.backupLikes &&
      !abortRequested &&
      (!options.maxLimitEnabled ||
        (lkLinksMode
          ? likeLinks.length < options.maxLimitCount
          : allMedia.length < options.maxLimitCount));

    if (canFetchLikes) {
      if (!jobState.userId) {
        broadcastState('Resolving authenticated user ID for Likes backup...');
        const user = await getAuthenticatedUser(session);
        if (user.userId) jobState.userId = user.userId;
      }

      if (!jobState.userId) {
        throw new Error('Unable to resolve user ID for Liked tweets. Please refresh Twitter/X tab.');
      }

      jobState.status = 'fetching';
      broadcastState(lkLinksMode ? 'Extracting Liked tweet links...' : `Fetching Liked tweets media...`);

      let cursor = null;
      let prevCursor = null;
      let hasMore = true;
      let likePages = 0;

      const lkFetchOpts = {
        ...options,
        extractMedia: lkMediaMode,
        extractLinks: lkLinksMode
      };

      while (hasMore && !abortRequested) {
        likePages++;
        jobState.pagesFetched++;
        broadcastState(
          lkLinksMode
            ? `Scanning Likes page ${likePages}... (${jobState.totalLinks} links)`
            : `Scanning Likes page ${likePages}... (${allMedia.length} media)`
        );

        const pageResult = await fetchLikesPage(jobState.userId, cursor, session, lkFetchOpts);
        let newCount = 0;

        if (lkLinksMode) {
          for (const link of pageResult.tweetLinks || []) {
            if (!seenLikeLinks.has(link)) {
              seenLikeLinks.add(link);
              likeLinks.push(link);
              newCount++;
              if (options.maxLimitEnabled && likeLinks.length >= options.maxLimitCount) {
                break;
              }
            }
          }
          jobState.totalLinks = bookmarkLinks.length + likeLinks.length;
        } else {
          for (const item of pageResult.mediaItems) {
            if (!seenMediaUrls.has(item.originalUrl)) {
              seenMediaUrls.add(item.originalUrl);
              item.filename = `Likes_${item.filename}`;
              allMedia.push(item);
              newCount++;

              if (item.type === 'image') jobState.totalImages++;
              else if (item.type === 'video') jobState.totalVideos++;

              if (options.maxLimitEnabled && allMedia.length >= options.maxLimitCount) {
                break;
              }
            }
          }
          jobState.totalFound = allMedia.length;
        }

        cursor = pageResult.nextCursor;
        jobState.currentCursor = cursor;

        broadcastState(
          lkLinksMode
            ? `Likes Page ${likePages}: ${jobState.totalLinks} links collected`
            : `Likes Page ${likePages}: Found ${newCount} media (Total: ${allMedia.length})`
        );

        if (
          options.maxLimitEnabled &&
          (lkLinksMode
            ? likeLinks.length >= options.maxLimitCount
            : allMedia.length >= options.maxLimitCount)
        ) {
          hasMore = false;
          break;
        }

        if (!cursor || cursor === prevCursor || cursor.startsWith('0|')) {
          hasMore = false;
          break;
        }
        const pageEmpty = lkLinksMode
          ? (pageResult.tweetLinks || []).length === 0
          : pageResult.mediaItems.length === 0;
        if (newCount === 0 && pageEmpty) {
          hasMore = false;
          break;
        }

        prevCursor = cursor;
        await new Promise((r) => setTimeout(r, 650));
      }
    }

    if (options.maxLimitEnabled && allMedia.length > options.maxLimitCount) {
      allMedia.length = options.maxLimitCount;
      jobState.totalFound = allMedia.length;
      jobState.totalImages = allMedia.filter((m) => m.type === 'image').length;
      jobState.totalVideos = allMedia.filter((m) => m.type === 'video').length;
    }

    if (abortRequested) {
      jobState.status = 'cancelled';
      broadcastState('Backup cancelled.');
      return;
    }

    const totalLinksCount = bookmarkLinks.length + likeLinks.length;
    jobState.totalLinks = totalLinksCount;

    // ==================== PACKAGING RULE 1–3: LINKS ONLY (.txt, NO JSZip) ====================
    if (isLinksOnly) {
      if (totalLinksCount === 0) {
        jobState.status = 'completed';
        jobState.errorCode = 'NO_MEDIA';
        jobState.outputFilename = '';
        broadcastState('No links found in selected collections.');
        return;
      }

      let txtFilename;
      let txtContent;

      if (bmLinksMode && lkLinksMode) {
        txtFilename = 'My_Account_Links.txt';
        const sections = [];
        sections.push(`=== BOOKMARKS (${bookmarkLinks.length}) ===\n${bookmarkLinks.join('\n')}`);
        sections.push(`=== LIKES (${likeLinks.length}) ===\n${likeLinks.join('\n')}`);
        txtContent = sections.join('\n\n') + '\n';
      } else if (bmLinksMode) {
        txtFilename = 'My_Bookmarks_Links.txt';
        txtContent = bookmarkLinks.join('\n') + '\n';
      } else {
        txtFilename = 'My_Likes_Links.txt';
        txtContent = likeLinks.join('\n') + '\n';
      }

      jobState.downloadMode = 'links';
      jobState.backupFilename = txtFilename;
      jobState.outputFilename = txtFilename;
      jobState.status = 'downloading';
      jobState.zipProgress = 100;

      broadcastState(`Exporting ${totalLinksCount} links to ${txtFilename}...`);
      await triggerTextFileDownload(txtContent, txtFilename);

      jobState.status = 'completed';
      broadcastState(`Done! Exported ${totalLinksCount} links to '${txtFilename}'.`);
      return;
    }

    // ==================== EMPTY CHECK (MEDIA OR MIXED) ====================
    if (allMedia.length === 0 && totalLinksCount === 0) {
      jobState.status = 'completed';
      jobState.errorCode = 'NO_MEDIA';
      jobState.outputFilename = '';
      broadcastState('Backup complete: No media or links found in selected collections.');
      return;
    }

    // ==================== PACKAGING RULE 5: MEDIA-ONLY SMART SINGLE FILE ====================
    if (!isMixedMode && allMedia.length === 1) {
      const singleItem = allMedia[0];
      const singleFilename = buildSingleFilename(singleItem, 'backup', jobState.handle);

      jobState.downloadMode = 'single';
      jobState.outputFilename = singleFilename;
      jobState.status = 'downloading';
      jobState.totalBuffered = 1;
      jobState.zipProgress = 100;

      if (singleItem.thumbnailUrl) {
        jobState.recentThumbnails = [
          {
            id: singleItem.id,
            url: singleItem.thumbnailUrl,
            filename: singleFilename,
            type: singleItem.type
          }
        ];
      }

      broadcastState(`Downloading direct backup file: ${singleFilename}...`);
      await triggerDirectFileDownload(singleItem, singleFilename);

      jobState.status = 'completed';
      broadcastState(`Done! Backed up direct file '${singleFilename}' (No ZIP needed).`);
      return;
    }

    // ==================== PACKAGING RULE 4 & 5: ZIP (MIXED MODE OR 2+ MEDIA) ====================
    jobState.downloadMode = 'zip';
    const textFiles = [];
    if (bmLinksMode && bookmarkLinks.length > 0) {
      textFiles.push({ filename: 'bookmarks_links.txt', content: bookmarkLinks.join('\n') + '\n' });
    }
    if (lkLinksMode && likeLinks.length > 0) {
      textFiles.push({ filename: 'likes_links.txt', content: likeLinks.join('\n') + '\n' });
    }

    const cleanHandle = String(jobState.handle || 'My_Account')
      .replace(/^@+/, '')
      .replace(/[^a-zA-Z0-9_]/g, '');
    const backupFilename = isMixedMode
      ? 'My_Account_Backup.zip'
      : (cleanHandle && cleanHandle !== 'My_Account'
          ? `${cleanHandle}_Backup.zip`
          : 'My_Account_Backup.zip');
    jobState.backupFilename = backupFilename;
    jobState.outputFilename = backupFilename;
    jobState.status = allMedia.length > 0 ? 'buffering' : 'zipping';
    broadcastState(
      allMedia.length > 0
        ? `Buffering ${allMedia.length} backup media files...`
        : 'Packaging backup archive...'
    );

    const zipResult = await buildAndDownloadZip(allMedia, textFiles, backupFilename, cleanHandle);
    if (zipResult.aborted || abortRequested) {
      jobState.status = 'cancelled';
      broadcastState('Backup cancelled.');
      return;
    }

    jobState.status = 'completed';
    const summaryParts = [];
    if (jobState.totalBuffered > 0) summaryParts.push(`${jobState.totalBuffered} media`);
    if (totalLinksCount > 0) summaryParts.push(`${totalLinksCount} links`);
    broadcastState(`Done! Backed up ${summaryParts.join(' + ')} in '${backupFilename}'.`);
  } catch (err) {
    console.error('[TwitterDownloader] Backup failed:', err);
    jobState.status = 'error';
    jobState.errorCode = err.code || (isNetworkError(err) ? 'NETWORK_ERROR' : 'UNKNOWN');
    jobState.errorMessage = err.message;
    broadcastState(`Backup Error: ${err.message}`);
  }
}

// Runtime message handler for popup commands
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'RESOLVE_PROFILE') {
    (async () => {
      try {
        const cleanHandle = String(message.handle || '')
          .trim()
          .replace(/^@+/, '')
          .replace(/[^a-zA-Z0-9_]/g, '');
        if (!cleanHandle) {
          sendResponse({ ok: false, error: 'Invalid profile handle.', errorCode: 'RESOLVE_FAILED' });
          return;
        }

        // Fast-path: check users already intercepted by inject.js on the active X tab
        const cached = dynamicConfig.resolvedUsers[cleanHandle.toLowerCase()];
        if (cached && cached.userId) {
          sendResponse({
            ok: true,
            userId: cached.userId,
            avatarUrl: cached.avatarUrl ? upgradeAvatarUrl(cached.avatarUrl) : null
          });
          return;
        }

        const session = await extractSessionCookies();
        // Only report AUTH_EXPIRED if BOTH auth_token and ct0 are genuinely missing across x.com & twitter.com
        if (!session.ct0 && !session.authToken) {
          sendResponse({
            ok: false,
            error: 'Not logged into X/Twitter (missing ct0 and auth_token cookies). Please sign in and refresh.',
            errorCode: 'AUTH_EXPIRED'
          });
          return;
        }
        if (!session.ct0 || !session.authToken) {
          const missing = !session.ct0 ? 'ct0' : 'auth_token';
          sendResponse({
            ok: false,
            error: `Incomplete X session (missing '${missing}' cookie). Refresh the X tab.`,
            errorCode: 'RESOLVE_FAILED'
          });
          return;
        }

        const resolved = await resolveUserId(cleanHandle, session);
        sendResponse({
          ok: true,
          userId: resolved.userId,
          avatarUrl: resolved.avatarUrl || null
        });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err.message,
          errorCode: err.code || (isNetworkError(err) ? 'NETWORK_ERROR' : 'RESOLVE_FAILED')
        });
      }
    })();
    return true;
  }
  if (message.action === 'GET_LOGGED_IN_USER' || message.action === 'GET_AUTH_USER') {
    (async () => {
      try {
        if (cachedAuthUser && cachedAuthUser.avatarUrl) {
          sendResponse({ ok: true, user: cachedAuthUser });
          return;
        }

        const session = await extractSessionCookies();
        if (!session.ct0 || !session.authToken) {
          sendResponse({ ok: false, error: 'Not authenticated on Twitter/X' });
          return;
        }

        const user = await getAuthenticatedUser(session);
        if (user && (user.avatarUrl || user.userId || user.screenName)) {
          cachedAuthUser = user;
          sendResponse({ ok: true, user });
        } else {
          sendResponse({ ok: false, error: 'User profile not found' });
        }
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true; // Keep message channel open for async response
  }
  if (message.action === 'START_JOB') {
    const targetHandle = message.twitterHandle || message.handle || 'Twitter';
    startExtractionJob(targetHandle, message.userId, message.options, message.avatarUrl);
    sendResponse({ ok: true });
    return true;
  }
  if (message.action === 'START_BACKUP_JOB') {
    startBackupJob(message.options);
    sendResponse({ ok: true });
    return true;
  }
  if (message.action === 'OFFSCREEN_BUFFER_PROGRESS') {
    jobState.status = 'buffering';
    jobState.totalBuffered = message.bufferedCount || jobState.totalBuffered;
    const item = message.item;
    if (item && item.thumbnailUrl && !jobState.recentThumbnails.some((t) => t.id === item.id)) {
      jobState.recentThumbnails.unshift({
        id: item.id,
        url: item.thumbnailUrl,
        filename: item.filename,
        type: item.type
      });
      if (jobState.recentThumbnails.length > 8) jobState.recentThumbnails.pop();
    }
    const total = message.totalMedia || jobState.totalFound || 1;
    const pct = Math.round((jobState.totalBuffered / total) * 100);
    broadcastState(`Buffering media: ${jobState.totalBuffered}/${total} (${pct}%)...`);
    sendResponse({ ok: true });
    return true;
  }
  if (message.action === 'OFFSCREEN_ZIP_PROGRESS') {
    jobState.status = 'zipping';
    jobState.zipProgress = message.percent || 0;
    broadcastState(`Compressing ZIP: ${jobState.zipProgress}% (${message.currentIndex}/${message.total})`);
    sendResponse({ ok: true });
    return true;
  }
  if (message.action === 'CANCEL_JOB') {
    abortRequested = true;
    chrome.runtime.sendMessage({ target: 'offscreen', action: 'ABORT_OFFSCREEN_JOB' }).catch(() => {});
    jobState.status = 'cancelled';
    broadcastState('Job cancelled.');
    sendResponse({ ok: true, activeJob });
    return true;
  }
  if (message.action === 'RESET_JOB_STATE') {
    if (activeJob.status !== 'running' && activeJob.status !== 'packaging') {
      jobState.status = 'idle';
      jobState.errorMessage = null;
      jobState.errorCode = null;
      jobState.totalFound = 0;
      jobState.totalImages = 0;
      jobState.totalVideos = 0;
      jobState.totalLinks = 0;
      jobState.totalBuffered = 0;
      jobState.zipProgress = 0;
      jobState.recentThumbnails = [];
      jobState.outputFilename = '';
      broadcastState('Ready');
    }
    sendResponse({ ok: true, activeJob });
    return true;
  }
  if (message.action === 'GET_JOB_STATE' || message.action === 'GET_STATE') {
    activeJob = buildActiveJob();
    sendResponse({ activeJob, state: activeJob });
    return true;
  }
  if (message.action === 'STORE_INTERCEPTED_CREDENTIALS') {
    if (message.payload?.bearerToken) {
      dynamicConfig.bearerToken = message.payload.bearerToken;
    }
    if (message.payload?.queryIds) {
      dynamicConfig.queryIds = { ...dynamicConfig.queryIds, ...message.payload.queryIds };
    }
    if (message.payload?.features) {
      dynamicConfig.features = message.payload.features;
    }
    if (message.payload?.resolvedUsers && typeof message.payload.resolvedUsers === 'object') {
      dynamicConfig.resolvedUsers = {
        ...dynamicConfig.resolvedUsers,
        ...message.payload.resolvedUsers
      };
    }
    sendResponse({ ok: true });
    return true;
  }
  if (message.action === 'DOWNLOAD_SINGLE_MEDIA') {
    (async () => {
      try {
        const cleanUser =
          String(message.username || 'x_media')
            .replace(/^@+/, '')
            .replace(/[^a-zA-Z0-9_]/g, '') || 'x_media';
        const cleanTweetId =
          String(message.tweetId || Date.now()).replace(/[^0-9]/g, '') || String(Date.now());
        const idx = Math.max(1, parseInt(message.mediaIndex, 10) || 1);

        if (message.mediaType === 'image') {
          if (!message.url || typeof message.url !== 'string') {
            sendResponse({ ok: false, error: 'Missing image URL.' });
            return;
          }
          const orig = toOriginalQualityUrl(message.url);
          const extName = String(orig.format || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
          const filename = `${cleanUser}_${cleanTweetId}_img${idx}.${extName}`;
          currentDownloadFilename = filename;

          const downloadId = await new Promise((resolve, reject) => {
            chrome.downloads.download(
              {
                url: orig.url,
                filename: filename,
                conflictAction: 'uniquify',
                saveAs: false
              },
              (id) => {
                if (chrome.runtime.lastError) {
                  currentDownloadFilename = null;
                  reject(new Error(chrome.runtime.lastError.message));
                } else {
                  currentDownloadId = id;
                  resolve(id);
                }
              }
            );
          });
          sendResponse({ ok: true, downloadId, filename });
          return;
        }

        if (message.mediaType === 'video') {
          if (!message.tweetId) {
            sendResponse({ ok: false, error: 'Could not determine tweet ID for video.' });
            return;
          }
          const session = await extractSessionCookies();
          if (!session.ct0 || !session.authToken) {
            sendResponse({ ok: false, error: 'Sign in to X to download videos.' });
            return;
          }

          const resolved = await resolveTweetVideoMp4(
            cleanTweetId,
            session,
            Math.max(0, (parseInt(message.mediaIndex, 10) || 1) - 1)
          );
          if (resolved.isGif) {
            sendResponse({ ok: false, error: 'GIFs are excluded.' });
            return;
          }

          const finalUser = resolved.screenName || cleanUser;
          const filename = `${finalUser}_${cleanTweetId}_vid${idx}.mp4`;
          currentDownloadFilename = filename;

          const downloadId = await new Promise((resolve, reject) => {
            chrome.downloads.download(
              {
                url: resolved.videoUrl,
                filename: filename,
                conflictAction: 'uniquify',
                saveAs: false
              },
              (id) => {
                if (chrome.runtime.lastError) {
                  currentDownloadFilename = null;
                  reject(new Error(chrome.runtime.lastError.message));
                } else {
                  currentDownloadId = id;
                  resolve(id);
                }
              }
            );
          });
          sendResponse({ ok: true, downloadId, filename });
          return;
        }

        sendResponse({ ok: false, error: 'Unsupported media type.' });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || 'Download failed.' });
      }
    })();
    return true;
  }
});

/**
 * Resolves the highest-bitrate video/mp4 URL for a single tweet via authenticated GraphQL
 * (TweetResultByRestId -> TweetDetail fallback). Strictly skips animated_gif entries.
 */
async function resolveTweetVideoMp4(tweetId, session, videoIndex = 0) {
  const headers = buildApiHeaders(session.ct0);
  const features = dynamicConfig.features || GRAPHQL_FEATURES;

  function findVideosInPayload(json) {
    const foundVideos = [];
    let sawGif = false;
    let authorScreenName = null;

    function inspectTweet(tweet) {
      if (!tweet || typeof tweet !== 'object') return;
      const t = tweet.__typename === 'TweetWithVisibilityResults' ? tweet.tweet : tweet;
      if (!t || !t.legacy) return;

      const tId = String(t.rest_id || t.legacy.id_str || '');
      if (tId && tId !== String(tweetId)) return;

      const userRes = t.core?.user_results?.result;
      const sn = userRes?.legacy?.screen_name || userRes?.core?.screen_name;
      if (sn && !authorScreenName) {
        authorScreenName = String(sn).replace(/[^a-zA-Z0-9_]/g, '');
      }

      const rawMedia = t.legacy.extended_entities?.media || t.legacy.entities?.media || [];
      for (const item of rawMedia) {
        if (item.type === 'animated_gif') {
          sawGif = true;
          continue;
        }
        if (item.type === 'video') {
          const bestUrl = getBestVideoVariant(item.video_info);
          if (bestUrl && !foundVideos.some((v) => v.videoUrl === bestUrl)) {
            foundVideos.push({
              videoUrl: bestUrl,
              mediaId: item.id_str || String(foundVideos.length + 1)
            });
          }
        }
      }
    }

    function walk(node) {
      if (!node || typeof node !== 'object') return;
      if (node.__typename === 'Tweet' || node.__typename === 'TweetWithVisibilityResults') {
        inspectTweet(node);
      }
      if (node.tweetResult?.result) inspectTweet(node.tweetResult.result);
      if (node.tweet_results?.result) inspectTweet(node.tweet_results.result);
      if (Array.isArray(node)) {
        for (const el of node) walk(el);
      } else {
        for (const k of Object.keys(node)) walk(node[k]);
      }
    }

    walk(json?.data || json);
    return { foundVideos, sawGif, authorScreenName };
  }

  let lastError = null;

  // 1. Try TweetResultByRestId
  const restIds = Array.from(
    new Set([dynamicConfig.queryIds['TweetResultByRestId'], ...TWEET_RESULT_BY_REST_ID_QUERY_IDS].filter(Boolean))
  );
  const restVars = {
    tweetId: String(tweetId),
    withCommunity: false,
    includePromotedContent: false,
    withVoice: false
  };

  for (const qId of restIds) {
    try {
      const url = `${session.baseUrl}/i/api/graphql/${qId}/TweetResultByRestId?variables=${encodeURIComponent(
        JSON.stringify(restVars)
      )}&features=${encodeURIComponent(JSON.stringify(features))}`;
      const resp = await fetch(url, { method: 'GET', headers, credentials: 'include' });
      if (resp.status === 401) throw createTypedError('Session expired (401).', 'AUTH_EXPIRED');
      if (resp.status === 429) throw createTypedError('Rate limit reached (429).', 'RATE_LIMIT');
      if (!resp.ok) {
        lastError = new Error(`HTTP ${resp.status}`);
        continue;
      }
      const json = await resp.json();
      const { foundVideos, sawGif, authorScreenName } = findVideosInPayload(json);
      if (foundVideos.length > 0) {
        const chosen = foundVideos[videoIndex] || foundVideos[0];
        return { videoUrl: chosen.videoUrl, mediaId: chosen.mediaId, screenName: authorScreenName };
      }
      if (sawGif) return { isGif: true };
    } catch (err) {
      if (err.code === 'AUTH_EXPIRED' || err.code === 'RATE_LIMIT') throw err;
      lastError = err;
    }
  }

  // 2. Fallback: TweetDetail
  const detailIds = Array.from(
    new Set([dynamicConfig.queryIds['TweetDetail'], ...TWEET_DETAIL_QUERY_IDS].filter(Boolean))
  );
  const detailVars = {
    focalTweetId: String(tweetId),
    with_rux_injections: false,
    rankingMode: 'Relevance',
    includePromotedContent: true,
    withCommunity: true,
    withQuickPromoteEligibilityTweetFields: true,
    withBirdwatchNotes: true,
    withVoice: true
  };

  for (const qId of detailIds) {
    try {
      const url = `${session.baseUrl}/i/api/graphql/${qId}/TweetDetail?variables=${encodeURIComponent(
        JSON.stringify(detailVars)
      )}&features=${encodeURIComponent(JSON.stringify(features))}`;
      const resp = await fetch(url, { method: 'GET', headers, credentials: 'include' });
      if (resp.status === 401) throw createTypedError('Session expired (401).', 'AUTH_EXPIRED');
      if (resp.status === 429) throw createTypedError('Rate limit reached (429).', 'RATE_LIMIT');
      if (!resp.ok) {
        lastError = new Error(`HTTP ${resp.status}`);
        continue;
      }
      const json = await resp.json();
      const { foundVideos, sawGif, authorScreenName } = findVideosInPayload(json);
      if (foundVideos.length > 0) {
        const chosen = foundVideos[videoIndex] || foundVideos[0];
        return { videoUrl: chosen.videoUrl, mediaId: chosen.mediaId, screenName: authorScreenName };
      }
      if (sawGif) return { isGif: true };
    } catch (err) {
      if (err.code === 'AUTH_EXPIRED' || err.code === 'RATE_LIMIT') throw err;
      lastError = err;
    }
  }

  throw lastError || new Error('Could not resolve MP4 video stream for this post.');
}
