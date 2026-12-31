/* feedback/setup.mjs, with its comments: website/assets/feedback/setup.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const MARK = 'feedback.', V = 1, KEY = 'send.sgit.ai.feedback', ON = 'send.sgit.ai.feedback-on'
export const HOSTS = ['https://dev.send.sgraph.ai']
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, P256 = { name: 'ECDSA', namedCurve: 'P-256' }
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
const PEM_MAX = 1200
const der = pem => { if (typeof pem !== 'string' || pem.length > PEM_MAX) throw new SetupError('key'); const m = /^-----BEGIN PUBLIC KEY-----([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----\s*$/.exec(pem); if (!m) throw new SetupError('key'); return Uint8Array.from(atob(m[1].replace(/\s+/g, '')), c => c.charCodeAt(0)) }
const fingerprint = async spki => `sha256:${hex(new Uint8Array(await crypto.subtle.digest('SHA-256', spki)).subarray(0, 8))}`

export class SetupError extends Error { constructor(code) { super(SAY[code] ?? code); this.name = 'SetupError'; this.code = code } }
export const SAY = {
    not: 'This is not a picture that sets up feedback.', newer: 'This picture was made by a newer Send.', damaged: 'This picture that sets up feedback is damaged.',
    host: 'This picture names a lane that Send does not write to.', key: 'The key in this picture is not a key.', fingerprint: 'The fingerprint in this picture does not belong to its key: do not use it.',
}

export async function read(text) {
    if (typeof text !== 'string' || !text.startsWith(MARK)) throw new SetupError('not')
    if (text.length > 6000) throw new SetupError('damaged')
    let s; try { s = JSON.parse(text.slice(MARK.length)) } catch { throw new SetupError('damaged') }
    if (s?.v !== V) throw new SetupError(Number.isInteger(s?.v) && s.v > V ? 'newer' : 'damaged')
    if (!HOSTS.includes(s.endpoint)) throw new SetupError('host')
    if (!/^[a-z0-9]{8,32}$/.test(s.vault ?? '') || !/^[A-Za-z0-9_-]{16,200}$/.test(s.token ?? '') || !Number.isFinite(s.made) || s.read !== undefined && !/^[0-9a-f]{64}:[a-z0-9]{8,32}$/.test(s.read)) throw new SetupError('damaged')
    const to = s.to ?? {}, label = String(to.label ?? '').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80)
    const encSpki = der(to.encrypt), signSpki = der(to.sign)
    const encryptKey = await crypto.subtle.importKey('spki', encSpki, RSA, true, ['encrypt']).catch(() => { throw new SetupError('key') })
    const signKey = await crypto.subtle.importKey('spki', signSpki, P256, true, ['verify']).catch(() => { throw new SetupError('key') })
    if (await fingerprint(encSpki) !== to.fingerprint || (to.signing_fingerprint && await fingerprint(signSpki) !== to.signing_fingerprint)) throw new SetupError('fingerprint')
    if ((await crypto.subtle.exportKey('jwk', encryptKey)).n.length < 680) throw new SetupError('key')
    return { endpoint: s.endpoint, vault: s.vault, token: s.token, made: s.made, ...s.read ? { read: s.read } : {}, to: { label, encryptKey, signKey, fingerprint: to.fingerprint, signingFingerprint: await fingerprint(signSpki), encrypt: to.encrypt, sign: to.sign } }
}

export const text = ({ endpoint, vault, token, bundle, read, made = Date.now() }) =>
    MARK + JSON.stringify({ v: V, endpoint, vault, token, to: { label: bundle.label, encrypt: bundle.encrypt, sign: bundle.sign, fingerprint: bundle.fingerprint, signing_fingerprint: bundle.signing_fingerprint }, made, ...read ? { read } : {} })

export const kept = s => JSON.stringify({ v: V, endpoint: s.endpoint, vault: s.vault, token: s.token, made: s.made, ...s.read ? { read: s.read } : {}, to: { label: s.to.label, encrypt: s.to.encrypt, sign: s.to.sign, fingerprint: s.to.fingerprint, signing_fingerprint: s.to.signingFingerprint } })
