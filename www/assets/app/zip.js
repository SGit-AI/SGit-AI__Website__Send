/* zip.js: our own small reader of zips (issue 399). No library, and no server: the bytes stay in this browser.
 *
 * A zip from a stranger can be a trap, so nothing it says about itself is believed:
 *   - Reading the list unpacks nothing. One file is unpacked when somebody asks for it, into a buffer of the size that the list says and of no
 *     more than MOST_UNPACKED. What does not fit in the buffer stops the unpacking, so a small zip cannot fill the memory.
 *   - What came out must be as long as the list says and have the same check (CRC-32). Else nobody gets it.
 *   - Every place in the file that the zip points to is looked at before it is used, and must lie inside the file.
 *   - A name has no signs that turn letters round, and no way up out of its folder (..). Two files never have one name here.
 * It opens files that are stored or deflated. Not opened, and said: encrypted files, other ways of packing, zips in parts, and zip64. */
import { plainName } from './file-look.js'

export const MOST_FILES = 2000                                 // more are counted, and not listed
export const MOST_UNPACKED = 100 * 1024 * 1024                 // one file. As much as a link can bring
const PIECE = 8 * 1024                                         // a browser unpacks a whole piece before anybody can stop it, up to 1000 times its size: so at most 8 MB too much

/** Why it does not go on. code: 'damaged', 'large', 'parts', 'encrypted', 'method' or 'browser'. zip-look.js has the words for a person. */
const no = code => { throw Object.assign(new Error(`This zip cannot be read: ${code}.`), { name: 'ZipError', code }) }

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n })
/** The check of a zip. before: the check of what came before these bytes. */
export function crc32(bytes, before = 0) { let c = ~before; for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ c >>> 8; return ~c >>> 0 }

const LONGEST = 200, DEEPEST = 20                              // letters of one name, and folders in each other: nobody reads more, and a trap could have thousands
const cut = part => { const all = [...part]; return all.length > LONGEST ? [...all.slice(0, LONGEST - 21), '…', ...all.slice(-20)].join('') : part }
/** The folders and the name as they may be shown and saved: always below the place where it is unpacked, and with no hidden signs. */
export function cleanPath(path) {
    const parts = path.split(/[/\\]+/).map(part => cut(plainName(part))).filter(part => !/^\.{0,2}$/.test(part))
    return (parts.length > DEEPEST ? ['…', ...parts.slice(-DEEPEST)] : parts).join('/')
}
/** Gives every path once. The second of two with one name, in small or large letters, gets a number. */
export function onlyOnce() {
    const taken = new Set(), next = new Map()
    return path => {
        const dot = path.lastIndexOf('.'), at = dot > path.lastIndexOf('/') + 1 ? dot : path.length, low = s => s.normalize('NFC').toLowerCase(); let out = path, n = next.get(low(path)) ?? 2
        while (taken.has(low(out))) out = `${path.slice(0, at)} (${n++})${path.slice(at)}`
        next.set(low(path), n); taken.add(low(out)); return out
    }
}

/** The letters of an old zip, which does not say that its names are UTF-8 (code page 437, from 128 on). */
const OLD = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0'
const letters = (bytes, utf8) => {
    try { return new TextDecoder('utf-8', { fatal: !utf8 }).decode(bytes) } catch { return Array.from(bytes, b => b < 128 ? String.fromCharCode(b) : OLD[b - 128]).join('') }      // many programs write UTF-8 and do not say so
}

/** Files that no person put in: the previews that the original Send adds to a zip (_gallery.<hash>/ and __gallery__<hash>/), and what a Mac or Windows leaves in a folder. */
const HELPER = /^(_gallery(\.[0-9a-f]+)?|__gallery__[0-9a-f]*|__MACOSX)\/|(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i

/** The list of a zip: { files, more, helpers }. files: { path, name, size, stuck } for each, in the order of the zip. stuck: why it cannot be opened, or ''. more: how many are not
 *  in the list, because there are too many. helpers: how many are left out because no person put them in. When there is nothing else, they are the list. bytes: the whole zip, a Uint8Array. */
export function readZip(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), u16 = at => view.getUint16(at, true), u32 = at => view.getUint32(at, true)
    let end = bytes.length - 22
    for (const last = Math.max(0, end - 0xffff); end >= last && !(u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length); end--);       // the end record, with a comment after it or not
    if (end < 0 || u32(end) !== 0x06054b50) no('damaged')
    const count = u16(end + 10), size = u32(end + 12), begin = u32(end + 16)
    if (count === 0xffff || size === 0xffffffff || begin === 0xffffffff) no('large')                                     // zip64
    if (u16(end + 4) || u16(end + 6) || u16(end + 8) !== count) no('parts')
    if (begin + size > end) no('damaged')
    let files = [], more = 0, at = begin; const helpers = [], once = onlyOnce()
    for (let i = 0; i < count; i++) {
        if (at + 46 > begin + size || u32(at) !== 0x02014b50) no('damaged')
        const flags = u16(at + 8), method = u16(at + 10), crc = u32(at + 16), packed = u32(at + 20), full = u32(at + 24), long = u16(at + 28), from = u32(at + 42), raw = bytes.subarray(at + 46, at + 46 + long)
        at += 46 + long + u16(at + 30) + u16(at + 32)
        if (at > begin + size) no('damaged')
        const path = letters(raw, flags & 0x800)
        if (/[/\\]$/.test(path)) continue                      // a folder by itself. The path of each file says in which it is
        const tidy = cleanPath(path) || 'file without a name', helper = HELPER.test(tidy), to = helper ? helpers : files
        if (to.length === MOST_FILES) { if (!helper) more++; continue }
        const clean = once(tidy)
        to.push({ path: clean, name: clean.replace(/^.*\//s, ''), size: full, stuck: flags & 0x2041 || method === 99 ? 'encrypted' : method && method !== 8 ? 'method' : full > MOST_UNPACKED || packed === 0xffffffff || from === 0xffffffff ? 'large' : '', raw, crc, packed, method, from, begin })
    }
    return files.length ? { files, more, helpers: helpers.length } : { files: helpers, more: 0, helpers: 0 }
}

/** The bytes of one file of the list. most: stop when it is larger than this. */
export async function unpack(bytes, { stuck, raw, crc, packed, method, size, from, begin }, most = MOST_UNPACKED) {
    if (stuck) no(stuck)
    if (size > most) no('large')
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
    if (from + 30 > begin || view.getUint32(from, true) !== 0x04034b50) no('damaged')
    const long = view.getUint16(from + 26, true), start = from + 30 + long + view.getUint16(from + 28, true), name = bytes.subarray(from + 30, from + 30 + long)
    if (start + packed > begin || long !== raw.length || name.some((b, i) => b !== raw[i])) no('damaged')                // another name at the file itself than in the list: one of the two lies
    const inside = bytes.subarray(start, start + packed), out = method ? await inflate(inside, size) : inside
    if (out.length !== size || crc32(out) !== crc) no('damaged')
    return out
}
/** Unpacks into a buffer of the size that is expected, and stops at once when more comes. */
async function inflate(packed, size) {
    let open; try { open = new DecompressionStream('deflate-raw') } catch { no('browser') }
    const out = new Uint8Array(size); let given = 0, got = 0
    const pieces = new ReadableStream({ pull(to) { if (given >= packed.length) return to.close(); to.enqueue(packed.slice(given, given += PIECE)) } }, { highWaterMark: 0 }), reader = pieces.pipeThrough(open).getReader()
    try {
        for (let r; !(r = await reader.read()).done; got += r.value.length) { if (got + r.value.length > size) no('damaged'); out.set(r.value, got) }
    } catch { reader.cancel().catch(() => {}); no('damaged') }
    return got === size ? out : no('damaged')
}
