/* feedback/answers.mjs, with its comments: website/assets/feedback/answers.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { EnvelopeError, b64, unb64, canonical, join, encode, same, SIGN } from './envelope.mjs'
export const V = 1, DOMAIN = 'send.sgit.ai answer v1\n', MARK = 'answers.', VAULT = 'fiyd2udj', FOLDER = '/answers', PICTURES = '/pictures'
export const STATES = ['read', 'working', 'needs', 'done', 'no'], MOST = { text: 8000, tasks: 30, task: 300, re: 30, pictures: 6, picture: 2_000_000, choices: 6, payload: 200_000 }
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, subtle = () => globalThis.crypto.subtle, ID = /^[0-9a-f]{32}$/, KEY = { ...RSA, modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]) }

export const makeKeys = () => subtle().generateKey(KEY, false, ['encrypt', 'decrypt'])
export const publicText = async k => b64(new Uint8Array(await subtle().exportKey('spki', k)))
export const publicFrom = text => subtle().importKey('spki', unb64(text), RSA, true, ['encrypt'])

const line = (t, most) => typeof t === 'string' && t.length <= most, whole = n => Number.isSafeInteger(n) && n > 0
export function clean(b) {
    const bad = () => { throw new EnvelopeError('damaged') }, only = (o, ...names) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => names.includes(k)) || bad()
    only(b, 'v', 'n', 'at', 'to', 're', 'state', 'text', 'tasks', 'pictures', 'ask', 'next')
    if (b.v !== V || !whole(b.n) || !whole(b.at) || !/^sha256:[0-9a-f]{16}$/.test(b.to) || !Array.isArray(b.re) || b.re.length > MOST.re || !b.re.every(x => ID.test(x)) || !STATES.includes(b.state) || !line(b.text, MOST.text)) bad()
    if (b.next !== undefined && !whole(b.next)) bad()
    if (b.tasks !== undefined) { if (!Array.isArray(b.tasks) || b.tasks.length > MOST.tasks) bad(); for (const t of b.tasks) { only(t, 'text', 'state', 'issue', 'version'); if (!line(t.text, MOST.task) || !t.text || !STATES.includes(t.state) || t.issue !== undefined && !(whole(t.issue) && t.issue < 1e6) || t.version !== undefined && !/^v\d{1,3}\.\d{1,3}\.\d{1,4}$/.test(t.version)) bad() } }
    if (b.pictures !== undefined) { if (!Array.isArray(b.pictures) || b.pictures.length > MOST.pictures) bad(); for (const p of b.pictures) { only(p, 'name', 'type', 'key', 'sum', 'alt'); if (!ID.test(p.name) || !['image/png', 'image/jpeg', 'image/webp'].includes(p.type) || !/^[\w-]{43}$/.test(p.key) || !/^[0-9a-f]{64}$/.test(p.sum) || !line(p.alt, 200)) bad() } }
    if (b.ask !== undefined) { only(b.ask, 'id', 'text', 'choices'); if (!ID.test(b.ask.id) || !line(b.ask.text, 600) || !b.ask.text || !Array.isArray(b.ask.choices) || b.ask.choices.length < 2 || b.ask.choices.length > MOST.choices || !b.ask.choices.every(c => line(c, 80) && c)) bad() }
    return b
}
export async function seal({ send, body, privateKey, to }) {
    const head = join(Uint8Array.of(V), await send.crypto.fingerprintBytes(to)), bytes = encode(canonical(clean(body))), sig = new Uint8Array(await subtle().sign(SIGN, privateKey, join(encode(DOMAIN), head, bytes)))
    const key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key))
    return b64(join(head, await send.crypto.wrapBytes(to, raw), await send.crypto.encryptBytes(key, encode(JSON.stringify({ b: b64(bytes), s: b64(sig) })), join(encode(DOMAIN), head))))
}
export async function open({ send, payload, keys, signKey, device, now = Date.now() }) {
    if (typeof payload !== 'string' || payload.length > MOST.payload) throw new EnvelopeError('big')
    const all = unb64(payload.trim()), W = send.crypto.WRAPPED_BYTES; if (all.length < 9 + W + send.crypto.OVERHEAD) throw new EnvelopeError('damaged')
    if (all[0] !== V) throw new EnvelopeError(all[0] > V && all[0] < 32 ? 'newer' : 'damaged')
    const head = all.subarray(0, 9); if (!same(head.subarray(1), await send.crypto.fingerprintBytes(keys.publicKey))) throw new EnvelopeError('forOther')
    let inner; try {
        const raw = await send.crypto.unwrapBytes(keys.privateKey, all.subarray(9, 9 + W)), key = await send.crypto.importKey(send.crypto.bytesToBase64url(raw), ['decrypt'], { extractable: false })
        inner = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await send.crypto.decryptBytes(key, all.subarray(9 + W), join(encode(DOMAIN), head))))
    } catch { throw new EnvelopeError('damaged') }
    const bytes = unb64(inner?.b); if (!await subtle().verify(SIGN, signKey, unb64(inner.s), join(encode(DOMAIN), head, bytes)).catch(() => false)) throw new EnvelopeError('unsigned')
    let body; const text = new TextDecoder().decode(bytes); try { body = JSON.parse(text) } catch { throw new EnvelopeError('damaged') }
    if (canonical(clean(body)) !== text) throw new EnvelopeError('damaged')
    if (body.to !== device) throw new EnvelopeError('forOther')
    if (body.at > now + 2 * 86_400_000) throw new EnvelopeError('time')
    return body
}

const AES = 'AES-GCM', sum = async bytes => [...new Uint8Array(await subtle().digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join(''), url = bytes => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export async function sealPicture(bytes, type, name, alt = '') {
    if (bytes.length > MOST.picture) throw new EnvelopeError('big')
    const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await subtle().importKey('raw', raw, AES, false, ['encrypt'])
    return { entry: { name, type, key: url(raw), sum: await sum(bytes), alt }, data: join(iv, new Uint8Array(await subtle().encrypt({ name: AES, iv, additionalData: encode(DOMAIN + name) }, key, bytes))) }
}
export async function openPicture({ name, type, key, sum: want }, data) {
    try {
        if (data.length > MOST.picture + 64) throw 0
        const k = await subtle().importKey('raw', unb64(key.replace(/-/g, '+').replace(/_/g, '/') + '='), AES, false, ['decrypt']), bytes = new Uint8Array(await subtle().decrypt({ name: AES, iv: data.subarray(0, 12), additionalData: encode(DOMAIN + name) }, k, data.subarray(12)))
        if (await sum(bytes) !== want) throw 0
        return { type, bytes }
    } catch { throw new EnvelopeError('damaged') }
}

export const gift = ({ read, by, made = Date.now() }) => MARK + JSON.stringify({ v: V, read, by, made })
export function readGift(text, by) {
    let g; try { if (!text.startsWith(MARK) || text.length > 600) throw 0; g = JSON.parse(text.slice(MARK.length)) } catch { throw new Error('This picture does not hold the key of the answers.') }
    if (g?.v !== V || !new RegExp(`^[0-9a-f]{64}:${VAULT}$`).test(g.read ?? '') || !Number.isFinite(g.made)) throw new Error('This picture holds a key that this page does not know.')
    if (g.by !== by) throw new Error('This picture is from somebody else, and not from the one that you write to.')
    return g.read
}
