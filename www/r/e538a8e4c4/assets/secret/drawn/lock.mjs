/* lock.mjs: an open lock that smiles, for the picture of a public key, and for nothing else. Its body is the key. The lock is the one of ../papers.mjs (issue 244), and
 * the body of marks is by cl-1.send.conductor@dinis (Claude, issue 336). */
import { arc } from './marks.mjs'

const X = 800, Y = 1220, FACE = 168, TOP = -Math.PI / 2, TAU = 2 * Math.PI
const round = t => [X + FACE * Math.cos(t), Y + FACE * Math.sin(t)]
/** The edge of the body: a square with very round corners. */
const box = t => { const c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -.2; return [X + 520 * k * c, Y + 420 * k * s] }

function under({ ctx, colours: [dark, teal, glow, cream], mix, dot, path, steps, line, ground }) {
    dot(X, 1010, 650, mix(ground, glow, .3))
    const bar = [...steps(1, t => [X + 210, 860 - 170 * t]), ...steps(40, t => [X + 400 - 190 * Math.cos(t * Math.PI), 690 - 190 * Math.sin(t * Math.PI)]), [X + 590, 745]]
    line(bar, dark, 104); line(bar, teal, 72); line(bar.slice(1, 30).map(([x, y]) => [x - 12, y - 12]), mix(teal, cream, .35), 12)
    const edge = steps(200, t => box(t * TAU)); path(edge, dark); line([...edge, edge[0]], dark, 40)
}
function over({ ctx, colours: [dark, teal, glow, cream], dot }) {
    dot(X, Y, FACE - 6, dark); dot(X, Y, FACE - 20, teal); for (const s of [-1, 1]) dot(X + s * 58, Y - 34, 18, cream)
    ctx.strokeStyle = cream; ctx.lineWidth = 17; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(X, Y - 2, 70, .3, Math.PI - .3); ctx.stroke()
}

const colours = ['#0A1F33', '#0F857E', '#5CD6C4', '#F6F1E8']
export default {
    id: 'lock', name: 'Open lock', by: 'Claude', under, over,
    alt: 'a lock that is open and smiles. The small marks of its body, in four colours, are the key',
    says: ['The lock is the key. Start above the face, go', 'round clockwise, from the inside to the outside.'],
    patches: [[arc(round, TOP, TOP + TAU, 12), arc(box, TOP, TOP + TAU, 12)]],
    moods: [{ name: 'Daylight', night: false, colours, strong: '#0B6E69', alarm: '#9A2B12' }],
}
