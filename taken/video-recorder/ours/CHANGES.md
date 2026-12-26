# Our changes to the Video Recorder (Issues__Send #416, security round 118)

Their files in `../copy/files/` are never changed. Ours stand in for some of them through the import map of `index.html`, which `make.py` writes. Run `python3 make.py` after a change here, and `python3 make.py check` to see that what is here is what it makes.

## Files of ours

| File | In place of | What is different |
|---|---|---|
| `page.html` and `index.html` | their `index.html` and manifest loader | The policy of the recorder's own site: `default-src 'none'`, `connect-src 'none'`, `style-src 'self'`, `worker-src 'self'`, `media-src blob:`, Trusted Types with only the policy `recorder`. No header from another site. It says where the tool comes from, and warns what a shared screen shows. |
| `recorder-api.js` | `en-gb/video-recorder/api/recorder-api.js` | (2) No upload, no token, no hand-offs. (6) No control API on `window`: SgToolApi is not loaded. (5) `pagehide` stops every track and recorder; `visibilitychange` does not, since recording another tab is the point. It does not run inside a frame. It imports the two components that their manifest loader loaded. |
| `ui-recording-tab.js` | `en-gb/video-recorder/ui/ui-recording-tab.js` | (2) Data is written with elements and `textContent`: the name, the length, the size. Their upload, token field, link, clipboard and hand-offs are gone. (7) Save is one download with a clean name of ours (`cleanName`); no folder is asked for. |
| `sg-component.js` | `components/base/v1/v1.0/v1.0.0/sg-component.js` | (3) The template and the styles of a component come from `known.js`, never fetched. (4) Styles are a constructed sheet of the shadow root. An error is written with `textContent`. |
| `markup.js` | (new) | The policy `recorder`. It lets through only the exact strings of `known.js`, and one script address, the ticker's worker. Inline styles in that markup are set through `el.style` from constants, because their scripts show and hide those elements so. |
| `ticker-worker.js` | the worker that `sg-capture.js` made from a string | (1) A file of this site. |
| `recorder.css` | the `<style>` of their page, and the inline styles of the recording tab | (4) |
| `known.js` | (made by `make.py`) | The 9 known strings (3 component templates, the 4 variants of the controls, the indicator, the placeholder), the inline styles, and the component templates and styles. |
| `serve.mjs` | (new) | The recorder on this machine, as its own site would serve it. The originals of patched files are not served. |

## Patches to files of theirs (`patches.json`, made into `patched/`)

| File | Change |
|---|---|
| `core/sg-capture/.../sg-capture.js` | (1) `new Worker(tickerUrl())` in place of a worker made from a string. |
| `core/sg-layout/v0.1.0/sg-layout.js` | (4) A constructed sheet in place of a `<style>`; `replaceChildren()` in place of `innerHTML = ''`. |
| `en-gb/video-recorder/ui/ui-controls.js` | The constant markup goes through `fragment()` (the policy `recorder`). |
| `en-gb/video-recorder/ui/ui-rec-indicator.js` | The same. |
| `en-gb/video-recorder/ui/ui-shell.js` | (3) No developer panels, no footer, no fetch of the manifest, no skills panel; the placeholder goes through `fragment()`. |

## Proved by `../../test_taken.mjs` (PART=recorder), in Chromium with its made-up camera
- What `make.py` makes is what is here. The import map points only at this site, and the policy has no `unsafe-inline` or `unsafe-eval`.
- Nothing that is served holds their upload, a token, `fetch`, storage, the clipboard, a folder picker, `eval` or another site's address.
- A recording of 3 seconds:
  - a name with markup in it stays words and never runs
  - Save gives a clean file name and a real film
  - no track is left live afterwards
  - no request leaves the site, and the policy is never broken
- `pagehide` in the middle of a recording stops every track.
- The ticker runs in our worker file, not their fallback timer, and a worker made from a string is refused.
- Inside a frame of another site, the recorder does not run.

## Not yet
- "Send it": until the recorder has its own address, it only saves.
- The modes that share a screen cannot be tried in a headless browser here. They want a try in a real browser, as does an iPhone.
