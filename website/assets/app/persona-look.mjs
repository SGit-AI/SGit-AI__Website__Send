/* persona-look.mjs: how a persona looks (Issues__Send #665): its colour, light or dark, and the picture on its band. Nothing here reads or keeps
 * anything: who calls it gives the look, and gets the new one back. The colours are in themes.css, the shapes in persona.css.
 *
 *   letters(name)              the one or two letters beside a name
 *   freeColour(used)           a colour for a new persona that none of the others has, while there is one
 *   wear(look, root)           puts a look on a page; without one the page is as it was
 *   mark(persona)              the coloured square with the letters. It is not read out: the name always stands beside it
 *   tabIcon(look)              the colour as a picture for the tab of the browser, a Blob. The caller makes the address of it, and frees it. It has letters only
 *                              when the person typed some for it: a browser keeps such pictures with its history (security, 28 December 2026)
 *   openLook({ persona, change })   the box "Colour and look". change(look) is called at every press */
import { h } from './ui.js'
import { icon } from './icons.mjs'

export const COLOURS = { teal: 'Teal', amber: 'Amber', violet: 'Violet', blue: 'Blue', rose: 'Rose', green: 'Green', slate: 'Slate' }
export const MODES = { day: 'Light', night: 'Dark' }, BANDS = { hills: 'Hills', stars: 'Stars', plain: 'Plain' }, LANGS = { en: 'English', pt: 'Portuguese' }
const has = (set, key) => typeof key === 'string' && Object.hasOwn(set, key)

const parts = text => globalThis.Intl?.Segmenter ? [...new Intl.Segmenter().segment(text)].map(s => s.segment) : [...text]
const two = text => typeof text === 'string' ? parts(text.replace(/[\s\p{Cc}\p{Cf}]+/gu, '')).slice(0, 2).join('').slice(0, 16) : ''
/** A look as it may be used: what is not on our lists becomes the usual one. It can come from a file that somebody else made. lang (#74) is there only when it was chosen: without it the persona has the language of the browser. */
export const tidyLook = look => ({ colour: has(COLOURS, look?.colour) ? look.colour : 'teal', mode: has(MODES, look?.mode) ? look.mode : '', band: has(BANDS, look?.band) ? look.band : 'hills', tab: two(look?.tab), ...has(LANGS, look?.lang) && { lang: look.lang } })
/** A persona without a name yet, "Persona FB27" (persona-keys.mjs): the first two of its four, because all of them begin with P (cl-2.send.design). The same in nav.js. */
export function letters(name) {
    const four = /^Persona ([0-9A-F]{2})[0-9A-F]{2}$/.exec(name ?? ''); if (four) return four[1]
    const first = word => parts(word)[0].toUpperCase()
    return String(name ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(first).join('') || '?'
}
export function freeColour(used = []) {
    const all = Object.keys(COLOURS), count = c => used.filter(u => u === c).length
    return all.reduce((best, c) => count(c) < count(best) ? c : best)          // when all are taken: the one that is used least
}
export function wear(look, root = document.documentElement) {
    if (!look) return root.removeAttribute('data-persona')
    const { colour, mode } = tidyLook(look); root.setAttribute('data-persona', colour); if (mode) root.setAttribute('data-theme', mode)
}
export const mark = ({ name, look }) => h('span', { class: 'persona-mark', 'data-colour': tidyLook(look).colour, 'aria-hidden': 'true', translate: 'no' }, letters(name))
export function tabIcon(look) {
    const make = (tag, set, ...inside) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); e.append(...inside); return e }
    const { colour: which, tab: text } = tidyLook(look), colour = getComputedStyle(document.documentElement).getPropertyValue(`--sg-persona-${which}`).trim()
    const svg = make('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 32 32' }, make('rect', { width: 32, height: 32, rx: 8, fill: colour }), text ? make('text', { x: 16, y: 21.6, 'text-anchor': 'middle', 'font-family': 'system-ui, sans-serif', 'font-weight': 700, 'font-size': [...text].length > 1 ? 15 : 18, fill: 'white' }, text) : '')
    return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
}

export function openLook({ persona, change }) {
    let look = tidyLook(persona.look); look.mode ||= document.documentElement.getAttribute('data-theme') === 'night' ? 'night' : 'day'
    const press = (kind, value, ...inside) => h('button', { type: 'button', 'data-kind': kind, 'data-value': value, 'aria-pressed': String(look[kind] === value), onclick: () => {
        look = { ...look, [kind]: value }; for (const b of box.querySelectorAll(`[data-kind="${kind}"]`)) b.setAttribute('aria-pressed', String(b.dataset.value === value)); change({ ...look })
    } }, ...inside)
    const group = (words, kind, set, before = () => '') => h('fieldset', {}, h('legend', {}, words), h('div', {}, Object.entries(set).map(([value, text]) => press(kind, value, before(value), text))))
    const box = h('dialog', { class: 'persona-box persona-look', 'aria-labelledby': 'persona-look-title' }, h('div', { class: 'persona-in' },
        h('div', { class: 'persona-top' }, h('h2', { id: 'persona-look-title' }, 'Colour and look'), h('button', { type: 'button', class: 'persona-close', 'aria-label': 'Close', onclick: () => shut(box) }, icon('close'))),
        h('p', { class: 'persona-who' }, mark(persona), h('b', { translate: 'no' }, persona.name)),
        group('Colour', 'colour', COLOURS, colour => mark({ name: persona.name, look: { colour } })), group('Light or dark', 'mode', MODES), group('Picture on the band', 'band', BANDS),
        h('div', { class: 'persona-letters' }, h('label', { for: 'persona-letters' }, 'Letters on the icon of the tab'), h('input', { id: 'persona-letters', type: 'text', value: look.tab, maxlength: '16', autocomplete: 'off', 'aria-describedby': 'persona-letters-says', oninput: e => { look = { ...look, tab: two(e.target.value) }; change({ ...look }) } }),
            h('p', { class: 'persona-note', id: 'persona-letters-says' }, 'One or two, if you want some. Empty: only the colour. Whoever looks at the tabs or the history of this browser can see them.')),
        h('p', { class: 'persona-note', id: 'persona-lang-says' }, 'The language that you choose at the top of a page stays with this persona too.'),
        h('p', { class: 'persona-note' }, 'Only you see this. It is never on a card or a letter, so nobody can tell from it that two personas are the same person.')))
    return show(box)
}

/** Opens a box of ours over the page. A press beside it closes it, as Escape does; it leaves nothing behind, and the keyboard goes back to where it was. gone: called when it is closed, whichever way. */
const backTo = new WeakMap()
export function show(box, gone = () => {}) {
    backTo.set(box, { back: document.activeElement, gone }); box.addEventListener('click', e => { if (e.target === box) shut(box) }); box.addEventListener('close', () => shut(box))
    document.body.append(box); box.showModal(); return box
}
/** Closes it now. The browser says "close" only a moment later, and by then the next box may be open: that one must keep the keyboard. */
export function shut(box) {
    const { back, gone } = backTo.get(box) ?? {}; if (!backTo.delete(box)) return
    box.close(); box.remove(); gone(); if (back?.isConnected) back.focus()
}
