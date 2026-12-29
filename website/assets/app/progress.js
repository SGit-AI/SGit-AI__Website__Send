/* progress.js: how far a file is, while it is sent or fetched (Issues__Send #840 and #18): a bar, how much of how much, about how long still, and a button that stops it. One piece for both sides.
 *
 *   progressBar({ label, stop, onStop })  ->  { el, set(done, all), done(text), end() }
 *     label   what a screen reader calls it          stop  the word on the button, 'Stop' or 'Cancel'. Without onStop there is no button
 *     set     bytes. all may be 0, when nobody said how much it is: then the bar moves, and says no part
 *     done    all of it is here. The bar is full, and text says what happens now
 *     end     when it goes off the page
 *
 * A screen reader asks the bar for its value. It is not read out at every step. */
import { h, bytesLabel, button } from './ui.js'

let styles = null
const EVERY = 100, SURE = 1500          // ms: how often it is drawn, and when a guess of the time is worth saying

export function progressBar({ label, stop = 'Stop', onStop } = {}) {
    styles ??= document.head.appendChild(h('link', { rel: 'stylesheet', href: '/assets/progress.css' }))
    const fill = h('span', {}), bar = h('div', { class: 'pg-bar pg-open', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill), far = h('span', { class: 'pg-far' }), left = h('span', { class: 'pg-left' })
    const halt = onStop && button(stop, onStop, 'secondary', { class: 'btn secondary pg-stop' }), el = h('div', { class: 'pg' }, bar, h('p', { class: 'pg-says muted' }, far, left), ...halt ? [halt] : [])
    const began = performance.now(), stage = document.querySelector('.o-top'); let said = -EVERY
    const part = p => { bar.classList.remove('pg-open'); fill.style.width = `${p * 100}%`; bar.setAttribute('aria-valuenow', String(Math.round(p * 100))); stage?.style.setProperty('--got', p) }          // --got: the sun behind the card on /open/
    return { el,
        set(done, all = 0) {
            const now = performance.now(), p = all && Math.min(1, done / all); if (now - said < EVERY && p !== 1) return
            said = now; if (all) part(p); far.textContent = all ? `${bytesLabel(Math.min(done, all))} of ${bytesLabel(all)}` : bytesLabel(done)
            const s = p && now - began > SURE ? Math.ceil((now - began) / 1000 * (1 - p) / p) : 0
            left.textContent = s < 1 ? '' : s === 1 ? 'about one second left' : s < 90 ? `about ${s} seconds left` : `about ${Math.round(s / 60)} minutes left`
        },
        done(text = '') { part(1); far.textContent = text; left.textContent = ''; halt?.remove() },
        end() { stage?.style.removeProperty('--got') } }
}
