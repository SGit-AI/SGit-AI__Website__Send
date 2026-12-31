/* feedback/narrow.mjs, with its comments: website/assets/feedback/narrow.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const ROOM = /\(\s*(min|max)-width\s*:\s*([\d.]+(?:px|r?em))\s*\)/g
export const wider = (words, by) => by ? words.replace(ROOM, (_, side, at) => `(${side}-width: calc(${at} + ${by}px))`) : words
const own = new WeakMap(); let now = 0
function each(rules) {
    for (const r of rules) {
        if (r instanceof CSSMediaRule) { if (!own.has(r)) own.set(r, r.media.mediaText); const words = wider(own.get(r), now); if (r.media.mediaText !== words) r.media.mediaText = words }
        if (r.cssRules && !(r instanceof CSSStyleRule)) each(r.cssRules)
    }
}
const all = () => { for (const s of document.styleSheets) if (!/\/assets\/(feedback|ask)\//.test(s.href ?? '')) try { each(s.cssRules) } catch { /* not ours to read */ } }
export function narrow(by) { if (by !== now) { now = by; all() } }
document.addEventListener('load', e => { if (now && e.target.localName === 'link') all() }, true)          // a style that comes later
