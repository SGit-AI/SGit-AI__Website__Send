/* lane.mjs: one message in the common lane, for one of our agents (Issues__Send #963, #1045). Version 3 of envelope.mjs, and a file of its own: 1 and 2 stay as they are, and
 * an older reader says "made by a newer Send" to this one. Outside stands for which agent it is, as a tag of its key, and nothing else that we write. Everything else is
 * encrypted for that agent and signed by the browser. Whoever empties the lane needs outside() and no key.
 *
 *   record({ to, from, on, version, w, h, text, re, step, answers }) -> the record, with a fresh id and the time. to, from: the whole fingerprints (wholeOf)
 *   seal({ send, record, signer, to })                          -> the payload for the lane: base64 text. to: the agent's public RSA key
 *   outside(payload)                                            -> { v, tag, size, sum }: all that can be seen without a key. sum: the SHA-256 of the payload
 *   sort(payloads, team)                                        -> { forAgent: [{ agent, tag, size, sum, payload }], nobody: [{ why, tag?, size?, sum? }] }
 *   open({ send, payload, sum, privateKey, me, pinned, seen })  -> the record after every check, or a LaneError. Only then may anything of it be shown
 *   say({ kind, body, privateKey }) / hear({ kind, text, signKey }) -> a small signed note about a message, with none of its words: 'receipt', from the agent to who empties the lane;
 *                                                                  'arrived', from who empties the lane to the browser (#1040)
 *
 * Bytes: [3][8 tag][512 wrapped key][AES-GCM of: 64 signature, 65 public key of the signer, 4 length, the record as canonical JSON, zeros]. The whole is a power of two,
 * 1 KB to 64 KB, so its size says little of what is in it. The signature: ECDSA P-256 with SHA-256 over DOMAIN, the 9 bytes outside and the record's bytes.
 * The key of the signer comes along, and counts for nothing by itself: only its whole fingerprint in the list of pinned browsers does (security). */
import { EnvelopeError, SIGN, SAY, b64, unb64, canonical, encode, join, same } from './envelope.mjs'
export const V = 3, DOMAIN = 'send.sgit.ai lane v3\n', LEAST = 1024, MOST = 65_536, HAND = 8192          // HAND: the most that is handed on as a message to the session of an agent (security)
export const TIMES = { future: 2 * 86_400_000, past: 8 * 86_400_000 }          // the lane keeps a message for 7 days, and a day for the way
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = 64, POINT = 65, HEAD = 9, WHOLE = /^sha256:[0-9a-f]{64}$/, ID = /^[0-9a-f]{32}$/, TEXT = 20_000
const subtle = () => globalThis.crypto.subtle, hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
const sha256 = async bytes => hex(new Uint8Array(await subtle().digest('SHA-256', bytes)))
const LINES = { ...SAY, older: 'This message is of an earlier kind: envelope.mjs opens it.', again: 'This message was here before.', copied: 'This is not the message that was handed on: a letter of it is wrong. Ask for it again.' }
export class LaneError extends EnvelopeError { constructor(code, more = {}) { super(code); this.message = LINES[code] ?? code; this.name = 'LaneError'; Object.assign(this, more) } }
const no = (code, more) => { throw new LaneError(code, more) }

/** The whole fingerprint of a public key, of either kind: sha256: and the 64 hex of the SHA-256 of its SPKI. The tag is its first 16. */
export const wholeOf = async key => `sha256:${await sha256(await subtle().exportKey('spki', key))}`
export const tagOf = whole => whole.slice(7, 23)

const line = (x, most) => typeof x === 'string' && x.length <= most && !/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/u.test(x), size = n => Number.isSafeInteger(n) && n >= 0 && n < 100_000
/** re: the question that this answers: { title, seen, item }, seen the SHA-256 of the file that stood on the page. The same check where it is made and where it is read. */
const about = re => !!re && typeof re === 'object' && !Array.isArray(re) && Object.keys(re).every(k => ['title', 'seen', 'item'].includes(k)) && line(re.title, 300) && !!re.title.trim() && /^[0-9a-f]{64}$/.test(re.seen) && /^(waiting|review) \d{1,3}$/.test(re.item)
/** step: the step of a workflow that is reviewed (#1045): its id in review.json and the number of the step, never free text from an address (security). */
const STEP = /^[a-z][a-z0-9-]{0,30}\/[1-9]\d?$/, FIELDS = ['v', 'id', 'at', 'for', 'from', 'on', 'version', 'w', 'h', 'text', 're', 'step', 'answers']
const good = r => !!r && typeof r === 'object' && !Array.isArray(r) && Object.keys(r).every(k => FIELDS.includes(k)) && r.v === V && ID.test(r.id) && Number.isSafeInteger(r.at) && WHOLE.test(r.for) && WHOLE.test(r.from)
    && line(r.on, 300) && r.on.startsWith('/') && !/[?#]/.test(r.on) && line(r.version, 40) && size(r.w) && size(r.h) && typeof r.text === 'string' && !!r.text.trim() && r.text.length <= TEXT
    && (!('re' in r) || about(r.re)) && (!('step' in r) || typeof r.step === 'string' && STEP.test(r.step)) && (!('answers' in r) || typeof r.answers === 'string' && /^[A-Za-z0-9+/]{700,800}={0,2}$/.test(r.answers))

export function record({ to, from, on, version = '', w = 0, h = 0, text, re = null, step = null, answers = null, now = Date.now(), id = hex(globalThis.crypto.getRandomValues(new Uint8Array(16))) }) {
    const r = { v: V, id, at: Math.floor(now), for: to, from, on, version: String(version), w: Math.round(w), h: Math.round(h), text, ...(re ? { re } : {}), ...(step ? { step } : {}), ...(answers ? { answers } : {}) }
    if (!good(r)) throw new TypeError('record: a field is missing, too long or of another form')
    return r
}

/** signer: { privateKey, publicKey } of this browser. The record has to be from that key and for that agent: a mistake of the page is found here, and not by the agent. */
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

/** The bytes, once the size is right: looked at before anything is taken apart or opened. */
function bytesOf(payload) {
    if (typeof payload !== 'string') no('damaged'); if (payload.length > Math.ceil(MOST / 3) * 4) no('big')
    let bytes; try { bytes = unb64(payload) } catch { no('damaged') }
    if (!bytes.length) no('damaged')
    if (bytes[0] !== V) no(bytes[0] === 1 || bytes[0] === 2 ? 'older' : bytes[0] > V && bytes[0] < 32 ? 'newer' : 'damaged')
    if (bytes.length < LEAST || bytes.length > MOST || bytes.length & bytes.length - 1 || b64(bytes) !== payload) no('damaged')          // the last: one way to write one message, so that its sum is its name
    return bytes
}
export async function outside(payload) { const bytes = bytesOf(payload); return { v: V, tag: hex(bytes.subarray(1, HEAD)), size: bytes.length, sum: await sha256(encode(payload)) } }

/** team: Map of the whole fingerprint of an agent's key -> its name, from the list that comes with the site. Two agents with one tag stop it: then nobody can say for whom a message is. */
export async function sort(payloads, team) {
    const tags = new Map(), forAgent = [], nobody = []
    for (const [whole, agent] of team) { if (!WHOLE.test(whole)) throw new TypeError(`${agent}: not a whole fingerprint`); const tag = tagOf(whole); if (tags.has(tag)) throw new Error(`${agent} and ${tags.get(tag)} have one tag`); tags.set(tag, agent) }
    for (const payload of payloads) {
        try { const o = await outside(payload), agent = tags.get(o.tag); if (agent) forAgent.push({ agent, tag: o.tag, size: o.size, sum: o.sum, payload }); else nobody.push({ why: 'forNobody', tag: o.tag, size: o.size, sum: o.sum }) }
        catch (e) { if (!(e instanceof LaneError)) throw e; nobody.push({ why: e.code }) }
    }
    return { forAgent, nobody }
}

/** sum: what came beside the message when it was handed on; checked first. me: the agent's own public key. pinned: a Set of the whole fingerprints of the browsers that count.
 *  seen: a Set of the ids that were here before; the id is added only when all is right. An error carries the signer at most, never a word of the message. */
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
/** receipt: what the agent found: opened, or why not. arrived: at, and the next look, to the minute; each message by its sum, so the browser finds its own and nobody else learns a word:
 *  here (waits for its agent), opened, unknown (its agent does not know this browser), damaged, nobody (no such agent), over (nobody opened it in time). */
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
