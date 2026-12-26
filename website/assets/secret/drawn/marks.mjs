/* marks.mjs: where the marks of a drawing are, from its patches. Only + - * / and a square root, so every browser and both programs for agents get the same.
 *
 * A PATCH is a part of the drawing that is full of marks. It is [a, b]: the edge where its first row is, and the edge where its last row is. An edge is
 * a chain of Bezier curves: [x, y, then x1, y1, x2, y2, x, y for each curve], in the units of the plan, 1600 x 2000. Both edges have as many curves.
 * The rows go from a to b, and in each row the marks go the way that the curves go. Four marks make a byte.
 *
 * arc(f, from, to, curves) makes an edge from a function t => [x, y]. shift() moves an edge, and mirror() gives the other wing. */
const STEPS = 16                                                        // points on each curve

export const arc = (f, from, to, curves = 1) => {
    const d = (to - from) / curves, e = d / 1000, out = f(from).map(Math.round), way = t => { const [a, b] = [f(t - e), f(t + e)]; return [0, 1].map(i => (b[i] - a[i]) / (2 * e) * d / 3) }
    for (let i = 0; i < curves; i++) { const s = from + d * i, t = s + d, [p, q, v, w] = [f(s), f(t), way(s), way(t)]; out.push(...[p[0] + v[0], p[1] + v[1], q[0] - w[0], q[1] - w[1], ...q].map(Math.round)) }
    return out
}
/** The same patches on the other side of a line down the page, in the same order. */
export const mirror = (patches, line = 800) => patches.map(edges => edges.map(edge => edge.map((v, i) => i % 2 ? v : 2 * line - v)))

function points(edge) {
    const out = [[edge[0], edge[1]]]
    for (let k = 0; k + 7 < edge.length; k += 6) for (let i = 1; i <= STEPS; i++) {
        const t = i / STEPS, u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t
        out.push([p * edge[k] + q * edge[k + 2] + r * edge[k + 4] + s * edge[k + 6], p * edge[k + 1] + q * edge[k + 3] + r * edge[k + 5] + s * edge[k + 7]])
    }
    return out
}
const far = (p, q) => { const x = p[0] - q[0], y = p[1] - q[1]; return Math.sqrt(x * x + y * y) }

/** Every row of marks of about this size, in reading order: { n, at(j, s) }. at gives the place [x, y] along the row, in marks, and across it, from 0 to 1. */
export function rowsOf(patches, size) {
    const rows = []
    for (const [a, b] of patches) {
        const A = points(a), B = points(b), last = A.length - 1; let sum = 0
        for (let i = 0; i <= last; i++) sum += far(A[i], B[i])
        const count = Math.max(1, Math.floor(sum / A.length / size + .5)), on = (i, s) => [A[i][0] + (B[i][0] - A[i][0]) * s, A[i][1] + (B[i][1] - A[i][1]) * s]
        for (let r = 0; r < count; r++) {
            const long = [0]; for (let i = 1; i <= last; i++) long.push(long[i - 1] + far(on(i - 1, (r + .5) / count), on(i, (r + .5) / count)))
            const n = Math.max(1, Math.floor(long[last] / size + .5))
            let lo = 0                                                          // where the last one was: a reader asks for one mark after the other
            rows.push({ n, at(j, s) {
                const want = long[last] * j / n, v = (r + s) / count
                while (lo > 0 && long[lo] > want) lo--
                while (lo < last - 1 && long[lo + 1] <= want) lo++
                const f = (want - long[lo]) / (long[lo + 1] - long[lo]), a = A[lo], b = B[lo], c = A[lo + 1], d = B[lo + 1]
                const x = a[0] + (b[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * v, z = c[0] + (d[0] - c[0]) * v, w = c[1] + (d[1] - c[1]) * v
                return [x + (z - x) * f, y + (w - y) * f]
            } })
        }
    }
    return rows
}
export const howMany = rows => rows.reduce((sum, r) => sum + r.n, 0)

/* THE BAND: a card that says itself where its marks are, so that a new shape opens with no release: letters, a logo, a heart (issue 555). A grid of 64 x 48 cells lies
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
/** The patches, or null when there are too many, or too few cells: runs of cells, up to four lines of them together where they are the same, from the top down and from left to right. */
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
