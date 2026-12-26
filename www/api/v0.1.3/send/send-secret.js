/* send-secret.js, api.send.sgit.ai v0.1.3
 *
 * NOT REVIEWED FOR SECURITY YET (issue 173 of SovereignWebsite/Issues__Send). Do not use it for a real secret.
 *
 * One short secret, sealed so that a link, a QR code or a block of text carries it whole, with nothing on a server.
 * In front of the sealed part is a label of 5 bytes that anyone can read and nobody can change, because it is the
 * additional authenticated data of the encryption. The format is version 1 of the design in issue 177:
 *
 *   byte 0       version (high 4 bits) and how it opens (low 4 bits)  \
 *   bytes 1-3    end date: quarter hours since 1970, UTC. 0 = none     } the label, public and protected
 *   byte 4       most openings. 0 = no limit. Needs a server          /
 *   then         open: the key, 32 bytes. passphrase: a random salt, 16 bytes. person: whose key it is, 8 bytes, the
 *                start of SHA-256 of their public key, and then a fresh key locked to it with RSA-OAEP, 512 bytes
 *   then         what encryptBytes returns: IV (12), the sealed bytes, the tag (16)
 *                sealed: 1 byte with the length of the template name, the name, the secret in UTF-8
 *   last 2       checksum of everything before it (CRC-16/CCITT-FALSE, finds damage only)
 *
 * As text it is "s." and the bytes in base64url. In the open type the key is beside the secret, so whoever has the
 * text can read it. The end date is a help and not a lock: this module asks the clock of the
 * device and refuses after it, a device with a wrong clock opens it, and other software may not look at it at all.
 *
 * For the type person everything before the IV is protected, so nobody can name another person in it or put another
 * locked key in its place. Whoever has the public key can make one: it says who can open it, and not who sent it.
 *
 * The key of a file can travel in the same way: sealKey and openKey. The text is then the 43 characters of the key, and
 * the template name is "key", so that a page can tell it from a secret that a person wrote.
 *
 * Every error has a code: EDAMAGED, EVERSION, ETYPE, ESERVER, EENDED, EPASSPHRASE, EPERSON, EOPEN, ECONTENT, EMARK, and
 * from seal ETEXT, ETEMPLATE, EDATE and ERECIPIENT. The messages are for the person at the page, and never hold a secret.
 */
import { randomBytes, bytesToBase64url, base64urlToBytes, bytesToHex, importKey, isKeyString, deriveKeyPbkdf2, encryptBytes, decryptBytes, IV_BYTES, TAG_BYTES,
    isPersonKey, fingerprintBytes, wrapBytes, unwrapBytes, FINGERPRINT_BYTES, WRAPPED_BYTES } from './send-crypto.js'

export const FORMAT_VERSION = 1
export const TYPES          = Object.freeze({ open: 1, passphrase: 2, person: 3 })
export const ITERATIONS     = 600000                                             // fixed by version 1, never read from the label
export const LABEL = 5, KEY = 32, SALT = 16, IV = IV_BYTES, TAG = TAG_BYTES, CHECK = 2
export const PERSON = FINGERPRINT_BYTES + WRAPPED_BYTES                          // whose key, and the key locked to it
export const MARK           = 's.'
export const KEY_TEMPLATE   = 'key'                                              // what is inside is the key of a file
const OPENER  = { open: KEY, passphrase: SALT, person: PERSON }                  // what stands between the label and the IV
const QUARTER = 15 * 60 * 1000

const fail = (code, message, more = {}) => { throw Object.assign(new Error(message), { code, ...more }) }
const DAMAGED = 'This secret is damaged or incomplete. Copy all of it again, or ask the sender for a new one.'
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }

// ---------- the checksum ----------
const crc = (c, byte) => { c ^= byte << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff; return c }

/** CRC-16/CCITT-FALSE, 2 bytes. It finds accidents. It proves nothing about who made or changed the bytes. */
export function checksum(bytes) {
    let c = 0xffff
    for (const b of bytes) c = crc(c, b)
    return Uint8Array.of(c >> 8, c & 255)
}

/** Every length at which the bytes so far end in their own checksum: there this CRC is 0. For finding where a secret ends. */
export function wholeLengths(bytes) {
    const out = new Set()
    let c = 0xffff
    bytes.forEach((b, i) => { c = crc(c, b); if (c === 0 && i >= CHECK) out.add(i + 1) })
    return out
}

/** What both sides do to a typed passphrase. Part of version 1: a change here needs a new version. */
export const tidy = p => String(p ?? '').normalize('NFC').trim().replace(/\s+/g, ' ')

// The key itself, or the key from the passphrase with the salt as base64url.
const keyFor = (opens, opener, phrase) => opens === 'open' ? importKey(bytesToBase64url(opener)) : deriveKeyPbkdf2(phrase, bytesToBase64url(opener), ITERATIONS)
// What the encryption protects beside the secret: the label, and for one person also whose key it is and the locked key.
const guarded = (opens, label, opener) => opens === 'person' ? join(label, opener) : label

// ---------- seal ----------
/** The bytes of a sealed secret. opens: 'passphrase' (the default), 'open', or 'person' with to: their public key, see
 *  send-keys.js. endsAt: a Date, or null for no end. */
export async function seal({ text, template = '', opens = 'passphrase', passphrase, to, endsAt, now = Date.now() }) {
    if (!Object.hasOwn(TYPES, opens)) fail('ETYPE', 'Choose how it opens: open, passphrase or person.')
    if (typeof text !== 'string') fail('ETEXT', 'The secret has to be text.')
    if (template && !/^[a-z0-9-]{1,32}$/.test(template)) fail('ETEMPLATE', 'A template name is 1 to 32 small letters, digits or hyphens.')
    const phrase = tidy(passphrase)
    if (opens === 'passphrase' && !phrase) fail('EPASSPHRASE', 'Type a passphrase, or switch it off.')
    if (opens !== 'passphrase' && phrase) fail('EPASSPHRASE', 'A passphrase was given, but this type does not use one.')
    if (opens === 'person' && !isPersonKey(to)) fail('ERECIPIENT', 'Choose the public key of the person who can open it: RSA-OAEP, 4096 bits.')
    if (opens !== 'person' && to) fail('ERECIPIENT', 'The key of a person was given, but this type does not use one.')

    let end = 0
    if (endsAt !== null) {
        if (!(endsAt instanceof Date) || !(endsAt.getTime() > now)) fail('EDATE', 'Choose an end date in the future.')
        end = Math.ceil(endsAt.getTime() / QUARTER)                              // rounded up, so it never ends early
        if (end > 0xffffff) fail('EDATE', 'That end date is too far away.')
    }
    const label  = Uint8Array.of(FORMAT_VERSION << 4 | TYPES[opens], end >> 16, end >> 8 & 255, end & 255, 0)
    const { opener, key } = opens === 'person' ? await lockTo(to) : { opener: randomBytes(OPENER[opens]) }
    const enc    = new TextEncoder(), name = enc.encode(template)
    const inside = join(Uint8Array.of(name.length), name, enc.encode(text))
    const all    = join(label, opener, await encryptBytes(key ?? await keyFor(opens, opener, phrase), inside, guarded(opens, label, opener)))
    return join(all, checksum(all))
}

/** A fresh key, and what stands for it in the open: whose key it needs, and the key locked to that. */
async function lockTo(publicKey) {
    const raw = randomBytes(KEY)
    const opener = join(await fingerprintBytes(publicKey), await wrapBytes(publicKey, raw))
    return { opener, key: await importKey(bytesToBase64url(raw), ['encrypt'], { extractable: false }) }
}

// ---------- read the label, before anything is opened ----------
/** { version, opens, needs, endsAt, ended }, or an error that says what to do. For one person also `to`, the fingerprint of
 *  the key it needs, as sgit writes it. Nothing here is proven until open() works. */
export function inspect(bytes, { now = Date.now() } = {}) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 1 + CHECK) fail('EDAMAGED', DAMAGED)
    const sum = checksum(bytes.subarray(0, -CHECK))
    if (sum[0] !== bytes.at(-2) || sum[1] !== bytes.at(-1)) fail('EDAMAGED', DAMAGED)
    const version = bytes[0] >> 4, type = bytes[0] & 15
    if (version !== FORMAT_VERSION) fail('EVERSION', 'This secret needs a different version of this page. Load the page again. If that does not help, ask the sender for a new one.', { version })
    const opens = Object.keys(TYPES).find(k => TYPES[k] === type)
    if (!opens) fail('ETYPE', 'This secret opens in a way this page does not know. Load the page again. If that does not help, ask the sender for a new one.', { type })
    if (bytes.length < LABEL + CHECK) fail('EDAMAGED', DAMAGED)
    if (bytes[4]) fail('ESERVER', 'This secret has a limit on how often it opens. This page cannot count that, so it does not open it.', { openings: bytes[4] })
    if (bytes.length < LABEL + OPENER[opens] + IV + 1 + TAG + CHECK) fail('EDAMAGED', DAMAGED)
    const end = bytes[1] << 16 | bytes[2] << 8 | bytes[3]
    const endsAt = end ? new Date(end * QUARTER) : null
    const seen = { version, opens, needs: { open: 'nothing', passphrase: 'passphrase', person: 'key' }[opens], endsAt, ended: !!endsAt && now >= endsAt.getTime() }
    return opens === 'person' ? { ...seen, to: `sha256:${bytesToHex(bytes.subarray(LABEL, LABEL + FINGERPRINT_BYTES))}` } : seen
}

// ---------- open ----------
/** { text, template, endsAt }. Checks the end date first, so nobody types a passphrase for nothing. For one person:
 *  privateKey, a CryptoKey. It may be one that nobody can take out of the browser. */
export async function open(bytes, { passphrase, privateKey, now = Date.now() } = {}) {
    const { opens, endsAt, ended, to } = inspect(bytes, { now })
    if (ended) fail('EENDED', `This secret ended on ${endsAt.toISOString().slice(0, 16).replace('T', ' ')} UTC. Ask the sender for a new one.`, { endsAt })
    if (opens === 'person' && !isPersonKey(privateKey, 'private')) fail('EPERSON', `This was made for one person's key, ${to}. It opens only with that key.`, { to })
    const phrase = tidy(passphrase)
    if (opens === 'passphrase' && !phrase) fail('EPASSPHRASE', 'This secret needs a passphrase. Ask the sender for it.')

    const n   = LABEL + OPENER[opens], opener = bytes.subarray(LABEL, n)
    let inside
    try {
        const key = opens === 'person' ? await importKey(bytesToBase64url(await unwrapBytes(privateKey, opener.subarray(FINGERPRINT_BYTES))), ['decrypt'], { extractable: false }) : await keyFor(opens, opener, phrase)
        inside = await decryptBytes(key, bytes.subarray(n, -CHECK), guarded(opens, bytes.subarray(0, LABEL), opener))
    } catch (e) {
        if (e.code !== 'EDECRYPT' && !(opens === 'person' && e.code === 'EKEY')) throw e
        if (opens === 'person') fail('EOPEN', `It did not open. It needs the key ${to}. If this is that key, it was changed on the way. Ask the sender for a new one.`, { to })
        fail('EOPEN', opens === 'open' ? 'It did not open. It was changed on the way. Ask the sender for a new one.'
            : 'It did not open. Check each word with the sender. If the words are right, it was changed on the way. Ask for a new one.')
    }
    const len = inside[0]
    if (len > 32 || 1 + len > inside.length) fail('ECONTENT', 'It opened, but this page does not know this kind of content. Load the page again.')
    const read = b => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b)
    try { return { text: read(inside.subarray(1 + len)), template: read(inside.subarray(1, 1 + len)), endsAt } }
    catch { fail('ECONTENT', 'It opened, but it does not hold text that this page can show.') }
}

// ---------- the key of a file, locked ----------
/** The 43 characters of a file's key, locked with a passphrase or to one person, as "s.…" for a link. The file has its own end. */
export async function sealKey({ keyString, opens, passphrase, to, endsAt = null }) {
    if (!isKeyString(keyString)) fail('ETEXT', 'The key of a file is 43 characters.')
    if (opens !== 'passphrase' && opens !== 'person') fail('ETYPE', 'Choose how the key opens: passphrase or person.')
    return toText(await seal({ text: keyString, template: KEY_TEMPLATE, opens, passphrase, to, endsAt }))
}

/** The 43 characters back. A sealed secret that is not the key of a file is refused, with code ECONTENT. */
export async function openKey(sealedKey, how) {
    const { text, template } = await open(fromText(sealedKey), how)
    if (template !== KEY_TEMPLATE || !isKeyString(text)) fail('ECONTENT', 'It opened, but it does not hold the key of a file.')
    return text
}

// ---------- the same bytes as text: for a link, a QR code or a block of text ----------
export const toText = bytes => MARK + bytesToBase64url(bytes)
export const toLink = (bytes, page) => `${page}#${toText(bytes)}`

/** The bytes back, from a whole link or from the text alone. For a block with other words in it: link.findSecret first. */
export function fromText(input) {
    const s = String(input ?? ''), t = s.slice(s.indexOf('#') + 1).replace(/\s+/g, '')
    if (!t.startsWith(MARK)) fail('EMARK', 'This is not a sealed secret.')
    const body = t.slice(MARK.length)
    if (!/^[A-Za-z0-9_-]+$/.test(body) || body.length % 4 === 1) fail('EDAMAGED', DAMAGED)
    return base64urlToBytes(body)
}
