/* heic-jpeg.mjs: a HEIC photo goes out as a JPEG, drawn again by this browser, so that everybody can open it and nothing hidden goes with it (Issues__Send #461).
 * Only where the browser itself can show a HEIC (Safari, by what is written about it); no decoder library. Anywhere else, or when anything is not as it
 * should be, it gives { why } and the cleaning in place of photo-heic.mjs (#450) is used instead. Never a smaller photo without a word.
 *
 *   await toJpeg(blob, { decode, quality })  ->  { blob, width, height, lost } or { why }
 *     decode    use.decode by default, which is the browser's decoder (an <img>, which turns the picture the right way up); a test gives its own: blob -> { width, height, source,
 *               done } or null, where source is anything that drawImage takes
 *     lost      what does not come along, as words for the person: always 'quality'; 'hdr' and 'depth' when the photo holds them
 *   await shownSize(blob)  ->  { width, height, aux: ['hdr', 'depth', 'alpha', ...], pixels } or null: what the photo says about itself, read leniently, only to
 *               check the drawing: the size of its primary picture (ispe), cut (clap) and turned (irot); pixels is how many dots a decoder makes, read from
 *               the SPS in hvcC (what an HEVC decoder really uses), which must agree with ispe, for the picture and for every tile of a grid
 *
 * What only a real iPhone or iPad can show (our tests have no Safari, so these are open until tried there; issue 461, "Done when"):
 *   - whether Safari decodes a HEIC in an <img> in every case that a phone writes (grid of tiles, HDR gain map, depth, 10 bits)
 *   - the canvas limit: a photo of 48 megapixels (8064 x 6048) is above the area that Safari on iOS has allowed a canvas (about 16.7 million pixels);
 *     when the canvas is too large, it may draw nothing, so the drawing is checked (its size, and that it is not empty) and else { why }
 *   - which way is up: HEIC turns its picture by irot and imir, not by Exif; that the decoder applies them, and that its width is after turning. A quarter turn
 *     shows in the width and height and is checked; a half turn (irot 2) or a mirror (imir) cannot be checked here, so such a photo is cleaned in place
 *   - the colours: iPhone photos are Display P3; whether a canvas with colorSpace 'display-p3' writes a JPEG that keeps them, or turns them to sRGB
 *   - the size of the JPEG at quality 0.92 against the HEIC (it must stay under what fits into a picture), and memory on an older phone
 */
import { kindOf, strip } from './photo-data.mjs'

const WINDOW = 256 * 1024, META = 4 * 1024 * 1024
const ascii = (d, at, n) => String.fromCharCode(...d.subarray(at, at + n))
const u32 = (d, at) => (d[at] << 24 | d[at + 1] << 16 | d[at + 2] << 8 | d[at + 3]) >>> 0
async function bytes(blob, from, to) { const out = new Uint8Array(to - from); for (let at = from; at < to; at += WINDOW) out.set(new Uint8Array(await blob.slice(at, Math.min(to, at + WINDOW)).arrayBuffer()), at - from); return out }
function boxes(d, from, to) {
    const list = []
    for (let at = from; at + 8 <= to && list.length < 4096;) {
        let size = u32(d, at), head = 8; if (size === 1) { if (u32(d, at + 8)) return list; size = u32(d, at + 12); head = 16 } else if (size === 0) size = to - at
        if (size < head || at + size > to) return list
        list.push({ type: ascii(d, at + 4, 4), start: at + head, end: at + size }); at += size
    }
    return list
}

export async function shownSize(blob) {
    try {
        let meta = null
        for (let at = 0, n = 0; at + 8 <= blob.size && n < 4096; n++) {
            const h = await bytes(blob, at, Math.min(blob.size, at + 16)); let size = u32(h, 0), head = 8
            if (size === 1) { size = u32(h, 8) * 2 ** 32 + u32(h, 12); head = 16 } else if (size === 0) size = blob.size - at
            if (size < head || at + size > blob.size) break
            if (ascii(h, 4, 4) === 'meta') { meta = { start: at + head, end: at + size }; break }
            at += size
        }
        if (!meta || meta.end - meta.start > META) return null
        const m = await bytes(blob, meta.start, meta.end), kids = boxes(m, 4, m.length), one = t => kids.find(k => k.type === t)
        const pitm = one('pitm'), iprp = one('iprp'); if (!pitm || !iprp) return null
        const primary = m[pitm.start] === 0 ? m[pitm.start + 4] << 8 | m[pitm.start + 5] : u32(m, pitm.start + 4)
        const parts = boxes(m, iprp.start, iprp.end), ipco = parts.find(p => p.type === 'ipco'), props = ipco ? boxes(m, ipco.start, ipco.end) : [], of = new Map()
        for (const ipma of parts.filter(p => p.type === 'ipma')) {
            const v = m[ipma.start], large = m[ipma.start + 3] & 1; let p = ipma.start + 4; const count = u32(m, p); p += 4
            for (let i = 0; i < count && p < ipma.end; i++) {
                const id = v < 1 ? m[p] << 8 | m[p + 1] : u32(m, p); p += v < 1 ? 2 : 4; const k = m[p++], list = []
                for (let j = 0; j < k; j++) { list.push(large ? (m[p] << 8 | m[p + 1]) & 0x7fff : m[p] & 0x7f); p += large ? 2 : 1 }
                of.set(id, list.map(x => props[x - 1]).filter(Boolean))
            }
        }
        const mine = of.get(primary) ?? [], ispe = mine.find(p => p.type === 'ispe'); if (!ispe) return null
        let width = u32(m, ispe.start + 4), height = u32(m, ispe.start + 8); const rawW = width, rawH = height
        const clap = mine.find(p => p.type === 'clap'); if (clap) { const r = k => u32(m, clap.start + k * 4) / (u32(m, clap.start + k * 4 + 4) || 1); width = Math.round(r(0)); height = Math.round(r(2)) }
        const irot = mine.find(p => p.type === 'irot'), turn = irot ? m[irot.start] & 3 : 0, mirror = mine.some(p => p.type === 'imir'); if (turn & 1) [width, height] = [height, width]
        const aux = [], iref = one('iref')
        if (iref) {
            const w = m[iref.start] === 0 ? 2 : 4, id = p => w === 2 ? m[p] << 8 | m[p + 1] : u32(m, p)
            for (const r of boxes(m, iref.start + 4, iref.end)) {
                if (r.type !== 'auxl') continue; const n = m[r.start + w] << 8 | m[r.start + w + 1], to = Array.from({ length: n }, (_, k) => id(r.start + w + 2 + k * w))
                if (!to.includes(primary)) continue
                const auxC = (of.get(id(r.start)) ?? []).find(p => p.type === 'auxC'), urn = auxC ? ascii(m, auxC.start + 4, Math.min(200, auxC.end - auxC.start - 4)).split('\0')[0] : ''
                aux.push(/hdrgainmap|gainmap/i.test(urn) ? 'hdr' : /depth|disparity|auxid:2$/i.test(urn) ? 'depth' : /alpha|auxid:1$/i.test(urn) ? 'alpha' : 'other')
            }
        }
        if (!(width > 0 && height > 0)) return null
        // How many dots a decoder would have to hold, read before any decode (security round 105). A grid: its output size and its tiles, read from its
        // descriptor and its dimg references, must agree with its ispe; else, or when any of it cannot be read, no size (and the photo is not drawn).
        let pixels = rawW * rawH
        const type = itemType(m, one('iinf'), primary)
        if (type === 'grid') {
            const d = await itemStart(blob, m, meta.start, one('iloc'), one('idat'), primary); if (!d || d[0] !== 0) return null
            const wide = d[1] & 1, rows = d[2] + 1, cols = d[3] + 1, outW = wide ? u32(d, 4) : d[4] << 8 | d[5], outH = wide ? u32(d, 8) : d[6] << 8 | d[7]
            const tiles = refsFrom(m, iref, primary, 'dimg'), says = k => { const p = (of.get(k) ?? []).find(p => p.type === 'ispe'); return p && [u32(m, p.start + 4), u32(m, p.start + 8)] }
            if (!tiles.length || tiles.length !== rows * cols || tiles.length > TILES || outW !== rawW || outH !== rawH) return null
            const tile = says(tiles[0]); if (!tile || !tiles.every(k => says(k)?.every((x, i) => x === tile[i]))) return null          // every tile is as large as the first one, as the format wants it
            const coded = codedSize(m, of, tiles, says); if (!coded) return null
            pixels = Math.max(outW * outH, tiles.length * coded)
        } else if (type === 'hvc1') { const coded = codedSize(m, of, [primary], () => [rawW, rawH]); if (!coded) return null; pixels = Math.max(pixels, coded) }
        else if (type !== 'av01') return null          // an AV1 picture: av1C need not hold its sequence header, so ispe alone (open: issue 467)
        return { width, height, aux, turn, mirror, pixels }
    } catch { return null }
}

/** The dots of one coded picture, the same for every item given, read from the SPS in its hvcC: its size (or the size after the SPS's own cut, its
 *  conformance window) must be what the item's ispe says, else null. An HEVC decoder makes a picture as large as the SPS says, whatever ispe says. */
function codedSize(m, of, items, says) {
    let dots = 0; const seen = new Map()
    for (const k of items) {
        const hvcC = (of.get(k) ?? []).find(p => p.type === 'hvcC'), want = says(k); if (!hvcC || !want) return null
        if (!seen.has(hvcC.start)) seen.set(hvcC.start, spsOf(m, hvcC))
        const all = seen.get(hvcC.start); if (!all) return null
        for (const s of all) {          // every SPS, not only the first (round 113): a decoder may take any of them
            if (!(s[2] === want[0] && s[3] === want[1] || s[0] === want[0] && s[1] === want[1])) return null
            if (dots && dots !== s[0] * s[1]) return null; dots = s[0] * s[1]
        }
    }
    return dots
}
/** [[width, height, shown width, shown height], ...] from every SPS in an hvcC (ISO/IEC 14496-15 8.3.3; H.265 7.3.2.2), or null when there is none
 *  or any one of them cannot be read. */
function spsOf(m, hvcC) {
    let p = hvcC.start + 22; if (p >= hvcC.end) return null; const arrays = m[p++], found = []
    for (let a = 0; a < arrays && p + 3 <= hvcC.end; a++) {
        const type = m[p] & 63, count = m[p + 1] << 8 | m[p + 2]; p += 3
        for (let i = 0; i < count; i++) {
            if (p + 2 > hvcC.end) return null; const length = m[p] << 8 | m[p + 1]; p += 2; if (p + length > hvcC.end) return null
            if (type === 33) { const s = spsRead(m.subarray(p, p + Math.min(length, 1024))); if (!s || found.length >= 32) return null; found.push(s) }
            p += length
        }
    }
    return found.length ? found : null
}
function spsRead(nal) {
    if (nal.length < 3 || (nal[0] >> 1 & 63) !== 33) return null
    const d = []; for (let i = 2, zeros = 0; i < nal.length; i++) { const b = nal[i]; if (zeros >= 2 && b === 3) { zeros = 0; continue } d.push(b); zeros = b ? 0 : zeros + 1 }          // without the bytes that keep a start code out
    let bit = 0; const skip = n => { bit += n; if (bit > d.length * 8) throw new Error('short') }
    const u = n => { let v = 0; for (let k = 0; k < n; k++) { skip(1); v = v * 2 + (d[bit - 1 >> 3] >> (7 - (bit - 1 & 7)) & 1) } return v }
    const ue = () => { let z = 0; while (!u(1)) if (++z > 31) throw new Error('long'); return 2 ** z - 1 + u(z) }
    skip(4); const subs = u(3); skip(1 + 96)          // vps id, sub layers, nesting; profile, tier and level of the whole
    const has = Array.from({ length: subs }, () => [u(1), u(1)]); if (subs) skip(2 * (8 - subs))
    for (const [profile, level] of has) skip((profile ? 88 : 0) + (level ? 8 : 0))
    ue(); const chroma = ue(); if (chroma > 3) return null; if (chroma === 3) skip(1)
    const w = ue(), h = ue(); let sw = w, sh = h
    if (u(1)) { const x = chroma === 1 || chroma === 2 ? 2 : 1, y = chroma === 1 ? 2 : 1, l = ue(), r = ue(), t = ue(), b = ue(); sw = w - x * (l + r); sh = h - y * (t + b) }
    return w > 0 && h > 0 && sw > 0 && sh > 0 ? [w, h, sw, sh] : null
}

const EXTENTS = 65_536, TILES = 4096          // the most tiles of a grid that we let a decoder put together
/** The type of an item, from iinf (item info entries of version 2 and 3), or ''. */
function itemType(m, iinf, id) {
    if (!iinf) return ''
    for (const e of boxes(m, iinf.start + 4 + (m[iinf.start] === 0 ? 2 : 4), iinf.end)) { if (e.type !== 'infe' || m[e.start] < 2) continue; const v3 = m[e.start] === 3, n = v3 ? u32(m, e.start + 4) : m[e.start + 4] << 8 | m[e.start + 5]; if (n === id) return ascii(m, e.start + (v3 ? 10 : 8), 4) }
    return ''
}
/** The items that one item points to by a reference of this type. */
function refsFrom(m, iref, from, kind) {
    if (!iref) return []
    const w = m[iref.start] === 0 ? 2 : 4, id = p => w === 2 ? m[p] << 8 | m[p + 1] : u32(m, p)
    for (const r of boxes(m, iref.start + 4, iref.end)) { if (r.type !== kind || id(r.start) !== from) continue; const n = m[r.start + w] << 8 | m[r.start + w + 1]; if (r.start + w + 2 + n * w > r.end) return []; return Array.from({ length: n }, (_, k) => id(r.start + w + 2 + k * w)) }
    return []
}
/** The first 12 bytes of an item, by iloc (versions 0 to 2; in the file or in idat), or null. */
async function itemStart(blob, m, metaStart, iloc, idat, want) {
    if (!iloc) return null
    const v = m[iloc.start]; if (v > 2) return null
    let p = iloc.start + 4; const off = m[p] >> 4, len = m[p] & 15, base = m[p + 1] >> 4, idx = v ? m[p + 1] & 15 : 0; p += 2
    const num = size => { let x = 0; for (let i = 0; i < size; i++) x = x * 256 + m[p + i]; p += size; return x }
    const count = num(v < 2 ? 2 : 4); let left = EXTENTS
    for (let i = 0; i < count && p < iloc.end; i++) {
        const id = num(v < 2 ? 2 : 4), method = v ? num(2) & 15 : 0; num(2); const b = num(base), n = num(2)
        if (id === want && !n) return null
        for (let e = 0; e < n; e++) {
            if (!left-- || p > iloc.end) return null          // an extent can be of no bytes at all, so their number has a limit too (security round 109)
            num(idx); const o = num(off); num(len)
            if (id === want && e === 0) {
                if (method === 0) return bytes(blob, b + o, Math.min(blob.size, b + o + 12))
                if (method === 1 && idat) { const from = idat.start + b + o; return m.subarray(from, Math.min(idat.end, from + 12)) }
                return null
            }
        }
    }
    return null
}
/** The browser's own decoder, found by trying, never by the name of the browser: createImageBitmap first, then an <img>. Both turn the picture by irot. */
export async function browserDecode(blob) {
    try { const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }); return { width: b.width, height: b.height, source: b, done: () => b.close(), by: 'createImageBitmap' } } catch { /* then an <img> */ }
    if (typeof Image === 'undefined') return null
    const u = URL.createObjectURL(blob), i = new Image(); i.src = u
    try { await i.decode(); return { width: i.naturalWidth, height: i.naturalHeight, source: i, done: () => URL.revokeObjectURL(u), by: 'an img element' } } catch { URL.revokeObjectURL(u); return null }
}
/** The width and height that a JPEG says in its frame header (SOFn), read from its first 64 KB: the JPEG is not drawn a second time. */
async function jpegSize(blob) {
    const d = new Uint8Array(await blob.slice(0, 65536).arrayBuffer())
    for (let at = 2; at + 9 < d.length;) { if (d[at] !== 0xff) return null; const m = d[at + 1], len = d[at + 2] << 8 | d[at + 3]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { width: d[at + 7] << 8 | d[at + 8], height: d[at + 5] << 8 | d[at + 6] }; at += 2 + len }
    return null
}
const CANVAS = 16777216          // the area that Safari on iOS has been written about as allowing a canvas: a photo above it is cleaned in place (a 48 MP photo is)

/** The decoder that toJpeg uses when it is given none: a test without Safari puts its own here. on: OFF until it is tried on a real iPhone or iPad (#461,
 * "to be measured before it is switched on"); until then every HEIC is cleaned in place, as in v0.1.69. */
export const use = { decode: browserDecode, on: false }

const canvasOf = (w, h) => typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
const written = (c, quality) => c.convertToBlob ? c.convertToBlob({ type: 'image/jpeg', quality }) : new Promise(r => c.toBlob(r, 'image/jpeg', quality))

/** One try, with everything measured on the way: for toJpeg, and for /tools/heic-test/, where measure: true also tries what the rules skip (a photo above
 * the canvas limit, a half turn, a mirror), only to learn whether those limits are needed. Gives { size, rule, decoder, drawn, colorSpace, empty, jpeg,
 * times, blob, why }: why is what Send does instead of a JPEG ('' when it would make one); rule is a limit of ours that this photo meets. */
export async function attempt(blob, { decode = use.decode, quality = 0.92, measure = false } = {}) {
    const r = { size: await shownSize(blob), times: {}, why: '' }, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
    if (!r.size) return { ...r, why: 'its size could not be read' }
    const { width, height } = r.size
    r.rule = r.size.aux.includes('alpha') ? 'it has see-through parts, which a JPEG cannot hold' : width * height > CANVAS ? 'too large for a canvas on some phones' : r.size.turn === 2 || r.size.mirror ? 'which way is up cannot be checked here for a half turn or a mirror' : ''          // a HEIC with alpha stays a HEIC; a quarter turn shows in the width and height
    if (r.rule && !measure) return { ...r, why: r.rule }
    let pic = null, t = now()
    const stop = why => ({ ...r, why })
    try {
        pic = await decode(blob); r.times.decode = Math.round(now() - t); if (!pic) return stop('this browser cannot show a HEIC')
        r.decoder = pic.by ?? 'the test'; r.drawn = { width: pic.width, height: pic.height }
        if (pic.width !== width || pic.height !== height) return stop(`the drawing is ${pic.width} by ${pic.height}, the photo ${width} by ${height}`)
        t = now(); const c = canvasOf(width, height), g = c.getContext('2d', { colorSpace: 'display-p3' }) ?? c.getContext('2d'); if (!g) return stop('no canvas this large')
        r.colorSpace = g.getContextAttributes?.().colorSpace ?? 'srgb'
        g.drawImage(pic.source, 0, 0); pic.done?.(); pic = null          // drawn once; the bitmap is let go before anything else
        const dot = (x, y) => g.getImageData(Math.floor(x), Math.floor(y), 1, 1).data[3]
        r.empty = ![[0, 0], [width / 2, height / 2], [width - 1, height - 1]].every(([x, y]) => dot(x, y) === 255); r.times.draw = Math.round(now() - t)
        if (r.empty) return stop('the canvas stayed empty')          // too large a canvas draws nothing on some phones
        t = now(); const out = await written(c, quality); r.times.jpeg = Math.round(now() - t); if (!out) return stop('no JPEG was written')
        const head = new Uint8Array(await out.slice(0, 65536).arrayBuffer()); if (kindOf(head.subarray(0, 16)) !== 'jpeg') return stop('what was written is not a JPEG')
        const j = await jpegSize(out); r.jpeg = { bytes: out.size, ...j, profile: profileOf(head) }
        if (!j || j.width !== width || j.height !== height) return stop('the JPEG is not the size of the photo')
        const s = await strip(out); if (s.unchanged) return stop('the JPEG does not read as it should')          // a canvas writes no Exif; if a browser ever does, it comes off here
        return { ...r, blob: s.blob, why: r.rule }
    } catch { return stop('this browser could not draw it') }
    finally { pic?.done?.() }
}
/** The colour profile in the APP2 blocks of a JPEG, by the words in its description: 'Display P3', 'sRGB', 'another', or 'none'. */
function profileOf(d) {
    let words = ''
    for (let at = 2; at + 4 < d.length;) { if (d[at] !== 0xff) break; const m = d[at + 1], len = d[at + 2] << 8 | d[at + 3]; if (m === 0xda) break; if (m === 0xe2 && ascii(d, at + 4, 12) === 'ICC_PROFILE\0') words += new TextDecoder('latin1').decode(d.subarray(at + 18, at + 2 + len)).replace(/\0/g, ''); at += 2 + len }
    return !words ? 'none' : /Display P3/i.test(words) ? 'Display P3' : /sRGB/i.test(words) ? 'sRGB' : 'another'
}

export async function toJpeg(blob, options = {}) {
    if (!use.on) return { why: 'not switched on yet' }
    const r = await attempt(blob, options); if (!r.blob || r.why) return { why: r.why || 'not made' }
    return { blob: r.blob, width: r.size.width, height: r.size.height, lost: ['quality', ...new Set(r.size.aux.filter(a => a === 'hdr' || a === 'depth'))] }
}
