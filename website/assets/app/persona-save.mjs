/* persona-save.mjs: the file of a persona (#605 piece F), saved by the person, with all its keys but a key from before that came in (#843 B: that one stays
 * in this browser only, and the page says so). It is read back by its own reader before it is saved: a file that the reader would refuse is never saved,
 * and an entry is left out only when the person says so. /login/ and Keys (after a first key, where the backup of a key was offered before) use it.
 * A file with no key in it is never called saved as if it held one: a persona with no key at all gets its first key here, as on Keys, and one whose only key is from before is told what the file lacks.
 * Gives true when the file was saved with a key in it: then the key would outlive this browser, and that is the badge "Key holder" (cl-1.send.conductor, 30 Dec 2026). */
import { status, saveAs, sure } from './ui.js'
import { keysIn, contactsIn, tellParts, db, ask, done } from './identity-store.mjs'
import { current, RING, SAVED_AT } from './accounts.mjs'

/** The keys of this persona, whole, for a file or a copy in Google Drive: with the key that signs and the card. "Start" makes only the half that encrypts, and the rest came with the
 *  first card that was given out; a file saved before that brought back another card, with another number than the one that people had compared. So the rest is made before the file is written. */
const half = k => !k.until && !k.before && !(k.signingKey && k.card)
export async function wholeKeys(send, name) {
    const lack = (await keysIn(name)).filter(half); if (!lack.length) return keysIn(name)
    const { makeWhole } = await import('./swap.js'); for (const k of lack) await makeWhole(send, k.fingerprint)          // each one by itself, and not the one that is given out now: that can be a key from before, and then the persona's own stayed half (cl-1.send.drive)
    const now = await keysIn(name); if (now.some(half)) throw new Error('The key of this persona could not be made whole, so nothing was saved.'); return now          // no file is better than one that lacks a half
}

/** The same for a persona that is in Google Drive too: the half that is missing here comes from there first, and is made only when Drive has none. Else a device that took a half copy would make a second card, although
 *  the right one lies in Drive. theirs: the keys that read() of identity-file.mjs gave, checked there. Only for the same key, only what is missing, and never over a key that signs or a card that is here. */
export async function completeKeys(send, name, theirs = []) {
    const full = new Map(theirs.filter(k => k.signingKey && k.signingPublic && k.card).map(k => [k.fingerprint, k])), lacks = k => half(k) && !k.signingKey && !k.card && full.has(k.fingerprint)
    if ((await keysIn(name)).some(lacks)) {
        const d = await db(name); if (!d) throw new Error('The keys of this persona cannot be read.')
        try { const t = d.transaction('mine', 'readwrite'), s = t.objectStore('mine'); for (const k of await ask(s.getAll())) if (lacks(k)) { const { filed: _, ...was } = k, { signingKey, signingPublic, card, name: said } = full.get(k.fingerprint); s.put({ ...was, signingKey, signingPublic, card, name: said }) } await done(t) } finally { d.close() }
    }
    return wholeKeys(send, name)
}

export async function saveFile(place) {
    try {
        const account = current(), [api, store, F] = await Promise.all([import('./api.js'), import('./keystore.js'), import('./identity-file.mjs')]); await api.rebind(); store.reopen(); const send = await api.loadApi()          // the page can have been open since before this persona
        if (!(await keysIn(account.keys)).some(k => !k.until)) await (await import('./mykey.js')).firstKey(send)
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
        const held = file.keys.length > 0, before = keys.some(k => k.before); if (!held && !before) throw new Error('the key of this persona is not in the file.')
        const at = new Date().toISOString(); if (held) try { account.storage.setItem(SAVED_AT, at) } catch { /* no storage: the page just does not say it later */ }          // only that a file was saved from here, and when: never where, nor whether it still exists (#1031)
        try { const { myKeys } = await import('./keystore.js'); for (const f of file.keys) { const k = await myKeys.get(f.fingerprint); if (k) await myKeys.put({ ...k, filed: at }) } } catch { /* then Keys says only that a file was saved */ }          // which keys that file held: on each key's own entry, never as fingerprints in other storage
        saveAs(new TextEncoder().encode(text), `send-identity-${(account.name || 'identity').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'identity'}-${file.made.slice(0, 10)}.txt`, 'text/plain')          // no secret and no fingerprint in the name (security)
        if (!held) { status(place, 'This file has no key in it, only your contacts and what you sent. Your key from before stays in this browser only.', 'error'); return false }
        status(place, 'Saved. Whoever has this file is you: keep it to yourself.', 'ok'); if (before) place.append(' ', 'Your key from before is not in it: it stays in this browser only.')          // #843 B: never in a file (security)
        return true
    } catch (e) { status(place, `It could not be saved: ${e.message}`, 'error'); return false }
}
