/* lost.mjs: the page for an address that is not there, /404.html. The swift of the logo flies over the evening and back, twice, and again when it is pressed.
 * It stands still for somebody who asked their device for less motion, and then it is a picture and no button (#549), and while the page is not on the screen. */
import { makeSwoosh } from './swoosh.mjs'
const parts = ['M3 3L38 14L29 30Z', 'M6 61L27 40L22 51Z', 'M25 49L30 39H46Z', 'M32 30L40 15L47 25Z', 'M2 38L29 31.388L24 37.511Z', 'M29 31.388L51 26L47 37L24 37.511Z', 'M51 26Q57 24 63 30Q56 28 47 37Z'].map(d => new Path2D(d))
const body = new Path2D('M32 30L40 15L47 25ZM2 38L51 26Q57 24 63 30Q56 28 47 37Z'), clamp = x => Math.min(1, Math.max(0, x)), smooth = x => .5 - .5 * Math.cos(Math.PI * clamp(x))
const swift = makeSwoosh({ parts, body, white: '#f8fcff', mint: '#56e6ca', smooth, clamp }), bird = document.getElementById('swift'), canvas = bird.querySelector('canvas'), button = Object.assign(document.createElement('button'), { type: 'button' }), c = canvas.getContext('2d')
const calm = matchMedia('(prefers-reduced-motion: reduce)'), LONG = 5200, REST = 900
let t = 0, back = false, left = 2, last = 0, rest = 600, frame = 0

function paint() { const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)); if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * 196 / 480) } c.clearRect(0, 0, canvas.width, canvas.height); c.save(); c.scale(canvas.width / 480, canvas.width / 480); swift.draw(c, t); c.restore() }
function step(now) {
    const past = Math.min(50, now - (last || now)); last = now
    if (rest > 0) rest -= past
    else { t = clamp(t + (back ? -1 : 1) * past / LONG); if (t === (back ? 0 : 1)) { back = !back; rest = REST; left-- } }
    paint(); frame = left > 0 && !calm.matches ? requestAnimationFrame(step) : 0
}
function fly(more) { left = Math.max(left, more); if (calm.matches || frame) return; last = 0; frame = requestAnimationFrame(step) }
button.addEventListener('click', () => { rest = 0; fly(1) })
button.setAttribute('aria-label', 'The swift of our logo. Press it, and it flies again')
/** A button only while a press does something. */
function dress() {
    if (calm.matches) { bird.replaceChildren(canvas); bird.setAttribute('role', 'img'); bird.setAttribute('aria-label', 'The swift of our logo') }
    else { button.replaceChildren(canvas); bird.replaceChildren(button); bird.removeAttribute('role'); bird.removeAttribute('aria-label') }
}
addEventListener('resize', paint); calm.addEventListener('change', () => { cancelAnimationFrame(frame); frame = 0; t = back ? 1 : 0; dress(); paint() })
dress(); paint(); fly(2)
