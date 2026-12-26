# What our files in ours/ must do, found while taking the copy over (Issues__Send #416)

Done in `ours/` (security round 118): all three points below. See `ours/CHANGES.md`. The inline styles stay inline, set through `el.style` from constants, because their scripts show and hide those elements so (`display = ''` must show them again); a class could not do that.

Our changes are files of our own, never changes in `copy/`. The plan of the recorder's own site starts from these points:

1. **Inline styles:** 23 places in the markup of the copy have `style="..."`, and two shadow roots have a `<style>` (see `AUDIT-markup.md`). A `style-src` without `'unsafe-inline'` drops all of them.
   - Our stand-ins write those pieces again with classes, from a stylesheet of ours.
   - The constants that the policy `recorder` lets through have no inline style left in them, or their styles move to a stylesheet that the page loads.
   - Setting `el.style` from a script is not touched by `style-src`.
2. **The files of the components:** `components/base/.../sg-component.js` fetches the `.html` and `.css` beside each component (`sg-recording-size`, `sg-video-player`, `sg-audio-viz`). They are in the copy, but a page with no `connect-src` cannot fetch them.
   - Our page hands them in: the templates through the policy `recorder` by their hashes, the CSS as stylesheets of the page.
   - Or a stand-in for the base class does it. In neither case does the page fetch anything.
3. **`_escAttr`** in `ui-recording-tab.js` escapes only `"`. That place is data (row 34 of the audit) and is written again with `h()` and `textContent` in our file, so it is not used.

Settled (the conductor, 26 Dec):
- The three developer panels (the tool-api explorer, console and manifest) stay out. They are left out of the copy (`tool.json`), and our stand-in for `ui-shell.js` does not import them.
- No link through our server for a film.
- The recorder lives on an address of its own, which Dinis names.
