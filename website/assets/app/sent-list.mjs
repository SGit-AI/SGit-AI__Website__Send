/* sent-list.mjs: the list of what was sent, as rows that a page shows, finds and filters (Issues__Send #487, the first part). Pure: it takes the
 * entries and gives rows, so that the entries can come from this browser today and from the keyring of #486 later, with the same rows.
 *
 *   rows(entries, { told, now, people })   -> [{ e, id, name, at, state, word, says, alive, group, people, find }], the newest first
 *       told    the reply while this page is open, or only the time of a past success
 *       people  entry -> [names], who it was for (a contact's name, or the fingerprint of the key)
 *   matching(rows, { text, show })         -> the rows whose name or people hold every word of text, in the group show ('all', 'works', 'ended', 'stopped')
 *   counts(rows)                           -> { all, works, ended, stopped }
 *   checked(store, entries)                -> Map id -> { worked }: the last check that /sent/ remembers, for told
 */
const DAY = { dateStyle: 'long' }
const day = t => new Date(t).toLocaleDateString('en-GB', DAY), time = t => new Date(t).toLocaleString('en-GB', { ...DAY, timeStyle: 'short' })

/** Which file /sent/ begins at, for one visit from "Your files" (#1119): the id of the entry in this browser, in this tab, taken away as soon as it is read. It opens nothing. */
export const AT = 'send.sgit.ai.sent.at'
export const google = e => e.where === 'google-drive'
/** The name as the person knows it, without what the keyring adds for itself. */
export const nameOf = e => String(e.label ?? '').replace(/ \((?:taken back|in your Google Drive)\)$/, '').replace(/ \((?:with a passphrase|for the key [^()]*)\)$/, '')
/** The fingerprint of the key that it was locked for, if it was for one person. */
export const forKey = e => /\(for the key ([^()]*)\)/.exec(String(e.label ?? ''))?.[1] ?? null
/** Folded for finding: small letters, no accents. */
const fold = s => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

/** One of: stopped, ended, gone, works, open (no current reply), with the word and the sentence for the person. */
export function stateOf(e, s, now = Date.now()) {
    if (e.revoked) return ['stopped', 'Stopped', `You stopped it on ${day(e.revoked)}. Nothing opens it any more.`]
    if (google(e)) return ['open', 'In your Drive', 'It works until you take it back in your Google Drive. We cannot look there.']
    if (s?.gone) return ['gone', 'Gone', 'The server does not have it any more. Nothing opens it.']
    if (s?.ended) return ['ended', 'Ended', 'It ended, or it was opened as often as it may be.']
    const ends = s?.ends ?? e.ends
    if (ends && ends < now) return ['ended', 'Ended', `It ended on ${day(ends)}.`]
    const until = ends ? `until ${time(ends)}` : ends === 0 ? 'with no end date' : ''
    if (s?.works) return ['works', 'Works', `It works ${until || 'now'}. ${!s.count ? 'Nobody opened it yet' : s.count === 1 ? 'Opened once' : `Opened ${s.count} times`}${s.most ? `, of ${s.most} at most` : ''}.`]
    if (s?.silent) return ['open', 'Not known', 'The server did not answer. Try again later.']
    let word = 'Not checked'
    if (s?.worked && s.worked <= now) {
        const then = new Date(s.worked)
        word = then.toDateString() === new Date(now).toDateString()
            ? `Worked today at ${then.toLocaleTimeString('en-GB', { timeStyle: 'short' })}`
            : `Worked on ${time(s.worked)}`
    }
    return ['open', word, until ? `It should work ${until}${e.most ? `, or until it was opened ${e.most === 1 ? 'once' : `${e.most} times`}` : ''}.` : 'We do not know its end date here. Check if it still works.']
}
/** The last time each file was seen to work, as /sent/ keeps it in this persona in this browser (#1046), for every page that lists them: so the user area and
 *  What you sent say the same (cl-1.send.qa). Only times that can be right: a whole number, not in the future, not before the file was made. */
export const CHECKS = 'send.sgit.ai.sent-checks.v1'
export function checked(store, entries = [], now = Date.now()) {
    const made = new Map(entries.map(e => [e.id, Date.parse(e.created)])), out = new Map()
    try { for (const [id, worked] of JSON.parse(store?.getItem(CHECKS)) ?? []) if (Number.isSafeInteger(worked) && worked > 0 && worked <= now && !(worked < made.get(id))) out.set(id, { worked }) } catch { /* nothing remembered */ }
    return out
}
const GROUP = { stopped: 'stopped', ended: 'ended', gone: 'ended', works: 'works', open: 'works' }

export function rows(entries, { told = new Map(), now = Date.now(), people = e => (forKey(e) ? [forKey(e)] : []) } = {}) {
    const list = [...entries].sort((a, b) => a.created < b.created ? 1 : a.created > b.created ? -1 : a.id < b.id ? 1 : -1), same = new Map()
    for (const e of list) { const k = `${nameOf(e)}\u0000${time(e.created)}`; (same.get(k) ?? same.set(k, []).get(k)).push(e) }          // two with the same name in the same minute are counted, the oldest first (issue 458)
    return list.map(e => {
        const name = nameOf(e), t = time(e.created), twins = same.get(`${name}\u0000${t}`).slice().reverse(), [state, word, says] = stateOf(e, told.get(e.id), now), who = people(e)
        return { e, id: e.id, name, at: twins.length > 1 ? `${t}, number ${twins.indexOf(e) + 1} of ${twins.length}` : t, state, word, says, alive: GROUP[state] === 'works', group: GROUP[state], people: who, find: fold([name, ...who].join(' ')) }
    })
}

export function matching(list, { text = '', show = 'all' } = {}) {
    const words = fold(text).split(/\s+/).filter(Boolean)
    return list.filter(r => (show === 'all' || r.group === show) && words.every(w => r.find.includes(w)))
}

export const counts = list => list.reduce((n, r) => { n.all++; n[r.group]++; return n }, { all: 0, works: 0, ended: 0, stopped: 0 })
