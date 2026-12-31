/* feedback/lane.mjs, with its comments: website/assets/feedback/lane.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { EnvelopeError, SIGN, SAY, b64, unb64, canonical, encode, join, same } from './envelope.mjs'
export const V = 3, DOMAIN = 'send.sgit.ai lane v3\n', LEAST = 1024, MOST = 65_536, HAND = 8192          // HAND: the most that is handed on as a message to the session of an agent (security)
export const TIMES = { future: 2 * 86_400_000, past: 8 * 86_400_000 }          // the lane keeps a message for 7 days, and a day for the way
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = 64, POINT = 65, HEAD = 9, WHOLE = /^sha256:[0-9a-f]{64}$/, ID = /^[0-9a-f]{32}$/, TEXT = 20_000
const subtle = () => globalThis.crypto.subtle, hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
const sha256 = async bytes => hex(new Uint8Array(await subtle().digest('SHA-256', bytes)))
const LINES = { ...SAY, older: 'This message is of an earlier kind: envelope.mjs opens it.', again: 'This message was here before.', copied: 'This is not the message that was handed on: a letter of it is wrong. Ask for it again.' }
export class LaneError extends EnvelopeError { constructor(code, more = {}) { super(code); this.message = LINES[code] ?? code; this.name = 'LaneError'; Object.assign(this, more) } }
const no = (code, more) => { throw new LaneError(code, more) }

export const wholeOf = async key => `sha256:${await sha256(await subtle().exportKey('spki', key))}`
export const tagOf = whole => whole.slice(7, 23)

const line = (x, most) => typeof x === 'string' && x.length <= most && !/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/u.test(x), size = n => Number.isSafeInteger(n) && n >= 0 && n < 100_000
const about = re => !!re && typeof re === 'object' && !Array.isArray(re) && Object.keys(re).every(k => ['title', 'seen', 'item'].includes(k)) && line(re.title, 300) && !!re.title.trim() && /^[0-9a-f]{64}$/.test(re.seen) && /^(waiting|review) \d{1,3}$/.test(re.item)
const STEP = /^[a-z][a-z0-9-]{0,30}\/[1-9]\d?$/, FIELDS = ['v', 'id', 'at', 'for', 'from', 'on', 'version', 'w', 'h', 'text', 're', 'step', 'answers']
const good = r => !!r && typeof r === 'object' && !Array.isArray(r) && Object.keys(r).every(k => FIELDS.includes(k)) && r.v === V && ID.test(r.id) && Number.isSafeInteger(r.at) && WHOLE.test(r.for) && WHOLE.test(r.from)
    && line(r.on, 300) && r.on.startsWith('/') && !/[?#]/.test(r.on) && line(r.version, 40) && size(r.w) && size(r.h) && typeof r.text === 'string' && !!r.text.trim() && r.text.length <= TEXT
    && (!('re' in r) || about(r.re)) && (!('step' in r) || typeof r.step === 'string' && STEP.test(r.step)) && (!('answers' in r) || typeof r.answers === 'string' && /^[A-Za-z0-9+/]{700,800}={0,2}$/.test(r.answers))

export function record({ to, from, on, version = '', w = 0, h = 0, text, re = null, step = null, answers = null, now = Date.now(), id = hex(globalThis.crypto.getRandomValues(new Uint8Array(16))) }) {
    const r = { v: V, id, at: Math.floor(now), for: to, from, on, version: String(version), w: Math.round(w), h: Math.round(h), text, ...(re ? { re } : {}), ...(step ? { step } : {}), ...(answers ? { answers } : {}) }
    if (!good(r)) throw new TypeError('record: a field is missing, too long or of another form')
    return r
}

export async function seal({ send, record: r, signer, to }) {
    if (!good(r)) throw new TypeError('record: not one of record()')
    if (r.from !== await wholeOf(signer.publicKey) || r.for !== await wholeOf(to)) throw new TypeError('record: from another key, or for another agent')
    const head = join(Uint8Array.of(V), await send.crypto.fingerprintBytes(to)), body = encode(canonical(r))
    const sig = new Uint8Array(await subtle().sign(SIGN, signer.privateKey, join(encode(DOMAIN), head, body))), point = new Uint8Array(await subtle().exportKey('raw', signer.publicKey))
    const around = HEAD + send.crypto.WRAPPED_BYTES + send.crypto.OVERHEAD, used = SIG + POINT + 4 + body.length; let step = LEAST; while (step < around + used) step *= 2
    if (step > MOST) no('big')
    const inner = new Uint8Array(step - around); inner.set(sig); inner.set(point, SIG); new DataView(inner.buffer).setUint32(SIG + POINT, body.length); inner.set(body, SIG + POINT + 4)
    const key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key))
    return b64(join(head, await send.crypto.wrapBytes(to, raw), await send.crypto.encryptBytes(key, inner, join(encode(DOMAIN), head))))
}

function bytesOf(payload) {
    if (typeof payload !== 'string') no('damaged'); if (payload.length > Math.ceil(MOST / 3) * 4) no('big')
    let bytes; try { bytes = unb64(payload) } catch { no('damaged') }
    if (!bytes.length) no('damaged')
    if (bytes[0] !== V) no(bytes[0] === 1 || bytes[0] === 2 ? 'older' : bytes[0] > V && bytes[0] < 32 ? 'newer' : 'damaged')
    if (bytes.length < LEAST || bytes.length > MOST || bytes.length & bytes.length - 1 || b64(bytes) !== payload) no('damaged')          // the last: one way to write one message, so that its sum is its name
    return bytes
}
export async function outside(payload) { const bytes = bytesOf(payload); return { v: V, tag: hex(bytes.subarray(1, HEAD)), size: bytes.length, sum: await sha256(encode(payload)) } }

export async function sort(payloads, team) {
    const tags = new Map(), forAgent = [], nobody = []
    for (const [whole, agent] of team) { if (!WHOLE.test(whole)) throw new TypeError(`${agent}: not a whole fingerprint`); const tag = tagOf(whole); if (tags.has(tag)) throw new Error(`${agent} and ${tags.get(tag)} have one tag`); tags.set(tag, agent) }
    for (const payload of payloads) {
        try { const o = await outside(payload), agent = tags.get(o.tag); if (agent) forAgent.push({ agent, tag: o.tag, size: o.size, sum: o.sum, payload }); else nobody.push({ why: 'forNobody', tag: o.tag, size: o.size, sum: o.sum }) }
        catch (e) { if (!(e instanceof LaneError)) throw e; nobody.push({ why: e.code }) }
    }
    return { forAgent, nobody }
}

export async function open({ send, payload, sum = null, privateKey, me, pinned, seen = new Set(), now = Date.now() }) {
    if (sum !== null && typeof payload === 'string' && payload.length <= Math.ceil(MOST / 3) * 4 && await sha256(encode(payload)) !== sum) no('copied')
    const bytes = bytesOf(payload), W = send.crypto.WRAPPED_BYTES, head = bytes.subarray(0, HEAD)
    if (!same(head.subarray(1), await send.crypto.fingerprintBytes(me))) no('forOther')
    let inner; try {
        const raw = await send.crypto.unwrapBytes(privateKey, bytes.subarray(HEAD, HEAD + W)), key = await send.crypto.importKey(send.crypto.bytesToBase64url(raw), ['decrypt'], { extractable: false })
        inner = new Uint8Array(await send.crypto.decryptBytes(key, bytes.subarray(HEAD + W), join(encode(DOMAIN), head)))
    } catch { no('damaged') }
    const at = SIG + POINT + 4, long = new DataView(inner.buffer, inner.byteOffset, inner.byteLength).getUint32(SIG + POINT); if (long > inner.length - at || inner.subarray(at + long).some(x => x)) no('damaged')
    const body = inner.subarray(at, at + long), key = await subtle().importKey('raw', inner.subarray(SIG, SIG + POINT), P256, true, ['verify']).catch(() => no('unsigned')), signer = await wholeOf(key)
    if (!await subtle().verify(SIGN, key, inner.subarray(0, SIG), join(encode(DOMAIN), head, body)).catch(() => false)) no('unsigned')
    if (!pinned.has(signer)) no('unknown', { signer })
    let r, text; try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(body); r = JSON.parse(text) } catch { no('damaged', { signer }) }
    if (!good(r) || canonical(r) !== text || r.from !== signer) no('damaged', { signer })
    if (r.for !== await wholeOf(me)) no('forOther', { signer })
    if (r.at > now + TIMES.future || r.at < now - TIMES.past) no('time', { signer })
    if (seen.has(r.id)) no('again', { signer }); seen.add(r.id)
    return r
}

const SUM = /^[0-9a-f]{64}$/, when = n => Number.isSafeInteger(n) && n > 0, only = (o, ...names) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === names.sort().join()
export const FOUND = ['opened', 'unknown', 'unsigned', 'damaged', 'forOther', 'time', 'again'], STANDS = ['here', 'opened', 'unknown', 'damaged', 'nobody', 'over']
const NOTES = {
    receipt: b => only(b, 'v', 'sum', 'found', 'at') && b.v === 1 && SUM.test(b.sum) && FOUND.includes(b.found) && when(b.at),
    arrived: b => only(b, 'v', 'at', 'next', 'messages') && b.v === 1 && when(b.at) && when(b.next) && b.at % 60_000 === 0 && b.next % 60_000 === 0 && b.next > b.at && Array.isArray(b.messages) && b.messages.length <= 1000
        && b.messages.every(m => only(m, 'sum', 'stands') && SUM.test(m.sum) && STANDS.includes(m.stands)) && new Set(b.messages.map(m => m.sum)).size === b.messages.length,
}
const noted = (kind, bytes) => join(encode(`send.sgit.ai lane note ${kind} v1\n`), bytes)
export async function say({ kind, body, privateKey }) {
    if (!Object.hasOwn(NOTES, kind) || !NOTES[kind](body)) throw new TypeError(`${kind}: not in its form`)
    const bytes = encode(canonical(body)); return `${b64(bytes)}.${b64(new Uint8Array(await subtle().sign(SIGN, privateKey, noted(kind, bytes))))}`
}
export async function hear({ kind, text, signKey }) {
    if (!Object.hasOwn(NOTES, kind)) throw new TypeError(kind); if (typeof text !== 'string' || text.length > 200_000) no('damaged')
    const parts = text.split('.'); if (parts.length !== 2) no('damaged')
    let bytes, sig; try { [bytes, sig] = parts.map(unb64) } catch { no('damaged') }
    if (!await subtle().verify(SIGN, signKey, sig, noted(kind, bytes)).catch(() => false)) no('unsigned')
    let b, plain; try { plain = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); b = JSON.parse(plain) } catch { no('damaged') }
    if (!NOTES[kind](b) || canonical(b) !== plain) no('damaged')
    return b
}
