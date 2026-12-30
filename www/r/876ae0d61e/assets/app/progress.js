/* app/progress.js, with its comments: website/assets/app/progress.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, bytesLabel, button } from './ui.js'

let styles = null
const EVERY = 100, SURE = 1500          // ms: how often it is drawn, and when a guess of the time is worth saying

export function progressBar({ label, stop = 'Stop', onStop } = {}) {
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/app/progress.js
    styles ??= document.head.appendChild(h('link', { rel: 'stylesheet', href: '/r/876ae0d61e/assets/progress.css' }))
========
    styles ??= document.head.appendChild(h('link', { rel: 'stylesheet', href: '/r/789bdc0289/assets/progress.css' }))
>>>>>>>> o/dwb:www/r/789bdc0289/assets/app/progress.js
=======
    styles ??= document.head.appendChild(h('link', { rel: 'stylesheet', href: '/r/876ae0d61e/assets/progress.css' }))
>>>>>>> 3e0e9d42e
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
