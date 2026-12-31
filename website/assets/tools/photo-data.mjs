/* photo-data.mjs: /tools/photo-data/ (Issues__Send #451, the first slice: see and remove). What a photo says, in the order that matters, and a clean copy.
 * The photo is read in this browser by ../secret/photo-read.mjs, and cleaned by ../secret/photo-data.mjs, the same module that Send uses before it encrypts a photo.
 * Nothing is sent: the policy of this page refuses every connection, and the only address outside it is the map link, which says first who gets to know the place.
 * Every value is the photo's own text, so it is put on the page as text only. */
import { $, h, say, saveAs, leaving } from './common.mjs'

const MOST = 50, urls = [], theirs = text => h('span', { translate: 'no' }, text)          // what the photo says is its own text, and no translation changes it (#581)
/** Several sentences in one place, each a text of its own. */
const tell = (el, ...sentences) => el.replaceChildren(...sentences.filter(Boolean).flatMap((s, i) => i ? [' ', s] : [s]))
let shown = [], batch = [], round = 0
const zipButtons = [$('clean-all'), $('clean-end')]

function showBatch(files, notice = '') {
    batch = files
    $('all-says').textContent = $('end-says').textContent = notice
    for (const button of zipButtons) {
        button.disabled = false
        button.textContent = files.length > 1 ? `Save all ${files.length} cleaned photos as a ZIP` : button.textContent
        button.parentElement.hidden = files.length < 2
    }
}

function clear() { round++; for (const u of urls) URL.revokeObjectURL(u); urls.length = 0; shown = []; $('list').replaceChildren(); showBatch([]); say($('says'), '') }

async function take(files) {
    const mine = ++round, many = files.length, picked = [...files].slice(0, MOST); clear(); round = mine
    if (!picked.length) return
    import('../app/photo-in.js').then(m => m.sweep()).catch(() => {})          // a photo that was left behind on the way to Send, when a tab was closed: not at the load, so the page loads no more than its head says
    say($('says'), picked.length === 1 ? 'Reading the photo, in this browser…' : `Reading ${picked.length} photos, in this browser…`)
    const [{ details }, data] = await Promise.all([import('../secret/photo-read.mjs'), import('../secret/photo-data.mjs')]); if (mine !== round) return
    for (const file of picked) {
        const d = await details(file).catch(() => ({ why: 'This photo could not be read.', rows: [], numbers: [], notes: [], phone: {}, names: {} })); if (mine !== round) return
        const one = { file, d }
        if (!said(d) && data.WHOLE.includes(d.kind) && !d.why) { const c = await data.strip(file).catch(() => undefined); d.other = !!c?.removed?.length; if (d.kind !== 'heic') one.clean = c; if (mine !== round) return }          // what this page cannot read is told all the same
        shown.push(one); $('list').append(card(one, data))
    }
    // Count the copies we can actually save. A supported file can still be unreadable.
    const copies = [], candidates = shown.filter(s => data.WHOLE.includes(s.d.kind))
    if (candidates.length > 1) {
        const { leftBehind } = await import('../app/zip.js')
        for (const s of candidates) {
            if (mine !== round) return
            const r = s.clean ??= await cleaned(s.file, s.d, data).catch(() => undefined)
            const path = r?.name ?? s.file.name
            if (r?.blob && !r.unchanged && !leftBehind(path)) copies.push({ path, file: r.blob })
        }
    }
    if (mine !== round) return
    showBatch(copies, many > MOST ? `The first ${MOST} of ${many.toLocaleString('en-GB')} photos. Choose the others after these.` : '')
    say($('says'), many > MOST ? `The first ${MOST} are shown.` : '')
}

const join = parts => parts.filter(Boolean).join(', ')
const size = n => n < 0.1 * 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024)).toLocaleString('en-GB')} KB` : `${(n / 1024 / 1024).toLocaleString('en-GB', { maximumFractionDigits: 2 })} MB`
const day = (y, m, d) => new Intl.DateTimeFormat(document.documentElement.lang || 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
/** "2026:12:24 10:11:12 +01:00", as Exif writes it, as 24 December 2026, 10:11 (+01:00). What does not look like that stays as it is. */
const when = t => { const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::\d{2})?\s*(.*)$/.exec(t ?? ''); return m && +m[2] >= 1 && +m[2] <= 12 ? `${day(+m[1], +m[2], +m[3])}, ${m[4]}:${m[5]}${m[6] ? ` (${m[6]})` : ''}` : t }
const said = d => !!(d.place || d.where || d.people?.length || d.other || d.time || join(Object.values(d.phone ?? {})) || join(Object.values(d.names ?? {})) || d.numbers?.length || d.notes?.length)

/** One photo: what it says, everything, and the clean copy. */
function card(one, data) {
    const { file, d } = one, box = h('section', { class: 't-card t-photo', 'aria-label': file.name })
    const picture = ['jpeg', 'png', 'webp', 'gif'].includes(d.kind) && (() => { const u = URL.createObjectURL(file); urls.push(u); return h('img', { class: 't-photo-look', src: u, alt: '' }) })()
    box.append(h('div', { class: 't-photo-head' }, picture || '', h('div', {}, h('h2', { class: 't-photo-name', translate: 'no' }, file.name), h('p', { class: 't-note' }, size(file.size)))))
    box.append(h('h3', {}, 'What it says about you'), says(d))
    if (d.why) box.append(h('p', { class: 't-msg' }, d.why))
    if (d.rows?.length || d.xmp || d.notes?.length) box.append(everything(d))
    const did = h('p', { class: 't-says', role: 'status' })
    if (data.WHOLE.includes(d.kind) && said(d)) {
        const go = h('button', { type: 'button', class: 'btn' }, 'Save this cleaned photo'), send = one.send = h('button', { type: 'button', class: 'btn secondary' }, CLEAN)
        const busy = async (button, work) => { button.disabled = true; try { await work() } catch { did.textContent = 'That did not work in this browser. Nothing was saved.' } finally { button.disabled = false } }
        go.addEventListener('click', () => busy(go, async () => {
            const r = one.clean ??= await cleaned(file, d, data)
            if (r.unchanged) { tell(did, r.say || 'This photo does not read as it should, so it was not changed.', 'Nothing of it was saved.'); return }
            one.current = r.blob; one.name = r.name; one.type = r.type; one.own = false; send.textContent = CLEAN; saveAs(r.blob, r.name ?? file.name, r.type ?? (file.type || (d.kind === 'heic' ? 'image/heic' : 'image/jpeg')))
            const left = await (await import('../secret/photo-read.mjs')).details(r.blob)
            tell(did, said(left) ? 'Saved. Something is still in the copy: look at it before you send it.' : r.type === 'image/jpeg' && d.kind === 'heic' ? 'Saved, as a JPEG with nothing of this left in it.' : 'Saved, as a copy with nothing of this left in it. Not one dot of the picture changed.', ...(r.notes ?? []))          // a small preview that stays in a HEIC
        }))
        // "Send it": the copy as it is now on this page, or else the clean one, goes on to the box that sends (../app/photo-in.js)
        send.addEventListener('click', () => busy(send, async () => {
            if (!one.current) { const r = one.clean ??= await cleaned(file, d, data); if (r.unchanged) { did.textContent = 'This photo does not read as it should, so it was not changed, and does not go on.'; return } one.current = r.blob; one.name = r.name; one.type = r.type }
            if (await (await import('../app/photo-in.js')).put(new File([one.current], one.name ?? file.name, { type: one.type ?? (file.type || 'image/jpeg') }), !!one.own)) location.href = '/'
            else did.textContent = 'This browser keeps nothing for the next page. Save the copy, and choose it on Send.'
        }))
        box.append(h('div', { class: 'h-btns' }, go, send), did, ...(data.CLEANED.includes(d.kind) ? [kinds(one, d, did), changes(one, d, did)] : []))          // one kind at a time and changes: not for HEIC, which is only written over
    }
    return box
}

const CLEAN = 'Send it, without this'
/** The clean copy: a HEIC that this browser can show is drawn again as a JPEG (#461); else strip(), which cleans a HEIC in place (#450). */
async function cleaned(file, d, data) {
    if (d.kind === 'heic') { const j = await import('../secret/heic-jpeg.mjs').then(m => m.toJpeg(file)).catch(() => ({})); if (j.blob) return { blob: j.blob, name: `${file.name.replace(/\.(heic|heif|hif)$/i, '') || 'photo'}.jpg`, type: 'image/jpeg', removed: ['all'], found: [], notes: ['Made into a JPEG, drawn again by this browser, so nothing hidden came along. A little quality did not either, because a JPEG is compressed again.'] } }
    return data.strip(file)
}
const KIND_WORDS = { place: 'The place', time: 'When', phone: 'The phone or camera', names: 'Names and words', numbers: 'Numbers of its own' }, IN_A_LINE = { place: 'the place', time: 'when', phone: 'the phone or camera', names: 'names and words', numbers: 'numbers of its own' }
const has = (d, k) => k === 'place' ? !!(d.place || d.where) : k === 'time' ? !!d.time : k === 'phone' ? !!join(Object.values(d.phone ?? {})) : k === 'names' ? !!(join(Object.values(d.names ?? {})) || d.people?.length) : !!d.numbers?.length
const GOES_TOO = 'The XMP, notes and comments go too, because they can say the same again, and so do the phone\'s own notes, the small preview and the second picture for bright screens, because they cannot be moved. Which way is up and the colours stay.'
/** A copy that is written again: checked first, by the browser and by the reader, then saved, and kept on this page for "Send it". */
async function written(one, r, did, after) {
    if (r.unchanged) return tell(did, 'This photo does not read as it should, so it was not changed.', 'Nothing of it was saved.')
    const size = async blob => { const u = URL.createObjectURL(blob), i = new Image(); i.src = u; try { await i.decode(); return `${i.naturalWidth}x${i.naturalHeight}` } catch { return null } finally { URL.revokeObjectURL(u) } }
    if (await size(one.file) !== await size(r.blob)) { did.textContent = 'The copy did not look the same as the photo, so it was not saved.'; return }
    one.current = r.blob; one.own = true; one.send.textContent = 'Send this copy'; saveAs(r.blob, one.file.name, one.file.type || 'image/jpeg')
    const left = await (await import('../secret/photo-read.mjs')).details(r.blob), now = Object.keys(KIND_WORDS).filter(k => has(left, k)).map(k => IN_A_LINE[k])
    tell(did, after, 'The copy says now:'); did.append(' ', ...(now.length ? now : ['nothing of these']).flatMap((k, i) => i ? [', ', k] : [k]), '.')
}
/** One kind at a time: only the kinds that are in it, ticked by the person. */
function kinds(one, d, did) {
    const there = Object.keys(KIND_WORDS).filter(k => has(d, k)); if (!there.length) return ''
    const boxes = there.map(k => h('label', {}, h('input', { type: 'checkbox', value: k, autocomplete: 'off' }), h('span', {}, h('b', {}, KIND_WORDS[k]))))
    const go = h('button', { type: 'button', class: 'btn secondary' }, 'Remove these and save')
    go.addEventListener('click', async () => {
        const drop = boxes.map(b => b.querySelector('input')).filter(i => i.checked).map(i => i.value); if (!drop.length) { did.textContent = 'Tick what goes first.'; return }
        go.disabled = true
        try { await written(one, await (await import('../secret/photo-edit.mjs')).edit(one.file, { drop }), did, 'Saved.') } catch { did.textContent = 'That did not work in this browser. Nothing was saved.' } finally { go.disabled = false }
    })
    return h('details', { class: 't-kinds' }, h('summary', {}, 'Remove one kind at a time'), h('fieldset', {}, h('legend', {}, 'What goes'), h('div', { class: 't-pick' }, ...boxes)), h('p', { class: 't-note' }, GOES_TOO), h('div', { class: 'h-btns' }, go))
}
/** Change: the time, the title, the author, the rights, and a place that one types. What stays empty is not changed. */
function changes(one, d, did) {
    const field = (id, label, attrs = {}) => { const input = h('input', { id: `${id}-${shown.length}`, type: 'text', autocomplete: 'off', ...attrs }); return [h('label', { class: 't-label', for: input.id }, label), input] }
    const [lt, time] = field('when', 'When it was taken', { type: 'datetime-local' }), [la, title] = field('title', 'Title'), [lb, author] = field('author', 'Author'), [lc, rights] = field('rights', 'Rights')
    const [ld, place] = field('place', 'A place, as two numbers', { placeholder: '51.50740, -0.12780', inputmode: 'decimal' })
    const go = h('button', { type: 'button', class: 'btn secondary' }, 'Save with these changes')
    go.addEventListener('click', async () => {
        const set = {}; if (time.value) set.time = time.value; for (const [k, i] of [['title', title], ['author', author], ['rights', rights]]) if (i.value.trim()) set[k] = i.value.trim()
        if (place.value.trim()) { const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(place.value); if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) { did.textContent = 'Write the place as two numbers: north, then east. For example 51.50740, -0.12780.'; place.focus(); return } set.place = { lat: +m[1], lon: +m[2] } }
        if (!Object.keys(set).length) { did.textContent = 'Write what changes first.'; return }
        go.disabled = true
        try { await written(one, await (await import('../secret/photo-edit.mjs')).edit(one.current ?? one.file, { set }), did, 'Saved with your changes.') } catch { did.textContent = 'That did not work in this browser. Nothing was saved.' } finally { go.disabled = false }
    })
    return h('details', { class: 't-change' }, h('summary', {}, 'Change it'), h('p', { class: 't-note' }, 'Anybody can change this data, so it proves nothing about a photo: not where, not when, not who. What you write goes into the copy only.', ' ', GOES_TOO),
        h('div', { class: 't-change-fields' }, lt, time, la, title, lb, author, lc, rights, ld, place), h('div', { class: 'h-btns' }, go))
}

/** The place, the time, the phone, the names, the numbers: in this order, in plain words. */
function says(d) {
    const list = h('ul', { class: 't-says-list' }), item = (label, ...rest) => list.append(h('li', {}, h('strong', {}, label), ' ', ...rest))
    if (d.place) {
        const { lat, lon, alt, within, direction } = d.place, where = `${lat.toFixed(5)}, ${lon.toFixed(5)}`
        const map = h('a', { href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`, target: '_blank', rel: 'noopener noreferrer' }, 'Show it on OpenStreetMap')
        item('The place:', h('span', { class: 'mono', translate: 'no' }, where), within === 1 ? ', to within about a metre' : `, to within about ${within.toLocaleString('en-GB')} metres`, alt !== null ? `, ${alt} metres high` : '', direction !== null ? `, looking ${direction}°` : '', '.',
            h('details', { class: 't-map' }, h('summary', {}, 'Show it on a map'), h('p', {}, 'OpenStreetMap gets to know this place, and that somebody looked at it, when you press this. This page tells nobody.'), h('p', {}, map)))
    }
    if (d.where) item('The place, in words:', theirs(d.where))
    if (d.people?.length) item('People in it:', theirs(join(d.people)))
    if (d.time) item('When:', when(d.time))
    const phone = join([[d.phone?.make, d.phone?.model].filter(Boolean).join(' '), d.phone?.software, d.phone?.lens]); if (phone) item('The phone or camera:', theirs(phone))
    const names = join([d.names?.author, d.names?.rights, d.names?.title, d.names?.description]); if (names) item('Names and words:', theirs(names))
    if (d.numbers?.length) item('Numbers of its own:', ...d.numbers.flatMap(([what, n], i) => [i ? ', ' : '', what, ' ', theirs(n)]))
    if (d.notes?.length) item('Notes:', theirs(join(d.notes.map(n => `${n.name}: ${n.value}`))))
    if (d.other) item('Something else:', 'there is other data in it, that this page cannot put into words. It can take it off.')
    if (!list.childNodes.length) list.append(h('li', {}, d.why ? 'Nothing is shown.' : 'Nothing in it says where, when or who.'))
    return list
}

/** "Everything": every tag as a table, the XMP as text, and the notes. */
function everything(d) {
    const table = h('table', { class: 't-table' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Part'), h('th', { scope: 'col' }, 'Name'), h('th', { scope: 'col' }, 'Value'))),
        h('tbody', {}, ...d.rows.map(r => h('tr', {}, h('td', { translate: 'no' }, r.group), h('td', { translate: 'no' }, r.name), h('td', { translate: 'no' }, r.value))), ...(d.notes ?? []).map(n => h('tr', {}, h('td', {}, 'Text'), h('td', { translate: 'no' }, n.name), h('td', { translate: 'no' }, n.value)))))
    return h('details', { class: 't-everything' }, h('summary', {}, 'Everything'), h('div', { class: 't-table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Everything in this photo' }, table), d.xmp ? h('pre', { class: 't-xmp', translate: 'no', tabindex: '0' }, d.xmp) : '')
}

async function all() {
    if (batch.length < 2 || zipButtons.some(b => b.disabled)) return
    const mine = round, files = batch, skipped = shown.length - files.length
    for (const button of zipButtons) button.disabled = true
    try {
        const { writeZip } = await import('../app/zip.js'), zip = await writeZip(files)
        if (mine !== round) return
        saveAs(zip, 'photos-without-their-data.zip', 'application/zip')
        say($('says'), skipped ? `Saved ${files.length} photos in one zip. ${skipped} could not be cleaned, and are not in it.` : `Saved ${files.length} photos in one zip.`)
    } catch { if (mine === round) say($('says'), 'The zip could not be made. Save each photo on its own.') }
    finally { if (mine === round) for (const button of zipButtons) button.disabled = false }
}

// a photo from /tools/see-inside/ (#977): encrypted in this browser by ../app/photo-in.js, the key in the note of the tab only; read once, and gone
if (/"noun":"look-photo"/.test((() => { try { return sessionStorage.getItem('send.sgit.ai.pass-on') ?? '' } catch { return '' } })())) import('../secret/pass-on.mjs').then(p => p.takeNote(['look-photo'])).then(n => n && import('../app/photo-in.js').then(m => m.take(n.sealed))).then(got => { if (got?.file) take([got.file]) }).catch(() => {})
$('choose').addEventListener('click', () => $('photos').click())
$('photos').addEventListener('change', () => { take($('photos').files); $('photos').value = '' })
for (const button of zipButtons) button.addEventListener('click', all)
const drop = $('drop')
for (const t of ['dragenter', 'dragover']) addEventListener(t, e => { e.preventDefault(); drop.classList.add('t-over') })
addEventListener('dragleave', () => drop.classList.remove('t-over'))
addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('t-over'); if (e.dataTransfer?.files?.length) take(e.dataTransfer.files) })
addEventListener('paste', e => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); take(files) } })
leaving(clear, () => {})
