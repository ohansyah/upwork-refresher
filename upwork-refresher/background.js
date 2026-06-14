const DEFAULTS = {
  enabled: true,
  refreshIntervalMinutes: 2,
  notifyMode: "newJobsOnly",
  soundVolume: 0.8,
  desktopNotifications: true,
  pausedDueToBlock: false,
};

async function getSettings() {
  try {
    const result = await chrome.storage.local.get(Object.keys(DEFAULTS));
    return { ...DEFAULTS, ...result };
  } catch {
    return { ...DEFAULTS };
  }
}

function createAlarm(intervalMinutes) {
  chrome.alarms.clear("upwork-refresh", () => {
    chrome.alarms.create("upwork-refresh", {
      periodInMinutes: Math.max(intervalMinutes, 0.5),
    });
  });
}

async function ensureOffscreenDocument() {
  try {
    const exists = await chrome.offscreen.hasDocument();
    if (!exists) {
      await chrome.offscreen.createDocument({
        url: "offscreen.html",
        reasons: ["AUDIO_PLAYBACK"],
        justification: "Play notification sound when new Upwork jobs appear",
      });
    }
  } catch (err) {
    console.warn("Offscreen doc error:", err);
  }
}

async function playSound(volume) {
  await ensureOffscreenDocument();
  try {
    await chrome.runtime.sendMessage({ type: "PLAY_SOUND", volume });
  } catch {
    // offscreen may not be ready
  }
}

function showDesktopNotification(count, titles) {
  const body =
    titles.length > 0
      ? titles.slice(0, 3).join("\n") +
      (titles.length > 3 ? `\n...and ${titles.length - 3} more` : "")
      : `${count} new job(s) found`;
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "New Upwork job(s) found!",
    message: body,
    priority: 2,
  });
}

function clearBadge() {
  chrome.action.setBadgeText({ text: "" });
}

async function handleAlarm() {
  const settings = await getSettings();
  if (!settings.enabled || settings.pausedDueToBlock) return;

  const tabs = await chrome.tabs.query({
    url: "https://www.upwork.com/nx/find-work/*",
  });
  if (tabs.length === 0) return;

  chrome.tabs.reload(tabs[0].id);
  animateBadgeActivity();
}

async function handleNewJobs(msg) {
  const settings = await getSettings();

  if (settings.desktopNotifications) {
    showDesktopNotification(msg.count, msg.jobs || []);
  }

  sessionTotalNewJobs += msg.count;
  chrome.action.setBadgeText({ text: String(sessionTotalNewJobs) });
  chrome.action.setBadgeBackgroundColor({ color: "#2a9d8f" });

  await playSound(settings.soundVolume);
}

async function handleEveryRefresh() {
  const settings = await getSettings();
  if (settings.notifyMode === "everyRefresh") {
    await playSound(settings.soundVolume);
  }
}

async function handleBlocked() {
  await chrome.storage.local.set({ pausedDueToBlock: true });
  chrome.alarms.clear("upwork-refresh");
  showDesktopNotification(0, [
    "Upwork refresh paused — please log in / solve verification manually.",
  ]);
  clearBadge();
}

let sessionTotalNewJobs = 0;
let consecutiveScrapeFailures = 0;

function setBadge(text) {
  chrome.action.setBadgeText({ text });
}

function animateBadgeActivity() {
  const frames = ["·", "··", "···", "····", "·····"];
  frames.forEach((f, i) => {
    setTimeout(() => setBadge(f), i * 350);
  });
  setTimeout(() => {
    if (sessionTotalNewJobs > 0) {
      setBadge(String(sessionTotalNewJobs));
      chrome.action.setBadgeBackgroundColor({ color: "#2a9d8f" });
    } else {
      setBadge("·");
      chrome.action.setBadgeBackgroundColor({ color: "#2a9d8f" });
    }
  }, frames.length * 350);
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "upwork-refresh") {
    handleAlarm();
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case "NEW_JOBS_FOUND":
      consecutiveScrapeFailures = 0;
      handleNewJobs(msg);
      break;
    case "PAGE_BLOCKED":
      handleBlocked();
      break;
    case "SCRAPE_FAILED":
      consecutiveScrapeFailures++;
      if (consecutiveScrapeFailures >= 5) {
        handleBlocked();
      }
      break;
    case "PLAY_SOUND":
      playSound(msg.volume || 0.8);
      break;
    case "SETTINGS_CHANGED":
      if (msg.settings) {
        if (msg.settings.enabled && !msg.settings.pausedDueToBlock) {
          createAlarm(msg.settings.refreshIntervalMinutes || 2);
        } else {
          chrome.alarms.clear("upwork-refresh");
          clearBadge();
        }
      }
      break;
    case "GET_SESSION_COUNT":
      sendResponse({ count: sessionTotalNewJobs });
      break;
    case "RESUME":
      chrome.storage.local.set({ pausedDueToBlock: false }, async () => {
        const settings = await getSettings();
        if (settings.enabled) {
          createAlarm(settings.refreshIntervalMinutes);
          if (sessionTotalNewJobs === 0) {
            setBadge("·");
            chrome.action.setBadgeBackgroundColor({ color: "#2a9d8f" });
          }
        }
      });
      break;
  }
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tab = await chrome.tabs.get(activeInfo.tabId);
  if (tab.url && tab.url.includes("upwork.com/nx/find-work")) {
    clearBadge();
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (
    changeInfo.status === "complete" &&
    tab.url &&
    tab.url.includes("upwork.com/nx/find-work")
  ) {
    clearBadge();
  }
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.refreshIntervalMinutes || changes.enabled || changes.pausedDueToBlock) {
    getSettings().then((settings) => {
      if (settings.enabled && !settings.pausedDueToBlock) {
        createAlarm(settings.refreshIntervalMinutes);
      } else {
        chrome.alarms.clear("upwork-refresh");
      }
    });
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await getSettings();
  if (settings.enabled && !settings.pausedDueToBlock) {
    createAlarm(settings.refreshIntervalMinutes);
    setBadge("·");
    chrome.action.setBadgeBackgroundColor({ color: "#2a9d8f" });
  }
});
