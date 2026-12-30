/* panel.mjs: the panel of Ask Send, inside its sandboxed frame (Issues__Send #933, #951, step 1). No model: ready answers to press, a search, and tools that somebody types, with every step to see.
 *
 * It can read nothing of the page beside it, and its policy lets it reach nothing. What acts on the page goes through the channel to page.mjs, which asks may() again and answers with words of our lists.
 * What is shown is built of nodes, never of HTML. The steps are shown as they are: a tick stands there when the answer came, and nothing waits to look busy. */
import { ANSWERS, offered, said } from './answers.mjs'
import { PAGES, PLACES, DID, TOOLS, may, listed, typed } from './tools.mjs'
import { find, clear } from './find.mjs'
const WORDS = {
    en: { title: 'What do you want to know?', lead: 'Press a question, or search the pages of Send. Nothing leaves your browser.', box: 'Ask or search', boxes: 'Ask or search the pages of Send', search: 'Search', stop: 'Stop', open: p => `Open ${p}`, closed: 'That page is closed: it reaches no server, and so I cannot come along. Read this first.', from: p => `From our page ${p}, word for word.`,
        none: 'No page of ours says this in these words. Try other words, or press a question.', fits: 'These may fit:', other: 'Not that? These may fit:', show: p => `Show ${p}`, here: 'You are here now:', shown: p => `Marked on the page: ${p}`, working: 'Looking. Stop is there.', ready: 'The answer is there. Choose Read answer.', read: 'Read answer', answer: 'The answer', undo: 'Undo', close: 'Close Ask Send', more: 'What it may do', tools: 'Switch off what you do not want. It then cannot run, also when somebody types it.', leaves: 'Leaves your browser: nothing.',
        asked: 'Asked for', came: 'Came back', nothing: 'nothing more', stopped: 'Stopped. The steps with a tick are done, and nothing after them.', late: 'The page did not answer.', anyway: 'Something on this page is not sent yet. If you go, it may be lost.', leave: 'Go all the same', stay: 'Stay here', recorder: ['The Timeline is not switched on, so nothing is written down.', r => `${r.requests} requests, ${r.failed} failed, ${r.faults} errors. The longest took ${(r.longest / 1000).toFixed(1)} s.`],
        no: { unknown: 'There is no such tool.', off: 'This is switched off.', page: 'This does not work on this page.', input: 'It needs something else. For example: /docs.search photo', press: 'Another page opens only when you press.', hidden: 'That part does not show just now.' } },
    pt: { title: 'O que queres saber?', lead: 'Carrega numa pergunta, ou procura nas páginas do Send. Nada sai do teu navegador.', box: 'Pergunta aqui', boxes: 'Pergunta aqui, ou procura nas páginas do Send', search: 'Procurar', stop: 'Parar', open: p => `Abrir ${p}`, closed: 'Essa página é fechada: não chega a nenhum servidor, e por isso não posso ir contigo. Lê isto primeiro.', from: p => `Da nossa página ${p}, palavra por palavra.`,
        none: 'Nenhuma página nossa diz isto com estas palavras. Tenta outras, ou carrega numa pergunta.', fits: 'Talvez sirvam:', other: 'Não é isso? Talvez sirvam:', show: p => `Mostrar ${p}`, here: 'Agora estás aqui:', shown: p => `Marcado na página: ${p}`, working: 'A procurar. Podes parar.', ready: 'A resposta está aí. Escolhe Ler resposta.', read: 'Ler resposta', answer: 'A resposta', undo: 'Desfazer', close: 'Fechar o Pergunta ao Send', more: 'O que pode fazer', tools: 'Desliga o que não queres. Assim não corre, mesmo que alguém o escreva.', leaves: 'Sai do teu navegador: nada.',
        asked: 'Pediu', came: 'Veio', nothing: 'mais nada', stopped: 'Parado. Os passos com um visto estão feitos, e nada depois deles.', late: 'A página não respondeu.', anyway: 'Há alguma coisa nesta página que ainda não foi enviada. Se saíres, pode perder-se.', leave: 'Sair mesmo assim', stay: 'Ficar aqui', recorder: ['A Linha do tempo não está ligada, por isso nada fica registado.', r => `${r.requests} pedidos, ${r.failed} falharam, ${r.faults} erros. O mais longo demorou ${(r.longest / 1000).toFixed(1).replace('.', ',')} s.`],
        no: { unknown: 'Essa ferramenta não existe.', off: 'Isto está desligado.', page: 'Isto não funciona nesta página.', input: 'Precisa de outra coisa. Por exemplo: /docs.search fotografia', press: 'Outra página só abre quando carregas.', hidden: 'Essa parte não se vê agora.' } },
}
const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside.filter(x => x != null)); return e }, button = (className, textContent, onclick) => el('button', { type: 'button', className, textContent, onclick })
let port, page = '/', lang = 'en', off = [], size = 'beside', T = WORDS.en, run = 0, busy = false, line = '', undo = false, n = 0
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
    if (name === 'debug.read') return came.on ? T.recorder[1](came) : T.recorder[0]; return T.nothing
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
const send = box => { const q = box.value.trim(); if (!q) return box.focus(); box.value = ''; const call = typed(q); call ? tool(call, q) : search(q) }
const stop = () => { run++; busy = false; log.append(el('p', { className: 'low', textContent: T.stopped })); draw(); say(T.stopped) }

/** The foot is drawn once, and then changed in place, so that what somebody writes and the cursor stay. */
function draw() {
    const small = size === 'line' && line; log.hidden = foot.hidden = !!small; short.hidden = !small
    if (small) short.replaceChildren(el('p', { textContent: line }), ...undo ? [button('pick', T.undo, back)] : [], button('go', T.answer, () => port.postMessage({ size: 'half' })))
    if (!foot.firstChild) {
        const box = el('input', { type: 'text', placeholder: T.box, autocomplete: 'off', maxLength: 300, enterKeyHint: 'search' }); box.setAttribute('aria-label', T.boxes); box.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && !busy) { e.preventDefault(); send(box) } }
        const act = button('go act', T.search, () => busy ? stop() : send(box))
        foot.append(el('div', { className: 'ask' }, box, act, Object.assign(button('go read', T.read), { hidden: true })), el('details', { className: 'what' }, el('summary', { textContent: T.more }), el('p', { className: 'low', textContent: `${T.tools} ${T.leaves}` }), el('div', { className: 'switches' })))
    }
    foot.querySelector('.act').textContent = busy ? T.stop : T.search
    const at = document.activeElement?.dataset?.tool; foot.querySelector('.switches').replaceChildren(...listed(page).map(t => { const i = el('input', { type: 'checkbox', checked: !off.includes(t.name), onchange: () => port.postMessage({ tool: t.name, on: i.checked }) }); i.dataset.tool = t.name; return el('label', { className: 'tick' }, i, el('span', {}, t.says[lang], ' ', el('code', { className: 'low', textContent: '/' + t.name }))) })); if (at) foot.querySelector(`[data-tool="${at}"]`)?.focus()
}
const back = () => { undo = false; port.postMessage({ undo: 1 }) }
function first() { log.append(el('div', { className: 'box first choices' }, el('h1', { textContent: T.title }), el('p', { className: 'low', textContent: T.lead }), ...offered(page).map(question))) }

function hear({ data: m }) {
    if (m.id) return waiting.get(m.id)?.(m)
    if (m.hello && !log.isConnected) { page = m.page; lang = m.lang === 'pt' ? 'pt' : 'en'; T = WORDS[lang]; off = m.off; document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en-GB'; document.body.append(log, foot, short, live); log.setAttribute('aria-label', T.title); const a = ANSWERS.find(a => a.id === m.last); if (a) { log.append(el('p', { className: 'low', textContent: `${T.here} ${PAGES[page][lang]}` })); answer(a) } else first(); draw() }
    if (m.theme) document.documentElement.dataset.theme = m.theme; if (m.off) off = m.off; if (m.size) { size = m.size; if (size !== 'line') line = '' }
    if (log.isConnected) draw()
}
const ready = () => { if (port) return; parent.postMessage('ask-ready', '*'); setTimeout(ready, 200) }          // again until the page has heard it: it listens only after the frame has loaded
addEventListener('message', e => { if (port || e.source !== parent || e.data !== 'ask-port' || !e.ports[0]) return; port = e.ports[0]; port.onmessage = hear })
addEventListener('keydown', e => { if (e.key === 'Escape' && port) busy ? stop() : port.postMessage({ close: 1 }) }); addEventListener('load', ready)
