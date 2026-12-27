/* app/drive-merge.mjs, with its comments: website/assets/app/drive-merge.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export class MergeError extends Error { constructor(code, message) { super(message); this.name = 'MergeError'; this.code = code } }
const LISTS = { contacts: c => c.fingerprint, sent: e => e.id, other: e => e.id }
const time = x => { const t = Date.parse(x ?? ''); return Number.isNaN(t) ? -Infinity : t }          // an entry with no time is older than any removal

export function merge(mine, theirs, { now = Date.now() } = {}) {
    const prints = f => (f.keys ?? []).map(k => k.fingerprint).sort().join(' ')
    if (prints(mine) !== prints(theirs)) throw new MergeError('EKEYS', 'This identity holds other keys in your Google Drive than in this browser. Nothing was changed: choose which one to keep.')
    const marks = new Map()
    for (const r of [...(mine.removed ?? []), ...(theirs.removed ?? [])]) { const k = r.list + '\n' + r.id, was = marks.get(k); if (!was || time(r.at) > time(was.at)) marks.set(k, { list: r.list, id: r.id, at: r.at }) }
    const out = { ...mine, made: new Date(now).toISOString(), removed: [...marks.values()] }
    for (const [list, keyOf] of Object.entries(LISTS)) {
        const all = new Map()
        for (const e of [...(theirs[list] ?? []), ...(mine[list] ?? [])]) {          // mine last: on the same entry, this browser's copy, unless theirs was compared and mine not
            const k = keyOf(e), was = all.get(k)
            all.set(k, was && list === 'contacts' && was.compared && !e.compared ? { ...e, compared: was.compared, comparedCard: was.comparedCard ?? e.comparedCard ?? null } : e)
        }
        out[list] = [...all.values()].filter(e => { const m = marks.get(list + '\n' + keyOf(e)); return !m || time(e.created) > time(m.at) })
    }
    return out
}
