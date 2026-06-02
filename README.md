# under100k

A minimal Chrome extension that hides YouTube videos above a view-count threshold, so your feed leans toward smaller creators. The UI stays exactly the same — popular videos just disappear.

## Features

- Hides videos over a configurable view count across the home feed, search, sidebar recommendations, and channel grids.
- One logarithmic slider (10K – 1M, default 100K) and an on/off toggle.
- **Hide Shorts** — removes Shorts items and shelves entirely.
- **Hide ads** — removes sponsored / in-feed ad slots, so rows aren't left showing only an ad.
- **Empty-row pruning** — when every video in a shelf/row is hidden, the whole row is removed.
- Handles YouTube's dynamic loading: infinite scroll, SPA navigation, and DOM-node recycling.

## Install (unpacked)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Open YouTube — popular videos are hidden. Click the toolbar icon to adjust the threshold or turn it off.

## How it works

`content.js` scans video renderer elements, reads the view count from their metadata text, and sets `display: none` on any card above the threshold. A `MutationObserver` re-scans as new content loads. Counts are cached per card and keyed to the video link, so recycled DOM nodes get re-read instead of trusting a stale value.

Settings live in `chrome.storage.local` and apply live without a page reload.

## Debugging

All logs are prefixed `[under100k]` — filter on that in the DevTools console. For verbose per-scan output, run once in the console:

```js
window.__under100k_debug = true
```

## Files

| File | Role |
|------|------|
| `manifest.json` | MV3 manifest |
| `content.js` | Detects view counts and hides videos |
| `popup.html` / `popup.js` | Settings UI (slider + toggle) |

## Limitations

- View-count parsing is English-locale only (matches the word "views").
- No bundled toolbar icon — uses Chrome's default placeholder.
