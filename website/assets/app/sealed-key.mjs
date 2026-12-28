/* sealed-key.mjs: a person's own key inside an account of #507, never kept open (security's must 5, plan C, agreed by security on 26 Dec 2026).
 * Used only in an account; outside one, keystore.js keeps the key as it always did.
 *
 *   make({ send, storage, way, device })    -> { recovery, key }     the first need: a key pair, its private half sealed into the keyring file of
 *                                                                    #486 (keyring.mjs), opened by `way` (eight words or a passkey) or the recovery
 *                                                                    code, which is given back once and kept nowhere
 *   unlock({ storage, secret })              -> [{ fingerprint, publicText, privateKey }]   for this page only: privateKey cannot be taken out
 *   publicParts(storage)                     -> [{ fingerprint, publicText, created }]      the copy in the clear, to show before an unlock
 *   checked(fingerprint)                     -> true once this page's unlock found the clear copy the same as the sealed one
 *   makeOnlyHere(send)                       -> { fingerprint, publicText, privateKey }      an account of one tab: no file, no passkey, this page only
 *   passkeys(storage)                        -> { prfSalt, ids }                             what navigator.credentials.get needs to open it with a passkey
 *   addPasskey({ storage, secret, credentialId, prf, name })   a passkey as one more way, after the words or the code were given again
 *
 * At rest, under the account's own names: the sealed file (FILE), and the public parts in the clear (PUBLIC), so that a page can show the key
 * without an unlock. The clear copy can be changed by any page of this address, so it is compared with the sealed one at every unlock, and a key
 * that was not checked in this page is not given to share (security, plan C, Low 1). The private key is exported once, as bytes, sealed, and the
 * bytes are overwritten; at an unlock the opened bytes are imported as a key that cannot be taken out and overwritten. A string cannot be
 * overwritten in JavaScript: the sealed body is one, for as long as keyring.mjs builds it, and the session is locked right after. */
import * as K from '../secret/keyring.mjs'

export const FILE = 'send.sgit.ai.keyring-file', PUBLIC = 'send.sgit.ai.mykeys-public'
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }
const subtle = () => globalThis.crypto.subtle
const seen = new Set()          // the fingerprints that this page's unlock checked
const fault = (code, message) => Object.assign(new Error(message), { code })

export const publicParts = storage => { try { return JSON.parse(storage.getItem(PUBLIC)) ?? [] } catch { return [] } }
export const checked = fingerprint => seen.has(fingerprint)
export const hasFile = storage => !!storage.getItem(FILE)

export async function make({ send, storage, way, device = { id: 'this-browser', name: 'This browser' }, now = Date.now(), iterations }) {
    if (hasFile(storage)) throw fault('EHAVE', 'This identity has its key already.')
    const pair = await send.keys.makeKeyPair({ extractable: true })
    const pkcs8 = new Uint8Array(await subtle().exportKey('pkcs8', pair.privateKey))
    const recovery = K.makeRecovery()
    let session = null
    try {
        const fingerprint = await send.keys.fingerprint(pair.publicKey), publicText = await send.keys.publicKeyText(pair.publicKey), created = new Date(now).toISOString()
        session = await K.create({ ways: [way, { kind: 'recovery', code: recovery.bytes }], device, now, ...(iterations ? { iterations } : {}), items: { keys: [{ id: fingerprint, publicText, private: K.b64u(pkcs8), created }] } })
        storage.setItem(FILE, JSON.stringify(session.file)); storage.setItem(PUBLIC, JSON.stringify([{ fingerprint, publicText, created }]))
        const privateKey = await subtle().importKey('pkcs8', pkcs8, RSA, false, ['decrypt'])
        seen.add(fingerprint)
        return { recovery: recovery.text, key: { fingerprint, publicText, privateKey } }
    } finally { pkcs8.fill(0); recovery.bytes.fill(0); K.lockSession(session) }
}

export async function unlock({ storage, secret, now = Date.now(), extractable = false }) {
    let file; try { file = JSON.parse(storage.getItem(FILE)) } catch { file = null }
    if (!file) throw fault('ENOKEY', 'This identity has no key yet.')
    let session
    try { session = await K.open(file, secret, { now }) } finally { if (secret?.kind === 'passkey') secret.prf?.fill?.(0) }
    try {
        const keys = (session.body.items.keys ?? []).filter(k => !k.deleted), clear = publicParts(storage), out = []
        const same = keys.length === clear.length && keys.every(k => clear.some(c => c.fingerprint === k.id && c.publicText === k.publicText))
        if (!same) { seen.clear(); throw fault('EPUBLIC', 'The key shown in this browser is not the one in your sealed keyring. It was changed by something else: do not share it. Your keyring is unharmed.') }          // before any key is imported (security, #605)
        for (const k of keys) {
            const bytes = K.unb64u(k.private)
            try { out.push({ fingerprint: k.id, publicText: k.publicText, privateKey: await subtle().importKey('pkcs8', bytes, RSA, extractable, ['decrypt']) }) } finally { bytes.fill(0) }
        }
        for (const k of out) seen.add(k.fingerprint)
        return out
    } finally { K.lockSession(session) }
}

const fileOf = storage => { try { return JSON.parse(storage.getItem(FILE)) } catch { return null } }
export const passkeys = storage => { const f = fileOf(storage); return { prfSalt: f?.prfSalt ?? null, ids: (f?.ways ?? []).filter(w => w.kind === 'passkey').map(w => w.credentialId) } }

/** prf: the output of the passkey for prfInput(prfSalt); it is overwritten here once it was used (security, plan C, point 2). */
export async function addPasskey({ storage, secret, credentialId, prf, name = 'Passkey', device = { id: 'this-browser', name: 'This browser' }, now = Date.now() }) {
    const file = fileOf(storage); if (!file) throw fault('ENOKEY', 'This identity has no key yet.')
    const session = await K.open(file, secret, { now })
    try { storage.setItem(FILE, JSON.stringify(await K.addWay(session, secret, { kind: 'passkey', credentialId, prf, name }, { now, device }))) }
    finally { prf?.fill?.(0); K.lockSession(session) }
}

export async function makeOnlyHere(send) {
    const pair = await send.keys.makeKeyPair({ extractable: false }), fingerprint = await send.keys.fingerprint(pair.publicKey)
    seen.add(fingerprint)
    return { fingerprint, publicText: await send.keys.publicKeyText(pair.publicKey), privateKey: pair.privateKey }
}

/** #605: a key sealed with words, opened once and kept the new way, in this identity's own database (where it can be taken out as a file, #605). The public copy is
 *  checked before any import (unlock), the new key must open what is encrypted to the public copy, and only after it is stored is the sealed file removed. */
export async function move({ send, storage, secret, put, extractable = false }) {          // extractable: in an identity (#605, security's way (a))
    const keys = await unlock({ storage, secret, extractable })
    for (const k of keys) {
        const { publicKey } = await send.keys.readPublicKey(k.publicText), probe = globalThis.crypto.getRandomValues(new Uint8Array(32))
        const back = new Uint8Array(await subtle().decrypt(RSA, k.privateKey, await subtle().encrypt(RSA, publicKey, probe)))
        if (back.length !== probe.length || back.some((x, i) => x !== probe[i])) throw fault('EMOVE', 'The key opened, but it does not open what is encrypted for it. Nothing was changed.')
        await put({ fingerprint: k.fingerprint, privateKey: k.privateKey, publicText: k.publicText, created: new Date().toISOString(), backup: false })
    }
    removeSealed(storage); return keys
}
/** The sealed file and its public copy go: after the new key is kept, never before (security, #605). */
export function removeSealed(storage) { storage.removeItem(FILE); storage.removeItem(PUBLIC); seen.clear() }
