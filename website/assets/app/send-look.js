/* send-look.js: what somebody is about to send, on the page that sends (issue 418), so that they see that it is the right file. It is their own file, and it is looked at in this browser
 * only: nothing is uploaded, and nothing of it is kept or written on the picture that they hand over. It loads when a file is chosen.
 *
 *   lookBefore(file, items, use)  ->  { node, close }
 *     use     called with the file that goes: the photo without its hidden data (issue 450), or again with the one as it was chosen
 *     items   the files of a folder, or several files, that went into one zip: [{ path, file }]
 *
 * By the first bytes, with the same rules as at the other side (file-look.js): a photo is a photo, a movie its first image, a text its first lines, a folder its first pictures. Everything
 * else is a large sign with its kind, and so is a photo that this browser cannot show, such as HEIC in most of them. Only the beginning of a file is read into memory, and never all of a large one. */
import { h, bytesLabel } from './ui.js'
import { pictureType, mediaType, textOf, kindOf, ends, plainName, MOST_PIXELS } from './file-look.js'
import { square } from './gallery.js'

/** The look of this and of the page after the sending. It comes with the code, and not with the page. */
let styles = null
export const styled = () => styles ??= new Promise(ok => { const link = h('link', { rel: 'stylesheet', href: '/assets/send-file.css', onload: ok, onerror: ok }); document.head.append(link) })

const START = 64 * 1024, LINES = 12, LETTERS = 700, TILES = 4, LOOKED = 60, PATIENCE = 5000
const start = async file => new Uint8Array(await file.slice(0, START).arrayBuffer())

/** A long name in the box that sends: on a small phone its start and its end, with the ending, and one press or key shows all of it (issue 437).
 *  A screen reader gets the whole name. send.js draws the list again at times, so a watch puts it back each time, before the page is painted. */
const LONG = 20, part = (c, from, to) => c.slice(from, to).join('')
function shortNames() {
    const box = document.querySelector('#picked'); if (!box) return () => {}
    const fit = () => { for (const s of box.querySelectorAll('li > span.mono:not([data-short])')) {
        const full = s.textContent, c = [...full]; if (c.length <= LONG) continue
        const whole = h('span', { class: 'name-full', tabindex: '-1' }, full), b = h('button', { type: 'button', class: 'name-short', 'aria-label': `${full}. Show the whole name` }, h('span', {}, `${part(c, 0, 8)}…`), h('wbr'), h('span', {}, part(c, -8)))          // two short pieces that each stay whole: two lines at most, whatever the font
        b.addEventListener('click', () => { s.dataset.whole = ''; whole.focus() }); s.dataset.short = ''; s.replaceChildren(whole, b)
    } }
    fit(); const watch = new MutationObserver(fit); watch.observe(box, { childList: true, subtree: true }); return () => watch.disconnect()
}

// ---------- the hidden data of a photo (issue 450): it comes off before anything else is made of the file, unless the person says to send it as it is ----------
const SAY = { place: 'place', time: 'time', phone: 'phone', numbers: 'its own numbers', text: 'notes' }
const and = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
const upper = t => t.charAt(0).toUpperCase() + t.slice(1)
/** The line under the file. use(file): the file that goes now, the cleaned one or the one as it was chosen. Gives a function that takes the line away. */
async function photoData(file, items, use) {
    const row = document.querySelector('#send-form .picked-row'); if (!row) return () => {}
    const line = h('div', { class: 'photo-data', id: 'photo-data', role: 'status' }), gone = () => line.remove()
    if (items) {                                                                    // a zip: several.js cleaned each photo in it before it was made
        const done = items.filter(i => i.photo?.length), raw = items.filter(i => i.uncleaned)
        const what = and([...new Set(done.flatMap(i => i.photo))].map(f => SAY[f]))
        if (done.length) line.append(h('p', {}, `${upper(what)} removed from ${done.length === 1 ? 'one photo' : `${done.length.toLocaleString('en-GB')} photos`} in it. To send a photo as it is, choose it alone.`))
        if (raw.length) line.append(h('p', {}, `${raw.length === 1 ? 'One file' : `${raw.length.toLocaleString('en-GB')} files`} in it, HEIC photos or movies, can hold the place where they were taken. We cannot take it off those yet.`))
        if (line.childNodes.length) row.after(line); return gone
    }
    const data = await import('../secret/photo-data.mjs'), kind = data.kindOf(await start(file).catch(() => new Uint8Array(0)))
    if (kind === 'heic' || kind === 'movie') { line.append(h('p', {}, kind === 'heic' ? 'A photo of this kind can hold the place where it was taken. We cannot take it off this kind yet, so it goes as it is.' : 'A movie can hold the place where it was filmed. We cannot take it off yet, so it goes as it is.')); row.after(line); return gone }
    if (!kind) return gone
    const r = await data.strip(file)          // a large photo is not read whole: only its blocks of data, and the picture 256 KB at a time
    if (r.unchanged) { line.append(h('p', {}, 'We could not read the hidden data of this photo safely, so nothing was taken off. It goes as it is.')); row.after(line); return gone }
    if (!r.removed.length) return gone
    const clean = new File([r.blob], file.name, { type: file.type, lastModified: file.lastModified }); use(clean)
    if (!r.found.length) return gone                                                // nothing that says where, when or who: no line, no question
    const what = and(r.found.map(f => SAY[f])), says = h('p', {}), list = h('details', {}, h('summary', {}, 'What was in it?'), h('ul', {}, ...r.found.map(f => h('li', {}, upper(data.FOUND[f])))))
    const swap = h('button', { type: 'button', class: 'link', id: 'photo-as-is' })
    let asIs = false
    const draw = () => {
        says.replaceChildren(asIs ? (r.found.includes('place') ? 'This photo says where it was taken.' : `This photo goes with its ${what}.`) : `${upper(what)} removed from this photo.`)
        swap.textContent = asIs ? 'Take it off again' : 'Send it as it is'
    }
    swap.addEventListener('click', () => { asIs = !asIs; use(asIs ? file : clean); draw() })
    draw(); line.append(says, h('p', { class: 'photo-data-more' }, swap), list); row.after(line)
    return gone
}

export async function lookBefore(file, items, use = () => {}) {
    await styled(); const unwatch = shortNames(), unline = await photoData(file, items, use).catch(() => () => {})
    const name = plainName(file.name), urls = [], bytes = await start(file).catch(() => new Uint8Array(0))
    const url = type => { const u = URL.createObjectURL(file.slice(0, file.size, type)); urls.push(u); return u }
    const kind = file.size ? kindOf(bytes, name) : 'Empty file'
    let inside = null
    try { inside = items ? await pictures(items) : await photo(bytes, name, url) ?? await movie(bytes, name, url) ?? text(file, bytes) } catch { /* then the sign */ }
    const sign = !inside && h('div', { class: 'look-sign' }, h('span', { class: 'look-end', 'aria-hidden': 'true' }, ends(name).slice(0, 5) || '?'), h('span', {}, items ? 'Several files in one zip' : mediaType(bytes) ? `${mediaType(bytes).name} ${mediaType(bytes).tag === 'video' ? 'movie' : 'sound'}` : kind))
    return { node: h('figure', { class: 'look', id: 'look' }, h('div', { class: 'look-in' }, inside || sign), h('figcaption', {}, h('strong', {}, name || 'A file'), ' ', h('span', { class: 'muted' }, items ? `${items.length.toLocaleString('en-GB')} files, ${bytesLabel(file.size)}` : bytesLabel(file.size)))), close() { unwatch(); unline(); for (const u of urls) URL.revokeObjectURL(u) } }
}

/** A photo as it is. The kinds that only some browsers know are tried too: this is the person's own file, and an <img> runs nothing. */
async function photo(bytes, name, url) {
    const type = pictureType(bytes) ?? { 'HEIC picture': 'image/heic', 'AVIF picture': 'image/avif' }[kindOf(bytes, name)]; if (!type) return null
    const img = h('img', { alt: `The picture ${name}` })
    const good = await new Promise(ok => { img.onload = () => ok(img.naturalWidth * img.naturalHeight <= MOST_PIXELS); img.onerror = () => ok(false); img.src = url(type) })
    if (good) return img
    img.removeAttribute('src'); return null
}
/** The first image of a movie, drawn once. The movie itself does not stay on the page. */
async function movie(bytes, name, url) {
    const media = mediaType(bytes); if (media?.tag !== 'video') return null
    const x = h('video', { muted: true, playsinline: true, preload: 'auto' }); x.muted = true
    try {
        const there = event => new Promise((ok, no) => { x.addEventListener(event, ok, { once: true }); x.onerror = no; setTimeout(no, PATIENCE) })
        const loaded = there('loadeddata'); x.src = url(media.type); await loaded
        if (!x.videoWidth) return null
        const moved = there('seeked'); x.currentTime = Math.min(.1, (x.duration || 1) / 2); await moved          // the very first one is often black
        const k = Math.min(1, 960 / Math.max(x.videoWidth, x.videoHeight)), still = h('canvas', { width: Math.max(1, Math.round(x.videoWidth * k)), height: Math.max(1, Math.round(x.videoHeight * k)), role: 'img', 'aria-label': `The first image of the movie ${name}` })
        still.getContext('2d').drawImage(x, 0, 0, still.width, still.height); return still
    } finally { x.onerror = null; x.removeAttribute('src'); x.load() }
}
/** The first lines. The end of the piece that was read can be in the middle of a letter. */
function text(file, bytes) {
    let words = null
    for (let cut = 0; cut < (file.size > bytes.length ? 4 : 1) && words === null; cut++) words = textOf(bytes.subarray(0, bytes.length - cut))
    if (!words?.trim()) return null
    const some = words.split('\n', LINES).join('\n').slice(0, LETTERS).replace(/[\ud800-\udbff]$/, '')
    return h('pre', { class: 'look-text', translate: 'no' }, some, some.length < words.length && '\n…')
}
/** The first pictures of a folder, small, one after another so that never two large ones are in the memory. */
async function pictures(items) {
    const tiles = []
    for (const { path, file } of items.slice(0, LOOKED)) {
        if (tiles.length === TILES) break
        const type = pictureType(await start(file).catch(() => new Uint8Array(0))), one = type && await square(file.slice(0, file.size, type)).catch(() => null)
        if (one) { one.setAttribute('role', 'img'); one.setAttribute('aria-label', `The picture ${plainName(path)}`); tiles.push(one) }
    }
    return tiles.length ? h('div', { class: `look-tiles look-tiles--${tiles.length}` }, tiles) : null
}
