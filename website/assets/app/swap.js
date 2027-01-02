/* swap.js: swap keys with somebody in three messages (Issues__Send #410). It loads only when "Swap keys with somebody" is pressed, or when a key
 * card or an answer is given to the box that sends.
 *
 *   1. showCard     your key as a picture, the card of ../secret/key-card.mjs, with a made-up name on it at once and a field that changes it
 *   2. cardGiven    their card: "somebody who calls themselves Ana", the text to compare, and one button, "Send my key back"
 *   3. answerGiven  their answer, dropped where you asked: one press keeps them and chooses them in the box, for a secret signed by you
 *
 * The key is made at once, with no backup first; the backup is offered after the first swap, in this tab, while the page still holds the
 * key in a form that can be written down (as /keys/ does today). Nothing here sends anything anywhere. */
import { h, button, row, status, copyButton, saveAs, forFriend, ourPage } from './ui.js'
import { leaveNote } from '../secret/pass-on.mjs'
import { myKeys, contacts, leaves } from './keystore.js'
import { accountNow } from './api.js'
import { fits } from '../secret/name-rule.mjs'          // no side effects: accounts.mjs is not loaded for it (security round 237)
import { makePicture, handOut } from './paper.js'
import { keepContact } from './people.js'
import { recipientFrom } from './lock.js'
import { styled } from './send-look.js'
import * as kc from '../secret/key-card.mjs'

import { madeUpName } from './made-up-name.mjs'
export { madeUpName }
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }
/** The private halves in a form that can be written down, only in this tab and only until a backup is saved: { fingerprint, enc, sign, file }. file: the key goes into the file of its persona too, so it can be saved later as well. */
let fresh = null
addEventListener('pagehide', () => { fresh = null })

/** The key to give to people: the newest that stays. A key for one exchange, which ends after a day, only where there is no other, and in a persona never: it can be there, brought in from before (#843 B), and then one that stays is made. */
export const chosen = (all, persona) => all.find(k => !k.until) ?? (persona ? undefined : all[0])
/** My key with its card. Made now if there is none; a key of before gets its key that signs now, and keeps the key that encrypts. */
export async function mine(send, name, once = false) {
    if (!once && !accountNow() && !(await myKeys.list().catch(() => [])).length) await (await import('./first-persona.mjs')).begin(fits(name ?? '') || '').catch(() => null)          // a first key starts the persona at this press, with the name typed there, and is made in it (#843 c, security 30 Dec)
    const k = chosen(await myKeys.list(), !once && !!accountNow()), who = fits(accountNow()?.name ?? '') || null          // a name kept before the rule still makes a card (security round 233)          // in an identity the card takes its name, with no question (#605, principles 2 and 4)
    if (k?.signingKey && k.card) return who && k.name !== who && !k.until ? named(send, k, who).catch(() => k) : k          // renamed later: new cards say the new name
    const out = leaves() && !(once && !k)          // an identity's keys can be taken out as a file; a key for one exchange never (#605)
    const signing = await kc.makeSigningKey(), keptSign = await crypto.subtle.importKey('pkcs8', await crypto.subtle.exportKey('pkcs8', signing.privateKey), P256, out, ['sign'])
    let entry
    if (k) { const { filed: _, ...was } = k; entry = { ...was, signingBackup: false };          // filed: a file saved before now does not have what is made here (#1031)
        fresh = { fingerprint: k.fingerprint, sign: signing.privateKey } }
    else {
        const pair = await send.keys.makeKeyPair(), kept = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable: out })          // outside an identity, what is kept cannot be taken out
        entry = { fingerprint: kept.fingerprint, privateKey: kept.privateKey, publicText: await send.keys.publicKeyText(kept.publicKey), created: new Date().toISOString(), backup: false }
        fresh = { fingerprint: kept.fingerprint, enc: pair.privateKey, sign: signing.privateKey }
    }
    entry.signingKey = keptSign; entry.signingPublic = signing.publicKey; entry.name = who || entry.name || name || madeUpName()
    if (once && !k) { entry.until = Date.now() + 86400e3; fresh = null }          // a key for one exchange: a day, and no backup (#574 A3)
    if (fresh) fresh.file = out && !entry.before          // identity-file.mjs write() takes every key of a persona but one from before, and one for one exchange
    entry.card = b64(await cardOf(send, entry, entry.name))
    await myKeys.put(entry)
    return entry
}
/** One key of a persona made whole: its key that signs, when it has none, and its card, with the name of the persona. What is there already stays. Read again just before it is written, so that two tabs do not make two. */
export async function makeWhole(send, fingerprint) {
    const make = async () => {
        const k = await myKeys.get(fingerprint); if (!k || k.signingKey && k.card) return k
        const { filed: _, ...was } = k, entry = { ...was, name: fits(accountNow()?.name ?? '') || k.name || madeUpName() }
        if (!k.signingKey) { const s = await kc.makeSigningKey(); entry.signingKey = await crypto.subtle.importKey('pkcs8', await crypto.subtle.exportKey('pkcs8', s.privateKey), P256, leaves(), ['sign']); entry.signingPublic = s.publicKey; entry.signingBackup = false }
        entry.card = b64(await cardOf(send, entry, entry.name)); await myKeys.put(entry); return entry
    }
    return navigator.locks ? navigator.locks.request('send.sgit.ai.whole-key', make) : make()
}
const cardOf = async (send, entry, name) => kc.makeCard({ encryptKey: (await send.keys.readPublicKey(entry.publicText)).publicKey, signing: { publicKey: entry.signingPublic, privateKey: entry.signingKey }, name })

/** The same key with another name on its card. */
async function named(send, k, wanted) {
    if (new TextEncoder().encode(wanted.normalize('NFC')).length > 64) throw new Error('This name is too long for the card. Take a shorter one.')
    const now = { ...k, name: wanted, card: b64(await cardOf(send, k, wanted)) }; await myKeys.put(now); return now
}
/** In an identity: the name on the card is the identity's, said, not asked. */
const idLine = () => h('div', { class: 'swap-name', id: 'swap-id-name' }, h('p', {}, 'Your key has the name of this persona. If you change that name, new pictures of it say the new one; contacts keep the name that they gave you.'))
/** A name that is offered is chosen whole at the first press or Tab, so that typing takes its place: three of three people became "Swift FinchNia" (#649). After that, a press puts the cursor. */
const nameField = (id, value) => { const f = h('input', { id, type: 'text', value, maxlength: '40', autocomplete: 'off', spellcheck: 'false' }), whole = () => { if (f.value === value) f.select() }; f.addEventListener('focus', whole, { once: true }); f.addEventListener('click', whole, { once: true }); return f }
/** Nobody's name is made up for them where a card goes to somebody they know: the field is empty until they write it, or press this (cl-1.send.design, #210). */
const madeUp = field => h('button', { type: 'button', class: 'quiet-line', id: `${field.id}-made-up`, onclick: () => { field.value = madeUpName(); field.removeAttribute('aria-invalid'); field.dispatchEvent(new Event('input')); field.focus(); field.select() } }, 'Use a made-up name'), NO_NAME = 'Write the name that they know you by.'
const nameBoxOf = (field, ...more) => h('div', { class: 'swap-name' }, h('label', { for: field.id }, 'Your name'), field, ...more, h('p', { class: 'muted' }, 'It is what you call yourself. They see it as that, until you compare.'))

/** Where one is, in one small line, and the title of the box. role: 'asker' (1 your key, 2 their answer, 3 write) or 'answerer'. */
const STEPS = { asker: ['Your key', 'Their key', 'Write to them'], answerer: ['Their key', 'Your key', 'Write to them'] }
function screen(place, { step, role, title, intro }, ...rest) {
    place.classList.add('swap-here'); const stage = document.querySelector('#stage-title'); if (stage) stage.textContent = 'Swap keys'
    document.dispatchEvent(new CustomEvent('send-stage', { detail: role === 'asker' ? 'swap' : 'swapAnswer' }))          // the title of the home page says it too (home.js)
    place.replaceChildren(h('ol', { class: 'swap-steps', 'aria-label': 'Where you are' }, ...STEPS[role].map((t, i) => h('li', i + 1 === step ? { class: 'now', 'aria-current': 'step' } : {}, `${i + 1} ${t}`))),
        h('h2', { tabindex: '-1', id: 'swap-title' }, title), intro ? h('p', { class: 'swap-intro' }, intro) : '', ...rest)
    const next = place.querySelector('.swap-steps li:last-child'), letter = () => place.querySelector('#swap-letter')          // step 3 can be pressed when there is somebody to write to: three of three people pressed it, and nothing happened (#649)
    if (step < 3 && letter()) next.replaceChildren(h('button', { type: 'button', id: 'swap-next', onclick: () => { const go = letter(); if (go && !go.disabled) go.click(); else document.querySelector('#letter-write')?.focus() } }, next.textContent))
    place.querySelector('#swap-title').focus()
}
/** The picture on the left, and on the right first its buttons (as on the page after a file), then the rest. */
const beside = (made, ids, says, ...side) => h('div', { class: 'two hand-out swap-two' }, h('div', { class: 'as-picture swap-picture', id: 'swap-picture' }, made.canvas), h('div', { class: 'swap-side' }, ...handOut(made, says, ids), says, ...side))
/** Nobody is compared at first, and four of four visitors worried when the page said so (#210). So the words "not compared yet" stand in a swap only beside a warning; else one quiet line says what to do for something important, and where both find the number (#1127).
 *  This one is for before they have my card. The number in Contacts is for both cards together, so there is none to find yet. */
const onlyTheirs = () => h('p', { class: 'muted', id: 'swap-normal' }, "For something important, compare first. Send your key too, and then you both find the same number in Contacts, under each other's name.")
/** What the two compare: one number for the two of them over the keys of both cards, once both are held (key-card.mjs pairCompare), with how,
 *  and one press when it is the same. It replaces the text of one card; before it, only that text, in the details. keep(): the contact, kept now if it is not yet.
 *  done(): the line that says who it is changes with it. both: they have my card too, or get it with what was just made. */
export async function compareBox({ read, me = null, keep, done = () => {}, label = 'It is the same', open = false, both = true }) {          // also under an opened letter (letter-read.js)
    const single = h('details', { class: 'swap-one-card' }, h('summary', {}, 'The text of their key alone'), h('p', { class: 'mono' }, read.compare))
    if (!me) return h('div', { class: 'swap-compare-box' }, single)
    const says = h('p', { class: 'progress', role: 'status' }), same = button(label, async () => {
        same.disabled = true
        try { const c = await keep(); await markCard(await contacts.get(c.fingerprint), read); done(); quiet.remove(); same.replaceWith(h('p', { id: 'swap-compared' }, h('strong', {}, `${read.name}, compared.`), ' So it says in your contacts now.')) } catch (e) { status(says, e.message, 'error'); same.disabled = false }
    }, 'secondary', { id: 'swap-same' })
    const groups = await kc.pairCompare(me, read)          // from the keys that this page imported itself
    /** Folded, as under a contact: comparing is there for who wants it, and never a step (Dinis, issue 649). One quiet line says when it matters, and opens it. open: at once, when another card has the same name. */
    const known = (await contacts.list().catch(() => [])).some(c => c.compared && c.comparedCard === hexOf(read.id))
    const number = h('details', { class: 'swap-number', id: 'swap-number', ...(open ? { open: '' } : {}) }, h('summary', {}, 'The number to compare'), h('p', { class: 'swap-compare' }, h('span', {}, 'To compare: '), h('strong', { class: 'swap-pair', id: 'swap-pair' }, ...groups.flatMap((g, i) => i ? [' ', h('span', {}, g)] : [h('span', {}, g)]))),
        h('p', {}, 'Read it to each other on a call. You both see the same number. If not, do not send. Somebody may be in between, or one of you has made a new key: swap again.'), row(same), says,
        h('details', {}, h('summary', {}, 'What this means'), h('p', {}, 'When it is the same, these two cards are each other\'s, with nobody in between. Somebody in the middle of your chats would give each of you another number.')))
    const quiet = known || open ? h('span') : both ? h('button', { type: 'button', class: 'quiet-line', id: 'swap-normal', onclick: () => { number.open = true; number.querySelector('summary').focus() } }, `For something important, call ${read.name}: you both find the same number in Contacts, under each other's name.`) : onlyTheirs()
    return h('div', { class: 'swap-compare-box' }, quiet, number)
}

/** Inside another app (issue 430) the key is in that app only, and the answer has to come back there. */
const stays = () => document.documentElement.dataset.inside ? h('p', { class: 'sg-warn', id: 'swap-inside' }, h('strong', {}, 'This key stays inside this app.'), ' Your own browser does not have it, and the answer opens only here. Better: open this page in your browser, and swap there.') : ''

/** Before a first key: what people should call you, in an empty field, with a made-up name at a press (#574 A1, #210). Gives the name, after one press. An e-mail address is
 *  said plainly to stand on every picture of the key. */
const MAIL_NOTE = 'An e-mail address stands on every picture of your key, for everybody who sees it.'
/** The name and how long the key is kept, asked before a first key is made: by Swap keys, and by a first letter (#574). value: the name to start with; id: the prefix of the ids.
 *  read() gives { name, once }, or says in says what is wrong and gives null. */
export function firstKey(says, value = '', id = 'swap') {
    const field = nameField(`${id}-first-name`, value), note = h('p', { class: 'muted', id: `${id}-mail-note` }); note.hidden = true
    field.addEventListener('input', () => { note.textContent = field.value.includes('@') ? MAIL_NOTE : ''; note.hidden = !field.value.includes('@') })
    const keep = h('input', { type: 'radio', name: `${id}-life`, id: `${id}-keep-key`, checked: '' }), once = h('input', { type: 'radio', name: `${id}-life`, id: `${id}-once` })
    const loses = h('p', { class: 'muted', id: `${id}-once-note` }, 'A key for one exchange has no backup. It can no longer be used after a day, and is deleted the next time you open this site, or when you delete it after reading their letter. A private window that is closed, a browser that is cleared, or Safari after 7 days without a visit lose it sooner, with every letter written for it.'); loses.hidden = true
    for (const r of [keep, once]) r.addEventListener('change', () => { loses.hidden = !once.checked })
    const life = h('fieldset', { class: 'swap-life' }, h('legend', {}, 'How long do you want this key?'), h('p', { class: 'check' }, keep, h('label', { for: keep.id }, ' To keep, in this browser')), h('p', { class: 'check' }, once, h('label', { for: once.id }, ' For one exchange: it can no longer be used after a day')), loses)
    const read = () => {
        const wanted = field.value.trim(), wrong = !wanted ? NO_NAME : new TextEncoder().encode(wanted.normalize('NFC')).length > 64 ? 'This name is too long for the card. Take a shorter one.' : ''
        if (wrong) { status(says, wrong, 'error'); field.setAttribute('aria-invalid', 'true'); field.focus(); return null }
        field.removeAttribute('aria-invalid'); return { name: wanted, once: once.checked }
    }
    return { nodes: [h('div', { class: 'swap-name' }, h('label', { for: field.id }, 'Your name'), field, value ? '' : madeUp(field), note), life], read }
}
function askName(box) {
    return new Promise(done => {
        const says = h('p', { class: 'progress', role: 'status', id: 'swap-name-says' }), ask = firstKey(says)
        const go = button('Make my key', () => { const r = ask.read(); if (r) { go.disabled = true; done(r) } }, '', { id: 'swap-make' })
        screen(box, { step: 1, role: 'asker', title: 'What should people call you?', intro: 'It stands on the picture of your key. A made-up name is fine.' }, ...ask.nodes, row(go), says)
    })
}

/** 1. Your key as a picture. box: where it goes. The first time, the name comes first. */
export async function showCard({ send, box, given = null }) {          // given(file): the page reads their answer, as the box that sends does, and gives true when it was a card or an answer, and { letter } for a letter
    await styled()          // the look of the box after a file, ../send-file.css
    if (globalThis.sendFirst?.pending) await globalThis.sendFirst.keep().catch(() => null)          // a swap is a first act: the persona in memory is kept, and its key is the one swapped (#843)
    const had = chosen(await myKeys.list().catch(() => []))
    const who = fits(accountNow()?.name ?? '') || null
    if (!had?.card) { const { name, once } = who ? { name: who, once: false } : await askName(box); await mine(send, name, once) }
    const says = h('p', { class: 'progress', role: 'status', id: 'swap-says' })
    screen(box, { step: 1, role: 'asker', title: 'Your key, as a picture' }, says); status(says, 'Making your key, in this browser…')
    let k = await mine(send), read = await kc.readCard(fromB64(k.card)), round = 0
    const backup = backupLine(send)          // here too: their answer comes hours later, and then this tab is closed and the key can be saved no more
    const name = nameField('swap-name', k.name), side = h('div', { class: 'swap-place' })
    async function draw() {
        const mineNow = ++round, made = await makePicture({ which: 'drawKeyCard', bytes: kc.toStrip(kc.CARD, fromB64(k.card)), name: k.name, compare: read.compare, filename: 'my-key-card.png', image: true })
        if (mineNow === round) side.replaceChildren(beside(made, { share: 'share-card', copy: 'copy-card', save: 'save-card' }, says, answerBox, nameBox, messageBox, stays(), k.until ? h('p', { class: 'sg-note', id: 'swap-once-until' }, `This key is for one exchange. It can no longer be used after ${new Date(k.until).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}.`) : '', backup))
    }
    let soon = 0
    name.addEventListener('input', () => { clearTimeout(soon); soon = setTimeout(async () => {
        const wanted = name.value.trim(); if (!wanted || wanted === k.name) return
        try { k = await named(send, k, wanted); const a = accountNow(); if (a && !who) { (await import('./accounts.mjs')).rename(a.id, wanted); globalThis.sendBar?.(wanted) } status(says, '');          // a first card started the persona here (#843 c): the name typed is the persona's
        name.removeAttribute('aria-invalid'); await draw(); name.focus() } catch (e) { status(says, e.message, 'error'); name.setAttribute('aria-invalid', 'true') }
    }, 400) })
    const google = document.querySelector('#google-name')?.textContent?.trim(), offer = google && google !== k.name && button(`Use ${google}`, () => { name.value = google; name.dispatchEvent(new Event('input')) }, 'secondary', { id: 'swap-google-name' })
    const message = 'Here is my key. Open the picture at send.sgit.ai, and send me yours.'
    const nameBox = who ? idLine() : nameBoxOf(name, offer ? row(offer) : ''), answerBox = given ? theirAnswer(send, box, given) : ''
    const messageBox = h('div', { class: 'swap-message' }, h('p', {}, forFriend(message)), row(copyButton(forFriend(message), 'Copy the message', 'secondary', { id: 'copy-swap-message' })))
    status(says, '')
    screen(box, { step: 1, role: 'asker', title: 'Your key, as a picture', intro: 'Send it to them. When they send something back, choose it here.' }, side)
    await draw()
    const two = box.querySelector('.swap-steps li:nth-child(2)')          // step 2 can be pressed too: it chooses their answer
    if (two && given) two.replaceChildren(h('button', { type: 'button', id: 'swap-step-answer', onclick: () => box.querySelector('#swap-answer-file')?.click() }, two.textContent))
}
/** Step 2 where step 1 says "drop it here": their answer, dropped on this panel or chosen with its button. A visitor dropped it here, and nothing happened.
 *  The drop is taken here, before the page's own handlers, only while this panel asks for the answer. */
const takers = new WeakMap()
function theirAnswer(send, box, given) {
    const says = h('p', { class: 'progress', role: 'status', id: 'swap-answer-says' }), under = h('div')
    const take = async files => {
        if (files.length !== 1) return status(says, 'That was more than one file. Choose the one picture that they sent back.', 'error')
        status(says, 'Reading the picture, in this browser…')
        under.replaceChildren(); const got = await given(files[0]).catch(() => false)
        if (!got) return status(says, 'There is no key and no letter in this picture. Choose the picture that they sent you.', 'error')
        if (!got.letter) return
        /** Who gets a key is offered first to write a letter, and their key is in it: so a letter is an answer too. One that does not open is said under the button, and my key stays on the page. */
        const place = h('div', { class: 'swap-letter-place' }); under.replaceChildren(place); status(says, '')
        try { await (await import('./letter-read.js')).letterGiven({ send, bytes: got.letter, place }) } catch (e) { under.replaceChildren(); return status(says, e.message, 'error') }
        if (place.querySelector('#letter-title')) { box.replaceChildren(place); place.querySelector('#letter-title').focus() }
    }
    const input = h('input', { type: 'file', id: 'swap-answer-file', accept: 'image/png,image/jpeg,image/webp,image/gif', 'aria-label': 'Choose what they sent you', tabindex: '-1', hidden: '', onchange: () => { const files = [...input.files]; input.value = ''; if (files.length) take(files) } })
    if (!takers.has(box)) {
        const asks = () => !!box.querySelector('#swap-answer-file'), withFiles = e => [...e.dataTransfer?.types ?? []].includes('Files')
        for (const ev of ['dragenter', 'dragover']) box.addEventListener(ev, e => { if (asks() && withFiles(e)) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy' } })
        box.addEventListener('drop', e => { if (!asks() || !withFiles(e)) return; e.preventDefault(); e.stopPropagation(); const files = [...e.dataTransfer.files]; if (files.length) takers.get(box)(files) })
    }
    takers.set(box, take)
    return h('div', { class: 'swap-answer', id: 'swap-answer-box' }, row(button('Choose what they sent you', () => input.click(), 'secondary', { id: 'swap-choose-answer' })), input, says, under)
}

const hexOf = id => [...id].map(x => x.toString(16).padStart(2, '0')).join('')
const idOf = async cardB64 => { try { return hexOf((await kc.readCard(fromB64(cardB64))).id) } catch { return null } }
/** Keeps them as a contact: their key that encrypts as today, their card beside it, and the number of the round trip. Gives { contact } or,
 *  when a contact with this key that encrypts has no card or another one, { conflict: that contact }, and writes nothing: "compared" and the
 *  numbers belong to a card, and another card takes the place of the old one only by a press of its own (replaceCard). both: the person saw
 *  the warning about another contact with this name. */
async function keepAs(send, read, cardBytes, extra, both) {
    const r = await recipientFrom(send, await send.keys.publicKeyText(read.encryptKey)), here = await contacts.get(r.fingerprint)
    if (here) {
        if (!here.card || await idOf(here.card) !== hexOf(read.id)) return { conflict: here }
        return { contact: await contacts.update(r.fingerprint, now => now.card === here.card ? { ...extra } : null) }
    }
    await keepContact(send, r, { name: read.name, from: 'a key card', both })
    return { contact: await contacts.update(r.fingerprint, () => ({ card: b64(cardBytes), ...extra })) }
}
/** The press after the large warning: the new card takes the place of the old one, and nothing of before goes with it (compared, the numbers, what was seen). */
async function replaceCard(old, cardBytes, extra) {
    await contacts.put({ fingerprint: old.fingerprint, publicText: old.publicText, name: old.name, from: 'a key card', created: new Date().toISOString(), compared: null, card: b64(cardBytes), ...extra })
    return contacts.get(old.fingerprint)
}
/** The warning and the one press that lets a card take the place of the one that a contact has. done(contact) after it. */
function replaceBox(conflict, cardBytes, extra, done) {
    const go = button(`Use this card for ${conflict.name}`, async () => { go.disabled = true; done(await replaceCard(conflict, cardBytes, extra)); go.replaceWith(h('p', { id: 'swap-replaced' }, `Kept as ${conflict.name}, not compared yet.`)) }, 'secondary', { id: 'swap-replace' })
    return h('div', { class: 'swap-replace' }, row(go))
}
const markCard = async (c, read) => contacts.update(c.fingerprint, now => now.card === c.card ? { compared: new Date().toISOString(), comparedCard: hexOf(read.id) } : null)          // only the card that was read, with what another tab kept meanwhile
/** What a card that was not compared says: "calls themselves", and "compared" only when this very card was compared. The large warnings: another
 *  contact with this name, or a contact with this key that encrypts and another key that signs, or none. */
async function about(read) {
    const all = await contacts.list().catch(() => []), known = all.find(c => c.fingerprint === read.fingerprint), other = all.find(c => c.name === read.name && c.fingerprint !== read.fingerprint)
    const knownId = known?.card ? await idOf(known.card) : null, sameCard = !!known && knownId === hexOf(read.id), compared = sameCard && known.compared && known.comparedCard === hexOf(read.id)
        const namesakes = all.filter(c => c.name === read.name && c.fingerprint !== read.fingerprint), comparedOne = (await Promise.all(namesakes.map(async c => !!c.compared && !!c.card && c.comparedCard === await idOf(c.card)))).some(Boolean)          // any of them compared, for its card as it is now (security round 185)
    const sameName = other && (comparedOne ? h('p', {}, h('strong', {}, `You have a contact called ${other.name} with another key.`), ' This card may not be from the same person. Compare the number with them before you trust it.')
        : h('p', {}, h('strong', {}, `Two cards call themselves ${other.name}, with different keys.`), ` At most one is ${other.name}: compare the number with them before you trust either.`))          // neither compared: the first card kept is no more Ana than this one (security round 183)
    const warns = [other && h('div', { class: 'sg-danger', id: 'swap-same-name' }, sameName),
        known && !sameCard && h('div', { class: 'sg-danger', id: 'swap-other-card' }, h('p', {}, h('strong', {}, known.card ? `This card has another signing key than the one that you have for ${known.name}.` : `You have ${known.name} from before, with no key that signs. This card brings one.`), ' Compare the number with them before you use it.'))].filter(Boolean)
    const title = compared ? `${known.name}, compared` : warns.length ? `Calls themselves ${read.name}, not compared yet` : `Somebody who calls themselves ${read.name}`
    return { title, other, warn: warns.length ? h('div', {}, ...warns) : null, have: sameCard && known }
}
/** The field for their public key in who.js (#831), given a key card or an answer: { r, warn } for a card, checked as cardGiven checks it, with the name and the
 *  number of the swap as an offer (#649), or { says } when it is no key to send with. A card that does not hold throws its reason. answers: an answer goes on to the home page with a press; without it (/keys/access-card/, where an access key is typed) the words say where to take it. */
export async function inField(send, found, answers) {
    if (found.kind === 'answer') {
        const TAKE = 'This is a key card, or the answer to one. Drop it in the box at the top of the home page.', note = h('p', {}), open = answers && button('Open the answer', () => { if (leaveNote(btoa(String.fromCharCode(...found.card)), 'answer')) location.href = ourPage('/'); else note.textContent = TAKE }, 'secondary', { id: 'their-answer-open' })
        if (!answers) return { says: [TAKE] }
        return { says: ['This is the answer to a key card that you sent, and not a key to send with. Open it: it keeps the person in your contacts, and then you can choose them here.', h('p', { class: 'row-actions' }, open), note] }
    }
    const read = await kc.readCard(found.card)
    for (const k of await myKeys.list().catch(() => [])) if (k.card && await idOf(k.card) === hexOf(read.id)) return { says: ['This is your own key. Send this picture to the other person, and drop theirs here.'] }
    await styled()
    const r = await recipientFrom(send, await send.keys.publicKeyText(read.encryptKey)), card = b64(found.card), { compare } = { compare: r.compare, ...await (await import('./signed.js')).comparing(r, { card }).catch(() => ({})) }
    const offer = h('details', { id: 'their-compare' }, h('summary', {}, "Sending something important? Check on a call that it's really their key."), h('p', {}, 'Compare this: ', h('strong', { class: 'mono compare' }, compare)))
    return { r: { ...r, compare, label: read.name, card, named: h('span', {}, h('strong', { id: 'their-card-name' }, `Calls themselves ${read.name}, not compared yet`), '. '), offer }, warn: (await about(read)).warn }
}
/** "Kept in your contacts", with "not compared yet" when there is a warning (then normal is empty), and a button to change what I call them. What they call themselves stays on the card and in the title. */
function keptBox(c, read, normal = '') {
    const keptAs = name => normal ? `Kept in your contacts as ${name}.` : `Kept in your contacts as ${name}, not compared yet.`, line = h('p', { id: 'swap-kept-now' }, h('strong', {}, keptAs(c.name))), says = h('p', { class: 'progress', role: 'status' })
    const field = h('input', { id: 'swap-call-them', type: 'text', value: c.name, maxlength: '40', autocomplete: 'off', spellcheck: 'false' })
    const save = button('Save', async () => {
        const wanted = field.value.trim(); if (!wanted) return status(says, 'Type a name for them.', 'error')
        try { c = await contacts.update(c.fingerprint, () => ({ name: wanted })) ?? { ...c, name: wanted }; line.firstChild.textContent = keptAs(wanted); status(says, `They call themselves ${read.name}. You call them ${wanted}.`); edit.open = false } catch (e) { status(says, e.message, 'error') }
    }, 'secondary', { id: 'swap-call-save' })
    const edit = h('details', { id: 'swap-call' }, h('summary', {}, 'Change what I call them'), h('label', { for: field.id }, 'I call them'), field, row(save))
    return h('div', { class: 'swap-kept-box' }, line, normal, edit, says)
}
/** The line about the backup, after the first swap: one sentence and the button. */
function backupLine(send) {
    const place = h('div', { id: 'swap-backup' }), says = h('p', { class: 'progress', role: 'status' })
    if (!fresh?.sign) return place
    const go = button('Save a backup', async () => {
        go.disabled = true
        try {
            const words = send.friendly.randomWords(8).join(' '), blocks = [fresh.enc && await send.keys.backupKey({ privateKey: fresh.enc, passphrase: words }), await kc.backupSigningKey({ send, privateKey: fresh.sign, passphrase: words })].filter(Boolean)
            const text = ['A backup of a key for send.sgit.ai. It is encrypted with words that are not in this file.', '', `Key: ${fresh.fingerprint}`, `Made: ${new Date().toISOString().slice(0, 10)}`, '',
                'To bring the key back: open https://send.sgit.ai/keys/ and choose "I have a backup of my key".', 'Then give it this file, and type the words.', '', ...blocks, ''].join('\n')
            saveAs(new TextEncoder().encode(text), `send-key-backup-${fresh.fingerprint.slice(7)}.txt`, 'text/plain')
            const k = await myKeys.get(fresh.fingerprint); if (k) await myKeys.put({ ...k, backup: k.backup || !!fresh.enc, signingBackup: true }); fresh = null
            place.replaceChildren(h('div', { class: 'sg-warn' }, h('p', {}, h('strong', {}, 'Write these words down, and keep them apart from the file:')), h('p', { class: 'words', translate: 'no' }, words),
                h('p', {}, 'Whoever has the file and the words can open what is sent to you, and sign in your name.')))
        } catch (e) { status(says, e.message, 'error'); go.disabled = false }
    }, 'secondary', { id: 'swap-save-backup' })
    place.append(h('p', {}, fresh.file ? (fresh.enc ? 'Save a backup of this key here, or save your whole persona as a file later, with "Take it with you" in the User area. Without one of them, clearing this browser loses everything encrypted for it, and your signature with it.' : 'Your key signs now too. An older backup does not hold that part. Save it here, or save your whole persona as a file later, with "Take it with you" in the User area.') + ' ' : fresh.enc ? 'Now is the only moment to save a backup: once this tab closes, this key can never be saved again. Without one, clearing this browser loses everything encrypted for it, and your signature with it. ' : 'Your key signs now too. Your old backup does not hold that part, and now is the only moment to save it. ', go), h('p', { class: 'muted', id: 'swap-backup-card' }, fresh.enc ? 'This backup brings back your key, so letters written for it open again after a restore.' : 'This file holds only the part that signs. Keep your older backup and its words too: that one brings your key back.'), says)
    return place
}

/** 2. Their card, given to the box. place: where the page shows it. */
export async function cardGiven({ send, bytes, place, sendTo }) {
    await styled()
    let read; try { read = await kc.readCard(bytes) } catch (e) { place.replaceChildren(h('p', { class: 'sg-warn', id: 'swap-wrong' }, e.message)); return }
    for (const k of await myKeys.list().catch(() => [])) if (k.card && await idOf(k.card) === hexOf(read.id)) return place.replaceChildren(h('p', { class: 'sg-note', id: 'swap-own' }, h('strong', {}, 'This is your own key.'), ' Send this picture to the other person. When they send you theirs, give it to this page.'))
    const says = h('p', { class: 'progress', role: 'status', id: 'swap-says' }), { title, other, warn, have } = await about(read)
    let kept = null, expect = {}
    const keep = async () => { if (kept) return kept; const r = await keepAs(send, read, bytes, expect, !!other); if (r.conflict) throw new Error('First choose above whether this card takes the place of the one that you have.'); return kept = r.contact }
    const first = have ? null : await keepAs(send, read, bytes, {}, !!other).catch(() => null); if (first?.contact) kept = first.contact          // a contact at once, not compared yet (#574 A1). A card under a known name with another key never takes the place of one
    const keptLine = kept ? keptBox(kept, read, warn ? '' : onlyTheirs()) : first?.conflict ? replaceBox(first.conflict, bytes, {}, c => { kept = c }) : ''
    const mineNow = (await myKeys.list().catch(() => []))[0]?.name, who = fits(accountNow()?.name ?? '') || null, myName = who ? null : nameField('swap-my-name', mineNow || '')          // before the picture is made: else it carries a name that nobody chose (#542)
    const from = () => who || myName.value.trim(), writes = { main: true, opened: () => { const only = place.querySelector('#swap-only-key'); if (only) only.hidden = true }, made: async me => { const now = place.querySelector('.swap-compare-box'); if (now && !now.querySelector('#swap-number')) place.querySelector('p#swap-normal')?.remove(), now.replaceWith(await compareBox({ read, me, keep, open: !!warn })) } }          // the letter first: it carries the key too, and three of three visitors saw two answers that compete (#578). Once it is open, the other way is gone
    const offer = kept ? letterOffer(send, kept.name, keep, from, writes) : have ? letterOffer(send, have.name, async () => have, from, writes) : ''
    const answer = button('Send my key back', async () => {
        const wanted = myName ? myName.value.trim() : ''; if (myName && !wanted) { status(says, NO_NAME, 'error'); myName.setAttribute('aria-invalid', 'true'); myName.focus(); return }          // nothing is made without one
        answer.disabled = true; myName?.removeAttribute('aria-invalid'); status(says, 'Making the picture of your key, in this browser…')
        try {
            let k = await mine(send, wanted || undefined); if (wanted && wanted !== k.name) try { k = await named(send, k, wanted) } catch (e) { myName.setAttribute('aria-invalid', 'true'); myName.focus(); throw e }
            const me = await kc.readCard(fromB64(k.card)), { bytes: ans, ask } = await kc.makeAnswer({ send, mine: fromB64(k.card), to: read })
            expect = { expect: b64(ask), mineCard: hexOf(me.id), gave: hexOf(me.id) }; const res = await keepAs(send, read, bytes, expect, !!other); kept = res.contact ?? null          // one press answers and keeps them, unless the warning above asks first
            const made = await makePicture({ which: 'drawAnswer', bytes: kc.toStrip(kc.ANSWER, ans), answer: true, filename: 'my-answer.png', image: true }), line = h('strong', { id: 'swap-who' }, title); status(says, '')
            screen(place, { step: 2, role: 'answerer', title: 'Your key, to send back', intro: 'Send this picture back to them. It is encrypted for their key, and it carries yours.' },
                beside(made, { share: 'share-answer', copy: 'copy-answer', save: 'save-answer' }, says, h('p', {}, line), warn || '', res.conflict ? replaceBox(res.conflict, bytes, expect, c => { kept = c }) : h('p', { id: 'swap-kept' }, 'Kept in your contacts.'), kept ? letterOffer(send, kept.name, keep) : '', await compareBox({ read, me, keep, open: !!warn, done: () => { line.textContent = `${read.name}, compared` } }), stays(), backupLine(send)))
        } catch (e) { status(says, e.message, 'error'); answer.disabled = false }
    }, offer ? 'secondary' : '', { id: 'swap-answer' })
    const again = have && [h('p', { class: 'sg-note', id: 'swap-have' }, h('strong', {}, 'You have them already.'), ` ${have.name} is in your contacts with this key. Send yours once more only if they did not get it.`), button('Send them a file or a secret', () => writeTo(sendTo, have), 'secondary', { id: 'swap-write' })]          // the same card a second time (account B)
    const own = have && (await myKeys.list().catch(() => [])).find(k => k.card), me = own ? await kc.readCard(fromB64(own.card)).catch(() => null) : null          // they are in the contacts: the number to compare, at once
    screen(place, { step: 1, role: 'answerer', title, intro: have ? '' : offer ? 'They sent you their key. What you write now, only they can open.' : 'They sent you their key. Send yours back, and you can send each other anything, encrypted.' }, warn || '', again?.[0] || '', keptLine, offer, again ? row(again[1]) : '', h('div', { id: 'swap-only-key' }, offer ? h('h3', {}, 'Or send back only your key') : '', who ? idLine() : nameBoxOf(myName, mineNow ? '' : madeUp(myName)), row(answer)), says, await compareBox({ read, me, keep, open: !!warn, both: !!have?.mineCard }))
}

/** Nobody typed a name yet, so the card says "You", and whoever gets it reads "Calls themselves You" and "Write a letter to You". The name is asked for here, before the picture goes out (#210). */
function nameFirst(again) {
    const field = h('input', { id: 'card-name', type: 'text', maxlength: '40', required: true, autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'card-name-why' }), wrong = h('p', { class: 'progress', role: 'status', id: 'card-name-says' })
    return h('form', { class: 'swap-name', id: 'card-name-form', onsubmit: async e => {
        e.preventDefault(); field.removeAttribute('aria-invalid')
        try { const name = (await import('./accounts.mjs')).rename(accountNow().id, field.value); await (await import('./api.js')).rebind(); globalThis.sendBar?.(name); await again() } catch (x) { status(wrong, x.message, 'error'); field.setAttribute('aria-invalid', 'true'); field.focus() }
    } }, h('label', { for: 'card-name' }, 'Your name'), field, h('p', { class: 'muted', id: 'card-name-why' }, 'The picture still says You. Put your name on it first, so that people know whose key it is.'), row(button('Put my name on it', null, 'secondary', { type: 'submit', id: 'card-name-go' })), wrong)
}

/** /keys/: the card of the swap, with the name and the key that signs (#574 A1). Made now if there is none, with the backup line as after a swap. */
export async function cardHere({ send, box, plain = false }) {          // plain: for the picture of /keys/ in an identity, and its ways out alone (issue 649): gives the name of its file
    await styled()
    const says = h('p', { class: 'progress', role: 'status', id: 'swap-says' }); box.replaceChildren(says); status(says, 'Making your card, in this browser…')
    try {
        const k = await mine(send), read = await kc.readCard(fromB64(k.card))
        const made = await makePicture({ which: 'drawKeyCard', bytes: kc.toStrip(kc.CARD, fromB64(k.card)), name: k.name, compare: read.compare, filename: plain ? plain(k) : 'my-key-card.png', image: true }); status(says, '')
        if (plain) return box.replaceChildren(accountNow() && k.name === 'You' ? nameFirst(() => cardHere({ send, box, plain })) : '', h('div', { class: 'as-picture', id: 'swap-picture' }, made.canvas), ...handOut(made, says, { share: 'share-card', copy: 'copy-card', save: 'save-card' }).filter(Boolean), says,
            h('p', { class: 'muted', id: 'swap-card-name' }, `It says ${k.name}. You can change your name in the `, h('a', { href: '/login/' }, 'User area'), '.'))
        box.replaceChildren(beside(made, { share: 'share-card', copy: 'copy-card', save: 'save-card' }, says, h('p', { id: 'swap-card-name' }, `It says ${k.name}. To change the name, or to swap keys, press Swap keys with somebody on `, h('a', { href: '/send/' }, 'the page that sends'), '.'), backupLine(send)))
        for (const [id, words] of [['share-card', 'Share the card'], ['copy-card', 'Copy the card'], ['save-card', 'Save the card']]) { const b = box.querySelector(`#${id}`); if (b) b.textContent = words }          // the picture of the public key stands on this page too, with the same three buttons (Issues__Send #776)
    } catch (e) { status(says, e.message, 'error') }
}

/** The same for a card of version 1, the picture of a public key that people sent before: it has no key that signs, so the answer carries no
 *  number to check, and the contact is kept as today. text: "to.…". */
export async function answerOld({ send, text, place }) {
    await styled()
    const says = h('p', { class: 'progress', role: 'status', id: 'swap-says' }); place.append(says); status(says, 'Making the picture of your key, in this browser…')
    try {
        const { publicKey } = await send.keys.readPublicKey(text), to = { encSpki: new Uint8Array(await crypto.subtle.exportKey('spki', publicKey)), encryptKey: publicKey }
        const k = await mine(send), { bytes: ans } = await kc.makeAnswer({ send, mine: fromB64(k.card), to }), made = await makePicture({ which: 'drawAnswer', bytes: kc.toStrip(kc.ANSWER, ans), answer: true, filename: 'my-answer.png', image: true })
        status(says, ''); screen(place, { step: 2, role: 'answerer', title: 'Your key, to send back', intro: 'Send this picture back to them. It is encrypted for their key, and it carries yours. Their picture is of an older kind, with no name: keep it on the page of your contacts.' },
            beside(made, { share: 'share-answer', copy: 'copy-answer', save: 'save-answer' }, says, backupLine(send)))
    } catch (e) { status(says, e.message, 'error') }
}

/** The box chooses them, and a line above it says for whom it is, until another person or another way is chosen. */
async function writeTo(sendTo, c) {
    await sendTo(c.publicText); const line = document.querySelector('#to-notice'), form = document.querySelector('#send-form'); if (!line || !form) return
    line.replaceChildren(h('strong', {}, c.compared ? `For ${c.name}.` : `For ${c.name} (not compared).`), ' Write a message or choose a file. Only they can open it.'); line.classList.remove('hidden')          // only if the key is theirs: the two words say so until they compared (security, #844, #867)
    const still = () => { if (form.querySelector('#contact').value === c.fingerprint && form.querySelector('input[name=who][value=person]').checked) return; line.classList.add('hidden'); form.removeEventListener('change', soon) }, soon = () => setTimeout(still, 50)
    form.addEventListener('change', soon)
}

/** 3. Their answer, given to the box where you asked. sendTo(publicText): the box chooses them, for the next message. */
export async function answerGiven({ send, bytes, place, sendTo }) {
    await styled()
    const says = h('p', { class: 'progress', role: 'status', id: 'swap-says' })
    let got = null, me = null, wrong = kc.SAY.forOther
    try {
        await mine(send)
        for (const k of (await myKeys.list()).filter(k => k.card)) {
            try { me = await kc.readCard(fromB64(k.card)); got = await kc.openAnswer({ send, bytes, me, privateKey: k.privateKey }); break } catch (e) { wrong = e.message; if (e.code !== 'forOther') break }
        }
    } catch (e) { wrong = e.message }
    if (!got) return place.replaceChildren(h('p', { class: 'sg-warn', id: 'swap-wrong' }, wrong))
    const { title, other, warn } = await about(got.card), name = got.card.name
    let kept = null; const extra = { echo: b64(got.ask), mineCard: hexOf(me.id) }
    const keep = async () => { if (kept) return kept; const r = await keepAs(send, got.card, got.bytes, extra, !!other); if (r.conflict) throw new Error('First choose above whether this card takes the place of the one that you have.'); return kept = r.contact }
    const go = button(`Keep ${name} and write to them`, async () => {
        go.disabled = true
        try { const r = kept ? { contact: kept } : await keepAs(send, got.card, got.bytes, extra, !!other); if (r.conflict) { go.replaceWith(replaceBox(r.conflict, got.bytes, extra, c => { kept = c; writeTo(sendTo, c) })); return } kept = r.contact; writeTo(sendTo, kept) } catch (e) { status(says, e.message, 'error'); go.disabled = false }
    }, '', { id: 'swap-keep' })
    screen(place, { step: 2, role: 'asker', title, intro: 'They sent you their key. What you send them now is encrypted for them. A secret is signed by you too.' }, warn || '', row(go), letterOffer(send, name, keep), says, await compareBox({ read: got.card, me, keep, open: !!warn, done: () => { place.querySelector('#swap-title').textContent = `${name}, compared` } }), backupLine(send))
}

/** Step 3 (the conductor, 27 Dec): right after a card is given or an answer is kept, "Write a letter to Ana", where one is. keep(): the contact, kept now if it is not yet. */
function letterOffer(send, name, keep, mineName = () => '', { main = false, opened = () => {}, made } = {}) {          // mineName: the name typed on that screen, for a first key. main: the first thing to do there. opened(): the box to write in is there
    const place = h('div', { class: 'letter-place' }), go = button(`Write a letter to ${name}`, async () => {
        go.disabled = true
        try { const contact = await keep(); await (await import('./letter-write.js')).writeBox({ send, place, contact, name: mineName(), made }); opened(); place.querySelector('#letter-write')?.scrollIntoView({ block: 'center' }) } catch (e) { go.disabled = false; place.replaceChildren(h('p', { class: 'sg-warn' }, e.message)) }
    }, main ? '' : 'secondary', { id: 'swap-letter' })
    return h('div', { class: 'swap-letter-box' }, row(go), main ? h('p', { class: 'muted', id: 'swap-letter-key' }, 'Your key goes with it, so they can write back.') : '', place)
}
/** For letters (#574, letter-read.js): the same rules for a contact as a card that is given. */
export { keepAs, about, replaceBox, hexOf, b64, fromB64 }
