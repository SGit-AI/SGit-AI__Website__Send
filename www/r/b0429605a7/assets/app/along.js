/* app/along.js, with its comments: website/assets/app/along.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'

const messagesOn = async () => { try { return !!(await import('./accounts.mjs')).current()?.storage.getItem('send.sgit.ai.feedback') } catch { return false } }
const undelivered = async r => { const { PEOPLE } = await import('./people-to-add.js'); return PEOPLE.some(p => p.team === 'Send' && p.kind === 'agent' && p.fingerprint === r.fingerprint) && !await messagesOn() ? h('p', { id: 'along-place' }, 'They get it only when you give it to them. We do not deliver it, and our agents do not look for it: choose one that you already talk to.') : null }

export async function along(r, after, changed) {
    const row = document.querySelector('#go-row'), [card, place] = [row && await (await import('./signed.js')).answers(r.fingerprint), await undelivered(r).catch(() => null)]
    while (row?.matches(':active')) await new Promise(ok => setTimeout(ok, 50))
    for (const e of document.querySelectorAll('#along, #along-place')) e.remove()
    if (place) after.after(place); if (!row) return place && { on: () => false, gone() { place.remove() } }
    const picture = () => document.querySelector('input[name=who]:checked')?.value === 'person' && (document.querySelector('input[name=what]:checked')?.value === 'secret' || (document.querySelector('input[name=where]:checked')?.value ?? 'picture') === 'picture')
    const tick = card && h('input', { type: 'checkbox', id: 'card-along', 'aria-describedby': 'along-note along-without', onchange: () => { see(); changed() } }); if (tick) tick.checked = card.on
    const without = h('p', { id: 'along-without', role: 'status' }), box = h('div', { id: 'along' }, tick && h('label', {}, tick, ' Your key goes with it, so they can answer'),
        tick && h('p', { id: 'along-note', class: 'muted' }, card.ours ? 'They keep it until your conversation is over, at most 30 days, and know a later message from this persona by it. With a text of more than 800 bytes it does not fit.' : 'They will also know a later message from this persona by it. How long they keep it is up to them. With a text of more than 800 bytes it does not fit.'), without)
    const see = () => { if (row.previousElementSibling !== box) row.before(box); box.hidden = !picture(); without.textContent = tick?.checked || card?.known ? '' : !card ? r.known ? 'They cannot answer this: your key does not go with it. Swap keys with them first, and then they can.' : r.card ? 'They cannot answer this: your key does not go with it. Save them as a contact first, and then it can.' : 'They cannot answer this: it goes without your signature and without your key.' : card.key ? 'Without it, they can answer only if they have your key already.' : 'Without it, they cannot answer: nothing of you goes with it.' }
    see(); for (const e of ['change', 'send-stage']) document.addEventListener(e, see)
    return { on: () => { see(); return !!tick && box.isConnected && picture() && tick.checked },
         gone() { for (const e of ['change', 'send-stage']) document.removeEventListener(e, see); box.remove(); place?.remove() } }
}
