/* file-lock.mjs: how a persona locks its own files, before any place gets them (Issues__Send #508). No page uses it yet. The six points of security of 31 December 2026 are marked (1) to (6).
 *
 *   const lock = fileLock({ send, kc, keys })      send: the release of the Send API; kc: ../secret/key-card.mjs; keys: async () => the keys of the persona, as keystore.js gives them
 *   const lock = await lockHere(send)              the same, for the persona of this tab
 *   lock.why()                                     '' when this persona can keep files, else a sentence that says why not and what to do. For before a press is offered
 *   lock.seal(bytes, { id, from })  -> Blob        id: the id that the place gave before the write; none when it gives none. from: the id of the file that it was made from
 *   lock.open(bytes, { id })        -> { bytes, bound }      bound: false when the file does not say its id, because its place gave none; the caller compares the hash in the persona's list (5)
 *   lock.opensWith(bytes)           -> [fingerprint]   the keys that open this file, read from its head: nothing is opened, and nothing in it is believed. For the question before a key is removed: how many files only that key opens
 *   lock.left()                     -> number      how many keys no file is locked for, because the persona has more than 16. The page says it
 *   lock.sealed(bytes)              -> boolean     are these bytes of this form? For a place, which takes nothing else
 *
 * The form:  "send.file" | version, 1 byte | length of the head, 4 bytes | the head, JSON | what is encrypted, with its tag | the signatures, 64 bytes each
 *   head     { id, from, iv, keys, signs }   keys: the key of this file, locked to each key of the persona by sealKey() of the API, the same code and form as a key for one person (2)
 *   (1) each seal has a new random key of 256 bits and a new random IV, also for the same bytes and the same id
 *   (3) everything up to the head's end is protected by the encryption: a place cannot give a file under another id, or as another version of the form
 *   (4) signed with the key of the persona's card, over the SHA-256 of all that stands before the signatures, and checked before anything is decrypted. The public key of a persona is public, so
 *       without it anybody, the place too, could make a file that opens. Each key that a file is locked for signs it, so that a key which stays can both open and check a file when another one goes. While one of them has no card, nothing is locked: its files could not be checked later
 *   (6) no name, folder or word stands outside what is encrypted
 * Whoever holds the file sees: its id, the id of what it was made from, how large it is, and the fingerprints of the keys that open it, so also that two files are of the same persona.
 * A key for one exchange (until) is left out: it goes after a day. A key from before the persona (before) opens what it can, and no file is locked for it: it is not in the file of the persona, so another device has it not.
 * This module makes no key and mends none. Whoever removes a key has to say before it that files which only this key opens will open no more: a key opens only files that were written after it was made. */
import { no } from './place-fault.mjs'

const enc = s => new TextEncoder().encode(s), MARK = enc('send.file'), VERSION = 1, HEAD = MARK.length + 5, SIGN = 64, MOST = { head: 65536, keys: 16 }
const DOMAIN = { seal: enc('send.sgit.ai file v1\n'), sign: enc('send.sgit.ai file signed v1\n') }
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
const sha256 = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), text = s => typeof s === 'string' && /^[\w-]{0,200}$/.test(s)
const NONE = 'This persona has no key that signs, so nobody could tell its files from those of a stranger. Make a card on Keys, and try again.'
const HALF = 'A key of this persona has no card yet, and files that are kept now could be lost with it. Make its card on Keys, and try again.'
const UNSIGNED = 'The signature of this file does not fit the keys that this persona has here. Nothing of it was opened, and the file stays where it is.'
const CHANGED = 'This file is not as it was written. Nothing of it was opened, and it stays where it is.'

/** The parts of a file, before anything in it is believed, or null when it has not this form. */
function parts(b) {
    if (!(b instanceof Uint8Array) || b.length < HEAD || !MARK.every((x, i) => b[i] === x)) return null
    if (b[MARK.length] !== VERSION) return { version: b[MARK.length] }
    const n = new DataView(b.buffer, b.byteOffset, b.length).getUint32(MARK.length + 1), at = HEAD + n; if (n > MOST.head || at > b.length) return null
    let h; try { h = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(HEAD, at))) } catch { return null }
    const { id, from, iv, keys, signs } = h ?? {}
    if (!text(id) || from !== undefined && !text(from) || typeof iv !== 'string' || !/^[\w-]{16}$/.test(iv) || !Array.isArray(keys) || !keys.length || keys.length > MOST.keys || !keys.every(k => typeof k === 'string') || !Number.isInteger(signs) || signs < 1 || signs > MOST.keys) return null
    const end = b.length - signs * SIGN; if (end < at + 16) return null
    return { version: VERSION, id, iv, keys, before: b.subarray(0, at), body: b.subarray(at, end), signed: b.subarray(0, end), signs: Array.from({ length: signs }, (_, i) => b.subarray(end + i * SIGN, end + (i + 1) * SIGN)) }
}

export function fileLock({ send, kc, keys }) {
    const { bytesToBase64url, base64urlToBytes, randomBytes } = send.crypto
    /** The keys that stay, each with what checks its signature. A card that is not the one of its key counts as none. Its date is not asked: a wrong clock is no reason to lose one's files. */
    async function mine() {
        const all = (await keys()).filter(k => !k.until)
        return Promise.all(all.map(async k => { const c = k.card && await kc.readCard(base64urlToBytes(k.card), { now: Infinity }).catch(() => null); return { ...k, check: c && c.fingerprint === k.fingerprint ? c.signKey : null } }))
    }
    /** The keys that a file is locked for: the first 16 of those that stay. Cut only here: what is there already opens with any key. */
    const staying = async () => (await mine()).filter(k => !k.before), whole = k => k.check && k.signingKey, lacks = all => !all.some(whole) ? NONE : all.every(whole) ? '' : HALF
    const locks = p => p.keys.map(k => { try { return send.secret.inspect(send.secret.fromText(k)).to } catch { return null } })          // whose key opens each one
    const aes = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [use]), extra = before => join(DOMAIN.seal, before), toSign = async signed => join(DOMAIN.sign, await sha256(signed))
    return {
        async why() { return lacks((await staying()).slice(0, MOST.keys)) },
        async left() { return Math.max(0, (await staying()).length - MOST.keys) },
        opensWith: b => { const p = parts(b); return p?.version === VERSION ? locks(p).filter(Boolean) : [] },
        sealed: b => parts(b)?.version === VERSION,
        async seal(bytes, { id, from } = {}) {
            const all = (await staying()).slice(0, MOST.keys), not = lacks(all); if (not) no('ECANNOT', not)
            const raw = randomBytes(32), iv = randomBytes(12), keyString = bytesToBase64url(raw)
            const locked = await Promise.all(all.map(async k => send.secret.sealKey({ keyString, opens: 'person', to: (await send.keys.readPublicKey(k.publicText)).publicKey })))
            const head = enc(JSON.stringify({ id: id ?? '', from, iv: bytesToBase64url(iv), keys: locked, signs: all.length })), size = new Uint8Array(4); new DataView(size.buffer).setUint32(0, head.length)
            const before = join(MARK, Uint8Array.of(VERSION), size, head)
            const signed = join(before, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: extra(before) }, await aes(raw, 'encrypt'), bytes))), what = await toSign(signed)
            const signs = await Promise.all(all.map(async k => { const s = await kc.signBytes(k.signingKey, what); return await kc.verifyBytes(k.check, s, what) ? s : no('ECANNOT', 'The key that signs is not the one of its card. Nothing was kept.') }))
            return parts(join(before, new Uint8Array(16), ...signs)) ? new Blob([signed, ...signs]) : no('ECANNOT')          // never a file that this page would not read again
        },
        async open(bytes, { id } = {}) {
            const p = parts(bytes); if (!p) no('EDAMAGED'); if (p.version !== VERSION) no('ECANNOT', 'A newer version of Send made this file.')
            const all = await mine(), to = locks(p), pick = all.map(k => [k, p.keys[to.indexOf(k.fingerprint)]]).find(([, k]) => k)
            if (!pick) no('ENOKEY')
            const what = await toSign(p.signed), fits = await Promise.all(all.filter(k => k.check).flatMap(k => p.signs.map(s => kc.verifyBytes(k.check, s, what)))); if (!fits.includes(true)) no('EDAMAGED', UNSIGNED)
            if (p.id && p.id !== id) no('EDAMAGED', 'The place gave another file than the one that was asked for. Nothing of it was opened.')
            try {
                const raw = base64urlToBytes(await send.secret.openKey(pick[1], { privateKey: pick[0].privateKey }))
                return { bytes: new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64urlToBytes(p.iv), additionalData: extra(p.before) }, await aes(raw, 'decrypt'), p.body)), bound: !!p.id }
            } catch { no('EDAMAGED', CHANGED) }
        },
    }
}

/** The lock of the persona of this tab. */
export async function lockHere(send) { const [kc, { myKeys }] = await Promise.all([import('../secret/key-card.mjs'), import('./keystore.js')]); return fileLock({ send, kc, keys: () => myKeys.list() }) }
