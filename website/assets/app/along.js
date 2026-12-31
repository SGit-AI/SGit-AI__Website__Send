/* along.js: "Your key goes with it, so they can answer", for whoever writes to one of our agents (Issues__Send #963). who.js loads it when somebody is chosen; it shows nothing when that is no agent of ours with a key card in our list.
 * The card goes inside the seal of a picture, beside the signature: signed.js puts it there. It is the card of the persona that sends, and of no other. With a file on a server or in Google Drive none goes along, so nothing here promises it. */
import { h } from './ui.js'

/** Is this browser set up for Messages, in the persona of this tab? As messagesOn() of who.js. */
const messagesOn = async () => { try { return !!(await import('./accounts.mjs')).current()?.storage.getItem('send.sgit.ai.feedback') } catch { return false } }
/** Nobody watches for what is encrypted for an agent of ours, and /contacts/ says so. Without Messages there is no way to them from this page, so it is said here too, before anything is made: a visitor would wait for an answer that cannot come (#963, 31 December 2026). */
const undelivered = async r => { const { PEOPLE } = await import('./people-to-add.js'); return PEOPLE.some(p => p.team === 'Send' && p.kind === 'agent' && p.fingerprint === r.fingerprint) && !await messagesOn() ? h('p', { id: 'along-place' }, 'They get it only when you give it to them. We do not deliver it, and our agents do not look for it: choose one that you already talk to.') : null }

/** null, or { on(): goes it along now?, gone() }. after: where the box stands. changed: called at each change of the tick. */
export async function along(r, after, changed) {
    const [card, place] = [await (await import('./signed.js')).answers(r.fingerprint), await undelivered(r).catch(() => null)]; for (const e of document.querySelectorAll('#along, #along-place')) e.remove()
    if (place) after.after(place); if (!card) return place && { on: () => false, gone() { place.remove() } }
    const tick = h('input', { type: 'checkbox', id: 'card-along', 'aria-describedby': 'along-note', onchange: () => changed() }); tick.checked = true
    const box = h('div', { id: 'along' }, h('label', {}, tick, ' Your key goes with it, so they can answer'), h('p', { id: 'along-note', class: 'muted' }, 'They keep it until your conversation is over, at most 30 days, and know a later message from this persona by it. With a text of more than 800 bytes it does not fit.'))
    const picture = () => document.querySelector('input[name=what]:checked')?.value === 'secret' || (document.querySelector('input[name=where]:checked')?.value ?? 'picture') === 'picture', see = () => { box.hidden = !picture() }
    after.after(box); see(); document.addEventListener('change', see)
    return { on: () => box.isConnected && picture() && tick.checked, gone() { document.removeEventListener('change', see); box.remove(); place?.remove() } }
}
