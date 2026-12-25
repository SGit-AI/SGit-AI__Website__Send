/* photo-data.mjs: the hidden data of a photo comes off before it is encrypted (Issues__Send #450), and the tool of #451 reads it with the same code. No page of its own.
 *
 *   strip(bytes)  ->  { kind, bytes, found, removed, kept } or { kind, bytes, unchanged: why }
 *     kind      'jpeg', 'png', 'webp', 'heic', 'movie' or '' when it is none of these
 *     bytes     the photo without its data, or the same bytes when nothing came off
 *     found     what it held, as keys of FOUND: 'place', 'time', 'phone', 'numbers', 'text'
 *     removed   the blocks that were cut out, by name; kept: what stayed on purpose ('orientation', 'colours', 'more pictures')
 *   look(bytes)   ->  the same `found` without changing anything, for the side that opens a photo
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
const MOST = 512 * 1024 * 1024

class Odd extends Error {}
const odd = why => { throw new Odd(why) }
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n))
const concat = parts => { const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length } return all }
const reader = (t, le) => ({
    u16: at => { if (at < 0 || at + 2 > t.length) odd('damaged'); return le ? t[at] | t[at + 1] << 8 : t[at] << 8 | t[at + 1] },
    u32: at => { if (at < 0 || at + 4 > t.length) odd('damaged'); return le ? (t[at] | t[at + 1] << 8 | t[at + 2] << 16 | t[at + 3] << 24) >>> 0 : (t[at] << 24 | t[at + 1] << 16 | t[at + 2] << 8 | t[at + 3]) >>> 0 },
})

export function kindOf(b) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
    if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png'
    if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp'
    if (ascii(b, 4, 4) === 'ftyp') return /^(hei[cxms]|hev[cx]|mif1|msf1|avif|avis)$/.test(ascii(b, 8, 4)) ? 'heic' : 'movie'
    return ''
}

export function strip(bytes) {
    const kind = kindOf(bytes)
    if (!kind) return { kind, bytes, unchanged: 'not a photo' }
    if (kind === 'heic' || kind === 'movie') return { kind, bytes, unchanged: 'not cleaned yet' }
    if (bytes.length > MOST) return { kind, bytes, unchanged: 'too large to clean here' }
    try {
        const r = kind === 'jpeg' ? jpeg(bytes, true) : kind === 'png' ? png(bytes) : webp(bytes)
        return { kind, bytes: r.removed.length ? r.bytes : bytes, found: Object.keys(FOUND).filter(f => r.found.includes(f)), removed: r.removed, kept: [...new Set(r.kept)] }
    } catch (e) { if (e instanceof Odd) return { kind, bytes, unchanged: e.message }; throw e }
}
export const look = bytes => strip(bytes).found ?? []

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
/** first: the first picture of the file, which carries MPF and the pictures behind it. Gives { bytes, found, removed, kept }. */
function jpeg(b, first) {
    const out = [b.subarray(0, 2)], found = [], removed = [], kept = []
    let at = 2, length = 2, mpf = null, end = -1
    const put = part => { out.push(part); length += part.length }
    while (at < b.length) {
        if (b[at] !== 0xff) odd('damaged')
        let m = b[at + 1]; while (m === 0xff && at + 2 < b.length) { at++; m = b[at + 1] }          // fill bytes
        if (m === 0xd9) { put(b.subarray(at, at + 2)); end = at + 2; break }
        if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { put(b.subarray(at, at + 2)); at += 2; continue }
        if (at + 4 > b.length) odd('damaged')
        const len = b[at + 2] << 8 | b[at + 3]; if (len < 2 || at + 2 + len > b.length) odd('damaged')
        const data = b.subarray(at + 4, at + 2 + len)
        if (m === 0xda) {                                                     // a scan: the picture data, copied as it is up to the next marker that is not inside it
            let s = at + 2 + len
            while (s + 1 < b.length && !(b[s] === 0xff && b[s + 1] !== 0 && b[s + 1] !== 0xff && !(b[s + 1] >= 0xd0 && b[s + 1] <= 0xd7))) s++
            if (s + 1 >= b.length) odd('damaged')
            put(b.subarray(at, s)); at = s; continue
        }
        let keep = true
        if (m === 0xe1 && ascii(data, 0, 6) === 'Exif\0\0' && onlyOrientation(data.subarray(6))) kept.push('orientation')
        else if (m === 0xe1 && ascii(data, 0, 6) === 'Exif\0\0') {
            const t = data.subarray(6), { found: f, orientation } = exif(t); found.push(...f); removed.push('Exif'); keep = false
            if (orientation !== 1) { const small = orientationOnly(orientation), n = small.length + 8; put(Uint8Array.of(0xff, 0xe1, n >> 8, n & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0)); put(small); kept.push('orientation') }
        } else if (m === 0xe1 && (ascii(data, 0, XMP.length) === XMP || ascii(data, 0, XMP_MORE.length) === XMP_MORE)) { found.push(...xmpSays(data)); removed.push('XMP'); keep = false }
        else if (m === 0xe2 && ascii(data, 0, 12) === 'ICC_PROFILE\0') kept.push('colours')
        else if (m === 0xe2 && ascii(data, 0, 4) === 'MPF\0') { if (first) mpf = { at: length + 8, data: data.subarray(4), from: at + 8 }; kept.push('more pictures') }
        else if (m === 0xed) { found.push('text'); removed.push('IPTC'); keep = false }
        else if (m === 0xfe) { found.push('text'); removed.push('comment'); keep = false }
        else if (m >= 0xe1 && m <= 0xef && m !== 0xee) { found.push('text'); removed.push(`APP${m - 0xe0}`); keep = false }          // APP14 (Adobe) says how the colours are stored, and stays
        if (keep) put(b.subarray(at, at + 2 + len))
        at += 2 + len
    }
    if (end < 0) odd('damaged')
    let bytes = concat(out)
    if (first && mpf) bytes = behind(b, bytes, mpf, found, removed, kept)
    else if (first && end < b.length) removed.push('what lies behind the picture')           // a movie or the data of an app, which nobody sees
    return { bytes, found, removed, kept }
}
/** The pictures behind the first one, as MPF lists them: each cleaned and put behind the new first picture, and MPF told where they are now. */
function behind(old, primary, mpf, found, removed, kept) {
    const t = mpf.data, le = ascii(t, 0, 2) === 'II'; if (!le && ascii(t, 0, 2) !== 'MM') odd('damaged')
    const { u16, u32 } = reader(t, le), ifd = u32(4), n = u16(ifd); let list = -1, count = 0
    for (let i = 0; i < n && i < 64; i++) { const e = ifd + 2 + i * 12; if (u16(e) === 0xb002) { count = u32(e + 4) / 16; list = u32(e + 8) } }
    if (list < 0 || !Number.isInteger(count) || count < 1 || count > 64 || list + count * 16 > t.length) odd('damaged')
    const parts = []
    let last = 0
    for (let i = 1; i < count; i++) {
        const e = list + i * 16, size = u32(e + 4), off = u32(e + 8), from = mpf.from + off
        if (!size || !off || from + size > old.length) odd('damaged')
        const inner = jpeg(old.subarray(from, from + size), false); found.push(...inner.found); removed.push(...inner.removed.map(x => `${x}, picture ${i + 1}`)); kept.push(...inner.kept)
        parts.push(inner.bytes); last = Math.max(last, from + size)
    }
    // MPF again, with the sizes and offsets of now. It is as long as it was, so the first picture keeps its length
    const w32 = (a, at, v) => { if (le) { a[at] = v; a[at + 1] = v >>> 8; a[at + 2] = v >>> 16; a[at + 3] = v >>> 24 } else { a[at] = v >>> 24; a[at + 1] = v >>> 16; a[at + 2] = v >>> 8; a[at + 3] = v } }
    const first = primary.slice(), table = first.subarray(mpf.at, mpf.at + t.length)
    w32(table, list + 4, first.length)
    let at = first.length
    for (let i = 1; i < count; i++) { w32(table, list + i * 16 + 4, parts[i - 1].length); w32(table, list + i * 16 + 8, at - mpf.at); at += parts[i - 1].length }
    if (last < old.length) removed.push('what lies behind the pictures')
    return concat([first, ...parts])
}

// ---------------------------------------------------------------------------------------------------------- PNG

const CUT = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'])
function png(b) {
    const out = [b.subarray(0, 8)], found = [], removed = [], kept = []
    let at = 8, ended = false
    while (at + 12 <= b.length) {
        const len = (b[at] << 24 | b[at + 1] << 16 | b[at + 2] << 8 | b[at + 3]) >>> 0, type = ascii(b, at + 4, 4); if (at + 12 + len > b.length || !/^[A-Za-z]{4}$/.test(type)) odd('damaged')
        const data = b.subarray(at + 8, at + 8 + len)
        if (type === 'eXIf' && onlyOrientation(data)) { out.push(b.subarray(at, at + 12 + len)); kept.push('orientation') }
        else if (CUT.has(type)) {
            removed.push(type)
            if (type === 'eXIf') { const { found: f, orientation } = exif(data); found.push(...f); if (orientation !== 1) { out.push(chunk('eXIf', orientationOnly(orientation))); kept.push('orientation') } }
            else found.push(type === 'tIME' ? 'time' : 'text')
        } else { out.push(b.subarray(at, at + 12 + len)); if (type === 'iCCP' || type === 'sRGB') kept.push('colours') }
        at += 12 + len
        if (type === 'IEND') { ended = true; break }
    }
    if (!ended) odd('damaged')
    if (at < b.length) removed.push('what lies behind the picture')
    return { bytes: concat(out), found, removed, kept }
}
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
function chunk(type, data) {
    const all = new Uint8Array(12 + data.length), v = new DataView(all.buffer)
    v.setUint32(0, data.length); all.set(new TextEncoder().encode(type), 4); all.set(data, 8)
    let c = 0xffffffff; for (const x of all.subarray(4, 8 + data.length)) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8)
    v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0); return all
}

// ---------------------------------------------------------------------------------------------------------- WebP

function webp(b) {
    const size = (b[4] | b[5] << 8 | b[6] << 16 | b[7] << 24) >>> 0; if (size + 8 > b.length || size < 4) odd('damaged')
    const out = [], found = [], removed = [], kept = []
    let at = 12, vp8x = -1, length = 0, orientation = 1
    while (at + 8 <= size + 8) {
        const type = ascii(b, at, 4), len = (b[at + 4] | b[at + 5] << 8 | b[at + 6] << 16 | b[at + 7] << 24) >>> 0, whole = 8 + len + (len & 1)
        if (at + 8 + len > b.length) odd('damaged')
        const data = b.subarray(at + 8, at + 8 + len)
        if (type === 'EXIF' && onlyOrientation(data)) { orientation = data[18] }
        else if (type === 'EXIF') { const t = ascii(data, 0, 6) === 'Exif\0\0' ? data.subarray(6) : data, f = exif(t); found.push(...f.found); orientation = f.orientation; removed.push('EXIF') }
        else if (type === 'XMP ') { found.push(...xmpSays(data)); removed.push('XMP') }
        else { if (type === 'VP8X') vp8x = length; if (type === 'ICCP') kept.push('colours'); const part = b.subarray(at, Math.min(at + whole, b.length)); out.push(part); length += part.length }
        at += whole
    }
    if (orientation !== 1) { const t = orientationOnly(orientation), c = new Uint8Array(8 + t.length); c.set(new TextEncoder().encode('EXIF')); new DataView(c.buffer).setUint32(4, t.length, true); c.set(t, 8); out.push(c); kept.push('orientation') }
    const body = concat(out)
    if (vp8x >= 0) body[vp8x + 8] = (body[vp8x + 8] & ~0x0c) | (orientation !== 1 ? 0x08 : 0)          // the flags say which of EXIF and XMP are there now
    const head = new Uint8Array(12); head.set(b.subarray(0, 12)); new DataView(head.buffer).setUint32(4, body.length + 4, true)
    return { bytes: concat([head, body]), found, removed, kept }
}
