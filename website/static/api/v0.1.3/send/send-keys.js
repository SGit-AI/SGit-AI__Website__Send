/* send-keys.js, api.send.sgit.ai v0.1.3
 *
 * NOT REVIEWED FOR SECURITY YET (issue 173 of SovereignWebsite/Issues__Send). Do not use it for a real secret.
 *
 * One person's key pair: whoever has the public half can lock something, and only the private half opens it. It is the
 * kind that sgit makes, RSA-OAEP with SHA-256, 4096 bits, so a key from `sgit pki` works here and the other way round. Its
 * fingerprint is sgit's too: "sha256:" and the first 16 hex characters of SHA-256 of the public key as SPKI DER.
 *
 * For a link the public key is "to." and, in base64url, the SPKI DER and its 2 byte checksum. The checksum finds
 * damage. Whose key it is, nothing here can say: two people compare the fingerprint, on a call for example.
 *
 * The private half has a short form too, "private." and 687 characters after it, small enough for one picture. It is for keys that
 * are published on purpose, to test and to learn: the mark is a word, so that people and programs see what it is. It is not
 * locked. Never use it for a key that has to stay private: that is what the backup is for.
 *
 * Nothing here stores or sends anything. A page keeps the private half as a CryptoKey that cannot be taken out again,
 * and gives the person one backup, locked with a passphrase in the format of send-secret.js.
 *
 * Every error has a code: ENOKEY, EPRIVATE, EDAMAGED, EVERSION, EKEYTYPE, EFINGERPRINT, and for a backup those of send-secret.js.
 */
import { base64urlToBytes, bytesToBase64url, bytesToHex, isPersonKey, spkiBytes, fingerprintBytes, RSA_OAEP, RSA_BITS } from './send-crypto.js'
import { seal, open, checksum, fromText, toText, tidy } from './send-secret.js'
import { RECIPIENT, PRIVATE } from './send-link.js'

export const BACKUP_TEMPLATE = 'private-key'
const CHECK = 2
const fail = (code, message, more = {}) => { throw Object.assign(new Error(message), { code, ...more }) }
const KIND = 'This is not the kind of key that we use. It has to be RSA, 4096 bits, for encryption, as sgit makes it.'

const subtle  = () => globalThis.crypto.subtle
const base64  = bytes => bytesToBase64url(bytes).replace(/-/g, '+').replace(/_/g, '/').replace(/^(.*)$/, s => s + '='.repeat(-s.length & 3))
const block   = (name, der) => `-----BEGIN ${name}-----\n${base64(der).replace(/.{1,64}/g, '$&\n')}-----END ${name}-----\n`
const blocks  = (name, text) => [...text.matchAll(new RegExp(`-----BEGIN ${name}-----([A-Za-z0-9+/=\\s]+)-----END ${name}-----`, 'g'))]
    .map(m => { try { return base64urlToBytes(m[1].replace(/[\s=]+/g, '')) } catch { return fail('EDAMAGED', 'This key is damaged or incomplete. Copy all of it again.') } })

// ---------- making one ----------
/** { publicKey, privateKey }. extractable: true only while a backup is made; see importPrivateKey for the one to keep. */
export function makeKeyPair({ extractable = true } = {}) {
    return subtle().generateKey({ ...RSA_OAEP, modulusLength: RSA_BITS, publicExponent: Uint8Array.of(1, 0, 1) }, extractable, ['encrypt', 'decrypt'])
}

/** "sha256:" and 16 hex characters, the same as sgit's. */
export async function fingerprint(publicKey) {
    return `sha256:${bytesToHex(await fingerprintBytes(publicKey))}`
}

/**
 * What two people read to each other to compare a key: the first 32 hex characters of the same SHA-256, in groups of four.
 * It starts like the fingerprint. 16 characters are enough to name a key, and few enough that somebody with a lot of
 * computers could make another key with the same ones; with 32 that is out of reach.
 */
export async function compareText(publicKey) {
    const all = new Uint8Array(await subtle().digest('SHA-256', await spkiBytes(publicKey)))
    return bytesToHex(all.slice(0, 16)).match(/.{4}/g).join(' ')
}

// ---------- the public half ----------
export const publicKeyPem = async publicKey => block('PUBLIC KEY', await spkiBytes(publicKey))

/** The short text for a link, "to.…", 739 characters. */
export async function publicKeyText(publicKey) {
    if (!isPersonKey(publicKey)) fail('EKEYTYPE', KIND)
    const der = await spkiBytes(publicKey), all = new Uint8Array(der.length + CHECK)
    all.set(der); all.set(checksum(der), der.length)
    return RECIPIENT + bytesToBase64url(all)
}

async function importPublic(der) {
    let key
    try { key = await subtle().importKey('spki', der, RSA_OAEP, true, ['encrypt']) } catch { fail('EKEYTYPE', KIND) }
    if (!isPersonKey(key)) fail('EKEYTYPE', KIND)
    return key
}

/**
 * { publicKey, fingerprint } from whatever a person pastes: a "PUBLIC KEY" block (PEM), the bundle that sgit exports, a
 * key file of an agent with that bundle in it, our short text, or a link that holds the short text.
 */
export async function readPublicKey(input) {
    let text = String(input ?? '').trim(), said = null
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text) || /\bprivate\.[\w-]{20}/.test(text) || (/"kty"/.test(text) && /"d"\s*:/.test(text))) fail('EPRIVATE', 'This is a private key. Do not give it to anybody, and do not paste it here. Ask for the public key.')
    if (text.startsWith('{')) {
        let o
        try { o = JSON.parse(text) } catch { fail('EDAMAGED', 'This key file is damaged or incomplete. Copy all of it again.') }
        const bundle = o.bundle && typeof o.bundle === 'object' ? o.bundle : o
        if (typeof bundle.encrypt !== 'string') fail('ENOKEY', 'There is no public key for encryption in this file.')
        text = bundle.encrypt; said = [bundle.fingerprint, o.fingerprint].filter(f => typeof f === 'string')
    }
    const found = /(?:^|[#\s])to\.([\w\s-]+)/.exec(text)
    let ders = blocks('PUBLIC KEY', text)
    if (!ders.length && found) {
        const body = found[1].replace(/\s+/g, '')
        const all = body.length % 4 === 1 ? new Uint8Array(0) : base64urlToBytes(body), der = all.slice(0, -CHECK), sum = checksum(der)
        if (all.length <= CHECK || sum[0] !== all.at(-2) || sum[1] !== all.at(-1)) fail('EDAMAGED', 'This key is damaged or incomplete. Copy all of it again.')
        ders = [der]
    }
    if (!ders.length) fail(/BEGIN PUBLIC KEY/.test(text) ? 'EDAMAGED' : 'ENOKEY', /BEGIN PUBLIC KEY/.test(text) ? 'This key is damaged or incomplete. Copy all of it again.' : 'There is no public key in this text.')
    const good = []
    for (const der of ders) try { good.push(await importPublic(der)) } catch (e) { if (ders.length === 1) throw e }     // a key for signing may stand beside it
    if (!good.length) fail('EKEYTYPE', KIND)
    if (good.length > 1) fail('ENOKEY', 'There is more than one key in this text. Paste only the key of the person who can open it.')
    const publicKey = good[0], print = await fingerprint(publicKey)
    if (said?.some(f => f !== print)) fail('EFINGERPRINT', 'The fingerprint in this file is not the fingerprint of the key in it. Do not use it, and ask for the key again.')
    return { publicKey, fingerprint: print }
}

// ---------- the private half ----------
/** As PKCS8 PEM, which sgit and openssl read. Only for a key that is still extractable. Never show it, store it or send it as it is. */
export const privateKeyPem = async privateKey => block('PRIVATE KEY', new Uint8Array(await subtle().exportKey('pkcs8', privateKey)))

/** { publicKey, privateKey, fingerprint } from PKCS8 PEM or from our short form. The private key that comes back cannot be taken out of the browser, unless extractable says so. */
export async function importPrivateKey(pem, { extractable = false } = {}) {
    const text = String(pem ?? ''), short = /\bprivate\.([\w\s-]+)/.exec(text)
    const der = short ? await fromPrimes(short[1].replace(/\s+/g, '')) : blocks('PRIVATE KEY', text)[0]
    if (!der) fail('ENOKEY', 'There is no private key in this text.')
    let whole, publicKey, privateKey
    try {
        whole = await subtle().importKey('pkcs8', der, RSA_OAEP, true, ['decrypt'])                        // for a moment, to take the public half from it
        const { n, e } = await subtle().exportKey('jwk', whole)
        publicKey  = await subtle().importKey('jwk', { kty: 'RSA', n, e }, RSA_OAEP, true, ['encrypt'])
        privateKey = extractable ? whole : await subtle().importKey('pkcs8', der, RSA_OAEP, false, ['decrypt'])
    } catch { fail('EKEYTYPE', KIND) }
    if (!isPersonKey(privateKey, 'private') || !isPersonKey(publicKey)) fail('EKEYTYPE', KIND)
    return { publicKey, privateKey, fingerprint: await fingerprint(publicKey) }
}

// ---------- the private half in its short form ----------
// 1 byte version, the two primes p and q of 256 bytes each, 2 bytes checksum. With e = 65537 all the rest follows from them.
const SHORT_VERSION = 1, PRIME = RSA_BITS / 16
const number = bytes => BigInt('0x' + bytesToHex(bytes))
const toBase64url = n => { const h = n.toString(16), even = h.length & 1 ? '0' + h : h; return bytesToBase64url(Uint8Array.from(even.match(/../g), x => parseInt(x, 16))) }
function inverse(a, m) {                                                        // the extended algorithm of Euclid
    let [r0, r1, s0, s1] = [m, a % m, 0n, 1n]
    while (r1) { const q = r0 / r1; [r0, r1, s0, s1] = [r1, r0 - q * r1, s1, s0 - q * s1] }
    if (r0 !== 1n) fail('EKEYTYPE', KIND)
    return (s0 + m) % m
}

/** "private." and the two primes, 695 characters. NOT LOCKED: whoever has it has the key. Only for a key that is meant to be public, for a test. */
export async function privateKeyText(privateKey) {
    if (!isPersonKey(privateKey, 'private')) fail('EKEYTYPE', KIND)
    const { p, q } = await subtle().exportKey('jwk', privateKey), all = new Uint8Array(1 + 2 * PRIME + CHECK)
    const [a, b] = [p, q].map(base64urlToBytes)
    if (a.length !== PRIME || b.length !== PRIME) fail('EKEYTYPE', KIND)
    all[0] = SHORT_VERSION; all.set(a, 1); all.set(b, 1 + PRIME); all.set(checksum(all.subarray(0, -CHECK)), all.length - CHECK)
    return PRIVATE + bytesToBase64url(all)
}

/** PKCS8 DER again, from the short form. */
async function fromPrimes(body) {
    const damaged = () => fail('EDAMAGED', 'This key is damaged or incomplete. Copy all of it again.')
    if (body.length % 4 === 1) damaged()
    const all = base64urlToBytes(body), sum = checksum(all.subarray(0, -CHECK))
    if (all.length <= CHECK || sum[0] !== all.at(-2) || sum[1] !== all.at(-1)) damaged()
    if (all[0] !== SHORT_VERSION) fail('EVERSION', 'This key was written by another version of this page. Load the page again.')
    if (all.length !== 1 + 2 * PRIME + CHECK) damaged()
    const p = number(all.subarray(1, 1 + PRIME)), q = number(all.subarray(1 + PRIME, 1 + 2 * PRIME)), e = 65537n
    if (p === q || !(p & q & 1n) || (p * q).toString(2).length !== RSA_BITS) fail('EKEYTYPE', KIND)
    const d = inverse(e, (p - 1n) * (q - 1n))
    const numbers = { n: p * q, e, d, p, q, dp: d % (p - 1n), dq: d % (q - 1n), qi: inverse(q, p) }
    const jwk = Object.fromEntries(Object.entries(numbers).map(([k, v]) => [k, toBase64url(v)]))
    try { return new Uint8Array(await subtle().exportKey('pkcs8', await subtle().importKey('jwk', { kty: 'RSA', ...jwk }, RSA_OAEP, true, ['decrypt']))) }
    catch { fail('EKEYTYPE', KIND) }
}

// ---------- the backup ----------
/** The private half, locked with a passphrase, as "s.…" (about 4,400 characters). There is no end date. */
export async function backupKey({ privateKey, passphrase }) {
    if (!tidy(passphrase)) fail('EPASSPHRASE', 'A backup needs a passphrase.')
    return toText(await seal({ text: await privateKeyPem(privateKey), template: BACKUP_TEMPLATE, opens: 'passphrase', passphrase, endsAt: null }))
}

/** What importPrivateKey gives, from a backup and its passphrase. */
export async function restoreKey(backup, { passphrase, extractable = false } = {}) {
    const { text, template } = await open(fromText(backup), { passphrase })
    if (template !== BACKUP_TEMPLATE) fail('ECONTENT', 'It opened, but it is not the backup of a key.')
    return importPrivateKey(text, { extractable })
}
