/* designs/drawn.js, with its comments: website/assets/designs/drawn.js of github.com/SGit-AI/SGit-AI__Website__Send */
import saturn from '../secret/drawn/saturn.mjs'
import monarch from '../secret/drawn/monarch.mjs'
import { rowsOf } from '../secret/drawn/marks.mjs'
import { mix } from '../secret/drawn/engine.mjs'

export { rowsOf }
const TAU = 2 * Math.PI, DRAWN = { saturn, monarch }
export const LETTER = [...'033130f58f55398d184d48bda2b7bb5c78a40eaa96b05e22f13d71fa6c04dd12c8289941bec201f5680ab0fe482189ec63fd8e157bba878f648a3be57b5bf32b9c2e705e7832d290ac74021c8db6ea1470588cc87d6dd8baf1a22984020180a09c43f0984c9f055c18319c7ce335a9ee578a13e5fb3c016bbd0ff9bf39d10531171e4ebde4f4'].flatMap(h => { const v = parseInt(h, 16); return [v >> 2, v & 3] })

function show(canvas, drawing, size) {
    const ctx = canvas.getContext('2d'), k = Math.max(canvas.width / 1600, canvas.height / 1350), { colours, night, ground } = drawing.moods[0]
    let seed = 649; const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296        // it looks like chance, and is the same every time
    const path = (points, colour) => { ctx.fillStyle = colour; ctx.beginPath(); for (const p of points) ctx.lineTo(...p); ctx.closePath(); ctx.fill() }
    const b = {
        ctx, colours, night, mix, path, small: true, ground: ground ?? (night ? colours[0] : colours[3]), ink: night ? colours[3] : colours[0], rand, clear: () => true,
        steps: (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)),
        dot(x, y, r, colour) { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill() },
        line(points, colour, width) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); for (const p of points) ctx.lineTo(...p); ctx.stroke() }
    }
    ctx.setTransform(k, 0, 0, k, (canvas.width - 1600 * k) / 2, (canvas.height - 1350 * k) / 2 - 330 * k)
    ctx.fillStyle = b.ground; ctx.fillRect(0, 0, 1600, 2000); drawing.under(b)
    const g = .05
    for (const { n, at } of rowsOf(drawing.patches, size)) for (let j = 0; j < n; j++) {
        const v = rand() * 4 | 0
        if (v) path([at(j + g, g), at(j + .5, g), at(j + 1 - g, g), at(j + 1 - g, 1 - g), at(j + .5, 1 - g), at(j + g, 1 - g)], colours[v])
    }
    drawing.over?.(b); ctx.setTransform(1, 0, 0, 1, 0, 0)
}
export const drawings = size => document.querySelectorAll('[data-d]').forEach(c => show(c, DRAWN[c.dataset.d], size))
export function lights(f) {
    const root = document.documentElement, now = () => root.dataset.theme; let was = now()
    new MutationObserver(() => { if (now() !== was) { was = now(); f() } }).observe(root, { attributeFilter: ['data-theme'] })
}
