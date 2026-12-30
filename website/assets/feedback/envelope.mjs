/* envelope.mjs: one message of feedback, signed by the device that wrote it and encrypted for the one who reads the lane (Issues__Send #228).
 * The pattern is riskmandate.ai's review box (a fresh AES-GCM key wrapped with RSA-OAEP, a P-256 key of the browser), with what it leaves out
 * put in: the key it is for comes with the picture that set feedback up, never from the page; the signature covers everything, and the head
 * binds it to that one key; a signer is known only once its card was handed over (the tool keeps the list); every message has an id, so one
 * sent twice counts once. Only the encryption that exists is used: send.crypto of the pinned API, and Web Crypto for ECDSA.
 *
 *   record({ on, version, w, h, text, image })       -> the record, with a fresh id and the time
 *   record({ ..., image, to: { name, fingerprint } }) -> version 2: a picture closed for one of our agents, which the reader hands on and
 *                                                      cannot open (#963). An older reader refuses it as "made by a newer Send" (security).
 *   seal({ send, record, signer, to, card })         -> the payload for the lane: base64 text
 *   open({ send, payload, privateKey, me, signers }) -> { record, signer, card } after every check, or an EnvelopeError
 *
 * Bytes: [1 version, the record's own: 1, or 2 with "for whom"][8 recipient fingerprint][512 wrapped key][AES-GCM of the inner JSON]. Inner: { r: record, s: signature, k: signer, c: card }.
 * The signature: ECDSA P-256 with SHA-256 over DOMAIN, the 9 bytes of the head and the record's bytes. */
export const V = 1, V2 = 2, DOMAIN = 'send.sgit.ai feedback v1\n'
/** image: a picture is written as base64 three times on its way into the payload, so 1.75 MB of it are 4.15 MB there, and the rest is for the words. */
export const LIMITS = { text: 20_000, image: 1_750_000, payload: 4_400_000, future: 2 * 86_400_000, past: 30 * 86_400_000 }
export const SIGN = { name: 'ECDSA', hash: 'SHA-256' }          // these few are for answers.mjs too
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }, IMAGES = ['image/png', 'image/jpeg', 'image/webp']
const subtle = () => globalThis.crypto.subtle
export const encode = s => new TextEncoder().encode(s)
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
export const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
export const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
const sha256 = async bytes => new Uint8Array(await subtle().digest('SHA-256', bytes))
const SPKI_P256 = Uint8Array.from('3059301306072a8648ce3d020106082a8648ce3d030107034200'.match(/../g), x => parseInt(x, 16))
export const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s) }
export const unb64 = text => { if (typeof text !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) throw new EnvelopeError('damaged'); return Uint8Array.from(atob(text), c => c.charCodeAt(0)) }
export const canonical = v => Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v)

export class EnvelopeError extends Error { constructor(code) { super(SAY[code] ?? code); this.name = 'EnvelopeError'; this.code = code } }
export const SAY = {
    damaged: 'This is not a message of feedback, or it is damaged.', newer: 'This message was made by a newer Send.', forOther: 'This message is for another key.',
    unsigned: 'This message has no signature that fits it.', unknown: 'This message is signed by a key that was never handed over.', time: 'The time in this message cannot be right.',
    big: 'This message is too large for the lane.',
}

/** The fingerprint of a signing key, as sgit and the key cards write it: sha256: and 16 hex of the SPKI DER. */
export const signerOf = async publicKey => `sha256:${hex((await sha256(join(SPKI_P256, new Uint8Array(await subtle().exportKey('raw', publicKey))))).subarray(0, 8))}`

/** on: the address of the page (path only); version: of the site; w, h: the window; image: { type, bytes } or null. answers: the public key of this device for answers (answers.mjs), as text;
 *  choice: { ask, pick }, the answer to a question: its id, and the number of the button. reply: the answers to a debrief or to several questions (cleanReply in answers.mjs). */
export function record({ on, version, w, h, text, image = null, answers = null, choice = null, reply = null, to = null, now = Date.now(), id = hex(globalThis.crypto.getRandomValues(new Uint8Array(16))) }) {
    if (typeof text !== 'string' || !text.trim() || text.length > LIMITS.text) throw new TypeError('text: 1 to 20,000 letters')
    if (typeof on !== 'string' || !on.startsWith('/') || /[?#]/.test(on) || on.length > 300) throw new TypeError('on: the path of a page, without ? or #')
    if (image && (!IMAGES.includes(image.type) || !(image.bytes instanceof Uint8Array) || image.bytes.length > LIMITS.image)) throw new TypeError('image: png, jpeg or webp, up to 1.75 MB')
    if (to && !forWhom(to)) throw new TypeError('to: { name, fingerprint }, the whole SHA-256 of the SPKI of one of our agents')
    if (to && !image) throw new TypeError('to: only with the picture that is closed for them')
    return { v: to ? V2 : V, id, at: Math.floor(now), on, version: String(version ?? ''), w: Math.round(w) || 0, h: Math.round(h) || 0, text, ...(answers ? { answers } : {}), ...(choice ? { choice } : {}), ...(reply ? { reply } : {}), ...(image ? { image: { type: image.type, data: b64(image.bytes) } } : {}), ...(to ? { for: { name: to.name, fingerprint: to.fingerprint } } : {}) }
}
/** A picture as a version 2 record carries it, checked where it is read, as anybody can make an envelope without record() (security):
 *  a kind of IMAGES, base64 of at most LIMITS.image bytes, and the first bytes of that kind. */
const MAGIC = { 'image/png': [[0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]], 'image/jpeg': [[0, [0xff, 0xd8, 0xff]]], 'image/webp': [[0, [0x52, 0x49, 0x46, 0x46]], [8, [0x57, 0x45, 0x42, 0x50]]] }
export function picture(image) {
    if (!image || typeof image !== 'object' || Object.keys(image).sort().join() !== 'data,type' || !IMAGES.includes(image.type) || typeof image.data !== 'string' || image.data.length > Math.ceil(LIMITS.image / 3) * 4) return false
    let bytes; try { bytes = unb64(image.data) } catch { return false }
    return bytes.length <= LIMITS.image && MAGIC[image.type].every(([at, m]) => m.every((x, i) => bytes[at + i] === x))
}
/** "For whom", as a version 2 record carries it, signed with the rest: a name of 1 to 100 letters and sha256: with 64 hex. */
export const forWhom = f => !!f && typeof f === 'object' && Object.keys(f).sort().join() === 'fingerprint,name' && typeof f.name === 'string' && f.name.trim().length > 0 && f.name.length <= 100 && /^sha256:[0-9a-f]{64}$/.test(f.fingerprint)

/** signer: { privateKey, publicKey } of this device's P-256 key. to: { encryptKey } (RSA-OAEP, from the picture). card: this device's key card,
 *  bytes, for the first message (the reader pins it), or null. */
export async function seal({ send, record: r, signer, to, card = null }) {
    if (r?.v !== V && r?.v !== V2) throw new TypeError('record: version 1 or 2')
    const head = join(Uint8Array.of(r.v), await send.crypto.fingerprintBytes(to.encryptKey)), body = encode(canonical(r))
    const sig = new Uint8Array(await subtle().sign(SIGN, signer.privateKey, join(encode(DOMAIN), head, body)))
    const inner = encode(JSON.stringify({ r: b64(body), s: b64(sig), k: await signerOf(signer.publicKey), ...(card ? { c: b64(card) } : {}) }))
    const key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key))
    const bytes = join(head, await send.crypto.wrapBytes(to.encryptKey, raw), await send.crypto.encryptBytes(key, inner, join(encode(DOMAIN), head)))
    const text = b64(bytes); if (text.length > LIMITS.payload) throw new EnvelopeError('big')
    return text
}

/** privateKey: the reader's RSA key. me: its public key (for the head). signers: Map of fingerprint -> P-256 public key, from the pinned cards;
 *  a card that comes with the message is given back, never trusted here. Gives { record, signer, card }. */
export async function open({ send, payload, privateKey, me, signers, now = Date.now() }) {
    if (typeof payload !== 'string' || payload.length > LIMITS.payload) throw new EnvelopeError('big')
    const bytes = unb64(payload), W = send.crypto.WRAPPED_BYTES
    if (bytes.length < 9 + W + send.crypto.OVERHEAD) throw new EnvelopeError('damaged')
    if (bytes[0] !== V && bytes[0] !== V2) throw new EnvelopeError(bytes[0] > V2 && bytes[0] < 32 ? 'newer' : 'damaged')
    const head = bytes.subarray(0, 9); if (!same(head.subarray(1), await send.crypto.fingerprintBytes(me))) throw new EnvelopeError('forOther')
    let inner
    try {
        const raw = await send.crypto.unwrapBytes(privateKey, bytes.subarray(9, 9 + W)), key = await send.crypto.importKey(send.crypto.bytesToBase64url(raw), ['decrypt'], { extractable: false })
        inner = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await send.crypto.decryptBytes(key, bytes.subarray(9 + W), join(encode(DOMAIN), head))))
    } catch { throw new EnvelopeError('damaged') }
    if (!inner || typeof inner.r !== 'string' || typeof inner.s !== 'string' || typeof inner.k !== 'string') throw new EnvelopeError('unsigned')
    const body = unb64(inner.r), card = inner.c ? unb64(inner.c) : null, signKey = signers.get(inner.k)
    if (!signKey) throw Object.assign(new EnvelopeError('unknown'), { signer: inner.k, card })
    if (!await subtle().verify(SIGN, signKey, unb64(inner.s), join(encode(DOMAIN), head, body)).catch(() => false)) throw new EnvelopeError('unsigned')
    let r; try { r = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)) } catch { throw new EnvelopeError('damaged') }
    if (r?.v !== bytes[0] || !/^[0-9a-f]{32}$/.test(r.id) || typeof r.text !== 'string' || typeof r.on !== 'string' || !Number.isFinite(r.at)) throw new EnvelopeError('damaged')
    if (r.v === V2 ? !forWhom(r.for) || !picture(r.image) : 'for' in r) throw new EnvelopeError('damaged')          // version 2 is a picture for somebody, and only version 2 says for whom
    if (canonical(r) !== new TextDecoder().decode(body)) throw new EnvelopeError('damaged')          // one way to write one record: nothing hidden beside it
    if (r.at > now + LIMITS.future || r.at < now - LIMITS.past) throw new EnvelopeError('time')
    return { record: r, signer: inner.k, card }
}

/** A signing key for this device: it cannot be taken out of the browser. It is kept as a CryptoKey in the account's IndexedDB: a key at rest
 * in the browser, which Send does not do elsewhere. That is accepted for feedback only (security round 170, Info a): the worst a copy of it
 * can do is sign feedback as this device, and only a device that the reader pinned after comparing is trusted. */
export const makeSigner = () => subtle().generateKey(P256, false, ['sign', 'verify'])
