/* access.mjs: a large key, for the picture of an access key, and for nothing else (issue 343). Its round part, its stem and its teeth are the locked data.
 * The card around it is cut like an admission ticket, so nobody takes it for a message. By cl-1.send.conductor@dinis (Claude). */
import { arc } from './marks.mjs'

const TAU = 2 * Math.PI, TOP = -Math.PI / 2, X = 566, Y = 752, TURN = .7, C = Math.cos(TURN), S = Math.sin(TURN)
/** The stem is a line from the middle of the round part, 0, down to the right. u: along it, v: across it. */
const at = (u, v) => [X + u * C - v * S, Y + u * S + v * C], round = (r, t) => [X + r * Math.cos(t), Y + r * Math.sin(t)]
const HOLE = 126, RIM = 232, WAIST = 260, LOBES = 8, STEP = TAU / LOBES, HALF = 66
/** The outer edge of the round part. A lobe is highest at 0, STEP, 2 STEP and so on. */
const lobe = (t, more = 0) => round(314 + more + 62 * Math.abs(Math.cos(t * LOBES / 2)), t)
/** One lobe after the other, clockwise from the top, with a little room between two of them. */
const lobes = Array.from({ length: LOBES }, (_, i) => { const a = TOP + STEP * (i - .5), e = .022; return [arc(t => round(WAIST, t), a + e, a + STEP - e, 2), arc(lobe, a + e, a + STEP - e, 2)] })
const STEM = [[474, 654], [686, 1000]], TEETH = [[686, 800, 254], [872, 1000, 212]]
/** A straight part of the key. Its rows go along the stem. */
const block = (u, w, v, z) => [v, z].map(k => arc(t => at(u + (w - u) * t, k), 0, 1))

function under({ ctx, colours: [dark, copper, gold, cream], night, ground, mix, dot, path, steps, small, clear, rand }) {
    const [ray, far, near] = night ? ['#113D4A', '#15505A', '#1F6A6C'] : [.26, .4, .66].map(k => mix(ground, gold, k))           // flat steps in place of a glow: a much smaller file
    for (let i = 0; i < 24; i++) { const a = STEP * i / 3 + .06; path([round(300, a), round(2100, a - .055), round(2100, a + .055)], ray) }
    dot(X, Y, 530, far); dot(X, Y, 450, near)
    ctx.fillStyle = ground; ctx.fillRect(0, 0, 1600, 336); ctx.fillRect(0, 1682, 1600, 318)
    for (let i = 0; i < (small ? 14 : 40); i++) { const x = 40 + rand() * 1520, y = 370 + rand() * 1280, r = 4 + rand() ** 3 * 14, c = mix(night ? ray : ground, night ? cream : copper, .4 + .5 * rand()); if (clear(x, y, 20)) path(steps(8, i => [x + Math.cos(i * TAU) * r * (i * 8 % 2 ? .2 : 1), y + Math.sin(i * TAU) * r * (i * 8 % 2 ? .2 : 1.3)]), c) }

    // The body, a little wider than the marks: its shadow, its edge, and the dark ground of the marks.
    const edge = mix(gold, night ? copper : dark, night ? .22 : .16)
    const body = (grow, c) => { const box = (u, w, v, z) => path([at(u - grow, v - grow), at(w + grow, v - grow), at(w + grow, z + grow), at(u - grow, z + grow)], c); path(steps(240, t => lobe(t * TAU, grow)), c); box(330, 1006, -HALF, HALF); for (const [u, w, z] of TEETH) box(u, w, 0, z) }
    ctx.save(); ctx.translate(20, 26); body(24, night ? mix(ground, '#000000', .35) : mix(ground, dark, .3)); ctx.restore()
    body(28, edge); body(16, dark); dot(X, Y, HOLE - 10, edge); dot(X, Y, HOLE - 22, night ? ground : cream)
}
function over({ colours: [dark, copper, gold, cream], night, ink, ground, mix, dot, path, line, steps }) {
    const metal = mix(gold, cream, .35), bar = (u, w, v, z, c) => path([at(u, v), at(w, v), at(w, z), at(u, z)], c)
    line(steps(120, t => round((RIM + WAIST) / 2, t * TAU)), metal, 8)
    for (let i = 0; i < LOBES; i++) { const p = round(330, STEP * (i + .5)); dot(...p, 17, dark); dot(...p, 12, cream) }
    // The collars of the stem, and a thin line above the teeth.
    for (const [u, w, z] of [[404, 440, 108], [450, 462, 92], [664, 676, 82], [1012, 1028, 92]]) { bar(u - 5, w + 5, -z - 5, z + 5, dark); bar(u, w, -z, z, metal) }
    for (const [u, w] of TEETH) bar(u, w, HALF + 6, HALF + 13, metal)
    for (const s of [-44, 6]) path([[0, -46], [28, -46], [62, 0], [28, 46], [0, 46], [34, 0]].map(([x, y]) => [X + s + x - 6, Y + y]), night ? gold : copper)          // the sign of Send
    for (const y of [336, 1682]) { for (let x = 74; x < 1530; x += 34) line([[x, y], [x + 14, y]], mix(ink, ground, .45), 5); for (const x of [0, 1600]) dot(x, y, 36, mix(ink, ground, .08)) }          // where a ticket is torn off, and its round cuts
}

export default {
    id: 'access', name: 'Key', by: 'Claude', under, over,
    alt: 'a large key on a ticket. The small marks of its round part, its stem and its teeth, in four colours, are the encrypted access key',
    says: ['The key is the data. Start above the arrows,', 'go clockwise, inside out, then to the teeth.'],
    patches: [[arc(t => round(HOLE, t), TOP, TOP + TAU, 8), arc(t => round(RIM, t), TOP, TOP + TAU, 8)], ...lobes, ...STEM.map(([u, w]) => block(u, w, -HALF, HALF)), ...TEETH.map(([u, w, z]) => block(u, w, HALF + 20, z))],
    moods: [
        { name: 'Brass', night: true, colours: ['#0B2836', '#B4622C', '#F3B647', '#FFF2CF'], strong: '#F6C15C', alarm: '#FFC45C' },
        { name: 'Rose', night: false, colours: ['#3B1233', '#C43D6C', '#FF9F86', '#FFF1E0'], strong: '#A3264F', alarm: '#9A2B12' },
        { name: 'Garden', night: false, colours: ['#0F302C', '#1F8567', '#9AD48A', '#FCFDEC'], strong: '#0E6B57', alarm: '#9A2B12' },
    ],
}
