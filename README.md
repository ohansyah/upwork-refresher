# Upwork Job Refresher & Notifier

A Manifest V3 Chrome extension that watches the Upwork "Most Recent Jobs" feed, auto-refreshes on a configurable interval, and alerts you when new postings appear.

**No auto-apply, no form submissions, no data collection.** This extension is read-only: it only reloads the tab, reads the DOM, and plays a sound.

## Features

- **Auto-refresh** — reloads your Upwork feed at a configurable interval (minimum 30 seconds)
- **New-job alert** — plays a notification sound + desktop notification when fresh postings arrive
- **Session counter** — cumulative badge count shows how many new jobs were found since the service worker started
- **Live indicator** — persistent teal dot on the toolbar icon confirms the extension is actively monitoring
- **Activity animation** — badge animates during each refresh cycle so you can see it working at a glance
- **Blocked page detection** — pauses automatically if a login, CAPTCHA, or verification page is detected
- **Configurable settings** — interval, notification mode (new jobs only vs every refresh), sound volume, desktop toggles
- **Minimal permissions** — only accesses Upwork pages, nothing else



## Screenshots
**Config**

![Config](upwork-refresher/images/config.png)

**Notification**

![Browser Notif 1](upwork-refresher/images/browser-notif-1.png)
![Browser Notif 2](upwork-refresher/images/browser-notif-2.png)

## Installation

### From source (unpacked)

1. Clone this repo or download the `upwork-refresher/` folder
2. Open Chrome/Edge/Brave and go to `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked**
5. Select the `upwork-refresher/` folder

The extension icon appears in your toolbar.

## Usage

1. Navigate to [Upwork Most Recent Jobs](https://www.upwork.com/nx/find-work/most-recent) and log in
2. Click the extension icon in the toolbar to open settings
3. Set your preferred refresh interval (default: 2 minutes)
4. The toolbar badge shows a teal dot when monitoring is active, the session job count when jobs are found

### Settings

| Setting | Description | Default |
|---|---|---|
| Enable auto-refresh | Master toggle | On |
| Refresh interval | How often to reload the feed (min 0.5) | 2 minutes |
| Notification mode | Alert on new jobs only, or every refresh | New jobs only |
| Sound volume | Alert volume 0–100% | 80% |
| Desktop notifications | Chrome popup notification | On |

## Architecture

```
upwork-refresher/
├── manifest.json          # MV3 manifest, permissions, content script config
├── background.js          # Service worker: alarms, tab reload, messaging, badge management
├── content.js             # Injected into Upwork feed: scrapes job IDs, diffs vs storage
├── offscreen.html         # Hidden document for audio playback (MV3 workaround)
├── offscreen.js           # Plays notification sound on message
├── popup.html / .js / .css  # Settings popup UI
├── sounds/notify.mp3      # Notification chime
└── icons/                 # Toolbar icons (16, 48, 128)
```

### Key design decisions

- **Audio via offscreen document** — MV3 service workers can't play audio directly, so a hidden offscreen document handles playback
- **Session-scoped counter** — job counts reset when the service worker restarts (no persistent storage), keeping the counter fresh per browsing session
- **DOM scraping** — uses resilient fallback selectors prioritized by `data-test` attributes; all selectors are centralized for easy updates when Upwork's markup changes
- **30-second minimum** — enforced in code to prevent rate-limiting and account flags
- **No auto-open tabs** — the extension does nothing if no Upwork tab is found

## Caveats

- Upwork's DOM selectors change periodically. If scraping breaks, the extension logs a warning and pauses after 5 consecutive failures.
- The service worker may idle after ~30 seconds of inactivity (MV3 behavior). The alarm wakes it on the next refresh cycle.
- This is a **read-only tool**. It never interacts with forms, apply buttons, or proposal submissions.


## Disclaimer

This extension is an independent open-source tool and is not affiliated with, endorsed by, or connected to upwork in any way. Use responsibly and in accordance with upwork Terms of Service.