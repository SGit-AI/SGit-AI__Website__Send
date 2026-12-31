/* narrow.mjs: a page takes its narrow look while Messages stands beside it (Issues__Send #848). The styles of a page ask how wide the window is, and with the panel open the page has less.
 * So each question about the width gets the width of the panel added, for as long as it is open: (min-width: 900px) becomes (min-width: calc(900px + 430px)). Only where Messages is set up. */
const ROOM = /\(\s*(min|max)-width\s*:\s*([\d.]+(?:px|r?em))\s*\)/g
export const wider = (words, by) => by ? words.replace(ROOM, (_, side, at) => `(${side}-width: calc(${at} + ${by}px))`) : words
const own = new WeakMap(); let now = 0
function each(rules) {
    for (const r of rules) {
        if (r instanceof CSSMediaRule) { if (!own.has(r)) own.set(r, r.media.mediaText); const words = wider(own.get(r), now); if (r.media.mediaText !== words) r.media.mediaText = words }
        if (r.cssRules && !(r instanceof CSSStyleRule)) each(r.cssRules)
    }
}
/** Not the styles of the panel itself: they ask for the window, and mean it. */
const all = () => { for (const s of document.styleSheets) if (!/\/assets\/(feedback|ask)\//.test(s.href ?? '')) try { each(s.cssRules) } catch { /* not ours to read */ } }
/** by: how wide the panel is, or 0 when it is closed or takes the whole screen. */
export function narrow(by) { if (by !== now) { now = by; all() } }
document.addEventListener('load', e => { if (now && e.target.localName === 'link') all() }, true)          // a style that comes later
