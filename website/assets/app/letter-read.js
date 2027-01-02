/* letter-read.js: a letter that somebody gave (Issues__Send #574): opened with one of my keys, checked as a whole, and only then shown. It loads only when a
 * letter is given, on /open/ and in the box at the top of the home page and /send/. The writer becomes a contact as a card that is given does (swap.js),
 * and never takes the place of another one. What it may say is in the format (cl-1.send.crm@dinis, format.md): "Written for your key", "Only your key opens
 * it", "Signed with the key inside it"; never "From Ana" before the two have compared, never "An answer to your key". The text is only ever put on the
 * page as text, and no address in it becomes a link. No link to /learn/letters/: that page is about the cards of 555 (until the help page of #576). */
import { h, status } from './ui.js'
import { myKeys, contacts } from './keystore.js'
import { accountNow } from './api.js'
import { styled } from './send-look.js'
import { keepAs, about, replaceBox, compareBox, hexOf, b64, fromB64 } from './swap.js'

/** "What you can do": the part of /learn/problems/letter/ for what went wrong (#576). */
/** In a persona, with a key of its own from before still outside of it: that key may be the one, and the page says how to reach it (cl-2's fault 1, the conductor 30 Dec). */
async function before() {
    if (!accountNow()) return ''
    const there = await import('./identity-store.mjs').then(m => m.keysIn('send.sgit.ai.keys')).then(l => l.length > 0, () => false); if (!there) return ''
    return h('p', { class: 'sg-note', id: 'letter-before' }, 'You have another key here, from before. It is outside of your persona: sign out, and open the letter again.', ' ', h('a', { href: (/^pt/.test(document.documentElement.lang) ? '/pt' : '') + '/login/', id: 'letter-before-way' }, 'The page of your persona'))
}

const HELP = { forOther: 'other', damaged: 'picture', newer: 'picture', changed: 'check', broken: 'check', notForCard: 'gone' }
const help = part => h('p', {}, h('a', { href: `/learn/problems/letter/#${part}`, class: 'help', id: 'letter-help' }, 'What you can do'))
/** The pattern of the writer's key, drawn here again from the key that was checked, never taken from the picture (security, #574), and what it is worth. */
function stamp(drawPattern, card) {
    const c = h('canvas', { class: 'letter-stamp', id: 'letter-stamp', width: '96', height: '96', role: 'img', 'aria-label': `The pattern of the key of ${card.name}` }); drawPattern(c.getContext('2d'), card.id, 0, 0, 96)
    return h('div', { class: 'letter-stamp-box' }, c, h('p', { class: 'muted' }, 'The stamp helps you recognise a key. It is not a proof: only the number you compare together is.'))
}
/** A key for one exchange (#574 A3): one press deletes it, once the letter is read. */
function done(k) {
    const go = h('button', { type: 'button', class: 'btn secondary', id: 'letter-end-key' }, 'I am done: delete this key for one exchange')
    go.addEventListener('click', async () => { go.disabled = true; await myKeys.remove(k.fingerprint).catch(() => {}); go.replaceWith(h('p', { id: 'letter-key-gone' }, 'The key is deleted. This letter cannot be opened again. ', h('a', { href: '/learn/problems/letter/#gone', class: 'help' }, 'What you can do'))) })
    return h('p', { class: 'row-actions' }, go)
}
/** "Write back": the box for a letter to the one who wrote, under the letter (letter-write.js, loaded at the press). */
function writeBack(send, contact) {
    const place = h('div', { class: 'letter-place' }), go = h('button', { type: 'button', class: 'btn', id: 'letter-back' }, `Write back to ${contact.name}`)
    go.addEventListener('click', () => { go.disabled = true; import('./letter-write.js').then(m => m.writeBox({ send, place, contact })).catch(e => { go.disabled = false; place.replaceChildren(h('p', { class: 'sg-danger' }, e.message)) }) })
    return h('div', {}, h('p', { class: 'row-actions' }, go), place)
}
/** bytes: the letter, after its mark. place: where the page shows it. Gives nothing; what it found stands in place. */
export async function letterGiven({ send, bytes, place }) {
    await styled()
    const says = h('p', { class: 'progress', role: 'status', id: 'letter-says' }); place.replaceChildren(says); status(says, 'Opening the letter, in this browser…')
    const [L, kc, { drawPattern }] = await Promise.all([import('../secret/letter.mjs'), import('../secret/key-card.mjs'), import('../secret/drawn/stamp.mjs')])
    const keys = (await myKeys.list().catch(() => [])).filter(k => k.card && k.privateKey)
    const old = keys.length ? '' : await before(); if (old) return place.replaceChildren(h('p', { class: 'sg-warn', id: 'letter-wrong' }, L.SAY.forOther), old, help('other'))          // never "You have no key in this browser" above "You have another key here"
    if (!keys.length) return place.replaceChildren(h('p', { class: 'sg-warn', id: 'letter-wrong' }, 'You have no key in this browser. This letter may be for somebody else. If it is for you, try the browser that holds the right key.'),
        h('p', { id: 'letter-no-backup' }, 'If the key for this letter has gone from every device, only a backup can bring it back. Without one, nobody can open this letter.'), h('p', {}, h('a', { href: '/keys/?backup', id: 'letter-backup' }, 'I have a backup of my key')), help('browser'))
    let got = null, me = null, opened = null, wrong = L.SAY.forOther, code = 'forOther'
    for (const k of keys) {
        try { me = await kc.readCard(fromB64(k.card)); got = await L.readLetter({ send, kc, bytes, me, privateKey: k.privateKey }); opened = k; break }
        catch (e) { if (e.code === 'forOther') continue; wrong = e.name === 'LetterError' || e.name === 'CardError' ? e.message : L.SAY.damaged; code = e.name === 'LetterError' ? e.code : 'damaged'; break }
    }
    if (!got) return place.replaceChildren(h('p', { class: 'sg-warn', id: 'letter-wrong' }, wrong), code === 'forOther' ? await before() : '', help(HELP[code] ?? 'picture'))
    const withBefore = opened.before ? h('p', { class: 'muted', id: 'letter-with-before' }, 'Opened with your key from before.') : ''          // #843 B (security, 30 Dec)
    const { text, card, cardBytes, record } = got, was = (await contacts.list().catch(() => [])).find(c => c.fingerprint === card.fingerprint)
    const sameCard = !!was?.card && await kc.readCard(fromB64(was.card)).then(r => hexOf(r.id) === hexOf(card.id), () => false)
    const again = sameCard && (was.seen ?? []).includes(record.hash), late = sameCard && !again && record.time < (was.last ?? 0)
    const back = sameCard && !!record.echo && was.expect === b64(record.echo) && was.mineCard === hexOf(me.id)
    const { title, other, warn } = await about(card)
    const extra = { echo: b64(record.ask), mineCard: hexOf(me.id), seen: [...(sameCard ? was.seen ?? [] : []), record.hash].slice(-200), last: Math.max(sameCard ? was.last ?? 0 : 0, record.time) }
    const r = await keepAs(send, card, cardBytes, extra, !!other).catch(() => ({}))
    let kept = r.contact          // with another card for this key: nobody, until the button above is pressed
    const compared = !!r.contact?.compared && r.contact.comparedCard === hexOf(card.id)
    /** They stood in the contacts with this very card before this letter came: then the name is the one that the person gave them, and no name out of the letter (#1046, 14). Another card under a known key is still "somebody who calls themselves". */
    const known = sameCard && !!r.contact
    const ticks = ['Only your key opens it, and it was written for your key.', 'Signed with the key inside it: nobody changed it on the way.', back && 'It answers your last letter: your number came back.',
        r.contact ? (was ? `You know this key: ${r.contact.name}.` : warn ? `${r.contact.name} is in your contacts now, not compared yet.` : `You have ${r.contact.name} in your contacts now.`) : ''].filter(Boolean)
    place.replaceChildren(
        h('h2', { tabindex: '-1', id: 'letter-title' }, compared ? `A letter from ${r.contact.name}, compared` : known ? warn ? `A letter from ${r.contact.name}, in your contacts, not compared yet` : `A letter from ${r.contact.name}, in your contacts` : `A letter from somebody who calls themselves ${card.name}`),
        warn || '', again ? h('p', { class: 'muted', id: 'letter-again' }, 'You opened this same letter before.') : '', late ? h('p', { class: 'sg-danger', id: 'letter-late' }, 'This letter is older than the last one from them. Somebody may have sent it again.') : '',
        h('div', { class: 'letter-text', id: 'letter-text' }, text),
        withBefore,
        h('ul', { class: 'letter-ticks', id: 'letter-ticks' }, ...ticks.map((t, i) => h('li', r.contact && !was && i === ticks.length - 1 ? { 'data-until-compared': '' } : {}, t))),
        stamp(drawPattern, card),
        r.conflict ? replaceBox(r.conflict, cardBytes, extra, c => { kept = c }) : '',
        r.contact ? writeBack(send, r.contact) : '', opened.until ? done(opened) : '',
        ...(compared ? [] : [h('p', { class: 'muted', id: 'letter-compare' }, warn ? 'Not compared yet: the signature says that the letter and the key inside it come from the same person, and not who that is. Compare the number with them on a call.' : 'The signature says that the letter and the key inside it come from the same person, and not who that is. To be sure, compare the number with them on a call.'),
            r.contact || r.conflict ? await compareBox({ read: card, me, keep: async () => { if (!kept) throw new Error('First choose above whether this card takes the place of the one that you have.'); return kept }, label: 'We compared it', open: !!warn, done: () => { place.querySelector('#letter-title').textContent = `A letter from ${kept.name}, compared`; for (const e of place.querySelectorAll('#letter-compare, [data-until-compared]')) e.remove() } }) : '']))          // the number for both keys, with It is the same, as after a swap (cl-1.send.crm, live)
    place.append(h('p', { class: 'muted' }, h('a', { href: '/learn/what-a-letter-proves/', id: 'letter-what' }, 'What a letter proves, and what it does not')))          // #576 P2
    place.querySelector('#letter-title').focus()
}
