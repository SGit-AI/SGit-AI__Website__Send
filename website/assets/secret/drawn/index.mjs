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
/** All that the reader looks for. */
export const ALL = [...DRAWINGS, KEY_DRAWING, ACCESS_DRAWING]
