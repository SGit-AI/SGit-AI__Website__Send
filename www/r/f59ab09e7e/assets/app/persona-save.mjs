/* app/persona-save.mjs, with its comments: website/assets/app/persona-save.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { status, saveAs, sure } from './ui.js'
import { keysIn, contactsIn, tellParts, db, ask, done } from './identity-store.mjs'
import { current, RING, SAVED_AT } from './accounts.mjs'

const half = k => !k.until && !k.before && !(k.signingKey && k.card)
export async function wholeKeys(send, name) {
    const lack = (await keysIn(name)).filter(half); if (!lack.length) return keysIn(name)
    const { makeWhole } = await import('./swap.js'); for (const k of lack) await makeWhole(send, k.fingerprint)
    const now = await keysIn(name); if (now.some(half)) throw new Error('The key of this persona could not be made whole, so nothing was saved.'); return now
}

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
        const account = current(), [api, store, F] = await Promise.all([import('./api.js'), import('./keystore.js'), import('./identity-file.mjs')]); await api.rebind(); store.reopen(); const send = await api.loadApi()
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
        const at = new Date().toISOString(); if (held) try { account.storage.setItem(SAVED_AT, at) } catch { /* no storage: the page just does not say it later */ }
        try { const { myKeys } = await import('./keystore.js'); for (const f of file.keys) { const k = await myKeys.get(f.fingerprint); if (k) await myKeys.put({ ...k, filed: at }) } } catch { /* then Keys says only that a file was saved */ }
        saveAs(new TextEncoder().encode(text), `send-identity-${(account.name || 'identity').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'identity'}-${file.made.slice(0, 10)}.txt`, 'text/plain')          // no secret and no fingerprint in the name (security)
        if (!held) { status(place, 'This file has no key in it, only your contacts and what you sent. Your key from before stays in this browser only.', 'error'); return false }
        status(place, 'Saved. Whoever has this file is you: keep it to yourself.', 'ok'); if (before) place.append(' ', 'Your key from before is not in it: it stays in this browser only.')
        return true
    } catch (e) { status(place, `It could not be saved: ${e.message}`, 'error'); return false }
}
