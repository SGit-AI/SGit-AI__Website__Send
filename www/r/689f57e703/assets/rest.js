/* rest.js: a finger that rests on a button presses it (Issues__Send #464). A phone would select the word on it, or do nothing. nav.js loads it with the
 * first touch, and gives it that touch. Not for a link: there it opens the menu of the browser; and not for a picture, which one saves that way. */
const BUTTONS = 'button.btn, button.h-btn, label.btn, .drop-btn', LONG = 450, NEAR = 12
let held = null, up = 0
export function start(e) { if (e.timeStamp < up) return; const b = e.touches.length === 1 && e.target.closest?.(BUTTONS); held = b && !b.disabled ? { b, at: e.timeStamp, x: e.touches[0].clientX, y: e.touches[0].clientY } : null }
document.addEventListener('touchstart', start, { passive: true })
document.addEventListener('touchmove', e => { if (held && Math.hypot(e.touches[0].clientX - held.x, e.touches[0].clientY - held.y) > NEAR) held = null }, { passive: true })
document.addEventListener('touchcancel', () => { held = null })
document.addEventListener('touchend', e => { const h = held; held = null; up = e.timeStamp; if (h && performance.now() - h.at > LONG) { e.preventDefault(); h.b.click() } }, { passive: false })
