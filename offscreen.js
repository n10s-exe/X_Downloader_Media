/**
 * offscreen.js - Creates Blob URLs in offscreen DOM context
 * to download generated ZIP archive with dynamic file naming,
 * and revokes Blob URLs promptly to prevent memory leaks.
 */

const activeBlobUrls = new Map();

function revokeBlobUrl(url) {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch (e) {}
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== 'offscreen') return;

  if (message.action === 'REVOKE_BLOB_URL' && message.blobUrl) {
    revokeBlobUrl(message.blobUrl);
    activeBlobUrls.delete(message.blobUrl);
    sendResponse({ ok: true });
    return true;
  }

  if (message.action === 'DOWNLOAD_ZIP' || message.action === 'DOWNLOAD_TEXT') {
    let blobUrl = null;
    try {
      const isText = message.action === 'DOWNLOAD_TEXT';
      let blob;
      if (isText) {
        blob = new Blob([String(message.textContent || '')], { type: 'text/plain;charset=utf-8' });
      } else {
        const rawBuffer = message.zipBuffer || message.zipData;
        if (!rawBuffer) {
          sendResponse({ ok: false, error: 'Empty ZIP buffer received.' });
          return true;
        }
        const uint8Array = rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
        blob = new Blob([uint8Array], { type: 'application/zip' });
      }
      blobUrl = URL.createObjectURL(blob);

      const downloadFilename =
        message.filename ||
        (isText
          ? 'My_Account_Links.txt'
          : `${String(message.twitterHandle || 'Twitter').replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '') || 'Twitter'}_Media.zip`);

      // Safety cleanup timer in case download completion signal is missed
      const cleanupTimer = setTimeout(() => {
        revokeBlobUrl(blobUrl);
        activeBlobUrls.delete(blobUrl);
      }, 60000);
      activeBlobUrls.set(blobUrl, cleanupTimer);

      // If chrome.downloads is available in this offscreen context, use it; otherwise fallback to anchor click
      if (chrome.downloads && typeof chrome.downloads.download === 'function') {
        chrome.downloads.download(
          {
            url: blobUrl,
            filename: downloadFilename,
            conflictAction: 'uniquify',
            saveAs: true
          },
          (downloadId) => {
            if (chrome.runtime.lastError) {
              // Secondary DOM fallback: anchor element with download attribute
              try {
                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = downloadFilename;
                document.body.appendChild(a);
                a.click();
                setTimeout(() => {
                  try {
                    document.body.removeChild(a);
                  } catch (e) {}
                  revokeBlobUrl(blobUrl);
                  activeBlobUrls.delete(blobUrl);
                }, 15000);
                sendResponse({ ok: true, blobUrl, usedAnchor: true });
              } catch (anchorErr) {
                clearTimeout(cleanupTimer);
                revokeBlobUrl(blobUrl);
                activeBlobUrls.delete(blobUrl);
                sendResponse({ ok: false, error: chrome.runtime.lastError.message });
              }
            } else {
              sendResponse({ ok: true, downloadId, blobUrl });
            }
          }
        );
      } else {
        // Direct anchor download fallback when chrome.downloads is unavailable in offscreen
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = downloadFilename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          try {
            document.body.removeChild(a);
          } catch (e) {}
          revokeBlobUrl(blobUrl);
          activeBlobUrls.delete(blobUrl);
        }, 15000);
        sendResponse({ ok: true, blobUrl, usedAnchor: true });
      }
      return true;
    } catch (err) {
      if (blobUrl) {
        const timer = activeBlobUrls.get(blobUrl);
        if (timer) clearTimeout(timer);
        revokeBlobUrl(blobUrl);
        activeBlobUrls.delete(blobUrl);
      }
      sendResponse({ ok: false, error: err.message });
      return true;
    }
  }
});
