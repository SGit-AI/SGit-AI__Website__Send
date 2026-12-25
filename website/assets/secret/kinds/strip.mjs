/* kinds/strip.mjs: the colour strip of issue 166. It holds the raw bytes of a sealed secret. Until v0.1.27 it stood below every drawing, and those pictures still
 * open. Now it is a plain code, with no drawing, for whoever chooses that (issue 336).
 * ../strip.mjs is a copy of its work/166/strip.mjs, unchanged. SHA-256, checked by a test:
 * 4b1a2f98c87d4f9f5ab7acd65577c634469354a9c6d0477dd31d834ef174f65f */
import { drawStrip, readStrip } from '../strip.mjs'

const SIZES = [1600, 4096]                               // the longest side, in pixels. The first is quick, and enough for most
const MOST = 4                                           // strips to look for in one picture
const fail = code => { throw Object.assign(new Error('This strip was not read.'), { code }) }
const CODES = { damaged: 'EDAMAGED', newer: 'ENEWER', refused: 'ESLOW' }

/** At its final size, on whole pixels, with the largest cells that fit in the box. */
function draw(ctx, bytes, box) {
    let strip
    for (let aspect = 1.25; aspect <= 5; aspect += .25) { let s; try { s = drawStrip(bytes, { width: box.width, aspect }) } catch { continue } if (s.height <= box.height && !(strip?.cell >= s.cell)) strip = s }
    if (!strip) fail('ESIZE')
    ctx.putImageData(new ImageData(strip.data, strip.width, strip.height), Math.round(box.x + (box.width - strip.width) / 2), Math.round(box.y + (box.height - strip.height) / 2))
}

/** The reader gives the first strip from the top. So what was read is painted over, and then we look again. */
function read(picture, { brief } = {}) {
    const found = []
    let status, tried = 0
    for (const size of brief ? SIZES.slice(0, 1) : SIZES) {
        const image = picture.pixels(size), longest = Math.max(image.width, image.height)
        if (longest === tried) continue                  // a small picture gives the same pixels again
        tried = longest
        let got
        while (found.length < MOST && (got = readStrip(image)).status === 'ok') { found.push(got.bytes); cover(image, got.box) }
        if (found.length) return found
        if (got.status === 'newer') { status = 'newer'; break }
        if (!status || (status !== 'refused' && got.status !== 'none')) status = got.status      // out of time at one size stays so
    }
    if (status !== 'none') fail(CODES[status])
    return found
}
function cover({ data, width, height }, { left, top, right, bottom }) {
    const from = Math.max(0, Math.floor(left) - 2), to = Math.min(width, Math.ceil(right) + 2)
    for (let y = Math.max(0, Math.floor(top) - 2); y < Math.min(height, bottom + 2); y++) data.fill(255, (y * width + from) * 4, (y * width + to) * 4)
}

export default { id: 'strip', name: 'Plain colour code', shape: 'plain', draw, read }
