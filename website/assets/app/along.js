/* along.js: "Your key goes with it, so they can answer", for whoever writes to one of our agents (Issues__Send #963). who.js loads it when somebody is chosen; it shows nothing when that is no agent of ours with a key card in our list.
 * The card goes inside the seal of a picture, beside the signature: signed.js puts it there. It is the card of the persona that sends, and of no other. With a file on a server or in Google Drive none goes along, so nothing here promises it. */
import { h } from './ui.js'

/** null, or { on(): goes it along now?, gone() }. after: where the box stands. changed: called at each change of the tick. */
export async function along(r, after, changed) {
    if (!await (await import('./signed.js')).answers(r.fingerprint)) return null
    document.querySelector('#along')?.remove()
    const tick = h('input', { type: 'checkbox', id: 'card-along', 'aria-describedby': 'along-note', onchange: () => changed() }); tick.checked = true
    const box = h('div', { id: 'along' }, h('label', {}, tick, ' Your key goes with it, so they can answer'), h('p', { id: 'along-note', class: 'muted' }, 'They will also know a later message from this persona. With a text of more than 800 bytes it does not fit.'))
    const picture = () => document.querySelector('input[name=what]:checked')?.value === 'secret' || (document.querySelector('input[name=where]:checked')?.value ?? 'picture') === 'picture', see = () => { box.hidden = !picture() }
    after.after(box); see(); document.addEventListener('change', see)
    return { on: () => box.isConnected && picture() && tick.checked, gone() { document.removeEventListener('change', see); box.remove() } }
}
