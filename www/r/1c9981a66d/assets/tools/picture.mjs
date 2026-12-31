/* tools/picture.mjs, with its comments: website/assets/tools/picture.mjs of github.com/SGit-AI/SGit-AI__Website__Send */

export const LIMITS = { bytes: 50e6, files: 100, all: 500e6, easy: 25e6, source: 50e6, side: 16384, dots: 16777216, wait: 20000 }
export class Trouble extends Error { constructor(code) { super(`The picture does not go on: ${code}.`); this.name = 'Trouble'; this.code = code } }
const no = code => { throw new Trouble(code) }
export const TYPES = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n))
export function head(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.length)
    try {
        if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') {
            let moves = false, clear = [4, 6].includes(b[25])
            for (let at = 8; at + 12 <= b.length; at += 12 + v.getUint32(at)) { const t = ascii(b, at + 4, 4); if (t === 'acTL') moves = true; if (t === 'tRNS') clear = true; if (t === 'IDAT') break }
            return { kind: 'png', width: v.getUint32(16), height: v.getUint32(20), moves, clear }
        }
        if (b[0] === 0xff && b[1] === 0xd8) {
            for (let at = 2; at + 9 < b.length;) {
                if (b[at] !== 0xff) no('damaged')
                const m = b[at + 1]; if (m === 0xff) { at++; continue }
                if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { kind: 'jpeg', width: v.getUint16(at + 7), height: v.getUint16(at + 5), moves: false, clear: false }
                if (m === 0xda || m === 0xd9) break
                at += 2 + v.getUint16(at + 2)
            }
            no('damaged')
        }
        if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') {
            const t = ascii(b, 12, 4), kind = 'webp'
            if (t === 'VP8X') return { kind, width: 1 + (v.getUint32(24, true) & 0xffffff), height: 1 + (v.getUint32(27, true) & 0xffffff), moves: !!(b[20] & 2), clear: !!(b[20] & 16) }
            if (t === 'VP8L') { const n = v.getUint32(21, true); return { kind, width: 1 + (n & 0x3fff), height: 1 + (n >>> 14 & 0x3fff), moves: false, clear: !!(n >>> 28 & 1) } }
            if (t === 'VP8 ') return { kind, width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff, moves: false, clear: false }
            no('damaged')
        }
        if (/^GIF8[79]a$/.test(ascii(b, 0, 6))) {
            let at = 13 + (b[10] & 128 ? 3 << (b[10] & 7) + 1 : 0), images = 0, clear = false
            const blocks = () => { while (b[at]) at += 1 + b[at]; at++ }
            while (at < b.length && b[at] !== 0x3b && images < 2) {
                if (b[at] === 0x21) { if (b[at + 1] === 0xf9 && b[at + 3] & 1) clear = true; at += 2; blocks() }
                else if (b[at] === 0x2c) { images++; at += 11 + (b[at + 9] & 128 ? 3 << (b[at + 9] & 7) + 1 : 0); blocks() } else no('damaged')
            }
            return { kind: 'gif', width: v.getUint16(6, true), height: v.getUint16(8, true), moves: images > 1, clear }
        }
    } catch (e) { if (e instanceof Trouble) throw e; no('damaged') }
    no('kind')
}

const fits = (w, h, dots = LIMITS.dots) => w <= LIMITS.side && h <= LIMITS.side && w * h <= dots
export function room(w, h) { const by = Math.sqrt(LIMITS.dots / (w * h)); return by >= 1 ? [w, h] : [Math.max(1, Math.floor(w * by)), Math.max(1, Math.floor(h * by))] }
export async function open(file, decode = b => createImageBitmap(b, { imageOrientation: 'from-image' }), agreed = false) {
    if (file.size > LIMITS.bytes) no('large')
    const h = head(new Uint8Array(await file.arrayBuffer())); if (!(h.width > 0 && h.height > 0)) no('damaged'); if (!fits(h.width, h.height, LIMITS.source)) no('dots'); if (h.width * h.height > LIMITS.easy && !agreed) no('ask')
    let clock, late = false; const work = decode(new Blob([file], { type: TYPES[h.kind] ?? 'image/gif' })); work.then(p => { if (late) p.close() }, () => {})
    const source = await Promise.race([work, new Promise((_, end) => { clock = setTimeout(() => { late = true; end(new Trouble('slow')) }, LIMITS.wait) })]).catch(e => no(e instanceof Trouble ? e.code : h.width * h.height > LIMITS.dots ? 'room' : 'damaged')).finally(() => clearTimeout(clock))
    const { width, height } = source; if (!(width === h.width && height === h.height || width === h.height && height === h.width)) { source.close(); no('damaged') }
    return { ...h, width, height, bytes: file.size, source, close: () => source.close() }
}

const whole = n => Number.isInteger(n), number = n => typeof n === 'number' && Number.isFinite(n), COLOUR = /^#[0-9a-f]{6}$/i
export function checked(pic, { crop = { x: 0, y: 0, width: pic.width, height: pic.height }, turn = 0, width, height, covers = [], words = [] } = {}) {
    if (![crop.x, crop.y, crop.width, crop.height].every(whole) || crop.x < 0 || crop.y < 0 || crop.width < 1 || crop.height < 1 || crop.x + crop.width > pic.width || crop.y + crop.height > pic.height) no('edit')
    if (![0, 1, 2, 3].includes(turn) || (width === undefined) !== (height === undefined)) no('edit')
    const [w, h] = turn % 2 ? [crop.height, crop.width] : [crop.width, crop.height]; if (width === undefined) [width, height] = room(w, h)
    if (!whole(width) || !whole(height) || width < 1 || height < 1 || width > w || height > h || !fits(width, height)) no('edit')
    if (covers.length > 500 || words.length > 100) no('edit')
    for (const c of covers) if (![c.x, c.y, c.width, c.height].every(number) || c.width <= 0 || c.height <= 0 || !COLOUR.test(c.colour ?? '#000000')) no('edit')
    for (const t of words) if (typeof t.text !== 'string' || t.text.length > 2000 || ![t.x, t.y, t.size].every(number) || t.size <= 0 || t.size > LIMITS.side || !COLOUR.test(t.colour ?? '#000000')) no('edit')
    return { crop, turn, width, height, covers, words, w, h }
}

function draw(pic, edit, white) {
    const { crop: c, turn, width, height, covers, words, w, h } = checked(pic, edit), canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
    const x = canvas.getContext('2d'); if (!x) no('canvas')
    for (const [px, py] of [[0, 0], [width - 1, height - 1]]) { x.fillStyle = '#ff8040'; x.fillRect(px, py, 1, 1); const [r, g, b, a] = x.getImageData(px, py, 1, 1).data; if (a !== 255 || Math.abs(r - 255) + Math.abs(g - 128) + Math.abs(b - 64) > 12) { canvas.width = 0; no('canvas') } }
    x.clearRect(0, 0, width, height); if (white) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, width, height) }
    const sx = width / w, sy = height / h, moved = sx !== 1 || sy !== 1
    const at = (px, py) => { const u = px - c.x, v = py - c.y, [a, b] = [[u, v], [c.height - v, u], [c.width - u, c.height - v], [v, c.width - u]][turn]; return [a * sx, b * sy] }
    const [ox, oy] = at(c.x, c.y), [ux, uy] = at(c.x + 1, c.y), [vx, vy] = at(c.x, c.y + 1)
    x.imageSmoothingEnabled = moved; x.imageSmoothingQuality = 'high'; x.setTransform(ux - ox, uy - oy, vx - ox, vy - oy, ox, oy)
    x.drawImage(pic.source, c.x, c.y, c.width, c.height, 0, 0, c.width, c.height); x.setTransform(1, 0, 0, 1, 0, 0)
    const more = moved ? 2 : 1
    for (const r of covers) {
        const [ax, ay] = at(r.x, r.y), [bx, by] = at(r.x + r.width, r.y + r.height), l = Math.floor(Math.min(ax, bx)) - more, t = Math.floor(Math.min(ay, by)) - more
        x.fillStyle = r.colour ?? '#000000'; x.fillRect(l, t, Math.ceil(Math.max(ax, bx)) + more - l, Math.ceil(Math.max(ay, by)) + more - t)
    }
    x.textBaseline = 'top'
    for (const t of words) { const [px, py] = at(t.x, t.y), size = t.size * Math.min(sx, sy); x.font = `${t.bold ? 'bold ' : ''}${size}px system-ui, sans-serif`; x.fillStyle = t.colour ?? '#000000'; t.text.split('\n').forEach((line, i) => x.fillText(line, px, py + i * size * 1.2)) }
    return canvas
}

export const usual = pic => TYPES[pic.kind] ?? TYPES.png
export async function make(pic, edit = {}, { type = usual(pic), quality = 0.9 } = {}) {
    if (pic.moves) no('moves'); if (!Object.values(TYPES).includes(type) || !(quality > 0 && quality <= 1)) no('format')
    const canvas = draw(pic, edit, type === TYPES.jpeg), { width, height } = canvas
    try {
        const blob = await new Promise(ok => canvas.toBlob(ok, type, quality)); if (!blob?.size) no('canvas'); if (blob.type !== type) no('format')
        return { blob, width, height }
    } finally { canvas.width = canvas.height = 0 }
}

export async function smaller(pic, edit = {}, { most = pic.bytes - 1, type = usual(pic) } = {}) {
    if (!(most > 0)) no('edit')
    const full = checked(pic, edit), goal = Math.min(most, pic.bytes - 1), asked = most < pic.bytes - 1, miss = () => no(asked ? 'most' : 'not-smaller'); let got
    for (const quality of type === TYPES.png ? [1] : [0.85, 0.75, 0.65, 0.55]) if ((got = await make(pic, edit, { type, quality })).blob.size <= goal) return got
    if (!asked) miss()
    for (let i = 0, by = 1; i < 10; i++) {
        by *= Math.min(0.9, 0.97 * Math.sqrt(goal / got.blob.size)); const width = Math.round(full.width * by), height = Math.round(full.height * by); if (width < 16 || height < 16) break
        if ((got = await make(pic, { ...edit, width, height }, { type, quality: 0.65 })).blob.size <= goal) return got
    }
    miss()
}
