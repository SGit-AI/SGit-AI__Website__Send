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
