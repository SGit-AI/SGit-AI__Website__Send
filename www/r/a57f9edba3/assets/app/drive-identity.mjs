/* app/drive-identity.mjs, with its comments: website/assets/app/drive-identity.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { read, asText, parsed } from './identity-file.mjs'
import { merge, fuller } from './drive-merge.mjs'

const inOrder = x => Array.isArray(x) ? x.map(inOrder) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, inOrder(x[k])])) : x, text = x => JSON.stringify(inOrder(x))
const same = (a, b) => { const plain = f => JSON.stringify([text(f.identity), ...['contacts', 'sent', 'other', 'removed'].map(l => (f[l] ?? []).map(text).sort())]); return plain(a) === plain(b) }
const brings = (mine, theirs) => (mine.keys ?? []).some(k => { const t = (theirs.keys ?? []).find(x => x.fingerprint === k.fingerprint); return !t || k.sign && !t.sign || k.card && !t.card })
export async function sync({ send, google, mine, fileId, tries = 3, theirName = false }) {
    for (let i = 0; i < tries; i++) {
        const { text, revision } = await google.readIdentity(fileId), empty = !text.trim()
        if (!empty) await read({ send, text })
        const theirs = empty ? null : await parsed(text), both = empty ? mine : merge(mine, theirs, { theirName }); if (theirs && same(both, theirs) && !brings(mine, theirs)) return { file: both, revision }
        const out = await asText(both)
        await read({ send, text: out })
        try { return { file: both, revision: await google.writeIdentity(fileId, out, revision) } }
        catch (e) { if (e.why !== 'changed' || i === tries - 1) throw e }
    }
}
export async function keepInDrive({ send, google, mine, name }) {
    const out = await asText(mine); await read({ send, text: out })
    return google.createIdentity(out, { name })
}
export async function overwrite({ send, google, mine, fileId }) {
    if (!mine.keys?.length) throw Object.assign(new Error('This persona has no key yet, so it is not written over the one in your Google Drive. Nothing was changed.'), { code: 'ENOKEYS' })
    const { text, revision } = await google.readIdentity(fileId), theirs = await read({ send, text }).then(() => parsed(text), () => null)
    const out = await asText(theirs ? { ...mine, keys: fuller(mine, theirs) } : mine); await read({ send, text: out })
    return { file: mine, revision: await google.writeIdentity(fileId, out, revision) }
}
