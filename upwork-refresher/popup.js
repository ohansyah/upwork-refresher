const DEFAULTS = {
  enabled: true,
  refreshIntervalMinutes: 2,
  notifyMode: "newJobsOnly",
  soundVolume: 0.8,
  desktopNotifications: true,
  pausedDueToBlock: false,
};

let debounceTimer;

const $ = (id) => document.getElementById(id);

async function loadSettings() {
  const result = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const s = { ...DEFAULTS, ...result };
  $("enabled").checked = s.enabled;
  $("interval").value = s.refreshIntervalMinutes;
  document.querySelector(
    `input[name="notifyMode"][value="${s.notifyMode}"]`
  ).checked = true;
  $("volume").value = s.soundVolume;
  $("volume-label").textContent = Math.round(s.soundVolume * 100) + "%";
  $("desktopNotify").checked = s.desktopNotifications;
  $("blocked-banner").classList.toggle("hidden", !s.pausedDueToBlock);
}

function saveSettings() {
  const settings = {
    enabled: $("enabled").checked,
    refreshIntervalMinutes: parseFloat($("interval").value) || 2,
    notifyMode: document.querySelector('input[name="notifyMode"]:checked')
      .value,
    soundVolume: parseFloat($("volume").value) || 0.8,
    desktopNotifications: $("desktopNotify").checked,
  };
  settings.refreshIntervalMinutes = Math.max(settings.refreshIntervalMinutes, 0.5);
  chrome.storage.local.set(settings);
  chrome.runtime.sendMessage({ type: "SETTINGS_CHANGED", settings });
}

function updateStatus() {
  chrome.storage.local.get(["lastCheckedAt", "lastNewJobsAt"], (data) => {
    if (data.lastCheckedAt) {
      const ago = Math.round((Date.now() - data.lastCheckedAt) / 1000);
      $("last-refresh").textContent = `Last refresh: ${ago}s ago`;
    }
    if (data.lastNewJobsAt) {
      const time = new Date(data.lastNewJobsAt).toLocaleTimeString();
      $("last-new-jobs").textContent = `Last new jobs: ${time}`;
    }
  });
  updateSessionCount();
}

function updateSessionCount() {
  chrome.runtime.sendMessage({ type: "GET_SESSION_COUNT" }, (res) => {
    if (res) $("session-count").textContent = `Session new jobs: ${res.count}`;
  });
}

$("enabled").addEventListener("change", saveSettings);
$("interval").addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(saveSettings, 500);
});
document.querySelectorAll('input[name="notifyMode"]').forEach((el) => {
  el.addEventListener("change", saveSettings);
});
$("volume").addEventListener("input", () => {
  const pct = Math.round(parseFloat($("volume").value) * 100);
  $("volume-label").textContent = pct + "%";
  saveSettings();
});
$("desktopNotify").addEventListener("change", saveSettings);

$("test-sound").addEventListener("click", () => {
  const vol = parseFloat($("volume").value) || 0.8;
  chrome.runtime.sendMessage({ type: "PLAY_SOUND", volume: vol });
});

$("resume-btn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "RESUME" });
  $("blocked-banner").classList.add("hidden");
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.pausedDueToBlock) {
    $("blocked-banner").classList.toggle(
      "hidden",
      !changes.pausedDueToBlock.newValue
    );
  }
});

loadSettings();
updateStatus();
setInterval(updateStatus, 5000);
