/* photo-data.mjs: /tools/photo-data/ (Issues__Send #451, the first slice: see and remove). What a photo says, in the order that matters, and a clean copy.
 * The photo is read in this browser by ../secret/photo-read.mjs, and cleaned by ../secret/photo-data.mjs, the same module that Send uses before it encrypts a photo.
 * Nothing is sent: the policy of this page refuses every connection, and the only address outside it is the map link, which says first who gets to know the place.
 * Every value is the photo's own text, so it is put on the page as text only. */
import { $, h, say, saveAs, leaving } from './common.mjs'

const MOST = 50, urls = []
let shown = [], round = 0

function clear() { round++; for (const u of urls) URL.revokeObjectURL(u); urls.length = 0; shown = []; $('list').replaceChildren(); $('all-row').hidden = true; say($('says'), '') }

async function take(files) {
    const mine = ++round, picked = [...files].slice(0, MOST); clear(); round = mine
    if (!picked.length) return
    say($('says'), picked.length === 1 ? 'Reading the photo, in this browser…' : `Reading ${picked.length} photos, in this browser…`)
    const [{ details }, data] = await Promise.all([import('../secret/photo-read.mjs'), import('../secret/photo-data.mjs')]); if (mine !== round) return
    for (const file of picked) {
        const d = await details(file).catch(() => ({ why: 'This photo could not be read.', rows: [], numbers: [], notes: [], phone: {}, names: {} })); if (mine !== round) return
        const one = { file, d }; shown.push(one); $('list').append(card(one, data))
    }
    $('all-row').hidden = shown.filter(s => data.CLEANED.includes(s.d.kind)).length < 2
    say($('says'), files.length > MOST ? `The first ${MOST} are shown.` : '')
}

const join = parts => parts.filter(Boolean).join(', ')
const said = d => !!(d.place || d.time || join(Object.values(d.phone ?? {})) || join(Object.values(d.names ?? {})) || d.numbers?.length || d.notes?.length)

/** One photo: what it says, everything, and the clean copy. */
function card(one, data) {
    const { file, d } = one, box = h('section', { class: 't-card t-photo', 'aria-label': file.name })
    const picture = ['jpeg', 'png', 'webp', 'gif'].includes(d.kind) && (() => { const u = URL.createObjectURL(file); urls.push(u); return h('img', { class: 't-photo-look', src: u, alt: '' }) })()
    box.append(h('div', { class: 't-photo-head' }, picture || '', h('div', {}, h('h2', { class: 't-photo-name' }, file.name), h('p', { class: 't-note' }, `${(file.size / 1024 / 1024).toLocaleString('en-GB', { maximumFractionDigits: 2 })} MB`))))
    box.append(h('h3', {}, 'What it says about you'), says(d))
    if (d.why) box.append(h('p', { class: 't-msg' }, d.why))
    if (d.rows?.length || d.xmp || d.notes?.length) box.append(everything(d))
    const did = h('p', { class: 't-says', role: 'status' })
    if (data.CLEANED.includes(d.kind) && said(d)) {
        const go = h('button', { type: 'button', class: 'btn' }, 'Remove it all and save')
        go.addEventListener('click', async () => {
            go.disabled = true
            try {
                const r = one.clean ??= await data.strip(file)
                if (r.unchanged) { did.textContent = 'This photo does not read as it should, so it was not changed. Nothing of it was saved.'; return }
                saveAs(r.blob, file.name, file.type || 'image/jpeg')
                const left = await (await import('../secret/photo-read.mjs')).details(r.blob)
                did.textContent = said(left) ? 'Saved. Something is still in the copy: look at it before you send it.' : 'Saved, as a copy with nothing of this left in it. Not one dot of the picture changed.'
            } finally { go.disabled = false }
        })
        box.append(h('div', { class: 'h-btns' }, go), did)
    }
    return box
}

/** The place, the time, the phone, the names, the numbers: in this order, in plain words. */
function says(d) {
    const list = h('ul', { class: 't-says-list' }), item = (label, ...rest) => list.append(h('li', {}, h('strong', {}, label), ' ', ...rest))
    if (d.place) {
        const { lat, lon, alt, within, direction } = d.place, where = `${lat.toFixed(5)}, ${lon.toFixed(5)}`
        const map = h('a', { href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`, target: '_blank', rel: 'noopener noreferrer' }, 'Show it on OpenStreetMap')
        item('The place:', h('span', { class: 'mono', translate: 'no' }, where), `, to within about ${within.toLocaleString('en-GB')} metres${alt !== null ? `, ${alt} metres high` : ''}${direction !== null ? `, looking ${direction}°` : ''}.`,
            h('details', { class: 't-map' }, h('summary', {}, 'Show it on a map'), h('p', {}, 'OpenStreetMap gets to know this place, and that somebody looked at it, when you press this. This page tells nobody.'), h('p', {}, map)))
    }
    if (d.time) item('When:', d.time)
    const phone = join([[d.phone?.make, d.phone?.model].filter(Boolean).join(' '), d.phone?.software, d.phone?.lens]); if (phone) item('The phone or camera:', phone)
    const names = join([d.names?.author, d.names?.rights, d.names?.title, d.names?.description]); if (names) item('Names and words:', names)
    if (d.numbers?.length) item('Numbers of its own:', join(d.numbers.map(([what, n]) => `${what} ${n}`)))
    if (d.notes?.length) item('Notes:', join(d.notes.map(n => `${n.name}: ${n.value}`)))
    if (!list.childNodes.length) list.append(h('li', {}, d.why ? 'Nothing is shown.' : 'Nothing in it says where, when or who.'))
    return list
}

/** "Everything": every tag as a table, the XMP as text, and the notes. */
function everything(d) {
    const table = h('table', { class: 't-table' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Part'), h('th', { scope: 'col' }, 'Name'), h('th', { scope: 'col' }, 'Value'))),
        h('tbody', {}, ...d.rows.map(r => h('tr', {}, h('td', {}, r.group), h('td', {}, r.name), h('td', { translate: 'no' }, r.value))), ...(d.notes ?? []).map(n => h('tr', {}, h('td', {}, 'Text'), h('td', {}, n.name), h('td', {}, n.value)))))
    return h('details', { class: 't-everything' }, h('summary', {}, 'Everything'), h('div', { class: 't-table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Everything in this photo' }, table), d.xmp ? h('pre', { class: 't-xmp', translate: 'no', tabindex: '0' }, d.xmp) : '')
}

async function all() {
    $('clean-all').disabled = true
    try {
        const data = await import('../secret/photo-data.mjs'), files = []; let skipped = 0
        for (const s of shown) { if (!data.CLEANED.includes(s.d.kind)) { skipped++; continue } const r = s.clean ??= await data.strip(s.file); if (r.unchanged) { skipped++; continue } files.push({ path: s.file.name, file: r.blob }) }
        const { writeZip } = await import('../app/zip.js'), zip = await writeZip(files)
        saveAs(zip, 'photos-without-their-data.zip', 'application/zip')
        say($('says'), `Saved ${files.length} photos in one zip.${skipped ? ` ${skipped} could not be cleaned, and are not in it.` : ''}`)
    } catch { say($('says'), 'The zip could not be made. Save each photo on its own.') }
    finally { $('clean-all').disabled = false }
}

$('choose').addEventListener('click', () => $('photos').click())
$('photos').addEventListener('change', () => { take($('photos').files); $('photos').value = '' })
$('clean-all').addEventListener('click', all)
const drop = $('drop')
for (const t of ['dragenter', 'dragover']) addEventListener(t, e => { e.preventDefault(); drop.classList.add('t-over') })
addEventListener('dragleave', () => drop.classList.remove('t-over'))
addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('t-over'); if (e.dataTransfer?.files?.length) take(e.dataTransfer.files) })
addEventListener('paste', e => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); take(files) } })
leaving(clear, () => {})
