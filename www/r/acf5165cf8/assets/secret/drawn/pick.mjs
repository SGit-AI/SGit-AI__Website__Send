/* pick.mjs: the choice of a drawing and its colours, for the sender. It shows only drawings that carry the locked data, each made here with made-up bytes.
 * Radio buttons in groups, so the arrow keys work. Adapted from the picker of SGit Send Studio (ChatGPT, 21 December 2026). */
import { drawArt } from './engine.mjs'
import { DRAWINGS } from './index.mjs'

/** Puts the choice in `root`. Gives a function that says what is chosen now: { drawing, mood, address }. address: with a QR code that says where to open it. Nobody gets that without choosing it. With one drawing alone it shows its colours, each with a small picture.
 *  swatches: each choice of colours has a small canvas with these colours. addressIn: another place for the QR code. */
export function mountPicker(root, drawings = DRAWINGS, { swatches = false, addressIn = root } = {}) {
    const el = (tag, more = {}) => Object.assign(document.createElement(tag), more)
    function group(title, name, names, pictures) {
        const field = el('fieldset'), row = el('div', { className: pictures ? 'art-grid' : 'pick' })
        const all = names.map((text, i) => {
            const label = el('label'), input = el('input', { type: 'radio', name, value: String(i), checked: i === 0, autocomplete: 'off' }), words = el('span', { textContent: text })
            const canvas = pictures && el('canvas', { width: 360, height: 304 }); if (canvas) { canvas.setAttribute('aria-hidden', 'true'); label.append(canvas) }
            const dots = swatches && !pictures && el('canvas', { width: 56, height: 56, className: 'dots' }); if (dots) { dots.setAttribute('aria-hidden', 'true'); label.append(dots) }
            label.append(input, ' ', words); row.append(label); return { input, words, canvas, dots }
        })
        field.append(el('legend', { textContent: title }), row); root.append(field)
        return { all, now: () => all.findIndex(x => x.input.checked) }
    }
    const alone = drawings.length === 1, drawing = alone ? { all: [], now: () => 0 } : group('Drawing', 'artwork', drawings.map(d => d.name), true), mood = group('Colours', 'mood', drawings[0].moods.map(m => m.name), alone)
    /** The colours of a mood: a half of the ground, and two quarters of the marks. */
    const paint = (canvas, { colours, night, ground }) => {
        const ctx = canvas.getContext('2d'), n = canvas.width; ctx.fillStyle = ground ?? (night ? colours[0] : colours[3]); ctx.fillRect(0, 0, n, n)
        ctx.fillStyle = colours[1]; ctx.fillRect(n / 2, 0, n / 2, n / 2); ctx.fillStyle = colours[2]; ctx.fillRect(n / 2, n / 2, n / 2, n / 2)
    }
    /** One small picture in each frame, so that the page can answer in between. A new choice starts again, and what was not drawn yet for the old one is left out. */
    let turn = 0
    const oneByOne = jobs => { const mine = ++turn, next = () => { if (mine !== turn || !jobs.length) return; jobs.shift()(); requestAnimationFrame(next) }; requestAnimationFrame(next) }
    const show = () => { const now = mood.now(); if (!alone) oneByOne(drawing.all.map(({ canvas }, i) => () => drawArt(canvas, { drawing: drawings[i], mood: now }))); mood.all.forEach(({ words, dots }, i) => { const m = drawings[drawing.now()].moods[i]; words.textContent = m.name; if (dots) paint(dots, m) }) }
    const address = el('input', { type: 'checkbox', name: 'address', autocomplete: 'off' })
    if (!alone) { const label = el('label', { className: 'with-address' }); label.append(address, ' Add a QR code with the address where it opens'); addressIn.append(label) }
    if (alone) oneByOne(mood.all.map(({ canvas }, i) => () => drawArt(canvas, { drawing: drawings[0], mood: i })))
    root.addEventListener('change', show); show()
    return () => ({ drawing: drawing.now(), mood: mood.now(), address: address.checked })
}
