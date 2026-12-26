/* liftoff.mjs: the fire and the cloud under a rocket are the message. The idea and the colours are after the liftoff drawing of SGit Send Studio (ChatGPT, 21 December 2026).
 * The rocket, and the cloud full of marks, are by cl-2.send.conductor@dinis (Claude, issue 336). */
import { arc } from './marks.mjs'

const X = 800
/** The fire and the cloud: at some heights, how far the marks go to the left and to the right of the middle, and how much a line hangs there. They leave the corner
 *  marks alone. Where the cloud opens, the lines hang most: so the marks stay nearly square, and a small picture can still be read. */
const CLOUD = [[846, 62, 62, 0], [930, 80, 80, 8], [1005, 122, 118, 30], [1060, 196, 186, 72], [1105, 310, 296, 116], [1150, 440, 420, 134], [1205, 560, 540, 122], [1275, 646, 626, 92], [1345, 672, 690, 62], [1410, 724, 734, 38], [1475, 744, 742, 18], [1530, 664, 654, 6], [1580, 604, 612, 0], [1652, 578, 590, 0]]
/** One line of the cloud, from left to right. */
const row = ([y, l, r, hang]) => t => [X - l + (l + r) * t, y + hang * 4 * t * (1 - t)]
const edges = CLOUD.map(c => arc(row(c), 0, 1, 2))

function under(b) {
    const { colours: [dark, hue, glow, pale], night, mix, dot, path, line, steps, rand, clear, small, ctx } = b
    const rect = (x, y, w, h, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill() }, sky = night ? dark : pale
    // The sky: stars, a moon, and a light behind the rocket.
    for (let i = 0; i < (small ? 30 : 110); i++) { const x = 30 + rand() * 1540, y = 340 + rand() * 740; if (clear(x, y, 6)) dot(x, y, 1.4 + rand() ** 3 * 3.6, mix(sky, night ? pale : hue, .35 + .5 * rand())) }
    for (const [r, t] of [[430, .1], [330, .2], [232, .32]]) dot(X, 700, r, mix(sky, night ? hue : glow, t))
    dot(1262, 560, 104, mix(sky, night ? pale : hue, night ? .82 : .3)); for (const [x, y, r] of [[1226, 530, 22], [1290, 590, 30], [1296, 508, 13], [1240, 606, 12]]) dot(x, y, r, mix(sky, night ? pale : hue, night ? .66 : .42))
    // The tower, and hills behind the cloud.
    const iron = night ? mix(dark, hue, .62) : mix(pale, hue, .62), hill = night ? mix(dark, hue, .34) : mix(pale, hue, .36)
    for (const x of [424, 516]) rect(x, 540, 13, 800, 3, iron)
    for (let y = 560; y < 1300; y += 92) { line([[430, y], [522, y + 92]], iron, 7); line([[522, y], [430, y + 92]], iron, 7); rect(420, y - 6, 112, 12, 3, iron) }
    rect(524, 640, 138, 16, 4, iron); rect(524, 610, 16, 46, 4, iron); line([[472, 540], [472, 470]], iron, 8); dot(472, 464, 10, glow)
    path([...steps(50, t => [-20 + 1640 * t, 1330 + 34 * Math.sin(t * 7 + 1) + 16 * Math.sin(t * 19)]), [1620, 1680], [-20, 1680]], hill)
    path([...steps(50, t => [-20 + 1640 * t, 1520 + 18 * Math.sin(t * 11)]), [1620, 1680], [-20, 1680]], night ? mix(dark, hue, .18) : mix(pale, hue, .6))
    // The smoke around the marks: round puffs, dark ones behind and light ones in front.
    const smoke = night ? mix(hue, pale, .3) : mix(glow, pale, .45), shade = night ? mix(dark, hue, .75) : mix(glow, hue, .35)
    const puffs = [[-300, 1150, 74], [-440, 1172, 92], [-590, 1226, 98], [-652, 1300, 84], [-700, 1392, 74], [-736, 1452, 46], [-640, 1540, 46], [270, 1140, 72], [410, 1176, 92], [548, 1230, 96], [640, 1304, 86], [708, 1398, 74], [728, 1456, 50], [640, 1544, 46]]
    for (const [x, y, r] of puffs) dot(X + x * 1.02, y - 10, r + 14, shade)
    for (const [x, y, r] of puffs) dot(X + x, y, r, smoke)
    // The ground right under the marks.
    const at = y => { let i = 0; while (i < CLOUD.length - 2 && CLOUD[i + 1][0] <= y) i++; const [p, q] = [CLOUD[i], CLOUD[i + 1]], f = (y - p[0]) / (q[0] - p[0]); return [1, 2].map(k => p[k] + (q[k] - p[k]) * f) }
    const side = (k, d) => steps(120, t => { const y = 846 + 806 * t, some = [-24, -12, 0, 12, 24].map(e => at(Math.min(1652, Math.max(846, y + e)))[k]); return [X + (k ? 1 : -1) * (some.reduce((s, v) => s + v) / 5 + d), y + 8] })   // its corners are round: each point is the middle of five
    const around = d => { const l = side(0, d), r = side(1, d); return [...l, [l.at(-1)[0] + 20 + d, 1652 + d], [r.at(-1)[0] - 20 - d, 1652 + d], ...r.reverse()] }
    path(around(22), smoke); path(around(11), dark)
}

function over(b) {
    const { colours: [dark, hue, glow, pale], night, mix, dot, path, steps, ctx } = b
    const skin = night ? pale : mix(pale, '#ffffff', .6), side = mix(skin, hue, .32), trim = night ? glow : hue, ink = dark
    const half = s => [[X, 352], ...steps(16, t => [X + s * 86 * Math.sin(t * Math.PI / 2) ** .8, 352 + 190 * t ** 1.35]), ...steps(10, t => [X + s * (86 + 6 * Math.sin(Math.PI * t) - 24 * t ** 2), 542 + 236 * t]), [X, 778]]
    // Fins, the engine, and then the body.
    for (const s of [-1, 1]) { path([[X + s * 74, 640], [X + s * 158, 742], [X + s * 164, 822], [X + s * 128, 796], [X + s * 60, 778]], trim); path([[X + s * 74, 640], [X + s * 100, 672], [X + s * 104, 788], [X + s * 60, 778]], mix(trim, dark, .3)) }
    path([[X - 44, 776], [X + 44, 776], [X + 58, 832], [X - 58, 832]], ink); path([[X - 50, 804], [X + 50, 804], [X + 53, 816], [X - 53, 816]], glow)
    path(half(-1), skin); path(half(1), side)
    ctx.save(); ctx.beginPath(); for (const p of [...half(-1), ...half(1).reverse()]) ctx.lineTo(...p); ctx.closePath(); ctx.clip()
    for (const [y, h, c] of [[330, 122, trim], [706, 22, trim], [738, 10, trim]]) { ctx.fillStyle = c; ctx.fillRect(X - 120, y, 120, h); ctx.fillStyle = mix(c, dark, .22); ctx.fillRect(X, y, 120, h) }
    ctx.restore()
    dot(X, 556, 45, ink); dot(X, 556, 34, night ? hue : glow); path(steps(16, t => [X + 34 * Math.cos(Math.PI * (1.05 + .55 * t)), 556 + 34 * Math.sin(Math.PI * (1.05 + .55 * t))]), mix(night ? hue : glow, '#ffffff', .5))
    dot(X, 648, 21, ink); dot(X, 648, 13, night ? hue : glow)
    path([[X - 9, 720], [X + 9, 720], [X + 7, 806], [X - 7, 806]], mix(trim, dark, .3))
}

export default {
    id: 'liftoff', name: 'Liftoff', by: 'ChatGPT and Claude', under, over,
    alt: 'a rocket that takes off. The fire and the cloud under it are made of small marks in four colours, and they are the encrypted message',
    says: ['The cloud is the message. Start under the', 'rocket, each line from left to right.'],
    patches: edges.slice(1).map((e, i) => [edges[i], e]),
    moods: [
        { name: 'Launch night', night: true, colours: ['#1B1036', '#C2356B', '#FF9A3D', '#FFF0D2'], strong: '#FFB169', alarm: '#FFC45C' },
        { name: 'Dawn', night: false, colours: ['#2B1F3D', '#C4452F', '#F2AE3F', '#FFF6E3'], strong: '#A83420', alarm: '#8A1F4B' },
        { name: 'Ion', night: true, colours: ['#071A33', '#2B62D9', '#5FD3C4', '#F2FBFF'], strong: '#7FDCCF', alarm: '#FFC45C' },
    ],
}
