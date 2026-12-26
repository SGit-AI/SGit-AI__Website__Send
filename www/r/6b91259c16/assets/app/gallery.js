/* gallery.js: every file of a zip or a folder as a card (issues 399 and 467, step 2). It loads only when the gallery is asked for. A card has a small
 * picture for a picture, the first words for a text or a Markdown file, and a sign with the ending for the rest, then the name and the size. The name only
 * says what a file may be: its first bytes say what it is, when it is unpacked. A card is filled only when it comes near the screen, two at a time (a picture alone), and
 * within limits; a file that is a trap (encrypted, damaged, too large) is never unpacked and gets only its sign. A movie gets its sign too: its first
 * frame would need the player, which costs more than a card is worth. What is shown is stripped of the marks that turn text around (U+202A to U+202E,
 * U+2066 to U+2069, U+200E, U+200F, U+061C), so a name cannot pretend to end in another way. */
import { h, bytesLabel } from './ui.js'
import { pictureType, ends } from './file-look.js'

const SIDE = 320, MOST_BYTES = 40 * 1024 * 1024, MOST_PIXELS = 25_000_000        // of a small picture, and of the picture that it is made from. A larger one keeps its sign and opens with a press: drawing many large ones would hold a phone up (security round 97)
const MOST_TEXT = 256 * 1024, WORDS = 180, AT_ONCE = 2, MOST_CARDS = 2000, DEPTH = 8           // a text is unpacked for its words only up to this size; the first words; how many cards are filled at a time; cards in all; how many folders are compared for two files with one name
const PICTURE = /^(png|jpe?g|webp|gif|heic|heif)$/, TEXT = /^(txt|text|md|markdown|csv|tsv|json|log|xml|ya?ml|ini|cfg|conf|toml|rst|tex|html?|css|m?js|ts|py|rb|go|rs|java|c|h|cpp|sh|sql)$/
export const plain = s => s.replace(/[\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/g, '')

/** The middle of a picture, as a small square canvas, or null when it is too large. An error when the browser cannot show it. */
export async function square(blob) {
    const url = URL.createObjectURL(blob), picture = new Image()
    try {
        await new Promise((ok, no) => { picture.onload = ok; picture.onerror = no; picture.src = url })
        const { naturalWidth: w, naturalHeight: t } = picture; if (!w || !t || w * t > MOST_PIXELS) return null
        const k = Math.min(1, SIDE / Math.min(w, t)), side = Math.min(w, t), one = h('canvas', { width: Math.max(1, Math.round(side * k)), height: Math.max(1, Math.round(side * k)) }), draw = one.getContext('2d')
        draw.imageSmoothingQuality = 'high'; draw.drawImage(picture, (w - side) / 2, (t - side) / 2, side, side, 0, 0, one.width, one.height)
        return one
    } finally { picture.removeAttribute('src'); URL.revokeObjectURL(url) }
}
/** The first words of a text: valid UTF-8 without control characters, the marks of Markdown at the start of a line left out, the spaces made one. */
function wordsOf(bytes, page) {
    let text; for (const cut of [4096, 4095, 4094, 4093]) { try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, cut)); break } catch { /* a letter cut at the end is not a fault */ } }
    if (text === undefined || /[\u0000-\u0008\u000b\u000e-\u001f\u007f]/.test(text)) return null
    // Of a Markdown file the words alone: a picture goes, a link keeps its words. Only the first 4 KB are here, and each piece has a limit
    if (page) text = text.replace(/!\[[^\[\]\n]{0,200}\]\([^()\n]{0,500}\)/g, '').replace(/\[([^\[\]\n]{0,200})\]\([^()\n]{0,500}\)/g, '$1').replace(/\*\*|__|~~|`+|\*(?=\w)|(?<=\w)\*/g, '')
    const words = plain(text).split('\n').map(l => l.replace(/^[\s#>*+|-]+/, '')).join(' ').replace(/\s+/g, ' ').trim()
    return words ? (words.length > WORDS ? `${words.slice(0, WORDS)}…` : words) : null
}

const cut = s => s?.length > 80 ? `${s.slice(0, 40)}…${s.slice(-39)}` : s          // a made-up folder can be thousands of letters long (security round 103). The opened file shows all of it
/** For files with the same name: the end of the folder that tells them apart, as short as it can be (#471). A file with a name of its own is not in it. */
export function placesOf(files) {
    const same = new Map(), places = new Map()
    for (const f of files) { const n = plain(f.name); if (!same.has(n)) same.set(n, []); same.get(n).push(f) }
    for (const group of same.values()) if (group.length > 1) {
        const folders = group.map(f => plain(f.folder).split('/'))
        for (let n = 1; n <= DEPTH; n++) {
            const last = folders.map(p => (n === DEPTH ? p : p.slice(-n)).join(' / ')), times = new Map(); for (const x of last) times.set(x, (times.get(x) ?? 0) + 1)
            group.forEach((f, i) => { if (!places.has(f) && (times.get(last[i]) === 1 || n === DEPTH)) places.set(f, last[i] || 'Not in a folder') })
        }
    }
    return places
}

/** all: every file of the zip, in order. unpack(file, most): its bytes. open(file, button): shows it, as a press on the list does. label(file): the size,
 *  or why it cannot be opened. { node, buttons, files, close }: buttons in the order of files. */
export function gallery(all, unpack, open, label = f => bytesLabel(f.size)) {
    if (!document.getElementById('gallery-css')) document.head.append(h('link', { rel: 'stylesheet', href: new URL('gallery.css', import.meta.url).href, id: 'gallery-css' }))
    const files = all.slice(0, MOST_CARDS), waiting = new Set(), urls = [], places = placesOf(files); let busy = 0, closed = false, drawing = Promise.resolve()
    const buttons = files.map(f => {
        const end = ends(f.name), name = plain(f.name), place = cut(places.get(f)), look = h('span', { class: 'zip-card-look', 'aria-hidden': 'true' }, h('span', { class: 'zip-sign' }, end.slice(0, 4).toUpperCase() || '?'))
        const b = h('button', { type: 'button', class: `zip-tile zip-card${f.stuck ? ' zip-card--stuck' : ''}`, 'aria-label': place ? `${name}, ${place}` : name, onclick: () => open(f, b) }, look, place && h('span', { class: 'zip-card-place' }, place), h('span', { class: 'zip-card-name' }, name), h('span', { class: 'zip-card-size' }, label(f)))
        b.kind = f.stuck ? null : PICTURE.test(end) ? 'picture' : TEXT.test(end) || !end ? 'text' : null; return b
    }), fileOf = new Map(buttons.map((b, i) => [b, files[i]]))
    const near = new IntersectionObserver(seen => { for (const { target, isIntersecting } of seen) waiting[isIntersecting ? 'add' : 'delete'](target); for (let k = busy; k < AT_ONCE; k++) work() }, { rootMargin: '300px' })
    for (const b of buttons) if (b.kind) near.observe(b)

    async function work() {
        busy++
        for (let b; !closed && ([b] = waiting) && b;) {
            waiting.delete(b); near.unobserve(b); const file = fileOf.get(b), look = b.firstChild
            const made = await (b.kind === 'picture' ? small(file) : unpack(file, MOST_TEXT).then(x => wordsOf(x, /\.(md|markdown)$/i.test(file.name)))).catch(() => null)          // one unpacking for each card
            if (closed) break
            if (made instanceof Blob) { const url = URL.createObjectURL(made); urls.push(url); look.replaceChildren(h('img', { src: url, alt: '' })); b.classList.add('zip-card--picture') }
            else if (typeof made === 'string') { look.replaceChildren(h('span', { class: 'zip-words' }, made)); b.classList.add('zip-card--words') }
        }
        busy--
    }
    async function small(file) {          // one picture at a time, so never two large ones stand in the memory at once; texts go beside it
        const before = drawing; let done; drawing = new Promise(ok => { done = ok }); await before
        try {
            const bytes = await unpack(file, MOST_BYTES), type = pictureType(bytes) ?? (String.fromCharCode(...bytes.subarray(4, 12)).match(/^ftyp(hei[cxs]|mif1)$/) && 'image/heic'); if (!type || closed) return null          // a HEIC gets its small picture only where this browser draws one (#467, step 5)
            if (type === 'image/heic') { const size = await import('../secret/heic-jpeg.mjs').then(m => m.shownSize(new Blob([bytes]))); if (!size || size.pixels > MOST_PIXELS) return null }          // read before any decode, the limit of a card (security round 105)
            const one = await square(new Blob([bytes], { type })); return one && await new Promise(ok => one.toBlob(ok, 'image/webp', 0.8))
        } finally { done() }
    }
    const more = all.length > files.length && h('p', { class: 'muted' }, `The first ${files.length.toLocaleString('en-GB')} are here. The list has all of them.`)
    return { node: h('div', {}, h('ul', { class: 'zip-pictures zip-cards' }, buttons.map(b => h('li', {}, b))), more), buttons, files, close() { closed = true; near.disconnect(); waiting.clear(); for (const url of urls) URL.revokeObjectURL(url) } }
}
