/* signed.js: a secret for one person, signed by its sender (Issues__Send #410). The record of ../secret/key-card.mjs is signed first and then
 * encrypted together with the secret, in the text that seal() locks for the person, with the template "signed":
 *
 *   <the record, base64url>\n<the template of the secret inside>\n<the secret>
 *
 * The record signs the template and the secret. A name comes only from the contact, never from the card or the message, and the page says
 * which of the two states stands behind it: "compared" (the two people did it), or "calls themselves, not compared yet". That the number
 * came back ("the keys belong together") is said only in the details, and it never looks like a compare (security, round 50). */
import { contacts, myKeys } from './keystore.js'

export const TEMPLATE = 'signed'
/** With my own card after the record, so that they can answer: an agent of ours (#963), or a contact with a key card (#844). */
export const WITH_CARD = 'signed-card'
const enc = s => new TextEncoder().encode(s)
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
const card = () => import('../secret/key-card.mjs')
/** A name cut to at most `most` bytes of UTF-8, at a whole letter: what a record signs, and what is compared with it. */
export function cutName(name, most = 255) { let s = String(name ?? ''); while (enc(s).length > most) s = [...s].slice(0, -1).join(''); return s }
const mineWithCards = async () => (await myKeys.list()).filter(k => k.signingKey && k.card)

/** #966: the personas of this browser that stay, this one first, each with its keys that have a card. A tab persona has only its own tab, so it is not looked in. */
async function ownCards() {
    const [{ list }, { keysIn }, { accountNow }] = await Promise.all([import('./accounts.mjs'), import('./identity-store.mjs'), import('./api.js')]), now = accountNow()
    const all = [...now ? [{ id: now.id, name: now.name, here: true }] : [], ...list().filter(a => a.id !== now?.id)]
    return Promise.all(all.map(async a => [a, (await keysIn(`send.sgit.ai.keys.${a.id}`).catch(() => [])).filter(k => k.card)]))
}
/** The id of a card, as hex: what "compared" belongs to. cardB64: as it is kept with a contact. */
export const cardId = async cardB64 => [...(await (await card()).readCard(fromB64(cardB64))).id].map(x => x.toString(16).padStart(2, '0')).join('')
/** For people.js: what the two compare. It is one number for the two of them, the same as in "Swap keys" and on the other person's screen (pair: true).
 *  Without a card of mine it is the text of their card. r: the recipient that was read from the contact; its key that encrypts has to be the one of the card. */
/** Which of my keys goes with this contact: the one whose card was used at the swap (mineCard). None kept: the only key with a card, written
 *  down at its first use (write); with several, { several } and none is taken. mine is undefined when the key that was kept is gone. */
async function mineFor(c, write) {
    const all = await mineWithCards().catch(() => []), ids = await Promise.all(all.map(k => cardId(k.card).catch(() => null)))
    if (c.mineCard) return { mine: all[ids.indexOf(c.mineCard)] }
    if (all.length > 1) return { several: all }
    if (all[0] && write) { c.mineCard = ids[0]; await contacts.update(c.fingerprint, () => ({ mineCard: ids[0] })).catch(() => {}) }          // c too, for the caller
    return { mine: all[0] }
}
/** Whom a signature is for: the contact, or an agent of ours that is no contact, by the card in the list that comes with the page (Issues__Send #963). ours: this is the card of that list, and only then may a card of mine go along. */
async function partner(fingerprint) {
    const c = await contacts.get(fingerprint).catch(() => null), card = await import('./people-to-add.js').then(m => m.PEOPLE.find(p => p.team === 'Send' && p.fingerprint === fingerprint)?.card, () => null); if (!card || c?.card && await cardId(c.card).catch(() => '') !== await cardId(card)) return c
    return c?.card ? { ...c, ours: true } : { ...c, name: c?.name ?? '', fingerprint, card, ours: true, passing: true }
}
/** My key for them. For an agent that I never swapped keys with: the newest, as Keys shows it. press: the person has just sent something with the tick "Your key goes with it", so a key and its card are made now when there are none, as on Keys. Before that nothing is made. */
async function mineOf(c, send, press) {
    if (!c?.card) return {}
    if (!c.passing || c.mineCard) { const got = await mineFor(c, true); if (got.mine || got.several || c.mineCard || !press) return got; await (await import('./swap.js')).mine(send).catch(() => null); return mineFor(c, true) }          // a contact, and no key of mine yet: made at this press, as for an agent (#844)
    if (press) return { mine: await (await import('./swap.js')).mine(send).catch(() => null) }
    const all = await mineWithCards().catch(() => []); return { mine: all.find(k => !k.until) ?? all[0] }          // a key that stays, as Keys shows it now: an answer to a key for one exchange would come after that key is gone (cl-1.send.persona)
}
const KEYLESS = 'This browser could not make a key for you, so none went with it, and they cannot answer you here.'
/** For a person "Your key goes with it" starts off, because a persona is often kept apart on purpose (security, #844). Dinis decides; it is this one word. */
const PERSON_STARTS_ON = false
/** For the box "Your key goes with it": null when my card cannot go to this key, else { ours, on, known, key }. ours: an agent of ours, which promises how long it keeps it. on: how the tick starts.
 *  known: they have this card of mine already, because it went to them before, or because what they sent was made for it. key: is there a key of mine to go with it now? */
export async function answers(fingerprint) {
    const c = await partner(fingerprint); if (!c?.card) return null; if (c.ours) return { ours: true, on: true, known: false, key: true }
    const { mine, several } = await mineFor(c); if (several || c.mineCard && !mine) return null          // signerFor says why, and what to do
    const known = !!mine && (!!c.echo && !!c.mineCard || !!c.gave && c.gave === await cardId(mine.card).catch(() => null)); return { ours: false, on: known || PERSON_STARTS_ON, known, key: !!mine }
}
/** My card has left this page, to this contact: the next time the tick starts on. Only when it is out, never for a draft. */
const gave = async (fingerprint, cardB64) => { const id = await cardId(cardB64); await contacts.update(fingerprint, () => ({ gave: id })).catch(() => {}) }
export const LONGEST = 800          // bytes of a text with which my card still fits in a drawing, which holds 2,600
export async function comparing(r, contact) {
    const kc = await card(), theirs = await kc.readCard(fromB64(contact.card)), { mine, several } = await mineFor(contact), over = async k => (await kc.pairCompare(await kc.readCard(fromB64(k.card)), theirs)).join(' ')
    if (theirs.fingerprint !== r.fingerprint) return {}
    if (several) return { compare: (await Promise.all(several.map(async k => `with your key ${k.fingerprint}: ${await over(k)}`))).join('; '), pair: true }          // one number for each key of mine, and none is picked
    return mine ? { compare: await over(mine), pair: true } : { compare: theirs.compare }
}
const gone = name => `The key that you swapped with ${name} is not in this browser any more. So it goes out without your signature. Swap keys with them again to sign it.`
const unsure = (n, name) => `You have ${n} keys, and this browser does not know which one you swapped with ${name}. So it goes out without your signature. Swap keys with them again to sign it.`

/** For send.js, when one person is chosen: a signer when they are a contact with a card of version 2 and this browser has a key that signs,
 *  else null. wrap(text, template) gives what seal() locks: { text, template: 'signed' }. */
export async function signerFor(send, fingerprint, along = () => false, press = false) {          // along(): is my card to go with it?
    const c = await partner(fingerprint), { mine, several } = await mineOf(c, send, press && along())
    if (several) return { say: unsure(several.length, c.name) }
    if (c?.mineCard && !mine) return { say: gone(c.name) }          // the key of the swap was removed here: said, as for several          // send.js says it, and the secret goes unsigned: never a guess
    if (c?.card && !mine && press && along()) return { say: KEYLESS }
    if (!c?.card || !mine) return null
    const kc = await card(), to = await kc.readCard(fromB64(c.card)).catch(() => null), me = await kc.readCard(fromB64(mine.card)).catch(() => null)
    if (!to || !me) return null
    let went = false          // is my card in the picture that stands there now?
    return {
        /** The picture is out: copied, shared, saved or sent. */
        out: () => { if (went) gave(fingerprint, mine.card) },
        async wrap(text, template = '') {
            const now = await contacts.get(fingerprint), { bytes, ask } = await kc.signRecord({ send, signer: { privateKey: mine.signingKey }, from: me, to, content: enc(`${template}\n${text}`), purpose: 'secret', echo: now?.echo ? fromB64(now.echo) : null })
            if (now) contacts.update(fingerprint, () => ({ expect: b64(ask) })).catch(() => {})          // the number that their next message gives back
            went = along() && enc(text).length <= LONGEST
            return went ? { text: `${b64(bytes)}\n${mine.card}\n${template}\n${text}`, template: WITH_CARD } : { text: `${b64(bytes)}\n${template}\n${text}`, template: TEMPLATE }
        },
    }
}

/** For hand-over.js: the record of a file for this contact, base64url, or null when they have no card or this browser has no key that signs.
 *  stored: the encrypted file as it is kept (at Send or in Google Drive); the record signs its SHA-256, its name and its kind. */
export async function fileRecord(send, fingerprint, { stored, name, kind, along = null }) {          // along: a function that takes my card, and what to call once the picture is out
    const c = await partner(fingerprint), { mine, several } = await mineOf(c, send, !!along)
    if (several) throw Object.assign(new Error(unsure(several.length, c.name)), { code: 'EUNSIGNED' })
    if (c?.mineCard && !mine) throw Object.assign(new Error(gone(c.name)), { code: 'EUNSIGNED' })          // hand-over.js says that it goes without your signature
    if (c?.card && !mine && along) throw Object.assign(new Error(KEYLESS), { code: 'EUNSIGNED' })
    if (!c?.card || !mine) return null
    const kc = await card(), to = await kc.readCard(fromB64(c.card)), me = await kc.readCard(fromB64(mine.card))
    const { bytes, ask } = await kc.signRecord({ send, signer: { privateKey: mine.signingKey }, from: me, to, content: stored, purpose: 'file', name: cutName(name, 255), kind: cutName(kind, 100), echo: c.echo ? fromB64(c.echo) : null })
    along?.(mine.card, () => gave(fingerprint, mine.card))
    await contacts.update(fingerprint, () => ({ expect: b64(ask) })).catch(() => {})
    return b64(bytes)
}
/** For /open/: a file whose key came with a record. stored: what was downloaded, before it was opened; name: the name inside it, after.
 *  The same answer as unwrap(); 'bad' means that something was changed, and the page does not show the file. */
export async function checkFile(send, record, { stored, name, as = null, card: came = null }) {
    const kc = await card(); let bytes; try { bytes = fromB64(record) } catch { return { state: 'bad', problem: kc.SAY.record } }
    const s = await verify(send, bytes, stored, 'file', as, came)
    if (s.state !== 'bad' && s.state !== 'unknown' && s.got.name !== cutName(name, 255)) return { state: 'bad', problem: 'The name of this file is not the one that was signed.' }
    return s
}
/** as: the test agent whose key opened it, in a demo (as-agent.js). Then it is for the card of that agent and not for one of mine; with no card of it here, for whom it is cannot be said. */
/** The whole SHA-256 of a key, as tools/people.py writes it into the list. */
const wholeOf = async spki => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', spki))].map(b => b.toString(16).padStart(2, '0')).join('')}`
/** The agent of ours whose card this is: only from the list that comes with the page, never from a card that arrived in a message (security, #963). */
async function ourAgent(send, signer) {
    const kc = await card(); for (const p of await import('./people-to-add.js').then(m => m.PEOPLE, () => [])) if (p.team === 'Send' && p.card) {
        const read = await kc.readCard(fromB64(p.card)).catch(() => null); if (!read || read.fingerprint !== p.fingerprint || !same(read.id, signer)) continue
        const listed = await send.keys.readPublicKey(p.key).then(k => crypto.subtle.exportKey('spki', k.publicKey)).then(b => new Uint8Array(b)).catch(() => null)
        if (listed && same(listed, read.encSpki) && p.signing && p.signing === await wholeOf(read.signSpki)) return { name: p.name, from: read }          // both keys of the card are the ones the list publishes: one byte for byte, the other by its whole SHA-256 (security)
    }
    return null
}
/** came: the key card that came inside the seal, base64url. It is a claim of whoever signed: it counts only when it is a whole card and the record is signed by that same card, and what it says of itself is never more than "calls themselves" (#844, security). A contact, a persona of this browser and an agent of ours come first. */
async function verify(send, bytes, content, purpose, as = null, came = null) {
    const kc = await card(); if (bytes.length < 22) return { state: 'bad', problem: kc.SAY.record }
    const own = as ? [await contacts.get(as).catch(() => null)].filter(c => c?.card) : await mineWithCards().catch(() => [])
    const signer = bytes.subarray(6, 22); let from = null, contact = null
    for (const c of await contacts.list().catch(() => [])) if (c.card) { const read = await kc.readCard(fromB64(c.card)).catch(() => null); if (read && same(read.id, signer)) { from = read; contact = c; break } }
    if (as && !own.length) from = null
    let self = null          // #966: a key of another persona of this browser, or of this one, is no stranger: it is checked with its own card, and said by the name of that persona
    if (!from && !as) for (const [who, keys] of await ownCards()) { for (const k of keys) { const read = await kc.readCard(fromB64(k.card)).catch(() => null); if (read && same(read.id, signer)) { from = read; break } } if (from) { self = who; break } }
    const agent = as || self ? null : await ourAgent(send, signer); if (!from && agent) from = agent.from          // one of our agents, by the list that comes with the page
    let brought = null; if (came && !as && !contact && !agent && !self?.here) { const read = await Promise.resolve(came).then(t => kc.readCard(fromB64(t))).catch(() => null); if (read && same(read.id, signer)) { brought = { card: read, bytes: fromB64(came) }; from ??= read } }
    if (!from) {          // a key that is not in the contacts: its signature cannot be checked here, but what it says is for whom and of what is, and a record for another card, or of other content, is refused (security, #882: the same key sealed again to a third person)
        const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), mine = await Promise.all(own.map(k => cardId(k.card).catch(() => null)))
        if (bytes.length < 70 || !(as && !own.length) && !mine.includes(hex(bytes.subarray(22, 38)))) return { state: 'bad', problem: kc.SAY.notForMe }
        if (hex(bytes.subarray(38, 70)) !== hex(new Uint8Array(await crypto.subtle.digest('SHA-256', content)))) return { state: 'bad', problem: kc.SAY.content }
    }
    if (!from) return { state: 'unknown', short: [...signer.subarray(0, 4)].map(x => x.toString(16).padStart(2, '0')).join('').replace(/^(.{4})/, '$1 ') }          // the start of the card's id, to say which key (security, #882)
    let got = null, problem = kc.SAY.record, to = null
    for (const k of own) { try { got = await kc.readRecord({ bytes, from, me: await kc.readCard(fromB64(k.card)), content, purpose }); to = k.card; break } catch (e) { problem = e.message } }
    if (!got) return { state: 'bad', problem }
    if (brought) brought.extra = { echo: b64(got.ask), mineCard: await cardId(to), seen: [got.hash], last: got.time }          // for when they become a contact: as after a letter
    if (self) return { state: 'own', brought, name: self.name || '', here: self.here, odd: got.time > Date.now() + 2 * 86400e3, got }          // nothing is written to a contact: there is none, so no repeat or last either; the time ahead is still said (security)
    if (agent && !contact) return { state: 'ours', name: agent.name, odd: got.time > Date.now() + 2 * 86400e3, got }          // no contact, so no list of what was opened before
    if (brought) return { state: 'brought', name: brought.card.name, brought, odd: got.time > Date.now() + 2 * 86400e3, got }
    const repeat = (contact.seen ?? []).includes(got.hash), odd = got.time > Date.now() + 2 * 86400e3 || got.time < (contact.last ?? 0)
    const together = !!contact.together || !!(got.echo && contact.expect && b64(got.echo) === contact.expect)
    if (!as) await contacts.update(contact.fingerprint, now => ({ echo: b64(got.ask), seen: [...(now.seen ?? []), got.hash], last: Math.max(now.last ?? 0, got.time), together: together || !!now.together })).catch(() => {})          // with what another tab kept meanwhile
    const compared = !!contact.compared && contact.comparedCard === [...from.id].map(x => x.toString(16).padStart(2, '0')).join('')          // "compared" belongs to a card: only the card that was compared
    return { state: compared ? 'compared' : agent ? 'ours' : 'named', name: agent && !compared ? agent.name : contact.name, contact, together, repeat, odd, got }
}

/** For /open/: what a signed secret says, and who signed it. Gives { text, template, state, name, together, repeat, odd, problem }:
 *  state is 'compared', 'named' (calls themselves, not compared yet), 'own' (a key of a persona of this browser, #966), 'ours' (an agent of ours, by the list that comes with the page, #963), 'brought' (a stranger whose key card came with it: calls themselves, #844), 'unknown' (a key that is not in the contacts) or 'bad'. */
export async function unwrap(send, sealedText, as = null, outer = TEMPLATE) {          // outer: the template of what was sealed, "signed" or "signed-card"
    const lines = sealedText.split('\n'), came = outer === WITH_CARD ? lines.splice(1, 1)[0] : null, [record, template = '', ...rest] = lines, text = rest.join('\n'), kc = await card()
    let bytes; try { bytes = fromB64(record) } catch { return { text, template, state: 'bad', problem: kc.SAY.record } }
    return { text, template, ...await verify(send, bytes, enc(`${template}\n${text}`), 'secret', as, came) }
}

/** Under what was opened: a way to answer. To a contact at once; to somebody whose key card came with it, once they are kept (brought.js). */
export const under = async (h, send, s) => s.brought ? (await import('./brought.js')).box(send, s.brought) : writeBack(h, send, s)
/** Under an opened secret from somebody in the contacts: "Write back to Ana", as under a letter (letter-read.js). Two of two who got a message had to look for a way to answer (#844). */
export function writeBack(h, send, { state, contact }) {
    if (state !== 'named' && state !== 'compared') return ''
    const place = h('div', { class: 'letter-place' }), go = h('button', { type: 'button', class: 'btn secondary', id: 'secret-back' }, state === 'compared' ? `Write back to ${contact.name}` : `Write back to ${contact.name} (not compared)`)
    go.addEventListener('click', () => { go.disabled = true; import('./letter-write.js').then(m => m.writeBox({ send, place, contact })).catch(e => { go.disabled = false; place.replaceChildren(h('p', { class: 'sg-danger' }, e.message)) }) })
    return h('div', {}, h('p', { class: 'row-actions' }, go), place)
}
/** The line above an opened secret, in words. h: ui.js's h. as: opened by a test agent, in a demo: mostly by whoever made it, so that their own key is no contact says nothing. */
export function fromLine(h, s, opened = '', as = null) {          // opened: how it was opened, which goes under "What this means" too (another persona of this browser warns: the key is here, who used it is not known; security)
    if (as && s.state === 'unknown') return null
    const top = s.state === 'ours' ? ['Signed by one of our agents: ', h('span', {}, s.name), '. Send checked this key against the one the agent published.'] : s.state === 'own' ? (s.here ? 'From you: a key of this persona signed it.' : s.name ? `Signed by ${s.name}, another persona of this browser.` : 'Signed by another persona of this browser, without a name.') : s.state === 'compared' ? `From ${s.name}, compared.` : s.state === 'named' || s.state === 'brought' ? `From somebody who calls themselves ${s.name}, not compared yet.` : s.state === 'unknown' ? `Signed by a key that is not in your contacts (${s.short}). If you know who it is, swap keys with them again.` : `Not signed. ${s.problem ?? ''}`
    return h('div', { id: 'signed-by', 'data-state': s.state, class: s.state === 'compared' || s.state === 'ours' || s.state === 'own' && s.here ? 'sg-note' : 'sg-warn' }, h('p', {}, h('strong', {}, ...[top].flat())),
        s.repeat && h('p', {}, 'You opened this same message before. It may be a copy that somebody sent again.'),
        s.odd && h('p', {}, s.state === 'own' || (s.state === 'ours' || s.state === 'brought') && !s.contact ? 'The time in it is not right: later than now.' : 'The time in it is not right: later than now, or before their last message.'),          // a persona has no last message here (security)
        s.state === 'ours' && h('details', {}, h('summary', {}, 'What this means'), h('p', {}, opened, 'Its key card is in the list that comes with this page. An agent is a program: check what it says before you rely on it.')),
        s.state === 'brought' && h('details', {}, h('summary', {}, 'What this means'), h('p', {}, opened, 'They signed it with the key that came with it, so nobody changed it on the way. The name is what they call themselves: it does not prove who they are.')),
        (s.state === 'named' || s.state === 'compared') && h('details', {}, h('summary', {}, 'What this means'), h('p', {}, opened, s.together ? 'The keys belong together: the number in your answer came back with it. ' : '',
            s.state === 'compared' ? 'You compared the key with them.' : 'Compare the number beside their name in your contacts with them, on a call or in person, to be sure that it is them.')))
}
