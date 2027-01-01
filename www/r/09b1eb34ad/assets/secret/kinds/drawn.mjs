/* secret/kinds/drawn.mjs, with its comments: website/assets/secret/kinds/drawn.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { readCards } from '../drawn/engine.mjs'

const SIZES = [2000, 3000], fail = code => { throw Object.assign(new Error('This drawing was not read.'), { code }) }
const CODES = { damaged: 'EDAMAGED', refused: 'ESLOW', newer: 'ENEWER' }

function read(picture, { brief } = {}) {
    let status = 'none', tried = 0
    for (const size of brief ? SIZES.slice(0, 1) : SIZES) {
        const image = picture.pixels(size), longest = Math.max(image.width, image.height)
        if (longest === tried) continue
        tried = longest
        const got = readCards(image); if (got.found.length) return got.found
        if (status === 'none' || got.status === 'refused') status = got.status
    }
    if (status !== 'none') fail(CODES[status])
    return []
}
function softer(picture) { const image = picture.pixels(SIZES[1]); for (let i = 0; i < 2; i++) soften(image); return readCards(image).found }
function soften({ data, width, height }) {
    const line = (lines, next, length, step) => {
        for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) { let at = l * next + c, before = data[at], here = before; for (let k = 1; k <= length; k++, at += step) { const after = k < length ? data[at + step] : here; data[at] = (before + 2 * here + after + 2) >> 2; before = here; here = after } }
    }
    line(height, width * 4, width, 4); line(width, 4, height, width * 4)
}
export default { id: 'drawn', name: 'Drawing', shape: 'drawn', read, softer }
