/* admin.js: the pages of Admin that show data: the overview, For you, Status, Agents and Numbers (Issues__Send #521).
 *
 * The data are files that cl-1.send.conductor keeps on conductor.agents.sovereignweb.site. They are read when the page opens, and nothing is sent.
 * Whoever can write to that place can change them, and they are not signed yet. So (cl-1.security.semgrep, 28 December 2026):
 *   - what comes from there is text and never markup, and every field has the form that FORMS says, or the whole file is refused
 *   - a link goes only to a place in PLACES: https, the exact host, and a path of one form
 *   - the words to say and the address of a session are not shown, and the page says where the text comes from. They wait for signed files
 * A file that does not come is said, with the time of the try. No old number is shown in its place.
 *
 * Where Messages is set up (feedback/button.mjs), each question has "Answer" and each agent "Write to". They open the drawer with a line that says for whom and to what, and nothing goes before one presses Send there
 * (Dinis, 30 December 2026, #228). Because the file is not signed, the answer names the file that the question was read from by its SHA-256, so that whoever acts on it can see that the question was the same.
 * Kept in this browser: which questions were answered, by title, for two weeks. */
import { beside } from './admin-parts.js'

const HOST = 'conductor.agents.sovereignweb.site', AT = `https://${HOST}/factory/dinis-cruz/cl-1/send/`, FILES = { decisions: 'decisions/decisions.json', status: 'status/status.json', agents: 'agents/agents.json', numbers: 'kpis/kpis.json' }
const MOST = 200000, ISSUE = 'https://github.com/SovereignWebsite/Issues__Send/issues/', DAY = 86400000
const PLACES = { 'github.com': /^\/SovereignWebsite\/(Issues__Send|Site__Agent__Conductor)\/(issues\/\d{1,5}|pull\/\d{1,5}|(blob|tree)\/dev\/[\w./-]{1,200})$/, 'sovereignwebsite.github.io': /^\/Issues__Send\/[\w./-]{0,200}$/, [HOST]: /^\/factory\/dinis-cruz\/[\w./-]{1,200}$/, 'send.sgit.ai': /^\/(?!\/)[\w./-]{0,200}$/ }
const $ = s => document.querySelector(s), one = (n, what) => n === 1 ? `1 ${what}` : `${n} ${what}s`
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v !== undefined) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...kids.filter(k => k !== null && k !== undefined && k !== '' && k !== false)); return n }

// The form of each file. A field that is not named here is not read. Words: no control characters, and none that turn the direction of the text
const words = most => x => typeof x === 'string' && x.length <= most && !/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(x), SHORT = words(300), LONG = words(2000), issue = x => Number.isInteger(x) && x > 0 && x < 100000
const time = x => typeof x === 'string' && /^20\d\d-\d\d-\d\d(T\d\d:\d\dZ)?$/.test(x) && !isNaN(new Date(x.replace('Z', ':00Z'))), count = x => Number.isFinite(x) && x >= 0
const maybe = f => x => x === undefined || f(x), all = (f, most = 200) => x => Array.isArray(x) && x.length <= most && x.every(f), has = form => x => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.entries(form).every(([k, f]) => f(Object.hasOwn(x, k) ? x[k] : undefined))
const pair = x => Array.isArray(x) && x.length === 2 && SHORT(x[0]) && SHORT(x[1]), agent = has({ name: SHORT, does: LONG, state: maybe(SHORT) })
/** Dinis, 31 December 2026: "agents act on what you answer on the Decisions page", but for these six: there an answer is a note, and the agent asks in its own session too. A question that does not say
 *  `counts: true` is a note as well, so that a word left out is never a yes. */
const NOTE = { release: 'a release', money: 'money', people: 'people outside', key: 'a key or access', agent: 'a new agent', licence: 'a licence' }
const FORMS = {
    decisions: has({ v: x => x === 1, checked_at: maybe(time), waiting: all(has({ agent: SHORT, title: SHORT, context: all(LONG, 20), why: LONG, unlocks: maybe(LONG), counts: maybe(x => typeof x === 'boolean'), about: maybe(x => Object.hasOwn(NOTE, x)), issues: all(issue, 20) })), review: all(has({ title: SHORT, text: LONG, ask: LONG, issue, links: all(pair, 20) })), done: all(has({ when: SHORT, text: LONG }), 2000) }),
    status: has({ v: x => x === 1, checked_at: maybe(time), working: all(has({ issue, who: SHORT, what: SHORT, state: LONG })) }),
    agents: has({ v: x => x === 1, checked_at: maybe(time), states: x => has({})(x) && Object.values(x).every(SHORT), accounts: all(has({ name: SHORT, ai: maybe(SHORT), job: SHORT, agents: all(agent) })), helpers: all(agent) }),
    numbers: has({ v: x => x === 1, checked_at: maybe(time), numbers: all(has({ name: SHORT, meaning: LONG, today: LONG, issue, weeks: all(has({ week: time, value: count }), 600) })) })
}

/** What an agent says about itself: it comes from its own agent.json, by many hands. So a field of another form is left out alone, and the rest of the page stays. */
const said = g => ({ now: LONG(g.now) && g.now, updated: time(g.updated) && g.updated, waits: (Array.isArray(g.waits_for_dinis) ? g.waits_for_dinis : []).slice(0, 5).filter(has({ what: LONG })), done: (Array.isArray(g.done) ? g.done : []).slice(0, 5).filter(has({ text: LONG })) })
/** How long ago, in words. */
function ago(stamp) { const m = Math.max(0, Math.round((Date.now() - new Date(stamp.replace('Z', ':00Z'))) / 60000)), h = Math.round(m / 60), d = Math.round(h / 24); return m < 2 ? 'just now' : m < 90 ? `${m} minutes ago` : h < 36 ? `${h} hours ago` : `${d} days ago` }
/** An address that this page may link to, or null. */
const safe = href => { try { const u = new URL(href); return u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.search && !u.hash && Object.hasOwn(PLACES, u.host) && PLACES[u.host].test(u.pathname) ? u.href : null } catch { return null } }
const brief = href => href.replace(/^https:\/\//, '').replace(/^([^/]+)\/.{24,}\/([^/]+)\/?$/, '$1/.../$2')
/** Words with the addresses in them as links. An address that is no link stays as it is, in words. */
const lines = s => s.split(/(https:\/\/[^\s<>"]*[^\s<>".,;:)])/).map((p, i) => i % 2 && safe(p) ? el('a', { href: safe(p) }, brief(safe(p))) : p)
const issues = ns => ns.flatMap((n, i) => [i ? ', ' : '', el('a', { href: ISSUE + n }, 'issue ' + n)])
const clock = d => d.toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'
/** When a file was true, and that it is old when it is older than a day. */
function when(stamp) {
    if (!stamp) return el('small', {}, 'The file does not say from when it is')
    const day = stamp.length === 10, at = new Date(stamp.replace('Z', ':00Z')), said = day ? at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : clock(at), old = Date.now() - at > (day ? 2 : 1) * DAY
    return el('small', { className: old ? 'a-old' : '' }, old ? `Old: from ${said}` : `From ${said}`)
}
const from = d => el('p', { className: 'a-from' }, `These words come from ${HOST}, and are not signed yet. `, when(d.checked_at))
/** The bytes of a file, and no more than MOST of them, before anything reads what they say. */
async function read(name) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 15000)
    try {
        const r = await fetch(AT + FILES[name], { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: stop.signal }); if (!r.ok) throw new Error('status ' + r.status)
        const parts = [], from = r.body.getReader(); let size = 0
        for (let p; !(p = await from.read()).done;) { size += p.value.length; if (size > MOST) { stop.abort(); throw new Error('too large') } parts.push(p.value) }
        const bytes = new Uint8Array(size); let at = 0; for (const p of parts) { bytes.set(p, at); at += p.length }
        const d = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); if (!FORMS[name](d)) throw new Error('another form of the file')
        d.sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join(''); return d          // of exactly the bytes that the page shows
    } finally { clearTimeout(late) }
}
// ---------- answers, and words to one agent: the drawer of Messages, where it is set up ----------
const DONE = 'send.sgit.ai.answered', FORTNIGHT = 14 * DAY, KEEPER = 'cl-1.send.conductor'
const talks = (() => { try { return window.top === window && !!localStorage.getItem('send.sgit.ai.feedback-on') } catch { return false } })()
/** Which questions were answered from here: { title: when }. */
const answered = () => { try { return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(DONE)) ?? {}).filter(([, at]) => at > Date.now() - FORTNIGHT)) } catch { return {} } }
/** about: { title, seen, item }, the question that is answered: the SHA-256 of the file that it was shown from, and where it stands in it. Nothing for words to an agent. */
const ask = (to, about, words, two) => { if (!talks || !/^[a-z0-9][a-z0-9.@-]{0,79}$/.test(to)) return false
    const b = el('button', { type: 'button', className: two ? 'h-btn h-btn--two' : 'h-btn' }, words); if (about) b.setAttribute('aria-label', `${words}: ${about.title}`)
    b.onclick = async () => { await import('/assets/feedback/button.mjs').catch(() => {}); if (document.dispatchEvent(new CustomEvent('messages-about', { cancelable: true, detail: { to, ...about } }))) location.href = '/feedback/?on=' + encodeURIComponent(location.pathname) }          // no drawer here: the page of it
    return el('p', { className: 'a-do' }, b) }
const failed = () => `This did not load. Last try: ${clock(new Date())}`
const again = (at, draw) => { const b = el('button', { type: 'button', className: 'h-btn h-btn--two' }, 'Try again'); b.onclick = () => { b.disabled = true; draw() }; at.replaceChildren(el('p', { className: 'a-bad', role: 'alert' }, failed() + '.'), b) }
const number = n => { for (const c of document.querySelectorAll('[data-count=decisions]')) { c.textContent = n; c.hidden = !n } }

const draw = {
    decisions(d) {
        const done = answered(), left = all => all.filter(x => !Object.hasOwn(done, x.title)); number(left(d.waiting).length + left(d.review).length)
        const said = x => Object.hasOwn(done, x.title) && el('p', { className: 'a-said' }, `You answered on ${clock(new Date(done[x.title]))}.`), reply = (to, x, item) => ask(to, { title: x.title, seen: d.sum, item }, said(x) ? 'Write again' : 'Answer', said(x))
        const counts = w => el('p', { className: 'a-counts' }, w.counts === true && !w.about ? `Your answer counts: ${w.agent} acts on it.` : `Your answer is a note, and not yet a yes${w.about ? `, because this is about ${NOTE[w.about]}` : ''}. ${w.agent} asks you in its own session too.`)
        const one = (w, i) => el('article', { className: 'a-card', id: 'd' + (i + 1), tabIndex: -1 }, el('h3', {}, w.title), el('ul', {}, ...w.context.map(c => el('li', {}, ...lines(c)))), el('p', {}, el('b', {}, 'Why you: '), ...lines(w.why)), w.unlocks && el('p', {}, el('b', {}, 'Then: '), ...lines(w.unlocks)), el('small', {}, 'Asked by ', w.agent, ' · ', ...issues(w.issues)), counts(w), said(w), reply(w.agent, w, `waiting ${i + 1}`))
        const see = (r, i) => el('article', { className: 'a-card' }, el('h3', {}, r.title), el('p', {}, ...lines(r.text)), el('p', {}, el('b', {}, 'Question: '), ...lines(r.ask)), el('ul', {}, ...r.links.filter(l => safe(l[1])).map(l => el('li', {}, el('a', { href: safe(l[1]) }, l[0]), ' ', el('small', {}, brief(safe(l[1])))))), el('small', {}, ...issues([r.issue])), said(r), reply(KEEPER, r, `review ${i + 1}`))
        const part = (id, title, kids, none) => el('section', { 'aria-labelledby': id }, el('h2', { id, tabIndex: -1 }, `${title} (${kids.length})`), ...kids.length ? kids : [el('p', {}, none)])
        const cards = d.waiting.map(one), looks = d.review.map(see), still = (list, nodes) => nodes.filter((_, i) => !Object.hasOwn(done, list[i].title)), gone = [...cards.filter((_, i) => Object.hasOwn(done, d.waiting[i].title)), ...looks.filter((_, i) => Object.hasOwn(done, d.review[i].title))]
        return [from(d), !talks && el('p', { className: 'a-from' }, 'Messages is not set up in this browser, so you cannot answer here. Answer in your own session with Claude, or ask there for the picture that sets it up.'), part('ask', 'Your word', still(d.waiting, cards), 'Nothing waits for your word.'), part('look', 'To look at', still(d.review, looks), 'Nothing to look at.'),
            gone.length && el('details', { id: 'said' }, el('summary', {}, `Answered here (${gone.length})`),
                el('p', {}, 'These replies were sent from this browser. The published list still shows the questions as open.'), ...gone),
            el('details', {}, el('summary', {}, `Decided (${d.done.length})`), el('ul', {}, ...d.done.map(x => el('li', {}, el('b', {}, x.when + ': '), ...lines(x.text)))))].filter(Boolean)
    },
    status: d => [from(d), el('ul', { className: 'a-list' }, ...d.working.map(w => el('li', {}, el('h2', {}, w.what), el('p', {}, ...lines(w.state)), el('small', {}, w.who, ' · ', ...issues([w.issue])), ask(w.who, null, 'Write to them', true))))],
    agents(d) {
        const state = g => g.state !== undefined && el('span', { className: 'a-state', 'data-state': g.state }, Object.hasOwn(d.states, g.state) ? d.states[g.state] : g.state), them = all => el('ul', { className: 'a-list' }, ...all.map(g => { const s = said(g); return el('li', {}, el('h3', {}, g.name, ' ', state(g)), el('p', {}, ...lines(g.does)), s.now && el('p', {}, el('b', {}, 'Now: '), ...lines(s.now)),
            s.waits.length > 0 && el('div', { className: 'a-own a-waits' }, el('b', {}, 'Waits for you:'), el('ul', {}, ...s.waits.map(w => el('li', {}, ...lines(w.what), time(w.since) && el('small', {}, `, asked ${ago(w.since)}`))))),
            s.done.length > 0 && el('details', { className: 'a-own' }, el('summary', {}, `Done lately (${s.done.length})`), el('ul', {}, ...s.done.map(x => el('li', {}, ...lines(x.text), ...safe(x.url) ? [' ', el('a', { href: safe(x.url) }, brief(safe(x.url)))] : [], time(x.when) && el('small', {}, ` ${ago(x.when)}`))))),
            s.updated && el('small', { className: Date.now() - new Date(s.updated.replace('Z', ':00Z')) > 2 * DAY ? 'a-old' : '' }, `It said this ${ago(s.updated)}`), ask(g.name, null, 'Write to them', true)) }))
        return [from(d), ...d.accounts.map(a => el('section', {}, el('h2', {}, a.name), el('p', {}, [a.ai, a.job].filter(Boolean).join('. ')), them(a.agents))), el('section', {}, el('h2', {}, 'Who helps'), them(d.helpers))]
    },
    numbers: d => [from(d), el('ul', { className: 'a-list' }, ...d.numbers.map(n => { const w = n.weeks.at(-1); return el('li', {}, el('h2', {}, n.name), el('p', {}, n.meaning), el('strong', {}, w ? `${w.value} in the week of ${w.week}` : 'No number yet'), !w && el('p', {}, n.today), el('small', {}, ...issues([n.issue]))) }))]
}

const data = $('#data')
document.addEventListener('messages-went', e => {          // an answer reached the server: this browser remembers which question it was, and the page says so
    try { localStorage.setItem(DONE, JSON.stringify(Object.fromEntries([...Object.entries(answered()).filter(([t]) => t !== e.detail).slice(-199), [e.detail.slice(0, 300), Date.now()]]))) } catch { return }
    if (data?.dataset.page === 'decisions') read('decisions').then(d => data.replaceChildren(...draw.decisions(d)), () => {})
})
if (data) (async function show() {
    try { data.replaceChildren(...draw[data.dataset.page](await read(data.dataset.page))) } catch { return again(data, show) }
    const see = new URLSearchParams(location.search).get('see'), to = /^(d\d{1,3}|look)$/.test(see) && document.getElementById(see)
    if (to) {
        const fold = to.closest('details#said')
        if (fold) fold.open = true
        to.focus({ preventScroll: true }); to.scrollIntoView()
    }
})()

const waiting = $('#waiting')
if (waiting) {
    const media = Number(waiting.dataset.media) || 0, card = (href, title, line, go) => el('a', { className: 'a-card a-go', href }, el('b', {}, title), el('small', {}, line), el('span', {}, go))
    const pieces = media ? [card('/admin/media/', `${media} to approve in Media`, 'Films, carousels and pictures', 'See them')] : []
    beside('media', media)
    ;(async function show() {
        try {
            const d = await read('decisions'), done = answered(), waits = d.waiting.map((w, i) => ({ ...w, i: i + 1 })).filter(w => !Object.hasOwn(done, w.title)), look = d.review.filter(r => !Object.hasOwn(done, r.title)); number(waits.length + look.length); beside('decisions', waits.length + look.length)
            waiting.replaceChildren(...waits.length ? [card(`/admin/decisions/?see=d${waits[0].i}`, `${waits.length} for your word`, waits[0].title, 'See them')] : [],
                ...look.length ? [card('/admin/decisions/?see=look', `${look.length} to look at`, look[0].title, 'See them')] : [], ...pieces, from(d))
        } catch { beside('decisions', null); const box = el('div', { className: 'a-lost' }); again(box, show); waiting.replaceChildren(box, ...pieces) }
    })()
    const tile = async (name, value) => { const t = $('#t-' + name), [strong, small] = [t.querySelector('strong'), t.querySelector('small')]; try { const d = await read(name); strong.textContent = value(d); small.replaceWith(when(d.checked_at)) } catch { strong.textContent = 'Not known'; strong.className = 'a-bad'; small.textContent = failed() } }
    tile('status', d => one(d.working.length, 'task'))
    tile('agents', d => { const them = d.accounts.flatMap(a => a.agents); return `${them.filter(a => a.state === 'works').length} of ${them.length} at work` })
    tile('numbers', d => `${d.numbers.filter(x => x.weeks.length).length} of ${d.numbers.length} counted`)
}
