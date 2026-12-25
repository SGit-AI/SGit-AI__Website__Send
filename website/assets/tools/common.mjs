/* common.mjs: what the tools share. A tool sends nothing and stores nothing. What it made is on the page and in its memory, and goes when the page is left. */
export { h, saveAs } from '../app/ui.js'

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

/** "As a picture" (#415): the press loads hand-on.mjs, which shows the live picture with what was made. made(): what is made now.
 *  Gives changed(), to call after each new result, and clear(), for when the page is left. */
export function asPicture(button, place, made, name) {
    let part = null
    button.addEventListener('click', async () => {
        button.disabled = true
        try { part ??= (await import('./hand-on.mjs')).asPicture(place, { name }); part.set(made()); button.hidden = true; place.querySelector('#tool-card-says')?.focus?.() }
        catch { button.disabled = false; place.textContent = 'The picture could not be made in this browser. Copy the text instead.' }
    })
    return { changed: () => part?.set(made()), clear: () => part?.clear() }
}
