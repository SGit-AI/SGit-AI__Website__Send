/* pick.mjs: the choice of a drawing and its colours, for the sender. It shows only drawings that carry the locked data, each made here with made-up bytes.
 * Radio buttons in groups, so the arrow keys work. Adapted from the picker of SGit Send Studio (ChatGPT, 21 December 2026). */
import { drawArt } from './engine.mjs'
import { DRAWINGS } from './index.mjs'

/** Puts the choice in `root`. Gives a function that says what is chosen now: { drawing, mood }. */
export function mountPicker(root) {
    const el = (tag, more = {}) => Object.assign(document.createElement(tag), more)
    function group(title, name, names, pictures) {
        const field = el('fieldset'), row = el('div', { className: pictures ? 'art-grid' : 'pick' })
        const all = names.map((text, i) => {
            const label = el('label'), input = el('input', { type: 'radio', name, value: String(i), checked: i === 0, autocomplete: 'off' }), words = el('span', { textContent: text })
            const canvas = pictures && el('canvas', { width: 360, height: 304 }); if (canvas) { canvas.setAttribute('aria-hidden', 'true'); label.append(canvas) }
            label.append(input, ' ', words); row.append(label); return { input, words, canvas }
        })
        field.append(el('legend', { textContent: title }), row); root.append(field)
        return { all, now: () => all.findIndex(x => x.input.checked) }
    }
    const drawing = group('Drawing', 'artwork', DRAWINGS.map(d => d.name), true), mood = group('Colours', 'mood', DRAWINGS[0].moods.map(m => m.name))
    const show = () => { drawing.all.forEach(({ canvas }, i) => drawArt(canvas, { drawing: i, mood: mood.now() })); mood.all.forEach(({ words }, i) => { words.textContent = DRAWINGS[drawing.now()].moods[i].name }) }
    root.addEventListener('change', show); show()
    return () => ({ drawing: drawing.now(), mood: mood.now() })
}
