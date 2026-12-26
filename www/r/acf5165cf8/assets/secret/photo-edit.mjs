/* photo-edit.mjs: one kind at a time, and changes, for /tools/photo-data/ (Issues__Send #451, the second slice). photo-data.mjs takes it all off; this writes the
 * Exif again with less in it, or with what the person typed. No page of its own, no recursion, and the picture data is copied as it is.
 *
 *   await edit(blob, { drop: ['place', 'time', 'phone', 'names', 'numbers'], set: { time, title, author, rights, place: { lat, lon } } })
 *     ->  { kind, blob, dropped, notes } or { kind, blob, unchanged: why }
 *
 * What goes with any change, because it cannot stay right, and the page says so: the phone's own notes (MakerNote, whose inner offsets cannot move), the
 * small preview (IFD1), the second picture for bright screens (MPF, whose pictures can carry the same data), and the XMP, comments and text of PNG, which
 * can repeat any of the kinds. Which way is up and the colours stay. Such data can be changed by anybody, so it proves nothing: the page says that too. */
import { kindOf } from './photo-data.mjs'

export const KINDS = ['place', 'time', 'phone', 'names', 'numbers']
const TAGS = {
    time: { Image: [0x0132], Exif: [0x9003, 0x9004, 0x9010, 0x9011, 0x9012, 0x9290, 0x9291, 0x9292], GPS: [7, 29] },
    phone: { Image: [0x010f, 0x0110, 0x0131], Exif: [0xa432, 0xa433, 0xa434] },
    names: { Image: [0x010e, 0x013b, 0x8298, 0x9c9b, 0x9c9c, 0x9c9d, 0x9c9e, 0x9c9f], Exif: [0x9286, 0xa430] },
    numbers: { Exif: [0x927c, 0xa420, 0xa431, 0xa435] },
}
const ALWAYS = { Image: [0x8769, 0x8825, 0xa005, 0x0201, 0x0202], Exif: [0x927c, 0xa005] }          // pointers are written again; MakerNote and the preview cannot move
const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 4, 6: 1, 7: 1, 8: 2, 9: 4, 10: 4, 11: 4, 12: 8 }, COUNT = { 5: 2, 10: 2 }          // the size of one part of a value; a rational has two
const LONGEST = 64 * 1024, WINDOW = 256 * 1024, PARTS = 20000, SECONDS = 20

class Odd extends Error {}
const odd = why => { throw new Odd(why) }
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(Math.max(0, at), Math.max(0, at + n)))
const concat = parts => { const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length } return all }
function reading(blob) {
    const until = Date.now() + SECONDS * 1000; let reads = 0
    return async (from, n) => { if (from < 0 || n < 0 || from + n > blob.size) odd('damaged'); if (++reads > PARTS || Date.now() > until) odd('too long'); return new Uint8Array(await blob.slice(from, from + n).arrayBuffer()) }
}

// ---------------------------------------------------------------------------------------------------------- the TIFF of Exif: read raw, written again

/** The entries of IFD0, Exif and GPS, each { tag, type, count, bytes } with bytes as little-endian. */
function entries(t) {
    const le = ascii(t, 0, 2) === 'II'; if (!le && ascii(t, 0, 2) !== 'MM') odd('not Exif')
    const v = new DataView(t.buffer, t.byteOffset, t.byteLength), u16 = at => { if (at + 2 > t.length) odd('damaged'); return v.getUint16(at, le) }, u32 = at => { if (at + 4 > t.length) odd('damaged'); return v.getUint32(at, le) }
    const one = at => {
        if (!at || at < 8 || at + 2 > t.length) return []
        const n = u16(at); if (n > 1000) odd('damaged')
        return Array.from({ length: n }, (_, i) => {
            const e = at + 2 + i * 12, tag = u16(e), type = u16(e + 2), count = u32(e + 4), part = SIZE[type]; if (!part) return null
            const size = part * (COUNT[type] ?? 1) * count; if (size > LONGEST) return { tag, type, count, bytes: null, pointer: type === 4 || type === 13 ? u32(e + 8) : 0 }
            const from = size > 4 ? u32(e + 8) : e + 8; if (from + size > t.length) return null
            const bytes = t.slice(from, from + size)
            if (!le && part > 1) for (let k = 0; k < bytes.length; k += part) bytes.subarray(k, k + part).reverse()          // big-endian to little-endian, one part at a time
            return { tag, type, count, bytes, pointer: (type === 4 || type === 13) && count === 1 ? u32(e + 8) : 0 }
        }).filter(Boolean)
    }
    const Image = one(u32(4)), find = tag => Image.find(x => x.tag === tag)?.pointer
    return { Image, Exif: one(find(0x8769)), GPS: one(find(0x8825)) }
}
/** One TIFF, little-endian, from { Image, Exif, GPS }: each list sorted, the values of more than 4 bytes after their table. */
export function writeTiff(groups) {
    const fill = list => list.filter(x => x.bytes).sort((a, b) => a.tag - b.tag)
    const exif = fill(groups.Exif ?? []), gps = fill(groups.GPS ?? [])
    const image = fill(groups.Image ?? []).concat(exif.length ? [{ tag: 0x8769, type: 4, count: 1, bytes: new Uint8Array(4), point: 'Exif' }] : [], gps.length ? [{ tag: 0x8825, type: 4, count: 1, bytes: new Uint8Array(4), point: 'GPS' }] : []).sort((a, b) => a.tag - b.tag)
    const blockSize = list => 2 + list.length * 12 + 4 + list.reduce((n, x) => n + (x.bytes.length > 4 ? x.bytes.length + (x.bytes.length & 1) : 0), 0)
    const at = { Image: 8 }; at.Exif = at.Image + blockSize(image); at.GPS = at.Exif + (exif.length ? blockSize(exif) : 0)
    const out = new Uint8Array(at.GPS + (gps.length ? blockSize(gps) : 0)), v = new DataView(out.buffer)
    out.set([0x49, 0x49, 0x2a, 0]); v.setUint32(4, 8, true)
    const put = (list, start) => {
        v.setUint16(start, list.length, true); let data = start + 2 + list.length * 12 + 4
        list.forEach((x, i) => {
            const e = start + 2 + i * 12; v.setUint16(e, x.tag, true); v.setUint16(e + 2, x.type, true); v.setUint32(e + 4, x.count, true)
            const bytes = x.point ? (() => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, at[x.point], true); return b })() : x.bytes
            if (bytes.length <= 4) out.set(bytes, e + 8); else { v.setUint32(e + 8, data, true); out.set(bytes, data); data += bytes.length + (bytes.length & 1) }
        })
        v.setUint32(start + 2 + list.length * 12, 0, true)
    }
    put(image, at.Image); if (exif.length) put(exif, at.Exif); if (gps.length) put(gps, at.GPS)
    return out
}
const text = s => { const b = new TextEncoder().encode(String(s).slice(0, 2000) + '\0'); return { type: 2, count: b.length, bytes: b } }
const rational3 = x => { const d = Math.floor(x), m = Math.floor((x - d) * 60), s = Math.round(((x - d) * 60 - m) * 60 * 100), b = new Uint8Array(24), v = new DataView(b.buffer); [[d, 1], [m, 1], [s, 100]].forEach(([n, q], i) => { v.setUint32(i * 8, n, true); v.setUint32(i * 8 + 4, q, true) }); return { type: 5, count: 3, bytes: b } }
/** The time as Exif writes it, from what a date field gives: 2026-12-24T10:11 */
const exifTime = t => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(t ?? ''); if (!m) odd('a time that does not read'); return `${m[1]}:${m[2]}:${m[3]} ${m[4]}:${m[5]}:${m[6] ?? '00'}` }

/** The new Exif: the old one, without the kinds that go, with what was typed, and without what cannot move. */
function newExif(old, drop, set) {
    const g = old ?? { Image: [], Exif: [], GPS: [] }, gone = (group, tag) => ALWAYS[group]?.includes(tag) || drop.some(k => TAGS[k]?.[group]?.includes(tag))
    const out = { Image: g.Image.filter(x => !gone('Image', x.tag)), Exif: g.Exif.filter(x => !gone('Exif', x.tag)), GPS: drop.includes('place') ? [] : g.GPS.filter(x => !gone('GPS', x.tag)) }
    const put = (group, tag, value) => { out[group] = out[group].filter(x => x.tag !== tag); if (value) out[group].push({ tag, ...value }) }
    if (set.time !== undefined) { const t = set.time ? text(exifTime(set.time)) : null; put('Image', 0x0132, t); put('Exif', 0x9003, t); put('Exif', 0x9004, t); for (const tag of [0x9010, 0x9011, 0x9012]) put('Exif', tag, null) }
    if (set.title !== undefined) { put('Image', 0x010e, set.title ? text(set.title) : null); put('Image', 0x9c9b, null) }
    if (set.author !== undefined) { put('Image', 0x013b, set.author ? text(set.author) : null); put('Image', 0x9c9d, null) }
    if (set.rights !== undefined) put('Image', 0x8298, set.rights ? text(set.rights) : null)
    if (set.place !== undefined) {
        out.GPS = []
        if (set.place) {
            const { lat, lon } = set.place; if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) odd('a place that does not read')
            out.GPS = [{ tag: 0, type: 1, count: 4, bytes: Uint8Array.of(2, 3, 0, 0) }, { tag: 1, ...text(lat < 0 ? 'S' : 'N') }, { tag: 2, ...rational3(Math.abs(lat)) }, { tag: 3, ...text(lon < 0 ? 'W' : 'E') }, { tag: 4, ...rational3(Math.abs(lon)) }]
        }
    }
    return out.Image.length || out.Exif.length || out.GPS.length ? writeTiff(out) : null
}

// ---------------------------------------------------------------------------------------------------------- each kind: the Exif block put back, the rest copied

export async function edit(blob, { drop = [], set = {} } = {}) {
    const kind = kindOf(new Uint8Array(await blob.slice(0, 16).arrayBuffer()))
    if (!['jpeg', 'png', 'webp'].includes(kind)) return { kind, blob, unchanged: 'not this kind' }
    try { return { kind, ...await (kind === 'jpeg' ? jpeg : kind === 'png' ? png : webp)(reading(blob), blob, drop.filter(k => KINDS.includes(k)), set) } }
    catch (e) { if (e instanceof Odd) return { kind, blob, unchanged: e.message }; throw e }
}
const slices = (blob, parts, type) => new Blob(parts.map(p => Array.isArray(p) ? blob.slice(p[0], p[1]) : p), { type })

async function jpeg(read, blob, drop, set) {
    const parts = [[0, 2]], notes = []; let at = 2, old = null, mpf = false, scanned = false
    while (at + 4 <= blob.size) {
        const h = await read(at, 4); if (h[0] !== 0xff) odd('damaged')
        if (h[1] === 0xff) { at++; continue }
        if (h[1] === 0xda) { scanned = true; break }
        if (h[1] === 0xd8 || h[1] === 0xd9) odd('damaged')
        const len = h[2] << 8 | h[3]; if (len < 2 || at + 2 + len > blob.size) odd('damaged')
        const marker = h[1], data = marker === 0xe1 || marker === 0xe2 || marker === 0xfe ? await read(at + 4, len - 2) : null
        if (marker === 0xe1 && ascii(data, 0, 6) === 'Exif\0\0') { old ??= entries(data.subarray(6)) }
        else if (marker === 0xe1 && /^http:\/\/ns\.adobe\.com\/x/.test(ascii(data, 0, 40))) notes.push('XMP')
        else if (marker === 0xfe) notes.push('comment')
        else if (marker === 0xe2 && ascii(data, 0, 4) === 'MPF\0') { mpf = true; notes.push('second picture') }
        else parts.push([at, at + 2 + len])
        at += 2 + len
    }
    if (!scanned) odd('no picture')
    const exif = newExif(old, drop, set)
    if (exif) { const n = exif.length + 8; parts.splice(1, 0, concat([Uint8Array.of(0xff, 0xe1, n >> 8, n & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0), exif])) }
    // the picture data to its end, and with MPF the pictures behind it go: they can hold the same data, and their offsets would no longer be right
    let eoi = -1                                                              // a picture with no end is not changed, as in photo-data.mjs
    for (let s = at; s < blob.size && eoi < 0;) {
        const w = await read(s, Math.min(WINDOW, blob.size - s))
        for (let i = 0; i + 1 < w.length; i++) if (w[i] === 0xff && w[i + 1] === 0xd9) { eoi = s + i + 2; break }
        if (w.length < 2) break; s += w.length - 1
    }
    if (eoi < 0) odd('no end')
    parts.push([at, mpf ? eoi : blob.size])
    return { blob: slices(blob, parts, blob.type), dropped: drop, notes }
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
function chunk(type, data) {
    const all = new Uint8Array(12 + data.length), v = new DataView(all.buffer)
    v.setUint32(0, data.length); all.set(new TextEncoder().encode(type), 4); all.set(data, 8)
    let c = 0xffffffff; for (const x of all.subarray(4, 8 + data.length)) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8)
    v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0); return all
}
async function png(read, blob, drop, set) {
    const parts = [[0, 8]], notes = []; let at = 8, old = null, ihdr = -1, ended = false
    while (at + 12 <= blob.size) {
        const h = await read(at, 8), len = (h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0, type = ascii(h, 4, 4); if (at + 12 + len > blob.size) odd('damaged')
        if (type === 'eXIf') old ??= entries(await read(at + 8, len))
        else if (['tEXt', 'iTXt', 'zTXt'].includes(type)) notes.push('text')
        else if (type === 'tIME' && (drop.includes('time') || set.time !== undefined)) notes.push('time of change')
        else { parts.push([at, at + 12 + len]); if (type === 'IHDR') ihdr = parts.length }
        at += 12 + len; if (type === 'IEND') { ended = true; break }
    }
    if (!ended || ihdr < 0) odd('damaged')
    const exif = newExif(old, drop, set); if (exif) parts.splice(ihdr, 0, chunk('eXIf', exif))
    return { blob: slices(blob, parts, blob.type), dropped: drop, notes }
}
async function webp(read, blob, drop, set) {
    const riff = await read(0, 12), whole = (riff[4] | riff[5] << 8 | riff[6] << 16 | riff[7] << 24) >>> 0; if (whole + 8 !== blob.size) odd('a wrong RIFF size')
    const parts = [riff], notes = []; let at = 12, old = null, vp8x = null, length = 12
    while (at + 8 <= blob.size) {
        const h = await read(at, 8), type = ascii(h, 0, 4), len = (h[4] | h[5] << 8 | h[6] << 16 | h[7] << 24) >>> 0, step = 8 + len + (len & 1); if (at + 8 + len > blob.size) odd('damaged')
        if (type === 'EXIF') { const d = await read(at + 8, len); old ??= entries(ascii(d, 0, 6) === 'Exif\0\0' ? d.subarray(6) : d) }
        else if (type === 'XMP ') notes.push('XMP')
        else if (type === 'VP8X') { vp8x = await read(at, 8 + len); parts.push(vp8x); length += vp8x.length }
        else { const end = Math.min(at + step, blob.size); parts.push([at, end]); length += end - at }
        at += step
    }
    const exif = newExif(old, drop, set)
    if (exif) { if (!vp8x) odd('no room for Exif'); const c = new Uint8Array(8 + exif.length + (exif.length & 1)); c.set(new TextEncoder().encode('EXIF')); new DataView(c.buffer).setUint32(4, exif.length, true); c.set(exif, 8); parts.push(c); length += c.length }
    if (vp8x) vp8x[8] = (vp8x[8] & ~0x0c) | (exif ? 0x08 : 0)
    new DataView(riff.buffer, riff.byteOffset).setUint32(4, length - 8, true)
    return { blob: slices(blob, parts, blob.type), dropped: drop, notes }
}
