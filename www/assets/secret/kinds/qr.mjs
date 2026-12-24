/* kinds/qr.mjs: a QR code. It holds the text form of the bytes, "s." and base64url, and never a link.
 * Drawn with the QR code of the Send API, read with jsQR (a copy in ../vendor). */
import { modules, toText, fromText } from '../api.mjs'

/** jsQR is a quarter of a megabyte, and it only reads. So no page waits for it: it comes when the page works already, or with the first picture.
 *  A picture that is given before that waits here for it. When it does not arrive, the next picture asks once more,
 *  with a number after the address: some browsers never ask again for a module that failed once. */
let reader = null, tries = 0
const ready = () => reader ??= import(`../vendor/jsqr/1.4.0/jsQR.js${tries ? `?${tries}` : ''}`).catch(() => { reader = null; tries++; fail('ELOAD') })            // sets self.jsQR

const QUIET = 4                                          // the white border that readers expect, in modules
const SIZES = [1600, 1000, 4096, 700, 500]              // the longest side, in pixels. The usual ones first
const MOST = 4                                           // codes to look for in one picture
/** jsQR takes seconds for a photo with much detail, and the corners take a moment. A code shows two or three; the leaves of a tree hundreds. */
const CROWD = 40, worthIt = seen => seen >= 2 && seen < CROWD
const fail = code => { throw Object.assign(new Error('This QR code was not read.'), { code }) }

/** Always black on white, on whole pixels. More error correction (Q) when the squares stay large enough. */
function draw(ctx, bytes, box) {
    const side = Math.min(box.width, box.height), text = toText(bytes)
    let code, cell
    for (const ecc of ['Q', 'M']) { code = modules(text, { ecc }); cell = Math.floor(side / (code.size + 2 * QUIET)); if (cell >= 9) break }
    if (cell < 4) fail('ESIZE')
    const all = cell * (code.size + 2 * QUIET), x = Math.round(box.x + (box.width - all) / 2), y = Math.round(box.y + (box.height - all) / 2)
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y, all, all)
    ctx.fillStyle = '#000'
    for (let r = 0; r < code.size; r++) for (let c = 0; c < code.size; c++) if (code.dark(r, c)) ctx.fillRect(x + (c + QUIET) * cell, y + (r + QUIET) * cell, cell, cell)
}

/** What was read is painted over, and then we look again: at the same size, and at the smaller ones. */
async function read(picture, { quick, brief } = {}) {
    const found = [], covered = []
    let tried = 0, problem
    for (const size of SIZES) {
        if ((quick || brief || found.length) && size > 1600) continue            // the largest size is slow, and only for what the others miss
        if (brief) await new Promise(ok => setTimeout(ok))              // the page can draw and listen in between
        const image = picture.pixels(size), longest = Math.max(image.width, image.height)
        if (longest === tried) continue                  // a small picture gives the same pixels again
        tried = longest
        if ((brief || size > 1600) && !worthIt(corners(image))) continue
        await ready()
        for (const box of covered) cover(image, box)
        for (let got; found.length < MOST && (got = self.jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' }))?.data;) {
            try { found.push(fromText(got.data)) } catch (e) { problem ??= e.code === 'EMARK' ? 'EFOREIGN' : 'EDAMAGED' }      // an old code with a link opens too
            const l = got.location, all = [l.topLeftCorner, l.topRightCorner, l.bottomLeftCorner, l.bottomRightCorner], xs = all.map(p => p.x / image.width), ys = all.map(p => p.y / image.height)
            covered.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)])
            if (covered.length > MOST) break
            cover(image, covered.at(-1))
        }
    }
    if (found.length) return found
    if (problem) fail(problem)
    if (brief) return found
    const seen = corners(picture.pixels(1000))            // a code has three. jsQR often reads none when there are two codes
    if (seen >= 5) fail('EMORE')
    if (seen >= 2) fail('EDAMAGED')
    return found
}
/** Paints a box white. It is given in parts of the width and the height. */
function cover({ data, width, height }, [left, top, right, bottom]) {
    const at = (v, n) => Math.max(0, Math.min(n, Math.round(v * n)))
    for (let y = at(top - .005, height); y < at(bottom + .005, height); y++) data.fill(255, (y * width + at(left - .005, width)) * 4, (y * width + at(right + .005, width)) * 4)
}

/** How many of the three big corner squares of a QR code are in the picture. Only to choose the right message. */
function corners({ data, width, height }) {
    const dark = (x, y) => { const i = (y * width + x) * 4; return data[i] * .3 + data[i + 1] * .59 + data[i + 2] * .11 < 128 }
    const alike = (runs, unit) => [1, 1, 3, 1, 1].every((n, i) => Math.abs(runs[i] - n * unit) <= unit * .5 * Math.max(1, n / 2) + .5)
    /** The same pattern up and down through this point? */
    const across = (x, y, unit) => {
        const runs = [0, 0, 0, 0, 0]; let up = y, down = y
        while (up >= 0 && dark(x, up)) { runs[2]++; up-- }
        while (++down < height && dark(x, down)) runs[2]++
        for (const [i, want] of [[1, false], [0, true]]) while (up >= 0 && dark(x, up) === want && runs[i] < 9 * unit) { runs[i]++; up-- }
        for (const [i, want] of [[3, false], [4, true]]) while (down < height && dark(x, down) === want && runs[i] < 9 * unit) { runs[i]++; down++ }
        return alike(runs, unit)
    }
    const found = []
    for (let y = 0; y < height && found.length < CROWD; y++) {
        let runs = [], from = 0
        for (let x = 1; x <= width; x++) {
            if (x < width && dark(x, y) === dark(x - 1, y)) continue
            runs = [...runs.slice(-4), x - from]; from = x
            const unit = runs.reduce((a, b) => a + b, 0) / 7
            if (runs.length < 5 || !dark(x - 1, y) || unit < 1.5 || !alike(runs, unit)) continue
            const middle = Math.round(x - 3.5 * unit)
            if (across(middle, y, unit) && !found.some(f => Math.hypot(f.x - middle, f.y - y) < 7 * unit)) found.push({ x: middle, y })
        }
    }
    return found.length
}

export default { id: 'qr', name: 'QR code', shape: 'plain', draw, read, ready }
