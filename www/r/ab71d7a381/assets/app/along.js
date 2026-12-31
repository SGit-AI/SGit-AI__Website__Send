/* app/along.js, with its comments: website/assets/app/along.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'

export async function along(r, after, changed) {
    if (!await (await import('./signed.js')).answers(r.fingerprint)) return null
    document.querySelector('#along')?.remove()
    const tick = h('input', { type: 'checkbox', id: 'card-along', 'aria-describedby': 'along-note', onchange: () => changed() }); tick.checked = true
    const box = h('div', { id: 'along' }, h('label', {}, tick, ' Your key goes with it, so they can answer'), h('p', { id: 'along-note', class: 'muted' }, 'They will also know a later message from this persona. With a text of more than 800 bytes it does not fit.'))
    const picture = () => document.querySelector('input[name=what]:checked')?.value === 'secret' || (document.querySelector('input[name=where]:checked')?.value ?? 'picture') === 'picture', see = () => { box.hidden = !picture() }
    after.after(box); see(); document.addEventListener('change', see)
    return { on: () => box.isConnected && picture() && tick.checked, gone() { document.removeEventListener('change', see); box.remove() } }
}
