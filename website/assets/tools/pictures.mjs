/* pictures.mjs: the picture tool (Issues__Send #821): smaller, cover, crop and turn. One tool, and a page for each job, because each is what somebody looks for: /tools/smaller-photo/,
 * /tools/cover-part-of-a-picture/ and /tools/crop-a-photo/. data-job says with which one it begins; the picture stays open when somebody goes on to another. The work is done by picture.mjs.
 * Nothing is sent and nothing is kept: the policy of the page refuses every connection. "Send it" takes the new picture to the box that sends, by ../app/photo-in.js.
 * What is seen here is drawn small on a canvas. A part is { x, y, width, height } in dots of the picture as it was opened, whichever way it is turned. */
import { $, h, say, saveAs, leaving } from './common.mjs'
import { open, make, smaller, usual, room, TYPES } from './picture.mjs'

const JOBS = { smaller: 'Smaller', cover: 'Cover a part', crop: 'Crop and turn' }, MANY = 50
const first = document.querySelector('[data-tool]').dataset.job
let job, pic, name, edit, goal, type, chosen, fresh, made, url, round = 0, clock, colour = '#000000'

const number = n => Math.round(n).toLocaleString(document.documentElement.lang || 'en-GB'), dots = (w, h) => `${number(w)} × ${number(h)}`
const size = n => n < 0.1 * 1024 * 1024 ? `${number(Math.max(1, n / 1024))} KB` : `${(n / 1024 / 1024).toLocaleString(document.documentElement.lang || 'en-GB', { maximumFractionDigits: 2 })} MB`
const END = { [TYPES.jpeg]: '.jpg', [TYPES.png]: '.png', [TYPES.webp]: '.webp' }, PART = { smaller: 'smaller', cover: 'covered', crop: 'cropped' }
const WHY = {
    kind: 'This file is none of these: JPEG, PNG, WebP or GIF. A HEIC photo of an iPhone can be sent as it is.', large: 'This file is larger than 50 MB.', dots: 'This picture has more than 50 million dots, or a side longer than 16,384.',
    damaged: 'This picture does not read as it should, so it was not opened.', slow: 'This picture took too long to open in this browser.',
    ask: 'This picture is very large. On a phone this page may close while it opens, and then what is not saved here is gone.',
    room: 'This picture is very large, and this browser could not open it. Close other tabs, or choose a smaller copy of it.', moves: 'This picture moves, and only its first image would be left. So it is not changed here.',
    canvas: 'This browser has no room for a picture of this size. Close other tabs, or cut out a part of it.', format: 'This browser cannot write this kind of file. Choose another kind.',
    'not-smaller': 'It cannot be made smaller without taking dots away. Choose a size, or JPEG as the kind of file.', most: 'It cannot be made as small as that. Choose a larger size, or JPEG as the kind of file.',
}
const why = e => WHY[e.code] ?? 'That did not work in this browser. Nothing was saved.'
const button = (text, onclick, kind = 'btn secondary', set = {}) => h('button', { type: 'button', class: kind, onclick, ...set }, text)

// ---------------------------------------------------------------- where a part stands, when the picture is turned
/** A part of a picture of w × h dots, after n quarter turns clockwise. */
const turned = ({ x, y, width, height }, n, w, h) => [{ x, y, width, height }, { x: h - y - height, y: x, width: height, height: width }, { x: w - x - width, y: h - y - height, width, height }, { x: y, y: w - x - width, width: height, height: width }][n]
const view = () => edit.turn % 2 ? [pic.height, pic.width] : [pic.width, pic.height], seen = r => turned(r, edit.turn, pic.width, pic.height), back = r => turned(r, (4 - edit.turn) % 4, ...view())
/** Whole dots, inside the picture, and never nothing. r: in the view. */
function inside({ x, y, width, height }, [w, h] = view()) { width = Math.min(w, Math.max(1, Math.round(width))); height = Math.min(h, Math.max(1, Math.round(height))); return { x: Math.min(w - width, Math.max(0, Math.round(x))), y: Math.min(h - height, Math.max(0, Math.round(y))), width, height } }
const whole = () => ({ x: 0, y: 0, width: pic.width, height: pic.height }), isWhole = r => r.width === pic.width && r.height === pic.height

// ---------------------------------------------------------------- the picture, and the parts on it
const stage = h('div', { class: 't-stage' }), screen = h('canvas', { 'aria-hidden': 'true' })
function draw() {
    const [w, h] = view(), by = Math.min(1, 1400 / Math.max(w, h)), x = screen.getContext('2d'), n = edit.turn; screen.width = Math.max(1, Math.round(w * by)); screen.height = Math.max(1, Math.round(h * by))
    x.setTransform(...[[by, 0, 0, by, 0, 0], [0, by, -by, 0, screen.width, 0], [-by, 0, 0, -by, screen.width, screen.height], [0, -by, by, 0, 0, screen.height]][n]); x.drawImage(pic.source, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0)
    stage.style.aspectRatio = `${w} / ${h}`; stage.style.width = `min(100%, ${(60 * w / h).toFixed(2)}vh, ${Math.max(w, 160)}px)`; parts()
}
function parts() {
    const on = stage.querySelector('.t-part:focus')?.dataset.part, [w, h2] = view(), all = [...(job === 'crop' || !isWhole(edit.crop) ? [['crop', edit.crop]] : []), ...edit.covers.map((c, i) => [i, c])]
    stage.replaceChildren(screen, ...all.map(([which, r]) => {
        const s = seen(r), live = which === 'crop' ? job === 'crop' : job === 'cover', b = h('div', { class: which === 'crop' ? 't-part t-part--crop' : 't-part t-part--cover', 'data-part': which, ...live ? { tabindex: '0', role: 'group', 'aria-describedby': 'part-how' } : { 'aria-hidden': 'true' } }, live && h('span', { class: 't-corner', 'aria-hidden': 'true' }))
        if (live) b.setAttribute('aria-label', which === 'crop' ? 'The part that stays' : `Cover ${which + 1}`)
        Object.assign(b.style, { left: `${100 * s.x / w}%`, top: `${100 * s.y / h2}%`, width: `${100 * s.width / w}%`, height: `${100 * s.height / h2}%` }); if (which !== 'crop') b.style.background = r.colour; return b
    })); if (on !== undefined) stage.querySelector(`[data-part="${on}"]`)?.focus()
}
const get = which => which === 'crop' ? edit.crop : edit.covers[which]
/** r: in the view. */
function set(which, r, quiet) { const at = back(inside(r)); if (which === 'crop') edit.crop = at; else edit.covers[which] = { ...at, colour: edit.covers[which].colour }; parts(); if (!quiet) changed() }
function add(r) { edit.covers.push({ ...back(inside(r)), colour }); parts(); return edit.covers.length - 1 }

/** With a finger or a mouse: a part is moved, its corner makes it larger, and a pull beside it makes a new one. */
stage.addEventListener('pointerdown', e => {
    if (job === 'smaller' || e.button || !pic) return
    const box = stage.getBoundingClientRect(), [w, h] = view(), at = v => [(v.clientX - box.left) / box.width * w, (v.clientY - box.top) / box.height * h], [x0, y0] = at(e), on = e.target.closest('[data-part]'), live = on?.tabIndex === 0 && !(job === 'crop' && !e.target.closest('.t-corner') && isWhole(edit.crop))
    let which = live ? on.dataset.part === 'crop' ? 'crop' : Number(on.dataset.part) : null; const was = live ? seen(get(which)) : null, corner = !!e.target.closest('.t-corner') && live; let moved = false
    e.preventDefault(); if (live) on.focus(); stage.setPointerCapture(e.pointerId)
    const move = v => {
        const [x, y] = at(v), dx = x - x0, dy = y - y0; if (!moved && Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 5) return; moved = true
        if (corner) return set(which, { ...was, width: Math.min(w, x) - was.x, height: Math.min(h, y) - was.y }, true)
        if (live) return set(which, { ...was, x: was.x + dx, y: was.y + dy }, true)
        const cx = Math.min(w, Math.max(0, x)), cy = Math.min(h, Math.max(0, y)), sx = Math.min(w, Math.max(0, x0)), sy = Math.min(h, Math.max(0, y0)), r = { x: Math.min(cx, sx), y: Math.min(cy, sy), width: Math.abs(cx - sx), height: Math.abs(cy - sy) }
        if (which === null) which = job === 'crop' ? 'crop' : add(r); set(which, r, true)
    }
    const end = () => { stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', end); stage.removeEventListener('pointercancel', end); if (moved) { stage.querySelector(`[data-part="${which}"]`)?.focus(); changed() } }
    stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end)
})
/** With the keyboard: the arrows move it, with Shift they change its size, and Delete takes a cover away. */
stage.addEventListener('keydown', e => {
    const on = e.target.closest('[data-part]'); if (!on || e.ctrlKey || e.metaKey) return; const which = on.dataset.part === 'crop' ? 'crop' : Number(on.dataset.part), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (e.key === 'Delete' || e.key === 'Backspace') { if (which === 'crop') return; e.preventDefault(); edit.covers.splice(which, 1); parts(); changed(); (stage.querySelector('.t-part') ?? $('another-cover')).focus(); return }
    if (!d) return; e.preventDefault(); const r = seen(get(which)), [w, h] = view(), by = e.altKey ? 1 : Math.max(1, Math.round(Math.max(w, h) / 100))
    if (e.shiftKey) { const width = Math.min(w - r.x, Math.max(1, r.width + d[0] * by)), height = Math.min(h - r.y, Math.max(1, r.height + d[1] * by)); set(which, { ...r, width, height }) } else set(which, { ...r, x: r.x + d[0] * by, y: r.y + d[1] * by })
    say($('part-says'), `${dots(...(v => [v.width, v.height])(seen(get(which))))} dots, ${number(seen(get(which)).x)} from the left and ${number(seen(get(which)).y)} from the top.`)
})

// ---------------------------------------------------------------- what one chooses for each job
const pick = (group, value, text, small, on, then) => h('label', {}, h('input', { type: 'radio', name: group, value, checked: on, autocomplete: 'off', onchange: then }), h('span', {}, h('b', {}, text), small && h('small', {}, small)))
const GOALS = [['1000000', 'Under 1 MB', 'For a mail or a chat'], ['500000', 'Under 500 KB', 'For a form or a web page'], ['2000000', 'Under 2 MB', 'Many forms take this'], ['own', 'Another size']]
function goals(then) {
    const own = h('input', { type: 'number', id: 'own-size', min: '10', max: '50000', value: '300', inputmode: 'numeric', autocomplete: 'off' }), field = h('div', { class: 't-own', hidden: true }, h('label', { class: 't-label', for: 'own-size' }, 'At most, in KB'), own)
    const read = () => { const v = document.querySelector('input[name=goal]:checked')?.value; field.hidden = v !== 'own'; const n = own.valueAsNumber; goal = v === 'own' ? n >= 10 && n <= 50000 ? n * 1000 : goal : Number(v); then() }
    own.addEventListener('input', read); return h('fieldset', {}, h('legend', {}, 'How small?'), h('div', { class: 't-pick' }, GOALS.map(([v, t, s]) => pick('goal', v, t, s, v === String(goal), read))), field)
}
const kinds = () => { const s = h('select', { id: 'kind', autocomplete: 'off', onchange: () => { chosen = true; type = s.value; changed() } }, Object.entries({ JPEG: TYPES.jpeg, PNG: TYPES.png, WebP: TYPES.webp }).map(([t, v]) => h('option', { value: v, selected: v === type, translate: 'no' }, t))); return h('div', { class: 't-kind' }, h('label', { class: 't-label', for: 'kind' }, 'The kind of file'), s, h('p', { class: 't-note' }, 'JPEG is the smallest for a photo. PNG keeps the sharp edges of a drawing, and what is see-through.')) }
const howTo = text => h('p', { class: 't-note', id: 'part-how' }, text)
function controls() {
    const [w, h2] = view()
    if (job === 'smaller') return [goals(changed), kinds()]
    if (job === 'cover') return [howTo('Pull over the part that has to go. Move a cover, or pull its corner. With the keyboard: the arrows move it, Shift and the arrows change its size, and Delete takes it away.'),
        h('fieldset', {}, h('legend', {}, 'The colour of the cover'), h('div', { class: 't-pick' }, [['#000000', 'Black'], ['#ffffff', 'White'], ['#808080', 'Grey']].map(([v, t]) => pick('colour', v, t, '', v === colour, () => { colour = v; for (const c of edit.covers) c.colour = v; parts(); changed() })))),
        h('div', { class: 'h-btns' }, button('Add a cover', () => { const n = edit.covers.length % 6, i = add({ x: w * 0.3, y: h2 * (0.12 + 0.14 * n), width: w * 0.4, height: h2 * 0.1 }); changed(); stage.querySelector(`[data-part="${i}"]`).focus() }, 'btn secondary', { id: 'another-cover' }), button('Take the last one away', () => { edit.covers.pop(); parts(); changed() }))]
    const square = () => { const n = Math.min(w, h2); set('crop', { x: (w - n) / 2, y: (h2 - n) / 2, width: n, height: n }) }, turn = by => { edit.turn = (edit.turn + by + 4) % 4; draw(); changed() }
    return [howTo('Pull over the part that stays. Move it, or pull its corner. With the keyboard: the arrows move it, and Shift and the arrows change its size.'),
        h('div', { class: 'h-btns' }, button('Turn left', () => turn(-1)), button('Turn right', () => turn(1)), button('A square', square), button('All of it again', () => { edit.crop = whole(); edit.turn = 0; draw(); changed() }))]
}
function choose(which, focus) {
    job = which; if (job === 'smaller' && !goal) goal = 1000000
    const old = $('controls'), bar = h('div', { class: 't-jobs', role: 'group', 'aria-label': 'What do you want to do?' }, Object.entries(JOBS).map(([k, t]) => button(t, () => choose(k, true), 't-job', { 'aria-pressed': String(k === job), 'data-to': k })))
    old.replaceChildren(bar, h('div', { class: 't-choices' }, controls())); stage.classList.toggle('t-stage--pull', job !== 'smaller'); draw(); changed(); if (focus) bar.querySelector(`[data-to=${job}]`).focus()
}

// ---------------------------------------------------------------- the new picture
/** Somebody asked only for a size, and the picture has it: writing it again would take quality for nothing. */
const same = () => isWhole(edit.crop) && !edit.turn && !edit.covers.length && !chosen, already = () => goal > 0 && same() && pic.bytes <= goal
const nothing = () => !goal && same()
/** After each change: the old result is not offered any more, and a moment later the new one is there, with its size. */
function changed() {
    clearTimeout(clock); round++; fresh = false; made = null; const small = already(), none = nothing() || small; $('save').disabled = $('send').disabled = none; $('new').hidden = true; say($('did'), ''); say($('part-says'), '')
    if (none) { $('now').textContent = small ? 'This picture is smaller than that already. Choose a smaller size.' : job === 'cover' ? 'Nothing is covered yet.' : 'Nothing is changed yet.'; return } $('now').textContent = 'Making it…'; clock = setTimeout(() => result().catch(() => {}), 450)
}
async function result() {
    if (fresh) return made; const mine = round, p = pic; clearTimeout(clock)
    if (!type) type = usual(p)
    try {
        const r = goal ? await smaller(p, edit, { most: goal, type }) : await make(p, edit, { type, quality: 0.92 }); if (mine !== round) return null
        made = r; fresh = true; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(r.blob); $('new').hidden = false; $('new-picture').src = url; tell(r); return r
    } catch (e) { if (mine === round) { $('now').textContent = why(e); $('save').disabled = $('send').disabled = true } throw e }
}
function tell(r) {
    const c = edit.turn % 2 ? [edit.crop.height, edit.crop.width] : [edit.crop.width, edit.crop.height], less = r.width < c[0] || r.height < c[1], lines = [`Before: ${size(pic.bytes)}, ${dots(pic.width, pic.height)} dots.`, `Now: ${size(r.blob.size)}, ${dots(r.width, r.height)} dots.`]
    if (less) lines.push(!goal && room(...c)[0] < c[0] ? 'It has fewer dots, because a phone could not draw more.' : 'It has fewer dots, so it is less sharp when it is shown large.')
    if (edit.covers.length) lines.push('In the new file, what is under the cover is gone. Your original still has it.')
    $('now').replaceChildren(...lines.flatMap((t, i) => [i ? ' ' : '', h('span', {}, t)]))
}
const newName = () => `${(name.replace(/\.[^.]*$/, '') || 'picture').slice(0, 80)}-${edit.covers.length ? PART.cover : PART[job]}${END[made.blob.type]}`
async function working(b, f) { b.disabled = true; try { await f() } catch { /* why it did not go on stands there already */ } finally { b.disabled = nothing() || already() } }

const editor = h('div', { class: 't-card t-edit', id: 'edit', hidden: true }, h('div', { class: 't-photo-head' }, h('h2', { class: 't-photo-name', id: 'opened', tabindex: '-1', translate: 'no' }), button('Another picture', () => $('file').click())), h('div', { class: 't-stage-place' }, stage), h('p', { class: 't-says', id: 'part-says', role: 'status' }), h('div', { id: 'controls' }), h('p', { class: 't-now', id: 'now', role: 'status' }),
    h('div', { class: 'h-btns' }, button('Save the new picture', e => working(e.currentTarget, async () => { const r = await result(); if (r) { saveAs(r.blob, newName(), r.blob.type); say($('did'), 'Saved, as a new file. The place, the time and the phone are not in it. Look at it before you share it.') } }), 'btn', { id: 'save' }),
        button('Send it, encrypted', e => working(e.currentTarget, async () => { const r = await result(); if (!r) return; if (await (await import('../app/photo-in.js')).put(new File([r.blob], newName(), { type: r.blob.type }), true)) location.href = '/'; else say($('did'), 'This browser keeps nothing for the next page. Save the picture, and choose it on Send.') }), 'btn secondary', { id: 'send' })), h('p', { class: 't-says', id: 'did', role: 'status' }),
    h('details', { id: 'new', class: 't-new', hidden: true }, h('summary', {}, 'Look at the new picture'), h('img', { id: 'new-picture', alt: 'The new picture' })))
const list = h('div', { class: 't-card', id: 'several', hidden: true }), ask = h('div', { class: 'h-btns', id: 'ask', hidden: true }); $('drop').after(editor, list); $('says').after(ask)

// ---------------------------------------------------------------- opening one, or several
function close() { clearTimeout(clock); round++; pic?.close(); pic = null; made = null; fresh = false; if (url) URL.revokeObjectURL(url); url = null; editor.hidden = list.hidden = ask.hidden = true; list.replaceChildren(); ask.replaceChildren(); screen.width = screen.height = 0; $('new-picture').removeAttribute('src'); say($('did'), ''); say($('part-says'), '') }
async function take(files, agreed = false) {
    const all = [...files]; if (!all.length) return; if (first === 'smaller' && all.length > 1) return several(all); close(); const mine = round; say($('says'), 'Opening the picture, in this browser…')
    try {
        const p = await open(all[0], undefined, agreed); if (mine !== round) return p.close(); if (p.moves) { p.close(); throw { code: 'moves' } }
        pic = p; name = all[0].name || 'picture.png'; edit = { crop: whole(), turn: 0, covers: [] }; goal = 0; chosen = false; type = usual(p); $('opened').textContent = name; editor.hidden = false; say($('says'), all.length > 1 ? 'One at a time here: this is the first of them.' : ''); choose(first); $('opened').focus()
    } catch (e) {
        if (mine !== round) return; say($('says'), why(e))
        if (e.code === 'ask') { ask.replaceChildren(button('Open it all the same', () => { $('choose').focus(); take(all, true) })); ask.hidden = false }
    }
}
/** Several photos, only smaller: each to the same size, and one ZIP. */
async function several(all) {
    close(); goal ||= 1000000; const files = all.slice(0, MANY), rows = files.map(f => h('li', {}, h('b', { translate: 'no' }, f.name), h('span', { role: 'status' }, 'Waiting…'))), done = new Map(), zip = button('Save them as a ZIP', () => save(), 'btn', { disabled: true }), told = h('p', { class: 't-says', role: 'status' }); say($('says'), all.length > MANY ? `The first ${MANY} of them. Choose the others after these.` : '')
    list.replaceChildren(h('h2', { tabindex: '-1' }, `Your ${files.length} photos`), goals(() => run()), h('ul', { class: 't-several' }, rows), h('div', { class: 'h-btns' }, zip), told); list.hidden = false; list.querySelector('h2').focus()
    let agreed = false; const more = h('div', { class: 'h-btns', id: 'more', hidden: true }, button('Make the very large ones too', () => { agreed = true; list.querySelector('h2').focus(); run() })), warns = h('p', { class: 't-says', role: 'status' }); told.before(warns, more)
    async function run() {
        const mine = ++round; let wait = 0; done.clear(); zip.disabled = more.hidden = true; say(warns, ''); for (const r of rows) r.lastChild.textContent = 'Waiting…'
        for (const [i, f] of files.entries()) {
            const line = rows[i].lastChild; let p; line.textContent = 'Making it…'
            if (f.size <= goal && Object.values(TYPES).includes(f.type)) {          // small already: no dot of it changes, and only what it says about the person comes off, by the module that Send uses
                const c = await import('../secret/photo-data.mjs').then(m => m.strip(f)).catch(() => null); if (mine !== round) return
                if (c?.blob && !c.unchanged) { done.set(i, c.blob); line.textContent = `${size(f.size)}, small already. Only its hidden data came off.` } else line.textContent = 'It does not read as it should, so its hidden data could not be taken off. It is not in the ZIP.'
                continue
            }
            try { p = await open(f, undefined, agreed); if (mine !== round) return; if (p.moves) throw { code: 'moves' }; const r = f.size <= goal ? await make(p) : await smaller(p, {}, { most: goal }); if (r.blob.size > goal) throw { code: 'most' }; if (mine !== round) return; done.set(i, r.blob); line.textContent = `${size(f.size)} before, ${size(r.blob.size)} now` } catch (e) { if (mine !== round) return; line.textContent = e.code === 'ask' ? 'Very large, so it waits.' : why(e); wait += e.code === 'ask' } finally { p?.close() }
        }
        if (wait) { say(warns, 'On a phone this page may close while a very large picture opens. Save the others first.'); more.hidden = false }
        zip.disabled = !done.size; say(told, done.size === files.length ? '' : done.size ? `${done.size} of ${files.length} go into the ZIP.` : wait ? '' : 'None of them could be made smaller.')
    }
    async function save() {
        zip.disabled = true
        try { const { writeZip } = await import('../app/zip.js'); saveAs(await writeZip([...done].map(([i, b]) => ({ path: `${files[i].name.replace(/\.[^.]*$/, '') || 'photo'}${END[b.type || files[i].type]}`, file: b }))), 'smaller-photos.zip', 'application/zip'); say(told, 'Saved. The place, the time and the phone are in none of them.') } catch { say(told, 'That did not work in this browser. Nothing was saved.') } finally { zip.disabled = false }
    }
    run()
}

// ---------------------------------------------------------------- the page
$('choose').addEventListener('click', () => $('file').click()); $('file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; take(f) })
const files = e => [...e.dataTransfer?.types ?? []].includes('Files'), drop = $('drop')
document.addEventListener('dragover', e => { if (files(e)) { e.preventDefault(); drop.classList.add('t-over') } }); document.addEventListener('dragleave', e => { if (!e.relatedTarget) drop.classList.remove('t-over') })
document.addEventListener('drop', e => { if (files(e)) { e.preventDefault(); drop.classList.remove('t-over'); take(e.dataTransfer.files) } }); document.addEventListener('paste', e => { if (e.clipboardData?.files.length) { e.preventDefault(); take(e.clipboardData.files) } })
leaving(() => { close(); say($('says'), '') }, () => {})
