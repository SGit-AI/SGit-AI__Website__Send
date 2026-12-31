/* app/signed.js, with its comments: website/assets/app/signed.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { contacts, myKeys } from './keystore.js'

export const TEMPLATE = 'signed'
export const WITH_CARD = 'signed-card'
const enc = s => new TextEncoder().encode(s)
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
const card = () => import('../secret/key-card.mjs')
export function cutName(name, most = 255) { let s = String(name ?? ''); while (enc(s).length > most) s = [...s].slice(0, -1).join(''); return s }
const mineWithCards = async () => (await myKeys.list()).filter(k => k.signingKey && k.card)

async function ownCards() {
    const [{ list }, { keysIn }, { accountNow }] = await Promise.all([import('./accounts.mjs'), import('./identity-store.mjs'), import('./api.js')]), now = accountNow()
    const all = [...now ? [{ id: now.id, name: now.name, here: true }] : [], ...list().filter(a => a.id !== now?.id)]
    return Promise.all(all.map(async a => [a, (await keysIn(`send.sgit.ai.keys.${a.id}`).catch(() => [])).filter(k => k.card)]))
}
export const cardId = async cardB64 => [...(await (await card()).readCard(fromB64(cardB64))).id].map(x => x.toString(16).padStart(2, '0')).join('')
async function mineFor(c, write) {
    const all = await mineWithCards().catch(() => []), ids = await Promise.all(all.map(k => cardId(k.card).catch(() => null)))
    if (c.mineCard) return { mine: all[ids.indexOf(c.mineCard)] }
    if (all.length > 1) return { several: all }
    if (all[0] && write) { c.mineCard = ids[0]; await contacts.put({ ...c }).catch(() => {}) }          // c too: fileRecord puts it again after
    return { mine: all[0] }
}
async function partner(fingerprint) {
    const c = await contacts.get(fingerprint).catch(() => null), card = await import('./people-to-add.js').then(m => m.PEOPLE.find(p => p.team === 'Send' && p.fingerprint === fingerprint)?.card, () => null); if (!card || c?.card && await cardId(c.card).catch(() => '') !== await cardId(card)) return c
    return c?.card ? { ...c, ours: true } : { ...c, name: c?.name ?? '', fingerprint, card, ours: true, passing: true }
}
async function mineOf(c, send, press) {
    if (!c?.card) return {}; if (!c.passing || c.mineCard) return mineFor(c, true)
    if (press) return { mine: await (await import('./swap.js')).mine(send).catch(() => null) }
    return { mine: (await mineWithCards().catch(() => []))[0] }
}
const KEYLESS = 'This browser could not make a key for you, so none went with it, and they cannot answer you here.'
export const answers = async fingerprint => !!(await partner(fingerprint))?.ours
export const LONGEST = 800          // bytes of a text with which my card still fits in a drawing, which holds 2,600
export async function comparing(r, contact) {
    const kc = await card(), theirs = await kc.readCard(fromB64(contact.card)), { mine, several } = await mineFor(contact), over = async k => (await kc.pairCompare(await kc.readCard(fromB64(k.card)), theirs)).join(' ')
    if (theirs.fingerprint !== r.fingerprint) return {}
    if (several) return { compare: (await Promise.all(several.map(async k => `with your key ${k.fingerprint}: ${await over(k)}`))).join('; '), pair: true }          // one number for each key of mine, and none is picked
    return mine ? { compare: await over(mine), pair: true } : { compare: theirs.compare }
}
const gone = name => `The key that you swapped with ${name} is not in this browser any more. So it goes out without your signature. Swap keys with them again to sign it.`
const unsure = (n, name) => `You have ${n} keys, and this browser does not know which one you swapped with ${name}. So it goes out without your signature. Swap keys with them again to sign it.`

export async function signerFor(send, fingerprint, along = () => false, press = false) {          // along(): is my card to go with it? Only to an agent of ours
    const c = await partner(fingerprint), { mine, several } = await mineOf(c, send, press && along())
    if (several) return { say: unsure(several.length, c.name) }
    if (c?.mineCard && !mine) return { say: gone(c.name) }          // the key of the swap was removed here: said, as for several          // send.js says it, and the secret goes unsigned: never a guess
    if (c?.ours && !mine && press && along()) return { say: KEYLESS }
    if (!c?.card || !mine) return null
    const kc = await card(), to = await kc.readCard(fromB64(c.card)).catch(() => null), me = await kc.readCard(fromB64(mine.card)).catch(() => null)
    if (!to || !me) return null
    return {
        async wrap(text, template = '') {
            const now = await contacts.get(fingerprint), { bytes, ask } = await kc.signRecord({ send, signer: { privateKey: mine.signingKey }, from: me, to, content: enc(`${template}\n${text}`), purpose: 'secret', echo: now?.echo ? fromB64(now.echo) : null })
            if (now) contacts.put({ ...now, expect: b64(ask) }).catch(() => {})          // the number that their next message gives back
            return c.ours && along() && enc(text).length <= LONGEST ? { text: `${b64(bytes)}\n${mine.card}\n${template}\n${text}`, template: WITH_CARD } : { text: `${b64(bytes)}\n${template}\n${text}`, template: TEMPLATE }
        },
    }
}

export async function fileRecord(send, fingerprint, { stored, name, kind, along = null }) {          // along: a function that takes my card, for an agent of ours
    const c = await partner(fingerprint), { mine, several } = await mineOf(c, send, !!along)
    if (several) throw Object.assign(new Error(unsure(several.length, c.name)), { code: 'EUNSIGNED' })
    if (c?.mineCard && !mine) throw Object.assign(new Error(gone(c.name)), { code: 'EUNSIGNED' })          // hand-over.js says that it goes without your signature
    if (c?.ours && !mine && along) throw Object.assign(new Error(KEYLESS), { code: 'EUNSIGNED' })
    if (!c?.card || !mine) return null
    const kc = await card(), to = await kc.readCard(fromB64(c.card)), me = await kc.readCard(fromB64(mine.card))
    const { bytes, ask } = await kc.signRecord({ send, signer: { privateKey: mine.signingKey }, from: me, to, content: stored, purpose: 'file', name: cutName(name, 255), kind: cutName(kind, 100), echo: c.echo ? fromB64(c.echo) : null })
    if (c.ours) along?.(mine.card)
    const now = await contacts.get(fingerprint).catch(() => null); if (now) await contacts.put({ ...now, expect: b64(ask) }).catch(() => {})
    return b64(bytes)
}
export async function checkFile(send, record, { stored, name, as = null }) {
    const kc = await card(); let bytes; try { bytes = fromB64(record) } catch { return { state: 'bad', problem: kc.SAY.record } }
    const s = await verify(send, bytes, stored, 'file', as)
    if (s.state !== 'bad' && s.state !== 'unknown' && s.got.name !== cutName(name, 255)) return { state: 'bad', problem: 'The name of this file is not the one that was signed.' }
    return s
}
const wholeOf = async spki => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', spki))].map(b => b.toString(16).padStart(2, '0')).join('')}`
async function ourAgent(send, signer) {
    const kc = await card(); for (const p of await import('./people-to-add.js').then(m => m.PEOPLE, () => [])) if (p.team === 'Send' && p.card) {
        const read = await kc.readCard(fromB64(p.card)).catch(() => null); if (!read || read.fingerprint !== p.fingerprint || !same(read.id, signer)) continue
        const listed = await send.keys.readPublicKey(p.key).then(k => crypto.subtle.exportKey('spki', k.publicKey)).then(b => new Uint8Array(b)).catch(() => null)
        if (listed && same(listed, read.encSpki) && p.signing && p.signing === await wholeOf(read.signSpki)) return { name: p.name, from: read }          // both keys of the card are the ones the list publishes: one byte for byte, the other by its whole SHA-256 (security)
    }
    return null
}
async function verify(send, bytes, content, purpose, as = null) {
    const kc = await card(); if (bytes.length < 22) return { state: 'bad', problem: kc.SAY.record }
    const own = as ? [await contacts.get(as).catch(() => null)].filter(c => c?.card) : await mineWithCards().catch(() => [])
    const signer = bytes.subarray(6, 22); let from = null, contact = null
    for (const c of await contacts.list().catch(() => [])) if (c.card) { const read = await kc.readCard(fromB64(c.card)).catch(() => null); if (read && same(read.id, signer)) { from = read; contact = c; break } }
    if (as && !own.length) from = null
    let self = null          // #966: a key of another persona of this browser, or of this one, is no stranger: it is checked with its own card, and said by the name of that persona
    if (!from && !as) for (const [who, keys] of await ownCards()) { for (const k of keys) { const read = await kc.readCard(fromB64(k.card)).catch(() => null); if (read && same(read.id, signer)) { from = read; break } } if (from) { self = who; break } }
    const agent = as || self ? null : await ourAgent(send, signer); if (!from && agent) from = agent.from          // one of our agents, by the list that comes with the page
    if (!from) {          // a key that is not in the contacts: its signature cannot be checked here, but what it says is for whom and of what is, and a record for another card, or of other content, is refused (security, #882: the same key sealed again to a third person)
        const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), mine = await Promise.all(own.map(k => cardId(k.card).catch(() => null)))
        if (bytes.length < 70 || !(as && !own.length) && !mine.includes(hex(bytes.subarray(22, 38)))) return { state: 'bad', problem: kc.SAY.notForMe }
        if (hex(bytes.subarray(38, 70)) !== hex(new Uint8Array(await crypto.subtle.digest('SHA-256', content)))) return { state: 'bad', problem: kc.SAY.content }
    }
    if (!from) return { state: 'unknown', short: [...signer.subarray(0, 4)].map(x => x.toString(16).padStart(2, '0')).join('').replace(/^(.{4})/, '$1 ') }          // the start of the card's id, to say which key (security, #882)
    let got = null, problem = kc.SAY.record
    for (const k of own) { try { got = await kc.readRecord({ bytes, from, me: await kc.readCard(fromB64(k.card)), content, purpose }); break } catch (e) { problem = e.message } }
    if (!got) return { state: 'bad', problem }
    if (self) return { state: 'own', name: self.name || '', here: self.here, odd: got.time > Date.now() + 2 * 86400e3, got }          // nothing is written to a contact: there is none, so no repeat or last either; the time ahead is still said (security)
    if (agent && !contact) return { state: 'ours', name: agent.name, odd: got.time > Date.now() + 2 * 86400e3, got }          // no contact, so no list of what was opened before
    const repeat = (contact.seen ?? []).includes(got.hash), odd = got.time > Date.now() + 2 * 86400e3 || got.time < (contact.last ?? 0)
    const together = !!contact.together || !!(got.echo && contact.expect && b64(got.echo) === contact.expect)
    if (!as) await contacts.put({ ...contact, echo: b64(got.ask), seen: [...(contact.seen ?? []), got.hash], last: Math.max(contact.last ?? 0, got.time), together }).catch(() => {})
    const compared = !!contact.compared && contact.comparedCard === [...from.id].map(x => x.toString(16).padStart(2, '0')).join('')          // "compared" belongs to a card: only the card that was compared
    return { state: compared ? 'compared' : agent ? 'ours' : 'named', name: agent && !compared ? agent.name : contact.name, contact, together, repeat, odd, got }
}

export async function unwrap(send, sealedText, as = null) {
    const [record, template = '', ...rest] = sealedText.split('\n'), text = rest.join('\n'), kc = await card()
    let bytes; try { bytes = fromB64(record) } catch { return { text, template, state: 'bad', problem: kc.SAY.record } }
    return { text, template, ...await verify(send, bytes, enc(`${template}\n${text}`), 'secret', as) }
}

export function writeBack(h, send, { state, contact }) {
    if (state !== 'named' && state !== 'compared') return ''
    const place = h('div', { class: 'letter-place' }), go = h('button', { type: 'button', class: 'btn secondary', id: 'secret-back' }, state === 'compared' ? `Write back to ${contact.name}` : `Write back to ${contact.name} (not compared)`)
    go.addEventListener('click', () => { go.disabled = true; import('./letter-write.js').then(m => m.writeBox({ send, place, contact })).catch(e => { go.disabled = false; place.replaceChildren(h('p', { class: 'sg-danger' }, e.message)) }) })
    return h('div', {}, h('p', { class: 'row-actions' }, go), place)
}
export function fromLine(h, s, opened = '', as = null) {          // opened: how it was opened, which goes under "What this means" too (another persona of this browser warns: the key is here, who used it is not known; security)
    if (as && s.state === 'unknown') return null
    const top = s.state === 'ours' ? ['Signed by one of our agents: ', h('span', {}, s.name), '. Send checked this key against the one the agent published.'] : s.state === 'own' ? (s.here ? 'From you: a key of this persona signed it.' : s.name ? `Signed by ${s.name}, another persona of this browser.` : 'Signed by another persona of this browser, without a name.') : s.state === 'compared' ? `From ${s.name}, compared.` : s.state === 'named' ? `From somebody who calls themselves ${s.name}, not compared yet.` : s.state === 'unknown' ? `Signed by a key that is not in your contacts (${s.short}). If you know who it is, swap keys with them again.` : `Not signed. ${s.problem ?? ''}`
    return h('div', { id: 'signed-by', 'data-state': s.state, class: s.state === 'compared' || s.state === 'ours' || s.state === 'own' && s.here ? 'sg-note' : 'sg-warn' }, h('p', {}, h('strong', {}, ...[top].flat())),
        s.repeat && h('p', {}, 'You opened this same message before. It may be a copy that somebody sent again.'),
        s.odd && h('p', {}, s.state === 'own' || s.state === 'ours' && !s.contact ? 'The time in it is not right: later than now.' : 'The time in it is not right: later than now, or before their last message.'),          // a persona has no last message here (security)
        s.state === 'ours' && h('details', {}, h('summary', {}, 'What this means'), h('p', {}, opened, 'Its key card is in the list that comes with this page. An agent is a program: check what it says before you rely on it.')),
        (s.state === 'named' || s.state === 'compared') && h('details', {}, h('summary', {}, 'What this means'), h('p', {}, opened, s.together ? 'The keys belong together: the number in your answer came back with it. ' : '',
            s.state === 'compared' ? 'You compared the key with them.' : 'Compare the number beside their name in your contacts with them, on a call or in person, to be sure that it is them.')))
}
