/* balloon.mjs: the cloth of a hot-air balloon is the message. By cl-2.send.conductor@dinis (Claude, issue 336). */
import { arc } from './marks.mjs'

const X = 800, TOP = 372, WIDE = 838, FOOT = 1400, R = 566
/** Half of the balloon at a height: round above, and then it narrows to the basket. */
const half = y => { if (y <= WIDE) return R * Math.sqrt(Math.max(0, 1 - ((WIDE - y) / (WIDE - TOP)) ** 2)); const t = (y - WIDE) / (FOOT - WIDE); return 118 + (R - 118) * (Math.cos(Math.PI * t) + 1) / 2 }
/** The seams go down from the top to the foot, and are nearer to each other at the sides, as on a round thing. A piece of cloth is what lies between two seams. */
const PIECES = 6, GAP = 5, seam = k => { const s = Math.sin(Math.PI * (k / PIECES - .5)); return y => X + half(y) * s }
/** The rows go across a piece and hang a little: more where the balloon is seen from above or from below. */
const LEVELS = [470, 540, 630, 730, 838, 960, 1090, 1230, 1384], hang = y => 46 * (y - WIDE + 150) / (FOOT - WIDE)
const row = (k, y) => { const a = seam(k), b = seam(k + 1), sag = x => hang(y) * (1 - ((x - X) / half(y)) ** 2); return t => { const x = a(y) + GAP + (b(y) - a(y) - 2 * GAP) * t; return [x, y + sag(x)] } }
const patches = Array.from({ length: PIECES }, (_, k) => k).flatMap(k => { const e = LEVELS.map(y => arc(row(k, y), 0, 1, 1)); return e.slice(1).map((v, i) => [e[i], v]) })

function under(b) {
    const { colours: [dark, hue, glow, pale], night, mix, dot, path, steps, rand, clear, small, ctx } = b, sky = night ? dark : pale
    const puff = (x, y, s, c) => { for (const [p, q, r] of [[-92, 6, 34], [-48, -16, 48], [8, -30, 60], [66, -10, 46], [106, 8, 30]]) dot(x + p * s, y + q * s, r * s, c); ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x - 126 * s, y + 4 * s, 262 * s, 36 * s, 18 * s); ctx.fill() }
    dot(X, WIDE + 40, 676, mix(sky, night ? hue : glow, .1)); dot(X, WIDE + 40, 616, mix(sky, night ? hue : glow, .2))
    if (night) for (let i = 0; i < (small ? 30 : 100); i++) { const x = 30 + rand() * 1540, y = 340 + rand() * 1300; if (clear(x, y, 6)) dot(x, y, 1.4 + rand() ** 3 * 3.6, mix(sky, pale, .35 + .5 * rand())) }
    for (const [x, y, s, t] of [[196, 1270, 1.1, .3], [1392, 1120, .9, .22], [1330, 1480, 1.35, .34], [330, 1540, 1.5, .42], [120, 760, .62, .18], [1492, 700, .6, .18]]) puff(x, y, s, mix(sky, night ? hue : glow, t))
    // The ground right under the marks, a little larger than they are, and a bright line around it.
    const side = d => { const l = steps(90, t => { const y = TOP + (FOOT + 12 - TOP) * t * t, w = half(Math.min(FOOT, y)); return [X - w - d * Math.min(1, w / 300), y - d * Math.max(0, 1 - w / R)] }); return [...l, ...steps(20, t => { const w = half(FOOT) + d; return [X - w + 2 * w * t, FOOT + 12 + 34 * (1 - (2 * t - 1) ** 2) + d * .4] }), ...l.map(([x, y]) => [2 * X - x, y]).reverse()] }
    path(side(20), night ? mix(hue, pale, .3) : hue); path(side(10), dark)
    // The top of the balloon, where the pieces meet.
    const CAP = 452, w = half(CAP) - 4, brim = x => CAP + hang(CAP) * (1 - ((x - X) / w) ** 2)
    path([...steps(40, t => { const y = CAP - (CAP - TOP - 1) * t * (2 - t); return [X - half(y) + 4, y] }), ...steps(40, t => { const y = TOP + 1 + (CAP - TOP - 1) * t * t; return [X + half(y) - 4, y] }), ...steps(20, t => { const x = X + w - 2 * w * t; return [x, brim(x)] })], glow)
    for (let k = 1; k < PIECES; k++) b.line(steps(24, t => { const y = TOP + 3 + (CAP - TOP - 3) * t * t, x = seam(k)(y); return [x, y + (brim(x) - CAP) * t] }), dark, 5)
}

function over(b) {
    const { colours: [dark, hue, glow, pale], night, mix, dot, path, line, steps, ctx } = b, rope = night ? mix(pale, hue, .3) : dark, wood = night ? mix(glow, hue, .35) : mix(hue, dark, .15)
    const rect = (x, y, w, h, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill() }
    // Ropes, a flame, and the basket with two people in it.
    for (const [a, c] of [[-122, -74], [-50, -30], [50, 30], [122, 74]]) line([[X + a, FOOT + 26 + 16 * (1 - Math.abs(a) / 122)], [X + c, 1556]], rope, 5)
    path([[X, 1448], [X + 17, 1486], [X + 12, 1510], [X, 1518], [X - 12, 1510], [X - 17, 1486]], glow); path([[X, 1472], [X + 8, 1494], [X, 1510], [X - 8, 1494]], pale); rect(X - 20, 1516, 40, 10, 4, rope)
    for (const [x, c] of [[-34, night ? pale : hue], [32, night ? hue : dark]]) { dot(X + x, 1534, 16, c); rect(X + x - 21, 1550, 42, 40, 12, c) }
    path([[X - 86, 1560], [X + 86, 1560], [X + 70, 1664], [X - 70, 1664]], wood)
    ctx.save(); ctx.beginPath(); for (const p of [[X - 86, 1560], [X + 86, 1560], [X + 70, 1664], [X - 70, 1664]]) ctx.lineTo(...p); ctx.closePath(); ctx.clip()
    for (let j = 0; j < 5; j++) for (let k = 0; k < 9; k++) if ((j + k) % 2) rect(X - 90 + 20 * k, 1574 + 19 * j, 20, 17, 3, mix(wood, dark, .28)); ctx.restore()
    rect(X - 94, 1552, 188, 17, 8, mix(wood, pale, night ? .25 : .1))
}

export default {
    id: 'balloon', name: 'Balloon', by: 'Claude', under, over,
    alt: 'a hot-air balloon with two people in its basket. Its cloth is made of small marks in four colours, and they are the encrypted message',
    says: ['The balloon is the message. Piece by piece', 'from the left, each from top to bottom.'],
    patches,
    moods: [
        { name: 'Fair', night: false, colours: ['#14324A', '#D8413A', '#F4B63C', '#FFF7E6'], strong: '#A82A24', alarm: '#8A1F4B' },
        { name: 'Evening', night: true, colours: ['#1A1440', '#7B4FD0', '#FF8F7A', '#FFEFD6'], strong: '#FFAF9E', alarm: '#FFC45C' },
        { name: 'Mint', night: false, colours: ['#123B3A', '#1F8A78', '#FF9E7D', '#F6FBEF'], strong: '#176456', alarm: '#9A2B12' },
    ],
}
