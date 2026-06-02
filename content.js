const TAG = "[under100k]";
const log = (...args) => {
  if (window.__under100k_debug) console.log(TAG, ...args);
};
log.always = (...args) => console.log(TAG, ...args);

const DEFAULTS = { threshold: 100000, enabled: true };

let settings = { ...DEFAULTS };

const VIDEO_SELECTORS = [
  "ytd-rich-item-renderer",
  "ytd-video-renderer",
  "ytd-compact-video-renderer",
  "ytd-grid-video-renderer",
  "yt-lockup-view-model",
];

const SELECTOR = VIDEO_SELECTORS.join(",");

const SUFFIX = { k: 1e3, m: 1e6, b: 1e9 };

function parseViews(text) {
  if (!text) return null;
  const normalized = text.replace(/ /g, " ").toLowerCase();
  if (/no views/.test(normalized)) return 0;
  const match = normalized.match(/([\d.,]+)\s*([kmb])?\s*views/);
  if (!match) return null;
  let num = parseFloat(match[1].replace(/,/g, ""));
  if (isNaN(num)) return null;
  if (match[2]) num *= SUFFIX[match[2]];
  return Math.round(num);
}

function videoKey(el) {
  const link = el.querySelector('a[href*="/watch"], a[href*="/shorts/"]');
  return link ? link.getAttribute("href") : null;
}

function extractViews(el) {
  const candidates = [];
  el.querySelectorAll(
    "#metadata-line span, .inline-metadata-item, .ytContentMetadataViewModelMetadataText"
  ).forEach((s) => candidates.push(s.textContent));
  el.querySelectorAll(
    "#video-title, a#video-title-link, h3 a, a.yt-lockup-metadata-view-model__title"
  ).forEach((a) => {
    const label = a.getAttribute("aria-label");
    if (label) candidates.push(label);
  });

  for (const text of candidates) {
    const views = parseViews(text);
    if (views !== null) return views;
  }
  return null;
}

function apply(el) {
  const stored = el.dataset.hpvViews;
  if (stored === undefined) return false;
  const views = Number(stored);
  const hide = settings.enabled && views >= 0 && views > settings.threshold;
  el.style.display = hide ? "none" : "";
  return hide;
}

function process(el, stats) {
  const key = videoKey(el);
  if (el.dataset.hpvViews === undefined || el.dataset.hpvKey !== key) {
    const views = extractViews(el);
    if (views === null) return;
    el.dataset.hpvViews = String(views);
    el.dataset.hpvKey = key || "";
    stats.parsed++;
  }
  if (apply(el)) stats.hidden++;
}

function scan() {
  const stats = { parsed: 0, hidden: 0 };
  const all = document.querySelectorAll(SELECTOR);
  all.forEach((el) => process(el, stats));
  if (stats.parsed || stats.hidden) {
    log(
      `scan: ${all.length} cards, ${stats.parsed} (re)parsed, ${stats.hidden} hidden`
    );
  }
}

function applyAll() {
  let hidden = 0;
  document.querySelectorAll("[data-hpv-views]").forEach((el) => {
    if (apply(el)) hidden++;
  });
  log(`reapply: ${hidden} hidden (threshold=${settings.threshold}, enabled=${settings.enabled})`);
}

let scheduled = false;
function scheduleScan() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    scan();
  });
}

const observer = new MutationObserver(scheduleScan);

function start() {
  observer.observe(document.body, { childList: true, subtree: true });
  log.always(`active (threshold=${settings.threshold}, enabled=${settings.enabled})`);
  log.always("set window.__under100k_debug = true for verbose logs");
  scan();
}

chrome.storage.local.get(DEFAULTS, (stored) => {
  settings = stored;
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.threshold) settings.threshold = changes.threshold.newValue;
  if (changes.enabled) settings.enabled = changes.enabled.newValue;
  applyAll();
});
