/* timeline.js: /admin/timeline/ shows what record.mjs wrote down in this browser: where somebody waited longest, and each page on a line of time. It reads, and sends nothing. */
import { h, $, $$, status, button, bytesLabel, saveAs, copy } from '../app/ui.js'
import { ON, KEPT, tidy } from './record.mjs'

const says = $('#rec-says'), pick = $('#rec-page'), line = $('#rec-line'), sort = { file: 'ask', call: 'ask', load: 'ask', do: 'do', see: 'see', note: 'see', fault: 'bad', busy: 'bad', slow: 'bad' }, MANY = 1500
const isOn = () => { try { return !!localStorage.getItem(ON) } catch { return false } }
/** Every page that is kept, the newest first: { key, page, list }. */
const all = () => Object.keys(localStorage).filter(k => k.startsWith(KEPT)).sort().reverse().flatMap(key => { try { const { page, list } = JSON.parse(localStorage.getItem(key)); return Array.isArray(list) ? [{ key, page, list: [...list].sort((a, b) => a.t - b.t) }] : [] } catch { return [] } })
const ms = n => n >= 10000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`, clock = t => new Date(t).toLocaleTimeString('en-GB'), where = x => `${x.where ? x.where : ''}${x.path ?? ''}${x.asked ? `?${x.asked.join('&')}` : ''}`
/** What a line says, in few words. */
function words(x) {
    if (x.k === 'do') return `${x.what} ${x.on}${x.to ? `, to ${x.to}` : ''}${x.by ? ` (${x.by})` : ''}`
    if (x.k === 'file') return `${where(x)}`; if (x.k === 'call') return `${x.how} ${where(x)}`
    if (x.k === 'fault') return [x.what, x.name, x.code, x.says, x.on, x.path && where(x), x.at].filter(Boolean).join(' · ')
    if (x.k === 'slow') return `the browser took long to answer ${x.what}`; return [x.what, x.on, x.by].filter(v => v !== undefined).join(' ')
}
const NAMES = { file: 'request', call: 'code asked', load: 'page', do: 'you', see: 'page changed', note: 'note', fault: 'error', busy: 'busy', slow: 'slow' }
const LONG = { ms: 'took', wait: 'waited for the server', load: 'came in', dns: 'found the address of the server', sent_on: 'sent on to another address, times', join: 'made a new connection', held: 'held back by the browser', reused: 'on an old connection', idle: 'that host was quiet for', proto: 'protocol', hidden: 'the server hides its times', got: 'over the network', size: 'size', up: 'sent', status: 'status', failed: 'failed', kept: 'from the cache of this browser', by: 'asked by', then: 'ended when', delay: 'before the code ran', run: 'the code ran', ready: 'page ready', done: 'page done' }
const more = x => Object.entries(LONG).flatMap(([k, name]) => x[k] === undefined || x[k] === 0 && !['got'].includes(k) ? [] : [[name, typeof x[k] !== 'number' || k === 'status' ? x[k] === true ? 'yes' : String(x[k]) : ['got', 'size', 'up'].includes(k) ? bytesLabel(x[k]) : k === 'by' ? String(x[k]) : ms(x[k])]])
/** The requests that ran between a press and what came of it. */
const during = (list, x) => list.filter(y => y.k === 'file' && y.t < x.t + x.ms && y.t + y.ms > x.t)

/** The request that took longest of those, and on what kind of connection. */
function slowest(asked) {
    const y = [...asked].sort((a, b) => b.ms - a.ms)[0]; if (!y) return ''
    return ` ${y.k === 'load' ? 'Of that,' : `The slowest: ${where(y).split('/').pop() || where(y)}, ${ms(y.ms)}, of which`} ${(([n, what]) => `${ms(n)} ${what}`)([[y.wait ?? 0, 'waiting for the server'], [y.held ?? 0, 'held back by the browser'], [y.load ?? 0, 'coming in'], [y.dns ?? 0, 'to find the address of the server'], [y.join ?? 0, 'to make a new connection']].sort((a, b) => b[0] - a[0])[0])}${y.reused ? ` on an old connection${y.idle > 1000 ? ` that was quiet for ${ms(y.idle)}` : ''}` : y.join ? ' on a new connection' : ''}.`
}
function waits(pages) {
    const top = pages.flatMap(p => p.list.filter(x => x.k === 'do' && x.ms >= 100 || x.k === 'load' && x.ms >= 500).map(x => ({ p, x }))).sort((a, b) => b.x.ms - a.x.ms).slice(0, 10); $('#rec-waits').hidden = !top.length
    $('.rec-longest').replaceChildren(...top.map(({ p, x }) => { const asked = x.k === 'load' ? [x] : during(p.list, x); return h('li', {}, h('b', {}, ms(x.ms)), ' ', words(x), h('small', {}, `${p.page.path}, ${clock(p.page.at + x.t)}. ${x.k === 'load' ? 'From the press on the page before, until this page had come.' : asked.length ? `Meanwhile ${asked.length === 1 ? 'one request' : `${asked.length} requests`}.` : 'No request meanwhile.'}${x.then ? ` It ended when ${x.then}.` : ''}${slowest(asked)}`), ' ', button('Show it', () => { pick.value = p.key; draw(); const at = $(`[data-t="${x.t}"]`, line); if (at) { at.open = true; at.scrollIntoView({ block: 'center' }); $('summary', at).focus() } }, 'secondary')) }))
}
let kept = []
function draw() {
    const p = kept.find(x => x.key === pick.value) ?? kept[0]; if (!p) return line.replaceChildren()
    const want = new Set($$('.rec-kinds input:checked').map(i => i.value)), some = p.list.filter(x => want.has(sort[x.k])), end = Math.max(1, ...p.list.map(x => x.t + (x.ms ?? 0))), asked = p.list.filter(x => x.k === 'file'), net = asked.reduce((n, x) => n + (x.got ?? 0), 0)
    $('#rec-about').textContent = [`${p.page.path} ${p.page.version}`, `${new Date(p.page.at).toLocaleString('en-GB')}`, `${ms(end)} long`, `${asked.length} requests`, `${bytesLabel(net)} over the network`, some.length > MANY && `the first ${MANY} of ${some.length} lines`].filter(Boolean).join(' · ')
    // Each part between two lines that are far apart is its own stretch, so that a second is not lost in ten minutes of reading
    const parts = []; let last = null; for (const x of some.slice(0, MANY)) { if (!last || x.t - last.to > 2000) parts.push(last = { from: x.t, to: x.t, list: [] }); last.list.push(x); last.to = Math.max(last.to, x.t + Math.min(x.ms ?? 0, 30000)) }
    line.replaceChildren(...parts.map(({ from, to, list }) => { const wide = Math.max(to - from, 50); return h('section', { class: 'rec-stretch' }, h('h3', {}, `${clock(p.page.at + from)}, ${ms(from)} after the page began`), ...list.map(x => {
        const bar = h('i', { class: 'rec-bar' }), s = bar.style; s.setProperty('--from', `${100 * (x.t - from) / wide}%`); s.setProperty('--long', `${100 * Math.min(x.ms ?? 0, to - x.t) / wide}%`)
        return h('details', { class: 'rec-one', 'data-k': sort[x.k], 'data-t': x.t }, h('summary', {}, h('span', { class: 'rec-t' }, `+${ms(x.t - from)}`), h('span', { class: 'rec-k' }, NAMES[x.k] ?? x.k), h('span', { class: 'rec-w' }, words(x)), h('span', { class: 'rec-ms' }, x.ms ? ms(x.ms) : ''), h('span', { class: 'rec-track' }, bar)), h('dl', {}, more(x).flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))) })) }))
}
function show() {
    const on = isOn(), was = pick.value; kept = all(); $('#rec-switch').textContent = on ? 'Stop recording' : 'Start recording'; $('#rec-switch').setAttribute('aria-pressed', String(on))
    for (const id of ['#rec-save', '#rec-copy', '#rec-clear']) $(id).disabled = !kept.length; $('#rec-pages').hidden = !kept.length
    pick.replaceChildren(...kept.map(({ key, page, list }) => h('option', { value: key }, `${clock(page.at)} ${page.path}, ${list.length} lines`))); if (kept.some(p => p.key === was)) pick.value = was; waits(kept); draw()
    status(says, on ? kept.length ? `It records. ${kept.length === 1 ? 'One page is' : `${kept.length} pages are`} kept, and this list follows.` : 'It records, on every open page of Send in this browser, until you press Stop. Reloading a page or going to another one does not end it.' : kept.length ? 'It does not record. What is kept stays for a week, or until you delete it.' : 'It does not record, and nothing is kept.', on ? 'ok' : '')
}
/** For an agent, or an issue: one line for each thing, the oldest page first. */
export const asText = pages => [...pages].reverse().map(p => [`== ${p.page.path} ${p.page.version} ${new Date(p.page.at).toISOString()} (${p.page.how ?? 'opened'}, ${p.page.wide} px)`, ...p.list.map(x => `${String(Math.round(x.t)).padStart(8)}  ${(NAMES[x.k] ?? x.k).padEnd(12)}  ${words(x)}${more(x).length ? `  [${more(x).map(([a, b]) => `${a} ${b}`).join(', ')}]` : ''}`)].join('\n')).join('\n\n')

$('#rec-switch').addEventListener('click', () => { try { if (isOn()) localStorage.removeItem(ON); else localStorage.setItem(ON, new Date().toISOString()) } catch { return status(says, 'This browser keeps nothing for this page, so it cannot record.', 'error') } show() })
$('#rec-save').addEventListener('click', () => saveAs(new TextEncoder().encode(JSON.stringify({ about: 'What happened on send.sgit.ai in one browser, from /admin/timeline/. Times in milliseconds from the beginning of each page. No text, name, file or key is in it.', made: new Date().toISOString(), agent: kept[0]?.page.agent, pages: kept.map(({ page, list }) => ({ page, list })) }, null, 1)), 'send-timeline.json', 'application/json'))
$('#rec-copy').addEventListener('click', e => copy(asText(kept), e.currentTarget))
$('#rec-clear').addEventListener('click', () => { for (const k of Object.keys(localStorage)) if (k.startsWith(KEPT)) localStorage.removeItem(k); show() })
pick.addEventListener('change', draw); $('.rec-kinds').addEventListener('change', draw)
try { tidy() } catch { /* no storage */ }
let soon = 0; addEventListener('storage', e => { if (e.key && e.key !== ON && !e.key.startsWith(KEPT)) return; clearTimeout(soon); soon = setTimeout(() => { if (!$('.rec-one[open]')) show(); else kept = all() }, 400) })          // another tab wrote. What somebody reads now does not jump
show()
