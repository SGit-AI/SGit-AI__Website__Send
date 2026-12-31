/* stars.mjs: a UUID as a star chart (Issues__Send #531, after the study of cg-1.send.design@dinis). Loaded at the first press, so the page of the tool stays as small as it was.
 * The same UUID gives the same chart on every device, and another UUID gives another one: each of the 16 bytes is one star. The sky has 16 slices, and the star of a byte stands in its own.
 * Its first four bits say how far from the middle, the next two where in the slice, and the last two how large. So nothing of the UUID is left out, and chart and UUID say the same.
 * The five parts of a UUID are five constellations, each with its colour and its own line, so that colour alone says nothing.
 *   star(byte, i)      ->  { x, y, r }, from -1 to 1
 *   draw(canvas, bytes, text)
 *   part(place)        ->  the part of the page: { show(bytes) } draws the first UUID of the tool, and the person can put another one beside it
 *   read(text)         ->  16 bytes, or null: with or without dashes, in braces, in capitals, or with urn:uuid: before it */
import { h, say, saveAs } from './common.mjs'
import { shape } from './ids.mjs'

const GROUPS = [[0, 4], [4, 6], [6, 8], [8, 10], [10, 16]], COLOURS = ['#7fe3d2', '#ffd873', '#ff9d8a', '#a9c7ff', '#e3b0ff'], LINES = [[], [14, 8], [3, 9], [22, 8, 3, 8], [8, 5]]
export const read = text => { const t = text.trim().replace(/^urn:uuid:/i, '').replace(/^\{(.*)\}$/, '$1'); return /^([0-9a-f]{32}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(t) ? Uint8Array.from(t.replaceAll('-', '').match(/../g), x => parseInt(x, 16)) : null }
export function star(byte, i) {
    const far = 0.2 + 0.72 * (byte >> 4) / 15, turn = (i + 0.2 + 0.2 * (byte >> 2 & 3)) / 16 * 2 * Math.PI - Math.PI / 2
    return { x: far * Math.cos(turn), y: far * Math.sin(turn), r: 0.014 + 0.011 * (byte & 3) }
}
/** not: the numbers of the stars that are other in the chart beside it; they get a ring. */
export function draw(canvas, bytes, text, not = []) {
    const n = canvas.width, high = canvas.height, c = canvas.getContext('2d'), half = n / 2, big = half * 0.96, at = p => [half + p.x * big, half + p.y * big], stars = [...bytes].map(star)
    c.fillStyle = '#071423'; c.fillRect(0, 0, n, high); c.strokeStyle = 'rgba(255, 255, 255, 0.13)'; c.lineWidth = n / 640
    for (const r of [0.2, 0.44, 0.68, 0.92]) { c.beginPath(); c.arc(half, half, r * big, 0, 7); c.stroke() }
    for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI - Math.PI / 2; c.beginPath(); c.moveTo(half + 0.2 * big * Math.cos(a), half + 0.2 * big * Math.sin(a)); c.lineTo(half + 0.92 * big * Math.cos(a), half + 0.92 * big * Math.sin(a)); c.stroke() }
    GROUPS.forEach(([from, to], g) => {
        c.strokeStyle = c.fillStyle = COLOURS[g]; c.lineWidth = n / 250; c.setLineDash(LINES[g].map(x => x * n / 640)); c.beginPath(); stars.slice(from, to).forEach((s, i) => c[i ? 'lineTo' : 'moveTo'](...at(s))); c.stroke(); c.setLineDash([])
        for (const s of stars.slice(from, to)) { const [x, y] = at(s); c.beginPath(); c.arc(x, y, s.r * big + n / 160, 0, 7); c.fillStyle = '#071423'; c.fill(); c.beginPath(); c.arc(x, y, s.r * big, 0, 7); c.fillStyle = COLOURS[g]; c.fill() }
    })
    c.strokeStyle = '#ffffff'; c.lineWidth = n / 160; for (const i of not) { const [x, y] = at(stars[i]); c.beginPath(); c.arc(x, y, stars[i].r * big + n / 45, 0, 7); c.stroke() }
    if (high > n) { c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; const parts = text.split('-'), rows = parts.length === 5 ? [parts.slice(0, 3).join('-') + '-', parts.slice(3).join('-')] : [text.slice(0, 16), text.slice(16)]; c.font = `600 ${(high - n) * 0.3}px ui-monospace, monospace`; rows.forEach((t, i) => c.fillText(t, half, n + (high - n) * (0.27 + 0.4 * i))) }
}

export function part(place) {
    const sky = () => h('canvas', { width: '1200', height: '1400', role: 'img', class: 't-sky' }), mine = sky(), theirs = sky(), verdict = h('p', { class: 't-verdict', role: 'status' }), did = h('p', { class: 't-says', role: 'status' }); let bytes = null; theirs.hidden = true
    const input = h('input', { type: 'text', id: 'other-uuid', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', class: 'mono' }), name = (canvas, b) => canvas.setAttribute('aria-label', `The star chart of ${shape(b)}`)
    function compare() {
        const b = read(input.value), not = b ? [...b.keys()].filter(i => b[i] !== bytes[i]) : []; theirs.hidden = !b; const ring = not.length <= 8 ? not : []          // two that have little in common need no rings
        draw(mine, bytes, shape(bytes), ring); if (b) { draw(theirs, b, shape(b), ring); name(theirs, b) }
        const text = !input.value.trim() ? '' : !b ? 'This is no UUID. It has 32 signs, 0 to 9 and A to F.' : not.length ? not.length === 1 ? 'Not the same. One star is different: it has a ring.' : ring.length ? `Not the same. ${not.length} stars are different: they have a ring.` : `Not the same. ${not.length} of the 16 stars are different.` : 'The same UUID.'
        verdict.dataset.same = String(!!b && !not.length); verdict.textContent = text
    }
    input.addEventListener('input', compare)
    place.replaceChildren(h('h2', { tabindex: '-1' }, 'Your first UUID as a star chart'), h('p', { class: 't-note' }, 'The same UUID gives the same chart, on every device. Each star is one part of it, and nothing is left out.'), h('div', { class: 't-skies' }, mine, theirs), h('label', { class: 't-label', for: 'other-uuid' }, 'Another UUID, to compare'), input, verdict,
        h('div', { class: 'h-btns' }, h('button', { type: 'button', class: 'btn secondary', id: 'save-stars', onclick: () => { draw(mine, bytes, shape(bytes)); mine.toBlob(b => { saveAs(b, `stars-${shape(bytes).slice(0, 8)}.png`, 'image/png'); compare(); say(did, 'Saved. Whoever sees the picture can read the UUID under it.') }, 'image/png') } }, 'Save the picture')), did)
    return { show(b) { bytes = b; name(mine, b); compare() }, focus() { place.querySelector('h2').focus() }, clear() { bytes = null; input.value = ''; mine.width = theirs.width = 0 } }
}
