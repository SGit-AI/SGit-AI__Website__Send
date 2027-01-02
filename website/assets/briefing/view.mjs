/* view.mjs: shows a briefing that read.mjs has checked (Issues__Send #857). From the debrief of cl-1.send.crm. Rules of cl-1.security.semgrep, 29 December 2026:
 * who signed comes from our own list, and what the picture says about itself is marked as its own words; text is text; pictures are PNG, JPEG or WebP by their first bytes,
 * and not too large; no SVG, no HTML, no PDF and no film is shown, they can be saved; an address stays text. So no button and no link here comes out of the picture. */
import { h, saveAs, bytesLabel } from '../app/ui.js'
import { sizeOf } from '../secret/picture.mjs'
import { notes } from './notes.mjs'
import { idOf } from './reply.mjs'
import { pretends } from './signers.mjs'
import { beside } from './beside.mjs'

const MOST_DOTS = 24e6, SHOW = 200000
const str = (x, most = 2000) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').replace(/[\p{Cc}\p{Cf}]/gu, c => c === '\n' ? '\n' : ' ').slice(0, most).trim()
const list = (x, most = 40) => (Array.isArray(x) ? x : []).filter(y => y && typeof y === 'object' && !Array.isArray(y)).slice(0, most)
const STATES = { live: 'Live', done: 'Finished', working: 'Working', waits: 'Waits', next: 'Comes next', blocked: 'Blocked', no: 'Later' }, stateOf = x => Object.hasOwn(STATES, x) ? x : 'next'
/** What the sender wrote: no translation of the page touches it (lang/say.mjs). */
const own = x => h('span', { translate: 'no' }, x)
const tag = s => h('span', { class: 'b-tag', 'data-s': stateOf(s) }, STATES[stateOf(s)])
const address = (x, says) => { const a = str(x, 300); return a && h('p', { class: 'b-address' }, says ? own(`${str(says, 90)}: `) : h('span', {}, 'Address: '), h('span', { class: 'mono', translate: 'no' }, a)) }
/** The type of a picture by its first bytes, or null. */
function pictureType(b) {
    const at = (i, s) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0)), type = b[0] === 137 && at(1, 'PNG\r\n') ? 'image/png' : b[0] === 255 && b[1] === 216 && b[2] === 255 ? 'image/jpeg' : at(0, 'RIFF') && at(8, 'WEBP') ? 'image/webp' : null
    const size = type && sizeOf(b); return size && size.width > 0 && size.height > 0 && size.width * size.height <= MOST_DOTS ? type : null
}
let urls = []
const url = (bytes, type) => { const u = URL.createObjectURL(new Blob([bytes], { type })); urls.push(u); return u }

/** One page, with no tabs (the look that Dinis chose, 29 December 2026): who, the slides beside what is needed, one list with the blocked things first, and the rest folded away at the end. */
export async function show(place, { says, cover, files }, { name, number, give = null, put = null, leave = null }) {
    for (const u of urls) URL.revokeObjectURL(u); urls = []; keys = null
    let D = null; try { D = files.has('debrief.json') ? JSON.parse(new TextDecoder().decode(files.get('debrief.json'))) : null } catch { D = null } if (D?.format !== 'debrief/1' || Array.isArray(D)) D = null
    const from = str(D?.from ?? says.by, 60), title = str(D?.headline, 160) || str(says.title, 90), raw = x => typeof x === 'string' ? x.slice(0, 400) : '',
        lies = pretends(name, [D?.from, says.by].map(raw), [D?.headline, says.title, D?.status_says, D?.class_says, ...['needs', 'blockers', 'work', 'next'].flatMap(k => list(D?.[k]).map(x => x.who)), ...files.keys()].map(raw)), many = [...files.keys()].filter(f => f !== 'debrief.json').length > 1, N = (D || !give && many) && notes({ from: lies?.maker ? 'somebody whose key we do not know' : from, number: str(D?.number, 6), at: str(D?.at ?? says.at, 20), title, give, seen: many || D?.ask_seen === true ? { key: number, name } : null, put: name && !lies ? put : null }), when = new Date(D?.at ?? says.at), type = pictureType(cover)
    const inside = all(files), stage = D && slides(D, files, { see: inside.see, has: name => files.has(name), leave: lies ? null : leave }), needs = D && needed(D, N, stage), rows = D && stands(D, N), log = D && since(D, N), count = list(D?.needs, 12).length
    const left = stage || type && h('div', { class: 'b-coverbox' }, h('img', { class: 'b-cover', src: url(cover, type), alt: 'The picture that you got' })), first = !stage && !needs && !rows, asks = [...stage ? stage.querySelectorAll('.b-under article') : [], ...needs ? [needs] : []]
    /** To the question, and to the slide that it stands under. */
    const toAsk = () => { const a = asks[0]; stage?.turn(a); a.scrollIntoView({ block: 'start' }); a.focus({ preventScroll: true }) }
    place.replaceChildren(...[h('header', { class: stage ? 'b-head b-short' : 'b-head' }, h('span', { class: 'b-face', 'aria-hidden': 'true', translate: 'no' }, name ? [...name.split('.').at(-1)][0].toUpperCase() : '?'), h('div', {},
        lies && h('p', { class: 'b-false', id: 'b-false' }, lies.maker ? `It says that it is from a name like one of ours (${lies.is}). It is not signed with their key. Do not rely on it.` : 'It uses the name of one of ours, and is not signed with their key.'),
        h('p', { class: 'b-claims muted' }, !lies?.maker && !(name && from === name) && h('span', {}, `It says that it is from ${from || '?'}.`), ' ', str(D?.number, 6) && h('span', {}, str(D.version, 10) ? `Number ${str(D.number, 6)}, version ${str(D.version, 10)}.` : `Number ${str(D.number, 6)}.`), ' ', !Number.isNaN(+when) && h('span', {}, `Made on ${when.toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}.`)),
        h('h1', { tabindex: '-1' }, title ? own(title) : 'Files in a picture'),
        h('p', { class: 'b-check', 'data-s': name ? 'live' : 'waits', id: 'b-who' }, name ? `Signed by ${name}: the key is in our own list. Nothing was changed.` : `Signed with a key that we do not know: ${number}. Nothing was changed since then, but we cannot say who it is. Ask the person that you think sent it.`),
        // where the slides stand above it, the question is below the first screen of a phone
        stage && asks.length > 0 && h('p', { class: 'b-asks-you', 'data-under': asks[0] !== needs ? 'yes' : false }, h('button', { type: 'button', class: 'btn secondary', onclick: toAsk }, count === 1 ? '1 question for you' : `${count} questions for you`)),
        D && (D.status_says || D.class_says) && h('p', { class: 'muted', translate: 'no' }, [str(D.status_says, 90), str(D.class_says, 90)].filter(Boolean).join(' ')))),
    h('div', { class: 'b-main', 'data-two': left && needs && !stage?.full ? 'yes' : 'no' }, left, needs), rows, log,
    h('details', { class: 'b-fold', id: 'b-files', ...(first ? { open: '' } : {}) }, h('summary', {}, files.size === 1 ? 'One file inside' : `${files.size} files inside`), inside.list), N?.seen, N?.bar].filter(Boolean))          // what is not there leaves nothing: replaceChildren writes null as a word
}

/** A question that names a slide stands under it (stage.under), and the others in a place of their own. Its number and its id come from its place in the list, wherever it stands. */
function needed(D, N, stage) {
    const needs = list(D.needs, 12), here = []
    needs.forEach((n, i) => {
        const under = stage?.under(str(n.slide, 200)), title = needs.length > 1 ? `${i + 1}. ${str(n.title, 160)}` : str(n.title, 160)
        const a = h('article', under ? { class: 'b-need', tabindex: '-1' } : {}, h('h3', { translate: 'no' }, title), n.text && h('p', { translate: 'no' }, str(n.text)), n.why && h('p', { class: 'muted' }, h('span', {}, 'The reason: '), own(str(n.why))), address(n.link, n.link_says), N.need(i + 1, idOf(n.id, `needs/${i}`), str(n.title, 160), (Array.isArray(n.options) ? n.options : []).slice(0, 5).map(o => str(o, 60)).filter(Boolean)))
        if (under) under.append(a); else here.push(a)
    })
    return here.length > 0 && h('section', { class: 'b-need', id: 'b-needs', tabindex: '-1', 'aria-label': 'What is needed from you' }, h('h2', {}, 'What is needed from you'), here)
}
/** One list: what is blocked, where each thing stands, what comes next. The ids are those of inside() in tools/answers.mjs. */
function stands(D, N) {
    const row = (state, title, says, x, where, id) => h('li', {}, tag(state), h('div', {}, h('b', { translate: 'no' }, title), ' ', says, address(x.link, x.link_says)), N.note(where, id, title)), who = x => str(x.who, 120)
    const rows = [...list(D.blockers).map((x, i) => row('blocked', str(x.what, 160), [who(x) && h('span', {}, 'Waits for: '), who(x) && own(who(x)), x.says && own(`. ${str(x.says)}`)], x, 'What is blocked', `blockers/${i}`)),
        ...list(D.work).map((x, i) => row(x.state, str(x.name, 120), own(str(x.says)), x, 'Where each thing stands', `work/${i}`)),
        ...list(D.next).map((x, i) => row('next', str(x.what, 160), who(x) && own(`(${who(x)})`), x, 'What comes next', `next/${i}`))]
    return rows.length > 0 && h('section', { id: 'b-stands' }, h('h2', {}, 'Where each thing stands'), h('ul', { class: 'b-rows' }, rows))
}
function since(D, N) {
    const log = list(D.since_last), know = (Array.isArray(D.know) ? D.know : []).slice(0, 20).map(k => str(k)).filter(Boolean), cost = str(D.cost, 300); if (!log.length && !know.length && !cost) return null
    return h('details', { class: 'b-fold', id: 'b-since' }, h('summary', {}, log.length ? 'What happened since the last time' : 'Worth knowing'), log.length > 0 && h('ul', { class: 'b-rows' }, log.map((x, i) => h('li', {}, h('div', {}, h('b', { translate: 'no' }, str(x.when, 30)), ' ', own(str(x.what))), N.note('What happened', `since_last/${i}`, str(x.what, 160))))),
        know.length > 0 && log.length > 0 && h('h2', {}, 'Worth knowing'), know.length > 0 && h('ul', { class: 'b-rows' }, know.map((k, i) => h('li', {}, h('div', {}, own(k)), N.note('Worth knowing', `know/${i}`, k.slice(0, 160))))), cost && h('p', { class: 'muted', translate: 'no' }, cost))
}

const NS = 'http://www.w3.org/2000/svg'
const sign = d => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d < 0 ? 'M15 4 7 12l8 8' : 'm9 4 8 8-8 8'); s.append(p); return s }
let keys = null
addEventListener('keydown', e => { const p = document.getElementById('b-slides'); if (keys && p && !p.closest('[hidden]') && !(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest?.('textarea, input, pre')) keys(e) })
/** The slide first, large and on a dark stage, and nothing lies over it: the arrows, its title and the whole screen stand under it, and what belongs to it beside it (beside.mjs) or under it (its question).
 *  The element that it gives has three things more. full: something stands beside a slide, so the stage takes the whole width. under(file): the place for a question under that slide, or undefined. turn(a): goes to the slide that a stands under. */
function slides(D, files, reach) {
    keys = null; const S = list(D.slides).map(s => ({ file: str(s.file, 200), title: str(s.title, 90), bytes: files.get(str(s.file, 200)), from: s })).map(s => ({ ...s, type: s.bytes && pictureType(s.bytes) })).filter(s => s.type); if (!S.length) return null
    let i = 0, x0 = null; const img = h('img', { alt: '' }), count = h('span', {}), title = h('b', { translate: 'no' }), step = d => go(i + d)
    const arrow = (side, words, says, d) => { const b = h('button', { type: 'button', class: `b-arrow ${side}`, 'aria-label': says, onclick: () => step(d) }), w = h('span', {}, words); b.append(...d < 0 ? [sign(d), w] : [w, sign(d)]); return b }
    const back = arrow('left', 'Before', 'Slide before', -1), on = arrow('right', 'Next', 'Next slide', 1), stage = h('div', { class: 'b-stage', tabindex: '0', role: 'group', 'aria-label': 'The slides. The arrow keys go on and back' }, img)
    for (const s of S) { s.src = url(s.bytes, s.type); s.beside = beside(s.from, reach) || null; s.under = h('div', { class: 'b-under' }) }
    const dots = h('div', { class: 'b-dots' }, S.map((s, n) => h('button', { type: 'button', 'aria-label': `Slide ${n + 1}: ${s.title}`, onclick: () => go(n) })))
    const go = n => {
        const had = document.activeElement; i = Math.max(0, Math.min(S.length - 1, n)); img.src = S[i].src; img.alt = `Slide ${i + 1}: ${S[i].title}`; count.textContent = `${i + 1} of ${S.length}`; title.textContent = S[i].title; back.hidden = i === 0; on.hidden = i === S.length - 1
        for (const s of S) { s.under.hidden = s !== S[i]; if (s.beside) s.beside.hidden = s !== S[i] } aside.hidden = !S[i].beside
        if ((had === back || had === on) && had.hidden) stage.focus({ preventScroll: true }); [...dots.children].forEach((b, k) => { b.setAttribute('aria-current', String(k === i)); b.toggleAttribute('data-seen', k <= i) })
    }
    keys = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); step(d) } }
    stage.addEventListener('pointerdown', e => { x0 = e.clientX }); stage.addEventListener('pointerup', e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) step(d < 0 ? 1 : -1) })
    const show = h('div', { class: 'b-show' }), whole = show.requestFullscreen && h('button', { type: 'button', class: 'b-full', onclick: () => document.fullscreenElement ? document.exitFullscreen() : show.requestFullscreen().then(() => stage.focus(), () => {}) }, 'Whole screen')
    show.append(stage, ...S.length > 1 ? [dots] : [], h('div', { class: 'b-beneath' }, back, h('p', { role: 'status', class: 'b-where' }, count, title), on, whole || ''))
    if (whole) show.addEventListener('fullscreenchange', () => { whole.textContent = document.fullscreenElement ? 'Back to the page' : 'Whole screen' })
    const full = S.some(s => s.beside), aside = h('div', { class: 'b-beside', role: 'group', 'aria-label': 'Beside this slide' }, S.map(s => s.beside)); go(0)
    return Object.assign(h('section', { id: 'b-slides', class: 'b-deck', 'data-full': full ? 'yes' : false, 'aria-label': 'The slides' }, h('div', { class: 'b-first' }, show, S.map(s => s.under)), full && aside), { full, under: file => S.find(s => file && s.file === file)?.under, turn: a => { const n = S.findIndex(s => s.under.contains(a)); if (n >= 0) go(n) } })
}

function all(files) {
    const here = h('div', {}), TEXT = /\.(txt|md|json|csv)$/i
    const see = (name, bytes) => {
        const type = pictureType(bytes), title = h('h3', { tabindex: '-1', translate: 'no' }, str(name, 200)), whole = type ? '' : new TextDecoder().decode(bytes.subarray(0, SHOW))
        if (!type && /\.csv$/i.test(name)) { here.replaceChildren(title, cells(whole, bytes.length > SHOW)); title.focus({ preventScroll: true }); here.scrollIntoView({ block: 'nearest' }); return }
        here.replaceChildren(title, type ? h('img', { class: 'b-one', src: url(bytes, type), alt: str(name, 200) }) : h('div', {}, h('pre', { tabindex: '0' }, whole.replace(/[\p{Cf}]/gu, '')), bytes.length > SHOW && h('p', { class: 'muted' }, 'This is the beginning. Save it to read the rest.'))); title.focus({ preventScroll: true }); here.scrollIntoView({ block: 'nearest' })
    }
    const readable = (name, bytes) => pictureType(bytes) || TEXT.test(name)
    const shown = [h('p', { class: 'muted' }, 'Text and pictures can be read here. Anything else is only saved: open it as carefully as a file from a mail.'), h('ul', { class: 'b-files' }, [...files].sort(([a], [b]) => (a === 'debrief.json') - (b === 'debrief.json')).map(([name, bytes]) => {          // what is for a person first (Issues__Send #1323)
        const says = str(name, 200), can = readable(name, bytes), machine = name === 'debrief.json'
        // saved under the name that stands here, and no other: a hidden sign could make it look like another kind of file (cl-1.security.semgrep)
        return h('li', {}, h('span', { class: 'b-name', translate: 'no' }, says), machine && h('span', { class: 'muted b-for' }, 'For programs: this briefing, as data'), h('span', { class: 'muted' }, bytesLabel(bytes.length)), can && h('button', { type: 'button', class: 'btn secondary', 'aria-label': `Look at ${says}`, onclick: () => see(name, bytes) }, 'Look'), h('button', { type: 'button', class: 'btn secondary', 'aria-label': `Save it: ${says}`, onclick: () => saveAs(bytes, says.split('/').at(-1).trim() || 'file') }, 'Save it'))
    })), here]
    /** From a slide to a file of the same picture: the fold is opened, and the file shown in it. */
    return { list: shown, see: name => { const bytes = files.get(name); if (!bytes || !readable(name, bytes)) return false; here.closest('details').open = true; see(name, bytes); return true } }
}

/** A CSV file as cells (Issues__Send #1323): every cell is text and nothing else, never worked out as a formula, never HTML. At most ROWS rows and COLS columns, and a word when it is cut. */
const ROWS = 200, COLS = 30
function cells(text, more) {
    const first = text.split(/\r?\n/, 1)[0], by = (first.match(/;/g) ?? []).length > (first.match(/,/g) ?? []).length ? ';' : ','          // the separator of its first line
    const rows = [], cut = { rows: false, cols: false, cell: false }; let row = [], cell = '', quoted = false
    const end = () => { const v = str(cell.replace(/[\p{Cf}]/gu, ''), SHOW); if (row.length < COLS) row.push(v.length > 500 ? (cut.cell = true, `${v.slice(0, 500)}…`) : v); else cut.cols = true; cell = '' }          // a long cell ends in … and is said under the table
    for (let i = 0; i < text.length; i++) {
        const c = text[i]
        if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') quoted = false; else cell += c; continue }
        if (c === '"' && !cell) quoted = true
        else if (c === by) end()
        else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; end(); rows.push(row); row = []; if (rows.length >= ROWS) { cut.rows = i < text.length - 1; break } }
        else cell += c
    }
    if (rows.length < ROWS && (cell || row.length) && !more) { end(); rows.push(row) }          // when the file goes on past what was read, its last row here may be half a row: it is left out
    const [head = [], ...body] = rows
    return h('div', { class: 'b-csv-box' },
        h('div', { class: 'b-csv-scroll', tabindex: '0', role: 'region', 'aria-label': 'The table' }, h('table', { class: 'b-csv' }, h('thead', {}, h('tr', {}, head.map(c => h('th', { scope: 'col' }, c)))), h('tbody', {}, body.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))),
        h('p', { class: 'muted' }, 'Each cell is shown as text: nothing in it is worked out.'),
        (cut.rows || more) && h('p', { class: 'muted' }, `These are the first ${rows.length} rows. Save it to see the rest.`),
        cut.cols && h('p', { class: 'muted' }, `Only the first ${COLS} columns are shown. Save it to see the rest.`),
        cut.cell && h('p', { class: 'muted' }, 'Some cells are long: only their first 500 letters are shown, ending in …. Save it to see the rest.'))
}
