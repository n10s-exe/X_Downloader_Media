# XDow

[![Firefox Add-ons](https://img.shields.io/badge/Firefox%20Add--ons-Install-FF7139?logo=firefox-browser&logoColor=white)](https://addons.mozilla.org/firefox/addon/xdow/)
[![Latest Release](https://img.shields.io/badge/Release-v6.3.0-18181b?logo=github&logoColor=white)](https://github.com/n10s-exe/XDow/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](LICENSE)

A fast, local-only Manifest V3 cross-browser extension for **Chrome, Brave, Edge, and Firefox** to download high-quality media (photos and videos) from X (Twitter) profiles and back up your personal Bookmarks and Likes—with zero external servers and zero tracking.

*This project was built through a collaborative effort of manual development, human curation, and AI assistance.*

## Core Features

* **Floating Media Download Button (IDM-Style):** One-click floating button on tweet photos (original quality `name=orig`) and videos (highest-bitrate MP4 via GraphQL), automatically excluding GIFs and text-only tweets.
* **Profile Media Downloader:** Extract original photos, MP4 videos, and reposts from any X profile with a custom max media limit.
* **Personal Data Backup:** Archive your own Bookmarks and Likes as media files or clean `.txt` link lists.
* **Smart Single-File & In-Memory ZIP Archive:** Downloads single items directly or bundles multiple files in RAM into a single dynamically named `.zip` archive (e.g., `TargetHandle_Media.zip` or `My_Account_Backup.zip`).
* **Persistent Background Downloads:** Keeps running smoothly even if you close the popup or switch tabs, with live progress on the toolbar icon badge.
* **Modern UI & Localization:** Minimalist monochrome Dark/Light themes with full English and Arabic (`اكس دونلودر`) RTL support.

## Installation

### Firefox (Recommended — 1-Click Install)
Install directly from the official Mozilla Add-ons store:
* **[Install XDow for Firefox](https://addons.mozilla.org/firefox/addon/xdow/)**

### Chrome / Brave / Edge (Developer Mode)
1. Download `XDow_Chromium.zip` from the [GitHub Releases](https://github.com/n10s-exe/XDow/releases) page and extract it (or clone the repo and use the `chromium/` folder).
2. Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the extracted folder.
5. Pin **XDow** to your toolbar, open X, and start downloading.

## Repository Structure

```text
XDow/
├── chromium/    # Manifest V3 build for Chrome, Brave & Edge
├── firefox/     # Manifest V3 build for Firefox (AMO-ready)
├── README.md
└── LICENSE
```

## Support & Attribution

If you find this tool helpful and want to support further development:
* **BNB Smart Chain (BEP20):** `0x6D6637cbea1618AeBc626Bb3eBFa623fD55639C1`

Created by [NasEEm (n10s_exe)](https://github.com/n10s-exe)
