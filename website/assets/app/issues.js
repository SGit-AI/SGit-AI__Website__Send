/* issues.js: /admin/issues/, every issue of Send, to search and to follow (Issues__Send #515, #521; Dinis, 31 December 2026).
 *
 * It reads three kinds of files that Issues__Send publishes at each push: issues.json, graph.json, and issue.json of the one that is open. No token, and nothing goes to GitHub's API.
 * Whoever can write to that place can change them, and they are not signed. So, as in admin.js: what comes from there is text and never markup, each file has the form that FORMS says or is refused whole,
 * and an address is made here from the number and never taken from a file. Nothing is kept, and what one searches for stays on the page. */
const AT = 'https://sovereignwebsite.github.io/Issues__Send/', HUB = 'https://github.com/SovereignWebsite/Issues__Send/issues/'
const $ = s => document.querySelector(s), box = $('#issues')
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== false) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(Boolean)); return n }

const words = most => x => typeof x === 'string' && x.length <= most && !/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(x), SHORT = words(400), number = x => Number.isInteger(x) && x > 0 && x < 1000000
const list = (f, most) => x => Array.isArray(x) && x.length <= most && x.every(f), has = form => x => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.entries(form).every(([k, f]) => f(Object.hasOwn(x, k) ? x[k] : undefined))
const FORMS = {
    issues: has({ issues: list(has({ number, title: SHORT, status: SHORT, waiting_for: x => x === null || SHORT(x), labels: list(SHORT, 60), source: SHORT }), 20000) }),
    graph: has({ edges: list(has({ from: SHORT, verb: SHORT, to: SHORT }), 100000) }),
    one: has({ description: x => x === undefined || words(5000)(x) })
}
/** A file, no more than `most` bytes of it, before anything reads what it says. */
async function read(path, form, most) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 20000)
    try {
        const r = await fetch(AT + path, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: stop.signal }); if (!r.ok) throw new Error('status ' + r.status)
        const parts = [], from = r.body.getReader(); let size = 0
        for (let p; !(p = await from.read()).done;) { size += p.value.length; if (size > most) { stop.abort(); throw new Error('too large') } parts.push(p.value) }
        const bytes = new Uint8Array(size); let at = 0; for (const p of parts) { bytes.set(p, at); at += p.length }
        const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); if (!FORMS[form](data)) throw new Error('another form of the file')
        return { data, at: r.headers.get('last-modified') }
    } finally { clearTimeout(late) }
}

const WHICH = [['you', 'Marked for you', i => i.open && i.you], ['open', 'Open', i => i.open], ['ready', 'Ready', i => i.open && i.ready], ['next', 'Next', i => i.open && i.next], ['shut', 'Closed', i => !i.open], ['all', 'All', () => true]]
const HOW = [['list', 'Newest first'], ['map', 'By what it belongs to']], ALL = new Map(); let which = 'open', how = 'list', shown = 0
const AHEAD = { blocks: 'Has to come before', affects: 'Affects', 'found-in': 'Found in', 'worked-around-by': 'Worked around by', 'closed-following': 'Closed following' }
const BACK = { blocks: 'Waits for', affects: 'Affected by', 'found-in': 'Found here', 'worked-around-by': 'Works around', 'closed-following': 'Closed after this' }

function take(issues, edges) {
    ALL.clear(); const num = id => Number(/^send-(\d{1,6})$/.exec(id)?.[1]) || 0
    for (const i of issues) ALL.set(i.number, { number: i.number, title: i.title, open: i.status !== 'closed', waits: i.waiting_for || '', you: !!i.waiting_for || i.labels.some(l => l.startsWith('dinis:')), ready: i.labels.includes('ready'), next: i.labels.includes('next'), security: i.labels.includes('security'), folder: i.source === 'folder', text: `${i.number} ${i.title} ${i.labels.join(' ')}`.toLowerCase(), parent: 0, kids: [], ahead: [], back: [] })
    for (const e of edges) {
        const f = ALL.get(num(e.from)), t = ALL.get(num(e.to)); if (!f || !t) continue
        if (e.verb === 'part-of') { if (!f.parent) f.parent = t.number; t.kids.push(f.number) } else { f.ahead.push([e.verb, t.number]); t.back.push([e.verb, f.number]) }
    }
}
const tag = (text, kind) => el('span', { className: 'a-tag' + (kind ? ' a-tag-' + kind : '') }, text)
const tags = i => [i.open && i.you && tag(i.waits ? `Waits for ${i.waits}` : 'Marked for you', 'you'), i.open && i.ready && tag('Ready', 'ready'), i.open && i.next && tag('Next'), i.security && tag('Security'), !i.open && tag('Closed')].filter(Boolean)
const row = i => el('a', { className: i.open ? 'a-row' : 'a-row a-over', href: '?issue=' + i.number, 'aria-current': i.number === shown && 'true' }, el('span', {}, String(i.number)), el('b', {}, i.title), tags(i).length ? el('small', {}, tags(i)) : null)
const link = n => { const i = ALL.get(n); return el('a', { href: '?issue=' + n }, `${n}: ${i.title}${i.open ? '' : ' (closed)'}`) }

function rows() {
    const typed = $('#i-find').value.trim().toLowerCase().replace(/^\D(?=\d+$)/, '').split(/\s+/).filter(Boolean), keep = WHICH.find(w => w[0] === which)[2], one = typed.length === 1 && /^\d+$/.test(typed[0])
    // A number finds its issue in every list, also a closed one
    const hits = [...ALL.values()].filter(i => one ? String(i.number).startsWith(typed[0]) || i.title.includes(typed[0]) : keep(i) && typed.every(w => i.text.includes(w))).sort((a, b) => b.number - a.number), out = $('#i-rows')
    $('#i-count').textContent = hits.length === 1 ? '1 issue' : `${hits.length} issues`
    if (!hits.length) return out.replaceChildren(el('p', {}, 'None fits. Take away a word, or press All.'))
    if (how === 'list') return out.replaceChildren(el('ul', { className: 'a-rows' }, hits.map(i => el('li', {}, row(i)))))
    const want = new Set(), seen = new Set(); for (const h of hits) for (let i = h; i && !want.has(i.number); i = ALL.get(i.parent)) want.add(i.number)          // those above a hit are shown too, so that the way to it is seen
    const branch = n => { if (seen.has(n)) return null; seen.add(n); const i = ALL.get(n), kids = i.kids.filter(k => want.has(k)).map(branch).filter(Boolean); return el('li', {}, row(i), kids.length ? el('ul', {}, kids) : null) }
    const tops = [...want].filter(n => !ALL.has(ALL.get(n).parent)).sort((a, b) => ALL.get(b).kids.length - ALL.get(a).kids.length || b - a)
    out.replaceChildren(el('ul', { className: 'a-rows' }, tops.map(branch), [...want].map(branch)))          // the last part: a ring of issues that are part of each other has no top, and is not lost
}
async function one(n, moved) {
    const i = ALL.get(n), at = $('#i-one'); shown = i ? n : 0; at.hidden = !i; $('.a-two').classList.toggle('a-both', !!i); rows(); if (!i) return moved && $('#i-find').focus()
    const about = el('p', {}, 'Reading what it is about.'), part = (title, ns) => ns.length ? [el('h3', {}, title), el('ul', {}, ns.map(m => el('li', {}, link(m))))] : [], open = i.kids.filter(k => ALL.get(k).open), shut = i.kids.filter(k => !ALL.get(k).open)
    const joins = [[AHEAD, i.ahead], [BACK, i.back]].flatMap(([names, of]) => Object.entries(names).flatMap(([verb, title]) => part(title, of.filter(e => e[0] === verb).map(e => e[1]))))
    at.replaceChildren(...[el('button', { type: 'button', className: 'a-back', onclick: () => to(0) }, 'Back to the list'), el('small', {}, `Issue ${n}`), el('h2', {}, i.title), tags(i).length ? el('p', {}, tags(i)) : null, about,
        el('p', { className: 'i-go' }, el('a', { href: `${AT}issues/send-${n}/`, rel: 'noreferrer' }, 'Read all of it'), el('a', { href: HUB + n, rel: 'noreferrer' }, 'Comment on GitHub')), part('Part of', ALL.has(i.parent) ? [i.parent] : []), part(`Its open parts: ${open.length}`, open), joins,
        shut.length ? el('details', {}, el('summary', {}, `Its closed parts: ${shut.length}`), el('ul', {}, shut.map(m => el('li', {}, link(m))))) : null].flat().filter(Boolean))
    if (moved) { at.focus({ preventScroll: true }); if (matchMedia('(max-width:899px)').matches) at.scrollIntoView() }
    if (!i.folder) return about.replaceChildren('It has no folder yet, so its text is on GitHub only.')
    try { about.replaceChildren((await read(`issues/send-${n}/issue.json`, 'one', 200000)).data.description || 'Its folder has no short text.') } catch { about.replaceChildren('Its short text did not load. "Read all of it" has the page.') }
}
const choice = (label, of, now, press) => el('div', { className: 'a-choice', role: 'group', 'aria-label': label }, of.map(([k, title, f]) => el('button', { type: 'button', 'aria-pressed': String(k === now), onclick: e => { press(k); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); rows() } }, f ? `${title} ${[...ALL.values()].filter(f).length}` : title)))
const clock = d => d.toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'

const asked = () => Number(new URLSearchParams(location.search).get('issue')) || 0
const to = n => { history.pushState(null, '', n ? '?issue=' + n : location.pathname); one(n, true) }

async function show() {
    try {
        const [a, g] = await Promise.all([read('issues.json', 'issues', 5000000), read('graph.json', 'graph', 2000000)]), at = new Date(a.at ?? NaN), known = !isNaN(at), old = known && Date.now() - at > 86400000; take(a.data.issues, g.data.edges)
        const many = k => [...ALL.values()].filter(WHICH.find(w => w[0] === k)[2]).length, order = el('select', { id: 'i-how', onchange: e => { how = e.target.value; rows() } }, HOW.map(([k, title]) => el('option', { value: k, selected: k === how }, title)))
        $('#i-line').replaceChildren(`${many('open')} open, ${many('you')} marked for you. `, el('span', { className: old || !known ? 'a-old' : '' }, !known ? 'It does not say from when it is' : `${old ? 'It can be old: as' : 'As'} of ${clock(at)}`))
        box.replaceChildren(choice('Which issues', WHICH, which, k => { which = k }), el('div', { className: 'a-bar' }, el('span', { id: 'i-count', role: 'status' }), el('label', {}, el('span', { className: 'g-vh' }, 'The order'), order)),
            el('div', { className: 'a-two' }, el('section', { id: 'i-rows', 'aria-label': 'The list' }), el('section', { id: 'i-one', 'aria-label': 'One issue', tabIndex: -1, hidden: true })),
            el('p', { className: 'a-from' }, el('small', {}, 'From sovereignwebsite.github.io, not signed yet. Comments and later changes are on GitHub.')))
        $('#i-box').hidden = false
        one(asked())
    } catch {
        ALL.clear(); $('#i-box').hidden = true; $('#i-line').textContent = ''; box.replaceChildren(el('div', { className: 'a-lost', role: 'alert' }, el('p', { className: 'a-bad' }, `This did not load. Last try: ${clock(new Date())}`), el('p', {}, el('button', { type: 'button', className: 'btn', onclick: show }, 'Try again'), ' ', el('a', { href: AT }, 'The same issues as plain pages'))))
    }
}
// The address says which issue is open, as ?issue=485, so that it can be sent to somebody, and Back works. Another tab or window stays the browser's own
$('#i-find').addEventListener('input', () => { if (ALL.size) rows() })
addEventListener('popstate', () => { if (ALL.size) one(asked(), true) })
box.addEventListener('click', e => { const a = e.target.closest('a[href^="?issue="]'); if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); to(Number(a.getAttribute('href').slice(7))) })
show()
