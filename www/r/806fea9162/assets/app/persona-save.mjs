/* app/persona-save.mjs, with its comments: website/assets/app/persona-save.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { status, saveAs, sure } from './ui.js'
import { keysIn, contactsIn, tellParts } from './identity-store.mjs'
import { current, RING, SAVED_AT } from './accounts.mjs'

export async function wholeKeys(send, db) {
    const keys = await keysIn(db), half = k => !k.until && !k.before && !(k.signingKey && k.card)
    if (!keys.some(half)) return keys
    await (await import('./swap.js')).mine(send); return keysIn(db)
}

export async function saveFile(place) {
    try {
        const account = current(), [{ loadApi }, F] = await Promise.all([import('./api.js'), import('./identity-file.mjs')]), send = await loadApi()
        let ring = { entries: [] }; try { ring = JSON.parse(account.storage.getItem(RING)) ?? ring } catch { /* nothing */ }
        const keys = await wholeKeys(send, account.keys), file = await F.write({ send, account, keys, contacts: await contactsIn(account.keys).catch(() => []), ring })
        let text = await F.asText(file)
        for (;;) {
            try { await F.read({ send, text }); break } catch (e) {
                const one = e.at && e.at.list !== 'keys' ? file[e.at.list][e.at.index] : null, why = e.message.replace(/ Nothing was kept\.$/, '')
                const name = one && (one.label || one.name || one.id || `entry ${e.at.index + 1}`)
                if (!one || !sure(`${why} It is ${name}. Leave it out of the file, and save the rest?`)) { status(place, '', 'error'); tellParts(place, one ? ['Not saved:', ' ', { name }, ' ', 'cannot go into the file.', ' ', why] : ['Not saved.', ' ', why]); return false }
                file[e.at.list].splice(e.at.index, 1); text = await F.asText(file)
            }
        }
        const at = new Date().toISOString(); try { account.storage.setItem(SAVED_AT, at) } catch { /* no storage: the page just does not say it later */ }
        try { const { myKeys } = await import('./keystore.js'); for (const f of file.keys) { const k = await myKeys.get(f.fingerprint); if (k) await myKeys.put({ ...k, filed: at }) } } catch { /* then Keys says only that a file was saved */ }
        saveAs(new TextEncoder().encode(text), `send-identity-${(account.name || 'identity').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'identity'}-${file.made.slice(0, 10)}.txt`, 'text/plain')          // no secret and no fingerprint in the name (security)
        status(place, 'Saved. Whoever has this file is you: keep it to yourself.', 'ok'); if (keys.some(k => k.before)) place.append(' ', 'Your key from before is not in it: it stays in this browser only.')
        return true
    } catch (e) { status(place, `It could not be saved: ${e.message}`, 'error'); return false }
}
