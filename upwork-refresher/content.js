const SELECTORS = {
  jobTiles: [
    '[data-test="job-tile-list"] [data-test="job-tile"]',
    '[class*="job-tile"]',
    'article[class*="job"]',
    'div[class*="JobTile"]',
    'section[class*="job"]',
  ],
  jobLink: 'a[href*="/jobs/"]',
};

function findElements(selectors) {
  for (const sel of selectors) {
    const els = document.querySelectorAll(sel);
    if (els.length > 0) return els;
  }
  return null;
}

function scrapeJobs() {
  const tiles = findElements(SELECTORS.jobTiles);
  if (!tiles || tiles.length === 0) {
    throw new Error("No job tiles found");
  }

  const jobs = [];
  const seenIds = new Set();

  for (const tile of tiles) {
    try {
      const link = tile.querySelector(SELECTORS.jobLink);
      if (!link) continue;

      const href = link.getAttribute("href") || "";
      const match = href.match(/\/jobs\/([^/?]+)/);
      const id = match ? match[1] : null;
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);

      const title = link.textContent.trim();
      jobs.push({ id, title: title || "(no title)" });
    } catch {
      // skip individual tile on error
    }
  }

  return jobs;
}

function detectBlockedPage() {
  const blockedIndicators = [
    'input[name="login"]',
    'input[type="password"]',
    '[data-test="login-form"]',
    '[class*="captcha"]',
    '[class*="verify"]',
    '#captcha',
    'iframe[src*="captcha"]',
  ];
  return blockedIndicators.some((sel) => document.querySelector(sel));
}

function sendMessage(msg) {
  chrome.runtime.sendMessage(msg).catch(() => {});
}

function saveToStorage(data) {
  chrome.storage.local.set(data).catch(() => {});
}

async function loadFromStorage(keys) {
  try {
    return await chrome.storage.local.get(keys);
  } catch {
    return {};
  }
}

(async function main() {
  try {
    if (detectBlockedPage()) {
      sendMessage({ type: "PAGE_BLOCKED" });
      return;
    }

    const jobs = scrapeJobs();
    const currentIds = jobs.map((j) => j.id);

    const { lastSeenJobIds = [] } = await loadFromStorage(["lastSeenJobIds"]);

    const newJobs = jobs.filter((j) => !lastSeenJobIds.includes(j.id));

    if (newJobs.length > 0 && lastSeenJobIds.length > 0) {
      sendMessage({
        type: "NEW_JOBS_FOUND",
        count: newJobs.length,
        jobs: newJobs.slice(0, 5).map((j) => j.title),
      });
    }

    const capped = currentIds.slice(0, 100);
    saveToStorage({ lastSeenJobIds: capped, lastCheckedAt: Date.now() });
  } catch (err) {
    console.warn("Upwork Refresher: scrape failed", err);
    sendMessage({ type: "SCRAPE_FAILED", error: err.message });
  }
})();
