/* photo-said.js: somebody opened a photo that says where it was taken (Issues__Send #450): one quiet line under it, what is in it behind the line, and "Save it
 * without this" beside "Save the file". Loaded late, from open-file.js and zip-look.js, so no page gets heavier. A photo that says nothing gets no word.
 * The photo is read in this browser by ../secret/photo-read.mjs and cleaned by ../secret/photo-data.mjs, the code that Send uses before it encrypts one. */
import { h, saveAs } from './ui.js'

const join = list => list.filter(Boolean).join(', ')
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const when = t => { const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/.exec(t); return m && +m[2] >= 1 && +m[2] <= 12 ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}, ${m[4]}:${m[5]}` : t }
/** bytes: of the opened file; file: its name; row: the row with "Save the file", which the line goes before and the button into. box: the card, for a picture with a briefing in it (#857), which can be shown there. forOne: the file came encrypted for the key in this browser (#1323). */
export async function under(bytes, file, row, box, { forOne = false } = {}) {
    const [{ details }, data] = await Promise.all([import('../secret/photo-read.mjs'), import('../secret/photo-data.mjs')]), blob = new Blob([bytes])
    const kind = data.kindOf(bytes.subarray(0, 16)); if (!['jpeg', 'png', 'webp', 'heic'].includes(kind)) return
    if (box && kind === 'png' && await data.carries(blob)) await import('./picture-file-look.js').then(m => m.offer(blob, row, box, { forOne })).catch(() => {})
    const d = await details(blob), phone = join([[d.phone?.make, d.phone?.model].filter(Boolean).join(' '), d.phone?.software]), names = join(Object.values(d.names ?? {})), where = d.place || d.where, people = join(d.people ?? [])
    if (!where && !people && !d.time && !phone && !names && !d.numbers?.length) return          // it says nothing: no word
    const list = h('ul', {},
        d.place && h('li', {}, `The place: ${d.place.lat.toFixed(5)}, ${d.place.lon.toFixed(5)}, to within about ${d.place.within === 1 ? 'a metre' : `${d.place.within.toLocaleString('en-GB')} metres`}`),
        d.where && h('li', {}, `The place, in words: ${d.where}`), people && h('li', {}, `People in it: ${people}`),
        d.time && h('li', {}, `When: ${when(d.time)}`), phone && h('li', {}, `The phone or camera: ${phone}`), names && h('li', {}, `Names and words: ${names}`),
        d.numbers?.length > 0 && h('li', {}, `Numbers of its own: ${d.numbers.map(([w]) => w.toLowerCase()).join(', ')}`))
    const line = h('div', { class: 'photo-said', id: 'photo-said' }, h('p', {}, where ? 'This photo says where it was taken.' : people ? 'This photo names the people in it.' : 'This photo says when it was taken, or with what.', ' ', h('span', { class: 'muted' }, 'Think before you pass it on.')),
        h('details', {}, h('summary', {}, 'What is in it?'), list))
    if (!document.getElementById('photo-said-css')) document.head.append(h('link', { rel: 'stylesheet', href: new URL('photo-said.css', import.meta.url).href, id: 'photo-said-css' }))
    row.before(line)
    if (!data.WHOLE.includes(kind)) return void line.append(h('p', { class: 'muted' }, 'This kind of photo cannot be cleaned here yet.'))
    const did = h('span', { class: 'muted', role: 'status' }), go = h('button', { type: 'button', class: 'btn secondary', id: 'save-without' }, 'Save it without this')
    go.addEventListener('click', async () => {
        go.disabled = true
        try { const r = await data.strip(blob); if (r.unchanged) did.textContent = ` ${r.say ?? 'This photo does not read as it should, so it could not be cleaned.'}`; else { saveAs(r.blob, file, blob.type || { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' }[kind]); did.textContent = [` Saved as ${file}, without it.`, ...(r.notes ?? [])].join(' ') } }
        finally { go.disabled = false }
    })
    row.append(go, did)
}
