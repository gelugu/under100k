const TAG = "[under100k]";
const log = (...args) => {
  if (window.__under100k_debug) console.log(TAG, ...args);
};
log.always = (...args) => console.log(TAG, ...args);

const DEFAULTS = {
  threshold: 100000,
  enabled: true,
  hideShorts: true,
  hideAds: true,
};

let settings = { ...DEFAULTS };

const VIDEO_SELECTOR = [
  "ytd-rich-item-renderer",
  "ytd-video-renderer",
  "ytd-compact-video-renderer",
  "ytd-grid-video-renderer",
  "yt-lockup-view-model",
].join(",");

const AD_MARKER = [
  "ytd-ad-slot-renderer",
  "ad-slot-renderer",
  "ytd-in-feed-ad-layout-renderer",
  "ytd-display-ad-renderer",
  "ytd-promoted-sparkles-web-renderer",
  "ytd-promoted-video-renderer",
  "ytd-statement-banner-renderer",
  "ytd-banner-promo-renderer",
].join(",");

const CONTENT_LINK = [
  'a[href*="/watch"]',
  'a[href*="/shorts/"]',
  'a[href*="/playlist"]',
  'a[href^="/@"]',
  'a[href*="/channel/"]',
].join(",");

const SHORTS_ITEM_SELECTOR = [
  "ytm-shorts-lockup-view-model",
  "ytm-shorts-lockup-view-model-v2",
  "ytd-reel-item-renderer",
].join(",");

const SHORTS_SHELF_SELECTOR = [
  "ytd-reel-shelf-renderer",
  "ytd-rich-shelf-renderer[is-shorts]",
].join(",");

const SHELF_SELECTOR = [
  "ytd-rich-section-renderer",
  "ytd-rich-shelf-renderer",
  "ytd-shelf-renderer",
  "ytd-reel-shelf-renderer",
].join(",");

const LEAF_SELECTOR = [
  "ytd-rich-item-renderer",
  "ytd-video-renderer",
  "ytd-grid-video-renderer",
  "ytd-compact-video-renderer",
].join(",");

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

function setHidden(el, hide) {
  el.style.display = hide ? "none" : "";
  return hide;
}

function processVideo(el, stats) {
  const key = videoKey(el);
  if (el.dataset.hpvViews === undefined || el.dataset.hpvKey !== key) {
    const views = extractViews(el);
    if (views === null) return;
    el.dataset.hpvViews = String(views);
    el.dataset.hpvKey = key || "";
    stats.parsed++;
  }
  const views = Number(el.dataset.hpvViews);
  const hide = settings.enabled && views >= 0 && views > settings.threshold;
  if (setHidden(el, hide)) stats.vids++;
}

function isAdItem(el) {
  if (el.querySelector(AD_MARKER)) return true;
  return !el.querySelector(CONTENT_LINK);
}

function pruneShelf(el) {
  const leaves = el.querySelectorAll(LEAF_SELECTOR);
  if (!leaves.length) return false;
  let anyVisible = false;
  leaves.forEach((l) => {
    if (l.style.display !== "none") anyVisible = true;
  });
  return setHidden(el, settings.enabled && !anyVisible);
}

function refresh() {
  const stats = { parsed: 0, vids: 0, ads: 0, shorts: 0, shelves: 0 };

  document.querySelectorAll(VIDEO_SELECTOR).forEach((el) => processVideo(el, stats));

  const hideAds = settings.enabled && settings.hideAds;
  document.querySelectorAll("ytd-rich-item-renderer").forEach((el) => {
    if (isAdItem(el) && setHidden(el, hideAds)) stats.ads++;
  });
  document.querySelectorAll(AD_MARKER).forEach((el) => {
    const wrapper =
      el.closest("ytd-rich-item-renderer, ytd-rich-section-renderer") || el;
    if (setHidden(wrapper, hideAds)) stats.ads++;
  });

  const hideShorts = settings.enabled && settings.hideShorts;
  document.querySelectorAll(SHORTS_ITEM_SELECTOR).forEach((el) => {
    const wrapper = el.closest("ytd-rich-item-renderer") || el;
    if (setHidden(wrapper, hideShorts)) stats.shorts++;
  });
  document.querySelectorAll(SHORTS_SHELF_SELECTOR).forEach((el) => {
    const wrapper = el.closest("ytd-rich-section-renderer") || el;
    if (setHidden(wrapper, hideShorts)) stats.shorts++;
  });

  document.querySelectorAll(SHELF_SELECTOR).forEach((el) => {
    if (pruneShelf(el)) stats.shelves++;
  });

  if (stats.parsed || stats.vids || stats.ads || stats.shorts || stats.shelves) {
    log(
      `refresh: ${stats.parsed} parsed | hidden ${stats.vids} vids, ${stats.ads} ads, ${stats.shorts} shorts, ${stats.shelves} rows`
    );
  }
}

let scheduled = false;
function scheduleRefresh() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    refresh();
  });
}

const observer = new MutationObserver(scheduleRefresh);

function start() {
  observer.observe(document.body, { childList: true, subtree: true });
  log.always(
    `active (threshold=${settings.threshold}, enabled=${settings.enabled}, shorts=${settings.hideShorts}, ads=${settings.hideAds})`
  );
  log.always("set window.__under100k_debug = true for verbose logs");
  refresh();
}

chrome.storage.local.get(DEFAULTS, (stored) => {
  settings = stored;
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  for (const key in changes) settings[key] = changes[key].newValue;
  refresh();
});
