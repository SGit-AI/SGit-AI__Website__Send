/* secret/drawn/index.mjs, with its comments: website/assets/secret/drawn/index.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import saturn from './saturn.mjs'
import monarch from './monarch.mjs'
import alpine from './alpine.mjs'
import liftoff from './liftoff.mjs'
import blossom from './blossom.mjs'
import helix from './helix.mjs'
import balloon from './balloon.mjs'
import lock from './lock.mjs'
import access from './access.mjs'

export const DRAWINGS = [saturn, monarch, alpine, liftoff, blossom, helix, balloon]
export const KEY_DRAWING = lock
export const ACCESS_DRAWING = access
const row = (a, b, y) => [a, y, a + (b - a) / 3, y, a + 2 * (b - a) / 3, y, b, y].map(Math.round), box = (a, b, c, d) => [row(a, b, c), row(a, b, d)]
export const STAMP_PATCHES = [box(156, 1092, 516, 1456), box(1120, 1444, 932, 1128)]          // the envelope from the front, around the stamp and the seal
export const ENVELOPE_PATCHES = (() => {          // the envelope from behind: four flaps, each from its rim to the seal
    const [L, R, T, B, X, Y] = [130, 1470, 500, 1480, 800, 990], IN = 24, GAP = 30, NEAR = 156, K = (Y - T) / (X - L)
    const line = (a, b) => { const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map(Math.round); return [...at(0), ...at(1 / 3), ...at(2 / 3), ...at(1)] }
    const topY = y => [L + (y - T) / K + GAP, R - (y - T) / K - GAP], sideX = x => [T + (x - L) * K + GAP * K + 4, B - (x - L) * K - GAP * K - 4]
    const flat = (y, up) => { const [a, b] = topY(up ? y : T + B - y); return line([a, y], [b, y]) }, tall = (x, left) => { const [a, b] = sideX(left ? x : L + R - x); return line([x, a], [x, b]) }
    return [[flat(T + IN, 1), flat(Y - NEAR, 1)], [tall(L + IN, 1), tall(X - NEAR, 1)], [tall(R - IN, 0), tall(X + NEAR, 0)], [flat(B - IN, 0), flat(Y + NEAR, 0)]]
})()
export const LETTER_READ = [{ id: 'letter with a stamp', patches: STAMP_PATCHES }, { id: 'envelope', patches: ENVELOPE_PATCHES }]
export const ALL = [...DRAWINGS, KEY_DRAWING, ACCESS_DRAWING, ...LETTER_READ]
