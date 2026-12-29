/* view.mjs: shows a briefing that read.mjs has checked (Issues__Send #857). From the debrief of cl-1.send.crm. Rules of cl-1.security.semgrep, 29 December 2026:
 * who signed comes from our own list, and what the picture says about itself is marked as its own words; text is text; pictures are PNG, JPEG or WebP by their first bytes,
 * and not too large; no SVG, no HTML, no PDF and no film is shown, they can be saved; an address stays text. So no button and no link here comes out of the picture. */
import { h, saveAs, bytesLabel } from '../app/ui.js'
import { sizeOf } from '../secret/picture.mjs'
import { notes } from './notes.mjs'
import { idOf } from './reply.mjs'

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

export async function show(place, { says, cover, files }, { name, number, give = null }) {
    for (const u of urls) URL.revokeObjectURL(u); urls = []
    let D = null; try { D = files.has('debrief.json') ? JSON.parse(new TextDecoder().decode(files.get('debrief.json'))) : null } catch { D = null } if (D?.format !== 'debrief/1' || Array.isArray(D)) D = null
    const N = D && notes({ from: str(D.from ?? says.by, 60), number: str(D.number, 6), at: str(D.at, 20), give }), when = new Date(D?.at ?? says.at)
    const parts = [...(D ? [['now', 'Now', now(D, N)], ['since', 'What happened', since(D, N)], ['slides', 'Slides', slides(D, files)]] : []), ['files', 'All files', all(files)]].filter(p => p[2])
    const tabs = h('div', { class: 'b-tabs', role: 'tablist', 'aria-label': 'The parts of the briefing' }), panes = parts.map(([id, , node]) => h('section', { id: `p-${id}`, role: 'tabpanel', 'aria-labelledby': `t-${id}`, hidden: '' }, node))
    const pick = (id, focus) => parts.forEach(([x], i) => { const on = x === id, t = tabs.children[i]; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; panes[i].hidden = !on; if (on && focus) (id === 'slides' && panes[i].querySelector('.b-stage') || t).focus({ preventScroll: true }) })
    for (const [id, label] of parts) tabs.append(h('button', { type: 'button', role: 'tab', id: `t-${id}`, 'aria-controls': `p-${id}`, onclick: () => pick(id, true) }, label))
    tabs.addEventListener('keydown', e => { const i = [...tabs.children].indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || i < 0) return; e.preventDefault(); const n = (i + d + parts.length) % parts.length; pick(parts[n][0]); tabs.children[n].focus() })
    const type = pictureType(cover)
    place.replaceChildren(h('div', { class: 'b-head' }, type && h('img', { class: 'b-cover', src: url(cover, type), alt: 'The picture that you got' }), h('div', {},
        h('h1', { tabindex: '-1' }, str(D?.headline, 160) || str(says.title, 90) ? own(str(D?.headline, 160) || str(says.title, 90)) : 'Files in a picture'),
        h('p', { class: 'b-check', 'data-s': name ? 'live' : 'waits', id: 'b-who' }, name ? `Signed by ${name}: the key is in our own list. Nothing was changed.` : `Signed with a key that we do not know: ${number}. Nothing was changed since then, but we cannot say who it is. Ask the person that you think sent it.`),
        h('p', { class: 'b-claims muted' }, h('span', {}, `It says that it is from ${str(D?.from ?? says.by, 60) || '?'}.`), ' ', str(D?.number, 6) && h('span', {}, str(D.version, 10) ? `Number ${str(D.number, 6)}, version ${str(D.version, 10)}.` : `Number ${str(D.number, 6)}.`), ' ', !Number.isNaN(+when) && h('span', {}, `Made on ${when.toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}.`)),
        D && h('p', { class: 'b-claims muted', translate: 'no' }, [str(D.status_says, 90), str(D.class_says, 90)].filter(Boolean).join(' ')))), tabs, ...panes, ...(N ? [N.bar] : []))
    const has = id => parts.some(p => p[0] === id), asks = D && ['needs', 'blockers', 'work', 'next'].some(k => list(D[k]).length)          // several documents and no question: it begins with them, and not with "Nothing is needed from you"
    pick(asks ? 'now' : has('slides') ? 'slides' : 'files')
}

function now(D, N) {
    const needs = list(D.needs, 12), blocked = list(D.blockers), next = list(D.next), work = list(D.work)
    return [h('h2', {}, needs.length ? 'What is needed from you' : 'Nothing is needed from you'), h('div', { class: 'b-cards' }, needs.map((n, i) => h('article', { class: 'b-card', 'data-s': 'waits' }, h('h3', { translate: 'no' }, `${i + 1}. ${str(n.title, 160)}`), n.text && h('p', { translate: 'no' }, str(n.text)), n.why && h('p', { class: 'muted' }, h('span', {}, 'The reason: '), own(str(n.why))), address(n.link, n.link_says), N.need(i + 1, idOf(n.id, `needs/${i}`), str(n.title, 160), (Array.isArray(n.options) ? n.options : []).slice(0, 5).map(o => str(o, 60)).filter(Boolean))))),
        blocked.length > 0 && [h('h2', {}, 'What is blocked'), h('div', { class: 'b-cards' }, blocked.map((b, i) => h('article', { class: 'b-card', 'data-s': 'blocked' }, h('h3', { translate: 'no' }, str(b.what, 160)), h('p', {}, h('strong', {}, 'Waits for: '), own(str(b.who, 120))), h('p', { class: 'muted', translate: 'no' }, str(b.says)), address(b.link, b.link_says), N.note('What is blocked', `blockers/${i}`, str(b.what, 160)))))],
        work.length > 0 && [h('h2', {}, 'Where each thing stands'), h('div', { class: 'b-cards' }, work.map((w, i) => h('article', { class: 'b-card' }, h('h3', {}, own(str(w.name, 120)), ' ', tag(w.state)), h('p', { translate: 'no' }, str(w.says)), address(w.link), N.note('Where each thing stands', `work/${i}`, str(w.name, 120)))))],
        next.length > 0 && [h('h2', {}, 'What comes next'), h('ul', { class: 'b-list' }, next.map((n, i) => h('li', {}, own(`${str(n.what)} (${str(n.who, 60)})`), N.note('What comes next', `next/${i}`, str(n.what, 160)))))]].flat(2)
}
function since(D, N) {
    const log = list(D.since_last), know = (Array.isArray(D.know) ? D.know : []).slice(0, 20).map(k => str(k)).filter(Boolean); if (!log.length && !know.length) return null
    return [log.length > 0 && [h('h2', {}, 'What happened since the last time'), h('ul', { class: 'b-list' }, log.map((x, i) => h('li', {}, h('strong', { translate: 'no' }, `${str(x.when, 30)} `), own(str(x.what)), N.note('What happened', `since_last/${i}`, str(x.what, 160)))))], know.length > 0 && [h('h2', {}, 'Worth knowing'), h('ul', { class: 'b-list' }, know.map((k, i) => h('li', {}, own(k), N.note('Worth knowing', `know/${i}`, k.slice(0, 160)))))], D.cost && h('p', { class: 'muted', translate: 'no' }, str(D.cost, 300))].flat(2)
}

const NS = 'http://www.w3.org/2000/svg'
const sign = d => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d < 0 ? 'M15 4 7 12l8 8' : 'm9 4 8 8-8 8'); s.append(p); return s }
let keys = null
addEventListener('keydown', e => { const p = document.getElementById('p-slides'); if (keys && p && !p.hidden && !p.closest('[hidden]') && !(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest?.('textarea,input,[role=tablist]')) keys(e) })
function slides(D, files) {
    keys = null; const S = list(D.slides).map(s => ({ title: str(s.title, 90), bytes: files.get(str(s.file, 200)) })).map(s => ({ ...s, type: s.bytes && pictureType(s.bytes) })).filter(s => s.type); if (!S.length) return null
    let i = 0, x0 = null; const img = h('img', { alt: '' }), at = h('span', { role: 'status' }), step = d => go(i + d), arrow = (side, says, d) => { const b = h('button', { type: 'button', class: `b-arrow ${side}`, 'aria-label': says, onclick: () => step(d) }); b.append(sign(d)); return b }
    const back = arrow('left', 'Slide before', -1), on = arrow('right', 'Next slide', 1), stage = h('div', { class: 'b-stage', tabindex: '0', role: 'group', 'aria-label': 'The slides. The arrow keys go on and back' }, img, back, on)
    for (const s of S) s.src = url(s.bytes, s.type)
    const small = h('div', { class: 'b-small' }, S.map((s, n) => h('button', { type: 'button', 'aria-label': `Slide ${n + 1}: ${s.title}`, onclick: () => go(n) }, h('img', { src: s.src, alt: '' }))))
    const go = n => { const had = document.activeElement; i = Math.max(0, Math.min(S.length - 1, n)); img.src = S[i].src; img.alt = `Slide ${i + 1}: ${S[i].title}`; at.textContent = `${i + 1} of ${S.length}: ${S[i].title}`; back.hidden = i === 0; on.hidden = i === S.length - 1; if ((had === back || had === on) && had.hidden) stage.focus({ preventScroll: true }); [...small.children].forEach((b, k) => b.setAttribute('aria-current', String(k === i))) }
    keys = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); step(d) } }
    stage.addEventListener('pointerdown', e => { x0 = e.target.closest('button') ? null : e.clientX }); stage.addEventListener('pointerup', e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) step(d < 0 ? 1 : -1) })
    go(0)
    return [h('h2', {}, 'The slides'), stage, h('p', { class: 'b-bar' }, at, stage.requestFullscreen && h('button', { type: 'button', class: 'btn secondary', onclick: () => stage.requestFullscreen().then(() => stage.focus(), () => {}) }, 'Whole screen')), small]
}

function all(files) {
    const here = h('div', {}), TEXT = /\.(txt|md|json|csv)$/i
    const see = (name, bytes) => {
        const type = pictureType(bytes), title = h('h3', { tabindex: '-1', translate: 'no' }, str(name, 200)), whole = type ? '' : new TextDecoder().decode(bytes.subarray(0, SHOW))
        here.replaceChildren(title, type ? h('img', { class: 'b-one', src: url(bytes, type), alt: str(name, 200) }) : h('div', {}, h('pre', { tabindex: '0' }, whole.replace(/[\p{Cf}]/gu, '')), bytes.length > SHOW && h('p', { class: 'muted' }, 'This is the beginning. Save it to read the rest.'))); title.focus({ preventScroll: true }); here.scrollIntoView({ block: 'nearest' })
    }
    return [h('h2', {}, files.size === 1 ? 'One file inside' : `${files.size} files inside`), h('p', { class: 'muted' }, 'Text and pictures can be read here. Anything else is only saved: open it as carefully as a file from a mail.'), h('ul', { class: 'b-files' }, [...files].map(([name, bytes]) => {
        const says = str(name, 200), can = pictureType(bytes) || TEXT.test(name)
        // saved under the name that stands here, and no other: a hidden sign could make it look like another kind of file (cl-1.security.semgrep)
        return h('li', {}, h('span', { class: 'b-name', translate: 'no' }, says), h('span', { class: 'muted' }, bytesLabel(bytes.length)), can && h('button', { type: 'button', class: 'btn secondary', 'aria-label': `Look at ${says}`, onclick: () => see(name, bytes) }, 'Look'), h('button', { type: 'button', class: 'btn secondary', 'aria-label': `Save it: ${says}`, onclick: () => saveAs(bytes, says.split('/').at(-1).trim() || 'file') }, 'Save it'))
    })), here]
}
