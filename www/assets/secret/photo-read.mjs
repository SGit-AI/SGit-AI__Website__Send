/* photo-read.mjs: what a photo says about the person who took it, for /tools/photo-data/ (Issues__Send #451). It only reads: photo-data.mjs takes it off.
 * No page of its own, nothing sent, and a large photo is never read whole: only its blocks of data, before the picture, and for HEIC and movies the first
 * megabytes, 256 KB at a time.
 *
 *   await details(blob)  ->  { kind, place, time, phone, names, numbers, rows, xmp, notes, why }
 *     place     { lat, lon, alt, within, direction } in degrees and metres, or null. within: how near the numbers come, in metres
 *     time      when it was taken, as the photo says it (text), or ''
 *     phone     { make, model, software, lens }, names: { author, rights, title, description }, numbers: [what, value]
 *     where     the place in words, as somebody or a program wrote it: street, city, country. people: names of people in the picture
 *     rows      "Everything": [{ group, name, value }], every tag of the Exif and of the GPS, as text; a long value is cut
 *     xmp       the start of the XMP, as text, or ''; notes: the text blocks of a PNG and the comments of a JPEG
 *     why       when it could not be read: in words
 * Every value is the photo's own text: whoever shows it shows it as text, never as markup or an address. */
import { kindOf, unpack } from './photo-data.mjs'

const WINDOW = 256 * 1024, LOOK = 16 * 1024 * 1024, MOST_ROWS = 400, LONGEST = 300, PARTS = 20000, SECONDS = 20          // as in photo-data.mjs: the most reads and the most time (security round 75)

class Odd extends Error {}
const odd = why => { throw new Odd(why) }
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(Math.max(0, at), Math.max(0, at + n)))
const utf8 = b => new TextDecoder('utf-8', { fatal: false }).decode(b)
const cut = (t, n = LONGEST) => { const s = String(t).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s }
function reading(blob) {          // a photo of very many tiny blocks would keep the tab busy: it stops at PARTS reads or SECONDS
    const until = Date.now() + SECONDS * 1000; let reads = 0
    return async (from, n) => { if (from < 0 || n < 0 || from + n > blob.size) odd('damaged'); if (++reads > PARTS || Date.now() > until) odd('too long'); return new Uint8Array(await blob.slice(from, from + n).arrayBuffer()) }
}

// ---------------------------------------------------------------------------------------------------------- the TIFF inside Exif, every tag

const TYPES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 }
export const NAMES = {
    0x010e: 'ImageDescription', 0x010f: 'Make', 0x0110: 'Model', 0x0112: 'Orientation', 0x011a: 'XResolution', 0x011b: 'YResolution', 0x0128: 'ResolutionUnit', 0x0131: 'Software', 0x0132: 'DateTime',
    0x013b: 'Artist', 0x0213: 'YCbCrPositioning', 0x8298: 'Copyright', 0x8769: 'ExifIFD', 0x8825: 'GPSInfo', 0x9c9b: 'XPTitle', 0x9c9d: 'XPAuthor', 0x9c9e: 'XPKeywords',
    0x829a: 'ExposureTime', 0x829d: 'FNumber', 0x8822: 'ExposureProgram', 0x8827: 'ISO', 0x9000: 'ExifVersion', 0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized', 0x9010: 'OffsetTime', 0x9011: 'OffsetTimeOriginal',
    0x9201: 'ShutterSpeedValue', 0x9202: 'ApertureValue', 0x9204: 'ExposureBiasValue', 0x9207: 'MeteringMode', 0x9209: 'Flash', 0x920a: 'FocalLength', 0x927c: 'MakerNote', 0x9286: 'UserComment',
    0xa001: 'ColorSpace', 0xa002: 'PixelXDimension', 0xa003: 'PixelYDimension', 0xa405: 'FocalLengthIn35mmFilm', 0xa420: 'ImageUniqueID', 0xa430: 'CameraOwnerName', 0xa431: 'BodySerialNumber',
    0xa432: 'LensSpecification', 0xa433: 'LensMake', 0xa434: 'LensModel', 0xa435: 'LensSerialNumber', 0x0201: 'Preview', 0x0202: 'PreviewLength',
}
export const GPS_NAMES = { 0: 'GPSVersionID', 1: 'GPSLatitudeRef', 2: 'GPSLatitude', 3: 'GPSLongitudeRef', 4: 'GPSLongitude', 5: 'GPSAltitudeRef', 6: 'GPSAltitude', 7: 'GPSTimeStamp', 12: 'GPSSpeedRef', 13: 'GPSSpeed',
    16: 'GPSImgDirectionRef', 17: 'GPSImgDirection', 18: 'GPSMapDatum', 29: 'GPSDateStamp', 31: 'GPSHPositioningError' }
const SKIP = new Set([0x8769, 0x8825, 0xa005, 0x0201, 0x0202])          // pointers, said by their groups

/** Every tag of IFD0, Exif, GPS and IFD1, decoded: { group: { tag: value } } and rows. A value is a string, a number, or a list of numbers. */
export function tiff(t) {
    const le = ascii(t, 0, 2) === 'II'; if (!le && ascii(t, 0, 2) !== 'MM') odd('not Exif')
    const v = new DataView(t.buffer, t.byteOffset, t.byteLength), u16 = at => { if (at + 2 > t.length) odd('damaged'); return v.getUint16(at, le) }, u32 = at => { if (at + 4 > t.length) odd('damaged'); return v.getUint32(at, le) }
    const seen = new Set(), groups = {}, rows = []
    const value = (type, count, at) => {
        const size = TYPES[type]; if (!size) return null
        const bytes = size * count, from = bytes > 4 ? u32(at) : at; if (from + bytes > t.length) return null
        if (type === 2) return cut(utf8(t.subarray(from, from + Math.min(bytes, 4000))).replace(/\0+$/, ''))
        if (type === 7 || type === 1 || type === 6) return count > 16 ? `${count.toLocaleString('en-GB')} bytes` : [...t.subarray(from, from + count)]
        const list = []
        for (let i = 0; i < Math.min(count, 32); i++) {
            const at = from + i * size
            list.push(type === 3 ? u16(at) : type === 8 ? v.getInt16(at, le) : type === 4 ? u32(at) : type === 9 ? v.getInt32(at, le) : type === 11 ? v.getFloat32(at, le) : type === 12 ? v.getFloat64(at, le)
                : type === 5 ? (u32(at + 4) ? u32(at) / u32(at + 4) : 0) : (v.getInt32(at + 4, le) ? v.getInt32(at, le) / v.getInt32(at + 4, le) : 0))
        }
        return list.length === 1 ? list[0] : list
    }
    const ifd = (at, group, names) => {
        if (!at || at < 8 || at + 2 > t.length || seen.has(at) || seen.size > 8) return null
        seen.add(at); const n = u16(at); if (n > 1000) odd('damaged')
        const tags = groups[group] ??= {}
        for (let i = 0; i < n; i++) {
            const e = at + 2 + i * 12, tag = u16(e), type = u16(e + 2), count = u32(e + 4)
            if (tag === 0x9c9b || tag === 0x9c9d || tag === 0x9c9e) { const from = count > 4 ? u32(e + 8) : e + 8; tags[tag] = cut(new TextDecoder('utf-16le').decode(t.subarray(from, Math.min(t.length, from + count))).replace(/\0+$/, '')) }
            else tags[tag] = tag === 0x927c ? `${count.toLocaleString('en-GB')} bytes` : value(type, count, e + 8)
            if (!SKIP.has(tag) && rows.length < MOST_ROWS) rows.push({ group, name: names[tag] ?? `Tag 0x${tag.toString(16).padStart(4, '0')}`, value: show(tags[tag]) })
        }
        return at + 2 + n * 12 + 4 <= t.length ? u32(at + 2 + n * 12) : 0
    }
    const next = ifd(u32(4), 'Image', NAMES), image = groups.Image ?? {}
    if (image[0x8769]) ifd(image[0x8769], 'Exif', NAMES)
    if (image[0x8825]) ifd(image[0x8825], 'GPS', GPS_NAMES)
    if (next) { ifd(next, 'Preview', NAMES); if (groups.Preview?.[0x0201]) rows.push({ group: 'Preview', name: 'Preview', value: `a small picture of ${groups.Preview[0x0202] ?? '?'} bytes` }) }
    return { groups, rows }
}
const show = x => x === null || x === undefined ? '' : Array.isArray(x) ? cut(x.map(n => Number.isInteger(n) ? n : +n.toFixed(4)).join(', ')) : typeof x === 'number' ? String(Number.isInteger(x) ? x : +x.toFixed(4)) : cut(x)

// ---------------------------------------------------------------------------------------------------------- the place: numbers, and how near they come

const degrees = (d, ref) => { if (!Array.isArray(d) || d.length < 3 || d.some(n => !Number.isFinite(n))) return null; const x = d[0] + d[1] / 60 + d[2] / 3600; return /^[SW]/i.test(ref ?? '') ? -x : x }
/** How near the numbers come: the error that the phone wrote, or else the finest step that the numbers have. A second of arc is about 31 metres. */
function within(gps, raw) {
    if (Number.isFinite(gps[31]) && gps[31] > 0) return Math.max(1, Math.round(gps[31]))
    const s = raw.seconds ?? 1, m = raw.minutes ?? 1
    return Math.max(1, Math.round(raw.secondsZero && m > 1 ? 1852 / m : 31 / s))
}
function placeOf(gps, raw) {
    const lat = degrees(gps[2], gps[1]), lon = degrees(gps[4], gps[3])
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
    return { lat: +lat.toFixed(6), lon: +lon.toFixed(6), alt: Number.isFinite(gps[6]) ? Math.round(gps[5] === 1 ? -gps[6] : gps[6]) : null, within: within(gps, raw), direction: Number.isFinite(gps[17]) ? Math.round(gps[17]) : null }
}
/** The finest step of the latitude: the denominator of its seconds, and of its minutes when the seconds are 0. */
function steps(t) {
    try {
        const le = ascii(t, 0, 2) === 'II', v = new DataView(t.buffer, t.byteOffset, t.byteLength), u16 = at => v.getUint16(at, le), u32 = at => v.getUint32(at, le)
        const find = (at, tag) => { const n = u16(at); for (let i = 0; i < n; i++) { const e = at + 2 + i * 12; if (u16(e) === tag) return e } return -1 }
        const g = find(u32(4), 0x8825); if (g < 0) return {}
        const e = find(u32(g + 8), 2); if (e < 0) return {}
        const at = u32(e + 8); return { minutes: u32(at + 12), seconds: u32(at + 20), secondsZero: u32(at + 16) === 0 }
    } catch { return {} }
}
/** ISO 6709, as a movie writes it: +51.5074-000.1278+012.000/ */
function iso6709(text) {
    const m = /([+-]\d{1,2}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?/.exec(text); if (!m) return null
    const lat = +m[1], lon = +m[2], decimals = (m[1].split('.')[1] ?? '').length
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon, alt: m[3] ? Math.round(+m[3]) : null, within: Math.max(1, Math.round(111000 / 10 ** decimals)), direction: null } : null
}

/** Every value of one name in the XMP, as an attribute or as an element with or without a list in it. No pattern runs over the whole text twice. */
function xmpAll(xmp, name) {
    const got = []
    for (let at = xmp.indexOf(name); at >= 0 && got.length < 20; at = xmp.indexOf(name, at + 1)) {
        const after = at + name.length
        if (xmp[after] === '=' && /["']/.test(xmp[after + 1])) { const end = xmp.indexOf(xmp[after + 1], after + 2); if (end > 0) got.push(xmp.slice(after + 2, end)) }
        else if (xmp[at - 1] === '<' && /[\s>]/.test(xmp[after])) { const end = xmp.indexOf(`</${name}`, after); if (end > 0) got.push(...xmp.slice(xmp.indexOf('>', at) + 1, Math.min(end, at + 4000)).split(/<[^<>]*>/)) }
    }
    return [...new Set(got.map(x => cut(x)).filter(Boolean))].slice(0, 20)
}
/** A place in XMP: "51,30.5N" or "51,30,15N", degrees and minutes with a letter. */
function xmpPlace(xmp) {
    const one = name => { const m = /^(\d{1,3}),(\d{1,2}(?:\.(\d{1,12}))?)(?:,(\d{1,2}(?:\.\d{1,12})?))?([NSEW])$/.exec(xmpAll(xmp, name)[0] ?? ''); return m && { at: (+m[1] + m[2] / 60 + (m[4] ?? 0) / 3600) * (/[SW]/.test(m[5]) ? -1 : 1), step: m[4] ? 31 : 1852 / 10 ** (m[3]?.length ?? 0) } }
    const lat = one('exif:GPSLatitude'), lon = one('exif:GPSLongitude'); if (!lat || !lon || Math.abs(lat.at) > 90 || Math.abs(lon.at) > 180) return null
    return { lat: +lat.at.toFixed(6), lon: +lon.at.toFixed(6), alt: null, within: Math.max(1, Math.round(lat.step)), direction: null }
}
/** The words of IPTC, record 2: { number: [text] }. They stand behind "8BIM", 0x0404. */
function iptcOf(d) {
    const got = {}
    for (let at = 14; at + 12 <= d.length && ascii(d, at, 4) === '8BIM';) {
        const id = d[at + 4] << 8 | d[at + 5], name = d[at + 6] + 1, from = at + 6 + name + (name & 1), n = (d[from] << 24 | d[from + 1] << 16 | d[from + 2] << 8 | d[from + 3]) >>> 0, end = Math.min(d.length, from + 4 + n)
        if (id === 0x0404) for (let k = from + 4; k + 5 <= end && d[k] === 0x1c;) { const len = d[k + 3] << 8 | d[k + 4]; if (len > 0x7fff) break; if (d[k + 1] === 2) (got[d[k + 2]] ??= []).push(cut(utf8(d.subarray(k + 5, Math.min(end, k + 5 + len))))); k += 5 + len }
        at = from + 4 + n + (n & 1)
    }
    return got
}

// ---------------------------------------------------------------------------------------------------------- the blocks of data in each kind

async function blocks(read, size, kind) {
    const exif = [], xmp = [], notes = [], iptc = {}
    if (kind === 'jpeg') {
        for (let at = 2; at + 4 <= size;) {
            const h = await read(at, 4); if (h[0] !== 0xff) odd('damaged'); if (h[1] === 0xff) { at++; continue }
            if (h[1] === 0xda || h[1] === 0xd9) break
            const len = h[2] << 8 | h[3]; if (len < 2 || at + 2 + len > size) odd('damaged')
            if (h[1] === 0xe1 || h[1] === 0xfe || h[1] === 0xed) {
                const d = await read(at + 4, len - 2)
                if (ascii(d, 0, 6) === 'Exif\0\0') exif.push(d.subarray(6))
                else if (h[1] === 0xe1 && ascii(d, 0, 29) === 'http://ns.adobe.com/xap/1.0/\0') xmp.push(utf8(d.subarray(29)))
                else if (h[1] === 0xfe) notes.push({ name: 'Comment', value: cut(utf8(d)) })
                else if (h[1] === 0xed) { Object.assign(iptc, ascii(d, 0, 14) === 'Photoshop 3.0\0' ? iptcOf(d) : {}); notes.push({ name: 'IPTC', value: `${d.length.toLocaleString('en-GB')} bytes of IPTC` }) }
            }
            at += 2 + len
        }
    } else if (kind === 'png') {
        for (let at = 8; at + 12 <= size;) {
            const h = await read(at, 8), len = (h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0, type = ascii(h, 4, 4); if (at + 12 + len > size) odd('damaged')
            if (['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'].includes(type) && len < 1024 * 1024) {
                const d = await read(at + 8, len), nul = d.indexOf(0), key = utf8(d.subarray(0, nul < 0 ? 0 : nul))
                if (type === 'eXIf') exif.push(d)
                else if (type === 'tEXt') notes.push({ name: cut(key, 80), value: cut(utf8(d.subarray(nul + 1))) })
                else if (type === 'iTXt') { const compressed = d[nul + 1]; let rest = d.subarray(nul + 3); for (let k = 0; k < 2; k++) { const z = rest.indexOf(0); rest = rest.subarray(z + 1) } const text = compressed ? utf8(await unpack(rest)) : utf8(rest); if (key === 'XML:com.adobe.xmp') xmp.push(text); else notes.push({ name: cut(key, 80), value: cut(text) }) }
                else if (type === 'zTXt') notes.push({ name: cut(key, 80), value: cut(utf8(await unpack(d.subarray(nul + 2)))) })
                else notes.push({ name: 'Last changed', value: `${d[0] << 8 | d[1]}-${String(d[2]).padStart(2, '0')}-${String(d[3]).padStart(2, '0')} ${String(d[4]).padStart(2, '0')}:${String(d[5]).padStart(2, '0')}` })
            }
            at += 12 + len; if (type === 'IEND') break
        }
    } else if (kind === 'webp') {
        for (let at = 12; at + 8 <= size;) {
            const h = await read(at, 8), type = ascii(h, 0, 4), len = (h[4] | h[5] << 8 | h[6] << 16 | h[7] << 24) >>> 0; if (at + 8 + len > size) odd('damaged')
            if ((type === 'EXIF' || type === 'XMP ') && len < 1024 * 1024) { const d = await read(at + 8, len); if (type === 'EXIF') exif.push(ascii(d, 0, 6) === 'Exif\0\0' ? d.subarray(6) : d); else xmp.push(utf8(d)) }
            at += 8 + len + (len & 1)
        }
    } else {                                                                  // HEIC and movies: only looked through, for an Exif block or the place of a movie
        let movie = null
        for (let at = 0; at < Math.min(size, LOOK) && !exif.length; at += WINDOW - 64) {
            const w = await read(at, Math.min(WINDOW, Math.min(size, LOOK) - at)), s = ascii(w, 0, w.length)
            const e = s.search(/Exif\0\0(II\*\0|MM\0\*)/); if (e >= 0) { exif.push(await read(at + e + 6, Math.min(64 * 1024, size - at - e - 6))); break }
            const x = s.indexOf('\xa9xyz'); if (x >= 0 && !movie) movie = iso6709(ascii(w, x + 8, 48))
            if (w.length < WINDOW) break
        }
        return { exif, xmp, notes, movie }
    }
    return { exif, xmp, notes, iptc, movie: null }
}

export async function details(blob) {
    const kind = kindOf(new Uint8Array(await blob.slice(0, 16).arrayBuffer())), empty = { kind, place: null, time: '', phone: {}, names: {}, where: '', people: [], numbers: [], rows: [], xmp: '', notes: [] }
    if (!kind || kind === 'zip' || kind === 'gif' || kind === 'tiff' || kind === 'raw') return { ...empty, why: kind ? 'This kind is not read here.' : 'This is not a photo.' }
    try {
        const read = reading(blob), b = await blocks(read, blob.size, kind), all = { groups: {}, rows: [] }
        for (const t of b.exif.slice(0, 2)) { try { const r = tiff(t); for (const [g, tags] of Object.entries(r.groups)) all.groups[g] = { ...all.groups[g], ...tags }; all.rows.push(...r.rows); all.steps ??= steps(t) } catch (e) { if (!(e instanceof Odd)) throw e } }
        const { Image: i = {}, Exif: x = {}, GPS: g = {} } = all.groups, xmp = b.xmp.join('\n'), iptc = b.iptc ?? {}, words = names => names.flatMap(n => xmpAll(xmp, n)), list = (...x) => [...new Set(x.flat().filter(Boolean))]
        const fromXmp = name => cut((new RegExp(`${name}[^>]*>\\s*(?:<rdf:(?:Seq|Bag|Alt)>\\s*<rdf:li[^>]*>)?([^<]{1,300})`).exec(xmp) ?? new RegExp(`${name}="([^"]{1,300})"`).exec(xmp) ?? [])[1] ?? '')
        return {
            kind, rows: all.rows, notes: b.notes, xmp: cut(xmp, 4000),
            place: placeOf(g, all.steps ?? {}) ?? xmpPlace(xmp) ?? b.movie,
            where: list(words(['Iptc4xmpCore:Location', 'Iptc4xmpExt:Sublocation']), iptc[92] ?? [], words(['photoshop:City', 'Iptc4xmpExt:City']), iptc[90] ?? [], words(['photoshop:State']), iptc[95] ?? [], words(['photoshop:Country', 'Iptc4xmpExt:CountryName']), iptc[101] ?? []).join(', '),
            people: list(words(['Iptc4xmpExt:PersonInImage', 'mwg-rs:Name', 'MPReg:PersonDisplayName'])),
            time: [x[0x9003] ?? i[0x0132] ?? fromXmp('xmp:CreateDate'), x[0x9011] ?? ''].filter(Boolean).join(' '),
            phone: { make: i[0x010f] ?? '', model: i[0x0110] ?? '', software: i[0x0131] ?? fromXmp('xmp:CreatorTool'), lens: x[0xa434] ?? '' },
            names: { author: i[0x013b] ?? i[0x9c9d] ?? x[0xa430] ?? (fromXmp('dc:creator') || iptc[80]?.[0] || ''), rights: i[0x8298] ?? fromXmp('dc:rights'), title: i[0x9c9b] ?? fromXmp('dc:title'), description: i[0x010e] ?? fromXmp('dc:description') },
            numbers: [['This photo', x[0xa420]], ['The camera', x[0xa431]], ['The lens', x[0xa435]], ['The phone\'s own notes', x[0x927c]], ['The document', fromXmp('xmpMM:DocumentID')]].filter(([, n]) => n),
            why: kind === 'movie' ? 'This kind can be read here, but not cleaned yet.' : '',          // a HEIC is cleaned by photo-heic.mjs
        }
    } catch (e) { if (e instanceof Odd) return { ...empty, why: 'This photo does not read as it should, so nothing in it is shown.' }; throw e }
}
