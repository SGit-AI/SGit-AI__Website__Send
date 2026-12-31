/* reply.mjs: what comes back out of /briefing/ (Issues__Send #857, plan of cl-1.send.design, allowed by cl-1.security.semgrep). Exactly this, and nothing beside it:
 *   { seen: true, picks: [{ id, pick?, text? }], notes: [{ on, asks: [0|1], text? }] }
 * pick: the place of the choice in the list of the briefing, from 0. asks: 0 is "Give me the link", 1 is "Tell me more". Both sides use check(): the page in the frame before
 * it gives a reply, and the page around it before it believes one. Seen is not agreed, and a note is a question.
 * words: the answers as text, for the box of Messages (#848, cl-1.security.semgrep, 31 December 2026). Only for a page that asks for them, with { words: true }; without that a reply with words is refused. */
export const MOST = { picks: 12, notes: 40, text: 2000, choices: 5, words: 12000 }
/** One line of words, with no hidden sign in it: no control or format character (what turns the direction of a text, what has no width), and none of private use. feedback/page.mjs uses the same two. */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/u
export const oneLine = (x, most) => typeof x === 'string' && x.length <= most && !HIDDEN.test(x)
/** The same for a text with line breaks. */
export const lines = (x, most = MOST.words) => typeof x === 'string' && x.length <= most && oneLine(x.replaceAll('\n', ''), most)
/** What somebody wrote, without the signs that lines() refuses: an emoji of several parts falls into its parts, and a tab is a space. */
export const shown = x => x.replace(/\r\n?|[\u2028\u2029]/g, '\n').replaceAll('\t', ' ').replace(new RegExp(HIDDEN.source, 'gu'), c => c === '\n' ? c : '')
const ID = /^[A-Za-z0-9_/-]{1,64}$/, whole = (n, most) => Number.isInteger(n) && n >= 0 && n < most
/** An id that may go out: the one of the briefing when it has the right letters, else its place. */
export const idOf = (id, place) => typeof id === 'string' && ID.test(id) ? id : place
/** Gives a new object with these fields alone, or null when anything is not in the form. */
export function check(r, { words: asked = false } = {}) {
    const only = (o, ...names) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => names.includes(k)), words = t => t === undefined || typeof t === 'string' && t.length > 0 && t.length <= MOST.text
    if (!only(r, 'seen', 'picks', 'notes', ...asked ? ['words'] : []) || r.words !== undefined && !(r.words && lines(r.words)) || r.seen !== true || !Array.isArray(r.picks) || r.picks.length > MOST.picks || !Array.isArray(r.notes) || r.notes.length > MOST.notes) return null
    const good = r.picks.every(p => only(p, 'id', 'pick', 'text') && ID.test(p.id) && typeof p.id === 'string' && (p.pick === undefined || whole(p.pick, MOST.choices)) && words(p.text) && (p.pick !== undefined || p.text !== undefined))
        && r.notes.every(n => only(n, 'on', 'asks', 'text') && typeof n.on === 'string' && ID.test(n.on) && Array.isArray(n.asks) && n.asks.length <= 2 && new Set(n.asks).size === n.asks.length && n.asks.every(a => whole(a, 2)) && words(n.text) && (n.asks.length > 0 || n.text !== undefined))
    if (!good || new Set(r.picks.map(p => p.id)).size !== r.picks.length || new Set(r.notes.map(n => n.on)).size !== r.notes.length) return null
    return { seen: true, picks: r.picks.map(({ id, pick, text }) => ({ id, ...(pick === undefined ? {} : { pick }), ...(text === undefined ? {} : { text }) })), notes: r.notes.map(({ on, asks, text }) => ({ on, asks: [...asks], ...(text === undefined ? {} : { text }) })), ...(r.words === undefined ? {} : { words: r.words }) }
}
