# Where the copy writes markup: each place, constant or data (Issues__Send #416, security's answer of 26 Dec)

Security's rule:
- A place that holds a word from outside (the name of a camera, a recording's name, a duration, an error) is **data**. It is written again by a file of ours with `h()` and `textContent`, without markup.
- A place that is the same every time is **constant**. A Trusted Types policy named `recorder` lets it through only if it is one of the exact known strings, checked by hash, from a frozen Map.

The copy at a905a5ca has **37 places** in its 41 files (`.innerHTML =` and `+=`; there is no `insertAdjacentHTML`, `outerHTML`, `DOMParser`, `createContextualFragment`, `document.write` or `srcdoc`). The 45 in the plan counted files that are no longer taken.

**Other things the policy of an origin of its own will meet, found on the way:**
- Inline `style="..."` in 23 places of markup, and `<style>` inside two shadow roots. A `style-src` without `'unsafe-inline'` drops those, and the page would look wrong. Setting `el.style` from script is not touched by it.
- `sg-component.js` fetches the `.html` and `.css` of each component (`sg-recording-size`, `sg-video-player`, `sg-audio-viz`). They are in the copy, but a page that may make no request cannot fetch them. Our page would hand them in, or `connect-src 'self'` would allow it for that origin only.
- `_escAttr` in `ui-recording-tab.js` escapes only `"`. Inside a double-quoted attribute that is enough to stay inside it, but it is one more reason to write that place again.

**Settled (the conductor, 26 Dec): the three tool-api panels are left out.** Since then they are not in the copy (38 files), so 9 of the 37 places below are left in it. These are the explorer, console and manifest, 28 of the 37 places (rows 3 to 30), imported by `ui-shell.js`. They show a developer the tool's API, events and skills files, and nobody who records needs them. Our `ui-shell` stand-in does not import them, and then they are not taken at all.

| # | Place | What it writes | What from outside is in it | Kind | What we do |
|---|---|---|---|---|---|
| 1 | components/base/v1/v1.0/v1.0.0/sg-component.js:149 | `<style>` blocks and the component's template | the `.html` and `.css` beside the component, fetched | constant (files of the copy, hashes known) | policy `recorder`, by the hash of each template; the styles go to a stylesheet of ours |
| 2 | sg-component.js:222 | a box that says a template did not load | the error message (escaped by `_escapeHtml`) | data | our file: `h()` and `textContent` |
| 3 | components/tool-api/sg-tool-api-console/.../sg-tool-api-console.js:217 | empty | nothing | constant | panel left out |
| 4 | sg-tool-api-console.js:241 | "Parameters (JSON)" | nothing | constant | panel left out |
| 5 | sg-tool-api-console.js:295 | "No calls yet" | nothing | constant | panel left out |
| 6 | sg-tool-api-console.js:308 | empty | nothing | constant | panel left out |
| 7 | sg-tool-api-console.js:397 | empty | nothing | constant | panel left out |
| 8 | sg-tool-api-console.js:399 | "No calls yet" | nothing | constant | panel left out |
| 9 | sg-tool-api-console.js:405 | one call in the history | method name, duration, error text | data | panel left out |
| 10 | components/tool-api/sg-tool-api-explorer/.../sg-tool-api-explorer.js:237 | empty | nothing | constant | panel left out |
| 11 | sg-tool-api-explorer.js:264 | "Waiting for tool…" | nothing | constant | panel left out |
| 12 | sg-tool-api-explorer.js:303 | status of the tool | instance id, counts | data | panel left out |
| 13 | sg-tool-api-explorer.js:320 | versions | versions from the manifest | data | panel left out |
| 14 | sg-tool-api-explorer.js:338 | "No methods registered" | nothing | constant | panel left out |
| 15 | sg-tool-api-explorer.js:342 | how many methods | a count | data | panel left out |
| 16 | sg-tool-api-explorer.js:346 | one method | its name | data | panel left out |
| 17 | sg-tool-api-explorer.js:357 | "No events yet…" | nothing | constant | panel left out |
| 18 | sg-tool-api-explorer.js:361 | how many events | a count | data | panel left out |
| 19 | sg-tool-api-explorer.js:368 | one event | its name, time and detail as JSON (track labels can be in it) | data | panel left out |
| 20 | sg-tool-api-explorer.js:386 | "No method calls logged yet" | nothing | constant | panel left out |
| 21 | sg-tool-api-explorer.js:392 | how many calls | a count | data | panel left out |
| 22 | sg-tool-api-explorer.js:400 | one logged call | method, duration, error, parameters and result as JSON | data | panel left out |
| 23 | components/tool-api/sg-tool-api-manifest/.../sg-tool-api-manifest.js:216 | empty | nothing | constant | panel left out |
| 24 | sg-tool-api-manifest.js:240 | "Loading…" | nothing | constant | panel left out |
| 25 | sg-tool-api-manifest.js:305 | the manifest as a table | the manifest | data | panel left out |
| 26 | sg-tool-api-manifest.js:316 | "No API schema in manifest" | nothing | constant | panel left out |
| 27 | sg-tool-api-manifest.js:343 | the API schema as a table | the manifest | data | panel left out |
| 28 | sg-tool-api-manifest.js:398 | "No SKILL files loaded…" | nothing | constant | panel left out |
| 29 | sg-tool-api-manifest.js:402 | empty | nothing | constant | panel left out |
| 30 | sg-tool-api-manifest.js:407 | one skills file | its label, and its text (escaped) | data | panel left out |
| 31 | core/sg-layout/v0.1.0/sg-layout.js:748 | empty | nothing | constant | policy `recorder` (the empty string), or `replaceChildren()` in a stand-in |
| 32 | en-gb/video-recorder/ui/ui-controls.js:53 | the controls: modes, sources, quality, buttons; 5 inline styles | two booleans: whether the screen and the camera can be used (4 variants) | constant | policy `recorder`, by the hash of each of the 4 variants; inline styles to our stylesheet. Or a stand-in |
| 33 | en-gb/video-recorder/ui/ui-rec-indicator.js:36 | the dot and the label of "recording" | nothing (the label is set by `textContent`) | constant | policy `recorder`, by hash |
| 34 | en-gb/video-recorder/ui/ui-recording-tab.js:50 | one recording: player, details, regenerate, save; 10 inline styles | the recording's name, its duration and size, the SG/Send token from `localStorage`, options | data | our file: written again with `h()` and `textContent`. The token and the SG/Send upload go, and "Send or keep it" comes in their place |
| 35 | en-gb/video-recorder/ui/ui-shell.js:212 | the footer; 6 inline styles | nothing | constant | our `ui-shell` stand-in (it also drops the manifest `fetch` and the panels) |
| 36 | ui-shell.js:255 | a placeholder | nothing | constant | our `ui-shell` stand-in |
| 37 | ui-shell.js:618 | the header of a skills file; 2 inline styles | the label from the manifest | data | our `ui-shell` stand-in: the skills panel is left out |

**In sum:**
- 28 places (rows 3 to 30) go with the panels that are left out, with nothing of ours to carry.
- 3 are data, written again by files of ours: rows 2, 34 and 37.
- What is left for the `recorder` policy is 4 constants: rows 1, 31, 32 and 33. That is 3 component templates, the empty string, the 4 variants of the controls and the indicator, each by its exact hash.
- Our stand-in for `ui-shell.js` takes rows 35 to 37.

## As built (round 118)
- Rows 3 to 30 are not in the copy.
- Rows 2, 34 and 37 are written by files of ours with `textContent`. Row 37 is cut from the patched `ui-shell.js`.
- Rows 1, 32, 33 and 36 go through the policy `recorder`, by exact string (`ours/known.js`, 9 strings). Row 1's templates are no longer fetched.
- Row 31 is `replaceChildren()`; row 35 is cut.
- No place of the copy that the page loads sets `innerHTML` with anything but a known string.
