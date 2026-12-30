/* app/drive-identity.mjs, with its comments: website/assets/app/drive-identity.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { read, asText, parsed } from './identity-file.mjs'
import { merge } from './drive-merge.mjs'

const inOrder = x => Array.isArray(x) ? x.map(inOrder) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, inOrder(x[k])])) : x, text = x => JSON.stringify(inOrder(x))
const same = (a, b) => { const plain = f => JSON.stringify([text(f.identity), ...['contacts', 'sent', 'other', 'removed'].map(l => (f[l] ?? []).map(text).sort())]); return plain(a) === plain(b) }
export async function sync({ send, google, mine, fileId, tries = 3, theirName = false }) {
    for (let i = 0; i < tries; i++) {
        const { text, revision } = await google.readIdentity(fileId), empty = !text.trim()          // empty: a first upload that failed, and its delete too (security round 251): not made yet
        if (!empty) await read({ send, text })                        // refused whole: nothing is merged or written
        const theirs = empty ? null : await parsed(text), both = empty ? mine : merge(mine, theirs, { theirName }); if (theirs && same(both, theirs)) return { file: both, revision }
        const out = await asText(both)
        await read({ send, text: out })                               // never write what the reader would refuse
        try { return { file: both, revision: await google.writeIdentity(fileId, out, revision) } }
        catch (e) { if (e.why !== 'changed' || i === tries - 1) throw e }
    }
}
export async function keepInDrive({ send, google, mine, name }) {
    const out = await asText(mine); await read({ send, text: out })
    return google.createIdentity(out, { name })
}
export async function overwrite({ send, google, mine, fileId }) {
    const { revision } = await google.readIdentity(fileId), out = await asText(mine); await read({ send, text: out })
    return { file: mine, revision: await google.writeIdentity(fileId, out, revision) }
}
