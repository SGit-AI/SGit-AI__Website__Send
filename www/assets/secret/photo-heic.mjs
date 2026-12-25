/* photo-heic.mjs: the place comes off a HEIC photo without writing the picture again (Issues__Send #450, the plan in comment 8069057556, security round 80).
 * Not connected to any page yet: security reads it first.
 *
 *   await heic(blob)  ->  { kind: 'heic', blob, found, removed, notes } or { kind: 'heic', blob, unchanged: why, say }
 *     blob      the photo with its Exif and XMP written over in place, at the same length, so no offset moves and the coded picture is not touched; or the
 *               same blob. Made of slices of the original and the few bytes written here; read 256 KB at a time
 *     found     what it held, as keys of FOUND. removed: 'Exif', 'XMP', 'what lies behind the picture'. notes: sentences for the person (a preview stays)
 *     say       when unchanged: the sentence for the person
 *
 * Written: Exif = its 4-byte offset kept, "Exif\0\0" kept when the offset is 6, then II*\0, offset 8, an IFD of 0 entries, next 0, and zeros.
 *          XMP  = a valid empty packet padded with spaces. Which way is up lives in irot and imir, not in Exif, so it stays.
 * Unchanged, with a sentence, when: the brand or a box says AVIF or a sequence; a top-level box that is not ftyp, meta, mdat, free or skip (uuid, moov);
 *   more than one meta; its hdlr is not pict; an item that is not a picture (hvc1, grid, iden, iovl), Exif or XMP; another mime item; a protected item;
 *   item info before version 2; iloc above version 2, or with sizes other than 0, 4 and 8; construction_method 2, or 1 for Exif and XMP; a data
 *   reference; a 0 length; a number above 2^53; an extent outside the file; an Exif or XMP extent outside an mdat or idat, or overlapping any other
 *   item's extents (pictures, grid tiles, thumbnails, depth or alpha, each other); an Exif or XMP item that is a target of dimg or auxl; the XMP of an
 *   auxiliary picture (a gain map, depth) unless every name in it is on AUX_KEEP, which is empty until real files show the names; then it stays byte for
 *   byte. The Exif of an auxiliary picture is written over as the main one's. A loop in dimg; more boxes, items, extents or references than the caps.
 * Bytes behind the last box that no extent points to are cut; if one points there, unchanged. The parts of an mdat or idat that no item points to, and
 * the contents of free and skip boxes, are written over with zeros (round 82). Properties: hvcC, ispe, pixi, colr, irot, imir, clap, pasp, auxC, rloc, lsel
 * only; groups: altr, ster; item names: empty, or at most 32 plain characters. Anything else: unchanged, and why names its four letters.
 * Proof: the result is parsed again (the same items and extents, an IFD with no entries, an empty packet), and every byte outside the blanked extents is
 * compared with the original. When anything differs, the original is given back, unchanged. */
import { FOUND, exifSays, xmpSays } from './photo-data.mjs'

const WINDOW = 256 * 1024, META = 4 * 1024 * 1024, DATA = 4 * 1024 * 1024, BOXES = 4096, ITEMS = 4096, EXTENTS = 256, ALL_EXTENTS = 65536, REFS = 65536
const ODD = 'We could not read this photo safely, so its hidden data was not taken off. It goes as it is, with the place where it was taken if it holds one.'          // the words of Send for a JPEG, so /learn/problems/ says it once
const CANNOT = 'This photo holds data that we cannot read, so it goes as it is.'
const KIND = 'This kind of photo cannot be cleaned here yet, so it goes as it is.'
const PREVIEW = 'A small preview stays in it. It can show the picture before it was cropped.'
const PICTURES = new Set(['hvc1', 'grid', 'iden', 'iovl']), TOP = new Set(['ftyp', 'meta', 'mdat', 'free', 'skip']), IN_META = new Set(['hdlr', 'pitm', 'iinf', 'iloc', 'iref', 'iprp', 'idat', 'dinf', 'grpl', 'free', 'skip'])
const PROPERTIES = new Set(['hvcC', 'ispe', 'pixi', 'colr', 'irot', 'imir', 'clap', 'pasp', 'auxC', 'rloc', 'lsel']), GROUPS = new Set(['altr', 'ster']), PLAIN = /^[A-Za-z0-9 ._-]{0,32}$/          // security round 82
const UNREAD = 64 * 1024 * 1024, LATIN1 = new TextDecoder('latin1')          // the most bytes that no item points to, read to be zeroed
const XMP_HEAD = '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>', XMP_END = '<?xpacket end="w"?>'

class Stop extends Error { constructor(why, say = ODD) { super(why); this.say = say } }
const stop = (why, say) => { throw new Stop(why, say) }
const ascii = (d, at, n) => String.fromCharCode(...d.subarray(at, at + n))
/** A big-endian number of 0, 1, 2, 4 or 8 bytes; above 2^53 it stops. */
function num(d, at, size) {
    if (at + size > d.length) stop('damaged')
    let v = 0; for (let i = 0; i < size; i++) v = v * 256 + d[at + i]
    if (v > Number.MAX_SAFE_INTEGER) stop('a number above 2^53'); return v
}
/** Bytes of the blob, 256 KB at a time. */
async function bytes(blob, from, to) {
    const out = new Uint8Array(to - from)
    for (let at = from; at < to; at += WINDOW) out.set(new Uint8Array(await blob.slice(at, Math.min(to, at + WINDOW)).arrayBuffer()), at - from)
    return out
}
/** The boxes inside d from `from` to `to`: size 0 runs to the end, size 1 has a largesize. */
function boxes(d, from, to) {
    const list = []
    for (let at = from; at < to;) {
        if (list.length >= BOXES) stop('too many boxes'); if (at + 8 > to) stop('damaged')
        let size = num(d, at, 4), head = 8; const type = ascii(d, at + 4, 4)
        if (size === 1) { size = num(d, at + 8, 8); head = 16 } else if (size === 0) size = to - at
        if (size < head || at + size > to) stop('damaged')
        list.push({ type, at, start: at + head, end: at + size }); at += size
    }
    return list
}
/** A string ending in 0, inside the box. */
function cstring(d, at, end) { const z = d.indexOf(0, at); if (z < 0 || z >= end) stop('damaged'); return [ascii(d, at, Math.min(z - at, 255)), z + 1] }

/** Reads the structure: the top-level boxes, the meta, its items, where their bytes are, and their references. */
async function parse(blob) {
    const size = blob.size, top = []; let at = 0, trailer = size
    while (at < size) {
        if (top.length >= BOXES) stop('too many boxes')
        const h = await bytes(blob, at, Math.min(size, at + 16)); if (h.length < 8 || !/^[\x20-\x7e]{4}$/.test(ascii(h, 4, 4))) { trailer = at; break }
        let len = num(h, 0, 4), head = 8
        if (len === 1) { if (h.length < 16) { trailer = at; break } len = num(h, 8, 8); head = 16 } else if (len === 0) len = size - at
        if (len < head || at + len > size) { trailer = at; break }
        top.push({ type: ascii(h, 4, 4), at, start: at + head, end: at + len }); at += len
    }
    if (top[0]?.type !== 'ftyp') stop('no ftyp')
    const f = await bytes(blob, top[0].start, Math.min(top[0].end, top[0].start + 1024)), brands = []; for (let k = 0; k + 4 <= f.length; k += 4) if (k !== 4) brands.push(ascii(f, k, 4))
    if (brands.some(b => /^(avif|avis|avio|msf1|hevc|hevx|hevs)$/.test(b))) stop(`the brand ${brands.find(b => /^(avif|avis|avio|msf1|hevc|hevx|hevs)$/.test(b))}`, KIND)
    for (const b of top) if (!TOP.has(b.type)) stop(`a box ${b.type}`, b.type === 'moov' ? KIND : CANNOT)
    const metas = top.filter(b => b.type === 'meta'); if (metas.length !== 1) stop(metas.length ? 'more than one meta' : 'no meta')
    const meta = metas[0]; if (meta.end - meta.start > META) stop('meta too large')
    const m = await bytes(blob, meta.start, meta.end), base = meta.start, at0 = 4          // meta is a full box: version and flags first
    const kids = boxes(m, at0, m.length), one = type => { const all = kids.filter(k => k.type === type); if (all.length > 1) stop(`two ${type}`); return all[0] }
    for (const k of kids) if (!IN_META.has(k.type)) stop(`a box ${k.type} in meta`, CANNOT)
    const iprp = one('iprp')
    if (iprp) for (const b of boxes(m, iprp.start, iprp.end)) {
        if (b.type === 'ipco') { for (const prop of boxes(m, b.start, b.end)) if (!PROPERTIES.has(prop.type)) stop(`a property ${prop.type}`, CANNOT) }
        else if (b.type === 'ipma') {          // a small parse that has to end exactly (round 87); the contents of the properties themselves are not read
            const v = m[b.start], large = m[b.start + 3] & 1; let p = b.start + 4; const count = num(m, p, 4); p += 4
            for (let i = 0; i < count; i++) { if (i >= ITEMS) stop('too many items'); p += v < 1 ? 2 : 4; const k = num(m, p, 1); p += 1 + k * (large ? 2 : 1); if (p > b.end) stop('damaged') }
            if (p !== b.end) stop('bytes after the entries of ipma', CANNOT)
        }
        else stop(`a box ${b.type} in iprp`, CANNOT)
    }
    const grpl = one('grpl'); if (grpl) for (const g of boxes(m, grpl.start, grpl.end)) if (!GROUPS.has(g.type)) stop(`a group ${g.type}`, CANNOT)
    const spare = [...top.filter(b => b.type === 'free' || b.type === 'skip').map(b => ({ from: b.start, to: b.end })), ...kids.filter(k => k.type === 'free' || k.type === 'skip').map(k => ({ from: base + k.start, to: base + k.end }))]
    const hdlr = one('hdlr'); if (!hdlr || ascii(m, hdlr.start + 8, 4) !== 'pict') stop('not a picture handler')
    { const [name, after] = cstring(m, hdlr.start + 24, hdlr.end); if (after - hdlr.start - 25 > 32 || !PLAIN.test(name)) stop('a name in hdlr', CANNOT); if (after !== hdlr.end) stop('bytes after the name in hdlr', CANNOT) }          // the slack of a leaf box (round 85)
    const items = new Map(), iinf = one('iinf'); if (!iinf) stop('no item info')
    const v = m[iinf.start], first = iinf.start + 4 + (v === 0 ? 2 : 4)
    for (const b of boxes(m, first, iinf.end)) {
        if (b.type !== 'infe') continue; if (items.size >= ITEMS) stop('too many items')
        const ver = m[b.start]; if (ver < 2 || ver > 3) stop('item info before version 2')
        let p = b.start + 4; const id = num(m, p, ver === 2 ? 2 : 4); p += ver === 2 ? 2 : 4
        const protection = num(m, p, 2), type = ascii(m, p + 2, 4); p += 6
        const [name, after] = cstring(m, p, b.end); let mime = '', end = after
        if (type === 'mime') { [mime, end] = cstring(m, after, b.end); if (end < b.end) { const [coding, last] = cstring(m, end, b.end); if (!/^[a-z0-9-]{0,16}$/.test(coding)) stop(`a content encoding on the item ${type}`, CANNOT); end = last } }          // content_encoding may follow, empty or a short word
        if (end !== b.end) stop(`bytes after the fields of the item ${type}`, CANNOT)
        if (after - p - 1 > 32 || !PLAIN.test(name)) stop(`a name on the item ${type}`, CANNOT)          // the name itself is not told: it may be words of a person
        if (protection) stop('a protected item', CANNOT); if (items.has(id)) stop('two items with one number')
        items.set(id, { id, type, mime, extents: [] })
    }
    const iloc = one('iloc'); if (!iloc) stop('no item locations')
    const lv = m[iloc.start]; if (lv > 2) stop('iloc above version 2')
    let p = iloc.start + 4; const offSize = m[p] >> 4, lenSize = m[p] & 15, baseSize = m[p + 1] >> 4, indexSize = lv > 0 ? m[p + 1] & 15 : 0; p += 2
    for (const s of [offSize, lenSize, baseSize, indexSize]) if (![0, 4, 8].includes(s)) stop('iloc sizes')
    const count = num(m, p, lv < 2 ? 2 : 4); p += lv < 2 ? 2 : 4; let all = 0
    const idat = one('idat'), idatFrom = idat ? base + idat.start : -1, idatTo = idat ? base + idat.end : -1
    for (let i = 0; i < count; i++) {
        const id = num(m, p, lv < 2 ? 2 : 4); p += lv < 2 ? 2 : 4
        const method = lv > 0 ? num(m, p, 2) & 15 : 0; if (lv > 0) p += 2
        const ref = num(m, p, 2), b0 = num(m, p + 2, baseSize); p += 2 + baseSize
        const n = num(m, p, 2); p += 2; if (n > EXTENTS || (all += n) > ALL_EXTENTS) stop('too many extents')
        const item = items.get(id); if (!item) stop('a location for no item'); if (item.located) stop('two locations for one item'); item.located = true
        if (ref !== 0) stop('a data reference'); if (method === 2) stop('construction_method 2'); item.method = method
        for (let e = 0; e < n; e++) {
            p += indexSize; const off = num(m, p, offSize), len = num(m, p + offSize, lenSize); p += offSize + lenSize
            if (len === 0) stop('a length of 0')
            const from = (method === 1 ? idatFrom : 0) + b0 + off, to = from + len
            if (method === 1 && (idatFrom < 0 || from < idatFrom || to > idatTo)) stop('outside the idat')
            if (to > Number.MAX_SAFE_INTEGER) stop('a number above 2^53'); if (to > size) stop('an extent outside the file')
            item.extents.push({ from, to })
        }
        if (p > iloc.end) stop('damaged')
    }
    if (p !== iloc.end) stop('bytes after the entries of iloc', CANNOT)
    const refs = [], iref = one('iref')
    if (iref) {
        const rv = m[iref.start], w = rv === 0 ? 2 : 4; let total = 0
        for (const b of boxes(m, iref.start + 4, iref.end)) {
            const from = num(m, b.start, w), n = num(m, b.start + w, 2); if ((total += n) > REFS) stop('too many references')
            if (b.start + w + 2 + n * w > b.end) stop('damaged'); if (b.start + w + 2 + n * w !== b.end) stop(`bytes after the entries of a reference ${b.type}`, CANNOT)          // round 87
            const to = Array.from({ length: n }, (_, k) => num(m, b.start + w + 2 + k * w, w))
            for (const id of [from, ...to]) if (!items.has(id)) stop('a reference to no item')
            refs.push({ type: b.type, from, to })
        }
    }
    const mdats = top.filter(b => b.type === 'mdat').map(b => ({ from: b.start, to: b.end }))
    if (idat) mdats.push({ from: idatFrom, to: idatTo })
    return { size, top, trailer, items, refs, mdats, spare }
}

/** What may be blanked, and the checks; throws when the photo is to stay as it is. */
function plan(s) {
    const { items, refs, mdats, trailer } = s, blank = [], thumbs = new Set(), aux = new Set()
    for (const item of items.values()) {
        if (item.type === 'Exif') item.kind = 'exif'
        else if (item.type === 'mime') { if (item.mime !== 'application/rdf+xml') stop(`a mime item ${item.mime}`, CANNOT); item.kind = 'xmp' }
        else if (PICTURES.has(item.type)) item.kind = 'picture'
        else stop(`an item ${item.type}`, CANNOT)
        if (item.kind !== 'picture') { if (!item.located || !item.extents.length) stop('Exif or XMP with no bytes'); if (item.method !== 0) stop('Exif or XMP in idat'); blank.push(item) }
        for (const e of item.extents) if (e.to > trailer) stop('an extent behind the last box')
    }
    for (const r of refs) {
        const from = items.get(r.from)
        if (r.type === 'thmb') thumbs.add(r.from); if (r.type === 'auxl') aux.add(r.from)
        if ((r.type === 'dimg' || r.type === 'auxl') && r.to.some(id => items.get(id).kind !== 'picture')) stop(`Exif or XMP as a target of ${r.type}`)
        if (from.kind !== 'picture' && r.type !== 'cdsc') stop(`Exif or XMP with a reference ${r.type}`)
    }
    for (const r of refs) if (r.type === 'cdsc' && items.get(r.from).kind === 'xmp' && r.to.some(id => aux.has(id))) items.get(r.from).aux = true          // its Exif is blanked as the main one's; its XMP may stand only by the keep-list
    const next = new Map(); for (const r of refs) if (r.type === 'dimg') next.set(r.from, [...(next.get(r.from) ?? []), ...r.to])
    const seen = new Map(), loop = id => { if (seen.get(id) === 1) return true; if (seen.get(id) === 2) return false; seen.set(id, 1); for (const t of next.get(id) ?? []) if (loop(t)) return true; seen.set(id, 2); return false }
    for (const id of next.keys()) if (loop(id)) stop('a loop in dimg')
    for (const item of blank) for (const e of item.extents) {
        if (!mdats.some(d => e.from >= d.from && e.to <= d.to)) stop('Exif or XMP outside an mdat or idat')
        for (const other of items.values()) for (const o of other.extents) if (o !== e && o.from < e.to && e.from < o.to) stop('Exif or XMP overlapping another item')
    }
    const previews = [...thumbs].filter(id => items.get(id).kind === 'picture')
    const used = [...items.values()].flatMap(i => i.extents).sort((a, b) => a.from - b.from), unread = []          // the parts of an mdat, idat, free or skip that no item points to (round 82)
    for (const r of [...mdats, ...s.spare]) { let at = r.from; for (const e of used) { if (e.to <= at || e.from >= r.to) continue; if (e.from > at) unread.push({ from: at, to: e.from }); at = Math.max(at, e.to) } if (at < r.to) unread.push({ from: at, to: r.to }) }
    if (unread.reduce((n, r) => n + r.to - r.from, 0) > UNREAD) stop('too much that no item points to')
    return { blank, previews, unread }
}

// ---------------------------------------------------------------------------------------------------------- the XMP of an auxiliary picture

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', XMETA = 'adobe:ns:meta/', NAME = /^[A-Za-z_][\w.-]*(?::[\w.-]+)?/, ATTR = /^\s*([A-Za-z_][\w.-]*(?::[\w.-]+)?)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/
const VALUE = /^(?:-?\d{1,20}(?:\.\d{1,20})?(?:[eE][+-]?\d{1,3})?|\d{1,4}(?:\.\d{1,4}){1,3}|[Tt]rue|[Ff]alse)$/
/** Namespace URI -> { version: the name that holds its version, names: { version: [the names that may stand] } }. EMPTY until real files show the names,
 * name by name (security round 80): until then every XMP of an auxiliary picture means "unchanged". */
export const AUX_KEEP = Object.freeze({})
/** True when an XMP holds only technical names on the keep-list, read as tokens: at most 64 KB, UTF-8, no entity, character reference, DOCTYPE, CDATA,
 * comment or processing instruction but the two of xpacket; x:xmpmeta, rdf:RDF, rdf:Description with rdf:about="" only, xmlns declarations; properties
 * of the keep-list's namespaces with a known version, each a number, a boolean or a short version, at most 32 characters, at most 256 of them. */
// For later (round 85): writers often put a toolkit attribute on x:xmpmeta (x:xmptk="..."), which this refuses as it stands. Look at it with the first real
// file before the keep-list is filled: it names the program that wrote the XMP, so it may be kept only if it is plain and short, or written over.
export function technicalOnly(bytes, keep = AUX_KEEP) {
    if (bytes.length > 65536) return false
    let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return false }
    if (s.includes('&')) return false
    const ns = new Map(), stack = [], values = new Map(); let at = 0, elements = 0, done = false
    const known = uri => uri === RDF || uri === XMETA || Object.hasOwn(keep, uri)
    const blank = t => t.trim() === ''
    let lt = s.indexOf('<'); if (lt < 0 || !blank(s.slice(0, lt))) return false; at = lt
    if (s.startsWith('<?xpacket begin=', at)) { const e = s.indexOf('?>', at); if (e < 0 || e - at > 200) return false; at = e + 2 }
    for (;;) {
        lt = s.indexOf('<', at); const text = s.slice(at, lt < 0 ? s.length : lt), top = stack.at(-1)
        if (!blank(text)) { if (!top?.prop || top.text !== undefined) return false; top.text = text.trim() }
        if (lt < 0) return done && blank(text)
        at = lt
        if (s.startsWith('<?xpacket end=', at)) { const e = s.indexOf('?>', at); if (e < 0 || !done || stack.length) return false; return blank(s.slice(e + 2)) && check() }
        if (s[at + 1] === '?' || s[at + 1] === '!' || done) return false
        const gt = s.indexOf('>', at); if (gt < 0 || gt - at > 2000) return false
        let tag = s.slice(at + 1, gt); at = gt + 1
        if (tag[0] === '/') {
            const closed = stack.pop(); if (!closed || closed.name !== tag.slice(1).trim()) return false
            if (closed.prop && !value(closed.uri, closed.local, closed.text ?? '')) return false
            if (!stack.length) done = true; continue
        }
        if (++elements > 512 || top?.prop) return false
        const self = tag.endsWith('/'); if (self) tag = tag.slice(0, -1)
        const name = NAME.exec(tag)?.[0]; if (!name) return false
        let rest = tag.slice(name.length); const attrs = []
        for (let m; (m = ATTR.exec(rest));) { attrs.push([m[1], m[2] ?? m[3]]); rest = rest.slice(m[0].length) }
        if (!blank(rest)) return false
        for (const [k, v] of attrs) if (k === 'xmlns') return false; else if (k.startsWith('xmlns:')) { const p = k.slice(6); if (!known(v) || (ns.has(p) && ns.get(p) !== v)) return false; ns.set(p, v) }
        const resolve = n => { const [p, l] = n.includes(':') ? n.split(':') : [null, n]; return p && ns.has(p) ? [ns.get(p), l] : [null, l] }
        const [uri, local] = resolve(name), depth = stack.length
        const props = attrs.filter(([k]) => !k.startsWith('xmlns:'))
        if (depth === 0 ? uri !== XMETA || local !== 'xmpmeta' || props.length : depth === 1 ? uri !== RDF || local !== 'RDF' || props.length : false) return false
        let prop = false
        if (depth === 2) {
            if (uri !== RDF || local !== 'Description') return false
            for (const [k, v] of props) { const [u, l] = resolve(k); if (u === RDF && l === 'about') { if (v !== '') return false } else if (!Object.hasOwn(keep, u) || !value(u, l, v)) return false }
        }
        if (depth === 3) { if (!Object.hasOwn(keep, uri) || props.length || self) return false; prop = true }
        if (depth > 3) return false
        if (!self) stack.push({ name, uri, local, prop }); else if (!stack.length) done = true
    }
    function value(uri, local, v) { const key = `${uri} ${local}`; if (values.has(key) || values.size >= 256 || v.length > 32 || !VALUE.test(v)) return false; values.set(key, v); return true }
    function check() {
        for (const [p, uri] of ns) if (!known(uri)) return false
        const used = new Map(); for (const key of values.keys()) { const i = key.lastIndexOf(' '), uri = key.slice(0, i); used.set(uri, [...(used.get(uri) ?? []), key.slice(i + 1)]) }
        for (const [uri, names] of used) { const spec = keep[uri], allowed = spec.names[values.get(`${uri} ${spec.version}`)]; if (!allowed || !names.every(n => n === spec.version || allowed.includes(n))) return false }
        return true
    }
}

const xmpPacket = len => { const head = new TextEncoder().encode(XMP_HEAD), end = new TextEncoder().encode(XMP_END); if (len < head.length + end.length) stop('XMP too short'); const out = new Uint8Array(len).fill(0x20); out.set(head, 0); out.set(end, len - end.length); return out }
/** The new bytes of one Exif item: its offset kept, "Exif\0\0" kept, an empty TIFF, zeros. */
function exifEmpty(data) {
    const off = num(data, 0, 4), t = 4 + off; if (t + 14 > data.length) stop('Exif too short')
    const out = new Uint8Array(data.length); out.set(data.subarray(0, 4)); if (off === 6 && ascii(data, 4, 6) === 'Exif\0\0') out.set(data.subarray(4, 10), 4)
    out.set([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0], t); return out
}
const exifIsEmpty = d => { if (d.length < 4) return false; const t = 4 + num(d, 0, 4); return t + 14 <= d.length && [0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0].every((x, i) => d[t + i] === x) && d.subarray(t + 14).every(x => x === 0) }
const xmpIsEmpty = d => { const s = new TextDecoder().decode(d); return s.startsWith(XMP_HEAD) && s.endsWith(XMP_END) && /^ *$/.test(s.slice(XMP_HEAD.length, s.length - XMP_END.length)) }
const gather = (blob, item) => Promise.all(item.extents.map(e => bytes(blob, e.from, e.to))).then(parts => { const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of parts) { out.set(x, at); at += x.length } return out })

export async function heic(blob, { auxKeep = AUX_KEEP } = {}) {
    try {
        const s = await parse(blob), { blank, previews, unread } = plan(s), found = [], removed = [], writes = [], ZERO = new Uint8Array(WINDOW)
        for (const item of blank) {
            const total = item.extents.reduce((n, e) => n + e.to - e.from, 0); if (total > DATA) stop('Exif or XMP too large')
            const data = await gather(blob, item); if (item.kind === 'exif' ? exifIsEmpty(data) : xmpIsEmpty(data)) continue          // written here before: cleaning again changes nothing
            if (item.aux) { if (technicalOnly(data, auxKeep)) { item.kept = true; continue } stop('the XMP of an auxiliary picture holds what is not on the keep-list', CANNOT) }          // stays byte for byte
            if (item.kind === 'exif') { const off = num(data, 0, 4); try { found.push(...exifSays(data.subarray(4 + off)).found) } catch { found.push('text') } removed.push('Exif') }
            else { found.push(...xmpSays(data)); removed.push('XMP') }
            const fresh = item.kind === 'exif' ? exifEmpty(data) : xmpPacket(data.length); let at = 0
            for (const e of item.extents) { writes.push({ from: e.from, to: e.to, bytes: fresh.subarray(at, at + e.to - e.from) }); at += e.to - e.from }
        }
        for (const r of unread) for (let at = r.from; at < r.to; at += WINDOW) {          // read 256 KB at a time; written over with zeros only where it is not zero already
            const to = Math.min(r.to, at + WINDOW), d = await bytes(blob, at, to); if (d.some(x => x)) { writes.push({ from: at, to, bytes: ZERO.subarray(0, to - at), zero: true }); removed.push('what no item points to'); found.push(/Exif\0\0|II\*\0|MM\0\*|GPS|xmpmeta/.test(LATIN1.decode(d)) ? 'place' : 'text') }          // an old Exif or XMP can hold the place: say so
        }
        if (s.trailer < s.size) { removed.push('what lies behind the picture'); found.push('text') }
        const notes = previews.length ? [PREVIEW] : []
        if (!writes.length && s.trailer === s.size) return { kind: 'heic', blob, found: [], removed: [], notes }
        writes.sort((a, b) => a.from - b.from); const parts = []; let at = 0
        for (const w of writes) { parts.push(blob.slice(at, w.from), w.bytes); at = w.to }
        parts.push(blob.slice(at, s.trailer)); const out = new Blob(parts, { type: blob.type })
        await prove(blob, out, s, writes)
        return { kind: 'heic', blob: out, found: Object.keys(FOUND).filter(k => found.includes(k)), removed: [...new Set(removed)], notes }
    } catch (e) {
        if (e instanceof Stop) return { kind: 'heic', blob, unchanged: e.message, say: e.say }
        if (e instanceof RangeError || e instanceof TypeError) return { kind: 'heic', blob, unchanged: 'damaged', say: ODD }
        throw e
    }
}

/** Parses the result again and compares every byte outside what was written; throws when anything differs. */
async function prove(before, after, s, writes) {
    if (after.size !== s.trailer) stop('not proven: the size')
    const t = await parse(after); if (t.trailer !== t.size || t.items.size !== s.items.size) stop('not proven: the items')
    for (const [id, item] of s.items) {
        const again = t.items.get(id); if (!again || again.type !== item.type || JSON.stringify(again.extents) !== JSON.stringify(item.extents)) stop('not proven: the extents')
        if (item.kind === 'exif' && !exifIsEmpty(await gather(after, again))) stop('not proven: the Exif')
        if (item.kind === 'xmp' && !item.kept && !xmpIsEmpty(await gather(after, again))) stop('not proven: the XMP')
    }
    for (const w of writes) if (w.zero && (await bytes(after, w.from, w.to)).some(x => x)) stop('not proven: what no item points to')
    let at = 0; const same = async (from, to) => { for (let k = from; k < to; k += WINDOW) { const end = Math.min(to, k + WINDOW), [a, b] = await Promise.all([bytes(before, k, end), bytes(after, k, end)]); if (!a.every((x, i) => x === b[i])) stop('not proven: a byte outside') } }
    for (const w of writes) { await same(at, w.from); at = w.to }
    await same(at, s.trailer)
}
