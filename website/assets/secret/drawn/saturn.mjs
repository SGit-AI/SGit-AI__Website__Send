/* saturn.mjs: the wide ring of Saturn is the message. The planet is adapted from SGit Send Studio (ChatGPT, 21 December 2026), and the ring of marks is
 * by cl-2.send.conductor@dinis (Claude, issue 300). */
import { arc } from './marks.mjs'

const X = 800, Y = 1000, TILT = -.32, FLAT = .66, IN = 396, OUT = 752, PLANET = 300, C = Math.cos(TILT), S = Math.sin(TILT), TOP = -Math.PI / 2, TAU = 2 * Math.PI
const at = (x, y) => [X + x * C - y * S, Y + x * S + y * C], ring = (r, t) => at(r * Math.cos(t), FLAT * r * Math.sin(t))
/** What the planet covers of a track, on each side of the top. */
const hidden = r => { const s = Math.sqrt((1 - ((PLANET + 14) / r) ** 2) / (1 - FLAT ** 2)); return s >= 1 ? 0 : Math.PI / 2 - Math.asin(s) }
/** A part of the ring, clockwise from behind the planet. */
const part = (lo, hi) => [lo, hi].map(r => arc(t => ring(r, t), TOP + hidden(lo), TOP + TAU - hidden(lo), 6))

function under({ ctx, colours: [dark, hue, gold, pearl], night, mix, dot, path, steps, rand, clear, small, ink }) {
    const space = night ? dark : pearl
    dot(X, Y, 690, night ? mix(dark, hue, .24) : mix(pearl, gold, .3)); if (night) dot(X, Y, 400, mix(dark, hue, .42))              // flat steps in place of a glow: a much smaller file
    for (let i = 0; i < (small ? 60 : 190); i++) { const x = 30 + rand() * 1540, y = 330 + rand() * 1350, r = 1.4 + rand() ** 4 * 4.4; if (clear(x, y, 6)) dot(x, y, r, mix(space, i % 4 ? ink : gold, .3 + .5 * rand())) }
    for (const [x, y, r] of [[300, 400, 24], [1270, 1650, 26], [560, 370, 15], [230, 1560, 18], [1345, 420, 18], [960, 1650, 14]]) path(steps(8, i => [x + Math.cos(i * TAU) * r * (i * 8 % 2 ? .17 : 1), y + Math.sin(i * TAU) * r * (i * 8 % 2 ? .19 : 1.37)]), night ? mix(pearl, gold, .4) : gold)

    const band = (lo, hi, a, b, c) => path([...steps(160, z => ring(hi, a + (b - a) * z)), ...steps(160, z => ring(lo, b + (a - b) * z))], c)
    const dust = (a, b) => { band(IN - 36, IN - 14, a, b, night ? mix(dark, hue, .6) : mix(hue, pearl, .3)); band(IN - 7, OUT + 7, a, b, dark); band(OUT + 13, OUT + 20, a, b, mix(gold, hue, .35)) }
    dust(Math.PI, TAU)
    // The planet: bands of cloud, light from the left, and a shadow on the right.
    ctx.save(); ctx.translate(X, Y); ctx.rotate(TILT); dot(0, 0, PLANET + 9, night ? mix(dark, hue, .35) : dark); dot(0, 0, PLANET, gold); ctx.beginPath(); ctx.arc(0, 0, PLANET, 0, TAU); ctx.clip()
    const cloud = (x, y) => [x, y + FLAT * .55 * Math.sqrt(Math.max(0, PLANET ** 2 - y * y - x * x))], stripe = (y, h, c) => path([...steps(90, z => cloud((2 * z - 1) * PLANET, y)), ...steps(90, z => cloud((1 - 2 * z) * PLANET, y + h))], c)
    const cream = mix(gold, pearl, .64), amber = mix(hue, gold, .74), ochre = mix(hue, gold, .48), z = PLANET / 332
    for (const [y, h, c] of [[-460, 160, ochre], [-420, 160, amber], [-300, 105, cream], [-232, 8, pearl], [-202, 15, mix(cream, gold, .28)], [-160, 19, amber], [-120, 80, mix(cream, gold, .33)], [-95, 12, pearl], [-62, 24, amber], [-34, 60, cream], [34, 67, amber], [70, 17, ochre], [111, 74, cream], [150, 8, ochre], [199, 66, amber], [255, 85, ochre]]) stripe(y * z, h * z, c)
    for (const [r, c] of [[1.02, hue + '88'], [1.16, dark + '66'], [1.36, dark + '88']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.rect(-PLANET, -PLANET, 2 * PLANET, 2 * PLANET); ctx.arc(-.62 * PLANET, -.3 * PLANET, (r + .12) * PLANET, 0, TAU, true); ctx.fill() }
    ctx.restore()
    dust(0, Math.PI)
}

export default {
    id: 'saturn', name: 'Saturn', by: 'ChatGPT and Claude', under,
    alt: 'the planet Saturn. Its wide ring is made of small marks in four colours, and they are the encrypted message',
    says: ['The ring is the message. Start behind the', 'planet, go clockwise, inside to outside.'],
    patches: [part(IN, 443), part(443, 490), part(490, OUT)],
    moods: [
        { name: 'Night', night: true, colours: ['#11152F', '#8062BD', '#FFB563', '#FFF3D6'], strong: '#FFB563', alarm: '#FFC45C' },
        { name: 'Daylight', night: false, colours: ['#0B1D34', '#2A7C97', '#FF9A5C', '#FFF4CF'], strong: '#A63A12', alarm: '#9A2B12' },
        { name: 'Aurora', night: true, colours: ['#120D3A', '#8A50E6', '#2DEED1', '#FFF0FE'], strong: '#2DEED1', alarm: '#FFC45C' },
    ],
}
