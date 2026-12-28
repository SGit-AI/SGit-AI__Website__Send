/* admin.js: the pages of Admin that show data: the overview, For you, Status, Agents and Numbers (Issues__Send #521).
 *
 * The data are files that cl-1.send.conductor keeps on conductor.agents.sovereignweb.site. They are read when the page opens, and nothing is sent.
 * Whoever can write to that place can change them, and they are not signed yet. So (cl-1.security.semgrep, 28 December 2026):
 *   - what comes from there is text and never markup, and every field has the form that FORMS says, or the whole file is refused
 *   - a link goes only to a place in PLACES: https, the exact host, and a path of one form
 *   - the words to say and the address of a session are not shown, and the page says where the text comes from. They wait for signed files
 * A file that does not come is said, with the time of the try. No old number is shown in its place. */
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
const FORMS = {
    decisions: has({ v: x => x === 1, checked_at: maybe(time), waiting: all(has({ agent: SHORT, title: SHORT, context: all(LONG, 20), why: LONG, unlocks: maybe(LONG), issues: all(issue, 20) })), review: all(has({ title: SHORT, text: LONG, ask: LONG, issue, links: all(pair, 20) })), done: all(has({ when: SHORT, text: LONG }), 2000) }),
    status: has({ v: x => x === 1, checked_at: maybe(time), working: all(has({ issue, who: SHORT, what: SHORT, state: LONG })) }),
    agents: has({ v: x => x === 1, checked_at: maybe(time), states: x => has({})(x) && Object.values(x).every(SHORT), accounts: all(has({ name: SHORT, ai: maybe(SHORT), job: SHORT, agents: all(agent) })), helpers: all(agent) }),
    numbers: has({ v: x => x === 1, checked_at: maybe(time), numbers: all(has({ name: SHORT, meaning: LONG, today: LONG, issue, weeks: all(has({ week: time, value: count }), 600) })) })
}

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
        const d = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); if (!FORMS[name](d)) throw new Error('another form of the file'); return d
    } finally { clearTimeout(late) }
}
const failed = () => `This did not load. Last try: ${clock(new Date())}`
const again = (at, draw) => { const b = el('button', { type: 'button', className: 'h-btn h-btn--two' }, 'Try again'); b.onclick = () => { b.disabled = true; draw() }; at.replaceChildren(el('p', { className: 'a-bad', role: 'alert' }, failed() + '.'), b) }
const number = n => { for (const c of document.querySelectorAll('[data-count=decisions]')) { c.textContent = n; c.hidden = !n } }

const draw = {
    decisions(d) {
        number(d.waiting.length + d.review.length)
        const ask = (w, i) => el('article', { className: 'a-card', id: 'd' + (i + 1), tabIndex: -1 }, el('h3', {}, w.title), el('ul', {}, ...w.context.map(c => el('li', {}, ...lines(c)))), el('p', {}, el('b', {}, 'Why you: '), ...lines(w.why)), w.unlocks && el('p', {}, el('b', {}, 'Then: '), ...lines(w.unlocks)), el('small', {}, 'Asked by ', w.agent, ' · ', ...issues(w.issues)))
        const see = r => el('article', { className: 'a-card' }, el('h3', {}, r.title), el('p', {}, ...lines(r.text)), el('p', {}, el('b', {}, 'Question: '), ...lines(r.ask)), el('ul', {}, ...r.links.filter(l => safe(l[1])).map(l => el('li', {}, el('a', { href: safe(l[1]) }, l[0]), ' ', el('small', {}, brief(safe(l[1])))))), el('small', {}, ...issues([r.issue])))
        const part = (id, title, kids, none) => el('section', { 'aria-labelledby': id }, el('h2', { id, tabIndex: -1 }, `${title} (${kids.length})`), ...kids.length ? kids : [el('p', {}, none)])
        return [from(d), part('ask', 'Your word', d.waiting.map(ask), 'Nothing waits for your word.'), part('look', 'To look at', d.review.map(see), 'Nothing to look at.'), el('details', {}, el('summary', {}, `Decided (${d.done.length})`), el('ul', {}, ...d.done.map(x => el('li', {}, el('b', {}, x.when + ': '), ...lines(x.text)))))]
    },
    status: d => [from(d), el('ul', { className: 'a-list' }, ...d.working.map(w => el('li', {}, el('h2', {}, w.what), el('p', {}, ...lines(w.state)), el('small', {}, w.who, ' · ', ...issues([w.issue])))))],
    agents(d) {
        const said = g => g.state !== undefined && el('span', { className: 'a-state', 'data-state': g.state }, Object.hasOwn(d.states, g.state) ? d.states[g.state] : g.state), them = all => el('ul', { className: 'a-list' }, ...all.map(g => el('li', {}, el('h3', {}, g.name, ' ', said(g)), el('p', {}, ...lines(g.does)))))
        return [from(d), ...d.accounts.map(a => el('section', {}, el('h2', {}, a.name), el('p', {}, [a.ai, a.job].filter(Boolean).join('. ')), them(a.agents))), el('section', {}, el('h2', {}, 'Who helps'), them(d.helpers))]
    },
    numbers: d => [from(d), el('ul', { className: 'a-list' }, ...d.numbers.map(n => { const w = n.weeks.at(-1); return el('li', {}, el('h2', {}, n.name), el('p', {}, n.meaning), el('strong', {}, w ? `${w.value} in the week of ${w.week}` : 'No number yet'), !w && el('p', {}, n.today), el('small', {}, ...issues([n.issue]))) }))]
}

const data = $('#data')
if (data) (async function show() {
    try { data.replaceChildren(...draw[data.dataset.page](await read(data.dataset.page))) } catch { return again(data, show) }
    const see = new URLSearchParams(location.search).get('see'), to = /^(d\d{1,3}|look)$/.test(see) && document.getElementById(see); if (to) { to.focus({ preventScroll: true }); to.scrollIntoView() }
})()

const waiting = $('#waiting')
if (waiting) {
    const media = Number(waiting.dataset.media) || 0, card = (href, title, line, go) => el('a', { className: 'a-card a-go', href }, el('b', {}, title), el('small', {}, line), el('span', {}, go))
    const pieces = media ? [card('/admin/media/', `${media} to approve in Media`, 'Films, carousels and pictures', 'See them')] : []
    ;(async function show() {
        try {
            const d = await read('decisions'), waits = d.waiting, look = d.review, sum = waits.length + look.length + media; number(waits.length + look.length)
            waiting.replaceChildren(...waits.slice(0, 3).map((w, i) => card(`/admin/decisions/?see=d${i + 1}`, w.title, w.agent, 'Read it')), ...waits.length > 3 ? [card('/admin/decisions/?see=d4', `${waits.length - 3} more for your word`, waits[3].title, 'See them')] : [],
                ...look.length ? [card('/admin/decisions/?see=look', `${look.length} to look at`, look[0].title, 'See them')] : [], ...pieces, ...sum ? [] : [el('p', {}, 'Nothing waits for you.')], from(d)); $('#waits-n').textContent = sum; $('#waits-n').hidden = !sum
        } catch { const box = el('div', { className: 'a-lost' }); again(box, show); waiting.replaceChildren(box, ...pieces) }
    })()
    const tile = async (name, value) => { const t = $('#t-' + name), [strong, small] = [t.querySelector('strong'), t.querySelector('small')]; try { const d = await read(name); strong.textContent = value(d); small.replaceWith(when(d.checked_at)) } catch { strong.textContent = 'Not known'; strong.className = 'a-bad'; small.textContent = failed() } }
    tile('status', d => one(d.working.length, 'task'))
    tile('agents', d => { const them = d.accounts.flatMap(a => a.agents); return `${them.filter(a => a.state === 'works').length} of ${them.length} at work` })
    tile('numbers', d => `${d.numbers.filter(x => x.weeks.length).length} of ${d.numbers.length} counted`)
}
