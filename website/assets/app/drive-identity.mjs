/* drive-identity.mjs: an identity kept in the person's Google Drive, brought in step with this browser (Issues__Send #605 piece E). Off on the site until
 * the trial on two devices (/admin/drive-check/) is done. The file in Drive is a stranger's text: anyone it is shared with can change it, so it goes
 * through read() whole before anything is done with it, and so does what is written back (cl-1.security.semgrep).
 *
 *   sync({ send, google, mine, fileId, revision }) -> { file, revision }: read Drive's copy, check it, merge it with mine (drive-merge.mjs), check the
 *   result, and write it only if Drive's copy is still the one that was read; else read and merge again, three times at most. A refused file is
 *   never written over: the error says why, and this browser keeps its own copy. */
import { read, asText, parsed } from './identity-file.mjs'
import { merge, fuller } from './drive-merge.mjs'

/** Is something new in it? A file that says the same is not written again, so that no device makes a new version for nothing. */
const inOrder = x => Array.isArray(x) ? x.map(inOrder) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, inOrder(x[k])])) : x, text = x => JSON.stringify(inOrder(x))
const same = (a, b) => { const plain = f => JSON.stringify([text(f.identity), ...['contacts', 'sent', 'other', 'removed'].map(l => (f[l] ?? []).map(text).sort())]); return plain(a) === plain(b) }
/** Does this browser have a key, or a half of one (the key that signs, the card), that Drive's file lacks? Then it is written, also when nothing else is new. Another card for the same key is no reason: two devices would write over each other for ever. */
const brings = (mine, theirs) => (mine.keys ?? []).some(k => { const t = (theirs.keys ?? []).find(x => x.fingerprint === k.fingerprint); return !t || k.sign && !t.sign || k.card && !t.card })
export async function sync({ send, google, mine, fileId, tries = 3, theirName = false }) {
    for (let i = 0; i < tries; i++) {
        const { text, revision } = await google.readIdentity(fileId), empty = !text.trim()          // empty: a first upload that failed, and its delete too (security round 251): not made yet
        if (!empty) await read({ send, text })                        // refused whole: nothing is merged or written
        const theirs = empty ? null : await parsed(text), both = empty ? mine : merge(mine, theirs, { theirName }); if (theirs && same(both, theirs) && !brings(mine, theirs)) return { file: both, revision }
        const out = await asText(both)
        await read({ send, text: out })                               // never write what the reader would refuse
        try { return { file: both, revision: await google.writeIdentity(fileId, out, revision) } }
        catch (e) { if (e.why !== 'changed' || i === tries - 1) throw e }
    }
}
/** The first time: the file of this identity, read back by its reader, then put in Drive. Gives { fileId, revision }. */
export async function keepInDrive({ send, google, mine, name }) {
    const out = await asText(mine); await read({ send, text: out })
    return google.createIdentity(out, { name })
}
/** When the keys differ (EKEYS), what the person chose: this browser's identity written over Drive's, read back by its reader first, and only on the
 *  revision that was read. The other choice, Drive's as another identity of this browser, is the way in of piece F (identity-store.mjs keepNew). */
export async function overwrite({ send, google, mine, fileId }) {
    if (!mine.keys?.length) throw Object.assign(new Error('This persona has no key yet, so it is not written over the one in your Google Drive. Nothing was changed.'), { code: 'ENOKEYS' })          // the one there may hold the only copy of its key
    const { text, revision } = await google.readIdentity(fileId), theirs = await read({ send, text }).then(() => parsed(text), () => null)          // one that cannot be read gives nothing, and is written over as before
    const out = await asText(theirs ? { ...mine, keys: fuller(mine, theirs) } : mine); await read({ send, text: out })
    return { file: mine, revision: await google.writeIdentity(fileId, out, revision) }
}
