/* photo-data.mjs: the hidden data of a photo comes off before it is encrypted (Issues__Send #450, security round 71), and the tool of #451 reads it with the same
 * code. No page of its own, and no recursion.
 *
 *   await strip(blob)  ->  { kind, blob, found, removed, width, height } or { kind, blob, unchanged: why }; for a HEIC, photo-heic.mjs: no width and height
 *                          (most browsers cannot draw it: its proof is that it reads the result again), notes, and `say` when unchanged
 *     kind      'jpeg', 'png', 'webp'; 'heic', 'tiff', 'gif', 'raw', 'movie', 'zip', which are told and not changed; or '' when it is none of these
 *     blob      the photo with only what it needs to be shown, or the same blob when nothing came off. It is made of slices of the original, in their order, and
 *               the one minimal Exif written here, so a large photo is never read into memory as a whole: only the headers of its blocks, the small blocks of
 *               data, and the picture data 256 KB at a time
 *     found     what it held, as keys of FOUND in their order. removed: the names of the blocks that went. Both are empty when nothing went
 *     width, height   of the picture, as its header says: the page checks them against what the browser draws
 *   await look(blob)  ->  `found`, for the side that opens a photo
 *   kindOf(first16Bytes)  ->  kind
 *
 * A KEEP-list, never a drop-list. Whatever is not on it goes, and the picture data is copied as it is, so every dot stays the same:
 *   JPEG  SOI, DQT, DHT, DAC, DRI, SOFn, SOS with its data, EOI, the colour profile (APP2 ICC_PROFILE), and the two headers that say how the colours
 *         are stored: JFIF (APP0) without its preview, and the 12 bytes of Adobe (APP14). Every other APPn goes (Exif and its small preview,
 *         XMP, IPTC, JFXX, MPF with the second picture for bright screens), COM too, and everything after EOI (a motion photo puts a movie there)
 *   PNG   IHDR, PLTE, IDAT, IEND, tRNS, gAMA, cHRM, sRGB, iCCP, and the frames of an APNG: acTL, fcTL, fdAT. Everything after IEND goes
 *   WebP  VP8, VP8L, ALPH, ANIM, ANMF, ICCP, and VP8X with its EXIF and XMP flags cleared
 * Which way is up: a new, minimal Exif with only the orientation, never the old one.
 * When there is nothing to take off, the photo stays as it is, byte for byte. `found` is for the words alone: when a block went that nobody
 * here can read, the cleaned photo goes all the same (security round 73). A colour profile stays, and some name the maker of the screen or the camera.
 * Anything odd means: not changed, with why. A length past the end, an unknown marker before SOS, a second SOI, no EOI or IEND, a wrong RIFF size, an
 * unknown critical PNG chunk, too many parts, too long. The result is then read again: when anything in it is not on the list, or its size differs from
 * the original's, the original is given back, not changed. */

export const FOUND = { place: 'the place where it was taken', time: 'when it was taken', phone: 'the phone or camera, and its software', numbers: 'numbers that belong to this one photo', preview: 'a small preview, which can show the picture before it was cropped', picture: 'a second picture, for bright screens', text: 'other notes' }
const WINDOW = 256 * 1024, PARTS = 20000, MOST = 2 * 1024 * 1024 * 1024, SECONDS = 20          // the most read at once, as little as the rest of the page reads; the most parts, bytes and time

class Odd extends Error {}
const odd = why => { throw new Odd(why) }
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n))
const reader = (t, le) => ({
    u16: at => { if (at < 0 || at + 2 > t.length) odd('damaged'); return le ? t[at] | t[at + 1] << 8 : t[at] << 8 | t[at + 1] },
    u32: at => { if (at < 0 || at + 4 > t.length) odd('damaged'); return le ? (t[at] | t[at + 1] << 8 | t[at + 2] << 16 | t[at + 3] << 24) >>> 0 : (t[at] << 24 | t[at + 1] << 16 | t[at + 2] << 8 | t[at + 3]) >>> 0 },
})
/** The bytes from `from`, n of them: a read past the end means a damaged file. It also counts the parts and the time. */
function source(blob) {
    const until = Date.now() + SECONDS * 1000; let reads = 0
    return async (from, n) => { if (from < 0 || n < 0 || from + n > blob.size) odd('damaged'); if (++reads > PARTS * 4 || Date.now() > until) odd('too long'); return new Uint8Array(await blob.slice(from, from + n).arrayBuffer()) }
}
/** What goes out: slices of the original as [from, to], in their order, and new bytes. */
function output() {
    const parts = []; let length = 0
    return { parts, get length() { return length }, range(from, to) { if (to > from) { parts.push([from, to]); length += to - from; if (parts.length > PARTS) odd('too many parts') } }, bytes(b) { parts.push(b); length += b.length } }
}
const blobOf = (blob, parts, type) => new Blob(parts.map(p => Array.isArray(p) ? blob.slice(p[0], p[1]) : p), { type })

export function kindOf(b) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
    if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png'
    if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp'
    if (/^GIF8[79]a$/.test(ascii(b, 0, 6))) return 'gif'
    if (ascii(b, 0, 4) === 'II*\0' || ascii(b, 0, 4) === 'MM\0*') return 'tiff'          // also most RAW files: DNG, NEF, CR2, ARW
    if (ascii(b, 0, 4) === 'PK\x03\x04') return 'zip'
    if (ascii(b, 4, 4) === 'ftyp') { const brand = ascii(b, 8, 4); return /^(hei[cxms]|hev[cx]|mif1|msf1|avif|avis)$/.test(brand) ? 'heic' : brand === 'crx ' ? 'raw' : 'movie' }
    return ''
}
export const CLEANED = ['jpeg', 'png', 'webp'], WHOLE = [...CLEANED, 'heic']          // CLEANED: written again here, also one kind at a time (photo-edit.mjs); WHOLE: what strip() cleans, HEIC by photo-heic.mjs

export async function strip(blob) {
    const kind = kindOf(new Uint8Array(await blob.slice(0, 16).arrayBuffer()))
    if (kind === 'heic') return (await import('./photo-heic.mjs')).heic(blob)          // loaded only for a HEIC (AVIF too, which it refuses by name): { kind, blob, found, removed, notes } or { unchanged, say }
    if (!CLEANED.includes(kind)) return { kind, blob, unchanged: kind ? 'not this kind' : 'not a photo' }
    if (blob.size > MOST) return { kind, blob, unchanged: 'too large' }
    if (kind === 'png' && await carries(blob)) return { kind, blob, unchanged: 'carries files', carries: true, say: CARRIES }
    try {
        const r = await clean(kind, blob)
        if (!r.removed.length) return { kind, blob, found: [], removed: [], width: r.width, height: r.height }          // nothing to take off: byte for byte
        const out = blobOf(blob, r.out.parts, blob.type), again = await clean(kind, out)          // read again: nothing off the list, and the same size
        if (again.removed.length || again.width !== r.width || again.height !== r.height) odd('not the same when read again')
        return { kind, blob: out, found: Object.keys(FOUND).filter(f => r.found.includes(f)), removed: r.removed, width: r.width, height: r.height }
    } catch (e) { if (e instanceof Odd) return { kind, blob, unchanged: e.message }; throw e }
}
/** Several signed files stand behind such a picture (#857, ../briefing/read.mjs): a ZIP that names parcel/1.json. Taking anything off would lose the files and break the
 *  signature, and nobody would see it until the picture is opened. So it goes as it is, and each place that cleans says so. */
export const CARRIES = 'This picture has signed files in it, so it goes as it is, with any notes of place or device that are in it. Taking anything off it would lose the files.'
export async function carries(blob) {
    const latin = async n => new TextDecoder('latin1').decode(await blob.slice(-n).arrayBuffer())
    return blob.size > 500 && /PK\x05\x06[^]{18}$/.test(await latin(22)) && (await latin(65536)).includes('parcel/1.json')
}
export const look = async blob => (await strip(blob)).found ?? []
const clean = (kind, blob) => (kind === 'jpeg' ? jpeg : kind === 'png' ? png : webp)(source(blob), blob.size)

// ---------------------------------------------------------------------------------------------------------- Exif: what is in it, and its orientation

/** Reads the TIFF inside an Exif block only to say what it holds, and which way is up. Also for photo-heic.mjs, as exifSays. */
export { exif as exifSays }
function exif(t) {
    const found = [], le = ascii(t, 0, 2) === 'II'; if (!le && ascii(t, 0, 2) !== 'MM') return { found: ['text'], orientation: 1 }
    const { u16, u32 } = reader(t, le)
    const ifd = at => { if (at < 8 || at + 2 > t.length) return []; const n = u16(at); if (n > 1000) odd('damaged'); return Array.from({ length: n }, (_, i) => { const e = at + 2 + i * 12; return [u16(e), u16(e + 2), e + 8] }) }
    let orientation = 1; const first = u32(4), tags = ifd(first)
    for (const [tag, type, v] of tags) {
        if (tag === 0x0112 && type === 3) orientation = u16(v)
        if ([0x010f, 0x0110, 0x0131].includes(tag)) found.push('phone')
        if (tag === 0x0132) found.push('time')
        if (tag === 0x8825 && ifd(u32(v)).length) found.push('place')
        if (tag === 0x8769) for (const [inner] of ifd(u32(v))) { if ([0x9003, 0x9004, 0x9010, 0x9011].includes(inner)) found.push('time'); if ([0x927c, 0xa420, 0xa431, 0xa435].includes(inner)) found.push('numbers'); if ([0xa433, 0xa434].includes(inner)) found.push('phone'); if ([0xa430, 0x9286].includes(inner)) found.push('text') }
        if ([0x013b, 0x8298, 0x010e].includes(tag)) found.push('text')
    }
    const next = first >= 8 && first + 2 + tags.length * 12 + 4 <= t.length ? u32(first + 2 + tags.length * 12) : 0
    if (next && ifd(next).some(([tag]) => tag === 0x0201)) found.push('preview')          // IFD1: the small preview
    return { found, orientation: orientation >= 1 && orientation <= 8 ? orientation : 1 }
}
/** A TIFF with only the orientation in it: what a picture needs to stand the right way up, and nothing else. */
export const orientationOnly = o => Uint8Array.of(0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, o, 0, 0, 0, 0, 0, 0, 0)
/** Exactly the Exif that this module writes: read again, it is not "removed". */
const ours = t => t.length === 26 && t[18] >= 2 && t[18] <= 8 && orientationOnly(t[18]).every((x, i) => x === t[i])
const LATIN1 = new TextDecoder('latin1'), text = (d, most = 65536) => LATIN1.decode(d.subarray(0, most))          // long bytes as text, without spreading them into String.fromCharCode (security round 79)
export const xmpSays = d => xmpWords(text(d)), xmpWords = s => { const f = []; if (/GPS|Location|City|Country/i.test(s)) f.push('place'); if (/DateCreated|CreateDate|DateTimeOriginal/i.test(s)) f.push('time'); if (/tiff:Make|tiff:Model|CreatorTool/i.test(s)) f.push('phone'); if (/DocumentID|InstanceID|ImageUniqueID/i.test(s)) f.push('numbers'); if (/hdrgm|GainMap|apdi:/i.test(s)) f.push('picture'); return f.length ? f : ['text'] }

// ---------------------------------------------------------------------------------------------------------- JPEG

const XMP = 'http://ns.adobe.com/xap/1.0/\0', XMP_MORE = 'http://ns.adobe.com/xmp/extension/\0'
const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]), TABLES = new Set([0xdb, 0xc4, 0xcc, 0xdd])          // DQT, DHT, DAC, DRI
/** The end of the picture data of a scan: the next marker that is not inside it, read a window at a time. */
async function scanEnd(read, from, size) {
    for (let at = from; at < size; at += WINDOW - 1) {
        const w = await read(at, Math.min(WINDOW, size - at))
        for (let i = 0; i + 1 < w.length; i++) if (w[i] === 0xff) { const m = w[i + 1]; if (m !== 0 && m !== 0xff && !(m >= 0xd0 && m <= 0xd7)) return at + i }
        if (w.length < 2) break
    }
    odd('no end')
}
async function jpeg(read, size) {
    const out = output(), found = [], removed = []
    out.range(0, 2)
    let at = 2, end = -1, scanned = false, width = 0, height = 0, orientation = 1, exifAt = -1
    while (at < size) {
        const head = await read(at, Math.min(4, size - at))
        if (head[0] !== 0xff || head.length < 2) odd('damaged')
        const m = head[1]
        if (m === 0xff) { at++; continue }                                    // a fill byte
        if (m === 0xd8) odd('a second SOI')
        if (m === 0xd9) { out.range(at, at + 2); end = at + 2; break }
        if (head.length < 4) odd('damaged')
        const len = head[2] << 8 | head[3]; if (len < 2 || at + 2 + len > size) odd('damaged')
        if (m === 0xda) { const s = await scanEnd(read, at + 2 + len, size); out.range(at, s); at = s; scanned = true; continue }          // a scan: the picture data, copied as it is
        if (SOF.has(m)) { const d = await read(at + 4, Math.min(5, len - 2)); if (d.length < 5) odd('damaged'); height = d[1] << 8 | d[2]; width = d[3] << 8 | d[4]; out.range(at, at + 2 + len) }
        else if (TABLES.has(m)) out.range(at, at + 2 + len)
        else if (m >= 0xe0 && m <= 0xef || m === 0xfe) {
            const data = await read(at + 4, len - 2)
            if (m === 0xe2 && ascii(data, 0, 12) === 'ICC_PROFILE\0') out.range(at, at + 2 + len)
            else if (m === 0xe0 && ascii(data, 0, 5) === 'JFIF\0' && data.length === 14 && !data[12] && !data[13]) out.range(at, at + 2 + len)          // without it a browser can read the colours another way
            else if (m === 0xee && ascii(data, 0, 5) === 'Adobe') { if (data.length !== 12) odd('colours stored another way'); out.range(at, at + 2 + len) }
            else if (m === 0xe1 && ascii(data, 0, 6) === 'Exif\0\0' && ours(data.subarray(6))) { if (exifAt < 0) { exifAt = out.parts.length; out.range(at, at + 2 + len) } }          // ours, from an earlier cleaning
            else {
                if (m === 0xe1 && ascii(data, 0, 6) === 'Exif\0\0') { const e = exif(data.subarray(6)); found.push(...e.found); orientation = e.orientation; removed.push('Exif') }
                else if (m === 0xe1 && (ascii(data, 0, XMP.length) === XMP || ascii(data, 0, XMP_MORE.length) === XMP_MORE)) { found.push(...xmpSays(data)); removed.push('XMP') }
                else if (m === 0xe2 && ascii(data, 0, 4) === 'MPF\0') { found.push('picture'); removed.push('MPF') }
                else if (m === 0xe0 && ascii(data, 0, 5) === 'JFIF\0' && data.length >= 14) { out.bytes(Uint8Array.of(0xff, 0xe0, 0, 16, ...data.subarray(0, 12), 0, 0)); if (data[12] && data[13]) found.push('preview'); removed.push('the preview in JFIF') }          // the same header, without its preview
                else { if (m === 0xed && iptcPlace(data)) found.push('place'); found.push(m === 0xe0 ? 'preview' : 'text'); removed.push(m === 0xfe ? 'comment' : m === 0xed ? 'IPTC' : `APP${m - 0xe0}`) }
            }
        }
        else odd(scanned ? 'damaged' : 'an unknown marker')
        at += 2 + len
    }
    if (end < 0) odd('no end')
    if (!width || !height) odd('no size')
    if (end < size) { removed.push('what lies behind the picture'); found.push('text') }          // a movie, the second picture or the data of an app
    if (orientation !== 1 && exifAt < 0) {                                 // the new, minimal Exif, right after SOI
        const small = orientationOnly(orientation), n = small.length + 8
        out.parts.splice(1, 0, Uint8Array.of(0xff, 0xe1, n >> 8, n & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0, ...small))
    }
    return { out, found, removed, width, height }
}

// ---------------------------------------------------------------------------------------------------------- PNG

const KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'acTL', 'fcTL', 'fdAT'])
async function png(read, size) {
    const out = output(), found = [], removed = []
    out.range(0, 8)
    let at = 8, ended = false, width = 0, height = 0, orientation = 1, mine = false
    while (at + 12 <= size) {
        const head = await read(at, 8), len = (head[0] << 24 | head[1] << 16 | head[2] << 8 | head[3]) >>> 0, type = ascii(head, 4, 4)
        if (len > 0x7fffffff || at + 12 + len > size || !/^[A-Za-z]{4}$/.test(type)) odd('damaged')
        if (type === 'IHDR') { const d = await read(at + 8, 8); width = (d[0] << 24 | d[1] << 16 | d[2] << 8 | d[3]) >>> 0; height = (d[4] << 24 | d[5] << 16 | d[6] << 8 | d[7]) >>> 0 }
        if (KEEP.has(type)) out.range(at, at + 12 + len)
        else if (type === 'eXIf') { const d = await read(at + 8, len); if (ours(d) && !mine) { mine = true; out.range(at, at + 12 + len) } else { const e = exif(d); found.push(...e.found); orientation = e.orientation; removed.push(type) } }
        else if (type[0] === type[0].toUpperCase()) odd('an unknown critical chunk')          // a chunk that a reader must understand
        else if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') { const t = await pngText(type, await read(at + 8, Math.min(len, 65536))); removed.push(type); found.push(...(/x:xmpmeta|<rdf:RDF/.test(t) ? xmpWords(t) : ['text'])) }          // the XMP of a PNG is an iTXt, plain or packed
        else { removed.push(type); found.push(type === 'tIME' ? 'time' : 'text') }
        at += 12 + len
        if (type === 'IEND') { ended = true; break }
    }
    if (!ended) odd('no end')
    if (!width || !height) odd('no size')
    if (at < size) { removed.push('what lies behind the picture'); found.push('text') }
    if (orientation !== 1 && !mine) out.parts.splice(2, 0, chunk('eXIf', orientationOnly(orientation)))          // the new, minimal Exif, right after IHDR (parts: the signature, IHDR, ...)
    return { out, found, removed, width, height }
}
/** IPTC words of a place (record 2: sublocation 92, city 90, state 95, country 101), by a test on the bytes. */
const iptcPlace = d => { for (let k = d.indexOf(0x1c); k >= 0 && k + 2 < d.length; k = d.indexOf(0x1c, k + 1)) if (d[k + 1] === 2 && [0x5a, 0x5c, 0x5f, 0x65].includes(d[k + 2])) return true; return false }
/** The words of a text chunk of PNG, unpacked when they are packed, at most 64 KB of them; '' when they cannot be read. */
async function pngText(type, d) {
    let at = d.indexOf(0) + 1, packed = type === 'zTXt'; if (!at) return ''
    if (type === 'zTXt') at++
    if (type === 'iTXt') { packed = d[at] === 1; at += 2; for (let n = 0; n < 2; n++) { const z = d.indexOf(0, at); if (z < 0) return ''; at = z + 1 } }
    return text(packed ? await unpack(d.subarray(at)) : d.subarray(at))
}
/** Packed (deflate) bytes, unpacked, at most `most` of them; cut short or damaged: what came. Also for photo-read.mjs. The packed bytes go in 8 KB at a time, so
 * one read holds what 8 KB can unpack to, never what all of them can (security round 81). */
export async function unpack(bytes, most = 65536) {
    const got = new Uint8Array(most), ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(), r = ds.readable.getReader(); let n = 0
    const feed = (async () => { for (let at = 0; at < bytes.length && n < most; at += 8192) await w.write(bytes.subarray(at, at + 8192)); await w.close() })().catch(() => {})
    try { for (let x; n < most && !(x = await r.read()).done;) { const k = Math.min(x.value.length, most - n); got.set(x.value.subarray(0, k), n); n += k } } catch { }
    await r.cancel().catch(() => {}); await feed
    return got.subarray(0, n)
}
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
function chunk(type, data) {
    const all = new Uint8Array(12 + data.length), v = new DataView(all.buffer)
    v.setUint32(0, data.length); all.set(new TextEncoder().encode(type), 4); all.set(data, 8)
    let c = 0xffffffff; for (const x of all.subarray(4, 8 + data.length)) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8)
    v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0); return all
}

// ---------------------------------------------------------------------------------------------------------- WebP

const WEBP = new Set(['VP8 ', 'VP8L', 'ALPH', 'ANIM', 'ANMF', 'ICCP'])
async function webp(read, size) {
    const riff = await read(0, 12), whole = (riff[4] | riff[5] << 8 | riff[6] << 16 | riff[7] << 24) >>> 0; if (whole + 8 !== size) odd('a wrong RIFF size')
    const out = output(), found = [], removed = []
    out.bytes(riff)                                                           // its size is written again at the end
    let at = 12, vp8x = null, orientation = 1, mine = false, width = 0, height = 0
    while (at + 8 <= size) {
        const head = await read(at, 8), type = ascii(head, 0, 4), len = (head[4] | head[5] << 8 | head[6] << 16 | head[7] << 24) >>> 0, step = 8 + len + (len & 1)
        if (at + 8 + len > size) odd('damaged')
        if (type === 'VP8X') { if (len !== 10) odd('damaged'); vp8x = await read(at, 18); width = 1 + (vp8x[12] | vp8x[13] << 8 | vp8x[14] << 16); height = 1 + (vp8x[15] | vp8x[16] << 8 | vp8x[17] << 16); out.bytes(vp8x) }
        else if (WEBP.has(type)) {
            if (!vp8x && type === 'VP8L') { const d = await read(at + 8, 5); width = 1 + ((d[2] & 0x3f) << 8 | d[1]); height = 1 + ((d[4] & 0x0f) << 10 | d[3] << 2 | (d[2] & 0xc0) >> 6) }
            if (!vp8x && type === 'VP8 ') { const d = await read(at + 8, 10); width = (d[6] | d[7] << 8) & 0x3fff; height = (d[8] | d[9] << 8) & 0x3fff }
            out.range(at, Math.min(at + step, size))
        }
        else if (type === 'EXIF') { const d = await read(at + 8, len), t = ascii(d, 0, 6) === 'Exif\0\0' ? d.subarray(6) : d; if (ours(t) && !mine) { mine = true; orientation = t[18]; out.range(at, Math.min(at + step, size)) } else { const e = exif(t); found.push(...e.found); orientation = e.orientation; removed.push('EXIF') } }
        else if (type === 'XMP ') { found.push(...xmpSays(await read(at + 8, len))); removed.push('XMP') }
        else { found.push('text'); removed.push(type.trim()) }
        at += step
    }
    if (!width || !height) odd('no size')
    if (orientation !== 1 && !mine) { if (!vp8x) odd('no room for which way is up'); const t = orientationOnly(orientation), c = new Uint8Array(8 + t.length); c.set(new TextEncoder().encode('EXIF')); new DataView(c.buffer).setUint32(4, t.length, true); c.set(t, 8); out.bytes(c) }
    if (vp8x) vp8x[8] = (vp8x[8] & ~0x0c) | (orientation !== 1 ? 0x08 : 0)          // the flags say which of EXIF and XMP are there now
    new DataView(riff.buffer, riff.byteOffset).setUint32(4, out.length - 8, true)
    return { out, found, removed, width, height }
}
