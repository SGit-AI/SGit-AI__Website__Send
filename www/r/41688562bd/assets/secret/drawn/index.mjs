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
export const ALL = [...DRAWINGS, KEY_DRAWING, ACCESS_DRAWING]
