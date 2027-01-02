/* needs.js: "Waits for you" on the first screen of Admin: the questions for Dinis that stand on our issues, each as one sentence and one link (Issues__Send #521).
 * Those of the last three days stand in a group above the older ones, and in each group the oldest comes first.
 *
 * It asks GitHub when the page opens, with no token: one search for the issues with a label for Dinis, one for the issues with a blocking question in a comment, and then the comments of those. Nothing is kept.
 * A question is one of two things, and nothing else:
 *   - "> **For Dinis, by voice:** ..." at the top of an open issue that has the label dinis:voice or dinis:computer. It goes when the label goes
 *   - a line in a comment that begins with "**Blocking question** for Dinis". It goes when a later comment says "**Decided by Dinis**" or "**Answered by Dinis**"
 * Both go when the issue is closed.
 *
 * Anybody with an account at GitHub can write a comment there, and Dinis reads this before a decision. So only what our own accounts wrote is read, by the name that GitHub gives, and never by what the text says of itself.
 * What is shown is text and never markup, and an address is made here from the number (as in issues.js). */
import { el, has, list, time, read, ago, lost, beside } from './admin-parts.js'
const OURS = ['DinisCruz', 'riskmandate-agent', 'diniscruz-agent']          // the accounts of our agents at GitHub. Another one needs a release
const SEARCH = 'https://api.github.com/search/issues?sort=updated&order=desc&q=' + encodeURIComponent('repo:SovereignWebsite/Issues__Send is:issue is:open '), COMMENTS = 'https://api.github.com/repos/SovereignWebsite/Issues__Send/issues/'
const MOST = 12, PAGE = 100, FRESH = 3 * 86400000, at = document.querySelector('#needs')

const text = x => typeof x === 'string' && x.length <= 300000, count = x => Number.isInteger(x) && x >= 0 && x < 1000000, user = has({ login: text })
const FOUND = has({ total_count: count, incomplete_results: x => typeof x === 'boolean', items: list(has({ number: x => count(x) && x > 0, title: text, body: x => x === null || text(x), comments: count, created_at: time, user }), PAGE) })
const TALK = list(has({ body: text, created_at: time, user }), PAGE), ours = x => OURS.includes(x.user.login)

/** One sentence of what somebody wrote, as plain text: the first question in it, or else its first sentence. */
export function sentence(s) {
    const plain = s.replace(/!?\[([^\]\n]{0,300})\]\([^()\s]{1,2000}\)/g, '$1').replace(/[*`]/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '\ufffd').slice(0, 1200)
    const all = plain.split(/\n+|(?<=[.:!?]["”)]?)\s+/).map(x => x.trim()).filter(Boolean), one = all.find(x => /\?["”)]?$/.test(x)) ?? all[0] ?? ''
    return (one.charAt(0).toUpperCase() + one.slice(1)).replace(/^([^]{237})[^]{4,}$/, '$1...')
}
/** The question at the top of an issue with a label for Dinis, or null. */
export function top(body) { const m = /^>\s*\*\*For Dinis,[^*\n]{0,60}:\*\*[ \t]*(\S.*)$/im.exec((body ?? '').slice(0, 3000)); return m && sentence(m[1]) }
/** The last blocking question in the comments of an issue that nobody settled after it, or null. comments: the oldest first, of our accounts only. */
export function open(comments) {
    let last = null
    for (const c of comments) {
        const m = /^[ \t*_#-]*blocking question[*:_ \t]*for Dinis\b([^]*)/im.exec(c.body)
        if (m) last = { words: sentence(m[1].replace(/^[*_]*[,.:]?[*_]*\s*/, '')), at: c.created_at }; else if (/\*\*\s*(decided|answered) by Dinis\b/i.test(c.body)) last = null
    }
    return last
}

const find = async more => (await read(`${SEARCH}${encodeURIComponent(more)}&per_page=${PAGE}`, FOUND, 5000000)).data
/** The comments of an issue: the newest page of them, and the one before it when there are more. */
async function talk(i) {
    const end = Math.max(1, Math.ceil(i.comments / PAGE)), pages = await Promise.all([end - 1, end].filter(p => p > 0).map(p => read(`${COMMENTS}${i.number}/comments?per_page=${PAGE}&page=${p}`, TALK, 5000000)))
    return pages.flatMap(p => p.data).filter(ours)
}
const row = q => el('li', {}, el('a', { className: 'a-row', href: '/admin/issues/?issue=' + q.number }, el('span', {}, String(q.number)), el('b', {}, q.words || 'A question on this issue'), el('small', {}, q.title, ' · ', q.top ? 'issue of ' : 'asked ', ago(new Date(q.at)))))

/** The rows in one list, or in two with a title each when there are new ones and older ones. */
function groups(all) {
    const fresh = q => Date.now() - new Date(q.at) < FRESH, parts = [['The last three days', all.filter(fresh)], ['Older', all.filter(q => !fresh(q))]].filter(p => p[1].length)
    return parts.flatMap(([title, qs]) => [parts.length > 1 && el('h3', {}, title), el('ul', { className: 'a-rows' }, qs.map(row))]).filter(Boolean)
}

async function show() {
    try {
        const [marked, asked] = await Promise.all([find('label:"dinis:voice","dinis:computer"'), find('in:comments "Blocking question for Dinis"')]), all = new Map(), tried = asked.items.slice(0, MOST)
        const said = i => i.title.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '\ufffd').slice(0, 200)
        let bare = 0; for (const i of marked.items) { const words = ours(i) && top(i.body); if (words) all.set(i.number, { number: i.number, title: said(i), words, at: i.created_at, top: true }); else bare++ }
        const talks = await Promise.allSettled(tried.map(talk)), quiet = tried.filter((_, n) => talks[n].status === 'rejected')
        talks.forEach((t, n) => { const i = tried[n], q = t.status === 'fulfilled' && open(t.value); if (q) { if (!all.has(i.number) && marked.items.some(m => m.number === i.number)) bare--; all.set(i.number, { number: i.number, title: said(i), ...q }) } })
        const rows = [...all.values()].sort((a, b) => a.at.localeCompare(b.at)), part = marked.incomplete_results || asked.incomplete_results || marked.total_count > marked.items.length || asked.total_count > tried.length
        const missing = quiet.length ? el('p', { className: 'a-bad' }, 'GitHub did not give the comments of ', quiet.flatMap((i, n) => [n ? ', ' : '', el('a', { href: '/admin/issues/?issue=' + i.number }, String(i.number))]), '. A question can be there.') : null
        beside('questions', quiet.length || part ? null : rows.length, rows.length)
        at.replaceChildren(...[...rows.length ? groups(rows) : [el('p', {}, quiet.length || part ? 'No question was found.' : 'No question waits on our issues.')], missing, part ? el('p', { className: 'a-bad' }, 'GitHub did not give all of them, so a question can be missing here.') : null,
            el('p', { className: 'a-from' }, el('small', {}, bare ? `${bare} more ${bare === 1 ? 'issue is' : 'issues are'} marked for you, with no question at the top. ` : '', 'From our issues at GitHub, read now, and only what our own accounts wrote. GitHub sees your address.'))].filter(Boolean))
    } catch (e) {
        beside('questions', null); at.replaceChildren(...[lost(show, el('a', { href: '/admin/issues/' }, 'All issues')), /^status (403|429)$/.test(e.message) ? el('p', {}, 'GitHub answers only so many questions a minute. Wait a minute, and try again.') : null].filter(Boolean))
    }
}
if (at) show()
