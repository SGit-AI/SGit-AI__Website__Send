/* 5.js: design 5, The picture. It draws the wall with the code that draws the real pictures, from invented bytes. The strips
 * have no marks at their ends, so that no reader takes one for a real secret. Turning a drawing changes the colours of the
 * whole page: html[data-art], see 5.css. When this does not load, the still drawings and the links are there. */
import { designs, paintArtwork } from '../secret/artwork.mjs'
import { drawStrip } from '../secret/strip.mjs'

const root = document.documentElement, all = (what, on = document) => [...on.querySelectorAll(what)], id = x => document.getElementById(x)
const sheets = all('#show canvas'), posters = all('[data-show]')
let now = 2, top = 0

/** The colours of a drawing that suit the page: a light ground by day, a dark one by night. 5.css has the same twelve. */
const mood = i => root.dataset.theme === 'night' ? (designs[i].night ? 0 : 2) : (designs[i].night ? 1 : 0)
const paint = (canvas, i) => { paintArtwork(canvas.getContext('2d'), { x: 0, y: 0, width: canvas.width, height: canvas.height }, i, mood(i)); canvas.classList.add('drawn') }

function strip(canvas) {
    const n = Number(canvas.dataset.strip), bytes = Uint8Array.from({ length: n === 1 ? 90 : 60 }, (_, i) => (i * 73 + i * i * 17 + 43 + 31 * n) & 255)
    const it = drawStrip(bytes, { cell: 8, aspect: n === 1 ? 20 : 6, colours: designs[now].palettes[mood(now)] }), side = 14 * it.cell, edge = 2 * it.cell
    canvas.width = it.width - 2 * side; canvas.height = it.height - 2 * edge
    canvas.getContext('2d').putImageData(new ImageData(it.data, it.width, it.height), -side, -edge)
    canvas.classList.add('drawn')
}

/** Shows drawing i: a new sheet is pasted over the old one, and the page takes its colours. */
function show(i, turn = true) {
    now = (i + designs.length) % designs.length
    const sheet = sheets[top = 1 - top]
    paint(sheet, now)
    sheets.forEach(s => { s.classList.toggle('front', s === sheet); s.classList.remove('turning') })
    if (turn) { void sheet.offsetWidth; sheet.classList.add('turning') }
    root.dataset.art = now
    id('show').dataset.art = now
    id('name').textContent = designs[now].name
    id('count').textContent = `${now + 1} of ${designs.length}`
    posters.forEach(p => p.setAttribute('aria-pressed', String(Number(p.dataset.show) === now)))
    all('[data-now]').forEach(c => paint(c, now))
    all('[data-strip]').forEach(strip)
}

id('back').addEventListener('click', () => show(now - 1))
id('next').addEventListener('click', () => show(now + 1))
posters.forEach(p => { p.disabled = false; p.addEventListener('click', () => show(Number(p.dataset.show))) })
id('turn').hidden = id('press').hidden = false

let from = null                                       // a finger that wipes over the large drawing turns it too
id('show').addEventListener('touchstart', e => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
id('show').addEventListener('touchend', e => {
    if (!from) return
    const x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1]
    if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) show(now + (x < 0 ? 1 : -1))
}, { passive: true })

show(now, false)
/** The six posters are drawn when they come near the screen, one at a time, and all again when somebody turns the lights on or off. */
let near = false
const wall = () => posters.forEach((p, i) => setTimeout(() => paint(p.querySelector('canvas'), i), i * 30))
new IntersectionObserver((seen, watch) => { if (seen.some(x => x.isIntersecting)) { watch.disconnect(); near = true; wall() } }, { rootMargin: '900px' }).observe(posters[0])
new MutationObserver(() => { show(now, false); if (near) wall() }).observe(root, { attributeFilter: ['data-theme'] })
