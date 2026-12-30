/* timeline.js: /admin/timeline/ shows what record.mjs wrote down in this browser. From the whole to one request (Dinis, 30 December 2026: "we just need to make it usable"):
 *   1. every visit of a page on one line, with how long it took to come and to be ready
 *   2. one visit, moment by moment: the page opens, and then each press with all that came of it. The longest moments are open
 *   3. in a moment, what took time is a bar with its parts. What came from the cache or in less than QUICK ms is one line, which opens
 * And what each server took, over all pages, because an old connection that died shows there. It reads, and sends nothing; "Hand it to an agent" only puts it into the box of Messages. */
import { h, $, $$, status, button, bytesLabel, saveAs, copy } from '../app/ui.js'
import { ON, KEPT, tidy } from './record.mjs'

const says = $('#rec-says'), line = $('#rec-line'), sort = { file: 'ask', call: 'ask', load: 'ask', do: 'do', see: 'see', note: 'see', fault: 'bad', busy: 'bad', slow: 'bad' }
const QUICK = 50, SLOW = 1000, FELT = 300, GAP = 2000, MANY = 600, VISITS = 12, READER = 'cl-1.send.dev-ops'
const isOn = () => { try { return !!localStorage.getItem(ON) } catch { return false } }
/** Every page that is kept, the newest first: { key, page, list }. */
const all = () => Object.keys(localStorage).filter(k => k.startsWith(KEPT)).sort().reverse().flatMap(key => { try { const { page, list } = JSON.parse(localStorage.getItem(key)); return Array.isArray(list) ? [{ key, page, list: [...list].sort((a, b) => a.t - b.t) }] : [] } catch { return [] } })
const ms = n => n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)} s` : `${Math.round(n)} ms`, clock = t => new Date(t).toLocaleTimeString('en-GB'), where = x => `${x.where ? x.where : ''}${x.path ?? ''}${x.asked ? `?${x.asked.join('&')}` : ''}`
const many = (n, one, more = one + 's') => n === 1 ? `1 ${one}` : `${n} ${more}`, pace = n => n >= SLOW ? 'slow' : n >= FELT ? 'felt' : 'quick'
/** What a line says, in few words. */
function words(x) {
    if (x.k === 'do') return `${x.what} ${x.on}${x.to ? `, to ${x.to}` : ''}${x.by ? ` (${x.by})` : ''}`
    if (x.k === 'file') return `${where(x)}`; if (x.k === 'call') return `${x.how} ${where(x)}`
    if (x.k === 'fault') return [x.what, x.name, x.code, x.says, x.on, x.path && where(x), x.at].filter(Boolean).join(' · ')
    if (x.k === 'slow') return `the browser took long to answer ${x.what}`; return [x.what, x.on, x.by].filter(v => v !== undefined).join(' ')
}
const NAMES = { file: 'request', call: 'code asked', load: 'page', do: 'you', see: 'page changed', note: 'note', fault: 'error', busy: 'busy', slow: 'slow' }
const LONG = { ms: 'took', wait: 'waited for the server', load: 'came in', dns: 'found the address of the server', sent_on: 'sent on to another address, times', join: 'made a new connection', held: 'held back by the browser', reused: 'on an old connection', idle: 'that host was quiet for', proto: 'protocol', hidden: 'the server hides its times', got: 'over the network', size: 'size', up: 'sent', status: 'status', failed: 'failed', kept: 'from the cache of this browser', by: 'asked by', then: 'ended when', delay: 'before the code ran', run: 'the code ran', ready: 'page ready', done: 'page done' }
const more = x => Object.entries(LONG).flatMap(([k, name]) => x[k] === undefined || x[k] === 0 && !['got'].includes(k) ? [] : [[name, typeof x[k] !== 'number' || k === 'status' ? x[k] === true ? 'yes' : String(x[k]) : ['got', 'size', 'up'].includes(k) ? bytesLabel(x[k]) : ['by', 'sent_on'].includes(k) ? String(x[k]) : ms(x[k])]])
/** The parts of a request, in the order in which they happen. What the browser does not say is "before". */
const PARTS = [['held', 'held back by the browser'], ['dns', 'found the address'], ['join', 'new connection'], ['wait', 'waited for the server'], ['load', 'came in']]
const wrong = x => x.failed || x.status >= 400, quick = x => (x.k === 'file' || x.k === 'call') && !wrong(x) && (x.kept || x.ms < QUICK)

/** Why a request took long, in one sentence. */
function because(x) {
    const [n, what] = [[x.wait ?? 0, 'waiting for the server'], [x.held ?? 0, 'held back by the browser'], [x.load ?? 0, 'coming in'], [x.dns ?? 0, 'to find the address of the server'], [x.join ?? 0, 'to make a new connection']].sort((a, b) => b[0] - a[0])[0]
    return n ? `${ms(n)} ${what}${x.reused ? ` on an old connection${x.idle > 1000 ? ` that was quiet for ${ms(x.idle)}` : ''}` : x.join ? ' on a new connection' : ''}` : ''
}
/** The moments of a visit: { at, title, x, list, took }. A press begins one, and what a press sets off at once, as a change of the same box, belongs to it. After GAP with nothing, what comes is not of the press any more. */
function moments(p) {
    const load = p.list.find(x => x.k === 'load'), out = [{ at: 0, title: 'The page opens', x: load, list: [] }]; let end = 0, press = -Infinity
    for (const x of p.list) {
        let m = out.at(-1)
        if (x.k === 'do') { if (x.t - press > 80 || m.own) out.push(m = { at: x.t, title: words(x), x, list: [] }); press = x.t }
        else if (x.t - end > GAP && x.t - m.at > GAP && !m.own) out.push(m = { at: x.t, title: 'By itself, without a press', own: true, list: [] })
        m.list.push(x); end = Math.max(end, x.t + (x.ms ?? 0))
    }
    for (const m of out) { const asked = m.list.filter(x => x.k === 'file' || x.k === 'load'); m.took = m.own ? Math.max(0, ...asked.map(x => x.ms ?? 0)) : m.at ? Math.max(0, ...m.list.filter(x => x.k === 'do').map(x => x.ms ?? 0)) : load?.ready ?? load?.ms ?? 0; m.asked = asked; m.worst = asked.filter(x => !quick(x)).sort((a, b) => b.ms - a.ms)[0]; m.bad = m.list.filter(x => sort[x.k] === 'bad' && x.k === 'fault' || wrong(x)).length }
    return out
}

// ---------- 1. every visit ----------
let kept = [], picked = '', everyVisit = false, opened = new Map()          // opened: what somebody opened or closed, so that a new line never undoes it
const load = p => p.list.find(x => x.k === 'load'), ready = p => load(p)?.ready ?? 0, worstOf = p => [...p.list].filter(x => x.k === 'do' && x.ms).sort((a, b) => b.ms - a.ms)[0]
const bar = (from, long, wide, kind) => { const i = h('i', { class: 'rec-bar', 'data-part': kind }); i.style.setProperty('--from', `${100 * from / wide}%`); i.style.setProperty('--long', `${100 * long / wide}%`); return i }
function visits() {
    const slow = $('#rec-only').checked, some = kept.filter(p => !slow || Math.max(ready(p), worstOf(p)?.ms ?? 0) >= SLOW || p.list.some(x => x.k === 'fault')), wide = Math.max(1000, ...some.map(ready)), shown = everyVisit ? some : some.slice(0, VISITS); let day = ''
    $('#rec-visits').replaceChildren(...shown.map(p => {
        const l = load(p), w = worstOf(p), asked = p.list.filter(x => x.k === 'file'), net = asked.filter(x => !x.kept).length, bad = p.list.filter(x => x.k === 'fault').length, d = new Date(p.page.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), new_ = d !== day; day = d
        const b = h('button', { type: 'button', class: 'rec-visit', 'aria-pressed': String(p.key === picked), 'data-key': p.key, 'data-pace': pace(Math.max(ready(p), w?.ms ?? 0)), onclick: () => { picked = p.key; visits(); draw(); $('#rec-one').scrollIntoView({ block: 'start' }) } },
            h('span', { class: 'rec-t' }, clock(p.page.at)), h('strong', {}, p.page.path), h('span', { class: 'rec-ms' }, l ? ms(ready(p)) : ''), h('span', { class: 'rec-track' }, l ? [bar(0, l.ms, wide, 'wait'), bar(l.ms, Math.max(0, ready(p) - l.ms), wide, 'load')] : ''),
            h('small', {}, [l?.ms >= FELT && because(l), `${many(asked.length, 'request')}, ${net} over the network`, w?.ms >= FELT && `longest press: ${words(w)}, ${ms(w.ms)}`, bad && many(bad, 'error')].filter(Boolean).join(' · ')))
        return h('li', {}, new_ ? h('h3', {}, d) : '', b)
    }), ...some.length > shown.length ? [h('li', {}, button(`Show all ${some.length}`, () => { everyVisit = true; visits() }, 'secondary'))] : [], ...some.length ? [] : [h('li', {}, 'No visit was slow, and none had an error.')])
}

// ---------- 2 and 3. one visit ----------
const short = x => x.k === 'file' ? `${x.where ? `${x.where} ` : ''}${x.path?.replace(/\/$/, '').split('/').pop() || x.path}` : words(x)
function row(x, from, wide) {
    const got = x.k === 'file' || x.k === 'load' ? x.kept ? 'cache' : x.got ? bytesLabel(x.got) : '' : ''; let at = x.t - from, parts = PARTS.filter(([k]) => x[k] > 0).map(([k]) => { const b = bar(at, x[k], wide, k); at += x[k]; return b }); if (!parts.length) parts = [bar(x.t - from, x.ms ?? 0, wide, sort[x.k])]
    return h('details', { class: 'rec-one', 'data-k': sort[x.k], 'data-t': x.t, 'data-bad': wrong(x) ? '' : false }, h('summary', {}, h('span', { class: 'rec-w', title: words(x) }, h('b', {}, NAMES[x.k] ?? x.k), ' ', short(x)), h('span', { class: 'rec-got' }, wrong(x) ? String(x.status ?? x.failed) : got), h('span', { class: 'rec-ms', 'data-pace': pace(x.ms ?? 0) }, x.ms ? ms(x.ms) : ''), h('span', { class: 'rec-track' }, parts)),
        h('dl', {}, h('dt', {}, 'what'), h('dd', {}, words(x)), h('dt', {}, 'began'), h('dd', {}, `${ms(x.t)} after the page`), more(x).flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])))
}
/** What is in a moment: on a scale of its own for each part between two lines that are far apart, so that a second is not lost in ten minutes of reading. */
function inside(m) {
    const find = $('#rec-find').value.trim().toLowerCase(), want = new Set($$('.rec-kinds input:checked').map(i => i.value)), list = m.list.filter(x => want.has(sort[x.k]) && (!find || words(x).toLowerCase().includes(find))), parts = []; let last = null
    for (const x of list.slice(0, MANY)) { if (!last || x.t - last.to > GAP) parts.push(last = { from: x.t, to: x.t, list: [] }); last.list.push(x); last.to = Math.max(last.to, x.t + Math.min(x.ms ?? 0, 30000)) }
    return [...parts.map(({ from, to, list }) => {
        const wide = Math.max(to - from, 50), few = find ? [] : list.filter(quick), most = few.length > 2 ? list.filter(x => !quick(x)) : list
        return h('div', { class: 'rec-stretch' }, h('p', { class: 'rec-scale', 'aria-hidden': 'true' }, h('span', {}, `+${ms(from)}`), h('span', {}, `+${ms(from + wide / 2)}`), h('span', {}, `+${ms(from + wide)}`)), most.map(x => row(x, from, wide)),
            few.length > 2 ? h('details', { class: 'rec-few' }, h('summary', {}, `${many(few.length, 'quick request')}: ${[few.some(x => x.kept) && `${few.filter(x => x.kept).length} from the cache of this browser`, few.some(x => !x.kept) && `${few.filter(x => !x.kept).length} in less than ${QUICK} ms`].filter(Boolean).join(', ')}`), few.map(x => row(x, from, wide))) : '')
    }), list.length > MANY ? h('p', {}, `The first ${MANY} of ${list.length} lines. Use "Find" to see others.`) : '', list.length ? '' : h('p', {}, 'Nothing of what you chose to see.')]
}
function draw() {
    const p = kept.find(x => x.key === picked) ?? kept[0]; if (!p) return line.replaceChildren(); picked = p.key
    const find = $('#rec-find').value.trim(), ms_ = moments(p).filter(m => !find || m.list.some(x => words(x).toLowerCase().includes(find.toLowerCase()))), first = [...ms_].sort((a, b) => b.took - a.took)[0], asked = p.list.filter(x => x.k === 'file'), net = asked.reduce((n, x) => n + (x.got ?? 0), 0)
    $('#rec-title').textContent = `${p.page.path} at ${clock(p.page.at)}`; $('#rec-about').textContent = [p.page.version, many(asked.length, 'request'), `${bytesLabel(net)} over the network`, `${many(ms_.filter(m => m.at && !m.own).length, 'press', 'presses')}`].filter(Boolean).join(' · ')
    line.replaceChildren(...ms_.map(m => {
        const key = `${p.key} ${m.at}`, open = opened.get(key) ?? (!!find || m === first), over = m.asked.filter(x => !x.kept).length
        const d = h('details', { class: 'rec-moment', 'data-at': m.at, 'data-pace': pace(m.took), open }, h('summary', {}, h('span', { class: 'rec-t' }, `+${ms(m.at)}`), h('strong', {}, m.title), h('span', { class: 'rec-ms', 'data-pace': pace(m.took) }, m.took ? ms(m.took) : ''),
            h('small', {}, [m.asked.length ? `${many(m.asked.length, 'request')}, ${over} over the network` : 'no request', m.worst && `slowest: ${short(m.worst)}, ${ms(m.worst.ms)}${because(m.worst) ? `, of that ${because(m.worst)}` : ''}`, m.x?.then && `it ended when ${m.x.then}`, m.bad && many(m.bad, 'error')].filter(Boolean).join(' · '))))
        const fill = () => { if (d.childElementCount === 1) d.append(h('div', { class: 'rec-in' }, inside(m))) }; if (open) fill(); $('summary', d).addEventListener('click', () => { fill(); opened.set(key, !d.open) }); return d
    }), ...ms_.length ? [] : [h('p', {}, 'Nothing on this page has these words.')])
}
/** What each server took, over all that is kept. "After a pause": on an old connection, when that server had been quiet for more than ten seconds. */
const middle = list => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0 }
function servers() {
    const by = new Map(); for (const p of kept) for (const x of p.list) if ((x.k === 'file' || x.k === 'load') && !x.kept && x.wait > 0) { const at = x.where || location.host; if (!by.has(at)) by.set(at, []); by.get(at).push(x) }
    $('#rec-servers').hidden = !by.size; $('#rec-servers tbody').replaceChildren(...[...by].sort((a, b) => b[1].length - a[1].length).map(([at, list]) => { const old = list.filter(x => x.reused && x.idle > 10000), new_ = list.filter(x => x.join > 0); return h('tr', {}, h('th', { scope: 'row' }, at), [String(list.length), ms(middle(list.map(x => x.wait))), ms(Math.max(...list.map(x => x.wait))), new_.length ? ms(middle(new_.map(x => x.join))) : '-', old.length ? `${ms(Math.max(...old.map(x => x.wait)))} (${old.length})` : '-', String(p_failed(at))].map(t => h('td', {}, t))) }))
}
const p_failed = at => kept.reduce((n, p) => n + p.list.filter(x => (x.k === 'file' || x.k === 'call') && (x.where || location.host) === at && wrong(x)).length, 0)

function show() {
    const on = isOn(); kept = all(); if (!kept.some(p => p.key === picked)) picked = kept[0]?.key ?? ''
    $('#rec-switch').textContent = on ? 'Stop recording' : 'Start recording'; $('#rec-switch').setAttribute('aria-pressed', String(on)); for (const id of ['#rec-save', '#rec-copy', '#rec-clear', '#rec-hand']) $(id).disabled = !kept.length; for (const id of ['#rec-all', '#rec-one']) $(id).hidden = !kept.length
    visits(); servers(); draw()
    status(says, on ? kept.length ? `It records. ${many(kept.length, 'visit')} kept, and this list follows.` : 'It records, on every open page of Send in this browser, until you press Stop. Reloading a page or going to another one does not end it.' : kept.length ? 'It does not record. What is kept stays for a week, or until you delete it.' : 'It does not record, and nothing is kept.', on ? 'ok' : '')
}
/** For an agent, or an issue: one line for each thing, the oldest page first. */
export const asText = pages => [...pages].reverse().map(p => [`== ${p.page.path} ${p.page.version} ${new Date(p.page.at).toISOString()} (${p.page.how ?? 'opened'}, ${p.page.wide} px)`, ...p.list.map(x => `${String(Math.round(x.t)).padStart(8)}  ${(NAMES[x.k] ?? x.k).padEnd(12)}  ${words(x)}${more(x).length ? `  [${more(x).map(([a, b]) => `${a} ${b}`).join(', ')}]` : ''}`)].join('\n')).join('\n\n')
/** What fits into one message: every visit in a line, and of the one that is open, what was not quick. */
export function brief(pages, p, most = 11000) {
    const out = ['From the timeline: ', '', `What I looked at: ${p.page.path} ${p.page.version}, ${new Date(p.page.at).toISOString()}`, ...moments(p).flatMap(m => [`+${ms(m.at)} ${m.title}${m.took ? `: ${ms(m.took)}` : ''}`, ...m.list.filter(x => x.k !== 'do' && x.k !== 'see' && !quick(x)).map(x => `    ${words(x)}${x.ms ? `, ${ms(x.ms)}` : ''}${because(x) && x.ms >= FELT ? `: ${because(x)}` : ''}${wrong(x) ? `, ${x.status ?? x.failed}` : ''}`)]), '', 'The visits before and after:', ...pages.map(q => `${new Date(q.page.at).toISOString().slice(0, 19)}Z ${q.page.path}, ready after ${ms(ready(q))}${worstOf(q) ? `, longest press ${ms(worstOf(q).ms)}` : ''}`), '', pages[0].page.agent]; let text = ''
    for (const l of out) { if (text.length + l.length > most) return `${text}(more is in the browser)`; text += `${l}\n` } return text.trimEnd()
}

$('#rec-switch').addEventListener('click', () => { try { if (isOn()) localStorage.removeItem(ON); else localStorage.setItem(ON, new Date().toISOString()) } catch { return status(says, 'This browser keeps nothing for this page, so it cannot record.', 'error') } show() })
$('#rec-save').addEventListener('click', () => saveAs(new TextEncoder().encode(JSON.stringify({ about: 'What happened on send.sgit.ai in one browser, from /admin/timeline/. Times in milliseconds from the beginning of each page. No text, name, file or key is in it.', made: new Date().toISOString(), agent: kept[0]?.page.agent, pages: kept.map(({ page, list }) => ({ page, list })) }, null, 1)), 'send-timeline.json', 'application/json'))
$('#rec-copy').addEventListener('click', e => copy(asText(kept), e.currentTarget))
$('#rec-clear').addEventListener('click', () => { for (const k of Object.keys(localStorage)) if (k.startsWith(KEPT)) localStorage.removeItem(k); opened = new Map(); show() })
// where Messages is set up, its drawer opens with the short form in the box. It goes when somebody presses Send there, and not before
try { $('#rec-hand').hidden = window.top !== window || !localStorage.getItem('send.sgit.ai.feedback-on') } catch { /* it stays hidden */ }
$('#rec-hand').addEventListener('click', async () => { const p = kept.find(x => x.key === picked) ?? kept[0]; await import('/assets/feedback/button.mjs').catch(() => {}); if (document.dispatchEvent(new CustomEvent('messages-about', { cancelable: true, detail: { to: READER, text: brief(kept, p) } }))) status(says, 'Messages does not open here. Copy it as text instead.', 'error') })
$('.rec-kinds').addEventListener('change', draw); $('#rec-only').addEventListener('change', visits); let typed = 0; $('#rec-find').addEventListener('input', () => { clearTimeout(typed); typed = setTimeout(draw, 200) })
try { tidy() } catch { /* no storage */ }
let soon = 0; addEventListener('storage', e => { if (e.key && e.key !== ON && !e.key.startsWith(KEPT)) return; clearTimeout(soon); soon = setTimeout(() => { if (!$('.rec-one[open]') && !document.activeElement?.closest?.('#rec-visits, #rec-line')) show(); else kept = all() }, 400) })          // another tab wrote. What somebody reads now does not jump
show()
