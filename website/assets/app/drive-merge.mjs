/* drive-merge.mjs: two copies of one identity file, made on two devices, as one (Issues__Send #605 piece E, with cl-1.security.semgrep's conditions).
 * It works on the file as JSON (identity-file.mjs write()), and knows no key: what it gives is read() whole before anything is kept or written.
 *
 *   merge(mine, theirs, { now }) -> one file. Contacts by fingerprint, what was sent and the other entries by id: the union of both. A removal travels as a
 *                                   marker { list, id, at, was }. No clock decides: two devices do not agree on the time.
 *                                   What was sent, and the other entries, have an id that is never used again: removed is removed, for good.
 *                                   A contact can be added again. So its marker names the one that it removed, by the value of its "created" (was), and only a contact with another value stays.
 *                                   A marker for a contact that names none removes each one. Keys are never merged: if the two hold other keys, it throws EKEYS, and the page stops and asks.
 *                                   A file with no key at all is no other persona: "Continue with Google" made such files until v0.2.74 (#848), and the key of this browser goes into it. */
export class MergeError extends Error { constructor(code, message) { super(message); this.name = 'MergeError'; this.code = code } }
const LISTS = { contacts: c => c.fingerprint, sent: e => e.id, other: e => e.id }

/** The keys that go to Drive, which never have less of a key than what lies there. For the same key: with no card here, the card of Drive and the key that signed it, for only a card that somebody was given is compared;
 *  and the key that signs of Drive, when there is none here. A card that is here with the key that signed it stays. A browser that took a persona until v0.2.75 can hold half a key, and its next step took the other half out of Drive (cl-1.send.qa). */
export const fuller = (mine, theirs) => (mine.keys ?? []).map(k => { const t = (theirs.keys ?? []).find(x => x.fingerprint === k.fingerprint); return !t?.sign ? k : !(k.card && k.sign) && t.card ? { ...k, sign: t.sign, card: t.card } : !k.sign ? { ...k, sign: t.sign } : k })

export function merge(mine, theirs, { now = Date.now(), theirName = false } = {}) {          // theirName: the name and the look were not changed here, so Drive's stay (#866 step 2)
    const prints = f => (f.keys ?? []).map(k => k.fingerprint).sort().join(' ')
    if (prints(mine) !== prints(theirs) && prints(theirs)) throw new MergeError('EKEYS', 'This persona holds other keys in your Google Drive than in this browser. Nothing was changed: choose which one to keep.')
    const marks = new Map(), name = (list, id, was) => JSON.stringify([list, id, list === 'contacts' ? was ?? null : null])
    for (const r of [...(theirs.removed ?? []), ...(mine.removed ?? [])]) marks.set(name(r.list, r.id, r.was), r)
    const gone = (list, id, e) => marks.has(name(list, id, null)) || list === 'contacts' && marks.has(name(list, id, e.created))
    const out = { ...mine, keys: fuller(mine, theirs), ...theirName && theirs.identity && { identity: theirs.identity }, made: new Date(now).toISOString(), removed: [...marks.values()] }
    for (const [list, keyOf] of Object.entries(LISTS)) {
        const all = new Map()
        // Mine last: on the same entry, this browser's copy, unless theirs was compared and mine not. So the file can mark a contact as compared: that is
        // acceptable only because whoever can write the file holds this identity's keys already (security round 250). No change may trust the file more.
        // The same contact added on both devices by itself: both take one "created", the smaller text, so that a later removal names the same one on both.
        for (const e of [...(theirs[list] ?? []), ...(mine[list] ?? [])]) {
            const k = keyOf(e), was = all.get(k); if (gone(list, k, e)) continue
            const both = was && list === 'contacts' ? { ...e, ...(was.compared && !e.compared && { compared: was.compared, comparedCard: was.comparedCard ?? e.comparedCard ?? null }), created: [was.created, e.created].filter(Boolean).sort()[0] ?? e.created } : e
            all.set(k, both)
        }
        out[list] = [...all.values()]
    }
    return out
}
