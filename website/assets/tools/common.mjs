/* common.mjs: what the tools share. A tool sends nothing and stores nothing. What it made is on the page and in its memory, and goes when the page is left. */
export { h, saveAs, sure } from '../app/ui.js'

export const $ = id => document.getElementById(id)
export const show = (el, on) => { el.hidden = !on }
/** The same words twice in a row are said twice: a screen reader hears only a change. */
const announcements = new WeakMap()
export const say = (el, text) => {
    clearTimeout(announcements.get(el)); announcements.delete(el)
    el.textContent = ''
    if (text) announcements.set(el, setTimeout(() => { announcements.delete(el); el.textContent = text }, 30))
}

/** Copies, and says so in `status`. When the browser does not allow it, the text on the page is marked, to copy by hand. */
export async function copy(text, status, from, done = 'Copied. It stays on your clipboard until you copy something else.') {
    try { await navigator.clipboard.writeText(text); say(status, done) }
    catch { getSelection().selectAllChildren(from); say(status, 'Your browser did not let us copy. The text is marked: copy it by hand.') }
}

/** Empties the tool when the page is left, and starts it again when the browser brings the page back as it was. */
export function leaving(clear, start) {
    addEventListener('pagehide', clear)
    addEventListener('pageshow', e => { if (e.persisted) start() })
}

/** A row with − and + around a number. now() is the number that counts. */
export function stepper(input, changed) {
    const least = Number(input.min), most = Number(input.max), fits = n => Number.isInteger(n) && n >= least && n <= most
    let now = Number(input.defaultValue)
    const set = n => { now = Math.min(most, Math.max(least, n)); input.value = now; changed() }
    input.value = now
    for (const b of input.parentNode.querySelectorAll('[data-step]')) b.addEventListener('click', () => set(now + Number(b.dataset.step)))
    input.addEventListener('input', () => { const n = input.valueAsNumber; if (fits(n) && n !== now) { now = n; changed() } })          // a number that is half typed changes nothing yet
    input.addEventListener('change', () => { const n = Math.round(input.valueAsNumber); if (Number.isNaN(n)) input.value = now; else if (n !== now || String(n) !== input.value) set(n) })
    return () => now
}

/** "Send or save it" (#415, #474): the ways stand side by side, and a press on one loads hand-on.mjs, which shows that one. made(): what is made now.
 *  Gives changed(), to call after each new result, and clear(), for when the page is left. */
export function handOn(routes, place, made, name) {
    let part = null
    const at = route => routes.querySelector('#as-' + route), all = [...routes.querySelectorAll('button')]
    at('google').hidden = !!document.documentElement.dataset.inside          // Google refuses its sign-in inside another app
    try { const here = localStorage.getItem('send.sgit.ai.endpoint'); at('transfer').hidden = !JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.some(x => x.kind === 'send-access-token' && (!here || x.endpoint === here)) } catch { /* no access key in this browser */ }
    for (const b of all) b.addEventListener('click', async () => {
        for (const x of all) x.disabled = true
        try {
            part ??= (await import('./hand-on.mjs')).handOn(place, { name, back: route => { place.hidden = true; routes.hidden = false; at(route).focus() } })
            part.set(made()); routes.hidden = true; place.hidden = false; part.show(b.id.slice(3))
        } catch { place.hidden = false; place.replaceChildren(Object.assign(document.createElement('p'), { className: 't-msg', textContent: 'This did not load. Load the page again.' })) }
        for (const x of all) x.disabled = false
    })
    return { changed: () => part?.set(made()), clear: () => part?.clear() }
}

/** The menu of the tools: the link with the keyboard on it, and the page that is open, are always seen whole in the row that slides (#633). */
const row = document.querySelector('.t-nav div')
if (row) {
    const bring = a => { const r = row.getBoundingClientRect(), b = a.getBoundingClientRect(); if (b.left < r.left) row.scrollLeft -= r.left - b.left; else if (b.right > r.right) row.scrollLeft += Math.min(b.right - r.right, b.left - r.left) }
    row.addEventListener('focusin', e => bring(e.target)); const here = row.querySelector('[aria-current]'); if (here) bring(here)
}
