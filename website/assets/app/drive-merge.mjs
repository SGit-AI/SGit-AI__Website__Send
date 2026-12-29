/* drive-merge.mjs: two copies of one identity file, made on two devices, as one (Issues__Send #605 piece E, with cl-1.security.semgrep's conditions).
 * It works on the file as JSON (identity-file.mjs write()), and knows no key: what it gives is read() whole before anything is kept or written.
 *
 *   merge(mine, theirs, { now }) -> one file. Contacts by fingerprint, what was sent and the other entries by id: the union of both. A removal travels as a
 *                                   marker { list, id, at } and wins over an add that is not newer than it, so a removed contact does not come back.
 *                                   A time that is more than a day ahead of this device comes from a wrong clock, or from somebody who wants it to win for ever: it is cut to now.
 *                                   Keys are never merged: if the two hold other keys, it throws EKEYS, and the page stops and asks. */
export class MergeError extends Error { constructor(code, message) { super(message); this.name = 'MergeError'; this.code = code } }
const LISTS = { contacts: c => c.fingerprint, sent: e => e.id, other: e => e.id }
const time = x => { const t = Date.parse(x ?? ''); return Number.isNaN(t) ? -Infinity : t }          // an entry with no time is older than any removal

export function merge(mine, theirs, { now = Date.now() } = {}) {
    const prints = f => (f.keys ?? []).map(k => k.fingerprint).sort().join(' ')
    if (prints(mine) !== prints(theirs)) throw new MergeError('EKEYS', 'This persona holds other keys in your Google Drive than in this browser. Nothing was changed: choose which one to keep.')
    const cut = (x, field) => time(x[field]) > now + 86400e3 ? { ...x, [field]: new Date(now).toISOString() } : x
    const marks = new Map()
    for (const r of [...(mine.removed ?? []), ...(theirs.removed ?? [])].map(r => cut(r, 'at'))) { const k = r.list + '\n' + r.id, was = marks.get(k); if (!was || time(r.at) > time(was.at)) marks.set(k, { list: r.list, id: r.id, at: r.at }) }
    const out = { ...mine, made: new Date(now).toISOString(), removed: [...marks.values()] }
    for (const [list, keyOf] of Object.entries(LISTS)) {
        const all = new Map()
        // Mine last: on the same entry, this browser's copy, unless theirs was compared and mine not. So the file can mark a contact as compared: that is
        // acceptable only because whoever can write the file holds this identity's keys already (security round 250). No change may trust the file more.
        for (const e of [...(theirs[list] ?? []), ...(mine[list] ?? [])].map(e => cut(e, 'created'))) {
            const k = keyOf(e), was = all.get(k)
            all.set(k, was && list === 'contacts' && was.compared && !e.compared ? { ...e, compared: was.compared, comparedCard: was.comparedCard ?? e.comparedCard ?? null } : e)
        }
        out[list] = [...all.values()].filter(e => { const m = marks.get(list + '\n' + keyOf(e)); return !m || time(e.created) > time(m.at) })
    }
    return out
}
