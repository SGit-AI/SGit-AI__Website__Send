/* app/identity-store.mjs, with its comments: website/assets/app/identity-store.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { list, current, start as startAccount, tabBefore, use, end, setDrive, filesDb, RING, REMOVED } from './accounts.mjs'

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
export async function keysCount(name) { const d = name && await db(name); if (!d) return 0; try { return d.objectStoreNames.contains('mine') ? await ask(d.transaction('mine').objectStore('mine').count()) : 0 } finally { d.close() } }

export async function hasFiles(id) {
    const name = filesDb(id); if (!(await indexedDB.databases?.().then(l => l.some(d => d.name === name), () => true) ?? true)) return false
    return new Promise(ok => {
        let none = false; const r = indexedDB.open(name); r.onupgradeneeded = () => { none = true; r.transaction.abort() }; r.onblocked = () => ok(true); r.onerror = () => ok(!none)
        r.onsuccess = async () => { const d = r.result; d.onversionchange = () => d.close(); try { ok(d.objectStoreNames.contains('entries') && await ask(d.transaction('entries').objectStore('entries').count()) > 0) } catch { ok(true) } finally { d.close() } }
    })
}

export async function holdsKey(name, print) { const d = name && await db(name); if (!d) return false; try { return d.objectStoreNames.contains('mine') && await ask(d.transaction('mine').objectStore('mine').count(print)) > 0 } finally { d.close() } }

export const inOneTab = f => navigator.locks ? navigator.locks.request('send.sgit.ai.move', f) : f()
export const endEmpty = (id, but = []) => inOneTab(() => ending(id, but)).catch(() => false)
async function ending(id, but) {
    const name = 'send.sgit.ai.keys.' + id, go = () => { try { end(id) } catch { /* it is marked, and goes at the next page */ } return true }, d = await db(name)
    if (!d) return await indexedDB.databases?.().then(l => !l.some(x => x.name === name), () => false) ? go() : false
    try {
        if (!d.objectStoreNames.contains('mine')) return go()
        return await new Promise((ok, no) => { const q = d.transaction('mine', 'readwrite').objectStore('mine').getAllKeys(); q.onsuccess = () => ok(q.result.every(k => but.includes(k)) && go()); q.onerror = () => no(q.error) })
    } catch { return false } finally { d.close() }
}

export async function oldIsFull() {
    if (!(await indexedDB.databases()).some(d => d.name === OLD)) return false
    const d = await db(OLD); if (!d) return true
    try { for (const s of STORES) if (d.objectStoreNames.contains(s) && await ask(d.transaction(s).objectStore(s).count())) return true; return false } finally { d.close() }
}

export async function nameBefore() {
    for (const k of await keysIn(OLD).catch(() => [])) {
        if (k.card) try { const kc = await import('../secret/key-card.mjs'); return (await kc.readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).name } catch { /* then its own */ }
        if (k.name) return k.name
    }
    return ''
}

export async function moveKeysIn({ send }) {
    try { if ((await keysIn(OLD)).some(k => k.card)) await import('../secret/key-card.mjs') } catch (e) { throw Object.assign(new Error('Your key from before could not be brought in. Nothing was changed.'), { code: 'EMOVE', cause: e }) }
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
        const there = new Set(await ask(d.transaction('mine').objectStore('mine').getAllKeys()))
        for (const k of moved) if (!there.has(k.fingerprint)) put.push(k)
        if (put.length) { const t = d.transaction('mine', 'readwrite'); for (const k of put) t.objectStore('mine').put(k); await done(t) }
        for (const k of moved) await checked(send, await ask(d.transaction('mine').objectStore('mine').get(k.fingerprint)), k.fingerprint)
        for (const k of moved) if (!await holdsKey(to, k.fingerprint)) throw new Error('gone')
        o = await db(OLD); stillIn(to)
        if (o) { const t = o.transaction('mine', 'readwrite'); for (const k of old) t.objectStore('mine').delete(k.fingerprint); await done(t) }
    } catch (e) {
        const out = []; for (const k of put) if (await holdsKey(OLD, k.fingerprint).catch(() => false)) out.push(k)
        try { const t = d.transaction('mine', 'readwrite'); for (const k of out) t.objectStore('mine').delete(k.fingerprint); await done(t) } catch { /* it was not there */ }
        let left = false; for (const k of put) if (!out.includes(k) && await holdsKey(to, k.fingerprint).catch(() => true)) left = true
        throw Object.assign(new Error(left ? 'Your key from before could not be checked after it came in, so it stays in your persona. Load this page again.' : 'Your key from before could not be brought in. Nothing was changed.'), { code: 'EMOVE', cause: e, left })
    } finally { d.close(); o?.close() }
    return moved
}
export function stillIn(to) { let now = null; try { now = current()?.keys } catch { /* the list cannot be read: then nothing goes */ } if (!to || now !== to) throw new Error('Your persona is not here any more, so nothing was moved into it.') }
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
    return old.map(c => c.name)
}
export const EARLY = 24 * 3600e3
export const early = (c, now = Date.now()) => typeof c?.early === 'number' && c.early <= now + 60e3 && now - c.early < EARLY
async function checked(send, k, print) {
    if (!k?.privateKey || k.fingerprint !== print) throw new Error('read back')
    let publicKey, signer = null
    if (k.card) { const kc = await import('../secret/key-card.mjs'), card = await kc.readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); if (card.fingerprint !== print) throw new Error('card'); publicKey = card.encryptKey; signer = card.signKey }
    else { const got = await send.keys.readPublicKey(k.publicText); if (got.fingerprint !== print) throw new Error('public'); publicKey = got.publicKey }
    const probe = crypto.getRandomValues(new Uint8Array(32)), back = new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, k.privateKey, await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, probe)))
    if (back.length !== probe.length || back.some((b, i) => b !== probe[i])) throw new Error('round')
    if (k.signingKey) {
        const pub = signer ?? k.signingPublic; if (!pub) throw new Error('signing')
        const ES = { name: 'ECDSA', hash: 'SHA-256' }, sig = await crypto.subtle.sign(ES, k.signingKey, probe)
        if (!await crypto.subtle.verify(ES, pub, sig, probe)) throw new Error('signing')
    }
}

export async function alreadyHere(prints) {
    if (!prints.length) return null
    for (const [name, where] of [...list().filter(a => a.ends !== 'tab').map(a => [`send.sgit.ai.keys.${a.id}`, `the persona ${a.name || 'without a name'}`]), [OLD, 'what it kept outside of a persona']])
        if ((await keysIn(name)).some(k => prints.includes(k.fingerprint))) return where
    return null
}

const count = (n, one, more) => n === 1 ? one : more(n)
export const whatCame = got => [count(got.keys.length, '1 key', n => `${n} keys`), ', ', count(got.contacts.length, '1 contact', n => `${n} contacts`), ', ', count(got.sent.length, '1 file sent', n => `${n} files sent`), '. ']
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
        const gone = await endEmpty(a.id, got.keys.map(k => k.fingerprint)); if (list().some(x => x.id === was)) use(was); else back()
        throw new Error(gone ? 'It could not be kept whole in this browser, so nothing was kept.' : 'It could not be kept whole in this browser. The new persona stays in your list, because it may hold a key that is nowhere else.') }
}
