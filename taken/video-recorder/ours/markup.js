/* markup.js: the Trusted Types policy 'recorder', the only one that this page allows (Issues__Send #416, security round 118). It lets through exactly
 * one script address, that of ticker-worker.js, and the strings in known.js, which make.py takes from the copy, and nothing else: a word from outside, such as the name of a camera, is never markup
 * here, it is written with textContent. fragment(html) gives the nodes of a known string. What the policy gives out is that string with each inline
 * style taken out (make.py); the style is set again here through el.style, from the constants in known.js. The strict style-src of the page drops a
 * style attribute that comes in markup, but not one that a script sets. They stay inline, because their scripts show and hide those elements so. */
import { KNOWN, STYLES } from 'recorder/known.js'

const TICKER = new URL(import.meta.resolve('recorder/ticker-worker.js')).href
const policy = trustedTypes.createPolicy('recorder', {
    createHTML: text => { if (!KNOWN.has(text)) throw new TypeError('This markup is not one that the recorder knows.'); return KNOWN.get(text) },
    createScriptURL: url => { if (new URL(url, location.href).href !== TICKER) throw new TypeError('The only worker of the recorder is its ticker.'); return TICKER },
})

/** The address of the ticker's worker, as the policy allows it (a Worker takes no plain string where Trusted Types are required). */
export const tickerUrl = () => policy.createScriptURL(TICKER)

export function fragment(html) {
    const t = document.createElement('template'); t.innerHTML = policy.createHTML(html)
    for (const el of t.content.querySelectorAll('[data-vr-style]')) { el.style.cssText = STYLES[Number(el.dataset.vrStyle)] ?? ''; el.removeAttribute('data-vr-style') }
    return t.content
}
