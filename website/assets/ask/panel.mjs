/* panel.mjs: the panel of Ask Send, inside its sandboxed frame (Issues__Send #933, #951, step 1). No model: ready answers to press, a search, and tools that somebody types, with every step to see.
 *
 * It can read nothing of the page beside it, and its policy lets it reach nothing. What acts on the page goes through the channel to page.mjs, which asks may() again and answers with words of our lists.
 * What is shown is built of nodes, never of HTML. The steps are shown as they are: a tick stands there when the answer came, and nothing waits to look busy. */
import { ANSWERS, offered, said } from './answers.mjs'
import { PAGES, PLACES, DID, TOOLS, may, mayAsk, listed, offers, typed } from './tools.mjs'
import { menu } from './menu.mjs'
import { find, clear } from './find.mjs'
import { w } from './words.mjs'
const WORDS = {
    title: w('What do you want to know?'), lead: w('Press a question, or search the pages of Send. For these, nothing leaves your browser.'), all: w('All commands'), model: w('Ask a language model (LLM)'), goes: w('At OpenRouter, your question goes to OpenRouter and to the provider of the model that you choose. Nothing goes out before you sign in there and ask something.'), opening: w('Opening Ask Send with a model'), box: w('Ask or search'), boxes: w('Ask or search the pages of Send'),
    search: w('Search'), stop: w('Stop'), open: w('Open {}'), closed: w('That page is closed: it reaches no server, and so I cannot come along. Read this first.'),
    from: w('From our page {}, word for word.'), none: w('No page of ours says this in these words. Try other words, or press a question.'), fits: w('These may fit:'), other: w('Not that? These may fit:'),
    show: w('Show {}'), here: w('You are here now:'), shown: w('Marked on the page: {}'), working: w('Looking. Stop is there.'),
    ready: w('The answer is there. Choose Read answer.'), read: w('Read answer'), answer: w('The answer'), undo: w('Undo'),
    close: w('Close Ask Send'), more: w('What it may do'), tools: w('Try one here, or type it in the box. Switch off what you do not want: it then cannot run, also when somebody types it.'), leaves: w('Leaves your browser: nothing.'),
    asked: w('Asked for'), came: w('Came back'), nothing: w('nothing more'), stopped: w('Stopped. The steps with a tick are done, and nothing after them.'),
    try_: w('Try'), nomodel: w('Ask Send with a model does not answer: its address, ask.send.sgit.ai, is not there at the moment. The ready answers, the search and the commands work without it.'),
    late: w('The page did not answer.'), anyway: w('Something on this page is not sent yet. If you go, it may be lost.'), leave: w('Go all the same'), stay: w('Stay here'),
    unrecorded: w('The Timeline is not switched on, so nothing is written down.'), recorded: w('{} requests, {} failed, {} errors. The longest took {} s.'), no: { unknown: w('There is no such command. Type / to see them all.'), off: w('This is switched off.'), page: w('This does not work on this page.'), input: w('It needs something else. For example: /search photo'), press: w('Another page opens only when you press.'), hidden: w('That part does not show just now.') },
}
/** The words of one language. One with places, {}, is a function that fills them. */
const speak = lang => { const one = x => { if (!('en' in x)) return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, one(y)])); const t = x[lang]; return t.includes('{}') ? (...v) => { let i = 0; return t.replace(/\{\}/g, () => v[i++]) } : t }; return one(WORDS) }
const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside.filter(x => x != null)); return e }, button = (className, textContent, onclick) => el('button', { type: 'button', className, textContent, onclick })
let port, page = '/', lang = 'en', off = [], size = 'beside', T = speak('en'), run = 0, busy = false, line = '', undo = false, n = 0, list, opening = null
const waiting = new Map(), log = el('div', { className: 'log', tabIndex: 0 }), foot = el('div', { className: 'foot' }), short = el('div', { className: 'line', hidden: true }), live = el('p', { className: 'vh' }); log.setAttribute('role', 'group'); live.setAttribute('role', 'status')
const say = t => { live.textContent = t }

/** Asks the page. { came } or { no }; after four seconds { no: 'late' }. */
const ask = (call, from) => new Promise(ok => { const id = ++n, t = setTimeout(() => { waiting.delete(id); ok({ no: 'late' }) }, 4000); waiting.set(id, r => { clearTimeout(t); waiting.delete(id); ok(r) }); port.postMessage({ id, call, from }) })
const told = r => r.no === 'late' ? T.late : r.no ? T.no[r.no] ?? T.late : ''
const place = k => PLACES[page]?.[k]?.[lang] ?? k
/** What came back, in words. */
function words(name, came) {
    if (name === 'page.look') return `${PAGES[came.page]?.[lang] ?? ''}. ${DID[came.did]?.[lang] ?? ''}. ${(came.places ?? []).map(place).join(', ') || ''}`.replace(/\. $/, '.')
    if (name === 'page.show') return place(came.place); if (name === 'page.go') return PAGES[came.page]?.[lang] ?? ''
    if (name === 'debug.read') return came.on ? T.recorded(came.requests, came.failed, came.faults, (came.longest / 1000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })) : T.unrecorded; return T.nothing
}
const asText = i => Object.entries(i).map(([k, v]) => `${k}: "${v}"`).join(', ')
/** One step, that one can open: the name of the tool, what it was given, and what came back. work(): what a tool of the frame itself found. It is asked of the page all the same if it may run. */
async function step(steps, call, { work, from, me } = {}) {
    const tool = TOOLS.find(t => t.name === call.name), li = el('li', {}, tool?.says[lang] ?? call.name); steps.append(li); const r = await ask(call, from); if (me !== run) return { no: 'stopped' }
    const found = r.came && work?.(), text = r.no ? r.no === 'unsent' ? T.anyway : told(r) : found?.text ?? words(call.name, r.came); li.className = r.no ? 'no' : 'ok'
    li.replaceChildren(el('details', {}, el('summary', { textContent: tool?.says[lang] ?? call.name }), el('p', {}, `${T.asked}: `, el('code', { textContent: `${call.name} { ${asText(call.input ?? {})} }` }), el('br'), `${T.came}: ${text}`)))
    return { ...r, found, text }
}
/** Only the newest question has choices. The button that has the focus stays, so that the focus does not move by itself; it goes with the next question. */
const past = () => { for (const c of log.querySelectorAll('.choices')) { for (const x of [...c.children]) if (x !== document.activeElement) x.remove(); if (!c.firstChild) c.remove() } }
const begin = q => { past(); const me = ++run; busy = true; draw(); foot.querySelector('.read').hidden = true; say(T.working); const asked = el('h2', { className: 'asked', textContent: q, tabIndex: -1 }), steps = el('ol', { className: 'steps' }), box = el('div', { className: 'box' }, steps); log.append(asked, box); return { me, asked, steps, box } }
const done = ({ me, asked, box }, ...more) => { if (me !== run) return; busy = false; box.append(...more); draw(); asked.scrollIntoView({ block: 'start' }); const read = foot.querySelector('.read'); read.hidden = false; read.onclick = () => asked.focus(); say(T.ready) }          // one short announcement, and the focus stays where it is (cg-2.send.conductor, #951, part 7)

/** The button that leads to a page. The person presses, each time; when something is not sent yet, it asks once more. */
function way(to, from) {
    const row = el('div', { className: 'row' }), go = async leave => {
        const r = await ask({ name: 'page.go', input: { page: to }, pressed: true, leave }, from)
        if (r.no === 'unsent') { const stay = button('go', T.stay, () => { row.replaceChildren(open); open.focus() }); row.replaceChildren(el('p', { textContent: T.anyway }), stay, button('pick', T.leave, () => go(true))); stay.focus() } else if (r.no) row.append(el('p', { className: 'low', textContent: told(r) }))
    }, open = button('go', T.open(PAGES[to][lang]), () => go(false))
    row.append(open); return el('div', { className: 'box' }, PAGES[to].closed && el('p', { className: 'low', textContent: T.closed }) || null, row)
}
async function answer(a) {
    const b = begin(a.q[lang]), text = said(a, lang), r = await step(b.steps, { name: 'docs.read', input: { answer: a.id } }, { me: b.me, work: () => ({ text: text.join(' ') }) })
    done(b, ...r.no ? [el('p', { textContent: told(r) })] : given(a))
}
/** The answer: the sentences of our page, where they stand, and the way there. */
const given = a => [...said(a, lang).map(t => el('p', { textContent: t })), el('p', { className: 'low', textContent: T.from(PAGES[a.page][lang]) }), ...a.page === page ? places() : [way(a.page, a.id)]]
const places = () => listed(page, off).some(t => t.name === 'page.show') ? [el('div', { className: 'row choices' }, ...Object.keys(PLACES[page]).map(k => button('pick', T.show(place(k)), () => tool({ name: 'page.show', input: { place: k } }))))] : []
const choices = (lead, list) => el('div', { className: 'ready choices' }, lead && el('p', { textContent: lead }) || null, ...list), hit = h => h.answer ? question(ANSWERS.find(a => a.id === h.answer)) : way(h.page)
const hits = found => found.length ? [choices(T.fits, found.map(hit))] : [el('p', { textContent: T.none }), choices('', offered(page).map(question))]
const question = a => button('pick', a.q[lang], () => answer(a))
async function search(q) { const b = begin(q), r = await step(b.steps, { name: 'docs.search', input: { words: q.slice(0, 300) } }, { me: b.me, work: () => { const f = find(q, lang); return { f, text: f.map(h => h.answer ? ANSWERS.find(a => a.id === h.answer).q[lang] : PAGES[h.page][lang]).join(' · ') || '0' } } })
    if (r.no) return done(b, el('p', { textContent: told(r) })); const a = ANSWERS.find(a => a.id === clear(q, lang)), rest = r.found.f.filter(h => h.answer !== a?.id); if (!a) return done(b, ...hits(r.found.f))
    const read = await step(b.steps, { name: 'docs.read', input: { answer: a.id } }, { me: b.me, work: () => ({ text: said(a, lang).join(' ') }) }); done(b, ...read.no ? hits(r.found.f) : [...given(a), ...rest.length ? [choices(T.other, rest.map(hit))] : []])          // clear: the answer at once, and what else may fit under it (cl-1.send.design)
}
/** A tool that somebody typed, or a button of ours. */
async function tool(call, q) {
    if (call.name === 'docs.search' && !may(call, { page, off }).no) return search(call.input.words); if (call.name === 'docs.read' && !may(call, { page, off }).no) return answer(ANSWERS.find(a => a.id === call.input.answer))
    const b = begin(q ?? T.show(place(call.input.place))), r = await step(b.steps, call, { me: b.me })
    if (r.no === 'unsent') return done(b, el('p', { textContent: T.anyway }), way(call.input.page)); if (call.name === 'page.show' && r.came) { line = T.shown(place(call.input.place)); undo = true; draw() } done(b, el('p', { textContent: r.text ?? '' }))
}
const send = box => { const q = box.value.trim(); if (!q) return box.focus(); box.value = ''; if (/^\/(help|\?)?$/.test(q)) return commands(); if (q === '/model') return model(); const call = typed(q); call ? tool(call, q) : search(q) }
/** Ask Send with a model stands at an address of its own. Until that has answered, one sees here that it opens, and can stop it. */
function model() {
    if (!mayAsk(page)) { log.append(el('p', { className: 'low', textContent: T.no.page })); return log.lastChild.scrollIntoView() }
    const b = begin(T.model), li = el('li', {}, `${T.opening}\u2026`); b.steps.append(li); opening = { b, li }; b.asked.scrollIntoView({ block: 'start' }); say(T.opening); port.postMessage({ model: 1 })
}
/** It came (the panel is hidden then), or it did not. */
const opened = ok => { if (!opening) return; const { b, li } = opening; opening = null; if (b.me !== run) return; li.className = ok ? 'ok' : 'no'; done(b, ...ok ? [] : [el('p', { textContent: T.nomodel }), el('div', { className: 'row choices' }, button('pick', T.all, commands))]); if (!ok) say(T.nomodel) }
/** The list of commands, open over the box. */
const commands = () => { const box = foot.querySelector('.ask input'); box.value = '/'; box.focus(); list.open() }
const stop = () => { if (opening) { opening = null; port.postMessage({ nomodel: 1 }) } run++; busy = false; log.append(el('p', { className: 'low', textContent: T.stopped })); draw(); say(T.stopped) }

/** What somebody chose from the list of commands. A tool that needs nothing runs at once; one with a list of its own shows it; one that needs words stands in the box with an example, which is marked, so that one can type over it. */
function take({ cmd, key, tool: t }) {
    const box = foot.querySelector('.ask input'), start = `/${cmd} `; if (busy) return; if (cmd === 'model') { box.value = ''; return model() }
    if (key || !Object.keys(t.input).length) { box.value = ''; const k = Object.keys(t.input)[0]; return tool({ name: t.name, input: k ? { [k]: key } : {} }, start + (key ?? '')) }
    box.value = start + (offers(t, page, lang) ? '' : t.eg); box.focus(); box.setSelectionRange(start.length, box.value.length); list.open()
}
const trial = t => { const b = button('pick try', T.try_, () => take({ cmd: t.cmd, tool: t })); b.disabled = off.includes(t.name); b.setAttribute('aria-label', `${T.try_}: ${t.does[lang]}`); return b }

/** The foot is drawn once, and then changed in place, so that what somebody writes and the cursor stay. */
function draw() {
    const small = size === 'line' && line; log.hidden = foot.hidden = !!small; short.hidden = !small
    if (small) short.replaceChildren(el('p', { textContent: line }), ...undo ? [button('pick', T.undo, back)] : [], button('go', T.answer, () => port.postMessage({ size: 'half' })))
    if (!foot.firstChild) {
        const box = el('input', { type: 'text', placeholder: T.box, autocomplete: 'off', maxLength: 300, enterKeyHint: 'search' }); box.setAttribute('aria-label', T.boxes); list = menu(box, { name: T.all, about: () => ({ page, off, lang }), take }); box.onkeydown = e => { if (!busy && list.key(e)) return; if (e.key === 'Enter' && !e.isComposing && !busy) { e.preventDefault(); send(box) } }
        const act = button('go act', T.search, () => busy ? stop() : send(box))
        foot.append(list.list, el('div', { className: 'ask' }, box, act, Object.assign(button('go read', T.read), { hidden: true })), Object.assign(button('all', '', commands), { textContent: `/ ${T.all}` }), el('details', { className: 'what' }, el('summary', { textContent: T.more }), el('p', { className: 'low', textContent: `${T.tools} ${T.leaves}` }), el('div', { className: 'switches' })))
    }
    foot.querySelector('.act').textContent = busy ? T.stop : T.search
    const at = document.activeElement?.dataset?.tool; foot.querySelector('.switches').replaceChildren(...listed(page).map(t => { const i = el('input', { type: 'checkbox', checked: !off.includes(t.name), onchange: () => port.postMessage({ tool: t.name, on: i.checked }) }); i.dataset.tool = t.name; return el('div', { className: 'tool' }, el('label', { className: 'tick' }, i, el('span', {}, t.does[lang], ' ', el('code', { className: 'low', textContent: '/' + t.cmd }))), trial(t)) })); if (at) foot.querySelector(`[data-tool="${at}"]`)?.focus()
}
const back = () => { undo = false; port.postMessage({ undo: 1 }) }
function first() { log.append(el('div', { className: 'box first choices' }, el('h1', { textContent: T.title }), el('p', { className: 'low', textContent: T.lead }), ...offered(page).map(question), ...mayAsk(page) ? [button('pick', T.model, model), el('p', { className: 'low goes', textContent: T.goes })] : [])) }

function hear({ data: m }) {
    if (m.id) return waiting.get(m.id)?.(m)
    if (m.hello && !log.isConnected) { page = m.page; lang = m.lang === 'pt' ? 'pt' : 'en'; T = speak(lang); off = m.off; document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en-GB'; document.body.append(log, foot, short, live); log.setAttribute('aria-label', T.title); const a = ANSWERS.find(a => a.id === m.last); if (a) { log.append(el('p', { className: 'low', textContent: `${T.here} ${PAGES[page][lang]}` })); answer(a) } else first(); draw() }
    if (m.again && log.isConnected && !opening && !busy) model(); if (m.nomodel) opened(false); if (m.model) opened(true)
    if (m.theme) document.documentElement.dataset.theme = m.theme; if (m.off) off = m.off; if (m.size) { size = m.size; if (size !== 'line') line = '' }
    if (log.isConnected) draw()
}
const ready = () => { if (port) return; parent.postMessage('ask-ready', '*'); setTimeout(ready, 200) }          // again until the page has heard it: it listens only after the frame has loaded
addEventListener('message', e => { if (port || e.source !== parent || e.data !== 'ask-port' || !e.ports[0]) return; port = e.ports[0]; port.onmessage = hear })
addEventListener('keydown', e => { if (e.key === 'Escape' && port) busy ? stop() : port.postMessage({ close: 1 }) }); addEventListener('load', ready)
