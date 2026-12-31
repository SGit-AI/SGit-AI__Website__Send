/* identity-file.mjs: one identity as one file, and back (Issues__Send #605 piece F; the principles of Send, 7: "It can always leave, as one file, and
 * another site can take it in"). The format is the plan in #605: JSON, "format": "send.sgit.ai identity", version 1, with the identity's name and
 * how long it lasts, its keys with their private halves, its contacts, and what it sent. It is not encrypted: whoever has the file is the identity.
 *
 *   write({ send, account, keys, contacts, ring, now })  -> the file as an object (keys for one exchange stay behind: they never leave)
 *   asText(file)                                          -> the file as a person sees it: security's first line, the identity, its date and its
 *                                                            fingerprints, a checksum of the JSON, then the JSON (security, principle 7)
 *   read({ send, text })                                 -> { identity, keys, contacts, sent, other }, each key as keystore.js keeps it (extractable,
 *                                                            as in any identity), or an Error with a code and a sentence. All or nothing.
 * Nothing here stores anything: login.js keeps what read() gives, in a new identity. */
import { readCard } from '../secret/key-card.mjs'
import { nameOk, fits } from '../secret/name-rule.mjs'
import { ENDPOINTS } from './api.js'

export const FORMAT = 'send.sgit.ai identity', VERSION = 1, MOST = 5 * 1024 * 1024
/** Security's first line, word for word (advice on principle 7). */
export const FIRST = 'This file is a Send identity with its private keys. It is not encrypted. Whoever has it can read what was sent to this identity and sign as it.'
const hex = async text => [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(x => x.toString(16).padStart(2, '0')).join('')

export async function asText(file) {
    const json = JSON.stringify(file, null, 2)
    return `${FIRST}\nIdentity: ${file.identity.name}. Made on ${file.made.slice(0, 10)}. Keys: ${file.keys.map(k => k.fingerprint).join(', ') || 'none'}.\nsha256: ${await hex(json)}\n\n${json}\n`
}
/** The JSON of a file, from its text: with security's lines, the checksum must match, so that damage is told apart from another file; a file of
 *  plain JSON (from another site) is read as it is. */
/** The file as JSON, from its text, with the checksum checked: for drive-merge.mjs, after read() took the same text whole. */
export const parsed = async given => JSON.parse(await jsonOf(given.replace(/\r\n?/g, '\n')))
async function jsonOf(given) {
    given = given.replace(/\r\n?/g, '\n')          // an editor that saves with CRLF leaves the keys whole: the checksum is of the text with \n (security round 240)
    if (given.trimStart().startsWith('{')) return given
    const at = given.indexOf('\n{'), head = at < 0 ? given : given.slice(0, at), sum = /^sha256: ([0-9a-f]{64})$/m.exec(head)?.[1]
    if (!given.startsWith(FIRST) || at < 0 || !sum) throw fault('EFORMAT')
    const json = given.slice(at + 1).replace(/\n$/, '')
    if (await hex(json) !== sum) throw fault('EDAMAGED')
    return json
}
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' }, RSA = { name: 'RSA-OAEP' }
const subtle = () => globalThis.crypto.subtle
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64u = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
const pem = der => `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der)).match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`          // the form importPrivateKey reads; built here, never kept (tools/check.py EXCEPTIONS names this line)

const SAYS = {
    EJSON: 'This is not a file of a persona: it cannot be read as one.',
    EDAMAGED: 'This file of a persona is damaged: it is not what was saved. Nothing was kept.',
    EFORMAT: 'This is not a file of a persona of Send.',
    ENEWER: 'This file was made by a newer page of Send. Load this page again, and try once more.',
    EBIG: 'This file is too large to be the file of a persona.',
    EFIELD: 'This file of a persona is damaged: something in it is not what it should be.',
    ENAME: 'The name in this file is not one that a card can hold.',
    ETWICE: 'This file holds the same key twice.',
    EPAIR: 'A key in this file does not match its own public half. Nothing was kept.',
    ECARD: 'A card in this file is not the card of its key. Nothing was kept.',
    ECONTACT: 'The card of a contact in this file does not verify. Nothing was kept.',
    EHOST: 'Something in this file points at a server that Send does not use. Nothing was kept.',
}
const fault = (code, more = '') => Object.assign(new Error(SAYS[code] + more), { code })
const text = (x, most = 100000) => typeof x === 'string' && x.length <= most
const iso = x => x === null || (text(x, 40) && !Number.isNaN(Date.parse(x)))
const isB64u = (x, most) => text(x, most) && /^[A-Za-z0-9_-]+$/.test(x)
const need = ok => { if (!ok) throw fault('EFIELD') }
/** Which part of the file a refusal is about: { list: 'keys' | 'contacts' | 'sent' | 'other', index }, so that the page can name it. */
const at = (e, list, index) => Object.assign(e, { at: e.at ?? { list, index } })

/** The look of an identity (#665), as short strings only. The page puts it through tidyLook() before it is used: a file can be made by anybody. */
const lookOf = l => ({ ...Object.fromEntries(['colour', 'mode', 'band', 'tab'].map(k => [k, typeof l[k] === 'string' ? l[k].slice(0, 40) : ''])), ...['en', 'pt'].includes(l.lang) && { lang: l.lang } })          // lang (#74): only one of ours, and only when it was chosen
/** The file of the identity of this page. keys and contacts: as keystore.js lists them; ring: the keyring of the identity ({ entries }). */
export async function write({ send, account, keys, contacts, ring, removed = [], now = Date.now() }) {          // removed: the markers of what was removed, for a Drive identity (piece E)
    const out = []
    for (const k of keys.filter(k => !k.until && !k.before)) {          // a key for one exchange never leaves (#574 A3), nor a key from before that came in (#843 B: this browser only)
        const { publicKey } = await send.keys.readPublicKey(k.publicText)
        out.push({ fingerprint: k.fingerprint, created: k.created ?? null,
            encrypt: { private: b64u(await subtle().exportKey('pkcs8', k.privateKey)), public: b64u(await subtle().exportKey('spki', publicKey)) },
            sign: k.signingKey ? { private: b64u(await subtle().exportKey('pkcs8', k.signingKey)), public: b64u(await subtle().exportKey('spki', k.signingPublic)) } : null,
            card: k.card ?? null })
    }
    const people = contacts.map(c => ({ name: c.name, fingerprint: c.fingerprint, publicText: c.publicText, card: c.card ?? null, compared: typeof c.compared === 'string' ? c.compared : null, comparedCard: c.comparedCard ?? null, mineCard: c.mineCard ?? null, created: typeof c.created === 'string' ? c.created : null }))          // a contact kept long ago has compared: false
    const entries = ring?.entries ?? []
    return { about: FIRST, format: FORMAT, version: VERSION, made: new Date(now).toISOString(),          // about: the line a person sees in the JSON too; read() ignores it (security round 239)
        identity: { name: fits(account.name) || 'Without a name', ends: account.ends === 'day' ? 'day' : 'never', until: account.until ?? null, ...(account.look ? { look: lookOf(account.look) } : {}) },          // its look goes along (#665)
        keys: out, contacts: people, sent: entries.filter(e => e.kind === 'send-transfer'), other: entries.filter(e => e.kind !== 'send-transfer'), removed }
}

/** What a file gives, checked whole before anything is kept: a key must open what is encrypted to its public half, and sign what that verifies. */
export async function read({ send, text: given }) {
    if (typeof given !== 'string') throw fault('EJSON')
    if (given.length > MOST) throw fault('EBIG')
    let f; try { f = JSON.parse(await jsonOf(given)) } catch (e) { throw e.code ? e : fault('EJSON') }
    if (!f || typeof f !== 'object' || f.format !== FORMAT) throw fault('EFORMAT')
    if (f.version !== VERSION) throw fault(Number.isInteger(f.version) && f.version > VERSION ? 'ENEWER' : 'EFORMAT')
    const id = f.identity; need(id && typeof id === 'object' && text(id.name, 200) && ['never', 'day'].includes(id.ends) && iso(id.until ?? null))
    if (!nameOk(id.name)) throw fault('ENAME')
    need(Array.isArray(f.keys) && f.keys.length <= 50 && Array.isArray(f.contacts) && f.contacts.length <= 5000 && Array.isArray(f.sent ?? []) && Array.isArray(f.other ?? []))
    const keys = [], seen = new Set()
    for (const [i, k] of f.keys.entries()) { try {
        need(k && typeof k === 'object' && text(k.fingerprint, 100) && iso(k.created ?? null) && k.encrypt && isB64u(k.encrypt.private, 10000) && isB64u(k.encrypt.public, 2000))
        if (seen.has(k.fingerprint)) throw fault('ETWICE'); seen.add(k.fingerprint)
        const der = unb64u(k.encrypt.private), back = await send.keys.importPrivateKey(pem(der), { extractable: true }).catch(() => { throw fault('EPAIR') }); der.fill(0)
        const spki = new Uint8Array(await subtle().exportKey('spki', back.publicKey))
        if (back.fingerprint !== k.fingerprint || !same(spki, unb64u(k.encrypt.public))) throw fault('EPAIR')
        const probe = crypto.getRandomValues(new Uint8Array(32)), opened = new Uint8Array(await subtle().decrypt(RSA, back.privateKey, await subtle().encrypt(RSA, back.publicKey, probe)))
        if (!same(opened, probe)) throw fault('EPAIR')
        const entry = { fingerprint: back.fingerprint, privateKey: back.privateKey, publicText: await send.keys.publicKeyText(back.publicKey), created: k.created ?? new Date().toISOString(), backup: false }
        if (k.sign !== null && k.sign !== undefined) {
            need(typeof k.sign === 'object' && isB64u(k.sign.private, 1000) && isB64u(k.sign.public, 1000))
            let signingKey, signingPublic
            try { const sd = unb64u(k.sign.private); signingKey = await subtle().importKey('pkcs8', sd, P256, true, ['sign']); sd.fill(0); signingPublic = await subtle().importKey('spki', unb64u(k.sign.public), P256, true, ['verify']) } catch { throw fault('EPAIR') }
            const probe2 = crypto.getRandomValues(new Uint8Array(32))
            if (!await subtle().verify(SIGN, signingPublic, await subtle().sign(SIGN, signingKey, probe2), probe2)) throw fault('EPAIR')
            Object.assign(entry, { signingKey, signingPublic, name: id.name })
        }
        if (k.card !== null && k.card !== undefined) {
            need(isB64u(k.card, 2000) && entry.signingKey)
            let c; try { c = await readCard(unb64u(k.card)) } catch { throw fault('ECARD') }
            if (c.fingerprint !== entry.fingerprint || !same(new Uint8Array(c.signSpki), unb64u(k.sign.public))) throw fault('ECARD')
            Object.assign(entry, { card: k.card, name: c.name })
        }
        keys.push(entry)
    } catch (e) { throw at(e, 'keys', i) } }
    const contacts = []
    for (const [i, c] of f.contacts.entries()) { try {
        need(c && typeof c === 'object' && text(c.name, 200) && fits(c.name) && text(c.fingerprint, 100) && text(c.publicText, 4000) && iso(c.compared ?? null) && iso(c.created ?? null))
        for (const x of ['card', 'comparedCard', 'mineCard']) need(c[x] === null || c[x] === undefined || text(c[x], 4000))
        const { fingerprint } = await send.keys.readPublicKey(c.publicText).catch(() => { throw fault('ECONTACT') })
        if (fingerprint !== c.fingerprint) throw fault('ECONTACT')
        if (c.card) { let r; try { r = await readCard(unb64u(c.card)) } catch { throw fault('ECONTACT') } if (r.fingerprint !== c.fingerprint) throw fault('ECONTACT') }
        contacts.push({ name: fits(c.name), fingerprint: c.fingerprint, publicText: c.publicText, card: c.card ?? null, compared: c.compared ?? null, comparedCard: c.comparedCard ?? null, mineCard: c.mineCard ?? null, created: c.created ?? new Date().toISOString() })
    } catch (e) { throw at(e, 'contacts', i) } }
    const entries = [...(f.sent ?? []), ...(f.other ?? [])]
    const hosts = ENDPOINTS.map(x => x.endpoint)
    for (const [list, all] of [['sent', f.sent ?? []], ['other', f.other ?? []]]) for (const [i, e] of all.entries()) { try { need(e && typeof e === 'object' && text(e.kind, 100) && text(e.id ?? '', 200)); if (e.endpoint !== undefined && !hosts.includes(e.endpoint)) throw fault('EHOST') } catch (x) { throw at(x, list, i) } }          // a file given to somebody else cannot point What you sent at another host (security round 239)
    const removed = f.removed ?? []; need(Array.isArray(removed) && removed.length <= 20000 && removed.every(r => r && ['contacts', 'sent', 'other'].includes(r.list) && text(r.id, 200) && iso(r.at) && r.at !== null && (r.was === undefined || iso(r.was))))          // the markers of what was removed (piece E): a removal travels
    return { identity: { name: id.name, ends: id.ends, until: id.until ?? null, look: id.look && typeof id.look === 'object' ? lookOf(id.look) : null }, keys, contacts, sent: f.sent ?? [], other: f.other ?? [], removed }
}
