/**
 * popup.js - Manages user interactions in "XDow",
 * supports Profile Media archiver, Backup Data (My Account) features,
 * multilingual Arabic/English localization (i18n) with instant RTL switching,
 * connects to active tab, renders dynamic user avatar, manages media filters & max limit,
 * and tracks in-memory single-ZIP batch progress.
 */

const ext = globalThis.browser || globalThis.chrome;

const TRANSLATIONS = {
  en: {
    brandName: 'XDow',
    appSubtitle: 'High-speed in-memory media archiver',
    langSwitchText: 'AR',
    tabProfile: 'Profile',
    tabBackup: 'Backup',
    detectingProfile: 'Detecting profile...',
    checking: 'Checking',
    resolving: 'Resolving...',
    resolveFailed: 'Unavailable',
    scanningTab: 'Scanning active tab',
    profileReady: 'Ready',
    reloadTab: 'Reload Tab',
    notOnTwitter: 'Open x.com or twitter.com',
    noProfileDetected: 'No Profile Detected',
    inactive: 'Inactive',
    timelineFeed: 'Timeline / Feed',
    notAProfile: 'Not a Profile',
    openProfilePrompt: 'Open an individual profile (e.g. x.com/NASA)',
    profileRequiredTitle: 'Profile required',
    profileRequiredDesc: 'Navigate to any Twitter/X profile (e.g. <code>x.com/NASA</code>) to archive media.',
    pleaseRefreshTab: 'Please refresh tab',
    extensionReloadedNotice: 'Extension reloaded; refresh tab to connect',
    resolvingIdViaApi: 'Resolving ID via API...',
    mediaSelectionTitle: 'MEDIA SELECTION',
    mediaSelectionHint: 'Custom Extraction Filters',
    toggleImagesName: 'Images',
    toggleImagesSub: 'Original Quality',
    toggleVideosName: 'Videos',
    toggleVideosSub: 'Highest Bitrate MP4',
    toggleRepostsName: 'Reposts',
    toggleRepostsSub: 'Retweeted Media',
    toggleLimitName: 'Max Limit',
    toggleLimitSub: 'Cap items to extract',
    backupTitle: 'My Account',
    badgeBackup: 'Session',
    backupSub: 'Bookmarks & Likes',
    backupSourcesTitle: 'BACKUP SOURCES',
    backupSourcesHint: 'Personal Media Collections',
    toggleBookmarksName: 'Bookmarks',
    toggleBookmarksSub: 'Saved Bookmarks Media',
    toggleLikesName: 'Likes',
    toggleLikesSub: 'Liked Tweets Media',
    modeMedia: 'Media',
    modeLinks: 'Links (.txt)',
    statusReady: 'Ready',
    statusReadyBackup: 'Ready',
    statusScanningApi: 'Scanning',
    statusScanningBackup: 'Scanning',
    statusBuffering: 'Buffering',
    statusZipping: 'Zipping',
    statusDownloading: 'Downloading',
    statusComplete: 'Done',
    statusCancelled: 'Cancelled',
    statusNoMedia: 'No Media',
    statusNoMediaDesc: 'No matching media found.',
    statusScanningShort: 'Scanning...',
    statusError: 'Error',
    statTotal: 'Total Media',
    statImages: 'Images',
    statVideos: 'Videos',
    statTotalShort: 'total',
    statImagesShort: 'img',
    statVideosShort: 'vid',
    statLinksShort: 'links',
    recentBuffered: 'Buffered',
    itemsCountSuffix: 'buffered',
    btnDownload: 'Download Media (Single ZIP)',
    btnDownloadDirect: 'Download Media (Direct File)',
    btnStartBackup: 'Start Backup (Single ZIP)',
    btnStartBackupDirect: 'Start Backup (Direct File)',
    btnExportLinks: 'Export Links (.txt)',
    btnCancel: 'Cancel',
    targetPrefix: 'Target:',
    targetDirectSingle: 'Direct single file',
    onePromptSuffix: '(1 Prompt)',
    featureTag: 'Original Photos • Highest Bitrate MP4 • Smart Single/ZIP',
    creatorText: 'by n10s_exe',
    btnFollow: 'Follow',
    btnGithub: 'GitHub',
    btnSupportDev: 'Support (BNB)',
    btnCopy: 'Copy',
    btnAddressCopied: 'Copied ✓',
    btnCopiedPill: '✓ Copied',
    errSelectMedia: 'Select at least Images or Videos to download.',
    errSelectBackup: 'Select at least Bookmarks or Likes to back up.',
    errRateLimit: 'Rate limit reached (429). Wait ~15 minutes and try again.',
    errAuthExpired: 'Session expired or not signed in. Log into X and refresh.',
    errNetwork: 'Network error. Check your internet connection and retry.',
    errBufferFailed: 'Failed to download media files. Check connection and retry.'
  },
  ar: {
    brandName: 'اكس دونلودر',
    appSubtitle: 'مؤرشف وسائط فائق السرعة في الذاكرة',
    langSwitchText: 'EN',
    tabProfile: 'الملف',
    tabBackup: 'نسخ احتياطي',
    detectingProfile: 'جاري اكتشاف الملف...',
    checking: 'فحص',
    resolving: 'جاري التحقق...',
    resolveFailed: 'غير متاح',
    scanningTab: 'جاري فحص التبويب',
    profileReady: 'جاهز',
    reloadTab: 'أعد تحميل التبويب',
    notOnTwitter: 'افتح x.com أو twitter.com',
    noProfileDetected: 'لم يتم العثور على ملف شخصي',
    inactive: 'غير نشط',
    timelineFeed: 'الجدول الزمني / الخلاصات',
    notAProfile: 'ليس ملفاً شخصياً',
    openProfilePrompt: 'افتح ملفاً شخصياً مستقلاً (مثل x.com/NASA)',
    profileRequiredTitle: 'الملف الشخصي مطلوب',
    profileRequiredDesc: 'انتقل إلى أي ملف شخصي على تويتر/X (مثل <code>x.com/NASA</code>) لأرشفة وسائطه.',
    pleaseRefreshTab: 'يرجى تحديث التبويب',
    extensionReloadedNotice: 'تمت إعادة تحميل الإضافة؛ حدّث التبويب للاتصال',
    resolvingIdViaApi: 'جاري جلب المعرّف من API...',
    mediaSelectionTitle: 'تحديد الوسائط',
    mediaSelectionHint: 'فلاتر الاستخراج المخصصة',
    toggleImagesName: 'الصور',
    toggleImagesSub: 'الجودة الأصلية',
    toggleVideosName: 'الفيديوهات',
    toggleVideosSub: 'أعلى معدل بت MP4',
    toggleRepostsName: 'إعادات النشر',
    toggleRepostsSub: 'وسائط التغريدات المعاد نشرها',
    toggleLimitName: 'الحد الأقصى',
    toggleLimitSub: 'تحديد أقصى عدد للاستخراج',
    backupTitle: 'حسابي',
    badgeBackup: 'جلسة',
    backupSub: 'الإشارات والإعجابات',
    backupSourcesTitle: 'مصادر النسخ الاحتياطي',
    backupSourcesHint: 'مجموعات الوسائط الشخصية',
    toggleBookmarksName: 'الإشارات المرجعية',
    toggleBookmarksSub: 'وسائط الإشارات المحفوظة',
    toggleLikesName: 'الإعجابات',
    toggleLikesSub: 'وسائط التغريدات المعجب بها',
    modeMedia: 'الوسائط',
    modeLinks: 'روابط (.txt)',
    statusReady: 'جاهز',
    statusReadyBackup: 'جاهز',
    statusScanningApi: 'جاري الفحص',
    statusScanningBackup: 'جاري الفحص',
    statusBuffering: 'تخزين مؤقت',
    statusZipping: 'جاري الضغط',
    statusDownloading: 'جاري التحميل',
    statusComplete: 'اكتمل',
    statusCancelled: 'تم الإلغاء',
    statusNoMedia: 'لا توجد وسائط',
    statusNoMediaDesc: 'لم يتم العثور على وسائط مطابقة.',
    statusScanningShort: 'جاري الفحص...',
    statusError: 'خطأ',
    statTotal: 'إجمالي الوسائط',
    statImages: 'الصور',
    statVideos: 'الفيديوهات',
    statTotalShort: 'الكل',
    statImagesShort: 'صور',
    statVideosShort: 'فيديو',
    statLinksShort: 'رابط',
    recentBuffered: 'المخزنة',
    itemsCountSuffix: 'عنصر',
    btnDownload: 'تحميل الوسائط (ملف ZIP موحد)',
    btnDownloadDirect: 'تحميل الوسائط (ملف مباشر)',
    btnStartBackup: 'بدء النسخ الاحتياطي (ملف ZIP موحد)',
    btnStartBackupDirect: 'بدء النسخ الاحتياطي (ملف مباشر)',
    btnExportLinks: 'استخراج الروابط (.txt)',
    btnCancel: 'إلغاء',
    targetPrefix: 'الهدف:',
    targetDirectSingle: 'ملف واحد مباشر',
    onePromptSuffix: '(إشعار حفظ واحد)',
    featureTag: 'صور أصلية • أعلى جودة MP4 • ملف مباشر أو أرشيف ZIP ذكي',
    creatorText: 'بواسطة n10s_exe',
    btnFollow: 'متابعة',
    btnGithub: 'جيت هاب',
    btnSupportDev: 'دعم (BNB)',
    btnCopy: 'نسخ',
    btnAddressCopied: 'تم النسخ ✓',
    btnCopiedPill: '✓ تم النسخ',
    errSelectMedia: 'يرجى تحديد الصور أو الفيديوهات على الأقل للتحميل.',
    errSelectBackup: 'يرجى تحديد الإشارات المرجعية أو الإعجابات على الأقل للنسخ الاحتياطي.',
    errRateLimit: 'تم بلوغ حد الطلبات (429). انتظر 15 دقيقة وحاول مجدداً.',
    errAuthExpired: 'انتهت الجلسة أو لم يتم تسجيل الدخول. سجّل الدخول إلى X وحدّث الصفحة.',
    errNetwork: 'خطأ في الشبكة. تحقق من اتصالك بالإنترنت وحاول مجدداً.',
    errBufferFailed: 'فشل تحميل ملفات الوسائط. تحقق من الاتصال وحاول مجدداً.'
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  // DOM Elements - Theme Switcher
  const btnThemeToggle = document.getElementById('btnThemeToggle');
  const themeIconSun = document.querySelector('.theme-icon-sun');
  const themeIconMoon = document.querySelector('.theme-icon-moon');
  let currentTheme = 'dark'; // 'dark' | 'light'

  // DOM Elements - Language Switcher
  const btnLangToggle = document.getElementById('btnLangToggle');
  const langSwitchText = document.getElementById('langSwitchText');

  // DOM Elements - Mode Switching
  const tabProfile = document.getElementById('tabProfile');
  const tabBackup = document.getElementById('tabBackup');
  const profileSection = document.getElementById('profileSection');
  const backupSection = document.getElementById('backupSection');

  // DOM Elements - Profile Section
  const targetHandleEl = document.getElementById('targetHandle');
  const targetUserIdEl = document.getElementById('targetUserId');
  const statusBadgeEl = document.getElementById('statusBadge');
  const profileAvatarImg = document.getElementById('profileAvatarImg');
  const profileAvatarFallback = document.getElementById('profileAvatarFallback');
  const notOnTwitterBanner = document.getElementById('notOnTwitterBanner');

  // DOM Elements - Backup Section
  const toggleBackupBookmarks = document.getElementById('toggleBackupBookmarks');
  const toggleBackupLikes = document.getElementById('toggleBackupLikes');
  const bookmarksModeRow = document.getElementById('bookmarksModeRow');
  const bookmarksModeMedia = document.getElementById('bookmarksModeMedia');
  const bookmarksModeLinks = document.getElementById('bookmarksModeLinks');
  const likesModeRow = document.getElementById('likesModeRow');
  const likesModeMedia = document.getElementById('likesModeMedia');
  const likesModeLinks = document.getElementById('likesModeLinks');
  const backupAvatarImg = document.getElementById('backupAvatarImg');
  const backupAvatarFallback = document.getElementById('backupAvatarFallback');

  // DOM Elements - Progress & Stats (Shared)
  const statusMessageEl = document.getElementById('statusMessage');
  const progressPercentageEl = document.getElementById('progressPercentage');
  const progressBarEl = document.getElementById('progressBar');
  const spinnerIcon = document.getElementById('spinnerIcon');
  const mediaStatsGroup = document.getElementById('mediaStatsGroup');
  const mixedStatsSep = document.getElementById('mixedStatsSep');
  const linksStatsGroup = document.getElementById('linksStatsGroup');
  const statTotalEl = document.getElementById('statTotal');
  const statImagesEl = document.getElementById('statImages');
  const statVideosEl = document.getElementById('statVideos');
  const statLinksEl = document.getElementById('statLinks');

  // DOM Elements - Media Selection & Limit (Shared)
  const toggleImages = document.getElementById('toggleImages');
  const toggleVideos = document.getElementById('toggleVideos');
  const toggleReposts = document.getElementById('toggleReposts');
  const toggleLimit = document.getElementById('toggleLimit');
  const limitInput = document.getElementById('limitInput');

  // DOM Elements - Previews & Actions
  const previewSection = document.getElementById('previewSection');
  const previewCountEl = document.getElementById('previewCount');
  const thumbnailGrid = document.getElementById('thumbnailGrid');
  const btnDownload = document.getElementById('btnDownload');
  const btnDownloadText = document.getElementById('btnDownloadText');
  const btnStartBackup = document.getElementById('btnStartBackup');
  const btnStartBackupText = document.getElementById('btnStartBackupText');
  const btnCancel = document.getElementById('btnCancel');
  const destFolderText = document.getElementById('destFolderText');

  // DOM Elements - Creator & Footer Actions
  const linkFollowX = document.getElementById('linkFollowX');
  const linkGithub = document.getElementById('linkGithub');
  const btnDonateBnb = document.getElementById('btnDonateBnb') || document.getElementById('btnDonateUsdt');
  const supportBtnText = document.getElementById('supportBtnText');
  const copyBadgeText = document.getElementById('copyBadgeText');

  let activeHandle = null;
  let activeUserId = null;
  let activeAvatarUrl = null;
  let loggedInAvatarUrl = null;
  let isJobRunning = false;
  let currentMode = 'profile'; // 'profile' | 'backup'
  let currentLang = 'en';     // 'en' | 'ar'
  let bookmarksMode = 'media'; // 'media' | 'links'
  let likesMode = 'media';     // 'media' | 'links'
  let latestJobState = null;
  // Profile resolution state: 'checking' | 'not_twitter' | 'not_profile' | 'reload_tab' | 'resolving' | 'ready' | 'resolve_error'
  let profileStatus = 'checking';
  let profileResolveErrorCode = null;
  let profileResolveErrorRaw = null;

  /**
   * Helper to fetch translated text by key.
   */
  function t(key) {
    return TRANSLATIONS[currentLang]?.[key] || TRANSLATIONS['en']?.[key] || key;
  }

  /**
   * Translates typed backend error codes into user-friendly EN/AR messages.
   */
  function localizeError(errorCode, fallbackMsg) {
    switch (errorCode) {
      case 'RATE_LIMIT':
        return t('errRateLimit');
      case 'AUTH_EXPIRED':
        return t('errAuthExpired');
      case 'NETWORK_ERROR':
        return t('errNetwork');
      case 'BUFFER_FAILED':
        return t('errBufferFailed');
      default:
        return fallbackMsg || t('statusError');
    }
  }

  /**
   * Returns a safe clamped Max Media Limit (>= 1, <= 50000).
   */
  function getClampedLimit() {
    const parsed = parseInt(limitInput.value, 10);
    if (isNaN(parsed) || parsed < 1) return 1;
    if (parsed > 50000) return 50000;
    return parsed;
  }

  /**
   * Returns true when Max Media Limit is enabled and set strictly to 1 (Smart Single-File mode).
   */
  function isSingleFileMode() {
    return Boolean(toggleLimit.checked && parseInt(limitInput.value, 10) === 1);
  }

  /**
   * Computes current Backup packaging mode (Links-only, Mixed, or Media-only) and target filename.
   */
  function getBackupPackagingInfo() {
    const bmOn = Boolean(toggleBackupBookmarks?.checked);
    const lkOn = Boolean(toggleBackupLikes?.checked);
    const bmLinks = bmOn && bookmarksMode === 'links';
    const lkLinks = lkOn && likesMode === 'links';
    const bmMedia = bmOn && bookmarksMode !== 'links';
    const lkMedia = lkOn && likesMode !== 'links';
    const isLinksOnly = (bmLinks || lkLinks) && !bmMedia && !lkMedia;
    const isMixed = (bmLinks || lkLinks) && (bmMedia || lkMedia);

    let targetFilename = 'My_Account_Backup.zip';
    if (isLinksOnly) {
      if (bmLinks && lkLinks) targetFilename = 'My_Account_Links.txt';
      else if (bmLinks) targetFilename = 'My_Bookmarks_Links.txt';
      else targetFilename = 'My_Likes_Links.txt';
    }

    return { bmOn, lkOn, bmLinks, lkLinks, bmMedia, lkMedia, isLinksOnly, isMixed, targetFilename };
  }

  /**
   * Shows/hides inline Media vs Links counters based on active tab & job state.
   */
  function updateStatsVisibility(state) {
    if (!mediaStatsGroup || !linksStatsGroup || !mixedStatsSep) return;

    const isBackupContext = currentMode === 'backup' || (isJobRunning && state?.jobType === 'backup');
    if (!isBackupContext) {
      mediaStatsGroup.classList.remove('hidden');
      mixedStatsSep.classList.add('hidden');
      linksStatsGroup.classList.add('hidden');
      return;
    }

    const info = getBackupPackagingInfo();
    const stateLinksOnly = state?.jobType === 'backup' && state?.downloadMode === 'links';
    const hasStateLinks = (state?.totalLinks || 0) > 0;
    const hasStateMedia = (state?.totalFound || 0) > 0;

    if (info.isLinksOnly || (stateLinksOnly && !hasStateMedia)) {
      mediaStatsGroup.classList.add('hidden');
      mixedStatsSep.classList.add('hidden');
      linksStatsGroup.classList.remove('hidden');
    } else if (info.isMixed || (hasStateLinks && hasStateMedia)) {
      mediaStatsGroup.classList.remove('hidden');
      mixedStatsSep.classList.remove('hidden');
      linksStatsGroup.classList.remove('hidden');
    } else {
      mediaStatsGroup.classList.remove('hidden');
      mixedStatsSep.classList.add('hidden');
      linksStatsGroup.classList.add('hidden');
    }
  }

  /**
   * Syncs collapsible Bookmarks / Likes format sub-rows and active pill states.
   */
  function updateBackupSubRowsUI() {
    if (bookmarksModeRow) {
      bookmarksModeRow.classList.toggle('collapsed', !toggleBackupBookmarks.checked);
    }
    if (likesModeRow) {
      likesModeRow.classList.toggle('collapsed', !toggleBackupLikes.checked);
    }
    if (bookmarksModeMedia && bookmarksModeLinks) {
      bookmarksModeMedia.classList.toggle('active', bookmarksMode !== 'links');
      bookmarksModeLinks.classList.toggle('active', bookmarksMode === 'links');
    }
    if (likesModeMedia && likesModeLinks) {
      likesModeMedia.classList.toggle('active', likesMode !== 'links');
      likesModeLinks.classList.toggle('active', likesMode === 'links');
    }
    updateStatsVisibility(latestJobState);
    updateActionButtonText();
    updateDestFolderText();
  }

  /**
   * Dynamically updates action button labels between Single ZIP, Direct File, and Export Links (.txt).
   */
  function updateActionButtonText() {
    const singleMode = isSingleFileMode();
    if (btnDownloadText) {
      btnDownloadText.textContent = singleMode ? t('btnDownloadDirect') : t('btnDownload');
    }
    if (btnStartBackupText) {
      const info = getBackupPackagingInfo();
      if (info.isLinksOnly) {
        btnStartBackupText.textContent = t('btnExportLinks');
      } else if (info.isMixed) {
        btnStartBackupText.textContent = t('btnStartBackup');
      } else {
        btnStartBackupText.textContent = singleMode ? t('btnStartBackupDirect') : t('btnStartBackup');
      }
    }
  }

  /**
   * Formats dynamic ZIP filename with LTR isolation in RTL modes.
   */
  function formatDestText(zipName) {
    if (currentLang === 'ar') {
      return `${t('targetPrefix')} <span dir="ltr" class="ltr-isolated">${zipName}</span> ${t('onePromptSuffix')}`;
    }
    return `${t('targetPrefix')} ${zipName} ${t('onePromptSuffix')}`;
  }

  function updateDestFolderText() {
    if (currentMode === 'backup') {
      const info = getBackupPackagingInfo();
      if (info.isLinksOnly) {
        destFolderText.textContent = info.targetFilename;
        return;
      }
      if (info.isMixed) {
        destFolderText.textContent = 'My_Account_Backup.zip';
        return;
      }
      if (isSingleFileMode()) {
        destFolderText.textContent = t('targetDirectSingle');
        return;
      }
      const name =
        latestJobState?.jobType === 'backup' &&
        latestJobState?.backupFilename &&
        latestJobState.backupFilename.endsWith('.zip')
          ? latestJobState.backupFilename
          : 'My_Account_Backup.zip';
      destFolderText.textContent = name;
      return;
    }

    if (isSingleFileMode()) {
      destFolderText.textContent = t('targetDirectSingle');
      return;
    }
    const name = activeHandle ? `${activeHandle}_Media.zip` : '[Handle]_Media.zip';
    destFolderText.textContent = name;
  }

  /**
   * Keeps the Profile Card UI synchronized with profileStatus and currentLang.
   * Ensures "PROFILE READY" only turns green AFTER activeUserId is resolved.
   */
  function updateProfileCardUI() {
    switch (profileStatus) {
      case 'ready':
        notOnTwitterBanner.classList.add('hidden');
        targetHandleEl.textContent = `@${activeHandle}`;
        targetUserIdEl.textContent = `ID: ${activeUserId}`;
        if (!isJobRunning) {
          statusBadgeEl.textContent = t('profileReady');
          statusBadgeEl.className = 'status-badge badge-ready';
        }
        break;

      case 'resolving':
        notOnTwitterBanner.classList.add('hidden');
        targetHandleEl.textContent = `@${activeHandle}`;
        targetUserIdEl.textContent = t('resolvingIdViaApi');
        if (!isJobRunning) {
          statusBadgeEl.textContent = t('resolving');
          statusBadgeEl.className = 'status-badge badge-resolving';
        }
        break;

      case 'resolve_error':
        notOnTwitterBanner.classList.add('hidden');
        targetHandleEl.textContent = activeHandle ? `@${activeHandle}` : t('noProfileDetected');
        targetUserIdEl.textContent =
          profileResolveErrorCode === 'AUTH_EXPIRED'
            ? localizeError(profileResolveErrorCode, profileResolveErrorRaw)
            : (profileResolveErrorRaw || t('resolvingIdViaApi'));
        if (!isJobRunning) {
          if (profileResolveErrorCode === 'AUTH_EXPIRED') {
            statusBadgeEl.textContent = t('resolveFailed');
            statusBadgeEl.className = 'status-badge badge-error';
          } else {
            statusBadgeEl.textContent = t('resolving');
            statusBadgeEl.className = 'status-badge badge-idle';
          }
        }
        break;

      case 'reload_tab':
        targetHandleEl.textContent = t('pleaseRefreshTab');
        targetUserIdEl.textContent = t('extensionReloadedNotice');
        statusBadgeEl.textContent = t('reloadTab');
        statusBadgeEl.className = 'status-badge badge-idle';
        break;

      case 'not_twitter':
        notOnTwitterBanner.classList.remove('hidden');
        targetHandleEl.textContent = t('noProfileDetected');
        targetUserIdEl.textContent = t('notOnTwitter');
        statusBadgeEl.textContent = t('inactive');
        statusBadgeEl.className = 'status-badge badge-idle';
        break;

      case 'not_profile':
        notOnTwitterBanner.classList.remove('hidden');
        targetHandleEl.textContent = t('timelineFeed');
        targetUserIdEl.textContent = t('openProfilePrompt');
        statusBadgeEl.textContent = t('notAProfile');
        statusBadgeEl.className = 'status-badge badge-idle';
        break;

      case 'checking':
      default:
        targetHandleEl.textContent = t('detectingProfile');
        targetUserIdEl.textContent = t('scanningTab');
        statusBadgeEl.textContent = t('checking');
        statusBadgeEl.className = 'status-badge badge-idle';
        break;
    }
  }

  /**
   * Sets active language, toggles RTL layout, and updates all translated elements.
   */
  function setLanguage(lang) {
    currentLang = lang === 'ar' ? 'ar' : 'en';
    Promise.resolve(ext.storage.local.set({ userLanguage: currentLang })).catch(() => {});

    // 1. Flip DOM direction and language attribute
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = currentLang;
    document.title = t('brandName');

    // 2. Update language switcher button text
    if (langSwitchText) {
      langSwitchText.textContent = t('langSwitchText');
    }

    // 3. Translate all static data-i18n attributes
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) {
        el.textContent = TRANSLATIONS[currentLang][key];
      }
    });

    // 4. Translate all formatted data-i18n-html attributes safely via DOM APIs
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      const raw = TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key];
      if (!raw) return;
      const parts = String(raw).split(/(<code>.*?<\/code>)/g);
      const frag = document.createDocumentFragment();
      for (const part of parts) {
        if (!part) continue;
        const codeMatch = part.match(/^<code>(.*)<\/code>$/);
        if (codeMatch) {
          const codeEl = document.createElement('code');
          codeEl.textContent = codeMatch[1];
          frag.appendChild(codeEl);
        } else {
          frag.appendChild(document.createTextNode(part));
        }
      }
      el.replaceChildren(frag);
    });

    // 5. Re-apply dynamic profile card, action button text & destination preview
    updateProfileCardUI();
    updateActionButtonText();
    updateDestFolderText();

    // 6. Update dynamic state messages
    if (latestJobState && latestJobState.status !== 'idle') {
      applyJobState(latestJobState);
    } else {
      if (currentMode === 'backup') {
        validateBackupSelection();
      } else {
        validateFilterSelection();
      }
    }

    // 7. Update theme button tooltip
    if (btnThemeToggle) {
      btnThemeToggle.title = currentLang === 'ar'
        ? (currentTheme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي')
        : (currentTheme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode');
    }
  }

  /**
   * Sets active theme ('dark' | 'light'), persists it, and toggles icons.
   */
  function setTheme(theme) {
    currentTheme = theme === 'light' ? 'light' : 'dark';
    Promise.resolve(ext.storage.local.set({ userTheme: currentTheme })).catch(() => {});
    document.documentElement.setAttribute('data-theme', currentTheme);

    if (themeIconSun && themeIconMoon) {
      if (currentTheme === 'dark') {
        themeIconSun.classList.remove('hidden');
        themeIconMoon.classList.add('hidden');
        if (btnThemeToggle) {
          btnThemeToggle.title = currentLang === 'ar' ? 'التبديل إلى الوضع النهاري' : 'Switch to Light mode';
        }
      } else {
        themeIconSun.classList.add('hidden');
        themeIconMoon.classList.remove('hidden');
        if (btnThemeToggle) {
          btnThemeToggle.title = currentLang === 'ar' ? 'التبديل إلى الوضع الليلي' : 'Switch to Dark mode';
        }
      }
    }
  }

  if (btnThemeToggle) {
    btnThemeToggle.addEventListener('click', () => {
      const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
      setTheme(nextTheme);
    });
  }

  if (btnLangToggle) {
    btnLangToggle.addEventListener('click', () => {
      const nextLang = currentLang === 'en' ? 'ar' : 'en';
      setLanguage(nextLang);
    });
  }

  /**
   * Renders the dynamic avatar with fallback handling.
   */
  function renderAvatar(avatarUrl) {
    if (avatarUrl) {
      activeAvatarUrl = avatarUrl;
      profileAvatarImg.src = avatarUrl;
      profileAvatarImg.onload = () => {
        profileAvatarImg.classList.remove('hidden');
        profileAvatarFallback.classList.add('hidden');
      };
      profileAvatarImg.onerror = () => {
        profileAvatarImg.classList.add('hidden');
        profileAvatarFallback.classList.remove('hidden');
      };
    } else {
      profileAvatarImg.classList.add('hidden');
      profileAvatarFallback.classList.remove('hidden');
    }
  }

  /**
   * Renders the logged-in user avatar in the Backup card with fallback handling.
   */
  function renderBackupAvatar(avatarUrl) {
    if (!backupAvatarImg || !backupAvatarFallback) return;

    if (avatarUrl) {
      loggedInAvatarUrl = avatarUrl;
      backupAvatarImg.src = avatarUrl;
      backupAvatarImg.style.display = 'block';
      backupAvatarFallback.style.display = 'none';
      backupAvatarImg.classList.remove('hidden');
      backupAvatarFallback.classList.add('hidden');

      backupAvatarImg.onload = () => {
        backupAvatarImg.style.display = 'block';
        backupAvatarFallback.style.display = 'none';
        backupAvatarImg.classList.remove('hidden');
        backupAvatarFallback.classList.add('hidden');
      };
      backupAvatarImg.onerror = () => {
        backupAvatarImg.style.display = 'none';
        backupAvatarFallback.style.display = 'flex';
        backupAvatarImg.classList.add('hidden');
        backupAvatarFallback.classList.remove('hidden');
      };
    } else {
      backupAvatarImg.style.display = 'none';
      backupAvatarFallback.style.display = 'flex';
      backupAvatarImg.classList.add('hidden');
      backupAvatarFallback.classList.remove('hidden');
    }
  }

  /**
   * Fetches logged-in user profile with 2-step approach:
   * 1. Primary: Instant DOM extraction from active tab or any open Twitter tab
   * 2. Fallback: Background REST API (/i/api/1.1/account/verify_credentials.json)
   */
  async function fetchLoggedInUser() {
    try {
      const cacheRes = await ext.storage.local.get(['cachedMyAvatar']);
      if (cacheRes?.cachedMyAvatar) {
        renderBackupAvatar(cacheRes.cachedMyAvatar);
      }

      const tabs = await ext.tabs.query({ active: true, currentWindow: true });
      const activeTab = tabs?.[0];
      if (activeTab?.id) {
        try {
          const info = await ext.tabs.sendMessage(activeTab.id, { action: 'GET_PAGE_INFO' });
          if (info?.loggedInAvatarUrl) {
            renderBackupAvatar(info.loggedInAvatarUrl);
            Promise.resolve(ext.storage.local.set({ cachedMyAvatar: info.loggedInAvatarUrl })).catch(() => {});
            return;
          }
        } catch (e) {}

        try {
          const xTabs = await ext.tabs.query({ url: ['*://*.x.com/*', '*://*.twitter.com/*'] });
          for (const t of xTabs || []) {
            try {
              const domRes = await ext.tabs.sendMessage(t.id, { action: 'GET_LOGGED_IN_USER_DOM' });
              if (domRes?.loggedInAvatarUrl) {
                renderBackupAvatar(domRes.loggedInAvatarUrl);
                Promise.resolve(ext.storage.local.set({ cachedMyAvatar: domRes.loggedInAvatarUrl })).catch(() => {});
                return;
              }
            } catch (e) {}
          }
        } catch (e) {}
      }

      const res = await ext.runtime.sendMessage({
        action: 'GET_LOGGED_IN_USER',
        cookieStoreId: activeTab?.cookieStoreId || null
      });
      if (res && res.ok && res.user && res.user.avatarUrl) {
        renderBackupAvatar(res.user.avatarUrl);
        Promise.resolve(ext.storage.local.set({ cachedMyAvatar: res.user.avatarUrl })).catch(() => {});
      }
    } catch (e) {}
  }

  /**
   * Tab Switching: Profile Media vs Account Backup
   */
  function switchMode(mode, force = false) {
    if (isJobRunning && !force) return;
    currentMode = mode;
    if (!isJobRunning) {
      Promise.resolve(ext.storage.local.set({ activeMode: mode })).catch(() => {});
    }

    if (mode === 'profile') {
      tabProfile.classList.add('active');
      tabBackup.classList.remove('active');
      profileSection.classList.remove('hidden');
      backupSection.classList.add('hidden');

      if (!isJobRunning) {
        btnDownload.classList.remove('hidden');
        btnStartBackup.classList.add('hidden');
        updateStatsVisibility(latestJobState);
        updateActionButtonText();
        updateDestFolderText();
        validateFilterSelection();
      }
    } else {
      tabBackup.classList.add('active');
      tabProfile.classList.remove('active');
      backupSection.classList.remove('hidden');
      profileSection.classList.add('hidden');

      fetchLoggedInUser();

      if (!isJobRunning) {
        btnStartBackup.classList.remove('hidden');
        btnDownload.classList.add('hidden');
        updateBackupSubRowsUI();
        validateBackupSelection();
      }
    }
  }

  tabProfile.addEventListener('click', () => switchMode('profile'));
  tabBackup.addEventListener('click', () => switchMode('backup'));

  // Restore saved options, language & theme
  Promise.resolve(
    ext.storage.local.get(['userTheme', 'userLanguage', 'userFilters', 'backupOptions', 'activeMode', 'cachedMyAvatar'])
  ).then((res = {}) => {
      // 0. Instant logged-in avatar restoration from cache
      if (res.cachedMyAvatar) {
        renderBackupAvatar(res.cachedMyAvatar);
      }

      // 1. Theme restoration
      setTheme(res.userTheme || 'dark');

      // 2. Language restoration
      if (res.userLanguage === 'ar') {
        setLanguage('ar');
      } else {
        setLanguage('en');
      }

      // 3. User filters
      if (res.userFilters) {
        if (typeof res.userFilters.includeImages === 'boolean') {
          toggleImages.checked = res.userFilters.includeImages;
        }
        if (typeof res.userFilters.includeVideos === 'boolean') {
          toggleVideos.checked = res.userFilters.includeVideos;
        }
        if (typeof res.userFilters.includeReposts === 'boolean') {
          toggleReposts.checked = res.userFilters.includeReposts;
        }
        if (typeof res.userFilters.maxLimitEnabled === 'boolean') {
          toggleLimit.checked = res.userFilters.maxLimitEnabled;
          limitInput.disabled = !toggleLimit.checked;
        }
        if (res.userFilters.maxLimitCount) {
          const safeCount = Math.max(1, parseInt(res.userFilters.maxLimitCount, 10) || 100);
          limitInput.value = safeCount;
        }
      }

      // Update dynamic Single-File vs ZIP button/target labels after restoring filters
      updateActionButtonText();
      updateDestFolderText();

      // 3. Backup options
      if (res.backupOptions) {
        if (typeof res.backupOptions.backupBookmarks === 'boolean') {
          toggleBackupBookmarks.checked = res.backupOptions.backupBookmarks;
        }
        if (typeof res.backupOptions.backupLikes === 'boolean') {
          toggleBackupLikes.checked = res.backupOptions.backupLikes;
        }
        if (res.backupOptions.bookmarksMode === 'links' || res.backupOptions.bookmarksMode === 'media') {
          bookmarksMode = res.backupOptions.bookmarksMode;
        }
        if (res.backupOptions.likesMode === 'links' || res.backupOptions.likesMode === 'media') {
          likesMode = res.backupOptions.likesMode;
        }
      }
      updateBackupSubRowsUI();

      // 4. Active mode tab (do NOT override if a background job is already running)
      if (!isJobRunning) {
        if (res.activeMode === 'backup') {
          switchMode('backup');
        } else {
          switchMode('profile');
        }
      }

      // 5. Fetch logged-in user profile for Backup card
      fetchLoggedInUser();
  }).catch(() => {});

  function saveFilters() {
    const parsedLimit = parseInt(limitInput.value, 10);
    const safeLimit = isNaN(parsedLimit) || parsedLimit < 1 ? 1 : Math.min(50000, parsedLimit);
    Promise.resolve(
      ext.storage.local.set({
        userFilters: {
          includeImages: toggleImages.checked,
          includeVideos: toggleVideos.checked,
          includeReposts: toggleReposts.checked,
          maxLimitEnabled: toggleLimit.checked,
          maxLimitCount: safeLimit
        }
      })
    ).catch(() => {});
    updateActionButtonText();
    updateDestFolderText();
    if (currentMode === 'profile') validateFilterSelection();
  }

  function saveBackupOptions() {
    Promise.resolve(
      ext.storage.local.set({
        backupOptions: {
          backupBookmarks: toggleBackupBookmarks.checked,
          backupLikes: toggleBackupLikes.checked,
          bookmarksMode: bookmarksMode,
          likesMode: likesMode
        }
      })
    ).catch(() => {});
    updateBackupSubRowsUI();
    if (currentMode === 'backup') validateBackupSelection();
  }

  toggleImages.addEventListener('change', saveFilters);
  toggleVideos.addEventListener('change', saveFilters);
  toggleReposts.addEventListener('change', saveFilters);
  toggleLimit.addEventListener('change', () => {
    limitInput.disabled = !toggleLimit.checked;
    if (toggleLimit.checked) {
      const val = parseInt(limitInput.value, 10);
      if (isNaN(val) || val < 1) limitInput.value = '1';
    }
    saveFilters();
  });

  // Prevent typing negative signs, decimals, or scientific notation in Max Media Limit
  limitInput.addEventListener('keydown', (e) => {
    if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
      e.preventDefault();
    }
  });

  limitInput.addEventListener('input', () => {
    const cleaned = limitInput.value.replace(/[^\d]/g, '');
    if (cleaned !== limitInput.value) {
      limitInput.value = cleaned;
    }
    if (cleaned !== '') {
      const num = parseInt(cleaned, 10);
      if (num < 1) {
        limitInput.value = '1';
      } else if (num > 50000) {
        limitInput.value = '50000';
      }
    }
    saveFilters();
  });

  limitInput.addEventListener('blur', () => {
    const num = parseInt(limitInput.value, 10);
    if (isNaN(num) || num < 1) {
      limitInput.value = '1';
    } else if (num > 50000) {
      limitInput.value = '50000';
    }
    saveFilters();
  });

  toggleBackupBookmarks.addEventListener('change', saveBackupOptions);
  toggleBackupLikes.addEventListener('change', saveBackupOptions);

  if (bookmarksModeMedia) {
    bookmarksModeMedia.addEventListener('click', () => {
      if (isJobRunning) return;
      bookmarksMode = 'media';
      saveBackupOptions();
    });
  }
  if (bookmarksModeLinks) {
    bookmarksModeLinks.addEventListener('click', () => {
      if (isJobRunning) return;
      bookmarksMode = 'links';
      saveBackupOptions();
    });
  }
  if (likesModeMedia) {
    likesModeMedia.addEventListener('click', () => {
      if (isJobRunning) return;
      likesMode = 'media';
      saveBackupOptions();
    });
  }
  if (likesModeLinks) {
    likesModeLinks.addEventListener('click', () => {
      if (isJobRunning) return;
      likesMode = 'links';
      saveBackupOptions();
    });
  }

  function validateFilterSelection() {
    if (!toggleImages.checked && !toggleVideos.checked) {
      btnDownload.disabled = true;
      statusMessageEl.textContent = t('errSelectMedia');
    } else if (activeHandle && !isJobRunning) {
      // Keep Download enabled on any valid x.com/{handle} profile so clicking Download
      // can resolve the ID via tab/GraphQL or report the exact API error.
      btnDownload.disabled = false;
      if (profileStatus === 'resolving') {
        statusMessageEl.textContent = t('resolvingIdViaApi');
      } else if (profileStatus === 'resolve_error') {
        statusMessageEl.textContent =
          profileResolveErrorCode === 'AUTH_EXPIRED'
            ? localizeError(profileResolveErrorCode, profileResolveErrorRaw)
            : (profileResolveErrorRaw || t('statusReady'));
      } else {
        statusMessageEl.textContent = t('statusReady');
      }
    } else if (!activeHandle) {
      btnDownload.disabled = true;
    }
  }

  function validateBackupSelection() {
    if (!toggleBackupBookmarks.checked && !toggleBackupLikes.checked) {
      btnStartBackup.disabled = true;
      statusMessageEl.textContent = t('errSelectBackup');
    } else if (!isJobRunning) {
      btnStartBackup.disabled = false;
      statusMessageEl.textContent = t('statusReadyBackup');
    }
  }

  // "Follow me on X" handler (securely opens new tab in MV3)
  if (linkFollowX) {
    linkFollowX.addEventListener('click', (e) => {
      e.preventDefault();
      Promise.resolve(ext.tabs.create({ url: 'https://x.com/n10s_exe' })).catch(() => {});
    });
  }

  // GitHub profile link handler (securely opens new tab in MV3)
  if (linkGithub) {
    linkGithub.addEventListener('click', (e) => {
      e.preventDefault();
      Promise.resolve(ext.tabs.create({ url: 'https://github.com/n10s-exe' })).catch(() => {});
    });
  }

  // Developer Support: Click-to-copy BNB Smart Chain (BEP20) wallet address
  const BNB_BEP20_WALLET = '0x6D6637cbea1618AeBc626Bb3eBFa623fD55639C1';
  if (btnDonateBnb && supportBtnText) {
    let copyTimeout = null;
    btnDonateBnb.addEventListener('click', async (e) => {
      e.preventDefault();

      // 1. Copy to clipboard via standard API or fallback
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(BNB_BEP20_WALLET);
        } else {
          throw new Error('Clipboard API not available');
        }
      } catch (err) {
        const textarea = document.createElement('textarea');
        textarea.value = BNB_BEP20_WALLET;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      // 2. Visual feedback state
      btnDonateBnb.classList.add('copied');
      supportBtnText.textContent = t('btnAddressCopied');
      if (copyBadgeText) copyBadgeText.textContent = t('btnCopiedPill');

      // 3. Revert after 2 seconds
      if (copyTimeout) clearTimeout(copyTimeout);
      copyTimeout = setTimeout(() => {
        btnDonateBnb.classList.remove('copied');
        supportBtnText.textContent = t('btnSupportDev');
        if (copyBadgeText) copyBadgeText.textContent = t('btnCopy');
      }, 2000);
    });
  }

  // 1. Instant State Hydration from Background Event Page (or storage.session)
  let hydratedJob = null;
  try {
    const bgResponse = await ext.runtime.sendMessage({ action: 'GET_JOB_STATE' });
    hydratedJob = bgResponse?.activeJob || bgResponse?.state || null;
  } catch (err) {
    console.debug('[Popup] Error querying GET_JOB_STATE:', err);
  }

  if (!hydratedJob && ext.storage?.session) {
    try {
      const sessionRes = await ext.storage.session.get(['activeJob']);
      hydratedJob = sessionRes?.activeJob || null;
    } catch (err) {}
  }

  if (hydratedJob && hydratedJob.status && hydratedJob.status !== 'idle') {
    applyJobState(hydratedJob);
  }

  // 2. Query Active Tab for Profile Context (NEVER overwrite an active running/packaging job!)
  const hasActiveBgJob =
    hydratedJob && (hydratedJob.status === 'running' || hydratedJob.status === 'packaging');
  const hasTerminalBgJob =
    hydratedJob && (hydratedJob.status === 'completed' || hydratedJob.status === 'error');

  if (!hasActiveBgJob) {
    try {
      const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
      const isTwitterUrl = Boolean(tab?.url && (tab.url.includes('twitter.com') || tab.url.includes('x.com')));

      if (!tab || !tab.url || !isTwitterUrl) {
        if (!hasTerminalBgJob) {
          setNotOnTwitterState();
        }
      } else {
        let response = null;
        try {
          response = await ext.tabs.sendMessage(tab.id, { action: 'GET_PAGE_INFO' });
        } catch (e) {
          response = null;
        }

        if (isJobRunning) {
          // Do not overwrite if a job started asynchronously
        } else if (!response) {
          if (!hasTerminalBgJob) {
            profileStatus = 'reload_tab';
            updateProfileCardUI();
            btnDownload.disabled = true;
          }
        } else {
          // Check logged-in user avatar extracted from DOM
          if (response.loggedInAvatarUrl) {
            renderBackupAvatar(response.loggedInAvatarUrl);
            Promise.resolve(ext.storage.local.set({ cachedMyAvatar: response.loggedInAvatarUrl })).catch(() => {});
          }

          if (response.isProfile && response.handle) {
            const tabHandle = String(response.handle).replace(/^@+/, '').trim();
            const switchedToNewProfile =
              hasTerminalBgJob &&
              hydratedJob.mode === 'profile' &&
              hydratedJob.targetHandle &&
              hydratedJob.targetHandle.toLowerCase() !== tabHandle.toLowerCase();

            if (switchedToNewProfile) {
              Promise.resolve(ext.runtime.sendMessage({ action: 'RESET_JOB_STATE' })).catch(() => {});
              latestJobState = null;
              statTotalEl.textContent = '0';
              statImagesEl.textContent = '0';
              statVideosEl.textContent = '0';
              if (statLinksEl) statLinksEl.textContent = '0';
              progressBarEl.style.width = '0%';
              previewSection.classList.add('hidden');
            }

            activeHandle = tabHandle;
            activeUserId = response.userId || null;

            if (response.avatarUrl) {
              renderAvatar(response.avatarUrl);
            }

            updateDestFolderText();

            if (activeUserId) {
              profileStatus = 'ready';
              updateProfileCardUI();
              if (!isJobRunning && currentMode === 'profile' && (!hasTerminalBgJob || switchedToNewProfile)) {
                validateFilterSelection();
              }
            } else {
              profileStatus = 'resolving';
              updateProfileCardUI();
              if (!isJobRunning && currentMode === 'profile' && (!hasTerminalBgJob || switchedToNewProfile)) {
                validateFilterSelection();
              }

              try {
                const resolveRes = await ext.runtime.sendMessage({
                  action: 'RESOLVE_PROFILE',
                  handle: activeHandle,
                  cookieStoreId: tab.cookieStoreId || null
                });
                if (isJobRunning) {
                  // Ignore late resolve if user already started job
                } else if (!resolveRes || !resolveRes.ok || !resolveRes.userId) {
                  profileStatus = 'resolve_error';
                  profileResolveErrorCode = resolveRes?.errorCode || 'RESOLVE_FAILED';
                  profileResolveErrorRaw = resolveRes?.error || null;
                  updateProfileCardUI();
                  if (!isJobRunning && currentMode === 'profile' && (!hasTerminalBgJob || switchedToNewProfile)) {
                    validateFilterSelection();
                  }
                } else {
                  activeUserId = resolveRes.userId;
                  if (resolveRes.avatarUrl && !activeAvatarUrl) {
                    renderAvatar(resolveRes.avatarUrl);
                  }
                  profileStatus = 'ready';
                  profileResolveErrorCode = null;
                  profileResolveErrorRaw = null;
                  updateProfileCardUI();
                  if (!isJobRunning && currentMode === 'profile' && (!hasTerminalBgJob || switchedToNewProfile)) {
                    validateFilterSelection();
                  }
                }
              } catch (resolveErr) {
                if (!isJobRunning) {
                  profileStatus = 'resolve_error';
                  profileResolveErrorCode = 'RESOLVE_FAILED';
                  profileResolveErrorRaw = resolveErr?.message || null;
                  updateProfileCardUI();
                  if (currentMode === 'profile' && (!hasTerminalBgJob || switchedToNewProfile)) {
                    validateFilterSelection();
                  }
                }
              }
            }
          } else if (!hasTerminalBgJob) {
            setNotOnProfileState();
          }
        }
      }
    } catch (err) {
      console.error('[Popup] Error inspecting active tab:', err);
    }
  }

  function setNotOnTwitterState() {
    profileStatus = 'not_twitter';
    updateProfileCardUI();
    btnDownload.disabled = true;
    renderAvatar(null);
  }

  function setNotOnProfileState() {
    profileStatus = 'not_profile';
    updateProfileCardUI();
    btnDownload.disabled = true;
    renderAvatar(null);
  }

  // 3. UI State Renderer
  function applyJobState(state) {
    if (!state) return;
    latestJobState = state;

    const jobMode = state.mode || state.jobType || 'profile';
    const isBackupJob = jobMode === 'backup';
    const isSingleDownload = state.downloadMode === 'single';
    const isLinksDownload = state.downloadMode === 'links';
    const phase = state.phase || state.status || 'idle';

    // Determine active running state FIRST so toggle disabled states are always in sync
    const runningPhases = new Set(['running', 'packaging', 'resolving', 'fetching', 'buffering', 'zipping', 'downloading']);
    isJobRunning =
      state.status === 'running' ||
      state.status === 'packaging' ||
      runningPhases.has(phase);

    if (progressPercentageEl) {
      progressPercentageEl.classList.toggle('hidden', !isJobRunning);
    }

    // Lock the popup view to the active job's tab (Profile or Backup) while running or showing a finished background job
    if (isJobRunning && currentMode !== jobMode) {
      switchMode(jobMode, true);
    }

    const stateHandle = state.targetHandle || state.handle || '';
    const stateUserId = state.targetId || state.userId || '';
    const stateAvatar = state.targetAvatar || state.avatarUrl || '';

    if (!isBackupJob && stateHandle && (isJobRunning || !activeHandle)) {
      activeHandle = stateHandle;
      notOnTwitterBanner.classList.add('hidden');
      targetHandleEl.textContent = `@${activeHandle}`;
    }

    if (!isBackupJob && stateUserId && (isJobRunning || !activeUserId)) {
      activeUserId = stateUserId;
      targetUserIdEl.textContent = `ID: ${activeUserId}`;
      if (!isJobRunning && activeHandle) {
        profileStatus = 'ready';
        updateProfileCardUI();
      }
    }

    updateStatsVisibility(state);
    updateActionButtonText();
    updateDestFolderText();

    // Dynamic Avatar from State
    if (stateAvatar && !isBackupJob && (isJobRunning || !activeAvatarUrl || profileAvatarImg.classList.contains('hidden'))) {
      renderAvatar(stateAvatar);
    }
    if (isBackupJob && stateAvatar) {
      renderBackupAvatar(stateAvatar);
    }

    const totalVal = state.totalCount ?? state.totalFound ?? 0;
    const imgVal = state.imageCount ?? state.totalImages ?? 0;
    const vidVal = state.videoCount ?? state.totalVideos ?? 0;
    const linkVal = state.linkCount ?? state.totalLinks ?? 0;
    const bufferedVal = state.bufferedCount ?? state.totalBuffered ?? 0;

    statTotalEl.textContent = totalVal;
    statImagesEl.textContent = imgVal;
    statVideosEl.textContent = vidVal;
    if (statLinksEl) statLinksEl.textContent = linkVal;

    // Disable filter toggles, tabs & limit input while job is actively running
    tabProfile.disabled = isJobRunning;
    tabBackup.disabled = isJobRunning;
    toggleImages.disabled = isJobRunning;
    toggleVideos.disabled = isJobRunning;
    toggleReposts.disabled = isJobRunning;
    toggleLimit.disabled = isJobRunning;
    limitInput.disabled = isJobRunning || !toggleLimit.checked;
    toggleBackupBookmarks.disabled = isJobRunning;
    toggleBackupLikes.disabled = isJobRunning;
    if (bookmarksModeMedia) bookmarksModeMedia.disabled = isJobRunning;
    if (bookmarksModeLinks) bookmarksModeLinks.disabled = isJobRunning;
    if (likesModeMedia) likesModeMedia.disabled = isJobRunning;
    if (likesModeLinks) likesModeLinks.disabled = isJobRunning;

    switch (phase) {
      case 'running':
      case 'resolving':
      case 'fetching':
        spinnerIcon.classList.remove('hidden');
        btnDownload.classList.add('hidden');
        btnStartBackup.classList.add('hidden');
        btnCancel.classList.remove('hidden');
        statusBadgeEl.textContent = isBackupJob ? t('statusScanningBackup') : t('statusScanningApi');
        statusBadgeEl.className = 'status-badge badge-active';
        progressBarEl.classList.add('animated-stripes');
        progressBarEl.style.width = `${state.progressPercent || 20}%`;
        progressPercentageEl.textContent = t('statusScanningShort');
        if (currentLang === 'ar') {
          statusMessageEl.textContent = isLinksDownload
            ? `جاري استخراج الروابط... (${linkVal} رابط)`
            : `جاري فحص الوسائط... (${totalVal})`;
        } else {
          statusMessageEl.textContent = state.logMessage || 'Scanning...';
        }
        break;

      case 'buffering':
        spinnerIcon.classList.remove('hidden');
        btnDownload.classList.add('hidden');
        btnStartBackup.classList.add('hidden');
        btnCancel.classList.remove('hidden');
        statusBadgeEl.textContent = t('statusBuffering');
        statusBadgeEl.className = 'status-badge badge-active';
        progressBarEl.classList.add('animated-stripes');

        if (totalVal > 0) {
          const bufPct = state.progressPercent || Math.min(85, Math.round((bufferedVal / Math.max(totalVal, 1)) * 85));
          progressBarEl.style.width = `${Math.max(15, bufPct)}%`;
          progressPercentageEl.textContent = `${bufPct}%`;
        }
        statusMessageEl.textContent =
          currentLang === 'ar'
            ? `جاري تخزين الوسائط في الذاكرة: ${bufferedVal}/${totalVal}...`
            : state.logMessage || 'Buffering media...';
        break;

      case 'packaging':
      case 'zipping':
        spinnerIcon.classList.remove('hidden');
        btnDownload.classList.add('hidden');
        btnStartBackup.classList.add('hidden');
        btnCancel.classList.remove('hidden');
        statusBadgeEl.textContent = t('statusZipping');
        statusBadgeEl.className = 'status-badge badge-active';

        const zipPct = state.progressPercent || state.zipProgress || 85;
        progressBarEl.classList.add('animated-stripes');
        progressBarEl.style.width = `${Math.min(99, Math.max(30, zipPct))}%`;
        progressPercentageEl.textContent = `${zipPct}%`;
        statusMessageEl.textContent =
          currentLang === 'ar'
            ? `جاري ضغط ملفات الوسائط: ${zipPct}%...`
            : state.logMessage || 'Compressing archive...';
        break;

      case 'downloading':
        spinnerIcon.classList.remove('hidden');
        btnDownload.classList.add('hidden');
        btnStartBackup.classList.add('hidden');
        btnCancel.classList.remove('hidden');
        statusBadgeEl.textContent = t('statusDownloading');
        statusBadgeEl.className = 'status-badge badge-active';
        progressBarEl.classList.add('animated-stripes');
        progressBarEl.style.width = `${state.progressPercent || 95}%`;
        progressPercentageEl.textContent = `${state.progressPercent || 95}%`;
        statusMessageEl.textContent =
          currentLang === 'ar'
            ? `جاري تحميل الملف مباشرة: ${state.outputFilename || ''}...`
            : state.logMessage || 'Downloading file...';
        break;

      case 'completed':
        spinnerIcon.classList.add('hidden');
        btnCancel.classList.add('hidden');
        if (currentMode === 'backup') {
          btnStartBackup.classList.remove('hidden');
          btnDownload.classList.add('hidden');
          validateBackupSelection();
        } else {
          btnDownload.classList.remove('hidden');
          btnStartBackup.classList.add('hidden');
          validateFilterSelection();
        }

        progressBarEl.classList.remove('animated-stripes');

        if (state.errorCode === 'NO_MEDIA' || (totalVal === 0 && linkVal === 0 && !state.outputFilename)) {
          statusBadgeEl.textContent = t('statusNoMedia');
          statusBadgeEl.className = 'status-badge badge-idle';
          progressBarEl.style.width = '100%';
          progressPercentageEl.textContent = '0';
          statusMessageEl.textContent = t('statusNoMediaDesc');
        } else {
          statusBadgeEl.textContent = t('statusComplete');
          statusBadgeEl.className = 'status-badge badge-complete';
          progressBarEl.style.width = '100%';
          progressPercentageEl.textContent = '100%';
          if (isLinksDownload) {
            statusMessageEl.textContent =
              currentLang === 'ar'
                ? `اكتمل! تم استخراج ${linkVal} رابط في ${state.outputFilename || ''}`
                : state.logMessage || `Done! Exported ${linkVal} links to '${state.outputFilename || ''}'.`;
          } else if (isSingleDownload) {
            statusMessageEl.textContent =
              currentLang === 'ar'
                ? `اكتمل! تم تحميل الملف مباشرة: ${state.outputFilename || ''}`
                : state.logMessage || `Done! Downloaded direct file '${state.outputFilename || ''}'.`;
          } else {
            statusMessageEl.textContent =
              currentLang === 'ar'
                ? `اكتمل! تم تجهيز ${bufferedVal || totalVal} ملف في ملف ZIP موحد`
                : state.logMessage || 'Complete!';
          }
        }
        break;

      case 'cancelled':
        spinnerIcon.classList.add('hidden');
        btnCancel.classList.add('hidden');
        if (currentMode === 'backup') {
          btnStartBackup.classList.remove('hidden');
          btnDownload.classList.add('hidden');
          validateBackupSelection();
        } else {
          btnDownload.classList.remove('hidden');
          btnStartBackup.classList.add('hidden');
          updateProfileCardUI();
          validateFilterSelection();
        }
        statusBadgeEl.textContent = t('statusCancelled');
        statusBadgeEl.className = 'status-badge badge-idle';
        progressBarEl.classList.remove('animated-stripes');
        progressBarEl.style.width = '0%';
        progressPercentageEl.textContent = '0%';
        statusMessageEl.textContent = t('statusCancelled');
        break;

      case 'error':
        spinnerIcon.classList.add('hidden');
        btnCancel.classList.add('hidden');
        if (currentMode === 'backup') {
          btnStartBackup.classList.remove('hidden');
          btnDownload.classList.add('hidden');
          validateBackupSelection();
        } else {
          btnDownload.classList.remove('hidden');
          btnStartBackup.classList.add('hidden');
          validateFilterSelection();
        }
        statusBadgeEl.textContent = t('statusError');
        statusBadgeEl.className = 'status-badge badge-error';
        progressBarEl.classList.remove('animated-stripes');
        statusMessageEl.textContent = localizeError(state.errorCode, state.errorMessage || state.logMessage);
        break;

      case 'idle':
      default:
        spinnerIcon.classList.add('hidden');
        btnCancel.classList.add('hidden');
        if (currentMode === 'backup') {
          btnStartBackup.classList.remove('hidden');
          btnDownload.classList.add('hidden');
          validateBackupSelection();
        } else {
          btnDownload.classList.remove('hidden');
          btnStartBackup.classList.add('hidden');
          updateProfileCardUI();
          validateFilterSelection();
        }
        progressBarEl.classList.remove('animated-stripes');
        progressBarEl.style.width = '0%';
        progressPercentageEl.textContent = '0%';
        if (currentMode === 'backup') {
          statusMessageEl.textContent = t('statusReadyBackup');
        } else if (profileStatus === 'ready') {
          statusMessageEl.textContent = t('statusReady');
        }
        break;
    }

    // Render Recent Thumbnails
    const previews = state.bufferedPreviewUrls || state.recentThumbnails || [];
    if (previews.length > 0) {
      previewSection.classList.remove('hidden');
      previewCountEl.textContent = `${previews.length} ${t('itemsCountSuffix')}`;

      const currentIds = Array.from(thumbnailGrid.querySelectorAll('.thumb-item')).map(
        (el) => el.dataset.id
      );
      const newIds = previews.map((t) => t.id);

      if (JSON.stringify(currentIds) !== JSON.stringify(newIds)) {
        thumbnailGrid.replaceChildren();
        previews.forEach((item) => {
          const thumbDiv = document.createElement('div');
          thumbDiv.className = 'thumb-item';
          thumbDiv.dataset.id = item.id;
          thumbDiv.title = item.filename;

          const img = document.createElement('img');
          img.src = item.url;
          img.alt = item.filename;
          img.loading = 'lazy';

          thumbDiv.appendChild(img);

          if (item.type === 'video') {
            const badge = document.createElement('span');
            badge.className = 'thumb-badge-video ltr-isolated';
            badge.textContent = 'MP4';
            thumbDiv.appendChild(badge);
          }

          thumbnailGrid.appendChild(thumbDiv);
        });
      }
    }
  }

  // 4. Live Progress Listener from Background Event Page
  ext.runtime.onMessage.addListener((message) => {
    if ((message.action === 'JOB_PROGRESS' || message.action === 'JOB_STATE_UPDATE') && (message.activeJob || message.state)) {
      applyJobState(message.activeJob || message.state);
    }
  });

  // 5. Action Click Handlers
  btnDownload.addEventListener('click', async () => {
    if (!activeHandle) return;

    btnDownload.disabled = true;
    const cleanTwitterHandle = String(activeHandle).replace(/^@+/, '').trim();
    const safeLimit = getClampedLimit();
    const userOptions = {
      includeImages: toggleImages.checked,
      includeVideos: toggleVideos.checked,
      includeReposts: toggleReposts.checked,
      maxLimitEnabled: toggleLimit.checked,
      maxLimitCount: safeLimit
    };

    try {
      await ext.runtime.sendMessage({
        action: 'START_JOB',
        twitterHandle: cleanTwitterHandle,
        handle: cleanTwitterHandle,
        userId: activeUserId,
        avatarUrl: activeAvatarUrl,
        options: userOptions
      });
    } catch (e) {} finally {
      btnDownload.disabled = false;
    }
  });

  btnStartBackup.addEventListener('click', async () => {
    if (!toggleBackupBookmarks.checked && !toggleBackupLikes.checked) return;

    btnStartBackup.disabled = true;
    const safeLimit = getClampedLimit();
    const backupOptions = {
      backupBookmarks: toggleBackupBookmarks.checked,
      backupLikes: toggleBackupLikes.checked,
      bookmarksMode: bookmarksMode,
      likesMode: likesMode,
      includeImages: toggleImages.checked,
      includeVideos: toggleVideos.checked,
      maxLimitEnabled: toggleLimit.checked,
      maxLimitCount: safeLimit
    };

    try {
      await ext.runtime.sendMessage({
        action: 'START_BACKUP_JOB',
        options: backupOptions
      });
    } catch (e) {} finally {
      btnStartBackup.disabled = false;
    }
  });

  btnCancel.addEventListener('click', () => {
    Promise.resolve(ext.runtime.sendMessage({ action: 'CANCEL_JOB' })).catch(() => {});
  });
});
