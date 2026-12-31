/* setup.mjs: what the picture that sets feedback up carries (Issues__Send #228), read and checked before anything is kept. The picture is
 * one of our own secret pictures, opened with words that the reader of the lane gives in person; its text is MARK and then this JSON:
 *   { v: 1, endpoint, vault, token, to: { label, encrypt, sign, fingerprint }, made, read? }   read: the reading key of the vault with the answers, <64 hex>:<its id>, so that one picture brings both (#963)
 * to is the public bundle of the reader (sgit pki): the key that feedback is encrypted for, and the key its answers will be signed with.
 * The fingerprint in it is checked against the key itself, so what the page shows to compare is the key's own. Only one lane host is taken:
 * the policy of /feedback/ names it, and nothing else may be written to. */
export const MARK = 'feedback.', V = 1, KEY = 'send.sgit.ai.feedback', ON = 'send.sgit.ai.feedback-on'
export const HOSTS = ['https://dev.send.sgraph.ai']
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, P256 = { name: 'ECDSA', namedCurve: 'P-256' }
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
// A public key as PEM. An RSA 4096 key is about 800 characters, so anything past PEM_MAX is refused before any pattern runs, and the
// pattern has one greedy group whose letters cannot end it, so it never goes back (security round 170: the older one was cubic in spaces).
const PEM_MAX = 1200
const der = pem => { if (typeof pem !== 'string' || pem.length > PEM_MAX) throw new SetupError('key'); const m = /^-----BEGIN PUBLIC KEY-----([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----\s*$/.exec(pem); if (!m) throw new SetupError('key'); return Uint8Array.from(atob(m[1].replace(/\s+/g, '')), c => c.charCodeAt(0)) }
const fingerprint = async spki => `sha256:${hex(new Uint8Array(await crypto.subtle.digest('SHA-256', spki)).subarray(0, 8))}`

export class SetupError extends Error { constructor(code) { super(SAY[code] ?? code); this.name = 'SetupError'; this.code = code } }
export const SAY = {
    not: 'This is not a picture that sets up feedback.', newer: 'This picture was made by a newer Send.', damaged: 'This picture that sets up feedback is damaged.',
    host: 'This picture names a lane that Send does not write to.', key: 'The key in this picture is not a key.', fingerprint: 'The fingerprint in this picture does not belong to its key: do not use it.',
}

/** text: what the secret picture opened to. Gives { endpoint, vault, token, to: { label, encryptKey, signKey, fingerprint, signingFingerprint }, made }. */
export async function read(text) {
    if (typeof text !== 'string' || !text.startsWith(MARK)) throw new SetupError('not')
    if (text.length > 6000) throw new SetupError('damaged')
    let s; try { s = JSON.parse(text.slice(MARK.length)) } catch { throw new SetupError('damaged') }
    if (s?.v !== V) throw new SetupError(Number.isInteger(s?.v) && s.v > V ? 'newer' : 'damaged')
    if (!HOSTS.includes(s.endpoint)) throw new SetupError('host')
    if (!/^[a-z0-9]{8,32}$/.test(s.vault ?? '') || !/^[A-Za-z0-9_-]{16,200}$/.test(s.token ?? '') || !Number.isFinite(s.made) || s.read !== undefined && !/^[0-9a-f]{64}:[a-z0-9]{8,32}$/.test(s.read)) throw new SetupError('damaged')
    const to = s.to ?? {}, label = String(to.label ?? '').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80)          // a name that the maker of the picture gave: no control or direction marks, one line
    const encSpki = der(to.encrypt), signSpki = der(to.sign)
    const encryptKey = await crypto.subtle.importKey('spki', encSpki, RSA, true, ['encrypt']).catch(() => { throw new SetupError('key') })
    const signKey = await crypto.subtle.importKey('spki', signSpki, P256, true, ['verify']).catch(() => { throw new SetupError('key') })
    if (await fingerprint(encSpki) !== to.fingerprint || (to.signing_fingerprint && await fingerprint(signSpki) !== to.signing_fingerprint)) throw new SetupError('fingerprint')
    if ((await crypto.subtle.exportKey('jwk', encryptKey)).n.length < 680) throw new SetupError('key')          // RSA 4096, as sgit makes it
    return { endpoint: s.endpoint, vault: s.vault, token: s.token, made: s.made, ...s.read ? { read: s.read } : {}, to: { label, encryptKey, signKey, fingerprint: to.fingerprint, signingFingerprint: await fingerprint(signSpki), encrypt: to.encrypt, sign: to.sign } }
}

/** The text for the picture, for the tool that makes it. bundle: the reader's public bundle (sgit pki), as in site/keys/<name>.json. */
export const text = ({ endpoint, vault, token, bundle, read, made = Date.now() }) =>
    MARK + JSON.stringify({ v: V, endpoint, vault, token, to: { label: bundle.label, encrypt: bundle.encrypt, sign: bundle.sign, fingerprint: bundle.fingerprint, signing_fingerprint: bundle.signing_fingerprint }, made, ...read ? { read } : {} })

/** read: only from the press until the page has it in its encrypted history, and then no more (page.mjs).
 *  What is kept in the account's storage: the lane and the reader, never the device's private key (that stays in IndexedDB, not extractable). */
export const kept = s => JSON.stringify({ v: V, endpoint: s.endpoint, vault: s.vault, token: s.token, made: s.made, ...s.read ? { read: s.read } : {}, to: { label: s.to.label, encrypt: s.to.encrypt, sign: s.to.sign, fingerprint: s.to.fingerprint, signing_fingerprint: s.to.signingFingerprint } })
