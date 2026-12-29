/* parcel.mjs: makes a picture with signed files in it, for the tests, and lets each field of its ZIP lie (Issues__Send #857). */
import { deflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { FORMAT } from '../website/assets/briefing/read.mjs'
import { crc32 } from '../website/assets/app/zip.js'

export const te = s => new TextEncoder().encode(s), sha = b => createHash('sha256').update(b).digest('hex')
export const P = { name: 'ECDSA', namedCurve: 'P-256' }
const S = { name: 'ECDSA', hash: 'SHA-256' }
const chunk = (type, data) => { const o = Buffer.alloc(12 + data.length); o.writeUInt32BE(data.length); o.write(type, 4, 'latin1'); Buffer.from(data).copy(o, 8); o.writeUInt32BE(crc32(o.subarray(4, 8 + data.length)), 8 + data.length); return o }
export const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])), chunk('IDAT', Buffer.from('789c6360606000000004000 1'.replace(' ', ''), 'hex')), chunk('IEND', Buffer.alloc(0))])
/** entries: [name, bytes, { any field of the ZIP that shall lie, in the list (c) or before the file (l) }]. */
export function zip(entries, start, { comment = 0, gap = 0 } = {}) {
    const front = [], back = []; let at = start
    for (const [name, data, o = {}] of entries) {
        const n = Buffer.from(name), raw = Buffer.from(data), body = o.stored ? raw : o.body ?? deflateRawSync(raw), f = { flags: 0x800, method: o.stored ? 0 : 8, crc: crc32(raw), packed: body.length, whole: raw.length, mode: 0, attr: 0 }, l = { ...f, ...o.both, ...o.l }, c = { ...f, ...o.both, ...o.c }
        const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(20, 4); h.writeUInt16LE(l.flags, 6); h.writeUInt16LE(l.method, 8); h.writeUInt32LE(l.crc, 14); h.writeUInt32LE(l.packed, 18); h.writeUInt32LE(l.whole, 22); h.writeUInt16LE(n.length, 26)
        const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt16LE(c.flags, 8); e.writeUInt16LE(c.method, 10); e.writeUInt32LE(c.crc, 16); e.writeUInt32LE(c.packed, 20); e.writeUInt32LE(c.whole, 24); e.writeUInt16LE(n.length, 28); e.writeUInt32LE((c.mode << 16 | c.attr) >>> 0, 38); e.writeUInt32LE(at, 42)
        front.push(h, l.name ? Buffer.from(l.name) : n, body); back.push(e, n); at += 30 + n.length + body.length
        if (gap) { front.push(Buffer.alloc(gap)); at += gap }
    }
    const list = Buffer.concat(back), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(list.length, 12); end.writeUInt32LE(at, 16); end.writeUInt16LE(comment, 20)
    return Buffer.concat([...front, list, end, Buffer.alloc(comment)])
}
/** files: { name: bytes }. change(step): before it is signed. entries(list): after it. */
export async function parcel(files = { 'debrief.json': '{}', 'a.txt': 'hello' }, { change = s => s, entries = x => x, sign, keys, picture = PNG, zipped = {}, opts = {} } = {}) {
    keys ??= await crypto.subtle.generateKey(P, true, ['sign', 'verify']); const { x, y } = await crypto.subtle.exportKey('jwk', keys.publicKey), all = Object.entries(files).map(([n, d]) => [n, Buffer.from(d)])
    const step = change({ format: FORMAT, step: 1, kind: 'made', title: 'T', message: 'M', by: 'somebody', at: '2026-12-29T16:00:00Z', files: all.map(([name, d]) => ({ name, size: d.length, sha256: sha(d) })), cover: null, previous: null, picture: sha(picture), key: { kty: 'EC', crv: 'P-256', x, y } })
    const json = te(JSON.stringify(step)), sig = Buffer.from(await crypto.subtle.sign(S, keys.privateKey, sign ?? json)).toString('base64')
    return new Uint8Array(Buffer.concat([picture, zip(entries([['README.txt', 'read me'], ['parcel/1.json', json], ['parcel/1.sig', sig, { stored: true }], ...all.map(([n, d]) => ['files/' + n, d, opts[n]])]), picture.length, zipped)]))
}
