/* monarch.mjs: the scales in the four wings of a butterfly are the message. The butterfly and its colours are after the one of SGit Send Studio (ChatGPT, 21 December 2026).
 * The wings, with a field of scales between each two veins, are by cl-1.send.conductor@dinis (Claude, issue 336). */
import { arc, mirror } from './marks.mjs'

/** A smooth line through points: f(0) is the first one, f(1) the second. */
const through = pts => t => {
    const at = i => pts[i] ?? (i < 0 ? [0, 1].map(k => 2 * pts[0][k] - pts[1][k]) : [0, 1].map(k => 2 * pts.at(-1)[k] - pts.at(-2)[k])), i = Math.max(0, Math.min(pts.length - 2, Math.floor(t))), u = t - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u))
}
const VEIN = 5.5, X = 800
/** A wing is a fan around the place where it is fixed, so that a row of scales always goes across its field. Beside the line down the middle:
 *    at      where it is fixed
 *    edge    where each vein ends, at the edge of the wing
 *    from    where the outer fields begin, as far from `at`
 *    inner   the fields near the body: from which vein to which, and from how far to how far */
const FORE = { at: [40, 930], edge: [[440, 402], [572, 424], [640, 520], [660, 640], [634, 768], [566, 876], [446, 962]], from: [398, 402, 402, 398, 304, 304], inner: [[0, 4, 66, 388], [4, 6, 100, 292]] }
const HIND = { at: [40, 978], edge: [[490, 1012], [622, 1144], [612, 1290], [520, 1422], [378, 1524], [204, 1580]], from: [306, 312, 312, 310, 306], inner: [[0, 3, 60, 298], [3, 5, 60, 298]] }
/** The fields of a wing, from the inside to the edge, and a little room on both sides is the vein. */
function fields({ at: [x, y], edge, from, inner }) {
    const angle = edge.map(([p, q]) => Math.atan2(q - y, p - x)), rim = through(edge.map(([p, q]) => [X + p, q]))
    const bow = (r, k, l) => { const e = VEIN / r; return arc(a => [X + x + r * Math.cos(a), y + r * Math.sin(a)], angle[k] + e, angle[l] - e, 2) }
    return [...inner.map(([k, l, r, s]) => [bow(r, k, l), bow(s, k, l)]), ...from.map((r, k) => { const e = VEIN / Math.hypot(edge[k + 1][0] - edge[k][0], edge[k + 1][1] - edge[k][1]); return [bow(r, k, k + 1), arc(rim, k + e, k + 1 - e, 2)] })]
}
const half = [...fields(FORE), ...fields(HIND)]

function under(b) {
    const { colours: [dark, rust, amber, cream], night, mix, dot, path, line, steps, ground } = b
    dot(X, 1000, 640, night ? mix(ground, rust, .3) : mix(cream, amber, .3)); dot(X, 1000, 500, night ? mix(ground, rust, .55) : mix(cream, amber, .48))
    // Sprigs behind the wings, quiet and flat.
    const leaf = mix(ground, rust, .22)
    for (const s of [-1, 1]) for (const [x, y, tx, ty, n] of [[250, 1690, 690, 1150, 9], [120, 1690, 300, 1420, 5]]) {
        const at = t => [X + s * (x + (tx - x) * t + 60 * Math.sin(t * 3.1)), y + (ty - y) * t]
        line(steps(30, at), leaf, 6)
        for (let i = 1; i <= n; i++) for (const side of [-1, 1]) {
            const [px, py] = at(i / n), [qx, qy] = at(i / n - .02), a = Math.atan2(py - qy, px - qx) + side * .75, l = 84 - 30 * i / n, p = (u, v) => [px + Math.cos(a) * u - Math.sin(a) * v, py + Math.sin(a) * u + Math.cos(a) * v]
            if (b.clear(px, py, 90)) path([...steps(12, t => p(l * t, .26 * l * Math.sin(Math.PI * t))), ...steps(12, t => p(l * (1 - t), -.26 * l * Math.sin(Math.PI * t)))], leaf)
        }
    }
    // The wings: dark, a little wider than the fields, so that the veins and the edge stay.
    for (const s of [1, -1]) for (const { at: [x, y], edge } of [HIND, FORE]) {
        const f = through(edge), rim = steps(60, t => f(t * (edge.length - 1))), [p, q] = rim[0], bend = w => steps(20, t => [x + (p - x) * t + w * (q - y) * t * (1 - t), y + (q - y) * t - w * (p - x) * t * (1 - t)])
        const out = pts => pts.map(([u, v]) => [X + s * u, v]), all = out([...bend(q < 900 ? .2 : 0), ...rim]); path(all, dark); line([...all, all[0]], dark, 62); line(out(rim), dark, 74)
    }
}
function over({ colours: [dark, rust, amber, cream], dot, line, steps, path, mix, ink }) {
    for (const s of [1, -1]) {
        for (const w of [HIND, FORE]) {                                         // the light dots along the edge
            const f = through(w.edge), n = 22; for (let i = 0; i <= n; i++) { const t = (w.edge.length - 1) * i / n, [x, y] = f(t), [p, q] = [f(t - .01), f(t + .01)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = 19 / l; dot(X + s * (x + (q[1] - p[1]) * k), y - (q[0] - p[0]) * k, i % 2 ? 5 : 8, cream) }
        }
        line(steps(30, t => [X + s * (10 + 150 * t * t), 800 - 330 * t + 70 * t * t]), ink, 7); dot(X + s * 163, 538, 13, ink)
    }
    const body = [[0, 1290], [20, 1230], [30, 1130], [32, 1040], [42, 960], [44, 890], [30, 830], [0, 800]], side = through(body), n = body.length - 1
    const fur = mix(dark, rust, .32); path([...steps(60, t => { const [x, y] = side(t * n); return [X + x, y] }), ...steps(60, t => { const [x, y] = side((1 - t) * n); return [X - x, y] })], fur)
    for (let i = 0; i < 7; i++) line([[X - 19 + i, 1050 + 28 * i], [X + 19 - i, 1050 + 28 * i]], amber, 6)
    dot(X, 800, 36, fur); for (const s of [1, -1]) { dot(X + s * 17, 792, 8, cream); dot(X + s * 15, 850, 5, cream); dot(X + s * 17, 900, 5, cream) }
}

export default {
    id: 'monarch', name: 'Monarch', by: 'ChatGPT and Claude', under, over,
    alt: 'a monarch butterfly with open wings. The small scales between the veins, in four colours, are the encrypted message',
    says: ['The wings are the message. Right side first,', 'field by field, from the body to the edge.'],
    patches: [...half, ...mirror(half)],
    moods: [
        { name: 'Daylight', night: false, colours: ['#251629', '#D8481E', '#FFAC2A', '#FFF3D4'], strong: '#A8380F', alarm: '#9A2B12' },
        { name: 'Blue', night: false, colours: ['#121945', '#3F6BD0', '#86BAF2', '#F7F8FF'], strong: '#2B4DB0', alarm: '#9A2B12' },
        { name: 'Night', night: true, ground: '#4C1C4A', colours: ['#2A1030', '#C4386E', '#FF9874', '#FFF2E4'], strong: '#FF9874', alarm: '#FFC45C' },
    ],
}
