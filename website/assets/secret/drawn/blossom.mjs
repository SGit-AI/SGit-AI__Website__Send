/* blossom.mjs: the five petals of a cherry flower are the message. The idea and the colours are after the cherry tree of SGit Send Studio (ChatGPT, 21 December 2026).
 * The flower, and its petals full of marks, are by cl-1.send.conductor@dinis (Claude, issue 336). */
import { arc } from './marks.mjs'

const X = 800, Y = 1020, TAU = 2 * Math.PI, TILT = .1
/** A petal from the middle of the flower to its tip: how far out, half as wide, and how far a row is bent there. */
const LEVELS = [[150, 62, 12], [262, 152, 24], [376, 214, 30], [468, 226, 22]]
/** The last two rows are hearts: half of one, from the notch to the side, as far out and as far to the side. */
const HEARTS = [[530, 0, 574, 60, 584, 160, 540, 206], [588, 0, 676, 46, 688, 150, 594, 166]]
/** The five petals, clockwise from the top: which way, and how large. No two are quite the same. */
const PETALS = [.95, .98, .965, .975, .985].map((k, i) => ({ a: -TAU / 4 + TILT + i * TAU / 5, k }))
const place = ({ a, k }) => (r, s) => [X + k * (r * Math.cos(a) - s * Math.sin(a)), Y + k * (r * Math.sin(a) + s * Math.cos(a))]
const petal = p => {
    const at = place(p), rows = LEVELS.map(([r, w, bend]) => n => arc(t => at(r + bend * (1 - t * t), w * t), -1, 1, n))
    const pair = q => [0, 1, 2, 3].map(i => [q[2 * i], q[2 * i + 1]]), hearts = HEARTS.map(q => [...pair(q).reverse().map(([r, s]) => at(r, -s)), ...pair(q).slice(1).map(([r, s]) => at(r, s))].flat().map(Math.round))
    return [...rows.slice(1).map((f, i) => [rows[i](1), f(1)]), [rows.at(-1)(2), hearts[0]], hearts]
}
const petals = PETALS.map(petal)
/** The line around the marks of a petal. */
const around = patches => { const side = s => patches.flatMap(([a, b]) => [a, b].map(e => s ? e.slice(-2) : e.slice(0, 2))), e = patches.at(-1)[1], tip = []; for (let k = 0; k < 12; k += 6) for (let i = 0; i <= 20; i++) { const t = i / 20, u = 1 - t; tip.push([0, 1].map(j => u ** 3 * e[k + j] + 3 * u * u * t * e[k + 2 + j] + 3 * u * t * t * e[k + 4 + j] + t ** 3 * e[k + 6 + j])) } return round([...side(0), ...tip, ...side(1).reverse()].filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 9)) }
/** A smooth line through the same points. */
const round = l => l.flatMap((b, i) => { const n = l.length, [a, c, d] = [-1, 1, 2].map(k => l[(i + k + n) % n]); return [0, .25, .5, .75].map(u => [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3))) })

function under(b) {
    const { colours: [dark, hue, glow, pale], night, mix, dot, path, line, steps, rand, clear, small, ground } = b
    const sky = ground, sun = night ? mix(sky, hue, .34) : mix(sky, glow, .42)
    dot(930, 900, 600, mix(sky, night ? hue : glow, .18)); dot(930, 900, 470, sun)
    if (night) for (let i = 0; i < (small ? 24 : 90); i++) { const x = 30 + rand() * 1540, y = 335 + rand() * 1330; if (clear(x, y, 6)) dot(x, y, 1.4 + rand() ** 3 * 3.4, mix(sky, pale, .3 + .5 * rand())) }
    // The branch behind the flower, with twigs, buds and young leaves.
    const wood = night ? mix(dark, hue, .5) : mix(dark, hue, .18), leaf = night ? mix(sky, hue, .72) : mix(hue, pale, .4)
    const bough = (pts, w, v) => { const f = t => { const u = 1 - t; return [0, 1].map(k => u ** 3 * pts[0][k] + 3 * u * u * t * pts[1][k] + 3 * u * t * t * pts[2][k] + t ** 3 * pts[3][k]) }, l = [], r = []; for (let i = 0; i <= 30; i++) { const t = i / 30, [x, y] = f(t), [p, q] = f(t + .01), h = Math.hypot(p - x, q - y), k = (w + (v - w) * t) / 2 / h; l.push([x - (q - y) * k, y + (p - x) * k]); r.push([x + (q - y) * k, y - (p - x) * k]) } path([...l, ...r.reverse()], wood); return f }
    bough([[-30, 1420], [330, 1330], [560, 1180], [1000, 830]], 74, 40); bough([[1000, 830], [1190, 690], [1330, 640], [1630, 560]], 40, 16)
    const bud = (x, y, a, s, open) => { const p = (u, v) => [x + s * (u * Math.cos(a) - v * Math.sin(a)), y + s * (u * Math.sin(a) + v * Math.cos(a))]
        for (const [turn, c] of [[-.42, hue], [.42, hue], [0, glow]]) if (open || !turn) { const q = (u, v) => p(14 + u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn)); path([...steps(20, t => q(84 * t, 34 * Math.sin(Math.PI * t ** .8))), ...steps(20, t => q(84 * (1 - t), -34 * Math.sin(Math.PI * (1 - t) ** .8)))], turn ? mix(c, dark, night ? .2 : 0) : c) }
        path([p(-6, -9), p(20, -22), p(44, -15), p(34, 0), p(44, 15), p(20, 22), p(-6, 9)], wood) }
    for (const [pts, a, s, open] of [[[[160, 1375], [150, 1300], [110, 1250], [84, 1160]], -1.75, 1.05, 1], [[[330, 1310], [300, 1420], [330, 1480], [300, 1560]], 1.9, .95, 1], [[[1300, 650], [1310, 570], [1270, 520], [1290, 462]], -1.4, .95, 1], [[[1440, 610], [1500, 680], [1490, 730], [1520, 800]], 1.25, 1.1, 1], [[[130, 1385], [150, 1440], [120, 1470], [150, 1510]], 1.2, .7, 0]]) { const f = bough(pts, 13, 9), [x, y] = f(1); bud(x, y, a, s, open) }
    const blade = (x, y, a, l) => { const p = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; path([...steps(16, t => p(l * t, .27 * l * Math.sin(Math.PI * t ** .8))), ...steps(16, t => p(l * (1 - t), -.27 * l * Math.sin(Math.PI * (1 - t) ** .8)))], leaf); line([p(0, 0), p(l * .8, 0)], wood, 4) }
    for (const l of [[60, 1385, 2.6, 130], [210, 1350, -2.2, 140], [1370, 625, -1.9, 130], [1540, 575, -.9, 110], [1420, 612, 2.3, 120]]) blade(...l)
    // Petals in the wind.
    for (const [x, y, a, s] of [[1290, 1560, .6, 46], [1120, 1640, 2.4, 34], [540, 1640, 1.2, 38], [250, 640, 2.2, 40], [330, 420, .4, 32], [1180, 380, 1.1, 30], [1500, 1220, 2.8, 42], [70, 850, .9, 34]]) if (clear(x, y, s)) { const p = (u, v) => [x + s * (u * Math.cos(a) - v * Math.sin(a)), y + s * (u * Math.sin(a) + v * Math.cos(a))]; path([p(-1, 0), ...steps(10, t => p(-1 + 1.9 * t, .62 * Math.sin(Math.PI * t * .8))), p(.66, 0), ...steps(10, t => p(.9 - 1.9 * t, -.62 * Math.sin(Math.PI * (1 - t) * .8)))], night ? mix(hue, glow, .5) : mix(glow, hue, .12)) }
    // The flower: a light rim, and the dark ground of the marks.
    for (const [w, c] of [[74, night ? sky : mix(dark, hue, .1)], [56, night ? mix(glow, pale, .35) : glow], [24, dark]]) for (const p of petals) { const l = around(p); path(l, c); line([...l, l[0]], c, w) }
}

function over({ colours: [dark, hue, glow, pale], dot, line, mix, night }) {
    // The heart, and its threads: the long ones lie between two petals.
    dot(X, Y, 118, dark); dot(X, Y, 100, hue); dot(X, Y, 74, mix(hue, dark, .34))
    for (let i = 0; i < 25; i++) { const long = i % 5 === 0, a = -TAU / 4 + TILT + TAU / 10 + i * TAU / 25, r = long ? 262 : [0, 132, 108, 112, 128][i % 5], at = r => [X + r * Math.cos(a), Y + r * Math.sin(a)]; line([at(34), at(r)], long ? (night ? pale : hue) : glow, long ? 7 : 6); dot(...at(r), long ? 17 : 12, long ? glow : pale); if (long) dot(...at(r), 8, pale) }
    dot(X, Y, 34, pale); dot(X, Y, 20, glow)
}

export default {
    id: 'blossom', name: 'Blossom', by: 'ChatGPT and Claude', under, over,
    alt: 'a cherry flower on its branch. Its five petals are made of small marks in four colours, and they are the encrypted message',
    says: ['The petals are the message. Start at the top,', 'go clockwise, each from the heart outwards.'],
    patches: petals.flat(),
    moods: [
        { name: 'Spring', night: false, colours: ['#3A1230', '#CF3A63', '#FF9DAE', '#FFF1E8'], strong: '#A8244C', alarm: '#9A2B12' },
        { name: 'Moonlight', night: true, colours: ['#1A1740', '#8455C4', '#FF9CC0', '#FFF1F6'], strong: '#FF9CC0', alarm: '#FFC45C' },
        { name: 'Clear sky', night: false, colours: ['#122B4A', '#3A7FBF', '#FFA9A3', '#F5FBFF'], strong: '#1F5F9C', alarm: '#9A2B12' },
    ],
}
