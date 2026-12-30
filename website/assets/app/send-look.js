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

// ---------- the hidden data of a photo (issue 450, security round 71): it comes off before anything else is made of the file, unless the person says to send it as it is ----------
const SAY = { place: 'place', time: 'time', phone: 'phone', numbers: 'its own numbers', preview: 'a small preview', picture: 'a second picture', text: 'notes' }
const and = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
const upper = t => t.charAt(0).toUpperCase() + t.slice(1)
const AS_IT_IS = { movie: 'A movie can hold the place where it was filmed. We cannot take it off a movie, so it goes as it is.', zip: 'Photos inside a zip that you were given go as they were: we do not open it. To take their hidden data off, choose the photos themselves.' }
const KIND_AS_IT_IS = 'A photo of this kind can hold the place where it was taken. We cannot take it off this kind, so it goes as it is.'
const ODD = 'We could not read this photo safely, so its hidden data was not taken off. It goes as it is, with the place where it was taken if it holds one.'
/** A name that holds when a photo was taken, as phones write it: IMG_20261225_101112.jpg, PXL_20261225…, 2026-12-25 10.11.12.jpg */
const dated = name => /(19|20)\d{2}[-_.]?[01]\d[-_.]?[0-3]\d/.test(name)
/** What the browser draws: its width and height, or null. The result has to be the same size as the original, or the original goes (security round 71). */
async function drawn(blob) { const u = URL.createObjectURL(blob), i = new Image(); i.src = u; try { await i.decode(); return `${i.naturalWidth}x${i.naturalHeight}` } catch { return null } finally { URL.revokeObjectURL(u) } }
const LOST = { quality: 'A little quality, because a JPEG is compressed again', hdr: 'The extra brightness for HDR screens', depth: 'The depth, which some apps use to blur the background' }
const mb = n => n < 0.1 * 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024)).toLocaleString('en-GB')} KB` : `${(n / 1024 / 1024).toLocaleString('en-GB', { maximumFractionDigits: 1 })} MB`
/** A HEIC that this browser drew again as a JPEG (Issues__Send #461): one line, and behind it the sizes, what does not come along, and "Send it as it is". */
function asJpeg(file, j, line, row, use, gone) {
    const jpeg = new File([j.blob], `${file.name.replace(/\.(heic|heif|hif)$/i, '') || 'photo'}.jpg`, { type: 'image/jpeg', lastModified: file.lastModified })
    const box = document.querySelector('#file'); let asIs = box?.dataset.kept === String(file.size); delete box?.dataset.kept          // from the photo tool, kept on purpose (#451)
    const says = h('summary', {}), note = h('p', { class: 'muted' }), list = h('ul', {}, ...j.lost.map(k => h('li', {}, LOST[k]))), swap = h('button', { type: 'button', class: 'link', id: 'photo-as-is' })
    const draw = () => {
        says.textContent = asIs ? 'This photo goes as a HEIC, as it is' : 'Made into a JPEG, without place, time and phone'
        note.textContent = asIs ? 'It goes with all that it holds, with the place where it was taken if it holds one.' : 'This browser drew the picture again, so nothing hidden comes along. Nor does this:'
        list.hidden = asIs; swap.textContent = asIs ? 'Make it a JPEG again' : 'Send it as it is'
    }
    swap.addEventListener('click', () => { asIs = !asIs; use(asIs ? file : jpeg); draw() })
    line.append(h('details', {}, says, note, list, h('p', { id: 'photo-sizes' }, `HEIC ${mb(file.size)}, JPEG ${mb(jpeg.size)}, both ${j.width.toLocaleString('en-GB')} by ${j.height.toLocaleString('en-GB')} dots.`), h('p', {}, swap)))
    use(asIs ? file : jpeg); draw(); row.after(line); return gone
}
/** The line under the file. use(file): the file that goes now. It stands there before the press on send, so that the person decides. Gives a function that takes the line away. */
async function photoData(file, items, use) {
    const row = document.querySelector('#send-form .picked-row'); if (!row) return () => {}
    const line = h('div', { class: 'photo-data', id: 'photo-data', role: 'status' }), gone = () => line.remove(), say = text => { line.append(h('p', {}, text)); row.after(line); return gone }
    if (items) {                                                                    // a zip that we made: several.js cleaned each photo in it first
        const done = items.filter(i => i.photo?.length), raw = items.filter(i => i.uncleaned)
        const what = and([...new Set(done.flatMap(i => i.photo))].map(f => SAY[f]))
        if (done.length) line.append(h('p', {}, `${upper(what)} removed from ${done.length === 1 ? 'one photo' : `${done.length.toLocaleString('en-GB')} photos`} in it. To send a photo as it is, choose it alone.`))
        const jpegs = items.filter(i => i.jpeg).length          // HEIC photos that this browser drew again as JPEG (#461)
        if (jpegs) line.append(h('p', {}, `${jpegs === 1 ? 'One HEIC photo' : `${jpegs.toLocaleString('en-GB')} HEIC photos`} in it made into ${jpegs === 1 ? 'a JPEG' : 'JPEGs'}, without place, time and phone.`))
        const small = items.filter(i => i.preview).length          // a HEIC with a small preview that stays (security round 86)
        if (small) line.append(h('p', {}, `A small preview stays in ${small === 1 ? 'one photo' : `${small.toLocaleString('en-GB')} photos`} in it. It can show the picture before it was cropped.`))
        if (raw.length) line.append(h('p', {}, `${raw.length === 1 ? 'One file' : `${raw.length.toLocaleString('en-GB')} files`} in it can hold the place where they were taken, and we could not take it off: ${raw.slice(0, 3).map(i => i.path).join(', ')}${raw.length > 3 ? ' and more' : ''}. They go as they are.`))
        if (line.childNodes.length) row.after(line); return gone
    }
    const data = await import('../secret/photo-data.mjs'), kind = data.kindOf(await start(file).catch(() => new Uint8Array(0)))
    if (!kind) return /^image\/(?!svg)/.test(file.type) ? say(KIND_AS_IT_IS) : gone          // JPEG XL, and what else a browser calls an image
    if (kind === 'zip' && !/\.zip$/i.test(file.name)) return gone          // a document that is a zip inside
    if (!data.WHOLE.includes(kind)) return say(AS_IT_IS[kind] ?? KIND_AS_IT_IS)
    if (kind === 'heic') { const j = await import('../secret/heic-jpeg.mjs').then(m => m.toJpeg(file)).catch(() => ({})); if (j.blob && await drawn(j.blob) === `${j.width}x${j.height}`) return asJpeg(file, j, line, row, use, gone) }          // the JPEG goes through the check that draws it, as every cleaned photo does          // where this browser can show a HEIC, it goes as a JPEG (#461); else it is cleaned in place
    const r = await data.strip(file)          // a large photo is not read whole: only its blocks of data, and the picture 256 KB at a time
    if (r.carries) return say(r.say)
    if (r.unchanged) { if (kind !== 'heic') return say(ODD); line.append(h('p', {}, KIND_AS_IT_IS)); return say(r.say) }          // HEIC: the line of before, and why
    const notes = () => { for (const t of r.notes ?? []) line.append(h('p', {}, t)); if (line.childNodes.length) row.after(line); return gone }          // the small preview of a HEIC, said also when nothing else is (round 86)
    if (!r.removed.length) return notes()
    let clean = r.removed.length ? new File([r.blob], file.name, { type: file.type, lastModified: file.lastModified }) : file
    if (clean !== file && kind !== 'heic') { const [a, b] = await Promise.all([drawn(file), drawn(clean)]); if (a !== b) return say(ODD) }          // most browsers cannot draw HEIC: photo-heic.mjs proves its result by reading it again
    if (!r.found.length) { use(clean); return notes() }          // nothing that says where, when or who: no line, no question
    const ext = (/\.[a-z0-9]{1,5}$/i.exec(file.name)?.[0] ?? '.jpg').toLowerCase(), plain = `photo${ext}`
    const box = document.querySelector('#file'), kept = box?.dataset.kept === String(file.size); delete box?.dataset.kept          // from the photo tool, with what the person kept or wrote (#451): said once, on the box, because a browser may make a new File of it
    let asIs = kept, renamed = false
    const now = () => { const f = asIs ? file : clean; return renamed ? new File([f], plain, { type: f.type, lastModified: f.lastModified }) : f }
    // One line, and all the rest behind it: what is taken care of already does not ask for anything (Issues__Send #450)
    const says = h('summary', {}), swap = h('button', { type: 'button', class: 'link', id: 'photo-as-is' }), name = h('button', { type: 'button', class: 'link', id: 'photo-name' }), note = h('p', { class: 'muted' })
    const first = r.found.filter(f => ['place', 'time', 'phone'].includes(f)), what = and((first.length ? first : r.found).map(f => SAY[f]))
    const draw = () => {
        says.textContent = asIs ? (r.found.includes('place') ? 'This photo says where it was taken' : `This photo goes with its ${what}`) : `${upper(what)} removed`
        line.classList.toggle('photo-data--as-is', asIs); note.textContent = asIs ? 'It goes with all of this:' : 'All of this came off. The picture itself is the same, to the last dot.'
        swap.textContent = asIs ? 'Take it off again' : 'Send it as it is'
        name.textContent = renamed ? `Keep the name ${file.name}` : `Its name says when it was taken. Call it ${plain}`; name.parentNode.hidden = !dated(file.name)          // offered, never forced
    }
    const more = h('details', {}, says, note, h('ul', {}, ...r.found.map(f => h('li', {}, upper(data.FOUND[f])))), h('p', {}, swap), h('p', {}, name))
    const change = () => { use(now()); draw() }
    swap.addEventListener('click', () => { asIs = !asIs; change() }); name.addEventListener('click', () => { renamed = !renamed; change() })
    if (clean !== file && !asIs) use(clean)
    draw(); line.append(more, ...(r.notes ?? []).map(t => h('p', { class: 'muted' }, t))); row.after(line)          // a small preview that stays in a HEIC
    return gone
}

/** The code for it did not load, or broke: that is never silent. */
function notCleaned(file, items) {
    if (!items && !/^image\//.test(file.type)) return () => {}
    const line = h('div', { class: 'photo-data', id: 'photo-data', role: 'status' }, h('p', {}, ODD)); document.querySelector('#send-form .picked-row')?.after(line); return () => line.remove()
}

export async function lookBefore(file, items, use = () => {}) {
    await styled(); const unwatch = shortNames(), unline = await photoData(file, items, use).catch(() => notCleaned(file, items))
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
export async function movie(bytes, name, url) {
    const media = mediaType(bytes); if (media?.tag !== 'video') return null
    const x = h('video', { muted: true, playsinline: true, preload: 'auto' }); x.muted = true
    try {
        const there = event => new Promise((ok, no) => { x.addEventListener(event, ok, { once: true }); x.onerror = no; setTimeout(no, PATIENCE) })
        const loaded = there('loadeddata'); x.src = url(media.type); await loaded
        if (!x.videoWidth) return null
        const moved = there('seeked'); x.currentTime = Math.min(.1, (x.duration || 1) / 2)          // the very first one is often black
        const painted = frame(x); await moved; await painted
        const k = Math.min(1, 960 / Math.max(x.videoWidth, x.videoHeight)), still = h('canvas', { width: Math.max(1, Math.round(x.videoWidth * k)), height: Math.max(1, Math.round(x.videoHeight * k)), role: 'img', 'aria-label': `The first image of the movie ${name}` })
        const pen = still.getContext('2d'); pen.drawImage(x, 0, 0, still.width, still.height)
        still.film = { width: x.videoWidth, height: x.videoHeight, seconds: x.duration }          // for preview.mjs
        return pen.getImageData(0, 0, still.width, still.height).data.some(v => v) ? still : null          // nothing was drawn: then the sign, and not a black picture
    } finally { x.onerror = null; x.removeAttribute('src'); x.load() }
}
/** When the image that was asked for is there to draw. "seeked" can come a moment before that, and then nothing is drawn. Some browsers have no such signal, and it does not come when the image stays the same: SOON is enough then. */
const SOON = 500
export const frame = x => new Promise(ok => {
    setTimeout(ok, SOON); const each = (_, now) => now.mediaTime > 0 || !x.seeking ? ok() : x.requestVideoFrameCallback(each)
    x.requestVideoFrameCallback?.(each)
})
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
