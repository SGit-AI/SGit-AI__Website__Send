/* photo-data.mjs: the hidden data of a photo comes off before it is encrypted (Issues__Send #450), and the tool of #451 reads it with the same code. No page of its own.
 *
 *   await strip(blob)  ->  { kind, blob, found, removed, kept } or { kind, blob, unchanged: why }
 *     kind      'jpeg', 'png', 'webp', 'heic', 'movie' or '' when it is none of these
 *     blob      the photo without its data, or the same blob when nothing came off. It is made of slices of the original and the few bytes written here, so a large
 *               photo is never read into memory as a whole: only the headers of its blocks, the small blocks of data, and the picture data 256 KB at a time
 *     found     what it held, as keys of FOUND in their order: 'place', 'time', 'phone', 'numbers', 'text'
 *     removed   the blocks that were cut out, by name; kept: what stayed on purpose ('orientation', 'colours', 'more pictures')
 *   await look(blob)  ->  the same `found`, for the side that opens a photo
 *   kindOf(firstBytes)  ->  kind, from the first 16 bytes
 *
 * Only whole blocks are cut out. The picture data is copied as it is and never compressed again, so every dot stays the same:
 *   JPEG  APP1 Exif (its orientation goes back in, as a small Exif of its own), APP1 XMP, APP13 IPTC, COM, and every other APPn but JFIF (APP0), the colour
 *         profile and MPF (APP2) and Adobe (APP14). A phone puts more pictures behind the first one (MPF: the gain map for bright screens, and others): each is
 *         cleaned the same way, and the offsets of MPF are written again. What lies behind the pictures and is none of them is cut off.
 *   PNG   eXIf (orientation kept as above), tEXt, zTXt, iTXt and tIME
 *   WebP  EXIF (orientation kept) and XMP, and the flags of VP8X follow
 *   HEIC and movies are only recognised: they can hold a place too, and cleaning them is a step of its own.
 * A file that does not read as it should is not changed, and says why. Every length is checked before it is used: a hostile file only ends in `unchanged`. */

export const FOUND = { place: 'the place where it was taken', time: 'when it was taken', phone: 'the phone or camera, and its software', numbers: 'numbers that belong to this one photo', text: 'other notes' }
const MOST = 2 * 1024 * 1024 * 1024, WINDOW = 256 * 1024          // the most read at once: as little as the rest of the page reads of a photo

class Odd extends Error {}
const odd = why => { throw new Odd(why) }
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n))
const reader = (t, le) => ({
    u16: at => { if (at < 0 || at + 2 > t.length) odd('damaged'); return le ? t[at] | t[at + 1] << 8 : t[at] << 8 | t[at + 1] },
    u32: at => { if (at < 0 || at + 4 > t.length) odd('damaged'); return le ? (t[at] | t[at + 1] << 8 | t[at + 2] << 16 | t[at + 3] << 24) >>> 0 : (t[at] << 24 | t[at + 1] << 16 | t[at + 2] << 8 | t[at + 3]) >>> 0 },
})
/** The bytes from `from`, n of them, and never past `to`: a short read means a damaged file. */
const bytesOf = blob => async (from, n, to = blob.size) => { if (from < 0 || n < 0 || from + n > to) odd('damaged'); return new Uint8Array(await blob.slice(from, from + n).arrayBuffer()) }
/** What is written out: slices of the original as [from, to], and new bytes. length: how long it is so far. */
function output() {
    const parts = []; let length = 0
    return { parts, get length() { return length }, range(from, to) { if (to > from) { parts.push([from, to]); length += to - from } }, bytes(b) { parts.push(b); length += b.length } }
}
const blobOf = (blob, parts, type) => new Blob(parts.map(p => Array.isArray(p) ? blob.slice(p[0], p[1]) : p), { type })

export function kindOf(b) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
    if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png'
    if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp'
    if (ascii(b, 4, 4) === 'ftyp') return /^(hei[cxms]|hev[cx]|mif1|msf1|avif|avis)$/.test(ascii(b, 8, 4)) ? 'heic' : 'movie'
    return ''
}

export async function strip(blob) {
    const kind = kindOf(new Uint8Array(await blob.slice(0, 16).arrayBuffer()))
    if (!kind) return { kind, blob, unchanged: 'not a photo' }
    if (kind === 'heic' || kind === 'movie') return { kind, blob, unchanged: 'not cleaned yet' }
    if (blob.size > MOST) return { kind, blob, unchanged: 'too large to clean here' }
    try {
        const read = bytesOf(blob), r = kind === 'jpeg' ? await jpeg(read, 0, blob.size, true) : kind === 'png' ? await png(read, blob.size) : await webp(read, blob.size)
        const found = Object.keys(FOUND).filter(f => r.found.includes(f)), kept = [...new Set(r.kept)]
        return { kind, blob: r.removed.length ? blobOf(blob, r.out.parts, blob.type) : blob, found, removed: r.removed, kept }
    } catch (e) { if (e instanceof Odd) return { kind, blob, unchanged: e.message }; throw e }
}
export const look = async blob => (await strip(blob)).found ?? []

// ---------------------------------------------------------------------------------------------------------- Exif: what is in it, and its orientation

/** Reads the TIFF inside an Exif block only to say what it holds, and which way is up. */
function exif(t) {
    const found = [], le = ascii(t, 0, 2) === 'II'; if (!le && ascii(t, 0, 2) !== 'MM') return { found: ['text'], orientation: 1 }
    const { u16, u32 } = reader(t, le)
    const ifd = at => { if (at < 8 || at + 2 > t.length) return []; const n = u16(at); if (n > 1000) odd('damaged'); return Array.from({ length: n }, (_, i) => { const e = at + 2 + i * 12; return [u16(e), u16(e + 2), e + 8] }) }
    let orientation = 1
    for (const [tag, type, v] of ifd(u32(4))) {
        if (tag === 0x0112 && type === 3) orientation = u16(v)
        if ([0x010f, 0x0110, 0x0131].includes(tag)) found.push('phone')
        if (tag === 0x0132) found.push('time')
        if (tag === 0x8825 && ifd(u32(v)).length) found.push('place')
        if (tag === 0x8769) for (const [inner] of ifd(u32(v))) { if ([0x9003, 0x9004, 0x9010, 0x9011].includes(inner)) found.push('time'); if ([0xa420, 0xa431, 0xa435].includes(inner)) found.push('numbers'); if ([0xa433, 0xa434].includes(inner)) found.push('phone') }
        if ([0x013b, 0x8298, 0x010e].includes(tag)) found.push('text')
    }
    return { found, orientation: orientation >= 1 && orientation <= 8 ? orientation : 1 }
}
/** A TIFF with only the orientation in it: what a picture needs to stand the right way up, and nothing else. */
export const orientationOnly = o => Uint8Array.of(0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, o, 0, 0, 0, 0, 0, 0, 0)
/** It is the orientation alone already, as this module writes it: it stays as it is, so that cleaning twice changes nothing. */
const onlyOrientation = t => t.length === 26 && orientationOnly(t[18]).every((x, i) => x === t[i])
const xmpSays = d => { const s = ascii(d, 0, Math.min(d.length, 65536)), f = []; if (/GPS|Location|City|Country/i.test(s)) f.push('place'); if (/DateCreated|CreateDate|DateTimeOriginal/i.test(s)) f.push('time'); if (/tiff:Make|tiff:Model|CreatorTool/i.test(s)) f.push('phone'); if (/DocumentID|InstanceID|ImageUniqueID/i.test(s)) f.push('numbers'); return f.length ? f : ['text'] }

// ---------------------------------------------------------------------------------------------------------- JPEG, with the pictures behind it (MPF)

const XMP = 'http://ns.adobe.com/xap/1.0/\0', XMP_MORE = 'http://ns.adobe.com/xmp/extension/\0'
/** The end of the picture data of a scan: the next marker that is not inside it, read a window at a time. */
async function scanEnd(read, from, to) {
    for (let at = from; at < to; at += WINDOW - 1) {
        const w = await read(at, Math.min(WINDOW, to - at), to)
        for (let i = 0; i + 1 < w.length; i++) if (w[i] === 0xff) { const m = w[i + 1]; if (m !== 0 && m !== 0xff && !(m >= 0xd0 && m <= 0xd7)) return at + i }
        if (w.length < 2) break
    }
    odd('damaged')
}
/** One picture, from `start` to at most `to`. first: the first picture of the file, which carries MPF and the pictures behind it. */
async function jpeg(read, start, to, first) {
    const out = output(), found = [], removed = [], kept = []
    out.range(start, start + 2)
    let at = start + 2, mpf = null, end = -1
    while (at < to) {
        const head = await read(at, Math.min(4, to - at), to)
        if (head[0] !== 0xff || head.length < 2) odd('damaged')
        const m = head[1]
        if (m === 0xff) { at++; continue }                                    // a fill byte
        if (m === 0xd9) { out.range(at, at + 2); end = at + 2; break }
        if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { out.range(at, at + 2); at += 2; continue }
        if (head.length < 4) odd('damaged')
        const len = head[2] << 8 | head[3]; if (len < 2 || at + 2 + len > to) odd('damaged')
        if (m === 0xda) { const s = await scanEnd(read, at + 2 + len, to); out.range(at, s); at = s; continue }          // a scan: the picture data, copied as it is
        const meta = m === 0xfe || (m >= 0xe0 && m <= 0xef), data = meta && m !== 0xe0 && m !== 0xee ? await read(at + 4, len - 2, to) : null
        let keep = true
        if (m === 0xe1 && ascii(data, 0, 6) === 'Exif\0\0' && onlyOrientation(data.subarray(6))) kept.push('orientation')
        else if (m === 0xe1 && ascii(data, 0, 6) === 'Exif\0\0') {
            const { found: f, orientation } = exif(data.subarray(6)); found.push(...f); removed.push('Exif'); keep = false
            if (orientation !== 1) { const small = orientationOnly(orientation), n = small.length + 8; out.bytes(Uint8Array.of(0xff, 0xe1, n >> 8, n & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0)); out.bytes(small); kept.push('orientation') }
        } else if (m === 0xe1 && (ascii(data, 0, XMP.length) === XMP || ascii(data, 0, XMP_MORE.length) === XMP_MORE)) { found.push(...xmpSays(data)); removed.push('XMP'); keep = false }
        else if (m === 0xe2 && ascii(data, 0, 12) === 'ICC_PROFILE\0') kept.push('colours')
        else if (m === 0xe2 && ascii(data, 0, 4) === 'MPF\0') {
            kept.push('more pictures')
            if (first) { const seg = await read(at, 2 + len, to); mpf = { seg, at: out.length + 8, from: at + 8 }; out.bytes(seg); keep = false }
        }
        else if (m === 0xed) { found.push('text'); removed.push('IPTC'); keep = false }
        else if (m === 0xfe) { found.push('text'); removed.push('comment'); keep = false }
        else if (m >= 0xe1 && m <= 0xef && m !== 0xee) { found.push('text'); removed.push(`APP${m - 0xe0}`); keep = false }          // APP14 (Adobe) says how the colours are stored, and stays
        if (keep) out.range(at, at + 2 + len)
        at += 2 + len
    }
    if (end < 0) odd('damaged')
    if (first && mpf) await behind(read, to, out, mpf, found, removed, kept)
    else if (first && end < to) removed.push('what lies behind the picture')            // a movie or the data of an app, which nobody sees
    return { out, found, removed, kept }
}
/** The pictures behind the first one, as MPF lists them: each cleaned and put behind the first picture, and MPF told where they are now. */
async function behind(read, size, out, mpf, found, removed, kept) {
    const t = mpf.seg.subarray(8), le = ascii(t, 0, 2) === 'II'; if (!le && ascii(t, 0, 2) !== 'MM') odd('damaged')
    const { u16, u32 } = reader(t, le), ifd = u32(4), n = u16(ifd); let list = -1, count = 0
    for (let i = 0; i < n && i < 64; i++) { const e = ifd + 2 + i * 12; if (u16(e) === 0xb002) { count = u32(e + 4) / 16; list = u32(e + 8) } }
    if (list < 0 || !Number.isInteger(count) || count < 1 || count > 64 || list + count * 16 > t.length) odd('damaged')
    const w32 = (at, v) => { if (le) { t[at] = v; t[at + 1] = v >>> 8; t[at + 2] = v >>> 16; t[at + 3] = v >>> 24 } else { t[at] = v >>> 24; t[at + 1] = v >>> 16; t[at + 2] = v >>> 8; t[at + 3] = v } }
    const first = out.length, inners = []; let last = 0
    for (let i = 1; i < count; i++) {
        const e = list + i * 16, length = u32(e + 4), off = u32(e + 8), from = mpf.from + off
        if (!length || !off || from + length > size) odd('damaged')
        const inner = await jpeg(read, from, from + length, false); found.push(...inner.found); removed.push(...inner.removed.map(x => `${x}, picture ${i + 1}`)); kept.push(...inner.kept)
        inners.push(inner.out); last = Math.max(last, from + length)
    }
    // MPF again, with the sizes and offsets of now: it is as long as it was, so the first picture keeps its length, and its bytes are changed where they stand
    w32(list + 4, first)
    let at = first
    for (let i = 1; i < count; i++) { const o = inners[i - 1]; w32(list + i * 16 + 4, o.length); w32(list + i * 16 + 8, at - mpf.at); at += o.length; for (const p of o.parts) Array.isArray(p) ? out.range(p[0], p[1]) : out.bytes(p) }
    if (last < size) removed.push('what lies behind the pictures')
}

// ---------------------------------------------------------------------------------------------------------- PNG

const CUT = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'])
async function png(read, size) {
    const out = output(), found = [], removed = [], kept = []
    out.range(0, 8)
    let at = 8, ended = false
    while (at + 12 <= size) {
        const head = await read(at, 8), len = (head[0] << 24 | head[1] << 16 | head[2] << 8 | head[3]) >>> 0, type = ascii(head, 4, 4)
        if (at + 12 + len > size || !/^[A-Za-z]{4}$/.test(type)) odd('damaged')
        if (type === 'eXIf') {
            const data = await read(at + 8, len)
            if (onlyOrientation(data)) { out.range(at, at + 12 + len); kept.push('orientation') }
            else { removed.push(type); const { found: f, orientation } = exif(data); found.push(...f); if (orientation !== 1) { out.bytes(chunk('eXIf', orientationOnly(orientation))); kept.push('orientation') } }
        } else if (CUT.has(type)) { removed.push(type); found.push(type === 'tIME' ? 'time' : 'text') }
        else { out.range(at, at + 12 + len); if (type === 'iCCP' || type === 'sRGB') kept.push('colours') }
        at += 12 + len
        if (type === 'IEND') { ended = true; break }
    }
    if (!ended) odd('damaged')
    if (at < size) removed.push('what lies behind the picture')
    return { out, found, removed, kept }
}
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
function chunk(type, data) {
    const all = new Uint8Array(12 + data.length), v = new DataView(all.buffer)
    v.setUint32(0, data.length); all.set(new TextEncoder().encode(type), 4); all.set(data, 8)
    let c = 0xffffffff; for (const x of all.subarray(4, 8 + data.length)) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8)
    v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0); return all
}

// ---------------------------------------------------------------------------------------------------------- WebP

async function webp(read, size) {
    const riff = await read(0, 12), whole = (riff[4] | riff[5] << 8 | riff[6] << 16 | riff[7] << 24) >>> 0; if (whole + 8 > size || whole < 4) odd('damaged')
    const out = output(), found = [], removed = [], kept = []
    out.bytes(riff)                                                           // its size is written again at the end
    let at = 12, vp8x = null, orientation = 1
    while (at + 8 <= whole + 8) {
        const head = await read(at, 8), type = ascii(head, 0, 4), len = (head[4] | head[5] << 8 | head[6] << 16 | head[7] << 24) >>> 0, step = 8 + len + (len & 1)
        if (at + 8 + len > size) odd('damaged')
        if (type === 'EXIF') { const data = await read(at + 8, len), t = ascii(data, 0, 6) === 'Exif\0\0' ? data.subarray(6) : data; if (onlyOrientation(t)) orientation = t[18]; else { const f = exif(t); found.push(...f.found); orientation = f.orientation; removed.push('EXIF') } }
        else if (type === 'XMP ') { found.push(...xmpSays(await read(at + 8, len))); removed.push('XMP') }
        else if (type === 'VP8X') { if (len < 10) odd('damaged'); vp8x = await read(at, 8 + len); out.bytes(vp8x) }
        else { if (type === 'ICCP') kept.push('colours'); out.range(at, Math.min(at + step, size)) }
        at += step
    }
    if (orientation !== 1) { const t = orientationOnly(orientation), c = new Uint8Array(8 + t.length); c.set(new TextEncoder().encode('EXIF')); new DataView(c.buffer).setUint32(4, t.length, true); c.set(t, 8); out.bytes(c); kept.push('orientation') }
    if (vp8x) vp8x[8] = (vp8x[8] & ~0x0c) | (orientation !== 1 ? 0x08 : 0)          // the flags say which of EXIF and XMP are there now
    new DataView(riff.buffer, riff.byteOffset).setUint32(4, out.length - 8, true)
    return { out, found, removed, kept }
}
