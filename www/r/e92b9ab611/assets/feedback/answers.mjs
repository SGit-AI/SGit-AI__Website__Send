/* feedback/answers.mjs, with its comments: website/assets/feedback/answers.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { EnvelopeError, b64, unb64, canonical, join, encode, same, SIGN } from './envelope.mjs'
export const V = 1, DOMAIN = 'send.sgit.ai answer v1\n', MARK = 'answers.', VAULT = 'fiyd2udj', FOLDER = '/answers', PICTURES = '/pictures', AGENTS = '/agents', ARRIVED = 'arrived.txt'
export const STATES = ['read', 'working', 'needs', 'done', 'no'], MOST = { text: 8000, tasks: 30, task: 300, re: 30, pictures: 6, picture: 2_000_000, choices: 6, payload: 200_000, brief: 3_000_000, asks: 12, notes: 40, own: 2000 }
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, subtle = () => globalThis.crypto.subtle, ID = /^[0-9a-f]{32}$/, SUM = /^[0-9a-f]{64}$/, ITEM = /^[A-Za-z0-9_/-]{1,64}$/, KEY = { ...RSA, modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]) }

export const makeKeys = () => subtle().generateKey(KEY, false, ['encrypt', 'decrypt'])
export const publicText = async k => b64(new Uint8Array(await subtle().exportKey('spki', k)))
export const publicFrom = text => subtle().importKey('spki', unb64(text), RSA, true, ['encrypt'])

const line = (t, most) => typeof t === 'string' && t.length <= most, whole = n => Number.isSafeInteger(n) && n > 0
export function clean(b) {
    const bad = () => { throw new EnvelopeError('damaged') }, only = (o, ...names) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => names.includes(k)) || bad()
    only(b, 'v', 'n', 'at', 'to', 're', 'state', 'text', 'tasks', 'pictures', 'ask', 'next', 'brief', 'asks')
    if (b.v !== V || !whole(b.n) || !whole(b.at) || !/^sha256:[0-9a-f]{16}$/.test(b.to) || !Array.isArray(b.re) || b.re.length > MOST.re || !b.re.every(x => ID.test(x)) || !STATES.includes(b.state) || !line(b.text, MOST.text)) bad()
    if (b.next !== undefined && !whole(b.next)) bad()
    if (b.tasks !== undefined) { if (!Array.isArray(b.tasks) || b.tasks.length > MOST.tasks) bad(); for (const t of b.tasks) { only(t, 'text', 'state', 'issue', 'version'); if (!line(t.text, MOST.task) || !t.text || !STATES.includes(t.state) || t.issue !== undefined && !(whole(t.issue) && t.issue < 1e6) || t.version !== undefined && !/^v\d{1,3}\.\d{1,3}\.\d{1,4}$/.test(t.version)) bad() } }
    if (b.pictures !== undefined) { if (!Array.isArray(b.pictures) || b.pictures.length > MOST.pictures) bad(); for (const p of b.pictures) { only(p, 'name', 'type', 'key', 'sum', 'alt'); if (!ID.test(p.name) || !['image/png', 'image/jpeg', 'image/webp'].includes(p.type) || !/^[\w-]{43}$/.test(p.key) || !SUM.test(p.sum) || !line(p.alt, 200)) bad() } }
    if (b.ask !== undefined) { only(b.ask, 'id', 'text', 'choices'); if (!ID.test(b.ask.id) || !line(b.ask.text, 600) || !b.ask.text || !Array.isArray(b.ask.choices) || b.ask.choices.length < 2 || b.ask.choices.length > MOST.choices || !b.ask.choices.every(c => line(c, 80) && c)) bad() }
    if (b.brief !== undefined) { const d = b.brief; only(d, 'by', 'number', 'title', 'name', 'key', 'sum', 'size'); if (!line(d.by, 60) || !d.by || !whole(d.number) || d.number > 1e6 || !line(d.title, 160) || !d.title || !ID.test(d.name) || !/^[\w-]{43}$/.test(d.key) || !SUM.test(d.sum) || !whole(d.size) || d.size > MOST.brief) bad() }
    if (b.asks !== undefined) {
        if (!Array.isArray(b.asks) || !b.asks.length || b.asks.length > MOST.asks) bad()
        for (const q of b.asks) { only(q, 'id', 'text', 'choices', 'own'); if (!ITEM.test(q.id) || !line(q.text, 600) || !q.text || !Array.isArray(q.choices) || q.choices.length > MOST.choices || !q.choices.every(c => line(c, 80) && c) || typeof q.own !== 'boolean' || !q.own && q.choices.length < 2) bad() }
        if (new Set(b.asks.map(q => q.id)).size !== b.asks.length) bad()
    }
    return b
}
export function cleanReply(r) {
    const bad = () => { throw new EnvelopeError('damaged') }, only = (o, ...names) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => names.includes(k)) || bad(), words = t => t === undefined || line(t, MOST.own) && t.trim()
    only(r, 'n', 'sum', 'seen', 'picks', 'notes')
    if (!whole(r.n) || r.sum !== undefined && !SUM.test(r.sum) || r.seen !== undefined && (r.seen !== true || !r.sum) || !Array.isArray(r.picks) || r.picks.length > MOST.asks || !Array.isArray(r.notes) || r.notes.length > MOST.notes) bad()
    for (const p of r.picks) { only(p, 'id', 'pick', 'text'); if (!ITEM.test(p.id) || p.pick === undefined && p.text === undefined || p.pick !== undefined && !(Number.isSafeInteger(p.pick) && p.pick >= 0 && p.pick < MOST.choices) || !words(p.text)) bad() }
    for (const x of r.notes) { only(x, 'on', 'asks', 'text'); if (!ITEM.test(x.on) || !Array.isArray(x.asks) || x.asks.length > 2 || new Set(x.asks).size !== x.asks.length || !x.asks.every(a => a === 0 || a === 1) || !x.asks.length && x.text === undefined || !words(x.text)) bad() }
    if (new Set(r.picks.map(p => p.id)).size !== r.picks.length || new Set(r.notes.map(x => x.on)).size !== r.notes.length || !r.seen && !r.picks.length && !r.notes.length || JSON.stringify(r).length > 20_000) bad()
    return r
}
export async function seal({ send, body, privateKey, to }) {
    const head = join(Uint8Array.of(V), await send.crypto.fingerprintBytes(to)), bytes = encode(canonical(clean(body))), sig = new Uint8Array(await subtle().sign(SIGN, privateKey, join(encode(DOMAIN), head, bytes)))
    const key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key))
    return b64(join(head, await send.crypto.wrapBytes(to, raw), await send.crypto.encryptBytes(key, encode(JSON.stringify({ b: b64(bytes), s: b64(sig) })), join(encode(DOMAIN), head))))
}
export async function open({ send, payload, keys, signKey, signers = null, device, now = Date.now() }) {
    if (typeof payload !== 'string' || payload.length > MOST.payload) throw new EnvelopeError('big')
    const all = unb64(payload.trim()), W = send.crypto.WRAPPED_BYTES; if (all.length < 9 + W + send.crypto.OVERHEAD) throw new EnvelopeError('damaged')
    if (all[0] !== V) throw new EnvelopeError(all[0] > V && all[0] < 32 ? 'newer' : 'damaged')
    const head = all.subarray(0, 9); if (!same(head.subarray(1), await send.crypto.fingerprintBytes(keys.publicKey))) throw new EnvelopeError('forOther')
    let inner; try {
        const raw = await send.crypto.unwrapBytes(keys.privateKey, all.subarray(9, 9 + W)), key = await send.crypto.importKey(send.crypto.bytesToBase64url(raw), ['decrypt'], { extractable: false })
        inner = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await send.crypto.decryptBytes(key, all.subarray(9 + W), join(encode(DOMAIN), head))))
    } catch { throw new EnvelopeError('damaged') }
    const bytes = unb64(inner?.b), sig = unb64(inner.s); let by = null
    for (const [id, key] of signers ?? [[null, signKey]]) if (await subtle().verify(SIGN, key, sig, join(encode(DOMAIN), head, bytes)).catch(() => false)) { by = [id]; break }
    if (!by) throw new EnvelopeError('unsigned')
    let body; const text = new TextDecoder().decode(bytes); try { body = JSON.parse(text) } catch { throw new EnvelopeError('damaged') }
    if (canonical(clean(body)) !== text) throw new EnvelopeError('damaged')
    if (body.to !== device) throw new EnvelopeError('forOther')
    if (body.at > now + 2 * 86_400_000) throw new EnvelopeError('time')
    return signers ? { body, by: by[0] } : body
}

const AES = 'AES-GCM', sum = async bytes => [...new Uint8Array(await subtle().digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join(''), url = bytes => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export async function sealPicture(bytes, type, name, alt = '') { const { key, sum, data } = await sealFile(bytes, name, MOST.picture); return { entry: { name, type, key, sum, alt }, data } }
export async function sealBrief(bytes, name, { by, number, title }) { const { key, sum, data } = await sealFile(bytes, name, MOST.brief); return { entry: { by, number, title, name, key, sum, size: bytes.length }, data } }
export const openBrief = (d, data) => openPicture({ ...d, type: 'image/png' }, data, MOST.brief)
async function sealFile(bytes, name, most) {
    if (bytes.length > most) throw new EnvelopeError('big')
    const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await subtle().importKey('raw', raw, AES, false, ['encrypt'])
    return { key: url(raw), sum: await sum(bytes), data: join(iv, new Uint8Array(await subtle().encrypt({ name: AES, iv, additionalData: encode(DOMAIN + name) }, key, bytes))) }
}
export async function openPicture({ name, type, key, sum: want }, data, most = MOST.picture) {
    try {
        if (data.length > most + 64) throw 0
        const k = await subtle().importKey('raw', unb64(key.replace(/-/g, '+').replace(/_/g, '/') + '='), AES, false, ['decrypt']), bytes = new Uint8Array(await subtle().decrypt({ name: AES, iv: data.subarray(0, 12), additionalData: encode(DOMAIN + name) }, k, data.subarray(12)))
        if (await sum(bytes) !== want) throw 0
        return { type, bytes }
    } catch { throw new EnvelopeError('damaged') }
}

export const gift = ({ read, by, made = Date.now() }) => MARK + JSON.stringify({ v: V, read, by, made })
export function readGift(text, by, vault = VAULT) {
    let g; try { if (!text.startsWith(MARK) || text.length > 600) throw 0; g = JSON.parse(text.slice(MARK.length)) } catch { throw new Error('This picture does not hold the key of the answers.') }
    if (g?.v !== V || !new RegExp(`^[0-9a-f]{64}:${vault}$`).test(g.read ?? '') || !Number.isFinite(g.made)) throw new Error('This picture holds a key that this page does not know.')
    if (g.by !== by) throw new Error('This picture is from somebody else, and not from the one that you write to.')
    return g.read
}
