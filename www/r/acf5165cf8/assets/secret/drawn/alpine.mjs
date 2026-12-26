/* alpine.mjs: the light on a mountain lake is the message. The colours and the mountains are after the alpine drawing of SGit Send Studio (ChatGPT, 21 December 2026).
 * The lake, with its shore and its waves full of marks, is by cl-2.send.conductor@dinis (Claude, issue 336). */
import { arc } from './marks.mjs'

const X = 800, FAR = 884, NEAR = 1646
/** The shore: how far the water goes to the left and to the right, at some heights. It leaves the corner marks alone. */
const SHORE = [[884, 60, 1572], [930, 30, 1572], [985, 34, 1560], [1050, 96, 1530], [1110, 190, 1486], [1170, 236, 1424], [1240, 210, 1366], [1320, 120, 1350], [1400, 46, 1400], [1480, 40, 1450], [1545, 150, 1440], [1600, 280, 1372], [1646, 430, 1220]]
/** A smooth way through the numbers of one column, without going past them. */
const smooth = k => y => {
    let i = 0; while (i < SHORE.length - 2 && SHORE[i + 1][0] <= y) i++
    const [p, q] = [SHORE[i], SHORE[i + 1]], slope = j => { const a = SHORE[j - 1], b = SHORE[j], c = SHORE[j + 1]; if (!a || !c) return 0; const d = (b[k] - a[k]) / (b[0] - a[0]), e = (c[k] - b[k]) / (c[0] - b[0]); return d * e > 0 ? 2 * d * e / (d + e) : 0 }
    const h = q[0] - p[0], t = (y - p[0]) / h, m = slope(i) * h, n = slope(i + 1) * h; return p[k] * (2 * t ** 3 - 3 * t * t + 1) + m * (t ** 3 - 2 * t * t + t) + q[k] * (3 * t * t - 2 * t ** 3) + n * (t ** 3 - t * t)
}
const left = smooth(1), right = smooth(2)
/** One wave across the lake. Far away it is flat, and near us it hangs a little. The two ends stay on the shore. */
const wave = y => { const near = (y - FAR) / (NEAR - FAR), a = left(y), b = right(y); return t => [a + (b - a) * t, y + near * (24 * 4 * t * (1 - t) + 8 * Math.sin(t * 2 * Math.PI * 1.5) * Math.sin(Math.PI * t))] }
/** The lake in bands, so that its shore can go in and out. A band ends where the next one begins. */
const BANDS = 10, level = i => FAR + (NEAR - FAR) * i / BANDS, edges = Array.from({ length: BANDS + 1 }, (_, i) => arc(wave(level(i)), 0, 1, 3))

function under(b) {
    const { colours: [dark, hue, glow, pale], night, mix, dot, path, line, steps, rand, clear, small } = b
    const flat = (points, c, to = 1680) => path([...points, [1620, to], [-20, to]], c)
    // The sky in steps, a low sun with clouds across it, and birds.
    const top = night ? dark : pale, warm = night ? mix(hue, glow, .45) : mix(pale, glow, .5)
    for (const [y, t] of [[470, .2], [560, .4], [640, .62], [715, .84], [790, 1]]) { b.ctx.fillStyle = mix(top, warm, t); b.ctx.fillRect(0, y, 1600, 900 - y) }
    if (night) for (let i = 0; i < (small ? 24 : 80); i++) { const x = 30 + rand() * 1540, y = 335 + rand() * 230; if (clear(x, y, 6)) dot(x, y, 1.4 + rand() ** 3 * 3.4, mix(dark, pale, .4 + .5 * rand())) }
    const sun = night ? mix(pale, glow, .22) : glow
    dot(1040, 622, 196, mix(mix(top, warm, .55), sun, .22)); dot(1040, 622, 158, mix(mix(top, warm, .6), sun, .45)); dot(1040, 622, 122, sun)
    for (const [x, y, w, h] of [[838, 604, 270, 9], [1010, 640, 280, 12], [900, 676, 210, 9], [1090, 566, 190, 8], [300, 520, 250, 9], [210, 556, 170, 7], [1230, 520, 160, 7]]) { b.ctx.fillStyle = mix(warm, night ? pale : glow, .28); b.ctx.beginPath(); b.ctx.roundRect(x, y, w, h, h / 2); b.ctx.fill() }
    for (const [x, y, s] of [[640, 470, 22], [700, 446, 15], [752, 482, 18]]) line([[x - s, y - s * .35], [x - s * .4, y - s * .4], [x, y], [x + s * .4, y - s * .4], [x + s, y - s * .35]], night ? pale : dark, 4)

    // Mountains: far ones, and three with snow and a side in the light.
    flat([[-20, 700], [150, 640], [330, 730], [560, 610], [740, 740], [900, 700], [1120, 770], [1290, 650], [1450, 700], [1620, 590]], mix(warm, hue, .55), 900)
    const body = mix(dark, hue, night ? .62 : .8), lit = mix(hue, glow, night ? .42 : .3), snow = mix(pale, glow, night ? .2 : .06)
    for (const [x, y, w, h] of [[1330, 560, 330, 340], [560, 590, 280, 310], [262, 486, 420, 414]]) {
        path([[x - w, y + h], [x - w * .62, y + h * .56], [x - w * .5, y + h * .54], [x - w * .24, y + h * .24], [x, y], [x + w * .2, y + h * .22], [x + w * .3, y + h * .24], [x + w * .66, y + h * .62], [x + w, y + h]], body)
        path([[x, y], [x + w * .2, y + h * .22], [x + w * .3, y + h * .24], [x + w * .66, y + h * .62], [x + w, y + h], [x + w * .3, y + h], [x + w * .16, y + h * .66], [x + w * .22, y + h * .5], [x + w * .04, y + h * .3]], lit)
        path([[x - w * .24, y + h * .24], [x, y], [x + w * .2, y + h * .22], [x + w * .25, y + h * .23], [x + w * .17, y + h * .34], [x + w * .1, y + h * .25], [x + w * .04, y + h * .4], [x - w * .03, y + h * .27], [x - w * .1, y + h * .38], [x - w * .14, y + h * .28], [x - w * .21, y + h * .34]], snow)
    }
    // The far shore with its trees, then the land around the lake.
    const land = night ? mix(dark, hue, .3) : mix(hue, glow, .35), wood = night ? mix(dark, hue, .14) : mix(dark, hue, .45), near = night ? mix(dark, hue, .1) : mix(dark, hue, .7)
    const pine = (x, y, h, c) => { for (let k = 0; k < 4; k++) { const w = h * (.13 + .06 * k), t = y - h * (1 - k * .2); path([[x, t], [x + w, t + h * .36], [x, t + h * .3], [x - w, t + h * .36]], c) } }
    flat(steps(40, t => [-20 + 1640 * t, 846 + 14 * Math.sin(t * 9) + 8 * Math.sin(t * 31)]), wood)
    for (let i = 0; i < 74; i++) { const x = -10 + 1620 * (i + rand() * .7) / 74; pine(x, 878, 46 + 78 * Math.abs(x / X - 1) ** 1.5 + 34 * rand(), wood) }
    flat(steps(60, t => [-20 + 1640 * t, 884 + 5 * Math.sin(t * 17)]), land)
    flat(steps(40, t => [-20 + 1640 * t, 1530 + 44 * Math.cos(t * 2 * Math.PI) + 10 * Math.sin(t * 23)]), near)
    // The water, with a bright line where it meets the land.
    const bank = [...steps(90, t => { const y = FAR + (NEAR - FAR) * t; return [left(y), y] }), ...steps(60, wave(NEAR)), ...steps(90, t => { const y = NEAR - (NEAR - FAR) * t; return [right(y), y] })]
    // Its two near corners are round: each point is the middle of those around it.
    const shore = bank.map((_, i) => { const n = Math.min(i, bank.length - 1 - i, 4), some = bank.slice(i - n, i + n + 1); return [0, 1].map(k => some.reduce((s, p) => s + p[k], 0) / some.length) })
    // The same line, d further out: each point moves away from the water, at a right angle to the shore. The far shore stays under the trees.
    const around = d => shore.map(([x, y], i) => { const [a, b] = shore[Math.max(0, i - 3)], [c, e] = shore[Math.min(shore.length - 1, i + 3)], l = Math.hypot(c - a, e - b) || 1; return [x - d * (e - b) / l, Math.max(FAR - 5, y + d * (c - a) / l)] })
    path(around(17), night ? mix(hue, pale, .45) : pale); path(around(9), dark)
    for (const [x, y, h] of [[70, 1230, 150], [22, 1262, 190], [118, 1176, 110], [1566, 1290, 190], [1512, 1322, 140], [1462, 1290, 96], [206, 1676, 66], [262, 1678, 48], [1404, 1677, 58], [1362, 1678, 40]]) if (clear(x, y - h / 2, h * .4)) pine(x, y, h, night ? near : mix(dark, hue, .3))
}

export default {
    id: 'alpine', name: 'Alpine', by: 'ChatGPT and Claude', under,
    alt: 'a lake between mountains, with the sun low behind them. The water is made of small marks in four colours, and they are the encrypted message',
    says: ['The lake is the message. Start at the far', 'shore, each line from left to right.'],
    patches: Array.from({ length: BANDS }, (_, i) => [edges[i], edges[i + 1]]),
    moods: [
        { name: 'Dusk', night: true, colours: ['#191B41', '#8450A8', '#FF8F6B', '#FFF1CF'], strong: '#FFB08F', alarm: '#FFC45C' },
        { name: 'Morning', night: false, colours: ['#102F29', '#2F8468', '#E2B84C', '#FBF6DF'], strong: '#1F6B52', alarm: '#9A2B12' },
        { name: 'Glacier', night: true, colours: ['#0A263E', '#1580A0', '#7FD6D2', '#F4FBF6'], strong: '#7FD6D2', alarm: '#FFC45C' },
    ],
}
