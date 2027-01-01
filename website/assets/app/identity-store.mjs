/* identity-store.mjs: the stores of keystore.js and of accounts.mjs, read and written without keystore.js (it belongs to the pages that load the API, and
 * it would make a database by a look), for /login/ and /login/drive/. Taking an identity in, from a file (piece F) or from Google Drive (piece E), is here
 * once: always a new identity, never merged, all or nothing, read back before it is said to be done. What passes between the two pages goes by these
 * stores of this browser, never by an address. */
import { list, current, start as startAccount, tabBefore, use, end, setDrive, filesDb, RING, REMOVED } from './accounts.mjs'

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
/** How many keys of its own a store holds, without reading them: a count, so that no private part comes into the page for it (security, 30 Dec). */
export async function keysCount(name) { const d = name && await db(name); if (!d) return 0; try { return d.objectStoreNames.contains('mine') ? await ask(d.transaction('mine').objectStore('mine').count()) : 0 } finally { d.close() } }

/** Does this persona keep files in this browser, also in the bin? Counted, and not read; and no empty database is made by asking. What cannot be asked counts as yes, because the answer decides if a press deletes. */
export async function hasFiles(id) {
    const name = filesDb(id); if (!(await indexedDB.databases?.().then(l => l.some(d => d.name === name), () => true) ?? true)) return false
    return new Promise(ok => {
        let none = false; const r = indexedDB.open(name); r.onupgradeneeded = () => { none = true; r.transaction.abort() }; r.onblocked = () => ok(true); r.onerror = () => ok(!none)
        r.onsuccess = async () => { const d = r.result; d.onversionchange = () => d.close(); try { ok(d.objectStoreNames.contains('entries') && await ask(d.transaction('entries').objectStore('entries').count()) > 0) } catch { ok(true) } finally { d.close() } }
    })
}

/** Whether a store holds the private key of this fingerprint: counted too, and not read. */
export async function holdsKey(name, print) { const d = name && await db(name); if (!d) return false; try { return d.objectStoreNames.contains('mine') && await ask(d.transaction('mine').objectStore('mine').count(print)) > 0 } finally { d.close() } }

/** One tab at a time moves a key, writes the first key of a persona (mykey.js), or ends a persona after a fault. Nothing in it waits for the network. A tab of an older version does not know it: so each look is at the store itself, and in doubt all stays. */
export const inOneTab = f => navigator.locks ? navigator.locks.request('send.sgit.ai.move', f) : f()
/** After a fault, a persona that was started at the same press goes again, but only when its store holds no key at this moment: another tab can have made one in it, or moved the key from before into it, and that can be the only one
 *  (cl-2.security.semgrep). but: the prints that this press itself put there, from a file, which has them still. Counted and ended in one step of the store, so that nothing comes in between. A store that is there and cannot be read: the persona stays.
 *  Gives true when it went. Every path that ends a persona without the person asking for it goes through here. */
export const endEmpty = (id, but = []) => inOneTab(() => ending(id, but)).catch(() => false)
async function ending(id, but) {
    const name = 'send.sgit.ai.keys.' + id, go = () => { try { end(id) } catch { /* it is marked, and goes at the next page */ } return true }, d = await db(name)
    if (!d) return await indexedDB.databases?.().then(l => !l.some(x => x.name === name), () => false) ? go() : false
    try {
        if (!d.objectStoreNames.contains('mine')) return go()
        return await new Promise((ok, no) => { const q = d.transaction('mine', 'readwrite').objectStore('mine').getAllKeys(); q.onsuccess = () => ok(q.result.every(k => but.includes(k)) && go()); q.onerror = () => no(q.error) })
    } catch { return false } finally { d.close() }
}

/** Whether the old store holds anything: two counts, and nothing of what is in it. A page such as /keys/ makes the store by a look, so that it is there says nothing about somebody. One that does not open here counts as full: never tell
 *  somebody with keys that there is nothing. */
export async function oldIsFull() {
    if (!(await indexedDB.databases()).some(d => d.name === OLD)) return false
    const d = await db(OLD); if (!d) return true
    try { for (const s of STORES) if (d.objectStoreNames.contains(s) && await ask(d.transaction(s).objectStore(s).count())) return true; return false } finally { d.close() }
}

/** The name of the key from before, for the persona that takes it in: the name on its card, or the one it was kept with (security, 30 Dec). */
export async function nameBefore() {
    for (const k of await keysIn(OLD).catch(() => [])) {
        if (k.card) try { const kc = await import('../secret/key-card.mjs'); return (await kc.readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).name } catch { /* then its own */ }
        if (k.name) return k.name
    }
    return ''
}

/** #843 step B, by cl-1.security.semgrep's rules (30 Dec 2026): at "Bring them in" only, the keys of its own from before MOVE into the persona that is
 *  current. Each is kept as it is (a key from before cannot be taken out, and one that could is imported again so that it cannot), marked before: it
 *  stays in this browser only, and no file and no Drive copy takes it. It is checked there before the old copy goes: its public key is the one of its card
 *  from before (or of its public text), and one encryption goes round. On any fault it throws, and what was put in is taken out again, but only while the old place still holds it: another tab can have checked the
 *  same key and emptied the old place meanwhile, and then the one in the persona is the only one (cl-2.security.semgrep). It stays, and the fault says so (left). One tab at a time: a tab that waits here finds all done, or nothing.
 *  Gives the keys that came in. Last of all it looks if the persona is still this tab's and has them: it can have ended meanwhile, here or in another tab, and then the old copy is the only one. */
export async function moveKeysIn({ send }) {
    try { if ((await keysIn(OLD)).some(k => k.card)) await import('../secret/key-card.mjs') } catch (e) { throw Object.assign(new Error('Your key from before could not be brought in. Nothing was changed.'), { code: 'EMOVE', cause: e }) }          // what checks a card, here before anything is put in, and before other tabs wait
    return inOneTab(() => moving(send))
}
async function moving(send) {
    const to = current()?.keys; if (!to) throw new Error('There is no persona to take the key in.')
    const old = await keysIn(OLD); if (!old.length) return []
    const subtle = crypto.subtle, P256 = { name: 'ECDSA', namedCurve: 'P-256' }, moved = []
    for (const k of old) {
        const entry = { ...k, before: true }
        if (k.privateKey?.extractable) entry.privateKey = (await send.keys.importPrivateKey(await send.keys.privateKeyPem(k.privateKey), { extractable: false })).privateKey
        if (k.signingKey?.extractable) entry.signingKey = await subtle.importKey('pkcs8', await subtle.exportKey('pkcs8', k.signingKey), P256, false, ['sign'])
        moved.push(entry)
    }
    const d = await db(to, true), put = []; let o = null
    try {
        const there = new Set(await ask(d.transaction('mine').objectStore('mine').getAllKeys()))          // a key that the persona has already (a second press, or from its file) is its own: never written over, never taken out again (security, 30 Dec)
        for (const k of moved) if (!there.has(k.fingerprint)) put.push(k)
        if (put.length) { const t = d.transaction('mine', 'readwrite'); for (const k of put) t.objectStore('mine').put(k); await done(t) }
        for (const k of moved) await checked(send, await ask(d.transaction('mine').objectStore('mine').get(k.fingerprint)), k.fingerprint)          // the copy in the persona, its own or the one put now, before the old copy goes
        for (const k of moved) if (!await holdsKey(to, k.fingerprint)) throw new Error('gone')          // on a way of its own to the store, and not by the one that is open here
        o = await db(OLD); stillIn(to)
        if (o) { const t = o.transaction('mine', 'readwrite'); for (const k of old) t.objectStore('mine').delete(k.fingerprint); await done(t) }
    } catch (e) {
        const out = []; for (const k of put) if (await holdsKey(OLD, k.fingerprint).catch(() => false)) out.push(k)          // what the old place does not hold, or cannot tell, stays here: two copies harm nobody
        try { const t = d.transaction('mine', 'readwrite'); for (const k of out) t.objectStore('mine').delete(k.fingerprint); await done(t) } catch { /* it was not there */ }          // only what this press put in
        let left = false; for (const k of put) if (!out.includes(k) && await holdsKey(to, k.fingerprint).catch(() => true)) left = true
        throw Object.assign(new Error(left ? 'Your key from before could not be checked after it came in, so it stays in your persona. Load this page again.' : 'Your key from before could not be brought in. Nothing was changed.'), { code: 'EMOVE', cause: e, left })
    } finally { d.close(); o?.close() }
    return moved
}
/** Throws when the persona of these keys is not the one of this tab any more. Nothing may wait between this and the press that empties the old place. */
export function stillIn(to) { let now = null; try { now = current()?.keys } catch { /* the list cannot be read: then nothing goes */ } if (!to || now !== to) throw new Error('Your persona is not here any more, so nothing was moved into it.') }
/** Contacts that this browser kept before it had a persona, on this page or on an earlier visit (early: a friend's card, then the first key): they go into
 *  the persona, are read back there, and only then leave the old store. A contact that the persona has already is its own and stays as it is. */
export async function moveContactsIn() {
    const to = current()?.keys; if (!to) return []
    const old = (await contactsIn(OLD)).filter(c => early(c)).map(({ early: _, ...c }) => c); if (!old.length) return []
    const d = await db(to, true)
    try {
        const there = new Set(await ask(d.transaction('contacts').objectStore('contacts').getAllKeys())), put = old.filter(c => !there.has(c.fingerprint))
        if (put.length) { const t = d.transaction('contacts', 'readwrite'); for (const c of put) t.objectStore('contacts').put(c); await done(t) }
        for (const c of old) if (!await ask(d.transaction('contacts').objectStore('contacts').get(c.fingerprint))) throw new Error('read back')
    } finally { d.close() }
    const o = await db(OLD); if (o) try { stillIn(to); const t = o.transaction('contacts', 'readwrite'); for (const c of old) t.objectStore('contacts').delete(c.fingerprint); await done(t) } finally { o.close() }
    return old.map(c => c.name)          // for the page of the first key, which says who came in with it (security, #843)
}
/** A contact kept outside a persona less than a day ago, as the time in its mark says: it goes in with the first key. Older, or a mark of before with no time,
 *  and it is from before: it waits for Welcome back, where its person is asked (cl-1.security.semgrep, #843). */
export const EARLY = 24 * 3600e3
export const early = (c, now = Date.now()) => typeof c?.early === 'number' && c.early <= now + 60e3 && now - c.early < EARLY
/** A key as it is kept in the persona: the public key of its card (or of its text) has its fingerprint, what that public key locks its private key opens, and what its signing key signs the card's signing key checks. */
async function checked(send, k, print) {
    if (!k?.privateKey || k.fingerprint !== print) throw new Error('read back')
    let publicKey, signer = null
    if (k.card) { const kc = await import('../secret/key-card.mjs'), card = await kc.readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); if (card.fingerprint !== print) throw new Error('card'); publicKey = card.encryptKey; signer = card.signKey }
    else { const got = await send.keys.readPublicKey(k.publicText); if (got.fingerprint !== print) throw new Error('public'); publicKey = got.publicKey }
    const probe = crypto.getRandomValues(new Uint8Array(32)), back = new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, k.privateKey, await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, probe)))
    if (back.length !== probe.length || back.some((b, i) => b !== probe[i])) throw new Error('round')
    if (k.signingKey) {          // the key that signs: one signature, checked with the signing key of its card, or with its own public half (security, 30 Dec)
        const pub = signer ?? k.signingPublic; if (!pub) throw new Error('signing')
        const ES = { name: 'ECDSA', hash: 'SHA-256' }, sig = await crypto.subtle.sign(ES, k.signingKey, probe)
        if (!await crypto.subtle.verify(ES, pub, sig, probe)) throw new Error('signing')
    }
}

/** Where a key of this browser is already, by its fingerprint: the name of an identity, or null. */
export async function alreadyHere(prints) {
    if (!prints.length) return null
    for (const [name, where] of [...list().filter(a => a.ends !== 'tab').map(a => [`send.sgit.ai.keys.${a.id}`, `the persona ${a.name || 'without a name'}`]), [OLD, 'what it kept outside of a persona']])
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
    const was = current()?.id, back = tabBefore(), a = startAccount(got.identity.ends, { name: got.identity.name })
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
    } catch {
        const gone = await endEmpty(a.id, got.keys.map(k => k.fingerprint)); if (list().some(x => x.id === was)) use(was); else back()          // this tab is who it was before
        throw new Error(gone ? 'It could not be kept whole in this browser, so nothing was kept.' : 'It could not be kept whole in this browser. The new persona stays in your list, because it may hold a key that is nowhere else.') }
}
