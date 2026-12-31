/* page.mjs: what log.mjs wrote down, on /use/credit/, in place of "What you used" (Issues__Send #82; the drawing: Dinis Cruz, "Right direction", 31 December 2026).
 * The list has no buttons on its lines. The bill is where somebody can change something, and only when they ask for it. */
import { h, button } from '../app/ui.js'
import { read, money } from '../app/credit.mjs'
import { PRICE, JOBS } from './units.mjs'
import { isOn, turn, days, lines, older, worths, setWorth, cost, item, clear, spent, WORTHS } from './log.mjs'
const SAYS = { page: 'A page opened', press: 'A press', file: 'A file, sent in a picture', drive: 'A file through your Google Drive', secret: 'A password or a short text' }, WORTH = { 0: 'Nothing at all', 0.5: 'Half', 1: 'The price', 2: 'Double' }
const pt = () => document.documentElement.lang.startsWith('pt'), pence = t => `${Math.round(t) / 10}p`, date = d => new Date(`${d}T12:00:00`).toLocaleDateString(pt() ? 'pt-PT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const page = p => p === 'private' ? 'a private page' : p === 'other' ? 'another page' : p === '/' ? 'send.sgit.ai' : p, hour = t => `${String(t).padStart(2, '0')}:00`
const ENDS = { done: 'done', stopped: 'not finished', failed: 'failed because of us' }, jobName = x => [JOBS[x.j].name, ...x.e ? [' ', h('small', {}, ENDS[x.e])] : []]
/** What a job is made of, as it was charged. */
const parts = x => { const steps = JOBS[x.j].steps.filter(s => x.s.includes(s[0])), sum = steps.reduce((a, s) => a + s[2], 0); return h('details', {}, h('summary', {}, ...jobName(x)), h('ul', { class: 'used-steps' }, ...steps.map(s => h('li', {}, h('span', {}, s[1]), h('b', {}, pence(s[2])))), ...x.e === 'done' ? [h('li', {}, h('span', {}, 'It worked: the rest'), h('b', {}, pence(x.c - sum)))] : x.e === 'failed' ? [h('li', {}, h('span', {}, 'Given back'), h('b', {}, pence(-sum)))] : [])) }
const name = x => x.j ? jobName(x) : x.u === 'press' ? [SAYS.press] : [SAYS[x.u], ' ', h('small', {}, page(x.p))]
let view = 'did', changing = false, edit = ''

function did(w) {
    const list = days().map(d => {
        const rows = []; for (const x of lines(d).reverse()) { const l = rows.at(-1); if (x.u === 'press' && l?.u === 'press' && l.p === x.p && l.t === x.t) { l.n++; l.sum += cost(x, w) } else rows.push({ ...x, n: 1, sum: cost(x, w) }) }
        return h('section', { class: 'used-day' }, h('h3', {}, date(d), ' ', h('small', {}, pence(rows.reduce((a, x) => a + x.sum, 0)))), h('ul', {}, ...rows.map(x => h('li', {}, h('time', {}, hour(x.t)), h('span', {}, ...x.j ? [parts(x)] : x.u === 'press' ? [x.n === 1 ? SAYS.press : `${x.n} presses`, ' ', h('small', {}, page(x.p))] : name(x)), h('b', {}, pence(x.sum))))))
    }), old = Object.entries(older().days).sort().reverse()
    return [...list.length ? list : [h('p', {}, 'Nothing yet.')], ...old.length ? [h('details', {}, h('summary', {}, 'Older days, as totals'), h('ul', {}, ...old.map(([d, u]) => h('li', {}, h('time', {}, d.slice(5)), h('span', {}, ...Object.entries(u).flatMap(([k, v], i) => [i ? ', ' : '', JOBS[k]?.name ?? SAYS[k], ` × ${v[0]}`])), h('b', {}, pence(Object.values(u).reduce((a, v) => a + v[1], 0)))))))] : []]
}
function bill(w) {
    const items = new Map(); for (const d of days()) for (const x of lines(d)) { const k = item(x), i = items.get(k) ?? { ...x, k, n: 0, full: 0 }; i.n++; i.full += x.c; if (x.j && i.e !== x.e) i.e = ''; items.set(k, i) }
    const all = [...items.values()].sort((a, b) => b.full - a.full); if (!all.length) return [h('p', {}, 'Nothing yet.')]
    const row = x => {
        const v = w[x.k] ?? 1, id = `worth-${all.indexOf(x)}`, open = changing && edit === x.k
        const tr = h('tr', {}, h('td', {}, changing ? h('button', { type: 'button', class: 'link', id, 'aria-expanded': String(open), onclick: () => { edit = open ? '' : x.k; draw(); document.getElementById(id)?.focus() } }, ...name(x)) : h('span', {}, ...name(x))), h('td', {}, String(x.n)), h('td', {}, ...v === 1 ? [pence(x.full)] : [h('s', {}, pence(x.full)), ' ', pence(x.full * v)]))
        if (!open) return [tr]
        const pick = h('select', { id: `${id}-is`, onchange: e => { setWorth(x.k, Number(e.target.value)); draw(); document.getElementById(`${id}-is`)?.focus() } }, ...WORTHS.map(n => h('option', { value: String(n), ...n === v ? { selected: '' } : {} }, WORTH[n])))
        return [tr, h('tr', { class: 'used-edit' }, h('td', { colspan: '3' }, h('label', { for: `${id}-is` }, 'Worth to you:'), ' ', pick))]
    }
    return [h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'What'), h('th', { scope: 'col' }, 'Times'), h('th', { scope: 'col' }, 'In all'))), h('tbody', {}, ...all.flatMap(row)), h('tfoot', {}, h('tr', {}, h('th', { scope: 'row', colspan: '2' }, 'Together'), h('td', {}, pence(all.reduce((a, x) => a + x.full * (w[x.k] ?? 1), 0)))))),
        h('p', {}, button(changing ? 'No more changes' : 'Make changes', () => { changing = !changing; edit = ''; draw() }, 'secondary')), ...changing ? [h('p', { class: 'muted' }, 'Press an item, and say what it was worth to you. Nobody checks it.')] : []]
}
let box
function draw() {
    const on = isOn(), w = worths(), some = days().length > 0, tab = (id, text) => h('button', { type: 'button', class: 'used-tab', 'aria-pressed': String(view === id), onclick: () => { view = id; draw(); box.querySelector('[aria-pressed=true]')?.focus() } }, text)
    const left = read().left - (on ? spent() : 0) / 10, big = document.getElementById('credit-left'); if (big) { big.textContent = money(left); big.classList.toggle('minus', left < 0) }
    box.replaceChildren(h('h2', {}, 'What you used'), h('p', {}, on ? `Each page that you open costs ${pence(PRICE.page)}, also when you open it again, and each press ${pence(PRICE.press)}. Nothing stops below zero, and nobody has to pay.` : 'Switched off: pages and presses are not written down, and cost nothing.'),
        ...on || some ? [h('div', { class: 'used-tabs' }, tab('did', 'What I did'), tab('bill', 'The bill')), h('div', { id: 'used-list' }, ...view === 'did' ? did(w) : bill(w))] : [],
        h('p', { class: 'muted' }, 'This browser writes down the page, the hour and the price. Never what you type, a name or a key, and we never see it. Whoever uses this browser can see it. After 30 days only totals are left.'),
        h('p', { class: 'used-tabs' }, button(on ? 'Stop writing it down' : 'Write down what I do here', () => { turn(!on); draw() }, on ? 'secondary' : ''), ...some ? [button('Clear this list', () => { clear(); draw(); box.querySelector('h2').focus() }, 'secondary')] : []),
        ...on ? [h('p', { class: 'muted' }, 'This stops your list, and not our count of steps. That one has a switch of its own: ', h('a', { href: '/about/privacy/' }, 'What this site counts'), '.')] : [])
    box.querySelector('h2').tabIndex = -1
}
/** Takes the place of the section that is there. */
export function show(section) { box = section; section.classList.add('used-box'); draw(); addEventListener('send-used', () => { const at = document.activeElement; if (!box.contains(at) || at === document.body) draw() }) }
