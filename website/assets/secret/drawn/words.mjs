/* words.mjs: a card whose message is in large words, alone or with one of our drawings under them (Issues__Send #525; an idea of Dinis Cruz). From a trial of cl-1.send.crm@dinis.
 * It is a card that says itself where its marks are (#555, THE BAND in marks.mjs), so every reader since v0.2.20 opens it: here is only its maker, and only the card creator loads it.
 *
 *   wordDrawing({ lines, drawing, colours, says })   a drawing for engine.mjs, with its one mood
 *     lines      the words: one line with a drawing, and up to LINES without
 *     drawing    one of DRAWINGS, or null for the words alone
 *     colours    a mood of a drawing: { night, colours, strong, alarm }
 *     says       two short lines of how it is read, in place of the English ones
 *   It throws with a code: ELONG (a line of more than LETTERS letters), EFINE (too many small details for the band) or ESMALL (too little room for a message) */
import { rowsOf, howMany, writeArea, patchesOf, GRID, LIMITS, BAND, BAND_SIZES } from './marks.mjs'
import { pack, blocksFor } from './coded.mjs'

export const LETTERS = 12, LINES = 3
const { cols, rows, cell, x: X, y: Y } = GRID, WIDE = 1396, FONT = '900 400px system-ui, -apple-system, "Segoe UI", Roboto, "Arial Black", sans-serif'
const FAT = 12, GAP = 34, BETWEEN = 66                                    // each letter is fatter than its font, and a little away from the next one
const HIGH = 284, TOP = 826, FROM = 335, TO = 1660, S = (Y + rows * cell - TOP) / (TO - FROM)          // with a drawing: the height of the word, and the drawing under it, as small as it has to be for its marks to end where the cells end
const SAYS = [['The words are the message. Read the marks', 'from left to right, from the top down.'], ['The word and the drawing are the message. Read', 'the marks from left to right, from the top down.']]
const fail = (code, message) => Object.assign(new Error(message), { code })

/** Paints lines of letters that fill the space, with the pen of ctx. A rim has the same width in every letter, however much the letter is stretched: it is painted as many small moves. */
function letters(lines, high) {
    const tall = (high - BETWEEN * (lines.length - 1)) / lines.length, pen = document.createElement('canvas').getContext('2d'); pen.font = FONT
    const plan = lines.flatMap((line, i) => {
        const all = [...line], m = all.map(c => pen.measureText(c)), ink = m.map((b, j) => all[j] === ' ' ? 90 : b.actualBoundingBoxRight + b.actualBoundingBoxLeft)
        const up = Math.max(...m.map(b => b.actualBoundingBoxAscent)), down = Math.max(0, ...m.map(b => b.actualBoundingBoxDescent)), sum = ink.reduce((a, b) => a + b, 0), gaps = GAP * (all.length - 1)
        const most = (tall - FAT) / (up + down), sx = Math.min((WIDE - gaps - FAT) / sum, most * 1.35), sy = Math.min(most, sx * 2.6); let x = 800 - (sum * sx + gaps) / 2
        return all.map((c, j) => { const o = { c, sx, sy, x: x + m[j].actualBoundingBoxLeft * sx, y: Y + (tall + BETWEEN) * i + (tall - (up + down) * sy) / 2 + up * sy }; x += ink[j] * sx + GAP; return o })
    })
    return ctx => {
        const w = ctx.lineWidth + FAT, n = w > 40 ? 48 : 24, base = ctx.getTransform(); ctx.font = FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
        for (const { c, x, y, sx, sy } of plan) for (let i = 0; i <= n; i++) { const a = i * 2 * Math.PI / n, r = i === n ? 0 : w / 2; ctx.setTransform(base.multiply(new DOMMatrix([sx, 0, 0, sy, x + r * Math.cos(a), y + r * Math.sin(a)]))); ctx.fillText(c, 0, 0) }
        ctx.setTransform(base)
    }
}
/** The parts of a drawing that are full of marks, as one path. */
function shapeOf({ patches }) {
    const p = new Path2D(), along = e => { for (let i = 2; i + 5 < e.length; i += 6) p.bezierCurveTo(...e.slice(i, i + 6)) }
    for (const [a, b] of patches) { const back = []; for (let i = b.length - 2; i >= 0; i -= 2) back.push(b[i], b[i + 1]); p.moveTo(a[0], a[1]); along(a); p.lineTo(back[0], back[1]); along(back); p.closePath() }
    return p
}
/** 1 for each cell of the grid that is wholly inside of what draw(ctx) fills. */
function cellsOf(draw) {
    const W = 1600, H = 2000, ctx = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true }); ctx.lineWidth = .1; draw(ctx)
    const { data } = ctx.getImageData(0, 0, W, H), step = [1, 6, 11, 16, 21]; ctx.canvas.width = ctx.canvas.height = 0
    return Uint8Array.from({ length: cols * rows }, (_, i) => { const x = X + i % cols * cell, y = Y + Math.floor(i / cols) * cell; return step.every(b => step.every(a => data[((y + b) * W + x + a) * 4 + 3] > 127)) ? 1 : 0 })
}
/** The band, with the largest marks that hold it. */
function drawBand({ path, colours }, bytes) {
    for (const size of BAND_SIZES) {
        const lines = rowsOf(BAND.patches, size), coded = howMany(lines) >> 2; if (coded < 71 || blocksFor(coded).room - 6 < bytes.length) continue
        const data = pack(bytes, coded), g = .055; let i = 0; path([[168, 330], [1432, 330], [1432, 442], [168, 442]], colours[0])
        for (const { n, at } of lines) for (let j = 0; j < n; j++, i++) { const v = i >> 2 < coded ? data[i >> 2] >> (6 - 2 * (i % 4)) & 3 : i & 3; if (v) path([[g, g], [1 - g, g], [1 - g, 1 - g], [g, 1 - g]].map(([a, s]) => at(j + a, s)), colours[v]) }
        return
    }
    throw fail('EFINE', 'The band has no room for this shape.')
}

export function wordDrawing({ lines, drawing = null, colours: mood, says = SAYS[drawing ? 1 : 0] }) {
    if (!lines.length || lines.length > (drawing ? 1 : LINES) || lines.some(l => [...l].length > LETTERS)) throw fail('ELONG', `At most ${LETTERS} letters in a line.`)
    const word = letters(lines, drawing ? HIGH : 1000), shape = drawing && shapeOf(drawing), place = ctx => { ctx.translate(800 * (1 - S), TOP - FROM * S); ctx.scale(S, S) }
    const cells = cellsOf(ctx => { word(ctx); if (shape) { ctx.save(); place(ctx); ctx.lineWidth = 2; ctx.fill(shape); ctx.stroke(shape); ctx.restore() } })          // the thin line closes the gaps between two patches
    const area = writeArea(cells), patches = area && patchesOf(cells)
    if (!patches) throw cells.reduce((n, v) => n + v, 0) < LIMITS.cells ? fail('ESMALL', 'These letters are too small to hold a message.') : fail('EFINE', 'This word has too many small details.')
    const { night, colours: c } = mood
    return {
        id: `words ${area.join()}`, name: 'Words', by: 'Claude', patches, says, moods: [mood], known: new Map(),
        alt: `the words ${lines.join(' ')} in large letters${drawing ? `, and under them ${drawing.alt}` : ''}, made of small marks in four colours`,
        under(b) {
            const { ctx, rand, clear, dot, mix, ground } = b
            for (let i = 0; i < 60; i++) { const x = 30 + rand() * 1540, y = 450 + rand() * 1230; if (clear(x, y, 14)) dot(x, y, 2 + rand() ** 2 * 7, mix(ground, c[1 + i % 2], night ? .5 : .28)) }
            if (drawing) {
                const frame = d => { ctx.beginPath(); ctx.roundRect(800 - 780 * S - d, TOP - 14 - d, 1560 * S + 2 * d, (TO - FROM) * S + 40 + 2 * d, 34 + d) }
                ctx.save(); frame(9); ctx.fillStyle = mix(ground, c[night ? 2 : 1], .55); ctx.fill(); frame(0); ctx.clip(); ctx.fillStyle = ground; ctx.fillRect(0, 0, 1600, 2000); place(ctx); drawing.under(b); ctx.restore()
            }
            for (const [w, colour] of [[58, ground], [40, night ? c[2] : c[1]], [16, c[0]]]) { ctx.fillStyle = colour; ctx.lineWidth = w; word(ctx) }
        },
        over(b) { if (drawing?.over) { b.ctx.save(); place(b.ctx); drawing.over(b); b.ctx.restore() } drawBand(b, area) },
    }
}
