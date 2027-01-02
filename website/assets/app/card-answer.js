/* card-answer.js: an answer to a card that carried my key (Issues__Send #1103), on /open/: what it says, what can be said of who wrote it, "Make one back", and the cards that came back. It loads only with such a card, or when there is such a list. */
import { h, button, row, copy } from './ui.js'
import { unpack, unpackAnswer, noteOf, leave, NO_NOTE, CARD_KEY } from '../secret/card-key.mjs'
import * as kept from './cards-kept.mjs'

const when = at => new Date(at).toLocaleString(/^pt/.test(document.documentElement.lang) ? 'pt-PT' : 'en-GB', { dateStyle: 'long', timeStyle: 'short' })
/** The list. open(sealed): the page opens it again. now: the one that stands open. */
export function list(open, now = '') {
    const all = kept.cameBack(); if (!all.length) return ''
    const box = h('section', { id: 'cards-back' }, h('h2', {}, 'Cards that came back'),
        h('ul', { class: 'plain' }, ...all.map(x => h('li', {}, h('span', { translate: 'no' }, when(x.at)), ' ', x.s === now ? h('strong', {}, 'This one') : button('Open it again', () => open(x.s), 'secondary')))),
        h('p', { class: 'muted' }, 'This list is in this browser only. If you clear it, the list is gone. Whoever can use this browser can open these cards, because your key is here too.'),
        row(button('Empty this list', () => { if (kept.clear()) box.replaceChildren(h('p', { role: 'status' }, 'The list is empty. A picture that you still have opens again.')) }, 'secondary', { id: 'cards-back-clear' })))
    return box
}
/** Who it says it is from, and the number of that key, to compare on a call. */
export const from = read => [h('p', { id: 'card-from' }, 'It says it is from ', h('strong', { translate: 'no' }, read.name), '. ', h('span', {}, 'Nobody checked that.')),
    h('details', { id: 'card-number' }, h('summary', {}, 'The number of this key'), h('p', { class: 'mono', translate: 'no' }, read.compare), h('p', {}, 'If it matters, compare it on a call. They find it under "Only I can open the answer", where they make a card.'))]

/** got: what the seal held. sealed: the encrypted text. everybody: a test agent opened it, so nothing is kept. signed: the line of signed.js about who signed it, or null. keep(f): f takes what is open out of the page, as for everything that /open/ opens. */
export async function show({ box, got, sealed, everybody, open, until, signed, keep }) {
    let answer = null, inner = got, problem = ''
    if (got.template !== CARD_KEY) try { answer = unpackAnswer(got.text); inner = answer } catch (e) { return box.replaceChildren(h('p', { class: 'sg-warn', id: 'card-wrong' }, e.message)) }
    let text = inner.text, back = null
    if (inner.template === CARD_KEY) { const k = await unpack(inner.text); text = k.text; problem = k.problem ?? ''; if (!problem) back = k }
    const known = !!answer && !everybody && kept.wasSent(answer.number), room = !answer || everybody || kept.keep(sealed)
    const words = h('pre', { id: 'secret-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': 'The message' }, text), note = noteOf(back)
    const to = (/^pt/.test(document.documentElement.lang) ? '/pt' : '') + '/tools/cards/', wrong = h('p', { class: 'sg-note', role: 'status', id: 'card-stays', hidden: '' })
    const go = note ? button('Make one back', () => { if (leave(note)) location.href = to; else { wrong.hidden = false; wrong.textContent = NO_NOTE } }, '', { id: 'card-back' })          // a button: it opens in no other tab, where the key would not come along
        : h('a', { class: 'btn', id: 'card-back', href: to, onclick: () => { leave(null) } }, 'Make one back')
    keep(() => { text = ''; words.textContent = ''; box.replaceChildren(h('p', { class: 'sg-note' }, 'Closed. What you got still opens it.')) })
    box.replaceChildren(h('h2', { id: 'card-title' }, answer ? 'A card came back' : 'A card for you'), known ? h('p', { id: 'card-known' }, 'It answers a card that you sent from this browser.') : '', words,
        ...(back ? from(back.read) : []), signed || h('p', { class: 'muted', id: 'card-unsigned' }, 'It is not signed: anybody who had your card can have written it.'),
        problem ? h('p', { class: 'sg-warn', id: 'card-problem' }, 'The key in this card cannot be used, so you cannot answer it here.', ' ', problem) : h('p', { class: 'row-actions' }, go, ' ', button('Copy', e => copy(text, e.currentTarget), 'secondary', { id: 'copy-secret' })), wrong,
        problem ? '' : h('p', { class: 'muted', id: 'card-goes' }, note ? 'Your answer goes back to the key that came with this card. Nothing else opens it.' : 'No key came with this card, so whoever has the picture of your answer can open it.'),
        room ? '' : h('p', { class: 'sg-note', id: 'card-no-room' }, 'This browser has no room to keep it. Keep the picture, and it opens again.'), until ? h('p', { class: 'muted' }, until.trim()) : '', answer && !everybody ? list(open, sealed) : '')
}
