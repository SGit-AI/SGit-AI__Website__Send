/* index.mjs: the drawings that carry the locked data. TO ADD ONE: write a file like monarch.mjs, and add a line here. Then run `node tools/drawings.mjs`, which writes its
 * plan into the two programs for agents, and the tests: they take every drawing in this list. The order never changes, and none goes away: old pictures have to open.
 *
 * A drawing is an object:
 *   id, name     a short name for us, and the name on the button. by: who drew it
 *   patches      the parts that are full of marks, in reading order, see marks.mjs. Room for 2,100 bytes, and away from the four corner marks
 *   says         two short lines in the picture: what is the message, where to start, which way
 *   alt          the same for somebody who cannot see it, after "a card with a drawing, "
 *   moods        three: { name, night, colours, strong, alarm }. colours: four, for 00, 01, 10 and 11, from dark to light, about evenly. night: a dark ground, or a light one.
 *                It is the first or the last of the four, or `ground`.
 *                strong and alarm: two colours for words, that can be read on that ground
 *   under(b), over(b)    paint what is behind the marks, and what is in front of them but beside them. b: the brush of engine.mjs. The plan is 1600 x 2000, and the drawing has
 *                the part from 330 to 1680. The ground right under the marks is colours[0]. Flat colours: each gradient makes the file larger */
import saturn from './saturn.mjs'
import monarch from './monarch.mjs'
import alpine from './alpine.mjs'
import liftoff from './liftoff.mjs'
import blossom from './blossom.mjs'
import helix from './helix.mjs'
import balloon from './balloon.mjs'
import lock from './lock.mjs'
import access from './access.mjs'

/** To choose from, for a secret or a message. The first is the usual one. */
export const DRAWINGS = [saturn, monarch, alpine, liftoff, blossom, helix, balloon]
/** For the picture of a public key, and for nothing else, so that nobody mixes them up. */
export const KEY_DRAWING = lock
/** For the picture of an access key, and for nothing else (issue 343). */
export const ACCESS_DRAWING = access
/** Letters (Issues__Send #574): the reader needs only where their marks are. The drawings themselves, stamp.mjs and envelope.mjs, load only when a letter is drawn,
 *  and take these same patches from here, so that what is drawn and what is read can never differ. */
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
/** All that the reader looks for. The letters come last, so that the number of every drawing before stays what it was. */
export const ALL = [...DRAWINGS, KEY_DRAWING, ACCESS_DRAWING, ...LETTER_READ]
