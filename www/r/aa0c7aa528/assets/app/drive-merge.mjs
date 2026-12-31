/* app/drive-merge.mjs, with its comments: website/assets/app/drive-merge.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export class MergeError extends Error { constructor(code, message) { super(message); this.name = 'MergeError'; this.code = code } }
const LISTS = { contacts: c => c.fingerprint, sent: e => e.id, other: e => e.id }

export const fuller = (mine, theirs) => (mine.keys ?? []).map(k => { const t = (theirs.keys ?? []).find(x => x.fingerprint === k.fingerprint); return !t?.sign ? k : !(k.card && k.sign) && t.card ? { ...k, sign: t.sign, card: t.card } : !k.sign ? { ...k, sign: t.sign } : k })

export function merge(mine, theirs, { now = Date.now(), theirName = false } = {}) {
    const prints = f => (f.keys ?? []).map(k => k.fingerprint).sort().join(' ')
    if (prints(mine) !== prints(theirs) && prints(theirs)) throw new MergeError('EKEYS', 'This persona holds other keys in your Google Drive than in this browser. Nothing was changed: choose which one to keep.')
    const marks = new Map(), name = (list, id, was) => JSON.stringify([list, id, list === 'contacts' ? was ?? null : null])
    for (const r of [...(theirs.removed ?? []), ...(mine.removed ?? [])]) marks.set(name(r.list, r.id, r.was), r)
    const gone = (list, id, e) => marks.has(name(list, id, null)) || list === 'contacts' && marks.has(name(list, id, e.created))
    const out = { ...mine, keys: fuller(mine, theirs), ...theirName && theirs.identity && { identity: theirs.identity }, made: new Date(now).toISOString(), removed: [...marks.values()] }
    for (const [list, keyOf] of Object.entries(LISTS)) {
        const all = new Map()
        for (const e of [...(theirs[list] ?? []), ...(mine[list] ?? [])]) {
            const k = keyOf(e), was = all.get(k); if (gone(list, k, e)) continue
            const both = was && list === 'contacts' ? { ...e, ...(was.compared && !e.compared && { compared: was.compared, comparedCard: was.comparedCard ?? e.comparedCard ?? null }), created: [was.created, e.created].filter(Boolean).sort()[0] ?? e.created } : e
            all.set(k, both)
        }
        out[list] = [...all.values()]
    }
    return out
}
