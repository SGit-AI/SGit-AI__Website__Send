/* file-picture.mjs: a file inside a lossless picture (Issues__Send #280). The card stands on top; below it, each dot carries the
 * encrypted file in the low bits of red, green and blue, and its top bits (0, 1 or 2) draw a picture over it. The last row holds a
 * header in the low six bits, so that a copy and paste that drops the chunks of a PNG keeps everything. The format is in
 * tests/file-picture-format.md. This module does no encryption itself: it carries what lock.js and send.lockFile make, and the key part with it.
 * Every picture that it reads is treated as hostile: its sizes are checked before memory is taken, what is unpacked has a hard limit,
 * and a picture that was changed on its way is refused as a whole, never as half a file. */

export const VERSION = 1, MAGIC = [0x53, 0x47, 0x46, 0x50]          // "SGFP"
export const LIMITS = { file: 20 * 1024 * 1024, width: 4096, height: 16384, pixels: 12000000,       keyPart: 4096 }
const HEAD = 52, HEAD_BITS = 6                                       // the header always uses the low six bits: at most two draw
const SIG = [137, 80, 78, 71, 13, 10, 26, 10]

/** A refusal that the page can show as it is: code, and a sentence for a person. */
export class PictureError extends Error { constructor(code, message) { super(message); this.name = 'PictureError'; this.code = code } }
const refuse = (code, message) => { throw new PictureError(code, message) }
export const SAY = {
    jpeg: 'This picture was turned into a JPEG on its way, so the file in it is lost. Ask for the picture again, sent as a file, not as a photo.',
    notPng: 'This is not one of our file pictures. Choose the picture as you got it, saved as a file.',
    cut: 'This picture is not whole: it was cut off on its way. Ask for it again, sent as a file.',
    smaller: 'This picture was made smaller or changed on its way, so the file in it cannot be read. Ask for it again, sent as a file, not as a photo.',
    changed: 'This picture was changed on its way: some of its dots are not as they were made. Nothing was opened. Ask for it again, sent as a file.',
    large: 'This picture is larger than a file picture can be. Nothing was opened.',
    wrongKey: 'This key does not open the file in this picture. Nothing was opened.',
    tooBig: 'This file is larger than 20 MB, the most that a picture can carry.',
}

// ---------------------------------------------------------------------------------------------------------- bits in dots

/** How many bytes a picture of width × rows can carry with `draw` bits drawing, not counting the header row. */
export const capacity = (width, rows, draw) => Math.floor(width * rows * 3 * (8 - draw) / 8)

/** Puts bytes into the low `bits` bits of the colour channels of rgb (3 per dot), from channel `from`, first bit first. */
function pack(rgb, from, bytes, bits) {
    const mask = (1 << bits) - 1, keep = 255 & ~mask; let acc = 0, have = 0, i = from
    for (let at = 0; at < bytes.length; at++) { acc = ((acc << 8) | bytes[at]) & 0xffff; have += 8; while (have >= bits) { have -= bits; rgb[i] = (rgb[i] & keep) | ((acc >> have) & mask); i++ } }
    if (have > 0) { rgb[i] = (rgb[i] & keep) | ((acc << (bits - have)) & mask); i++ }
    return i
}
/** Takes n bytes out of the low `bits` bits, from channel `from`. */
function unpack(rgb, from, n, bits) {
    const out = new Uint8Array(n), mask = (1 << bits) - 1; let acc = 0, have = 0, i = from
    for (let at = 0; at < n;) { acc = ((acc << bits) | (rgb[i++] & mask)) & 0xffffff; have += bits; if (have >= 8) { have -= 8; out[at++] = (acc >> have) & 255 } }
    return out
}

// ---------------------------------------------------------------------------------------------------------- the header

function header({ draw, top, width, keyLength, length, digest }) {
    const h = new Uint8Array(HEAD), v = new DataView(h.buffer)
    h.set(MAGIC, 0); h[4] = VERSION; h[5] = draw; v.setUint32(6, top); v.setUint32(10, width); v.setUint32(14, length); v.setUint16(18, keyLength); h.set(digest, 20)
    return h
}
function readHeader(h) {
    const v = new DataView(h.buffer, h.byteOffset, h.byteLength)
    if (MAGIC.some((m, i) => h[i] !== m) || h[4] !== VERSION) return null
    return { draw: h[5], top: v.getUint32(6), width: v.getUint32(10), length: v.getUint32(14), keyLength: v.getUint16(18), digest: h.slice(20, 52) }
}
const sha256 = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))

// ---------------------------------------------------------------------------------------------------------- making one

/** The rows of the card for a picture `width` wide: 560 at 1500, growing with the width up to 784. */
export const cardHeight = width => Math.round(560 * Math.min(1.4, width / 1500))
/** The size of a picture for a body of n bytes: even width from 1000, height 4/3 to 3/2 of it (3:4 to 2:3), within the limits. */
export function sizeFor(n, draw = 2, card = true) {
    const dots = Math.ceil(n * 8 / (3 * (8 - draw)))
    for (let width = 1000; width <= LIMITS.width; width += 2) {
        const top = card ? cardHeight(width) : 0, rows = Math.max(Math.ceil(dots / width), Math.ceil(width * 4 / 3) - top - 1), height = top + rows + 1
        if (height <= width * 1.5) return width * height <= LIMITS.pixels ? { width, height, top, rows } : refuse('too-big', SAY.tooBig)
    }
    refuse('too-big', SAY.tooBig)
}
/** Lets the page breathe: at most about 30 ms of work at a time, so that 20 MB do not freeze a phone, with no worker. */
function breather(signal) { let last = performance.now(); return async () => { if (performance.now() - last > 30) { await new Promise(ok => setTimeout(ok, 0)); last = performance.now() } signal?.throwIfAborted() } }
/** progress(fraction, from, to): a part of the whole work, for a bar. */
const part = (progress, from, to) => f => progress?.(from + (to - from) * f)

/** The dots of a picture: rgb of width × height, the card in its first rows, the drawing in the top `draw` bits below it.
 *  card: { width, height, rgb } or null; with no width, sizeFor() chooses it, and the card must be made for that width.
 *  art(width, rows) gives paint(y, out): rgb of row y of the part below the card, or no art for plain grey. */
export async function makePixels({ keyPart = '', payload, width = null, draw = 2, card = null, art = null, minRows = 0, signal = null, progress = null }) {      // minRows: a drawing at least this tall. signal: Cancel, at any slice. progress(0 to 1)
    if (![0, 1, 2].includes(draw)) throw new TypeError('draw is 0, 1 or 2')
    if (payload.length > LIMITS.file + 65536) refuse('too-big', SAY.tooBig)
    const key = new TextEncoder().encode(keyPart); if (key.length > LIMITS.keyPart) throw new TypeError('key part too long')
    const body = new Uint8Array(key.length + payload.length); body.set(key); body.set(payload, key.length)
    const size = width ? null : sizeFor(body.length, draw, !!card); width ??= size.width
    if (width < 32) throw new TypeError('a picture is at least 32 dots wide')
    if (card && (card.width !== width || (size && card.height !== size.top))) throw new TypeError('the card is made for the size of the picture: pictureCard({ width: sizeFor(...).width })')
    const top = card ? card.height : 0, rows = Math.max(1, minRows, size ? size.rows : 0, Math.ceil(body.length * 8 / (width * 3 * (8 - draw)))), height = top + rows + 1
    if (width > LIMITS.width || height > LIMITS.height || width * height > LIMITS.pixels) refuse('too-big', SAY.tooBig)
    const rgb = new Uint8Array(width * height * 3), breathe = breather(signal), line = width * 3, drew = part(progress, 0, 0.6), packed = part(progress, 0.6, 0.7)
    if (card) rgb.set(card.rgb, 0)
    const paint = art ? art(width, rows + 1) : null, row = new Uint8Array(line), step = 1 << (8 - draw), most = (1 << draw) - 1, low = step - 1
    for (let Y = 0; Y <= rows; Y++) {
        const o = (top + Y) * line
        if (draw) {
            if (paint) paint(Y, row); else row.fill(160)
            for (let p = 0; p < line; p++) {
                const X = (p / 3) | 0, c = p - X * 3, z = 52.9829189 * ((0.06711056 * (X + c * 37) + 0.00583715 * (Y + c * 17)) % 1) % 1      // dithering, so that two bits look soft
                rgb[o + p] = Math.max(0, Math.min(most, Math.floor((row[p] - step / 2) / step + z))) << (8 - draw)
            }
            const noise = crypto.getRandomValues(row)      // random bits under the drawing, so that no line shows where the file ends. Its length is no secret: the header has it
            for (let p = 0; p < line; p++) rgb[o + p] |= noise[p] & low
        }
        if (Y % 64 === 0) drew(Y / rows); await breathe()
    }
    const unit = 21 * 16384, bits = 8 - draw      // 21 bytes are a whole number of channels for 6, 7 and 8 bits
    for (let at = 0; at < body.length; at += unit) { pack(rgb, top * line + at * 8 / bits, body.subarray(at, at + unit), bits); packed(at / body.length); await breathe() }
    const h = header({ draw, top, width, keyLength: key.length, length: payload.length, digest: await sha256(body) })
    pack(rgb, (height - 1) * line, h, HEAD_BITS)
    return { width, height, rgb }
}

/** The dots as a PNG file: colour type 2 (RGB, no alpha: a quarter smaller), each row with filter 0, deflated by the browser. */
export async function toPng({ width, height, rgb }, { signal = null, progress = null } = {}) {
    const line = width * 3, done = part(progress, 0.7, 1), per = Math.max(1, Math.floor(131072 / (line + 1))), parts = []
    async function* rows() { for (let y = 0; y < height; y += per) { const k = Math.min(per, height - y), piece = new Uint8Array(k * (line + 1)); for (let i = 0; i < k; i++) piece.set(rgb.subarray((y + i) * line, (y + i + 1) * line), i * (line + 1) + 1); yield piece; done(y / height) } }
    await sliced(new CompressionStream('deflate'), rows(), z => parts.push(z), signal)      // in pieces of 128 KB, so that the page can breathe between them
    const ihdr = new Uint8Array(13), iv = new DataView(ihdr.buffer); iv.setUint32(0, width); iv.setUint32(4, height); ihdr.set([8, 2, 0, 0, 0], 8)
    return concat([new Uint8Array(SIG), chunk('IHDR', ihdr), await bigChunk('IDAT', concat(parts)), chunk('IEND', new Uint8Array(0))])
}
/** Sends pieces through a CompressionStream or DecompressionStream one at a time, with a breath between them, and hands each piece
 *  that comes out to take(). If take() throws (too much came out), the stream is stopped and that error comes back. */
async function sliced(stream, pieces, take, signal = null) {
    const writer = stream.writable.getWriter(), reader = stream.readable.getReader(), breathe = breather(signal); let failed = null
    const reading = (async () => { for (;;) { const { done, value } = await reader.read(); if (done) return; take(value) } })()
        .catch(e => { failed ??= e; reader.cancel().catch(() => {}); writer.abort(e).catch(() => {}) })
    try { for await (const piece of pieces) { if (failed) break; await writer.write(piece); await breathe() } if (!failed) await writer.close() } catch (e) { failed ??= e; writer.abort(e).catch(() => {}) }
    await reading; if (failed) throw failed
}
export const makePicture = async options => toPng(await makePixels(options), options)

/** Opens the file in a picture with the encryption that exists: the key part is the key itself (whoever has the picture can open
 *  it: the picture is the key), or a sealed key that `how` opens (a passphrase or a person's key, as send.secret.openKey takes). */
export async function openPicture(send, bytes, how = null) {
    const { keyPart, payload } = await readPicture(bytes)
    let part; try { part = send.link.parseKeyPart(keyPart) } catch { refuse('changed', SAY.changed) }
    try { return await send.openFile(payload, part.key ?? await send.secret.openKey(part.sealedKey, how)) } catch { refuse('wrong-key', SAY.wrongKey) }
}

// ---------------------------------------------------------------------------------------------------------- reading one

/** { keyPart, payload, draw } from the bytes of a picture, or a PictureError with a sentence. Never part of a file. */
export async function readPicture(bytes) {
    const { width, height, rgb } = await pixelsOf(bytes)
    const h = readHeader(unpack(rgb, (height - 1) * width * 3, HEAD, HEAD_BITS))
    if (!h || h.width !== width) refuse('smaller', SAY.smaller)
    if (![0, 1, 2].includes(h.draw) || h.top >= height - 1 || h.keyLength > LIMITS.keyPart || h.length > LIMITS.file + 65536) refuse('changed', SAY.changed)
    const n = h.keyLength + h.length
    if (n > capacity(width, height - 1 - h.top, h.draw)) refuse('changed', SAY.changed)
    const body = new Uint8Array(n), bits = 8 - h.draw, unit = 21 * 16384, breathe = breather()
    for (let at = 0; at < n; at += unit) { body.set(unpack(rgb, h.top * width * 3 + at * 8 / bits, Math.min(unit, n - at), bits), at); await breathe() }
    const sum = await sha256(body)
    if (sum.some((b, i) => b !== h.digest[i])) refuse('changed', SAY.changed)
    return { keyPart: new TextDecoder().decode(body.subarray(0, h.keyLength)), payload: body.slice(h.keyLength), draw: h.draw }
}

/** The dots of a PNG: { width, height, rgb }. Read here, chunk by chunk, with the browser's inflate, and never more than the size says. */
export async function pixelsOf(bytes) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) refuse('jpeg', SAY.jpeg)
    if (bytes.length < 8 + 25 || SIG.some((b, i) => bytes[i] !== b)) refuse('not-png', SAY.notPng)
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let at = 8, ihdr = null, ended = false; const idat = []
    while (at + 8 <= bytes.length) {
        const len = v.getUint32(at), type = String.fromCharCode(...bytes.subarray(at + 4, at + 8))
        if (len > bytes.length - at - 12) refuse('cut', SAY.cut)
        const data = bytes.subarray(at + 8, at + 8 + len)
        if (type === 'IHDR') ihdr = data
        else if (type === 'IDAT') idat.push(data)
        else if (type === 'IEND') { ended = true; break }
        at += 12 + len
    }
    if (!ended) refuse('cut', SAY.cut)
    if (!ihdr || ihdr.length !== 13) refuse('not-png', SAY.notPng)
    const iv = new DataView(ihdr.buffer, ihdr.byteOffset, 13), width = iv.getUint32(0), height = iv.getUint32(4), depth = ihdr[8], type = ihdr[9], interlace = ihdr[12]
    if (width > LIMITS.width || height > LIMITS.height || width * height > LIMITS.pixels) refuse('large', SAY.large)            // before any memory is taken: 12 million dots, about 85 MB for RGBA
    if (width < 32 || height < 2) refuse('smaller', SAY.smaller)
    if (depth !== 8 || (type !== 2 && type !== 6) || interlace !== 0) refuse('smaller', SAY.smaller)
    const bpp = type === 6 ? 4 : 3, stride = width * bpp, expect = height * (1 + stride)
    const raw = await inflate(idat, expect)
    if (raw.length !== expect) refuse('cut', SAY.cut)
    const rgb = new Uint8Array(width * height * 3), line = new Uint8Array(stride), prev = new Uint8Array(stride)
    const breathe = breather()
    for (let y = 0; y < height; y++) {
        const f = raw[y * (1 + stride)], row = raw.subarray(y * (1 + stride) + 1, (y + 1) * (1 + stride))
        for (let i = 0; i < stride; i++) {
            const a = i >= bpp ? line[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0
            line[i] = (row[i] + (f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? paeth(a, b, c) : refuse('changed', SAY.changed))) & 255
        }
        for (let x = 0; x < width; x++) { const o = (y * width + x) * 3; rgb[o] = line[x * bpp]; rgb[o + 1] = line[x * bpp + 1]; rgb[o + 2] = line[x * bpp + 2] }
        prev.set(line); await breathe()
    }
    return { width, height, rgb }
}

/** Inflates the IDAT chunks, and stops as soon as more comes than the size of the picture allows: a hostile picture takes no more. */
async function inflate(parts, most) {
    const out = new Uint8Array(most); let got = 0
    async function* pieces() { for (const part of parts) for (let at = 0; at < part.length; at += 131072) yield part.subarray(at, at + 131072) }
    try { await sliced(new DecompressionStream('deflate'), pieces(), value => { if (got + value.length > most) refuse('changed', SAY.changed); out.set(value, got); got += value.length }) }
    catch (e) { if (e instanceof PictureError) throw e; refuse('cut', SAY.cut) }
    return out.subarray(0, got)
}

// ---------------------------------------------------------------------------------------------------------- PNG pieces

const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const more = (c, bytes) => { for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return c }
const crc = bytes => (more(0xffffffff, bytes) ^ 0xffffffff) >>> 0
/** The same as chunk(), for a large chunk: its CRC is worked out a megabyte at a time, with a breath between. */
async function bigChunk(type, data) {
    const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer), breathe = breather(); let c = 0xffffffff
    v.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i); out.set(data, 8)
    for (let at = 4; at < 8 + data.length; at += 1048576) { c = more(c, out.subarray(at, Math.min(8 + data.length, at + 1048576))); await breathe() }
    v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0); return out
}
function chunk(type, data) {
    const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer)
    v.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i); out.set(data, 8); v.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)))
    return out
}
function concat(parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
