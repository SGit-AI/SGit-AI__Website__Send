/* secret/kinds/drawn.mjs, with its comments: website/assets/secret/kinds/drawn.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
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
