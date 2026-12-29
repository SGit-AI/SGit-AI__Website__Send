/* webp.mjs: reads a WebP, for send.mjs and letters.mjs: one still picture of the kind with loss, as chats make it. Nothing else: no kind without loss, no alpha, no animation.
 *
 *   webp(bytes) -> { width, height, data }, data as RGBA; or a WebpError, with one of the sentences in SAY and nothing from the picture
 *
 * A port of the decoder of the Go project, golang.org/x/image v0.49.0, packages vp8 and webp (BSD 3-Clause, LICENSE beside this file). The numbers in brackets are the sections of RFC 6386.
 * Where it differs from the Go code:
 *   - sizes are checked before any memory is taken: LIMITS. The container is read here, chunk by chunk, with at most 16 of them, and what is not the picture is stepped over and never read;
 *   - the reader of bits gives zeros after the end of its part and never reads outside it; a picture where that happened is refused as a whole;
 *   - the ten ways to guess a 4 x 4 block are a table (GUESS) and not ten functions;
 *   - from the colours of video to RGB as libwebp does it, with its smooth upsampling (dsp/upsampling.c, dsp/yuv.h), so that the dots are those of a browser.
 * A known difference from libwebp: in a damaged file numbers can go over 16 bits before they become dots. There some dots are other ones than libwebp gives. A maker of pictures writes no such numbers. */
import { AC, DC, MODES, TOKENS, UPDATE } from './tables.mjs'

export const LIMITS = { side: 16384, dots: 40e6, chunks: 16 }
export const SAY = {
    damaged: 'This WebP is damaged or cut off. Ask for it again, as a file.',
    large: 'This picture is too large.',
    lossless: 'This is a WebP of the kind without loss, and this program does not read that kind. Open it on send.sgit.ai/open/, or save it as a PNG.',
    alpha: 'This is a WebP with transparent parts, and this program does not read that kind. Open it on send.sgit.ai/open/, or save it as a PNG.',
    animated: 'This is a WebP that moves, and a picture of ours never does.',
}
export class WebpError extends Error { constructor(code) { super(SAY[code]); this.name = 'WebpError'; this.code = code } }
const refuse = code => { throw new WebpError(code) }

/* ---- the container: RIFF, and in it chunks of a name of four letters, a size, and that many bytes */
/** The bytes of the one VP8 chunk, and the size that VP8X says, if there is one. */
function picture(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.length), name = at => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]); if (b.length < 20 || name(0) !== 'RIFF' || name(8) !== 'WEBP') refuse('damaged')
    const end = 8 + v.getUint32(4, true); if (end > b.length || end < 20) refuse('damaged'); let found = null, canvas = null
    for (let at = 12, n = 0; at < end; n++) {
        if (n === LIMITS.chunks || at + 8 > end) refuse('damaged'); const kind = name(at), size = v.getUint32(at + 4, true), from = at + 8; if (size > end - from) refuse('damaged')
        if (kind === 'VP8X') { if (n || size !== 10) refuse('damaged'); if (b[from] & 0x02) refuse('animated'); if (b[from] & 0x10) refuse('alpha'); canvas = [1 + (v.getUint32(from + 4, true) & 0xffffff), 1 + (v.getUint32(from + 6, true) >>> 8)] }
        else if (kind === 'VP8L') refuse('lossless'); else if (kind === 'ALPH') refuse('alpha'); else if (kind === 'ANIM' || kind === 'ANMF') refuse('animated')
        else if (kind === 'VP8 ') { if (found || n && !canvas) refuse('damaged'); found = b.subarray(from, from + size) }
        else if (!n) refuse('damaged')          // the first chunk is the picture, or VP8X. All other names, as ICCP and EXIF, are stepped over
        at = from + size + (size & 1)
    }
    return found ? { part: found, canvas } : refuse('damaged')
}

/* ---- the reader of bits [7]: each bit comes with the chance, of 256, that it is a zero */
class Bits {
    constructor(b) { this.b = b; this.at = 0; this.range = 255; this.value = 0; this.have = 0; this.over = false }          // value: `have` bits below the top eight
    bit(chance) {
        if (this.have < 8) { let x = 0; if (this.at < this.b.length) x = this.b[this.at++]; else this.over = true; this.value |= x << 8 - this.have; this.have += 8 }          // [7.3]: after the end, zeros
        const split = 1 + ((this.range - 1) * chance >> 8), one = this.value >= split << 8
        if (one) { this.range -= split; this.value -= split << 8 } else this.range = split
        const shift = Math.clz32(this.range) - 24; if (shift > 0) { this.range <<= shift; this.value <<= shift; this.have -= shift } return one ? 1 : 0
    }
    number(n, chance = 128) { let x = 0; while (n-- > 0) x = x << 1 | this.bit(chance); return x }
    signed(n) { const x = this.number(n); return this.bit(128) ? -x : x }
    maybe(n) { return this.bit(128) ? this.signed(n) : 0 }
}

/* ---- guessing a block from its neighbours [12] */
const [DCP, TM, VE, HE, RD, VR, LD, VL, HD, HU] = Array(10).keys()
/** For the ways VE to HU: 16 dots, each made of the 15 neighbours in EDGE: n is (E[n-1] + 2 E[n] + E[n+1] + 2) >> 2, and 16 + n is (E[n] + E[n+1] + 1) >> 1.
 *  E: the left column from the bottom to the top (1 to 4, and 0 is 1 again), the corner (5), and the row above from left to right (6 to 13, and 14 is 13 again). */
const h = 16, GUESS = {
    [VE]: [6, 7, 8, 9, 6, 7, 8, 9, 6, 7, 8, 9, 6, 7, 8, 9], [HE]: [4, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 1, 1, 1, 1], [RD]: [5, 6, 7, 8, 4, 5, 6, 7, 3, 4, 5, 6, 2, 3, 4, 5], [LD]: [7, 8, 9, 10, 8, 9, 10, 11, 9, 10, 11, 12, 10, 11, 12, 13],
    [VR]: [h + 5, h + 6, h + 7, h + 8, 5, 6, 7, 8, 4, h + 5, h + 6, h + 7, 3, 5, 6, 7], [VL]: [h + 6, h + 7, h + 8, h + 9, 7, 8, 9, 10, h + 7, h + 8, h + 9, 11, 8, 9, 10, 12],
    [HD]: [h + 4, 5, 6, 7, h + 3, 4, h + 4, 5, h + 2, 3, h + 3, 4, h + 1, 2, h + 2, 3], [HU]: [h + 3, 3, h + 2, 2, h + 2, 2, h + 1, 1, h + 1, 1, h, h, h, h, h, h] }
/** The work place: 26 rows of 32. Luma stands at row 1, column 8, with the row above it and the column to its left; blue at row 18, column 8, and red at row 18, column 24, in the same way. */
const WIDE = 32, Y0 = 1 * WIDE + 8, U0 = 18 * WIDE + 8, V0 = 18 * WIDE + 24
const byte = x => x < 0 ? 0 : x > 255 ? 255 : x
const E = new Uint8Array(15)
function guess4(w, at, how) {
    if (how === DCP) { let sum = 4; for (let i = 0; i < 4; i++) sum += w[at - WIDE + i] + w[at - 1 + i * WIDE]; for (let y = 0; y < 4; y++) w.fill(sum >> 3, at + y * WIDE, at + y * WIDE + 4); return }
    if (how === TM) return motion(w, at, 4)
    for (let i = 0; i < 4; i++) E[4 - i] = w[at - 1 + i * WIDE]; E[0] = E[1]; for (let i = 0; i < 9; i++) E[5 + i] = w[at - WIDE - 1 + i]; E[14] = E[13]
    const g = GUESS[how]; for (let i = 0; i < 16; i++) { const n = g[i]; w[at + (i >> 2) * WIDE + (i & 3)] = n < h ? E[n - 1] + 2 * E[n] + E[n + 1] + 2 >> 2 : E[n - h] + E[n - h + 1] + 1 >> 1 }
}
function motion(w, at, n) { const corner = w[at - WIDE - 1]; for (let y = 0; y < n; y++) { const left = w[at + y * WIDE - 1] - corner; for (let x = 0; x < n; x++) w[at + y * WIDE + x] = byte(left + w[at - WIDE + x]) } }
/** A block of 16 or 8. left, top: is there a neighbour? Without one DC takes the other, or 128. */
function guess(w, at, n, how, left, top) {
    if (how === TM) return motion(w, at, n)
    if (how === VE) { for (let y = 0; y < n; y++) w.copyWithin(at + y * WIDE, at - WIDE, at - WIDE + n); return } if (how === HE) { for (let y = 0; y < n; y++) w.fill(w[at + y * WIDE - 1], at + y * WIDE, at + y * WIDE + n); return }
    let sum = 0; const k = n === 16 ? 4 : 3; if (top) for (let i = 0; i < n; i++) sum += w[at - WIDE + i]; if (left) for (let i = 0; i < n; i++) sum += w[at + i * WIDE - 1]
    const all = left && top ? sum + n >> k + 1 : left || top ? sum + (n >> 1) >> k : 128; for (let y = 0; y < n; y++) w.fill(all, at + y * WIDE, at + y * WIDE + n)
}

/* ---- from coefficients to dots [14] */
const C1 = 85627, C2 = 35468, mul = (a, b) => Math.floor(a * b / 65536), M = new Int32Array(16)          // more than 32 bits for a moment, so no >>
function add4(w, at, c, from) {
    for (let i = 0; i < 4; i++) {
        const a = c[from + i] + c[from + 8 + i], b = c[from + i] - c[from + 8 + i], p = c[from + 4 + i], q = c[from + 12 + i], r = mul(p, C2) - mul(q, C1), d = mul(p, C1) + mul(q, C2)
        M[i * 4] = a + d; M[i * 4 + 1] = b + r; M[i * 4 + 2] = b - r; M[i * 4 + 3] = a - d
    }
    for (let j = 0; j < 4; j++, at += WIDE) {
        const dc = M[j] + 4, a = dc + M[8 + j], b = dc - M[8 + j], r = mul(M[4 + j], C2) - mul(M[12 + j], C1), d = mul(M[4 + j], C1) + mul(M[12 + j], C2)
        w[at] = byte(w[at] + (a + d >> 3)); w[at + 1] = byte(w[at + 1] + (b + r >> 3)); w[at + 2] = byte(w[at + 2] + (b - r >> 3)); w[at + 3] = byte(w[at + 3] + (a - d >> 3))
    }
}
/** The 16 coefficients at 384 are the DC of each block of the luma [14.3]. */
function spread(c) {
    for (let i = 0; i < 4; i++) { const a = c[384 + i] + c[396 + i], b = c[388 + i] + c[392 + i], d = c[388 + i] - c[392 + i], e = c[384 + i] - c[396 + i]; M[i] = a + b; M[8 + i] = a - b; M[4 + i] = e + d; M[12 + i] = e - d }
    for (let i = 0; i < 4; i++) { const dc = M[i * 4] + 3, a = dc + M[i * 4 + 3], b = M[i * 4 + 1] + M[i * 4 + 2], d = M[i * 4 + 1] - M[i * 4 + 2], e = dc - M[i * 4 + 3], o = i * 64; c[o] = a + b >> 3; c[o + 16] = e + d >> 3; c[o + 32] = a - b >> 3; c[o + 48] = e - d >> 3 }
}

/* ---- the coefficients [13] */
const BANDS = [0, 1, 2, 3, 6, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 7, 0], ZIGZAG = [0, 1, 4, 8, 5, 2, 3, 6, 9, 12, 13, 10, 7, 11, 14, 15], LONG = [[173, 148, 140], [176, 155, 140, 135], [180, 157, 141, 134, 130], [254, 254, 243, 230, 196, 177, 153, 140, 133, 130, 129]]
/** One block of 16. plane, context: which chances. Gives 1 when there was any token but the end. */
function tokens(r, chances, plane, context, dc, ac, first, c, from) {
    const P = (n, k) => ((plane * 8 + BANDS[n]) * 3 + k) * 11; let n = first, p = P(n, context); if (!r.bit(chances[p])) return 0
    while (n < 16) {
        n++; if (!r.bit(chances[p + 1])) { p = P(n, 0); continue } let v
        if (!r.bit(chances[p + 2])) { v = 1; p = P(n, 1) } else {
            if (!r.bit(chances[p + 3])) v = r.bit(chances[p + 4]) ? 3 + r.bit(chances[p + 5]) : 2
            else if (!r.bit(chances[p + 6])) v = r.bit(chances[p + 7]) ? 7 + 2 * r.bit(165) + r.bit(145) : 5 + r.bit(159)
            else { const b1 = r.bit(chances[p + 8]), cat = 2 * b1 + r.bit(chances[p + 9 + b1]); v = 0; for (const x of LONG[cat]) v = 2 * v + r.bit(x); v += 3 + (8 << cat) }
            p = P(n, 2)
        }
        const z = ZIGZAG[n - 1]; v *= z ? ac : dc; c[from + z] = r.bit(128) ? -v : v; if (n === 16 || !r.bit(chances[p])) return 1
    }
    return 1
}

/* ---- the filter over the edges of the blocks [15] */
const small = x => x < -16 ? -16 : x > 15 ? 15 : x, sbyte = x => x < -128 ? -128 : x > 127 ? 127 : x, abs = Math.abs
function filter2(p, level, at, next, over) {
    for (let n = 0; n < 16; n++, at += next) { const p1 = p[at - 2 * over], p0 = p[at - over], q0 = p[at], q1 = p[at + over]; if (2 * abs(p0 - q0) + (abs(p1 - q1) >> 1) > level) continue; const a = 3 * (q0 - p0) + sbyte(p1 - q1); p[at - over] = byte(p0 + small(a + 3 >> 3)); p[at] = byte(q0 - small(a + 4 >> 3)) }
}
function filter(p, n, level, inside, sharp, at, next, over, inner) {
    for (; n > 0; n--, at += next) {
        const p3 = p[at - 4 * over], p2 = p[at - 3 * over], p1 = p[at - 2 * over], p0 = p[at - over], q0 = p[at], q1 = p[at + over], q2 = p[at + 2 * over], q3 = p[at + 3 * over]
        if (2 * abs(p0 - q0) + (abs(p1 - q1) >> 1) > level || abs(p3 - p2) > inside || abs(p2 - p1) > inside || abs(p1 - p0) > inside || abs(q1 - q0) > inside || abs(q2 - q1) > inside || abs(q3 - q2) > inside) continue
        if (abs(p1 - p0) > sharp || abs(q1 - q0) > sharp) { const a = 3 * (q0 - p0) + sbyte(p1 - q1); p[at - over] = byte(p0 + small(a + 3 >> 3)); p[at] = byte(q0 - small(a + 4 >> 3)) }
        else if (inner) { const a = 3 * (q0 - p0), a1 = small(a + 4 >> 3), a2 = small(a + 3 >> 3), a3 = a1 + 1 >> 1; p[at - 2 * over] = byte(p1 + a3); p[at - over] = byte(p0 + a2); p[at] = byte(q0 - a1); p[at + over] = byte(q1 - a3) }
        else { const a = sbyte(3 * (q0 - p0) + sbyte(p1 - q1)), a1 = 27 * a + 63 >> 7, a2 = 18 * a + 63 >> 7, a3 = 9 * a + 63 >> 7; p[at - 3 * over] = byte(p2 + a3); p[at - 2 * over] = byte(p1 + a2); p[at - over] = byte(p0 + a1); p[at] = byte(q0 - a1); p[at + over] = byte(q1 - a2); p[at + 2 * over] = byte(q2 - a3) }
    }
}
/** How strong, for a segment and for a block of 4 x 4 guesses or not: { level, inside, sharp }. */
function strength(level, sharpness) {
    if (level <= 0) return { level: 0 }; level = Math.min(level, 63); let inside = sharpness > 4 ? level >> 2 : sharpness > 0 ? level >> 1 : level; if (sharpness > 0) inside = Math.min(inside, 9 - sharpness); inside = Math.max(inside, 1)
    return { level: 2 * level + inside, inside, sharp: level < 15 ? 0 : level < 40 ? 1 : 2 }
}
function smooth(f, simple) {
    const { Y, U, V, mbw, mbh, how, sides } = f, s = mbw * 16, t = mbw * 8
    for (let my = 0; my < mbh; my++) for (let mx = 0; mx < mbw; mx++) {
        const m = my * mbw + mx, { level: l, inside: i, sharp: k } = how[m], inner = sides[m], y = (my * s + mx) * 16, c = (my * t + mx) * 8; if (!l) continue
        if (simple) { if (mx) filter2(Y, l + 4, y, s, 1); if (inner) for (let e = 4; e < 16; e += 4) filter2(Y, l, y + e, s, 1); if (my) filter2(Y, l + 4, y, 1, s); if (inner) for (let e = 4; e < 16; e += 4) filter2(Y, l, y + e * s, 1, s); continue }
        if (mx) { filter(Y, 16, l + 4, i, k, y, s, 1, false); filter(U, 8, l + 4, i, k, c, t, 1, false); filter(V, 8, l + 4, i, k, c, t, 1, false) }
        if (inner) { for (let e = 4; e < 16; e += 4) filter(Y, 16, l, i, k, y + e, s, 1, true); filter(U, 8, l, i, k, c + 4, t, 1, true); filter(V, 8, l, i, k, c + 4, t, 1, true) }
        if (my) { filter(Y, 16, l + 4, i, k, y, 1, s, false); filter(U, 8, l + 4, i, k, c, 1, t, false); filter(V, 8, l + 4, i, k, c, 1, t, false) }
        if (inner) { for (let e = 4; e < 16; e += 4) filter(Y, 16, l, i, k, y + e * s, 1, s, true); filter(U, 8, l, i, k, c + 4 * t, 1, t, true); filter(V, 8, l, i, k, c + 4 * t, 1, t, true) }
    }
}

/* ---- the frame [9, 19.2] */
function frame(b, canvas) {
    if (b.length < 10) refuse('damaged'); const tag = b[0] | b[1] << 8 | b[2] << 16, first = tag >> 5; if (tag & 1 || (tag >> 1 & 7) > 3 || !(tag & 16) || b[3] !== 0x9d || b[4] !== 1 || b[5] !== 0x2a) refuse('damaged')          // not a whole picture of its own, of a later kind, or not to be shown
    const width = (b[7] & 0x3f) << 8 | b[6], height = (b[9] & 0x3f) << 8 | b[8]; if (!width || !height || canvas && (canvas[0] !== width || canvas[1] !== height)) refuse('damaged'); if (width > LIMITS.side || height > LIMITS.side || width * height > LIMITS.dots) refuse('large')
    if (first > b.length - 10) refuse('damaged'); const r = new Bits(b.subarray(10, 10 + first)), four = f => Array.from({ length: 4 }, f); r.number(2)          // the colours and the clamping: nothing here needs them
    // segments [9.3], the filter [9.6]
    const segments = r.bit(128), map = segments && r.bit(128), given = segments && r.bit(128); let whole = 1, q = four(() => 0), lf = four(() => 0), tree = [255, 255, 255]; if (given) { whole = r.bit(128); q = four(() => r.maybe(7)); lf = four(() => r.maybe(6)) } if (map) tree = tree.map(() => r.bit(128) ? r.number(8) : 255)
    const simple = r.bit(128), level = r.number(6), sharpness = r.number(3); let ref = 0, mode = 0; if (r.bit(128) && r.bit(128)) { [ref] = four(() => r.maybe(6)); [mode] = four(() => r.maybe(6)) }          // of these eight a picture alone uses two
    // the other parts [9.5]: 1, 2, 4 or 8 of them, the sizes of all but the last in three bytes each
    const parts = 1 << r.number(2), data = []; let at = 10 + first + 3 * (parts - 1); if (at > b.length) refuse('damaged')
    for (let i = 0; i < parts; i++) { const s = 10 + first + 3 * i, size = i < parts - 1 ? b[s] | b[s + 1] << 8 | b[s + 2] << 16 : b.length - at; if (size > b.length - at) refuse('damaged'); data.push(new Bits(b.subarray(at, at + size))); at += size }
    // the numbers to multiply by [9.6, 14.1]
    const base = r.number(7), [y1, y2, y2a, uv, uva] = Array.from({ length: 5 }, () => r.maybe(4)), pick = (t, x, most = 127) => t[Math.max(0, Math.min(most, x))]
    const quant = q.map(x => { const k = !segments ? base : whole ? x : base + x; return [pick(DC, k + y1), pick(AC, k), 2 * pick(DC, k + y2), Math.max(8, Math.trunc(pick(AC, k + y2a) * 155 / 100)), pick(DC, k + uv, 117), pick(AC, k + uva)] })
    const power = lf.map(x => { const l = !segments ? level : whole ? x : level + x; return [strength(l + ref, sharpness), strength(l + ref + mode, sharpness)] })
    r.bit(128); const chances = TOKENS.slice(); for (let i = 0; i < chances.length; i++) if (r.bit(UPDATE[i])) chances[i] = r.number(8)
    const skips = r.bit(128), skip = skips ? r.number(8) : 0; if (r.over) refuse('damaged')
    // the picture, a block of 16 x 16 at a time. Memory: 1.5 bytes a dot, and a little for each block
    const mbw = width + 15 >> 4, mbh = height + 15 >> 4, s = mbw * 16, t = mbw * 8, f = { width, height, mbw, mbh, Y: new Uint8Array(s * mbh * 16), U: new Uint8Array(t * mbh * 8), V: new Uint8Array(t * mbh * 8), how: new Array(mbw * mbh), sides: new Uint8Array(mbw * mbh) }
    const w = new Uint8Array(26 * WIDE), c = new Int16Array(400), modes = new Uint8Array(16), upMode = new Uint8Array(mbw * 4), leftMode = new Uint8Array(4), up = new Uint8Array(mbw * 9), left = new Uint8Array(9); let segment = 0          // up, left: was there anything in the block beside: 4 luma, 2 blue, 2 red, and the block of DCs
    for (let my = 0; my < mbh; my++) {
        const d = data[my & parts - 1]; leftMode.fill(DCP); left.fill(0)
        for (let mx = 0; mx < mbw; mx++) {
            if (map) segment = r.bit(tree[0]) ? 2 + r.bit(tree[2]) : r.bit(tree[1]); const empty = skips && r.bit(skip), one = r.bit(145), U4 = mx * 4, U9 = mx * 9; let y16 = DCP
            if (one) { y16 = r.bit(156) ? r.bit(128) ? TM : HE : r.bit(163) ? VE : DCP; upMode.fill(y16, U4, U4 + 4); leftMode.fill(y16) }
            else for (let i = 0; i < 16; i++) { const o = (upMode[U4 + (i & 3)] * 10 + leftMode[i >> 2]) * 9, p = k => r.bit(MODES[o + k]); modes[i] = upMode[U4 + (i & 3)] = leftMode[i >> 2] = !p(0) ? DCP : !p(1) ? TM : !p(2) ? VE : !p(3) ? !p(4) ? HE : !p(5) ? RD : VR : !p(6) ? LD : !p(7) ? VL : !p(8) ? HD : HU }
            const uvMode = !r.bit(142) ? DCP : !r.bit(114) ? VE : !r.bit(183) ? HE : TM, [ydc, yac, ddc, dac, udc, uac] = quant[segment]; let full = 0; c.fill(0)          // full: a bit for each of the 24 blocks that has anything
            if (empty) { left.fill(0, 0, 8); up.fill(0, U9, U9 + 8); if (one) left[8] = up[U9 + 8] = 0 }
            else {
                if (one) { left[8] = up[U9 + 8] = tokens(d, chances, 1, left[8] + up[U9 + 8], ddc, dac, 0, c, 384); spread(c) }
                for (let i = 0; i < 24; i++) { const luma = i < 16, L = luma ? i >> 2 : 4 + (i - 16 >> 1), T = U9 + (luma ? i & 3 : 4 + (i - 16 >> 2) * 2 + (i & 1)), z = tokens(d, chances, luma ? one ? 0 : 3 : 2, left[L] + up[T], luma ? ydc : udc, luma ? yac : uac, luma && one ? 1 : 0, c, i * 16); left[L] = up[T] = z; if (z || c[i * 16]) full |= 1 << i }
            }
            // the neighbours: 129 to the left of the picture, 127 above it
            for (let y = 0; y < 26; y++) { const o = y * WIDE; if (mx) { w[o + 7] = w[o + (y < 17 ? 23 : 15)]; if (y > 16) w[o + 23] = w[o + 31] } else { w[o + 7] = 129; if (y > 16) w[o + 23] = 129 } }
            if (my) { const a = (my * 16 - 1) * s + mx * 16, e = (my * 8 - 1) * t + mx * 8; for (let i = 0; i < 16; i++) w[8 + i] = f.Y[a + i]; for (let i = 16; i < 20; i++) w[8 + i] = f.Y[mx === mbw - 1 ? a + 15 : a + i]; for (let i = 0; i < 8; i++) { w[17 * WIDE + 8 + i] = f.U[e + i]; w[17 * WIDE + 24 + i] = f.V[e + i] } }
            else { w.fill(127, 7, 28); w.fill(127, 17 * WIDE + 7, 17 * WIDE + 16); w.fill(127, 17 * WIDE + 23, 17 * WIDE + 32) }
            for (let y = 4; y < 16; y += 4) w.copyWithin(y * WIDE + 24, 24, 28)
            if (one) guess(w, Y0, 16, y16, mx > 0, my > 0); for (let i = 0; i < 16; i++) { const o = Y0 + (i >> 2) * 4 * WIDE + (i & 3) * 4; if (!one) guess4(w, o, modes[i]); if (full >> i & 1) add4(w, o, c, i * 16) }
            for (const [o, from] of [[U0, 16], [V0, 20]]) { guess(w, o, 8, uvMode, mx > 0, my > 0); for (let i = 0; i < 4; i++) if (full >> from + i & 1) add4(w, o + (i >> 1) * 4 * WIDE + (i & 1) * 4, c, (from + i) * 16) }
            for (let y = 0; y < 16; y++) f.Y.set(w.subarray(Y0 + y * WIDE, Y0 + y * WIDE + 16), (my * 16 + y) * s + mx * 16); for (let y = 0; y < 8; y++) { const o = (my * 8 + y) * t + mx * 8; f.U.set(w.subarray(U0 + y * WIDE, U0 + y * WIDE + 8), o); f.V.set(w.subarray(V0 + y * WIDE, V0 + y * WIDE + 8), o) }
            f.how[my * mbw + mx] = power[segment][one ? 0 : 1]; f.sides[my * mbw + mx] = !one || full ? 1 : 0
        }
        if (r.over || d.over) refuse('damaged')          // at the end of each row, so that a file that is cut costs no more work
    }
    if (level) smooth(f, simple); return f
}

/* ---- from the colours of video to RGB, as libwebp */
const clip = x => x < 0 ? 0 : x > 16383 ? 255 : x >> 6
function colours({ width, height, mbw, Y, U, V }) {
    const data = new Uint8ClampedArray(width * height * 4), s = mbw * 16, t = mbw * 8, half = width + 1 >> 1
    for (let y = 0; y < height; y++) {
        const near = (y >> 1) * t, far = y & 1 ? Math.min(y + 1 >> 1, (height + 1 >> 1) - 1) * t : Math.max((y >> 1) - 1, 0) * t          // the row of colours that this row lies in, and the next one on its other side
        for (let x = 0, o = y * width * 4; x < width; x++, o += 4) {
            const a = x >> 1, b = x & 1 ? Math.min(a + 1, half - 1) : Math.max(a - 1, 0)          // the same from left to right: 9 parts of the nearest, 3 of each beside it, and 1 of the one across
            const mix = P => { const n = P[near + a], e = P[near + b], d = P[far + a], g = P[far + b]; if (a === b) return 3 * n + d + 2 >> 2; const all = n + e + d + g + 8; return (all + 2 * (e + d) >> 3) + n >> 1 }
            const u = mix(U), v = mix(V), l = Y[y * s + x] * 19077 >> 8; data[o] = clip(l + (v * 26149 >> 8) - 14234); data[o + 1] = clip(l - (u * 6419 >> 8) - (v * 13320 >> 8) + 8708); data[o + 2] = clip(l + (u * 33050 >> 8) - 17685); data[o + 3] = 255
        }
    }
    return { width, height, data }
}
export function webp(b) { const { part, canvas } = picture(b); return colours(frame(part, canvas)) }
