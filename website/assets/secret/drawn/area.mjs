/* area.mjs: a card that says itself where its marks are, so that a new shape opens with no release: letters, a logo, a heart (issue 555). A grid of 64 x 48 cells lies
 * over the picture. The BAND, at a fixed place above it, says which cells have data. The reader gets cells, and no letters, font or path. The format never changes: old pictures have to open.
 *
 * The bytes in the band: 1, 3 (this grid, written this way), then the cells. Each line of cells is compared with the line above, and only the lengths of the runs of "the
 * same" and "changed" are kept, each one more than it is, in Elias gamma. Zeros fill the last byte. By cl-1.send.crm@dinis, read by cl-1.security.semgrep@dinis. */
export const GRID = { cols: 64, rows: 48, cell: 22, x: 96, y: 480 }, VERSION = 1, KIND = 3
/** For pictures from strangers. bytes: of the band. patches: letters and logos have up to 231. cells: with fewer there is no room for a message. */
export const LIMITS = { bytes: 330, patches: 384, cells: 100 }
const { cols, rows, cell, x: X, y: Y } = GRID, COUNT = cols * rows, bar = (x, y, z) => [x, y, x + (z - x) / 3, y, z - (z - x) / 3, y, z, y]
/** Where the band is, as the patches of a drawing, and how large its marks can be. */
export const BAND = { id: 'band', patches: [[bar(178, 340, 1422), bar(178, 432, 1422)]] }, BAND_SIZES = [20.5, 18.5, 16.7, 15.1, 13.7, 12.5, 11.4, 10.5, 9.7, 9.2, 8.8, 8.4]

/** cells: 1 for each cell with data, from the left to the right, from the top down. Gives the bytes, or null when they are too many. */
export function writeArea(cells) {
    const bits = []; let same = 0, run = 0
    const end = () => { const b = (run + 1).toString(2); bits.push(...Array(b.length - 1).fill(0), ...[...b].map(Number)) }
    for (let i = 0; i < COUNT; i++) { const d = (cells[i] ? 1 : 0) ^ (i >= cols && cells[i - cols] ? 1 : 0); if (d === same) run++; else { end(); same = d; run = 1 } }
    end(); const out = new Uint8Array(2 + Math.ceil(bits.length / 8)); if (out.length > LIMITS.bytes) return null
    out[0] = VERSION; out[1] = KIND; bits.forEach((b, i) => { if (b) out[2 + (i >> 3)] |= 128 >> (i & 7) }); return out
}
/** The cells, or null. The bytes come from a stranger: every length is checked, the cells have to fill the grid, and one area has only one way to be written. */
export function readArea(b) {
    if (b.length < 3 || b.length > LIMITS.bytes || b[0] !== VERSION || b[1] !== KIND) return null
    const total = (b.length - 2) * 8, cells = new Uint8Array(COUNT); let p = 0, i = 0, d = 0
    const bit = () => p < total ? b[2 + (p >> 3)] >> 7 - (p++ & 7) & 1 : -1
    while (i < COUNT) {
        let zeros = 0, v = bit(); while (v === 0) { if (++zeros > 12) return null; v = bit() } if (v < 0) return null
        let n = 1; for (let k = 0; k < zeros; k++) { const w = bit(); if (w < 0) return null; n = n * 2 + w }
        n--; if (i + n > COUNT || n === 0 && i > 0) return null
        for (; n > 0; n--, i++) cells[i] = d ^ (i >= cols ? cells[i - cols] : 0)
        d ^= 1
    }
    const again = writeArea(cells); return again?.length === b.length && again.every((v, k) => v === b[k]) ? cells : null
}
/** The patches for marks.mjs, or null when there are too many, or too few cells: runs of cells, up to four lines of them together where they are the same, from the top down and from left to right. */
export function patchesOf(cells) {
    if (cells.reduce((n, v) => n + v, 0) < LIMITS.cells) return null
    const out = [], used = new Uint8Array(COUNT), free = (c, r) => c < cols && r < rows && cells[r * cols + c] && !used[r * cols + c]
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (free(c, r)) {
        let e = c, h = 1; while (free(e + 1, r)) e++
        const whole = line => { for (let k = c; k <= e; k++) if (!free(k, line)) return false; return true }
        while (h < 4 && whole(r + h)) h++
        for (let a = r; a < r + h; a++) used.fill(1, a * cols + c, a * cols + e + 1)
        if (out.length === LIMITS.patches) return null
        const [x, z] = [X + c * cell, X + (e + 1) * cell]; out.push([bar(x, Y + r * cell, z), bar(x, Y + (r + h) * cell, z)]); c = e
    }
    return out
}
/** The drawing that a band says, or null. */
export const drawingFrom = bytes => { const cells = readArea(bytes), patches = cells && patchesOf(cells); return patches && { id: 'letters', patches } }
/** A band that is whole, and that only a newer page can read. */
export const newer = bytes => bytes.length > 1 && (bytes[0] > VERSION || bytes[0] === VERSION && bytes[1] > KIND)
