const DEFAULTS = {
  threshold: 100000,
  enabled: true,
  hideShorts: true,
  hideAds: true,
};

const MIN = 10000;
const MAX = 1000000;

const slider = document.getElementById("slider");
const valueEl = document.getElementById("value");
const enabledEl = document.getElementById("enabled");
const hideShortsEl = document.getElementById("hideShorts");
const hideAdsEl = document.getElementById("hideAds");
const config = document.getElementById("config");

function sliderToViews(t) {
  return Math.round(MIN * Math.pow(MAX / MIN, t / 1000));
}

function viewsToSlider(views) {
  const clamped = Math.min(MAX, Math.max(MIN, views));
  return Math.round((1000 * Math.log(clamped / MIN)) / Math.log(MAX / MIN));
}

function format(views) {
  if (views >= 1e6) return (views / 1e6).toFixed(views % 1e6 ? 1 : 0) + "M";
  if (views >= 1e3) return Math.round(views / 1e3) + "K";
  return String(views);
}

chrome.storage.local.get(DEFAULTS, (s) => {
  slider.value = viewsToSlider(s.threshold);
  valueEl.textContent = format(s.threshold);
  enabledEl.checked = s.enabled;
  hideShortsEl.checked = s.hideShorts;
  hideAdsEl.checked = s.hideAds;
  config.classList.toggle("disabled", !s.enabled);
});

let writeTimer = null;
function saveThreshold(views) {
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    chrome.storage.local.set({ threshold: views });
  }, 150);
}

slider.addEventListener("input", () => {
  const views = sliderToViews(Number(slider.value));
  valueEl.textContent = format(views);
  saveThreshold(views);
});

enabledEl.addEventListener("change", () => {
  config.classList.toggle("disabled", !enabledEl.checked);
  chrome.storage.local.set({ enabled: enabledEl.checked });
});

hideShortsEl.addEventListener("change", () => {
  chrome.storage.local.set({ hideShorts: hideShortsEl.checked });
});

hideAdsEl.addEventListener("change", () => {
  chrome.storage.local.set({ hideAds: hideAdsEl.checked });
});
