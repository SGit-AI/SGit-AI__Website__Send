/* notes.mjs: what the reader says to a briefing (Issues__Send #857): a choice, words, or a note on any item. It makes one text to copy; or, where the page around it takes a reply (Messages), it gives it the reply of reply.mjs. It sends nothing itself. A choice of the
 * sender is shown as text beside a number, so that every word on a button is ours. A module of its own, so that it can go or change without the viewer. */
import { h, button, flash } from '../app/ui.js'
import { MOST, check, shown } from './reply.mjs'
const ASKS = ['Give me the link', 'Tell me more']
/** In a frame with an origin of its own a browser may refuse the clipboard. Then the text is marked and copied in the older way, which needs only the press. */
async function copyFrom(pre, whole, b, text = pre.textContent) {
    try { await navigator.clipboard.writeText(text); flash(b, 'Copied'); return true } catch { /* the older way */ }
    const was = whole.open; whole.open = true; getSelection().selectAllChildren(pre); let done = false; try { done = document.execCommand('copy') } catch { /* by hand */ }
    if (done) { getSelection().removeAllRanges(); whole.open = was } flash(b, done ? 'Copied' : 'Select and copy'); return done
}
/** What the sender wrote goes into a message that the reader sends as their own. So it stands on one line and in quotation marks that it cannot close, and "not agreed" goes along. */
const quoted = x => `\u201c${x.replace(/\s+/g, ' ').replace(/["\u201c-\u201f\u00ab\u00bb\u2033\u2036\u275d\u275e\u301d-\u301f\uff02]/g, "'").trim()}\u201d`
/** "I have seen it", to copy (#857). key: the number of a key that we do not know; name: of a signer in our list. Each sentence is an element of its own, so that it is copied in the language of the page. */
function iHaveSeen({ from, number, at, title, key, name }) {
    const when = new Date(at), says = x => h('span', {}, x), ours = (a, x) => [says(a), ' ', h('span', { translate: 'no' }, x)]
    const row = [from && says(`It says that it is from ${quoted(from)}.`), /^\d+$/.test(number) && says(`Number ${number}.`), at && !Number.isNaN(+when) && says(`Made on ${when.toISOString().slice(0, 16).replace('T', ' ')} UTC.`)].filter(Boolean).flatMap((x, i) => i ? [' ', x] : [x])
    const words = h('p', { class: 'b-seen-words', id: 'b-seen-words', tabindex: '0' }, ...(title ? ours('I have seen this:', quoted(title)) : [says('I have seen the files in your picture.')]), '\n', ...row, row.length > 0 && '\n', says('Seen, and not agreed to anything.'), '\n', ...(name ? ours('Signed by:', name) : ours('Number of the key:', key)))
    const after = h('p', { role: 'status', class: 'muted' }), whole = h('section', { class: 'b-seen', id: 'b-seen', 'aria-labelledby': 'b-seen-title' }), go = button('Copy: I have seen it', async () => { after.textContent = await copyFrom(words, whole, go) ? 'Paste it where you got the picture.' : '' }, 'secondary', { 'aria-describedby': 'b-seen-words' })
    whole.append(h('h2', { id: 'b-seen-title' }, 'Say that you have seen it'), h('p', { class: 'muted' }, 'Nobody is told before you send it yourself. This is what it copies:'), words, h('p', {}, go), after); return whole
}
/** give: takes a checked reply, or null, and then the button copies the text. put: takes one with the answers as text, for the box of Messages (#848), or null: only for what one of ours signed. There each answer
 *  has its id in front, [needs/0], so that the agent can hold the title against its own.
 *  seen: { key, name } for a page that takes no reply, or null: then "I have seen it" stands at the end as long as nothing is answered. Its words are there before the press, it copies them, and it tells nobody. */
export function notes({ from, number, at, title = '', give = null, put = null, seen = null }) {
    const said = [], head = h('p', { class: 'b-answers-head' }), pre = h('pre', { tabindex: '0' }), noted = h('p', { class: 'b-answers-head', hidden: true }, 'My notes:'), notes = h('pre', { tabindex: '0', hidden: true }), box = h('div', { class: 'b-answers-text' }, head, pre, noted, notes), count = h('summary', {}), whole = h('details', {}, count, box), idle = h('p', { class: 'muted' }, 'This says that you have seen it, and not that you agree.'), go = button(give ? 'I have seen it' : 'Copy my answers', () => { if (!give) return copyFrom(box, whole, go, [head, pre, noted, notes].filter(e => !e.hidden).map(e => e.textContent).join('\n')); const r = reply(); if (r) give(r) }, put ? 'secondary' : ''), long = h('p', { class: 'b-long', role: 'status' }), into = put && button('Put them into Messages', () => { const r = reply(true); long.textContent = r ? '' : 'This is too long for Messages. Copy your answers instead.'; if (r) put(r) }, ''), bar = h('div', { class: 'b-answers', role: 'region', 'aria-label': 'Your answers', hidden: !give }, whole, give && idle, put && long, put ? h('p', { class: 'b-ways' }, into, go) : go); let n = 0; whole.hidden = true
    const only = seen && !give ? iHaveSeen({ from, number, at, title, ...seen }) : null
    const parts = () => { const has = said.filter(a => a.picks.size || a.text); return [has.filter(a => a.need), has.filter(a => !a.need), a => [...a.picks, a.text].filter(Boolean).join('. ')] }
    const write = () => {
        const [A, M, words] = parts(), has = [...A, ...M], many = (k, w) => k && `${k} ${w}${k > 1 ? 's' : ''}`
        if (give) go.textContent = has.length ? 'Send my answers' : 'I have seen it'; bar.hidden = !has.length && !give; if (only) only.hidden = !!has.length; whole.hidden = !has.length; idle.hidden = !!has.length; for (const a of said) a.mark?.(a.picks.size || a.text); count.textContent = [many(A.length, 'answer'), many(M.length, 'note')].filter(Boolean).join(', ')
        long.textContent = ''; head.textContent = first(); pre.textContent = lines(A, words).join('\n'); noted.hidden = notes.hidden = !M.length; notes.textContent = marks(M, words).join('\n')
    }
    /* What is copied is in the language of the page around the answers (#1323): the first line and "My notes:" stand in elements of their own, which the page can put into its language,
     * and the questions and answers themselves stay as they are. What goes into Messages keeps these words in English, with the ids: an agent reads it, and no program takes the copy apart. */
    const first = () => `My answers to ${number ? `debrief ${number}` : title ? `"${title}"` : 'the picture'} of ${from} (${at}):`, lines = (A, words, id = () => '') => A.map(a => `${a.need}. ${id(a)}${a.title}: ${words(a)}`), marks = (M, words, id = () => '') => M.map(a => `- ${id(a)}${a.where}, "${a.title}": ${words(a)}`)
    const text = (A, M, words, id = () => '') => [first(), ...lines(A, words, id), ...(M.length ? ['Notes:'] : []), ...marks(M, words, id)].join('\n')
    const reply = (asked = false) => check({ seen: true, picks: said.filter(a => a.need && (a.picks.size || a.text)).slice(0, MOST.picks).map(a => ({ id: a.id, ...(a.picks.size ? { pick: a.choices.indexOf([...a.picks][0]) } : {}), ...(a.text ? { text: a.text } : {}) })),
        notes: said.filter(a => !a.need && (a.picks.size || a.text)).slice(0, MOST.notes).map(a => ({ on: a.id, asks: ASKS.flatMap((x, i) => a.picks.has(x) ? [i] : []), ...(a.text ? { text: a.text } : {}) })), ...(asked ? { words: shown(text(...parts(), a => `[${a.id}] `)) } : {}) }, { words: asked })
    const field = (about, choices, label, one) => {
        const a = { ...about, choices, picks: new Set(), text: '' }, id = `b-say-${n++}`, all = []; said.push(a)
        const press = o => () => { const was = a.picks.has(o); if (one) a.picks.clear(); if (was) a.picks.delete(o); else a.picks.add(o); for (const [b, x] of all) b.setAttribute('aria-pressed', String(a.picks.has(x))); write() }
        const make = (words, o, more = {}) => { const b = button(words, press(o), 'secondary', { 'aria-pressed': 'false', ...more }); all.push([b, o]); return b }
        const row = one ? h('ol', { class: 'b-choices' }, choices.map((o, i) => h('li', { onclick: e => { if (e.target.closest('button') || String(getSelection())) return; e.currentTarget.querySelector('button').click() } }, make(`Choose ${i + 1}`, o, { 'aria-describedby': `${id}-${i}` }), h('span', { id: `${id}-${i}`, translate: 'no' }, o)))) : h('p', { class: 'b-asks' }, choices.map(o => make(o, o)))
        const t = h('textarea', { id, rows: '2', maxlength: String(MOST.text), oninput: () => { a.text = t.value.trim(); write() } }); return [choices.length > 0 && row, h('label', { for: id }, label), t]
    }
    return { bar, seen: only, need: (k, id, title, choices) => field({ need: k, id, title }, choices, 'In your words', true), note: (where, id, title) => { const s = h('summary', { 'aria-label': `Ask about: ${title}` }, 'Ask'); return h('details', { class: 'b-note' }, s, h('div', { class: 'b-asked' }, ...field({ where, id, title, mark: on => s.toggleAttribute('data-has', !!on) }, ASKS, 'Your question or note', false))) } }
}
