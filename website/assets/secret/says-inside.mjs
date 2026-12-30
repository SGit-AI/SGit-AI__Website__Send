/* says-inside.mjs: the picture of a file that was sent says what is inside (Issues__Send #935). Dinis Cruz, 30 December 2026: "The design should not be the planet. It should be a design that,
 * for example, says, here's a video for you." The encrypted marks fill the shape of the thing itself: a film, a photo, a sound, a document, a person.
 *
 *   insideCard({ name, lines, id })     what live.mjs needs to make this card, as cardFor() of file-card.mjs gives it
 *   lines   thing      a name in THINGS                 dress    a number: which colours. Every number is one
 *           title      typed by the sender, or ''        what     "A film for you": it is the title when nobody typed one
 *           from, when, facts, length, place, open       words, or '' for a line that the sender took off. Our own sentences come in English and are put into the language of the page here
 *           stills     up to three square canvases, or null           drive    true: a small cloud of ours stands before the place. Never the logo of Google Drive: Google's rules give no clear yes to a picture that is sent on (cl-1.send.drive)
 *
 * It is a card that says itself where its marks are (THE BAND of marks.mjs, issue 555), so every reader since v0.2.20 opens it, and the format has not changed. What stands on it is read by everybody
 * who sees the picture, so nothing is on it that lines does not have. A name on it proves nothing: the page that opens it says who signed. By cl-1.send.design@dinis. */
import { rowsOf, howMany, writeArea, patchesOf, GRID, BAND, BAND_SIZES } from './drawn/marks.mjs'
import { pack, blocksFor } from './drawn/coded.mjs'
import { drawLogo, flatten, own, W, H, SCALE, CORNERS, UNIT, SIZES } from './drawn/engine.mjs'
import { toCard } from './file-card.mjs'

const T = 2 * Math.PI, FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
/** The ground, and then the four colours of the marks, from dark to light. */
export const DRESSES = [
    ['#a3231f', '#1d0f1c', '#e2573a', '#ffc24b', '#fff3dc'],
    ['#0a5b63', '#071f2b', '#1c9c95', '#ffb74a', '#f3fbf4'],
    ['#46309a', '#150f38', '#8a63e0', '#4fe0c4', '#fff2fd'],
    ['#1c5b38', '#0b2117', '#3f9e5b', '#f2cf57', '#f7fbe9'],
    ['#153f8f', '#0a1836', '#4a7be0', '#ff9a5c', '#f4f7ff'],
    ['#7a2158', '#210c23', '#c94b8c', '#ffbe6b', '#fff1f4'],
]
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r) }, poly = (c, p) => { c.beginPath(); p.forEach(q => c.lineTo(...q)); c.closePath() }
const LINES = [[640, 500], [860, 720], [1000, 640], [1140, 760], [1280, 420]], note = c => { c.beginPath(); c.moveTo(716, 1190); c.lineTo(716, 760); c.lineTo(1036, 690); c.lineTo(1036, 1120) }
/** Each thing: body(c) is what the marks fill, holes(c) is cut out of it, over(c, k) is painted there. */
const THINGS = {
    film: { body(c) { rr(c, 104, 500, 1392, 1020, 60); c.fill() },
        holes(c, g, s) { for (let i = 0; i < 9; i++) for (const y of [532, 1412]) { rr(c, 158 + i * 147 - g, y - g, 108 + 2 * g, 76 + 2 * g, 18 + g); c.fill() }
            if (s.stills) { rr(c, 150 - g, 742 - g, 1300 + 2 * g, 420 + 2 * g, 26); c.fill() } else { c.beginPath(); c.arc(800, 1010, 262 + g, 0, T); c.fill() }
            if (s.length) { rr(c, 1130 - g, 1242 - g, 316 + 2 * g, 122 + 2 * g, 30); c.fill() } },
        over(c, k, s) { c.fillStyle = k[0]; for (let i = 0; i < 9; i++) for (const y of [532, 1412]) { rr(c, 158 + i * 147, y, 108, 76, 18); c.fill() }
            const play = (x, y, r) => { c.fillStyle = k[3]; c.beginPath(); c.arc(x, y, r, 0, T); c.fill(); c.fillStyle = k[1]; c.lineJoin = 'round'; c.strokeStyle = k[1]; c.lineWidth = r * .14; poly(c, [[x - r * .3, y - r * .44], [x - r * .3, y + r * .44], [x + r * .5, y]]); c.fill(); c.stroke() }
            if (s.stills) { s.stills.forEach((f, i) => { c.save(); rr(c, 150 + i * 440, 742, 420, 420, 20); c.clip(); c.drawImage(f, 150 + i * 440, 742, 420, 420); c.restore() }); play(800, 952, 96) } else play(800, 1010, 250)
            if (s.length) tag(c, s.length, 1130, 1242, 316, 122, k) } },
    photos: { body(c) { rr(c, 330, 496, 1160, 760, 44); c.fill(); rr(c, 110, 690, 1200, 830, 44); c.fill() },
        holes(c, g, s) { c.lineWidth = 30 + 2 * g; rr(c, 110, 690, 1200, 830, 44); c.stroke(); c.beginPath(); c.arc(1040, 890, 96 + g, 0, T); c.fill(); poly(c, [[190 - g, 1440 + g], [500, 960 - g * 1.4], [700, 1240 - g], [830, 1080 - g * 1.4], [1130 + g, 1440 + g]]); c.fill() },
        over(c, k) { c.lineWidth = 26; c.strokeStyle = k[4]; rr(c, 110, 690, 1200, 830, 44); c.stroke(); c.fillStyle = k[3]; c.beginPath(); c.arc(1040, 890, 88, 0, T); c.fill(); c.fillStyle = k[4]; poly(c, [[520, 1440], [830, 1080], [1130, 1440]]); c.fill(); c.fillStyle = k[2]; poly(c, [[190, 1440], [500, 960], [820, 1440]]); c.fill() } },
    report: { body(c) { poly(c, [[300, 496], [1040, 496], [1300, 756], [1300, 1520], [300, 1520]]); c.fill() },
        holes(c, g) { poly(c, [[1010 - g, 480], [1010 - g, 786 + g], [1320, 786 + g], [1320, 480]]); c.fill(); for (const [y, w] of [[610, 480], [700, 380]]) { rr(c, 390 - g, y - g, w + 2 * g, 40 + 2 * g, 20); c.fill() } for (let i = 0; i < 4; i++) { const h = [150, 260, 210, 380][i]; rr(c, 410 + i * 210 - g, 1420 - h - g, 130 + 2 * g, h + 2 * g, 12); c.fill() } },
        over(c, k) { c.fillStyle = k[4]; poly(c, [[1040, 496], [1300, 756], [1040, 756]]); c.fill(); for (const [y, w] of [[610, 480], [700, 380]]) { rr(c, 390, y, w, 40, 20); c.fill() } for (let i = 0; i < 4; i++) { const h = [150, 260, 210, 380][i]; c.fillStyle = k[i === 3 ? 3 : 4]; rr(c, 410 + i * 210, 1420 - h, 130, h, 12); c.fill() } } },
    sound: { body(c) { c.beginPath(); c.arc(800, 1006, 510, 0, T); c.fill() },
        holes(c, g, s) { c.lineWidth = 60 + 2 * g; c.lineCap = c.lineJoin = 'round'; note(c); c.stroke(); for (const [x, y] of [[640, 1200], [960, 1130]]) { c.beginPath(); c.ellipse(x, y, 104 + g, 84 + g, 0, 0, T); c.fill() } if (s.length) { rr(c, 642 - g, 1330 - g, 316 + 2 * g, 122 + 2 * g, 30); c.fill() } },
        over(c, k, s) { c.strokeStyle = k[4]; c.lineWidth = 60; c.lineCap = c.lineJoin = 'round'; note(c); c.stroke(); c.fillStyle = k[3]; for (const [x, y] of [[640, 1200], [960, 1130]]) { c.beginPath(); c.ellipse(x, y, 104, 84, 0, 0, T); c.fill() } if (s.length) tag(c, s.length, 642, 1330, 316, 122, k) } },
    file: { body(c) { poly(c, [[300, 496], [1040, 496], [1300, 756], [1300, 1520], [300, 1520]]); c.fill() },
        holes(c, g) { poly(c, [[1010 - g, 480], [1010 - g, 786 + g], [1320, 786 + g], [1320, 480]]); c.fill(); for (const [y, w] of LINES) { rr(c, 390 - g, y - g, w + 2 * g, 44 + 2 * g, 22); c.fill() } },
        over(c, k) { c.fillStyle = k[3]; poly(c, [[1040, 496], [1300, 756], [1040, 756]]); c.fill(); c.fillStyle = k[4]; for (const [y, w] of LINES) { rr(c, 390, y, w, 44, 22); c.fill() } } },
    password: { body(c) { rr(c, 330, 860, 940, 660, 70); c.fill(); c.lineWidth = 150; c.beginPath(); c.arc(800, 790, 236, Math.PI, 0); c.stroke(); c.fillRect(489, 788, 150, 90); c.fillRect(961, 788, 150, 90) },
        holes(c, g) { c.beginPath(); c.arc(800, 1120, 100 + g, 0, T); c.fill(); poly(c, [[760 - g, 1150], [840 + g, 1150], [880 + g, 1390 + g], [720 - g, 1390 + g]]); c.fill() },
        over(c, k) { c.fillStyle = k[3]; c.beginPath(); c.arc(800, 1120, 100, 0, T); c.fill(); poly(c, [[760, 1150], [840, 1150], [880, 1390], [720, 1390]]); c.fill() } },
    person: { body(c) { c.beginPath(); c.arc(800, 740, 244, 0, T); c.fill(); c.beginPath(); c.moveTo(250, 1520); c.bezierCurveTo(250, 1130, 520, 1020, 800, 1020); c.bezierCurveTo(1080, 1020, 1350, 1130, 1350, 1520); c.closePath(); c.fill() },
        holes(c, g) { rr(c, 655 - g, 1240 - g, 290 + 2 * g, 220 + 2 * g, 34); c.fill(); c.lineWidth = 40 + 2 * g; c.beginPath(); c.arc(800, 1240, 86, Math.PI, 0); c.stroke(); c.fill() },
        over(c, k) { c.strokeStyle = c.fillStyle = k[3]; rr(c, 655, 1240, 290, 220, 34); c.fill(); c.lineWidth = 40; c.beginPath(); c.arc(800, 1242, 86, Math.PI, 0); c.stroke(); c.fillStyle = k[1]; c.beginPath(); c.arc(800, 1340, 30, 0, T); c.fill(); c.fillRect(788, 1345, 24, 62) } } }
const tag = (c, text, x, y, w, h, k) => { c.fillStyle = k[4]; rr(c, x, y, w, h, 28); c.fill(); c.fillStyle = k[1]; c.textAlign = 'center'; c.font = `800 86px ${FONT}`; c.fillText(text, x + w / 2, y + h / 2 + 31, w - 30); c.textAlign = 'left' }

/** 58 wide and 44 high. */
const cloud = (c, x, y, colour) => { c.fillStyle = colour; for (const [a, b, q] of [[14, 30, 14], [29, 18, 18], [45, 30, 13]]) { c.beginPath(); c.arc(x + a, y + b, q, 0, T); c.fill() } c.fillRect(x + 14, y + 28, 31, 16) }
/** 1 for each cell of the grid that is wholly inside the shape. */
function cellsOf(t, s) {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true }); t.body(c); c.globalCompositeOperation = 'destination-out'; t.holes(c, 10, s)
    const { data } = c.getImageData(0, 0, W, H), step = [1, 6, 11, 16, 21]; c.canvas.width = c.canvas.height = 0
    return Uint8Array.from({ length: GRID.cols * GRID.rows }, (_, i) => { const x = GRID.x + i % GRID.cols * GRID.cell, y = GRID.y + Math.floor(i / GRID.cols) * GRID.cell; return step.every(b => step.every(a => data[((y + b) * W + x + a) * 4 + 3] > 127)) ? 1 : 0 })
}
const planOf = (patches, size) => { const rows = rowsOf(patches, size), coded = howMany(rows) >> 2; return { rows, coded, size, room: coded < 71 ? 0 : blocksFor(coded).room - 6 } }
/** The bytes, in the largest marks that hold them. */
function* marks(c, patches, sizes, bytes, k) {
    let p; for (const size of sizes) { p = planOf(patches, size); yield; if (p.room >= bytes.length) break }
    if (p.room < bytes.length) throw Object.assign(new Error(`This shape holds ${p.room} bytes at most.`), { code: 'ESIZE' })
    const data = pack(bytes, p.coded), g = p.size < 12 ? .025 : .055; let i = 0
    for (const { n, at } of p.rows) for (let j = 0; j < n; j++, i++) { if (i % 64 === 63) yield; const v = i >> 2 < p.coded ? data[i >> 2] >> (6 - 2 * (i % 4)) & 3 : i & 3; if (v) { c.fillStyle = k[1 + v]; poly(c, [[g, g], [1 - g, g], [1 - g, 1 - g], [g, 1 - g]].map(([a, s]) => at(j + a, s))); c.fill() } }
    return p.size
}
/** Our own sentences in the language of the page. What the sender typed is not given to it. */
const said = ({ what, from, place, open, ...s }) => ({ ...s, ...own({ what, place, open, from: from ? `from ${from}` : '' }) })

export function* inside(canvas, { bytes, lines }) {
    const s = said(lines), k = DRESSES[s.dress % DRESSES.length], t = THINGS[s.thing], c = canvas.getContext('2d', { willReadFrequently: true }); canvas.width = W * SCALE; canvas.height = H * SCALE; c.scale(SCALE, SCALE); c.textBaseline = 'alphabetic'
    const line = (text, x, y, wide, size, colour, weight = 400) => { do c.font = `${weight} ${size}px ${FONT}`; while (c.measureText(text).width > wide && --size > 20); c.fillStyle = colour; c.fillText(text, x, y, wide) }
    c.fillStyle = k[0]; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff29'; c.beginPath(); c.arc(1360, 1130, 620, 0, T); c.fill(); c.fillStyle = '#00000033'; c.beginPath(); c.arc(140, 1560, 560, 0, T); c.fill()
    // what it is, and what tells it from the next one
    line(s.title || s.what, 100, 158, 1400, 122, '#ffffff', 800); const under = [s.title && s.what, s.from].filter(Boolean).join(' ')
    if (under) line(under, 100, 234, 1400, 62, k[4], 700); if (s.when) line(s.when, 100, under ? 302 : 240, 1400, 50, '#ffffff', 500)
    yield; const cells = cellsOf(t, s), area = writeArea(cells), patches = patchesOf(cells); yield
    c.fillStyle = k[1]; rr(c, 168, 330, 1264, 112, 18); c.fill(); yield* marks(c, BAND.patches, BAND_SIZES, area, k)
    c.save(); c.fillStyle = c.strokeStyle = '#00000047'; c.translate(8, 18); t.body(c); c.restore(); c.fillStyle = c.strokeStyle = k[1]; t.body(c)
    const size = yield* marks(c, patches, SIZES, bytes, k); t.over(c, k, s)
    for (const [x, y] of CORNERS) for (const [r, f] of [[4.7, k[1]], [3.5, k[4]], [2.5, k[1]], [1.5, k[3]]]) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r * UNIT, 0, T); c.fill() }
    // the four colours for the reader, how much, where it is kept, and who can open it
    c.fillStyle = k[4]; rr(c, 76, 1690, 1448, 236, 40); c.fill()
    ;[140, 306, 472, 638].forEach((x, i) => { c.fillStyle = k[1]; rr(c, x - 36, 1706, 72, 72, 12); c.fill(); c.fillStyle = k[1 + i]; rr(c, x - 32, 1710, 64, 64, 9); c.fill() })
    if (s.facts) { c.textAlign = 'right'; line(s.facts, 1484, 1762, 780, 60, k[1], 800); c.textAlign = 'left' }
    const x = s.drive ? 182 : 108; if (s.drive) cloud(c, 108, 1799, k[1]); line(s.place, x, 1840, 1484 - x, 46, k[1], 600); line(s.open, 108, 1900, 1376, 46, k[1], 800)
    drawLogo(c, 100, 1939, .83, '#ffffff', k[3]); c.textAlign = 'right'; line('send.sgit.ai', 1500, 1975, 600, 33, '#ffffff', 500); c.textAlign = 'left'
    yield; yield* flatten(c, canvas); return { size, room: planOf(patches, SIZES.at(-1)).room }
}
/** The same for somebody who cannot see it. */
export function insideAlt(lines) { const s = said(lines); return `The picture to send. It says: ${[s.title, [s.what, s.from].filter(Boolean).join(' '), s.when, s.length, s.facts, s.place, s.open].filter(Boolean).map(x => x.replace(/\.?$/, '.')).join(' ')}` }
export const insideCard = ({ name, id, until, lines }) => ({ id, name, until, mark: toCard, drawing: (canvas, { bytes }) => inside(canvas, { bytes, lines }), alt: () => insideAlt(lines) })
