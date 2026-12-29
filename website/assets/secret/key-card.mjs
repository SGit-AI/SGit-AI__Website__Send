/* key-card.mjs: the card with which two people swap keys (Issues__Send #410): version 2. The format is tests/key-card-format.md.
 *
 * A card holds the key that encrypts (RSA-OAEP 4096, the key of today, and of sgit), a key of its own for signing (ECDSA P-256 with
 * SHA-256, a signature as raw r||s of 64 bytes, as sgit and Web Crypto make it), the name that its owner calls themselves, the date,
 * perhaps a mailbox, and a signature by its own signing key over all of that. "Answer with my key" is the other person's card, encrypted
 * for the one who asked, with a fresh number in it; a signed message is a small record that is signed first and then encrypted with what
 * it signs. Nothing here keeps, sends or shows anything: the pages do, and every card, answer and record that comes in is treated as
 * hostile. Only the encryption that exists is used (send.crypto of the pinned API, and Web Crypto for ECDSA).
 *
 *   makeSigningKey()                          { publicKey, privateKey }: made extractable only for the backup, as the encryption key
 *   makeCard({ encryptKey, signing, name })   the bytes of a card;        readCard(bytes)   what is in it, checked, or a CardError
 *   makeAnswer({ send, mine, to })            an answer for them;          openAnswer(...)   their card, from an answer for me
 *   signRecord(...)  readRecord(...)          the record of a signed message, as security wrote on #400
 *   backupSigningKey(...)  restoreSigningKey(...)   the private signing half, locked with words, as the backup of today */

export const VERSION = 2, CARD = 'card.', ANSWER = 'answer.', SIGN_P256 = 1, RECORD_VERSION = 1, ANSWER_VERSION = 1, SIGNING_TEMPLATE = 'signing-key'
import { nameOk, readName } from './name-rule.mjs'          // the same rule as the name of an identity (security round 233)
export const LIMITS = { name: 64, mailbox: 150, card: 1100, answer: 1500, record: 600, fileName: 255, kind: 100, future: 2 * 86400 }
const DOMAIN = { card: 'send.sgit.ai card v2\n', compare: 'send.sgit.ai compare v2\n', pair: 'send.sgit.ai pair v1\n', answer: 'send.sgit.ai answer v1\n', record: 'send.sgit.ai signed v1\n' }
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' }, RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }
const SPKI_P256 = Uint8Array.from('3059301306072a8648ce3d020106082a8648ce3d030107034200'.match(/../g), x => parseInt(x, 16))      // in front of the 65 bytes of a P-256 point, it is the SPKI DER that sgit hashes
const PURPOSES = { secret: 1, file: 2, text: 3 }
const encode = s => new TextEncoder().encode(s), subtle = () => globalThis.crypto.subtle
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
const sha256 = async bytes => new Uint8Array(await subtle().digest('SHA-256', bytes))
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])

/** A refusal that a page can show as it is. */
export class CardError extends Error { constructor(code, message) { super(message); this.name = 'CardError'; this.code = code } }
export const SAY = {
    damaged: 'This card is damaged or incomplete. Ask for it again, as a file.',
    newer: 'This card was made by a newer page than this one. Load the page again.',
    changed: 'This card was changed after it was made: its signature does not fit. Do not use it.',
    keys: 'This card holds a kind of key that we do not use.',
    name: 'The name on this card has letters that a page cannot show safely.',
    date: 'This card is dated in the future. Check the clock of this device, or ask for the card again.',
    forOther: 'This answer was made for another key, not for yours. Nothing was opened. Did you make it yourself? Then send it to the one who asked.',
    answer: 'This answer is damaged, or it was changed. Nothing was opened.',
    record: 'This message is not signed, or its signature does not fit.',
    notForMe: 'This signed message was meant for somebody else.',
    content: 'What this message signs is not what came with it.',
}
const refuse = code => { throw new CardError(code, SAY[code]) }

// ---------------------------------------------------------------------------------------------------------- the keys

/** A key for signing, as sgit makes one. extractable only while its backup is made: keep it with extractable false (keystore.js). */
export const makeSigningKey = ({ extractable = true } = {}) => subtle().generateKey(P256, extractable, ['sign', 'verify'])
const rawOf = async publicKey => new Uint8Array(await subtle().exportKey('raw', publicKey))
const spkiOfRaw = raw => join(SPKI_P256, raw)
/** "sha256:" and 16 hex characters of SHA-256 of the SPKI DER: sgit's fingerprint, for the signing key too. */
export const fingerprintOfSpki = async spki => `sha256:${hex((await sha256(spki)).subarray(0, 8))}`
/** What two people compare, once, for both keys: 32 hex characters in groups of four, over the key that encrypts and the one that signs. */
async function compareOf(encSpki, signSpki) { const d = await sha256(join(encode(DOMAIN.compare), encSpki, signSpki)); return { id: d.subarray(0, 16), text: hex(d.subarray(0, 16)).match(/.{4}/g).join(' ') } }

/** The name that somebody calls themselves: NFC, 1 to 64 bytes, and no control or direction characters. A stranger's text all the same. */
function cleanName(name) {
    if (typeof name !== 'string') refuse('name')
    if (!nameOk(name)) refuse('name')
    return name
}
const cleanMailbox = m => { if (typeof m !== 'string' || !/^[\x21-\x7e]{1,150}$/.test(m)) refuse('damaged'); return m }

/** What two people compare after a swap: one number for the two of them, 128 bits as 40 digits in 8 groups of 5, read aloud with no
 *  letters to hear wrongly. It hashes the keys, not the ids: "send.sgit.ai pair v1\n", then for each card, the one with the smaller id
 *  first, the SPKI of its key that encrypts and the SPKI of its key that signs (security, on #410). a, b: what readCard gave, so that
 *  each side works from the keys that it imported itself, never from an id or a text in a card. It proves that these two cards are each
 *  other's, with nobody in between; a person in the middle, with a card of his own towards each side, gives two different numbers. */
export async function pairCompare(a, b) {
    const less = (x, y) => { for (let i = 0; i < 16; i++) if (x.id[i] !== y.id[i]) return x.id[i] < y.id[i]; return false }
    const [first, second] = less(b, a) ? [b, a] : [a, b]
    const d = await sha256(join(encode(DOMAIN.pair), first.encSpki, first.signSpki, second.encSpki, second.signSpki))
    const n = d.subarray(0, 16).reduce((acc, byte) => (acc << 8n) | BigInt(byte), 0n)
    return n.toString().padStart(40, '0').match(/.{5}/g)
}

// ---------------------------------------------------------------------------------------------------------- the card

/** encryptKey: the public RSA-OAEP key (CryptoKey). signing: { publicKey, privateKey } of makeSigningKey. Gives the bytes of the card. */
export async function makeCard({ encryptKey, signing, name, mailbox = null, made = Date.now() }) {
    const enc = new Uint8Array(await subtle().exportKey('spki', encryptKey)), sign = await rawOf(signing.publicKey), n = encode(cleanName(name)), m = mailbox === null ? null : encode(cleanMailbox(mailbox))
    const head = new Uint8Array(4), hv = new DataView(head.buffer); head[0] = VERSION; head[1] = m ? 1 : 0; hv.setUint16(2, enc.length)
    const time = new Uint8Array(4); new DataView(time.buffer).setUint32(0, Math.floor(made / 1000))
    const body = join(head, enc, Uint8Array.of(SIGN_P256), sign, time, Uint8Array.of(n.length), n, ...(m ? [Uint8Array.of(m.length), m] : []))
    const sig = new Uint8Array(await subtle().sign(SIGN, signing.privateKey, join(encode(DOMAIN.card), body)))
    const card = join(body, sig); if (card.length > LIMITS.card) refuse('damaged')
    return card
}

/** What is in a card, after every check: { encryptKey, signKey, encSpki, signSpki, name, mailbox, made, fingerprint, signingFingerprint, compare, id }.
 *  A card proves only that whoever made it has the signing key. That the key which encrypts is theirs too is not proved here:
 *  see "What a page may believe" in the format. */
export async function readCard(bytes, { now = Date.now() } = {}) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 4 + 64 || bytes.length > LIMITS.card) refuse('damaged')
    if (bytes[0] !== VERSION) refuse(bytes[0] > VERSION && bytes[0] < 32 ? 'newer' : 'damaged')
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), flags = bytes[1], encLength = v.getUint16(2); let at = 4
    if (flags & ~1 || encLength < 500 || encLength > 600) refuse('damaged')
    const need = n => { if (at + n > bytes.length - 64) refuse('damaged'); const part = bytes.subarray(at, at + n); at += n; return part }
    const encSpki = need(encLength), type = need(1)[0]; if (type !== SIGN_P256) refuse('keys')
    const signRaw = need(65); if (signRaw[0] !== 4) refuse('keys')
    const time = need(4), made = new DataView(time.buffer, time.byteOffset, 4).getUint32(0) * 1000
    const nameBytes = need(need(1)[0]), mailBytes = flags & 1 ? need(need(1)[0]) : null
    if (at !== bytes.length - 64) refuse('damaged')
    let name, mailbox = null
    try { name = new TextDecoder('utf-8', { fatal: true }).decode(nameBytes) } catch { refuse('name') }
    name = readName(name); if (!name) refuse('name'); if (mailBytes) mailbox = cleanMailbox(String.fromCharCode(...mailBytes))          // a card made before the rule still opens, without what nobody sees in its name
    if (made > now + LIMITS.future * 1000) refuse('date')
    const encryptKey = await subtle().importKey('spki', encSpki, RSA, true, ['encrypt']).catch(() => refuse('keys'))
    if (encryptKey.algorithm.modulusLength !== 4096 || !same(encryptKey.algorithm.publicExponent, Uint8Array.of(1, 0, 1))) refuse('keys')
    const signSpki = spkiOfRaw(signRaw), signKey = await subtle().importKey('spki', signSpki, P256, true, ['verify']).catch(() => refuse('keys'))
    if (!await subtle().verify(SIGN, signKey, bytes.subarray(bytes.length - 64), join(encode(DOMAIN.card), bytes.subarray(0, bytes.length - 64)))) refuse('changed')
    const compare = await compareOf(encSpki, signSpki)
    return { encryptKey, signKey, encSpki: encSpki.slice(), signSpki, name, mailbox, made, fingerprint: await fingerprintOfSpki(encSpki), signingFingerprint: await fingerprintOfSpki(signSpki), compare: compare.text, id: compare.id }
}

/** The bytes for a picture's strip: the mark, then the card or the answer. And back: { kind: 'card' | 'answer', bytes } or null. */
export const toStrip = (mark, bytes) => join(encode(mark), bytes)
export function fromStrip(bytes) { for (const [kind, mark] of [['card', CARD], ['answer', ANSWER]]) if (same(bytes.subarray(0, mark.length), encode(mark))) return { kind, bytes: bytes.subarray(mark.length) }; return null }

// ---------------------------------------------------------------------------------------------------------- "Answer with my key"

/** mine: the bytes of my card. to: what readCard gave for theirs. Gives { bytes, ask }: ask is the fresh number that their first signed
 *  message has to give back (proof that whoever signs for that card also opens what is encrypted for it). The page keeps ask with the contact. */
export async function makeAnswer({ send, mine, to }) {
    const ask = send.crypto.randomBytes(16), key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key))
    const head = join(Uint8Array.of(ANSWER_VERSION), (await sha256(to.encSpki)).subarray(0, 8))      // for whom, readable before anything is opened
    const inner = join(to.id ?? new Uint8Array(16), ask, mine), wrapped = await send.crypto.wrapBytes(to.encryptKey, raw)
    const sealed = await send.crypto.encryptBytes(key, inner, join(encode(DOMAIN.answer), head))
    const bytes = join(head, wrapped, sealed); if (bytes.length + ANSWER.length > LIMITS.answer) refuse('damaged')
    return { bytes, ask }
}
/** bytes: an answer. me: what readCard gave for my own card. privateKey: my RSA private key (it cannot be taken out). Gives { card, ask }:
 *  their card, checked, and the number to give back in my first signed message to them. */
export async function openAnswer({ send, bytes, me, privateKey }) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 9 + 512 + 28 + 32 + 68 || bytes.length > LIMITS.answer) refuse('answer')
    if (bytes[0] !== ANSWER_VERSION) refuse(bytes[0] > ANSWER_VERSION && bytes[0] < 32 ? 'newer' : 'answer')
    const head = bytes.subarray(0, 9)
    if (!same(head.subarray(1), (await sha256(me.encSpki)).subarray(0, 8))) refuse('forOther')
    let inner
    try {
        const raw = await send.crypto.unwrapBytes(privateKey, bytes.subarray(9, 9 + 512)), key = await send.crypto.importKey(send.crypto.bytesToBase64url(raw), ['decrypt'], { extractable: false })
        inner = await send.crypto.decryptBytes(key, bytes.subarray(9 + 512), join(encode(DOMAIN.answer), head))
    } catch { refuse('answer') }
    if (inner.length < 32 + 68 || !same(inner.subarray(0, 16), me.id) && !inner.subarray(0, 16).every(b => b === 0)) refuse('forOther')      // zeros: an answer to a card of version 1, which has no id; "for whom" above binds it to my key all the same
    return { card: await readCard(inner.subarray(32)), bytes: inner.slice(32), ask: inner.slice(16, 32) }
}

// ---------------------------------------------------------------------------------------------------------- a signed message

/** The record that is signed and then encrypted together with what it signs. signer: { privateKey } of my signing key, and from: my card
 *  (readCard). to: their card. content: the bytes that are sent. echo: the number from their answer or their last message (16 bytes) or
 *  null. Gives { bytes, ask }: ask is a fresh number that their next signed message gives back. */
export async function signRecord({ send, signer, from, to, content, purpose = 'file', name = '', kind = '', echo = null, now = Date.now() }) {
    if (!PURPOSES[purpose]) throw new TypeError('purpose is secret, file or text')
    const n = encode(name), k = encode(kind); if (n.length > LIMITS.fileName || k.length > LIMITS.kind) throw new TypeError('name or kind too long')
    const ask = send.crypto.randomBytes(16), time = new Uint8Array(4); new DataView(time.buffer).setUint32(0, Math.floor(now / 1000))
    const body = join(Uint8Array.of(RECORD_VERSION, PURPOSES[purpose]), time, from.id, to.id, await sha256(content), echo ?? new Uint8Array(16), ask, Uint8Array.of(n.length), n, Uint8Array.of(k.length), k)
    return { bytes: join(body, new Uint8Array(await subtle().sign(SIGN, signer.privateKey, join(encode(DOMAIN.record), body)))), ask }
}
/** bytes: a record, after it was opened with what it came with (content). from: the card of the contact it claims to come from.
 *  me: my card. Gives { purpose, time, name, kind, echo, ask, hash } only when the signature, the person it was for and the content all fit. */
export async function readRecord({ bytes, from, me, content, purpose: wanted }) {
    if (!Object.hasOwn(PURPOSES, wanted)) throw new TypeError('readRecord: name the purpose that this reader takes (secret, file or text)')          // each reader asks for its own (security, #574)
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 + 4 + 16 + 16 + 32 + 32 + 2 + 64 || bytes.length > LIMITS.record) refuse('record')
    if (bytes[0] !== RECORD_VERSION) refuse('record')
    const body = bytes.subarray(0, bytes.length - 64)
    if (!await subtle().verify(SIGN, from.signKey, bytes.subarray(bytes.length - 64), join(encode(DOMAIN.record), body))) refuse('record')
    const purpose = Object.keys(PURPOSES).find(p => PURPOSES[p] === body[1]); if (!purpose || purpose !== wanted) refuse('record')
    if (!same(body.subarray(6, 22), from.id)) refuse('record')
    if (!same(body.subarray(38, 70), await sha256(content))) refuse('content')          // what came with it first: a signed record for another card with other content is changed, not merely for somebody else (security round 219)
    if (!same(body.subarray(22, 38), me.id)) refuse('notForMe')
    let at = 102; const take = () => { const n = body[at++]; if (n === undefined || at + n > body.length) refuse('record'); const part = body.subarray(at, at + n); at += n; return part }
    let name, kind; try { const d = new TextDecoder('utf-8', { fatal: true }); name = d.decode(take()); kind = d.decode(take()) } catch (e) { if (e instanceof CardError) throw e; refuse('record') }
    if (at !== body.length) refuse('record')
    const zero = body.subarray(70, 86).every(b => b === 0)
    return { purpose, time: new DataView(body.buffer, body.byteOffset).getUint32(2) * 1000, name, kind, echo: zero ? null : body.slice(70, 86), ask: body.slice(86, 102), hash: hex(await sha256(body)) }      // hash: of the body, never of the signature (ECDSA signatures can be made again), for a page to find a repeat
}

// ---------------------------------------------------------------------------------------------------------- the backup of the signing half

/** The private signing key, locked with a passphrase by seal() of the API, as "s.…": the same lock as the backup of the encryption key.
 *  Inside: "p256." and the PKCS#8 DER in base64url. */
export async function backupSigningKey({ send, privateKey, passphrase }) {
    const pkcs8 = new Uint8Array(await subtle().exportKey('pkcs8', privateKey))
    return send.secret.toText(await send.secret.seal({ text: 'p256.' + send.crypto.bytesToBase64url(pkcs8), template: SIGNING_TEMPLATE, opens: 'passphrase', passphrase, endsAt: null }))
}
/** The private signing key back, from its backup and the words: not extractable unless asked, as keystore.js wants it. */
export async function restoreSigningKey({ send, backup, passphrase, extractable = false }) {
    const { text, template } = await send.secret.open(send.secret.fromText(backup), { passphrase })
    if (template !== SIGNING_TEMPLATE || !text.startsWith('p256.')) throw new CardError('damaged', 'It opened, but it is not the backup of a signing key.')
    return subtle().importKey('pkcs8', send.crypto.base64urlToBytes(text.slice(5)), P256, extractable, ['sign'])
}
/** The public half of a signing key from its private half is not given by Web Crypto: the page keeps both, as it keeps the public text of the
 *  encryption key today. The signature of sgit, raw r||s, for its .sig files: */
export const signBytes = async (privateKey, data) => new Uint8Array(await subtle().sign(SIGN, privateKey, data))
export const verifyBytes = (publicKey, signature, data) => subtle().verify(SIGN, publicKey, signature, data)
export const spkiOfSigningKey = async publicKey => spkiOfRaw(await rawOf(publicKey))
