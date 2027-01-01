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
/** The last look, when nothing was read: a photo of a screen can show each red, green and blue dot of it, and then the colours are the dots and not the drawing. Each point becomes the mean
 *  of itself and those around it (1 2 1, across and down), twice. Written out, because not every browser can blur a canvas. It gives what it reads, or nothing, and never a reason (Issues__Send #1171). */
function softer(picture) { const image = picture.pixels(SIZES[1]); for (let i = 0; i < 2; i++) soften(image); return readCards(image).found }
function soften({ data, width, height }) {
    const line = (lines, next, length, step) => {
        for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) { let at = l * next + c, before = data[at], here = before; for (let k = 1; k <= length; k++, at += step) { const after = k < length ? data[at + step] : here; data[at] = (before + 2 * here + after + 2) >> 2; before = here; here = after } }
    }
    line(height, width * 4, width, 4); line(width, 4, height, width * 4)
}
export default { id: 'drawn', name: 'Drawing', shape: 'drawn', read, softer }
