/* kinds/drawn.mjs: the drawing that carries the locked secret itself (issue 336). The sender gets this one. ../drawn/engine.mjs draws and reads it, and
 * ../message-card.mjs has the words on it, so there is no draw() here. */
import { readCards } from '../drawn/engine.mjs'

const SIZES = [2000, 3000], fail = code => { throw Object.assign(new Error('This drawing was not read.'), { code }) }      // the longest side, in pixels: a small card in a large picture needs the second
const CODES = { damaged: 'EDAMAGED', refused: 'ESLOW', newer: 'ENEWER' }

function read(picture, { brief } = {}) {
    let status = 'none', tried = 0
    for (const size of brief ? SIZES.slice(0, 1) : SIZES) {
        const image = picture.pixels(size), longest = Math.max(image.width, image.height)
        if (longest === tried) continue                                         // a small picture gives the same pixels again
        tried = longest
        const got = readCards(image); if (got.found.length) return got.found
        if (status === 'none' || got.status === 'refused') status = got.status
    }
    if (status !== 'none') fail(CODES[status])
    return []
}
export default { id: 'drawn', name: 'Drawing', shape: 'drawn', read }
