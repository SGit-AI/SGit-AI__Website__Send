/* read.mjs: a picture with several signed files in it (Issues__Send #857): a "picture parcel" of newsroom.sgit.ai, trial 1. The picture is a PNG with a ZIP directly
 * behind it. The ZIP holds README.txt, parcel/1.json (the list of the files, with size and SHA-256, and the hash of the picture), parcel/1.sig, and files/.
 *
 * It comes from somebody else, so it is read strictly, and in this order (cl-1.security.semgrep, 29 December 2026). Nothing is given back before all of it is right:
 *   1. The list of the ZIP and what stands before each file have to say the same, and the files lie one after the other with nothing between, before or behind.
 *      No links, nothing encrypted, no zip64, no bad names, no two names that are one. LIMITS hold before anything is unpacked, and while it is.
 *   2. The signature over parcel/1.json, then every file against that list. A file that is missing or changed: nothing is shown. One that is not on the list is
 *      refused too: our own maker never adds one.
 * It asks no server, writes nothing down, and gives no meaning to what is inside: who the key belongs to is in signers.mjs. */
import { crc32 } from '../app/zip.js'

export const FORMAT = 'picture-parcel trial 1'
export const LIMITS = { file: 20 * 1024 * 1024, entries: 200, one: 20 * 1024 * 1024, all: 50 * 1024 * 1024, ratio: 200, free: 64 * 1024, name: 200, deep: 8, list: 1024 * 1024 }
export class BriefingError extends Error { constructor(code) { super(SAY[code]); this.name = 'BriefingError'; this.code = code } }
export const SAY = {
    large: 'This picture holds more than this page opens. Nothing was opened.',
    damaged: 'This picture is not whole, or its files are not packed in the way that we know. Nothing was opened. Ask for it again, sent as a file.',
    changed: 'This picture was changed after it was signed. Nothing was opened. Ask the sender for it again.',
    newer: 'This picture has a part that this page does not know yet. Nothing was opened.',
}
/** The first words of a signed list, exactly, looked at before anything else in it. Nothing else that these keys sign begins like that: a commit begins with SSHSIG, and a
 *  message in the feedback lane with its own name. So a signature for one thing is never one for another (cl-1.security.semgrep). */
const FIRST = /^\{\s*"format": ?"picture-parcel trial 1",/
const no = code => { throw new BriefingError(code) }
const SIG = [137, 80, 78, 71, 13, 10, 26, 10], C = globalThis.crypto.subtle, hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('')
const sha = async b => hex(new Uint8Array(await C.digest('SHA-256', b)))
const strict = b => { try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b) } catch { no('damaged') } }

/** A quick look at the two ends of a file, before anything is loaded for it: a PNG, and at its end the list of a ZIP that names parcel/1.json. */
export async function mayBe(file) {
    if (!file || file.size < 500) return false
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer()); if (!SIG.every((x, i) => head[i] === x)) return false
    const tail = new Uint8Array(await file.slice(Math.max(0, file.size - 65536)).arrayBuffer()), v = new DataView(tail.buffer), e = tail.length - 22
    return v.getUint32(e, true) === 0x06054b50 && new TextDecoder('latin1').decode(tail).includes('parcel/1.json')
}

/** Where the PNG ends: after its IEND, by the lengths of its own parts. */
function endOfPicture(b, v) {
    if (b.length < 45 || !SIG.every((x, i) => b[i] === x)) no('damaged')
    for (let at = 8, n = 0; at + 12 <= b.length && n < 100000; n++) { const size = v.getUint32(at), type = v.getUint32(at + 4); if (size > b.length - at - 12) break; at += 12 + size; if (type === 0x49454e44) return at }
    no('damaged')
}
const badName = n => !n || n.length > LIMITS.name || /[\\\u0000-\u001f\u007f:]/.test(n) || /[\p{Cf}\p{Zl}\p{Zp}]/u.test(n) || n.split('/').length > LIMITS.deep || n.split('/').some(p => !p || p === '.' || p === '..' || p !== p.trim())

/** The files of the ZIP from `start` to the end of b, or an error. Nothing is unpacked. */
function list(b, v, start) {
    const u16 = at => v.getUint16(at, true), u32 = at => v.getUint32(at, true), end = b.length - 22
    if (end < start || u32(end) !== 0x06054b50 || u16(end + 20)) no('damaged')
    const count = u16(end + 10), size = u32(end + 12), begin = u32(end + 16)
    if (u16(end + 4) || u16(end + 6) || u16(end + 8) !== count || begin + size !== end || begin < start) no('damaged')
    if (count > LIMITS.entries) no('large')
    const out = [], seen = new Set(); let at = begin, next = start, all = 0
    for (let i = 0; i < count; i++) {
        if (at + 46 > end || u32(at) !== 0x02014b50) no('damaged')
        const flags = u16(at + 8), method = u16(at + 10), crc = u32(at + 16), packed = u32(at + 20), whole = u32(at + 24), n = u16(at + 28), extra = u16(at + 30), says = u16(at + 32), from = u32(at + 42)
        if (at + 46 + n + extra + says > end || extra || says || u16(at + 34)) no('damaged')
        const raw = b.subarray(at + 46, at + 46 + n), name = strict(raw), type = u32(at + 38) >>> 16 & 0o170000
        if (flags & ~0x0800 || ![0, 8].includes(method) || type && type !== 0o100000 || u32(at + 38) & 0x10) no('damaged')          // encrypted, a size that comes later, another way to pack, a link, a folder
        if (badName(name)) no('damaged')
        const one = name.normalize('NFKC').toLowerCase(); if (seen.has(one)) no('damaged'); seen.add(one)
        if (whole > LIMITS.one || (all += whole) > LIMITS.all || whole > LIMITS.free && whole > packed * LIMITS.ratio) no('large')
        if (method === 0 && packed !== whole) no('damaged')
        // what stands before the file itself says the same, and it begins where the one before it ends
        if (from !== next || from + 30 + n + packed > begin || u32(from) !== 0x04034b50 || u16(from + 6) !== flags || u16(from + 8) !== method || u32(from + 14) !== crc || u32(from + 18) !== packed || u32(from + 22) !== whole || u16(from + 26) !== n || u16(from + 28)) no('damaged')
        if (!raw.every((x, k) => b[from + 30 + k] === x)) no('damaged')
        const data = from + 30 + n; next = data + packed; out.push({ name, method, crc, whole, bytes: b.subarray(data, next) }); at += 46 + n
    }
    if (at !== end || next !== begin) no('damaged')
    return out
}
/** One file, unpacked into a buffer of the size that the list says, and of no more. */
async function unpack(f) {
    let out
    if (f.method === 0) out = f.bytes.slice()
    else {
        out = new Uint8Array(f.whole); let at = 0, sent = 0
        const pieces = new ReadableStream({ pull(c) { if (sent >= f.bytes.length) return c.close(); c.enqueue(f.bytes.slice(sent, sent += 8192)) } }, { highWaterMark: 0 }), r = pieces.pipeThrough(new DecompressionStream('deflate-raw')).getReader()
        try { for (;;) { const { done, value } = await r.read(); if (done) break; if (at + value.length > out.length) { r.cancel().catch(() => {}); no('damaged') } out.set(value, at); at += value.length } } catch (e) { if (e instanceof BriefingError) throw e; no('damaged') }
        if (at !== out.length) no('damaged')
    }
    if (crc32(out) !== f.crc >>> 0) no('damaged')
    return out
}
const text = (x, most) => typeof x === 'string' && x.length <= most
const point = x => typeof x === 'string' && /^[A-Za-z0-9_-]{43}$/.test(x)

/** b: the whole picture, a Uint8Array. Gives { says: { title, message, by, at }, key: { x, y }, step, cover, files: Map name -> bytes }, all of it checked, or throws a
 *  BriefingError. says is what the picture claims about itself. step: the SHA-256 of parcel/1.json, the name of exactly this picture. cover: the PNG alone. */
export async function read(b) {
    if (b.length > LIMITS.file) no('large')
    const v = new DataView(b.buffer, b.byteOffset, b.length), start = endOfPicture(b, v), all = list(b, v, start), by = new Map(all.map(f => [f.name, f]))
    const json = by.get('parcel/1.json'), sig = by.get('parcel/1.sig'); if (!json || !sig || json.whole > LIMITS.list || sig.whole > 200) no('damaged')
    if (all.some(f => /^parcel\//.test(f.name) && !/^parcel\/1\.(json|sig)$/.test(f.name))) no('newer')          // later steps and a second cover: not in this first part
    const signed = await unpack(json); if (!FIRST.test(new TextDecoder('latin1').decode(signed.subarray(0, 80)))) no('newer')
    let s; try { s = JSON.parse(strict(signed)) } catch { no('damaged') }
    if (s?.format !== FORMAT || s.step !== 1 || s.kind !== 'made' || s.previous !== null) no(typeof s?.format === 'string' && s.format !== FORMAT ? 'newer' : 'damaged')
    if (!text(s.title, 80) || !text(s.message, 600) || !text(s.by, 60) || !text(s.at, 40) || s.cover || s.key?.kty !== 'EC' || s.key.crv !== 'P-256' || !point(s.key.x) || !point(s.key.y)) no('damaged')
    // first the signature, over the bytes as they came. Their first words are the name of the format, so a signature for something else does not fit
    let good = false; try {
        const raw = Uint8Array.from(atob(strict(await unpack(sig)).trim()), c => c.charCodeAt(0)), key = await C.importKey('jwk', { kty: 'EC', crv: 'P-256', x: s.key.x, y: s.key.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
        good = raw.length === 64 && await C.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, signed)
    } catch { good = false }
    if (!good) no('changed')
    if (!Array.isArray(s.files) || s.files.length > LIMITS.entries) no('damaged')
    const cover = b.slice(0, start); if (await sha(cover) !== s.picture) no('changed')
    // then every file against the signed list, and the list against the files
    const files = new Map(), known = new Set(['README.txt', 'parcel/1.json', 'parcel/1.sig'])
    for (const f of s.files) {
        const name = 'files/' + f?.name, there = by.get(name); if (typeof f?.name !== 'string' || files.has(f.name)) no('damaged')
        if (!there || there.whole !== f.size) no('changed')
        const bytes = await unpack(there); if (await sha(bytes) !== f.sha256) no('changed'); files.set(f.name, bytes); known.add(name)
    }
    if (all.some(f => !known.has(f.name))) no('changed')
    return { says: { title: s.title, message: s.message, by: s.by, at: s.at }, key: { x: s.key.x, y: s.key.y }, step: await sha(signed), cover, files }
}
