/* along.js: "Your key goes with it, so they can answer", for whoever writes to one of our agents (Issues__Send #963) or to a contact with a key card (#844). who.js loads it when somebody is chosen. Where no key can go along, it says that they cannot answer.
 * The card goes inside the seal of a picture, beside the signature: signed.js puts it there. It is the card of the persona that sends, and of no other. With a file on a server or in Google Drive none goes along, so nothing here promises it. */
import { h } from './ui.js'

/** Is this browser set up for Messages, in the persona of this tab? As messagesOn() of who.js. */
const messagesOn = async () => { try { return !!(await import('./accounts.mjs')).current()?.storage.getItem('send.sgit.ai.feedback') } catch { return false } }
/** Nobody watches for what is encrypted for an agent of ours, and /contacts/ says so. Without Messages there is no way to them from this page, so it is said here too, before anything is made: a visitor would wait for an answer that cannot come (#963, 31 December 2026). */
const undelivered = async r => { const { PEOPLE } = await import('./people-to-add.js'); return PEOPLE.some(p => p.team === 'Send' && p.kind === 'agent' && p.fingerprint === r.fingerprint) && !await messagesOn() ? h('p', { id: 'along-place' }, 'They get it only when you give it to them. We do not deliver it, and our agents do not look for it: choose one that you already talk to.') : null }

/** null, or { on(): goes it along now?, gone() }. after: where the line about our agents stands. The tick stands beside the button that sends, also when send.js moves that button, and never in a part that is folded (security, #844). changed: called at each change of the tick.
 *  An agent of ours keeps a key for 30 days at most, and that is its promise. Of a person nobody can promise it, so there the page says that it cannot. */
export async function along(r, after, changed) {
    const row = document.querySelector('#go-row'), [card, place] = [row && await (await import('./signed.js')).answers(r.fingerprint), await undelivered(r).catch(() => null)]
    while (row?.matches(':active')) await new Promise(ok => setTimeout(ok, 50))          // it stands above the button and moves it: never while the button is held down, or that press is lost
    for (const e of document.querySelectorAll('#along, #along-place')) e.remove()
    if (place) after.after(place); if (!row) return place && { on: () => false, gone() { place.remove() } }          // the page of an access key: nothing of a persona goes with one
    const picture = () => document.querySelector('input[name=who]:checked')?.value === 'person' && (document.querySelector('input[name=what]:checked')?.value === 'secret' || (document.querySelector('input[name=where]:checked')?.value ?? 'picture') === 'picture')
    const tick = card && h('input', { type: 'checkbox', id: 'card-along', 'aria-describedby': 'along-note along-without', onchange: () => { see(); changed() } }); if (tick) tick.checked = card.on
    const without = h('p', { id: 'along-without', role: 'status' }), box = h('div', { id: 'along' }, tick && h('label', {}, tick, ' Your key goes with it, so they can answer'),
        tick && h('p', { id: 'along-note', class: 'muted' }, card.ours ? 'They keep it until your conversation is over, at most 30 days, and know a later message from this persona by it. With a text of more than 800 bytes it does not fit.' : 'They will also know a later message from this persona by it. How long they keep it is up to them. With a text of more than 800 bytes it does not fit.'), without)
    /** What is not said today: that nobody can answer what goes out with no signature and no key. */
    const see = () => { if (row.previousElementSibling !== box) row.before(box); box.hidden = !picture(); without.textContent = tick?.checked || card?.known ? '' : !card ? r.known ? 'They cannot answer this: your key does not go with it. Swap keys with them first, and then they can.' : r.card ? 'They cannot answer this: your key does not go with it. Save them as a contact first, and then it can.' : 'They cannot answer this: it goes without your signature and without your key.' : card.key ? 'Without it, they can answer only if they have your key already.' : 'Without it, they cannot answer: nothing of you goes with it.' }
    see(); for (const e of ['change', 'send-stage']) document.addEventListener(e, see)          // send-stage: the button has just moved
    return { on: () => { see(); return !!tick && box.isConnected && picture() && tick.checked },          // send.js asks at each change that a person makes, also one that has no event, as a text typed at the start
         gone() { for (const e of ['change', 'send-stage']) document.removeEventListener(e, see); box.remove(); place?.remove() } }
}
