/* activity.js: /admin/activity/, what the agents of Send did on GitHub in the last day and week (Issues__Send #1052; Dinis, 31 December 2026: "available on the sgit admin pages").
 *
 * It reads one file, which cl-1.observatory makes from the public repositories a few times a day. It is public and not signed: see admin-parts.js.
 * From the address of a commit in the file only its hash is taken, and from a repository only its name, both in one exact form. The address is made here (cl-1.security.semgrep, 31 December 2026). */
import { el, words, list, has, count, time, read, ago, asOf, choice, lost } from './admin-parts.js'
const FILE = 'https://maestro.agent.sovereignweb.site/observatory/data/activity.json', FROM = 'https://maestro.agent.sovereignweb.site/observatory/'
const $ = s => document.querySelector(s), box = $('#activity'), SHORT = words(400)
const last = more => x => x === null || has({ time, title: SHORT, url: SHORT, ...more })(x), issue = has({ number: x => Number.isInteger(x) && x > 0 && x < 1000000 })
const FORM = has({
    generated_at: time, note: words(1000), send: has({
        last_24h: count, last_7d: count, by_hour: list(has({ hour: time, commits: count }), 200),
        agents: list(has({ agent: SHORT, role: x => x === null || x === undefined || words(2000)(x), commits_24h: count, commits_7d: count, last: last({ repository: SHORT }), issues: list(issue, 50) }), 500),
        repositories: list(has({ repository: SHORT, commits_24h: count, commits_7d: count, last: last({ agent: SHORT }) }), 500)
    })
})
/** The address of a repository of ours, or of a commit in it. null when the name or the hash has another form. */
const place = name => /^(SovereignWebsite|SGit-AI)\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/.test(name) ? 'https://github.com/' + name : null
const commit = (name, url) => { const hash = /\/commit\/([0-9a-f]{7,40})$/.exec(url)?.[1]; return place(name) && hash ? `${place(name)}/commit/${hash}` : null }

const WHICH = [['day', 'In the last day', x => x.agent && x.day], ['week', 'In the week', x => x.agent && x.week], ['quiet', 'Quiet for a day', x => x.agent && !x.day], ['places', 'Repositories', x => !x.agent]]
const ALL = new Map(); let which = 'day', shown = '', note = ''
const plain = name => name.replace(/@dinis$/, ''), some = (n, what) => n === 1 ? `1 ${what}` : `${n} ${what}s`

function take(send) {
    ALL.clear(); const put = (name, x, more) => ALL.set(name, { name, day: x.commits_24h, week: x.commits_7d, last: x.last, issues: [], role: '', ...more, text: [name, more.role, x.last?.title].join(' ').toLowerCase() })
    for (const a of send.agents) put(a.agent, a, { agent: true, role: a.role || '', where: a.last?.repository, issues: a.issues.map(i => i.number) })
    for (const r of send.repositories) put(r.repository, r, { agent: false, where: r.repository, by: r.last?.agent })
}
const row = x => el('a', { className: x.day ? 'a-row' : 'a-row a-over', href: '?of=' + encodeURIComponent(x.name), 'aria-current': x.name === shown && 'true' },
    el('span', {}, String(which === 'week' ? x.week : x.day)), el('b', {}, x.agent ? plain(x.name) : x.name), el('small', {}, x.last ? [x.last.title, ' · ', ago(new Date(x.last.time))] : 'No commit in two weeks'))
function rows() {
    const typed = $('#v-find').value.trim().toLowerCase().split(/\s+/).filter(Boolean), keep = WHICH.find(w => w[0] === which)[2], by = which === 'week' ? 'week' : 'day'
    // What one searches for is looked for everywhere, so that a quiet agent is found too
    const hits = [...ALL.values()].filter(x => typed.length ? typed.every(w => x.text.includes(w)) : keep(x)).sort((a, b) => which === 'quiet' ? (b.last?.time ?? '').localeCompare(a.last?.time ?? '') : b[by] - a[by] || (b.last?.time ?? '').localeCompare(a.last?.time ?? ''))
    $('#v-count').textContent = typed.length ? `${hits.length} found` : which === 'places' ? some(hits.length, 'repository').replace('ys', 'ies') : some(hits.length, 'agent')
    $('#v-rows').replaceChildren(hits.length ? el('ul', { className: 'a-rows' }, hits.map(x => el('li', {}, row(x)))) : el('p', {}, typed.length ? 'None fits. Take away a word.' : 'Nobody.'))
}
function one(name, moved) {
    const x = ALL.get(name), at = $('#v-one'); shown = x ? name : ''; at.hidden = !x; $('.a-two').classList.toggle('a-both', !!x); rows(); if (!x) return moved && $('#v-find').focus()
    const to = x.last && commit(x.where, x.last.url), said = x.last && (to ? el('a', { href: to, rel: 'noreferrer' }, x.last.title) : x.last.title), home = place(x.where ?? '')
    at.replaceChildren(...[el('button', { type: 'button', className: 'a-back', onclick: () => go('') }, 'Back to the list'), el('h2', {}, x.agent ? plain(x.name) : x.name), x.role ? el('p', {}, x.role) : null,
        el('p', {}, `${some(x.day, 'commit')} in the last day, ${x.week} in the week.`), el('h3', {}, 'The last one'), el('p', {}, x.last ? [said, ' ', el('small', {}, ago(new Date(x.last.time)), x.by ? ` by ${plain(x.by)}` : '')] : 'None in two weeks. Silence on GitHub does not say that an agent has stopped.'),
        x.last && home ? el('p', {}, el('a', { href: home, rel: 'noreferrer' }, x.where)) : null,
        x.issues.length ? [el('h3', {}, 'Issues that its headlines name'), el('ul', { className: 'v-issues' }, x.issues.map(n => el('li', {}, el('a', { href: '/admin/issues/?issue=' + n }, String(n))))), el('p', {}, el('small', {}, 'This week, the newest first. It is not a list of what it was given.'))] : null].flat().filter(Boolean))
    if (moved) { at.focus({ preventScroll: true }); if (matchMedia('(max-width:899px)').matches) at.scrollIntoView() }
}
/** The commits of each hour as bars, and the same in words for whoever does not see them. */
function hours(of) {
    const S = 'http://www.w3.org/2000/svg', svg = document.createElementNS(S, 'svg'), most = Math.max(1, ...of.map(h => h.commits)), top = of.find(h => h.commits === most), W = 10
    svg.setAttribute('viewBox', `0 0 ${of.length * W} 60`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', top ? `Commits in each of the last ${of.length} hours. The most: ${most}, in the hour before ${asOf(new Date(top.hour)).textContent.replace(/^.*of /, '')}` : 'No commits in these hours')
    of.forEach((h, i) => { const tall = Math.round(h.commits / most * 58), bar = document.createElementNS(S, 'rect'); for (const [k, v] of Object.entries({ x: i * W + 1, y: 60 - tall, width: W - 2, height: tall })) bar.setAttribute(k, v); svg.append(bar) })
    return el('figure', { className: 'v-hours' }, svg, el('figcaption', {}, el('small', {}, `Commits in each of the last ${of.length} hours, the newest at the right. The most in one hour: ${top ? most : 0}`)))
}

const asked = () => new URLSearchParams(location.search).get('of') ?? '', go = name => { history.pushState(null, '', name ? '?of=' + encodeURIComponent(name) : location.pathname); one(name, true) }
async function show() {
    try {
        const { data } = await read(FILE, FORM, 200000), s = data.send; take(s); note = data.note; const many = k => [...ALL.values()].filter(WHICH.find(w => w[0] === k)[2]).length
        $('#v-line').replaceChildren(`${some(s.last_24h, 'commit')} in a day, by ${some(many('day'), 'agent')}. `, asOf(new Date(data.generated_at)))
        box.replaceChildren(s.by_hour.length ? hours(s.by_hour) : '', choice('Which ones', WHICH.map(([k, title]) => [k, title, many(k)]), which, k => { which = k; $('#v-find').value = ''; rows() }), el('div', { className: 'a-bar' }, el('span', { id: 'v-count', role: 'status' })),
            el('div', { className: 'a-two' }, el('section', { id: 'v-rows', 'aria-label': 'The list' }), el('section', { id: 'v-one', className: 'a-one', 'aria-label': 'One of them', tabIndex: -1, hidden: true })),
            el('p', { className: 'a-from' }, el('small', {}, note, ' From maestro.agent.sovereignweb.site, not signed yet. ', el('a', { href: FROM, rel: 'noreferrer' }, 'All agents, and more ways to see it'))))
        $('#v-box').hidden = false; one(asked())
    } catch { ALL.clear(); $('#v-box').hidden = true; $('#v-line').textContent = ''; box.replaceChildren(lost(show, el('a', { href: FROM, rel: 'noreferrer' }, 'The page that it comes from'))) }
}
$('#v-find').addEventListener('input', () => { if (ALL.size) rows() })
addEventListener('popstate', () => { if (ALL.size) one(asked(), true) })
box.addEventListener('click', e => { const a = e.target.closest('a[href^="?of="]'); if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(new URLSearchParams(a.search).get('of')) })
show()
