/**
 * offscreen.js - Fetches binary media ArrayBuffers, builds validated ZIP/Text Blobs
 * directly inside the offscreen DOM context (avoiding JSON-serialization of binary data
 * across chrome.runtime.sendMessage), and revokes Blob URLs ONLY when instructed by
 * background.js after chrome.downloads.onChanged reports complete/interrupted.
 */

import JSZip from './lib/jszip.js';

const activeBlobUrls = new Set();
let abortRequested = false;

function revokeBlobUrl(url) {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch (e) {}
  activeBlobUrls.delete(url);
}

/**
 * Concurrently fetches media URLs directly as ArrayBuffers, validating response.ok
 * and byteLength > 0 before adding each file to JSZip.
 */
async function buildZipBlobFromItems(mediaItems, textFiles) {
  abortRequested = false;
  let zip = new JSZip();
  let bufferedCount = 0;
  let failedCount = 0;

  try {
    const list = Array.isArray(mediaItems) ? mediaItems : [];
    const totalMedia = list.length;

    if (totalMedia > 0) {
      const CONCURRENT_FETCH = 5;
      let fetchIdx = 0;

      async function fetchWorker() {
        while (fetchIdx < totalMedia && !abortRequested) {
          const item = list[fetchIdx++];
          try {
            const resp = await fetch(item.originalUrl);
            if (!resp.ok) {
              failedCount++;
              console.warn(`[Offscreen] HTTP ${resp.status} fetching ${item.filename}`);
              continue;
            }

            const buffer = await resp.arrayBuffer();
            if (!buffer || buffer.byteLength === 0) {
              failedCount++;
              console.warn(`[Offscreen] Empty 0-byte buffer for ${item.filename}`);
              continue;
            }

            zip.file(item.filename, buffer);
            bufferedCount++;

            chrome.runtime.sendMessage({
              action: 'OFFSCREEN_BUFFER_PROGRESS',
              bufferedCount,
              totalMedia,
              item: {
                id: item.id,
                thumbnailUrl: item.thumbnailUrl,
                filename: item.filename,
                type: item.type
              }
            }).catch(() => {});
          } catch (err) {
            failedCount++;
            console.warn(`[Offscreen] Failed to fetch ${item.filename}:`, err);
          }
        }
      }

      const workers = [];
      for (let i = 0; i < Math.min(CONCURRENT_FETCH, totalMedia); i++) {
        workers.push(fetchWorker());
      }
      await Promise.all(workers);
    }

    if (abortRequested) {
      return { ok: false, aborted: true, error: 'Job cancelled.' };
    }

    // Add any plain-text link files (Mixed Mode)
    const texts = Array.isArray(textFiles) ? textFiles : [];
    for (const tf of texts) {
      if (tf && tf.filename && typeof tf.content === 'string' && tf.content.length > 0) {
        zip.file(tf.filename, tf.content);
      }
    }

    if (zip.length === 0) {
      return {
        ok: false,
        errorCode: 'BUFFER_FAILED',
        error: 'Failed to download media files (0 valid files buffered). Check your connection and try again.'
      };
    }

    const zipBytes = await zip.generateAsync({ type: 'uint8array' }, (progress) => {
      chrome.runtime.sendMessage({
        action: 'OFFSCREEN_ZIP_PROGRESS',
        percent: progress.percent,
        currentIndex: progress.currentIndex,
        total: progress.total
      }).catch(() => {});
    });

    if (!zipBytes || zipBytes.byteLength <= 22) {
      return {
        ok: false,
        errorCode: 'BUFFER_FAILED',
        error: 'Generated ZIP archive is empty or invalid (<= 22 bytes).'
      };
    }

    const zipBlob = new Blob([zipBytes], { type: 'application/zip' });
    if (!zipBlob || zipBlob.size <= 22) {
      return {
        ok: false,
        errorCode: 'BUFFER_FAILED',
        error: 'Generated ZIP Blob is empty (0 bytes).'
      };
    }

    const blobUrl = URL.createObjectURL(zipBlob);
    activeBlobUrls.add(blobUrl);

    return {
      ok: true,
      blobUrl,
      size: zipBlob.size,
      bufferedCount,
      failedCount
    };
  } finally {
    if (zip) {
      zip.clear();
      zip = null;
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.target !== 'offscreen') return;

  if (message.action === 'ABORT_OFFSCREEN_JOB') {
    abortRequested = true;
    sendResponse({ ok: true });
    return true;
  }

  if (message.action === 'REVOKE_BLOB_URL') {
    if (message.blobUrl) {
      revokeBlobUrl(message.blobUrl);
    }
    sendResponse({ ok: true, remainingBlobs: activeBlobUrls.size });
    return true;
  }

  if (message.action === 'CREATE_TEXT_BLOB') {
    try {
      const content = String(message.textContent || '');
      if (content.length === 0) {
        sendResponse({ ok: false, error: 'Text export content is empty (0 bytes).' });
        return true;
      }
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      if (!blob || blob.size === 0) {
        sendResponse({ ok: false, error: 'Generated text Blob is empty (0 bytes).' });
        return true;
      }
      const blobUrl = URL.createObjectURL(blob);
      activeBlobUrls.add(blobUrl);
      sendResponse({ ok: true, blobUrl, size: blob.size });
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
    return true;
  }

  if (message.action === 'BUILD_AND_CREATE_ZIP_BLOB') {
    (async () => {
      try {
        const result = await buildZipBlobFromItems(message.mediaItems, message.textFiles);
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }
});
