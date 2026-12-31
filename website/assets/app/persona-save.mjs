/* persona-save.mjs: the file of a persona (#605 piece F), saved by the person, with all its keys but a key from before that came in (#843 B: that one stays
 * in this browser only, and the page says so). It is read back by its own reader before it is saved: a file that the reader would refuse is never saved,
 * and an entry is left out only when the person says so. /login/ and Keys (after a first key, where the backup of a key was offered before) use it.
 * Gives true when the file was saved: then the key would outlive this browser, and that is the badge "Key holder" (cl-1.send.conductor, 30 Dec 2026). */
import { status, saveAs, sure } from './ui.js'
import { keysIn, contactsIn, tellParts } from './identity-store.mjs'
import { current, RING, SAVED_AT } from './accounts.mjs'

/** The keys of this persona, whole, for a file or a copy in Google Drive: with the key that signs and the card. "Start" makes only the half that encrypts, and the rest came with the
 *  first card that was given out; a file saved before that brought back another card, with another number than the one that people had compared. So the rest is made before the file is written. */
export async function wholeKeys(send, db) {
    const keys = await keysIn(db), half = k => !k.until && !k.before && !(k.signingKey && k.card)
    if (!keys.some(half)) return keys
    await (await import('./swap.js')).mine(send); return keysIn(db)          // a fault here stops the saving: no file is better than half a one that says it is whole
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
        const at = new Date().toISOString(); try { account.storage.setItem(SAVED_AT, at) } catch { /* no storage: the page just does not say it later */ }          // only that a file was saved from here, and when: never where, nor whether it still exists (#1031)
        try { const { myKeys } = await import('./keystore.js'); for (const f of file.keys) { const k = await myKeys.get(f.fingerprint); if (k) await myKeys.put({ ...k, filed: at }) } } catch { /* then Keys says only that a file was saved */ }          // which keys that file held: on each key's own entry, never as fingerprints in other storage
        saveAs(new TextEncoder().encode(text), `send-identity-${(account.name || 'identity').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'identity'}-${file.made.slice(0, 10)}.txt`, 'text/plain')          // no secret and no fingerprint in the name (security)
        status(place, 'Saved. Whoever has this file is you: keep it to yourself.', 'ok'); if (keys.some(k => k.before)) place.append(' ', 'Your key from before is not in it: it stays in this browser only.')          // #843 B: never in a file (security)
        return true
    } catch (e) { status(place, `It could not be saved: ${e.message}`, 'error'); return false }
}
