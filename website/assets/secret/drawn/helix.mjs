/* helix.mjs: the two ribbons of a double helix are the message. The idea and the colours are after the double helix of SGit Send Studio (ChatGPT, 21 December 2026).
 * The ribbons full of marks are by cl-1.send.conductor@dinis (Claude, issue 336). */
import { arc } from './marks.mjs'

const X = 800, Y = 1005, TURN = -.2, C = Math.cos(TURN), S = Math.sin(TURN), HIGH = 385, HALF = 545, WIDE = 74, PI = Math.PI
/** The middle of a ribbon. t: along the helix, one for each crossing. side: 1 or -1. The two cross where t is whole. */
const middle = (t, side) => { const x = (t - 1.5) * HALF, y = -side * HIGH * Math.sin(PI * t); return [x, y] }
/** The same, d away from the middle, at a right angle to it. */
const beside = (t, side, d) => { const [x, y] = middle(t, side), w = -side * HIGH * PI * Math.cos(PI * t) / HALF, l = Math.hypot(1, w); return [x - d * w / l, y + d / l] }
const at = ([x, y]) => [X + x * C - y * S, Y + x * S + y * C], ribbon = (side, d) => t => at(beside(t, side, d))
/** Where the edge of a ribbon that goes below the other one, at the crossing n, comes out from under it. way: 1 or -1, to look along the helix or back. */
const GAP = 34, out = (side, d, n, way) => {
    const free = p => { for (let t = n - .4; t < n + .4; t += .004) { const [x, y] = middle(t, -side); if (Math.hypot(x - p[0], y - p[1]) < WIDE + GAP) return false } return true }
    let t = n; while (!free(beside(t, side, d))) t += way * .002; return t
}
/** Where it comes into the picture, or leaves it. */
const rim = (side, d, n, way) => { let t = n; while (Math.abs(ribbon(side, d)(t)[0] - X) > 772) t += way * .002; return t }
/** The parts that lie open. Each ribbon goes over the other one, and then under it: so each has two. Only its ends are cut at a slant, so between them the two edges share their places. */
const part = (side, from, to, ...on) => [-WIDE, WIDE].map(d => { const t = [from(side, d), ...on, to(side, d)]; return t.slice(1).flatMap((v, i) => arc(ribbon(side, d), t[i], v).slice(i ? 2 : 0)) })
const below = (n, way) => (s, d) => out(s, d, n, way), open = (n, way) => (s, d) => rim(s, d, n, way)
const first = (s, d) => Math.max(out(s, d, 0, 1), rim(s, d, 0, 1)), last = (s, d) => Math.min(out(s, d, 3, -1), rim(s, d, 3, -1))
const patches = [part(1, first, below(2, -1), .5, 1, 1.5), part(1, below(2, 1), open(3.2, -1), 2.5), part(-1, open(-.2, 1), below(1, -1), .5), part(-1, below(1, 1), last, 1.5, 2, 2.5)]

function under(b) {
    const { colours: [dark, hue, glow, pale], night, mix, dot, path, line, steps, rand, clear, small, ground } = b
    for (const [r, t] of [[660, .16], [480, night ? .24 : .3]]) dot(X, Y, r, mix(ground, night ? hue : glow, t))
    // Bubbles, and two small molecules.
    for (let i = 0; i < (small ? 26 : 70); i++) { const x = 30 + rand() * 1540, y = 340 + rand() * 1320, r = 2 + rand() ** 3 * 13; if (clear(x, y, r)) dot(x, y, r, mix(ground, i % 3 ? hue : glow, .25 + .35 * rand())) }
    for (const [x, y, r, turn] of [[400, 440, 62, .3], [1210, 1560, 70, .1]]) {
        const p = Array.from({ length: 6 }, (_, i) => [x + r * Math.cos(turn + i * PI / 3), y + r * Math.sin(turn + i * PI / 3)]), far = [0, 2, 3].map(i => [i, x + 1.75 * r * Math.cos(turn + i * PI / 3), y + 1.75 * r * Math.sin(turn + i * PI / 3)]), c = mix(ground, hue, .6)
        line([...p, p[0]], c, 5); for (const [i, u, v] of far) { line([p[i], [u, v]], c, 5); dot(u, v, 9, mix(ground, glow, .7)) } p.forEach((q, i) => dot(...q, i % 2 ? 13 : 16, i % 2 ? mix(ground, glow, .8) : mix(ground, hue, .85)))
    }
    // The steps: two halves that meet in the middle.
    for (let i = -1; i < 4; i++) for (let k = 0; k < 7; k++) {
        const t = i + .2 + .1 * k, [p, q] = [ribbon(1, 0)(t), ribbon(-1, 0)(t)], m = [0, 1].map(j => (p[j] + q[j]) / 2)
        for (const [o, c] of [[p, hue], [q, glow]]) { line([o, m], c, 30); line([o, m].map(([x, y]) => [x - 7, y]), mix(c, pale, .35), 6) }
        line([[m[0] - 15, m[1]], [m[0] + 15, m[1]]], pale, 26)
    }
    // The ribbons, crossing by crossing: a rim in the colour of its steps, and the dark ground of the marks.
    const strand = (side, a, z) => { for (const [d, c] of [[34, ground], [24, side > 0 ? hue : glow], [11, dark]]) path([...steps(70, t => ribbon(side, -WIDE - d)(a + (z - a) * t)), ...steps(70, t => ribbon(side, WIDE + d)(z + (a - z) * t))], c) }
    for (let n = 0; n < 4; n++) for (const side of n % 2 ? [-1, 1] : [1, -1]) strand(side, n - .505, n + .505)
}

export default {
    id: 'helix', name: 'Double helix', by: 'ChatGPT and Claude', under,
    alt: 'a double helix. Its two ribbons are made of small marks in four colours, and they are the encrypted message',
    says: ['The ribbons are the message. Start at the top', 'left, part by part, one ribbon, then the other.'],
    patches,
    moods: [
        { name: 'Deep sea', night: true, colours: ['#04202F', '#0A858F', '#FF8E73', '#FAFFEA'], strong: '#FF9A82', alarm: '#FFC45C' },
        { name: 'Daylight', night: false, colours: ['#2B1D4A', '#7A4FD0', '#FFAE57', '#FFF8EA'], strong: '#5F35B8', alarm: '#9A2B12' },
        { name: 'Neon', night: true, colours: ['#170B33', '#B0379F', '#4FD8E0', '#F6F3FF'], strong: '#6FE3EA', alarm: '#FFC45C' },
    ],
}
