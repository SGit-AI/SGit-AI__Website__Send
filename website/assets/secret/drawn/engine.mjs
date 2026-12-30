/* engine.mjs: a card where the drawing IS the message (issue 336). The locked bytes are the marks in the ring, in the wings: there is no code beside it.
 *
 *   drawCard(canvas, { bytes, words, drawing, mood })   draws it. words = { title, who, alarm, how, note, until }, see ../message-card.mjs, and brand and site for a copy of Send with another name. address: 'open' or 'secret', with that QR code of address.mjs
 *   drawing(canvas, what), reading(picture)             the same work as drawCard and readCards in small pieces, for softly.mjs
 *   drawArt(canvas, { drawing, mood })                  the drawing alone, small, with made-up bytes, to choose from
 *   readCards(picture)                                  { width, height, data } as ImageData. Gives { found: [bytes, ...], status: 'ok', 'none', 'damaged' or 'refused' }
 *
 * THE FORMULA, which stands in the picture too:
 *   1. The four round marks at the corners say where everything is. The four colours of the key say what each colour means: 00, 01, 10, 11.
 *   2. The words beside the key say where to start and which way to go. marks.mjs says it exactly. Four marks make a byte.
 *   3. coded.mjs: a public pattern comes off, a repair code puts right what a chat has damaged, and a checksum says if all of it is right.
 * The reader finds out by itself which drawing it is, and how large the marks are: it tries them all, the likely ones first, and only the right one passes the checksum.
 *
 * And a card can say itself where its marks are, in a band above the drawing: marks.mjs. The band is tried like a drawing, and what it says is read then, and not remembered.
 *
 * What one drawing looks like is in a file of its own, see index.mjs. By cl-2.send.conductor@dinis for Saturn (issue 300), and made one engine for every drawing by
 * cl-1.send.conductor@dinis. This is not encryption: the bytes are locked already. */
import { pack, unpack, blocksFor, lightness, difference } from './coded.mjs'
import { rowsOf, howMany, BAND, BAND_SIZES, drawingFrom, newer } from './marks.mjs'
import { ALL } from './index.mjs'
import { drawAddress, BOX } from './address.mjs'
import { atOnce } from './softly.mjs'

export const W = 1600, H = 2000, SCALE = .75                                // the plan. The picture is 1200 x 1500, and the reader takes any size
export const CORNERS = [[100, 410], [1500, 410], [1500, 1600], [100, 1600]], UNIT = 11      // a corner mark is 7 units wide: 1 light, 1 dark, 3 light, 1 dark, 1 light
const KEY = { y: 1742, x: [140, 306, 472, 638], size: 64 }, AREA = { y: 330, h: 1350 }
/** How large a mark can be. The largest with which the message fits is taken, so a short message has large marks. */
export const SIZES = [62, 54, 47, 41, 36, 32, 28.5, 25.5, 23, 20.5, 18.5, 16.7, 15.1, 13.7, 12.5, 11.4, 10.5, 9.7, 9.2, 8.8, 8.4, 8.1, 7.8, 7.5]
/** For pictures from strangers. cards: how many in one picture. */
export const LIMITS = { milliseconds: 4000, corners: 300, cards: 4, bytes: 2600 }

const TAU = 2 * Math.PI, known = new Map()
/** What a drawing holds with marks of this size: { rows, marks, coded, room }. */
function planOf(patches, size) { const rows = rowsOf(patches, size), marks = howMany(rows), coded = marks >> 2; return { rows, marks, coded, size, room: coded < 71 ? 0 : blocksFor(coded).room - 6 } }
/** The same, remembered: for our own drawings, and never for one that a picture brings. A drawing that is made while somebody types (words.mjs) remembers its own, and takes them along when it goes. */
function plan(d, size) { const all = d.known ?? known, name = `${d.id} ${size}`; if (!all.has(name)) all.set(name, planOf(d.patches, size)); return all.get(name) }
/** The most bytes that a drawing holds. */
export const holds = d => Math.min(LIMITS.bytes, plan(d, SIZES.at(-1)).room)

// --- drawing -----------------------------------------------------------------------------------------------------------------------

export const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", "DejaVu Serif", serif', MONO = 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace'

/** The logo of SGit Send: the bird, "SGit" and "Send", as in website/logo.svg. tests/test_home.mjs holds the two together. */
const BIRD = ['M3 3L38 14L29 30ZM6 61L27 40L22 51ZM25 49L30 39H46Z', 'M32 30L40 15L47 25ZM2 38L51 26Q57 24 63 30Q56 28 47 37Z']
const S = 'M27 6C20 0 3 1 3 12C3 24 27 17 27 29C27 40 10 41 2 34', SGIT = [[80, S], [114, 'M32 8C22 -2 3 3 3 21C3 38 21 43 33 34V23H22'], [155, 'M4 15V38M4 2V7'], [167, 'M6 7V30Q6 40 17 38M1 15H16']]
const SEND = [[203, S], [237, 'M4 26H26C26 10 3 10 3 26C3 38 16 42 25 35'], [271, 'M4 15V41M4 25C4 11 26 10 26 24V41'], [305, 'M27 1V41M27 26.5A12 12 0 1 1 3 26.5A12 12 0 1 1 27 26.5']]
/** x and y are the top left corner, and k is the size: 1 is 334 wide and 58 high. two is the colour of the wings and of "SGit". */
export function drawLogo(ctx, x, y, k, ink, two) {
    ctx.save(); ctx.translate(x - 2 * k, y - 3 * k); ctx.scale(k, k); ctx.lineCap = 'butt'; ctx.lineJoin = 'round'
    BIRD.forEach((d, i) => { ctx.fillStyle = [ink, two][i]; ctx.fill(new Path2D(d)) })
    for (const [letters, c, w] of [[SGIT, two, 5], [SEND, ink, 7]]) for (const [at, d] of letters) { ctx.save(); ctx.translate(at, 11); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(new Path2D(d)); ctx.restore() }
    ctx.restore()
}

/** What a drawing paints with, all in the units of the plan. Also for the example card of ../../app/try-example.js. */
export function brush(ctx, { colours, night, ground }, small) {
    let seed = 649
    const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill() }
    return {
        ctx, colours, night, small, mix, dot, ground: ground ?? (night ? colours[0] : colours[3]), ink: night ? colours[3] : colours[0],
        rand: () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296,
        path(points, c) { ctx.fillStyle = c; ctx.beginPath(); for (const p of points) ctx.lineTo(...p); ctx.closePath(); ctx.fill() },
        line(points, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); for (const p of points) ctx.lineTo(...p); ctx.stroke() },
        steps: (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)),
        /** Is there room for something with this radius, away from the corner marks? */
        clear: (x, y, r = 0) => CORNERS.every(([a, b]) => Math.hypot(x - a, y - b) > 72 + r),
    }
}

function* art(ctx, d, mood, bytes, small) {
    const p = d.moods[mood], colours = p.colours, size = SIZES.find(s => plan(d, s).room >= bytes.length)
    if (!size || bytes.length > LIMITS.bytes) throw Object.assign(new Error(`This drawing holds ${holds(d)} bytes at most.`), { code: 'ESIZE' })
    const { rows, coded, marks } = plan(d, size), data = pack(bytes, coded), g = size < 12 ? .025 : .055, b = brush(ctx, p, small)
    ctx.fillStyle = b.ground; ctx.fillRect(0, 0, W, H)
    d.under(b); yield
    let i = 0
    for (const { n, at } of rows) for (let j = 0; j < n; j++, i++) {
        if (i % 64 === 63) yield
        const v = i >> 2 < coded ? data[i >> 2] >> (6 - 2 * (i % 4)) & 3 : i & 3
        if (v) b.path([[g, g], [.5, g], [1 - g, g], [1 - g, 1 - g], [.5, 1 - g], [g, 1 - g]].map(([a, s]) => at(j + a, s)), colours[v])      // a mark of the dark colour is the ground of the marks
    }
    d.over?.(b)
    return { b, size, marks }
}

export const drawCard = (canvas, what) => atOnce(drawing(canvas, what))
export function* drawing(canvas, { bytes, words, drawing = 0, mood = 0, address = false }) {
    const d = typeof drawing === 'object' ? drawing : ALL[drawing]
    canvas.width = W * SCALE; canvas.height = H * SCALE
    const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.scale(SCALE, SCALE)
    const { b, size, marks } = yield* art(ctx, d, mood, bytes), { colours, night, ink, ground, dot } = b, [dark, , , light] = colours
    const { strong, alarm } = d.moods[mood], soft = mix(ink, ground, .18)
    const line = (text, x, y, wide, size, c, weight = 400, font = SANS) => { do ctx.font = `${weight} ${size}px ${font}`; while (ctx.measureText(text).width > wide && --size > 18); ctx.fillStyle = c; ctx.fillText(text, x, y) }

    for (const [x, y] of CORNERS) for (const [r, c] of [[4.7, dark], [3.5, light], [2.5, dark], [1.5, colours[2]]]) dot(x, y, r * UNIT, c)

    const L = 100, WIDE = W - 2 * L, LOW = address ? BOX.x - L - 24 : WIDE; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'
    if (words.brand) line(words.brand, L, 104, 550, 46, ink, 700); else drawLogo(ctx, L, 59, 1, ink, strong)             // another name takes the place of the whole logo
    ctx.textAlign = 'right'; line(words.site ?? 'send.sgit.ai', W - L, 103, 440, 40, soft); ctx.textAlign = 'left'
    line(words.title, L, 222, WIDE, 104, ink, 700, SERIF); line(words.who, L, 294, WIDE, 48, words.alarm ? alarm : soft, words.alarm ? 700 : 400)
    const { y, size: s } = KEY
    KEY.x.forEach((x, i) => { ctx.fillStyle = ink; ctx.beginPath(); ctx.roundRect(x - s / 2 - 4, y - s / 2 - 4, s + 8, s + 8, 14); ctx.fill(); ctx.fillStyle = colours[i]; ctx.beginPath(); ctx.roundRect(x - s / 2, y - s / 2, s, s, 10); ctx.fill(); line(['00', '01', '10', '11'][i], x + s / 2 + 14, y + 13, 80, 38, ink, 700, MONO) })
    const says = words.says ?? d.says          // a card may say it in its own words: the key of a pair (#522)
    if (address) { drawAddress(ctx, address); narrow(says.join(' '), 3).forEach((text, i) => line(text, 790, y - 26 + 35 * i, BOX.x - 814, 29, ink)) } else says.forEach((text, i) => line(text, 790, y - 14 + 44 * i, 710, 34, ink))
    line(words.how, L, 1856, LOW, 54, strong, 700); line(words.note, L, 1912, LOW, 34, soft, 400, words.mono ? MONO : SANS); line(words.until, L, 1960, LOW, 34, ink)
    yield; yield* flatten(ctx, canvas)
    return { size, marks }
}
/** Words in so many lines, about equally long. */
function narrow(text, count) {
    const lines = ['']; for (const word of text.split(' ')) { if (lines.length < count && lines.at(-1).length + word.length / 2 > text.length / count) lines.push(''); lines.push(`${lines.pop()} ${word}`.trim()) }
    return lines
}
/** Steps of 16 in each colour. Nobody sees them, and the file is much smaller. */
export function* flatten(ctx, { width, height }) {
    const all = ctx.getImageData(0, 0, width, height), { data } = all, to = Uint8ClampedArray.from({ length: 256 }, (_, v) => Math.round(v / 17) * 17)
    for (let y = 0, i = 0; y < height; y++) { if (y % 32 === 0) yield; for (const end = i + 4 * width; i < end; i += 4) { data[i] = to[data[i]]; data[i + 1] = to[data[i + 1]]; data[i + 2] = to[data[i + 2]] } }
    ctx.putImageData(all, 0, 0)
}

/** The canvas keeps its size: the drawing fills it, without words, corners or a key, so that no reader takes it for a real one. */
export function drawArt(canvas, { drawing = 0, mood = 0, bytes = 40 }) {
    const ctx = canvas.getContext('2d'), k = Math.max(canvas.width / W, canvas.height / AREA.h)
    ctx.setTransform(k, 0, 0, k, (canvas.width - W * k) / 2, (canvas.height - AREA.h * k) / 2 - AREA.y * k)
    atOnce(art(ctx, typeof drawing === 'object' ? drawing : ALL[drawing], mood, Uint8Array.from({ length: bytes }, (_, i) => (i * 73 + i * i * 17 + 43) & 255), true))
    ctx.setTransform(1, 0, 0, 1, 0, 0)
}

// --- reading ------------------------------------------------------------------------------------------------------------------------

/** The colour of a place, between the four pixels around it. This runs millions of times for a damaged picture, so it is written out, and makes one small array. */
function sampler({ width, height, data }) {
    const right = width - 1, foot = height - 1
    return (x, y) => {
        const l = Math.floor(x - .5), t = Math.floor(y - .5), a = x - .5 - l, b = y - .5 - t, c = 1 - a, d = 1 - b
        const w = Math.min(right, Math.max(0, l)), e = Math.min(right, Math.max(0, l + 1)), n = Math.min(foot, Math.max(0, t)) * width, s = Math.min(foot, Math.max(0, t + 1)) * width
        const i = (n + w) * 4, j = (n + e) * 4, k = (s + w) * 4, m = (s + e) * 4
        return [(data[i] * c + data[j] * a) * d + (data[k] * c + data[m] * a) * b, (data[i + 1] * c + data[j + 1] * a) * d + (data[k + 1] * c + data[m + 1] * a) * b, (data[i + 2] * c + data[j + 2] * a) * d + (data[k + 2] * c + data[m + 2] * a) * b]
    }
}
/** Places that look like a corner mark along a row, and along the column through its middle too. */
function* corners({ width, height, data }, late) {
    const light = new Uint8Array(width * height)
    for (let y = 0, i = 0, k = 0; y < height; y++) { if (y % 32 === 31) yield; for (const end = i + width; i < end; i++, k += 4) light[i] = .299 * data[k] + .587 * data[k + 1] + .114 * data[k + 2] > 118 ? 1 : 0 }
    const fits = n => { const u = (n[0] + n[1] + n[2] + n[3] + n[4]) / 7; return u >= 1.2 && [1, 1, 3, 1, 1].every((k, i) => Math.abs(n[i] - k * u) < Math.max(.62 * u, .9) * (k === 3 ? 1.3 : 1)) ? u : 0 }
    const along = (x, y, dx, dy, most) => {                                     // the five runs around a point in the middle one
        const go = s => { const n = [0, 0, 0]; let a = x, b = y, k = 0, want = 1; while (a >= 0 && b >= 0 && a < width && b < height && k < 3 && n[k] < most) { if (light[b * width + a] === want) { n[k]++; a += s * dx; b += s * dy } else { k++; want ^= 1 } } return n }
        const p = go(1), m = go(-1); return { runs: [m[2], m[1], m[0] + p[0] - 1, p[1], p[2]], middle: (p[0] - m[0]) / 2 }
    }
    const found = [], row = y => {
        const runs = [0, 0, 0, 0, 0]                                            // the last five, and x is the end of the last
        for (let x = 1, from = 0; x <= width; x++) {
            const i = y * width + x; if (x < width && light[i] === light[i - 1]) continue
            runs.shift(); runs.push(x - from); from = x
            const u = light[i - 1] && runs[0] ? fits(runs) : 0; if (!u) continue
            const cx = Math.round(x - runs[4] - runs[3] - runs[2] / 2 - .5), v = along(cx, y, 0, 1, 9 * u), high = fits(v.runs); if (!high) continue
            const cy = y + v.middle, h = along(cx, Math.round(cy), 1, 0, 9 * u), wide = fits(h.runs); if (!wide || Math.abs(Math.log(high / wide)) > .35) continue
            const p = { x: cx + h.middle + .5, y: cy + .5, u: (high + wide) / 2, n: 1 }, old = found.find(q => Math.hypot(p.x - q.x, p.y - q.y) < 3 * p.u)
            if (old) { old.x = (old.x * old.n + p.x) / (old.n + 1); old.y = (old.y * old.n + p.y) / (old.n + 1); old.u = (old.u * old.n + p.u) / (old.n + 1); old.n++ } else found.push(p)
        }
    }
    for (let y = 0; y < height; y++) { if (y % 16 === 15) yield; if (late() || found.length > LIMITS.corners) return null; row(y) }
    return found.sort((a, b) => b.n - a.n).slice(0, 40)
}
/** The projection that takes the four corners of the plan to four points of the picture. */
function projection(to) {
    const rows = CORNERS.flatMap(([x, y], i) => { const [a, b] = to[i]; return [[x, y, 1, 0, 0, 0, -a * x, -a * y, a], [0, 0, 0, x, y, 1, -b * x, -b * y, b]] })
    for (let c = 0; c < 8; c++) { let p = c; for (let r = c; r < 8; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[p][c])) p = r; if (Math.abs(rows[p][c]) < 1e-9) return null;[rows[c], rows[p]] = [rows[p], rows[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const f = rows[r][c] / rows[c][c]; for (let k = c; k < 9; k++) rows[r][k] -= f * rows[c][k] } }
    const h = rows.map((r, i) => r[8] / r[i]); return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w] }
}
/** Four corner marks in the shape of the plan, turned or not, the best first. */
function frames(found) {
    const wide = CORNERS[1][0] - CORNERS[0][0], high = CORNERS[2][1] - CORNERS[1][1], all = []
    for (const a of found) for (const b of found) {
        if (a === b) continue
        const ux = (b.x - a.x) / wide, uy = (b.y - a.y) / wide, scale = Math.hypot(ux, uy); if (Math.abs(a.u / (UNIT * scale) - 1) > .35) continue
        const near = (x, y) => found.find(q => Math.hypot(q.x - x, q.y - y) < 60 * scale), c = near(b.x - uy * high, b.y + ux * high), d = near(a.x - uy * high, a.y + ux * high)
        if (c && d && new Set([a, b, c, d]).size === 4) all.push({ marks: [a, b, c, d], n: a.n + b.n + c.n + d.n })
    }
    return all.sort((a, b) => b.n - a.n).slice(0, 12)
}

const nearest = (c, means) => { let best = 0, least = Infinity; for (let i = 0; i < means.length; i++) { const d = difference(c, means[i]); if (d < least) { least = d; best = i } } return best }
const AROUND = [0, .1, -.1, 0, 0], ACROSS = [0, 0, 0, .1, -.1]                // the five places near the middle of a mark, along its row and across it
/** The bytes, if they can be read. Four corner marks in their places are a card of ours, so without bytes it is damaged. */
function* readFrame(colour, marks, late) {
    const place = projection(marks.map(p => [p.x, p.y])); if (!place) return { status: 'damaged' }
    const spot = (x, y, reach) => { const s = [0, 0, 0]; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) colour(...place(x + a * reach, y + b * reach)).forEach((v, i) => { s[i] += v / 9 }); return s }
    const key = KEY.x.map(x => spot(x, KEY.y, KEY.size * .2)); if (key.some((a, i) => key.some((b, j) => j < i && difference(a, b) < 25))) return { status: 'damaged' }
    /** The mean colours of the marks of a plan, or of one in so many, each from five places near its middle. */
    const look = ({ rows }, most, step = 1) => {
        const seen = []; let skip = 0
        for (const { n, at } of rows) { let j = skip; for (; j < n && seen.length < most; j += step) {
            let red = 0, green = 0, blue = 0
            for (let k = 0; k < 5; k++) { const on = at(j + .5 + AROUND[k], .5 + ACROSS[k]), to = place(on[0], on[1]), c = colour(to[0], to[1]); red += c[0] / 5; green += c[1] / 5; blue += c[2] / 5 }
            seen.push([red, green, blue])
        } skip = j - n }
        return seen
    }
    // Marks of another drawing, or of another size, are between two colours. So the plan where they look most like the four colours, and have each of them about as often, is tried first: 240 marks from all over the drawing. The first ones are in one corner, and a plain part of the picture is near to one colour (Issues__Send #534).
    const plans = function* (all, how) { const tries = []; for (const [d, sizes] of all) for (const size of sizes) { yield; if (late()) break; const p = how(d, size); if (p.room) tries.push({ d, p }) } return tries }          // the first card has to work these out
    const off = p => { const seen = look(p, 240, Math.max(1, Math.floor(4 * p.coded / 240))), often = [0, 0, 0, 0]; let sum = 0; for (const c of seen) { const i = nearest(c, key); sum += difference(c, key[i]); often[i]++ } return sum / seen.length * (1 + 40 * often.reduce((t, v) => t + (v / seen.length - .25) ** 2, 0)) }
    const attempt = ({ d, p: { coded, size, ...p } }) => {                       // a function of its own, because a browser is slower inside a generator
        const seen = look(p, 4 * coded); let means = key
        for (let turn = 0; turn < 3; turn++) {                                  // the key first, and then what the marks themselves look like: small ones lose some of their colour
            const values = seen.map(c => nearest(c, means)), got = unpack(Uint8Array.from({ length: coded }, (_, i) => values[4 * i] << 6 | values[4 * i + 1] << 4 | values[4 * i + 2] << 2 | values[4 * i + 3]))
            if (got) return { status: 'ok', ...got, drawing: d.id, size }
            const sums = means.map(() => [0, 0, 0, 0]); seen.forEach((c, i) => { const s = sums[values[i]]; c.forEach((v, j) => { s[j] += v }); s[3]++ }); means = sums.map((s, i) => s[3] ? s.slice(0, 3).map(v => v / s[3]) : means[i])
        }
    }
    const first = function* (tries) {
        for (const t of tries) { yield; if (late()) return { status: 'refused' }; t.off = off(t.p) }
        for (const t of tries.sort((a, b) => a.off - b.off)) { yield; if (late()) return { status: 'refused' }; const got = attempt(t); if (got) return got }
        return { status: late() ? 'refused' : 'damaged' }
    }
    const got = yield* first(yield* plans([[BAND, BAND_SIZES], ...ALL.map(d => [d, SIZES])], plan)); if (got.drawing !== BAND.id) return got
    const said = drawingFrom(got.bytes); if (!said) return { status: newer(got.bytes) ? 'newer' : 'damaged' }          // the band is whole, and says where the marks are
    return yield* first(yield* plans([[said, SIZES]], (d, size) => planOf(d.patches, size)))
}

export const readCards = (picture, how) => atOnce(reading(picture, how))
export function* reading(picture, { milliseconds = LIMITS.milliseconds } = {}) {
    const end = performance.now() + milliseconds, late = () => performance.now() > end, colour = sampler(picture), seen = yield* corners(picture, late)
    if (!seen) return { found: [], status: 'refused' }
    const found = [], used = new Set(), details = []; let status = 'none'
    for (const { marks } of frames(seen)) {
        if (found.length === LIMITS.cards) break
        if (marks.some(m => used.has(m))) continue
        const got = yield* readFrame(colour, marks, late)
        if (got.status === 'ok') { found.push(got.bytes); details.push(got); marks.forEach(m => used.add(m)) } else if (status === 'none' || status === 'damaged') status = got.status
    }
    return { found, status: found.length ? 'ok' : status, details }
}

/** The words on a picture, in the language of the page that makes it (Issues__Send #581). The sentences are in the list of the page, website/lang/<language>/shared-picture.json, like any other
 *  sentence of ours: ../../lang/say.mjs gives sgWords, and on a page in English there is none, so nothing changes. Only words are other ones: the drawing and what is in it are the same, and every reader of ours opens it.
 *  It is only for our own sentences. What a person wrote, as the name on a key card or the title of a card, is not given to it. */
export const own = words => { const turn = globalThis.sgWords, one = v => typeof v === 'string' ? turn(v) ?? v : Array.isArray(v) ? v.map(one) : v; return turn ? Object.fromEntries(Object.entries(words).map(([k, v]) => [k, one(v)])) : words }
