/* identity-store.mjs: the stores of keystore.js and of accounts.mjs, read and written without keystore.js (it belongs to the pages that load the API, and
 * it would make a database by a look), for /login/ and /login/drive/. Taking an identity in, from a file (piece F) or from Google Drive (piece E), is here
 * once: always a new identity, never merged, all or nothing, read back before it is said to be done. What passes between the two pages goes by these
 * stores of this browser, never by an address. */
import { list, current, start as startAccount, end, setDrive, RING, REMOVED } from './accounts.mjs'

/** The heading of the way to Google Drive on the first page of an identity. /login/drive/ sends people to it by these words, so they stand here once. */
export const TO_DRIVE = 'Keep it in my Google Drive'
export const OLD = 'send.sgit.ai.keys', STORES = ['mine', 'contacts']
export const ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
export const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error) })
export async function db(name, make = false) {
    if (!make && !(await indexedDB.databases?.().then(l => l.some(d => d.name === name), () => true) ?? true)) return null
    return new Promise(ok => { const r = indexedDB.open(name, 2); r.onupgradeneeded = () => { if (!make) return r.transaction.abort(); for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'fingerprint' }) }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result) }; r.onerror = () => ok(null) })
}
export async function keysIn(name) { const d = name && await db(name); if (!d) return []; try { return d.objectStoreNames.contains('mine') ? await ask(d.transaction('mine').objectStore('mine').getAll()) : [] } finally { d.close() } }
export async function contactsIn(name) { const d = name && await db(name); if (!d) return []; try { return d.objectStoreNames.contains('contacts') ? await ask(d.transaction('contacts').objectStore('contacts').getAll()) : [] } finally { d.close() } }
/** Where a key of this browser is already, by its fingerprint: the name of an identity, or null. */
export async function alreadyHere(prints) {
    if (!prints.length) return null
    for (const [name, where] of [...list().filter(a => a.ends !== 'tab').map(a => [`send.sgit.ai.keys.${a.id}`, `the identity ${a.name || 'without a name'}`]), [OLD, 'what it kept outside of an identity']])
        if ((await keysIn(name)).some(k => prints.includes(k.fingerprint))) return where
    return null
}

/** What read() gave (identity-file.mjs), kept as a new identity of this browser; drive: { fileId, revision } of its file in Google Drive, or null. Gives
 *  the new account, or throws when it could not be kept whole, and then nothing of it stays. */
/** What came in with an identity, for "... is here": its name, which no translation changes, and each number by itself (#581). */
const count = (n, one, more) => n === 1 ? one : more(n)
export const whatCame = got => [count(got.keys.length, '1 key', n => `${n} keys`), ', ', count(got.contacts.length, '1 contact', n => `${n} contacts`), ', ', count(got.sent.length, '1 file sent', n => `${n} files sent`), '. ']
/** A line made of parts, in the place that says how it goes. A name in it is { name }. */
export function tellParts(el, parts) { el.replaceChildren(...parts.map(p => p.name === undefined ? p : Object.assign(document.createElement('span'), { translate: false, textContent: p.name }))) }
export async function keepNew(got, { drive = null } = {}) {
    const a = startAccount(got.identity.ends, { name: got.identity.name })
    try {
        const d = await db(current().keys, true)
        try {
            const t = d.transaction(STORES, 'readwrite'); for (const k of got.keys) t.objectStore('mine').put(k); for (const c of got.contacts) t.objectStore('contacts').put(c); await done(t)
            const [m, c] = await Promise.all(STORES.map(n => ask(d.transaction(n).objectStore(n).count())))
            if (m !== got.keys.length || c !== got.contacts.length) throw new Error('read back')
        } finally { d.close() }
        const entries = [...got.sent, ...got.other]; current().storage.setItem(RING, JSON.stringify({ version: 1, entries }))
        if (JSON.parse(current().storage.getItem(RING))?.entries?.length !== entries.length) throw new Error('read back')
        if (drive) { current().storage.setItem(REMOVED, JSON.stringify(got.removed)); setDrive(a.id, drive) }
        return a
    } catch { end(a.id); throw new Error('It could not be kept whole in this browser, so nothing was kept.') }
}
