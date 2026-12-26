/* send-crypto.js, api.send.sgit.ai v0.1.3
 *
 * The one cryptographic primitive every other module uses: AES-256-GCM through the Web Crypto API, with a fresh
 * 12-byte IV in front of the ciphertext and GCM's 16-byte tag after it, exactly as send.sgraph.ai has stored
 * transfers since v0.1.0, so a payload made here opens there and the other way round. Keys travel as unpadded
 * base64url (32 bytes, 43 characters). Nothing here touches the network and nothing is stored.
 *
 * At the end is one small addition: a few bytes locked to one person's public key, RSA-OAEP, for send-secret.js.
 *
 * Runs in a browser on a secure context (https or localhost) and in Node 20 or later, where globalThis.crypto
 * is the same API.
 */

export const ALGORITHM  = 'AES-GCM'
export const KEY_BITS   = 256
export const IV_BYTES   = 12
export const TAG_BYTES  = 16
export const OVERHEAD   = IV_BYTES + TAG_BYTES                                 // an encrypted payload is exactly this much larger

const subtle = () => {
    const c = globalThis.crypto
    if (!c || !c.subtle) throw Object.assign(new Error('Web Crypto is not available: this needs a secure context (https or localhost)'), { code: 'ENOCRYPTO' })
    return c.subtle
}

export function randomBytes(n) {
    const out = new Uint8Array(n)
    globalThis.crypto.getRandomValues(out)
    return out
}

export function bytesToBase64url(bytes) {
    let s = ''
    for (const b of bytes) s += String.fromCharCode(b)
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function base64urlToBytes(str) {
    const s   = String(str || '').replace(/-/g, '+').replace(/_/g, '/')
    const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4))
    let bin
    try { bin = atob(s + pad) } catch (e) { throw Object.assign(new Error('not base64url'), { code: 'EBASE64', cause: e }) }
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
}

export function bytesToHex(bytes) {
    let s = ''
    for (const b of bytes) s += b.toString(16).padStart(2, '0')
    return s
}

export function toBytes(data) {
    if (data instanceof Uint8Array) return data
    if (data instanceof ArrayBuffer) return new Uint8Array(data)
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    if (typeof data === 'string') return new TextEncoder().encode(data)
    throw new TypeError('toBytes: expected bytes or a string')
}

export async function sha256Hex(data) {
    const buf = await subtle().digest('SHA-256', toBytes(data))
    return bytesToHex(new Uint8Array(buf))
}

/** A fresh AES-256-GCM key, extractable so it can be put in a link. */
export async function generateKey() {
    return subtle().generateKey({ name: ALGORITHM, length: KEY_BITS }, true, ['encrypt', 'decrypt'])
}

/** The key as the 43-character string a share link carries. */
export async function exportKey(key) {
    return bytesToBase64url(new Uint8Array(await subtle().exportKey('raw', key)))
}

/** The key back from that string. 32 bytes or it is refused. extractable: false for a key that nobody has to read again. */
export async function importKey(keyString, usages = ['encrypt', 'decrypt'], { extractable = true } = {}) {
    let raw
    try { raw = base64urlToBytes(keyString) } catch (e) { throw Object.assign(new Error('a key is 43 base64url characters'), { code: 'EKEY', cause: e }) }
    if (raw.length !== 32) throw Object.assign(new Error(`a key is 32 bytes (43 base64url characters), this one is ${raw.length} bytes`), { code: 'EKEY' })
    return subtle().importKey('raw', raw, { name: ALGORITHM, length: KEY_BITS }, extractable, usages)
}

export function isKeyString(s) {
    return /^[A-Za-z0-9_-]{43}$/.test(String(s || ''))
}

// The label is GCM's additional authenticated data: not encrypted, not in the payload, but covered by the tag.
const gcm = (iv, label) => label == null ? { name: ALGORITHM, iv } : { name: ALGORITHM, iv, additionalData: toBytes(label) }

/**
 * IV || ciphertext || tag, as one Uint8Array. A new IV every call; never reuse one with the same key.
 * label, optional: bytes or a string that travel in the open beside the payload and must not be changed. The payload
 * then opens only with exactly the same label. An empty label protects nothing: it is the same as no label.
 */
export async function encryptBytes(key, plaintext, label = null) {
    const iv = randomBytes(IV_BYTES)
    const ct = new Uint8Array(await subtle().encrypt(gcm(iv, label), key, toBytes(plaintext)))
    const out = new Uint8Array(iv.length + ct.length)
    out.set(iv, 0)
    out.set(ct, iv.length)
    return out
}

/** The plaintext back, or an error with code EDECRYPT when the key, the bytes or the label are wrong. */
export async function decryptBytes(key, payload, label = null) {
    const data = toBytes(payload)
    if (data.length < OVERHEAD) throw Object.assign(new Error('payload is shorter than an IV and a tag'), { code: 'EDECRYPT' })
    const iv = data.subarray(0, IV_BYTES)
    const ct = data.subarray(IV_BYTES)
    const algorithm = gcm(iv, label)                                              // outside the try: a label of the wrong type is a TypeError
    try {
        return new Uint8Array(await subtle().decrypt(algorithm, key, ct))
    } catch (e) {
        throw Object.assign(new Error('decryption failed: wrong key, or the bytes were changed'), { code: 'EDECRYPT', cause: e })
    }
}

/** PBKDF2-HMAC-SHA256 to an AES-256-GCM key: the derivation friendly tokens and simple tokens use. Since v0.1.3 the key
 *  cannot be taken out of the browser again, unless extractable says so: whoever needs it has the passphrase. */
export async function deriveKeyPbkdf2(passphrase, salt, iterations = 600000, { extractable = false } = {}) {
    const enc      = new TextEncoder()
    const material = await subtle().importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
    return subtle().deriveKey({ name: 'PBKDF2', salt: enc.encode(salt), iterations, hash: 'SHA-256' },
                              material, { name: ALGORITHM, length: KEY_BITS }, extractable, ['encrypt', 'decrypt'])
}

// ---------- one person's key: RSA-OAEP, 4096 bits, SHA-256, as sgit makes them ----------
export const RSA_BITS          = 4096
export const WRAPPED_BYTES     = RSA_BITS / 8                                  // what wrapBytes returns, always
export const FINGERPRINT_BYTES = 8
export const RSA_OAEP          = Object.freeze({ name: 'RSA-OAEP', hash: 'SHA-256' })

/** True for a key of the one kind that we use, public or private as asked. Another size or another hash is refused. */
export function isPersonKey(key, type = 'public') {
    const a = key?.algorithm, e = a?.publicExponent
    return key?.type === type && a?.name === 'RSA-OAEP' && a.hash?.name === 'SHA-256' && a.modulusLength === RSA_BITS
        && !!e && bytesToHex(e).replace(/^0+/, '') === '10001' && key.usages.includes(type === 'public' ? 'encrypt' : 'decrypt')
}

/** The public key as SPKI DER, the bytes inside a "PUBLIC KEY" PEM block. */
export async function spkiBytes(publicKey) {
    return new Uint8Array(await subtle().exportKey('spki', publicKey))
}

/** The first 8 bytes of SHA-256 of the SPKI DER: sgit writes them as "sha256:" and 16 hex characters. */
export async function fingerprintBytes(publicKey) {
    return new Uint8Array(await subtle().digest('SHA-256', await spkiBytes(publicKey))).slice(0, FINGERPRINT_BYTES)
}

/** A few bytes, for example an AES key, locked to one public key. 512 bytes. */
export async function wrapBytes(publicKey, bytes) {
    if (!isPersonKey(publicKey)) throw Object.assign(new TypeError('a public key is RSA-OAEP with SHA-256, 4096 bits'), { code: 'EKEYTYPE' })
    return new Uint8Array(await subtle().encrypt({ name: 'RSA-OAEP' }, publicKey, toBytes(bytes)))
}

/** The bytes back, or an error with code EDECRYPT when it is another key or the bytes were changed. */
export async function unwrapBytes(privateKey, wrapped) {
    if (!isPersonKey(privateKey, 'private')) throw Object.assign(new TypeError('a private key is RSA-OAEP with SHA-256, 4096 bits'), { code: 'EKEYTYPE' })
    try { return new Uint8Array(await subtle().decrypt({ name: 'RSA-OAEP' }, privateKey, toBytes(wrapped))) }
    catch (e) { throw Object.assign(new Error('unwrap failed: another key, or the bytes were changed'), { code: 'EDECRYPT', cause: e }) }
}
