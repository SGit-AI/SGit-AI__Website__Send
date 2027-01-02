/* keystore.js: where this browser keeps the keys that open what was locked for this person, and the contacts: the public keys
 * of other people. Two small places with the same four functions, list, get, put and remove, so that another place to keep
 * them, such as a locked copy in the person's own Google Drive (issue 242), can stand beside them.
 *
 * It is IndexedDB, because that can hold a CryptoKey that no page can take the bytes out of: this page can use the private
 * key to open something, and nothing can copy it. An entry is { fingerprint, privateKey, publicText, created, backup }.
 * A contact is { fingerprint, publicText, name, from, created, compared }, see people.js. */
import { accountNow as acct } from './api.js'          // #507
const VERSION = 2, STORES = { mine: 'fingerprint', contacts: 'fingerprint' }        // name: the field that finds an entry. A new store needs the next VERSION

/** After "Remove everything" (device.js) this page keeps nothing any more: a part of it that is still busy would make the place again, and empty. The page is over then, so whoever still asks gets
 *  no answer, and no error that nobody waits for: that stood in the console, and stopped a release (30 December 2026). */
let ended = false
export const never = new Promise(() => {})
let stop
/** Is there, with null, once this page keeps nothing more: whoever holds a lock lets go of it then. */
export const over = new Promise(ok => { stop = () => ok(null) })
export const keepNoMore = () => { ended = true; stop() }
/** A tab identity whose database was deleted under this open page (swept, or signed out in a copy of this tab): this page makes no new key in its
 *  place, which would leave its contacts with a dead card, and /login/ says what happened (security round 243). */
function gone() { if (ended) return; keepNoMore();          // after Remove everything (keepNoMore) this page is ending anyway
    try { sessionStorage.removeItem('send.sgit.ai.acct.tab'); sessionStorage.setItem('send.sgit.ai.acct.swept', 'gone') } catch { /* no storage */ } location.assign('/login/') }
/** In an identity its keys can be taken out as a file, so that the identity can move (#605, security's way (a)); outside one, and for one exchange, they cannot. */
export const leaves = () => !!acct()

const ask = request => new Promise((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error) })

/** Reads one entry and writes what change makes of it, in one transaction, so that two tabs never write over what the other changed (cl-1.send.qa 0003 to 0005).
 *  change(entry) is synchronous, and gives the whole new entry, or null to leave it as it is. Gives what is kept now, or null when there is no such entry. */
function changed(s, id, change) {
    const step = old => { const next = old == null ? null : change(old); if (next) s.put(next); return next ?? old ?? null }
    if (typeof IDBObjectStore === 'undefined' || !(s instanceof IDBObjectStore)) return step(s.get(id))          // a tab account: memory
    const out = {}, r = s.get(id)
    r.onsuccess = () => { try { out.result = step(r.result); out.onsuccess?.() } catch (e) { out.error = e; out.onerror?.(); s.transaction.abort() } }
    r.onerror = () => { out.error = r.error; out.onerror?.() }
    return out
}

/** One of the stores above, as a place with five functions. */
const opened = new Set()
/** After a persona was kept on this page (#843): the next use opens the databases of the persona that is current now. */
export function reopen() { for (const f of opened) f() }

export function place(name) {
    let db = null, m = null
    opened.add(() => { db?.then(d => d.close(), () => {}); db = null; m = null })
    const open = () => db ??= new Promise((ok, no) => {
        const cannot = () => { db = null; no(Object.assign(new Error('This browser does not let us keep a key. A private window can be the reason. Try a normal window.'), { code: 'ESTORE' })) }
        if (ended || !globalThis.indexedDB) return cannot()
        const r = indexedDB.open(acct()?.keys ?? 'send.sgit.ai.keys', VERSION)
        r.onupgradeneeded = () => { for (const [s, by] of Object.entries(STORES)) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: by }) }
        r.onsuccess = () => { if (ended) { r.result.close(); return cannot() } r.result.onversionchange = e => { r.result.close(); db = null; if (e.newVersion === null && acct()?.ends === 'tab') gone() }; ok(r.result) }
        r.onerror = r.onblocked = cannot
    })
    const run = async (mode, f) => {
        if (acct() && !acct().keys) { m ??= new Map(); return f({ count: () => m.size, getAll: () => [...m.values()], get: id => m.get(id), put: e => m.set(e[STORES[name]], e), delete: id => m.delete(id) }) }          // a tab account: memory
        const t = (await open()).transaction(name, mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error) })
        const [value] = await Promise.all([ask(f(t.objectStore(name))), done])
        return value
    }, work = (mode, f) => run(mode, f).catch(e => { if (ended) return never; throw e })
    return {
        count:  () => work('readonly', s => s.count()),
        list:   async () => (await work('readonly', s => s.getAll())).sort((a, b) => String(b.created).localeCompare(String(a.created))),
        get:    async id => (await work('readonly', s => s.get(id))) ?? null,
        put:    entry => work('readwrite', s => s.put(entry)),
        remove: id => work('readwrite', s => s.delete(id)),
        update: (id, change) => work('readwrite', s => changed(s, id, change)),
    }
}

/** A page reads the keys, so it can give one away: "Not here" on the line of the first visit asks from then on (first-persona.mjs NEW), and the browser is asked to hold on to the key, which at the first visit it was not.
 *  Firefox can put that question to the person, so it comes with a press: with this one, or with the next one on a page that reads the keys. Until then the note stays, with " read" behind the id. */
const NEW = 'send.sgit.ai.first.new'; let asked = false, waits = false
export const touched = () => {
    try {
        const id = localStorage.getItem(NEW); if (id === null) return; if (asked || navigator.userActivation?.isActive) { localStorage.removeItem(NEW); return holdOn() }
        if (!id.endsWith(' read')) try { localStorage.setItem(NEW, `${id} read`) } catch { localStorage.removeItem(NEW) }          // never left as it was: "Not here" would not ask
        if (!waits) { waits = true; addEventListener('click', function press(e) { if (!e.isTrusted || e.target.closest?.('#first-line')) return; removeEventListener('click', press, true); try { localStorage.removeItem(NEW) } catch { /* no storage */ } holdOn() }, true) }          // a press on the line can be the one that deletes the key
    } catch { /* no storage */ }
}
/** The first act with a key that was kept without a press (first-persona.mjs keep()), or the first press after a page read it: once on a page. */
export const holdOn = () => { if (!asked) { asked = true; stay() } }
/** The keys of the person at this browser, by fingerprint. Only a private key that cannot be taken out is let in. */
const mine = place('mine')
export const myKeys = {
    ...mine,
    /** A key for one exchange (#574 A3) goes the first time a page looks after its day is over: it is deleted, and not given out any more. */
    async list() {
        touched(); const now = Date.now(), all = await mine.list()
        for (const k of all) if (k.until && k.until < now) await mine.remove(k.fingerprint).catch(() => {})
        return all.filter(k => !k.until || k.until >= now)
    },
    /** The same rule for one key, so that no caller gets a key whose day is over (security round 197). */
    async get(id) {
        touched(); const k = await mine.get(id); if (!k?.until || k.until >= Date.now()) return k
        await mine.remove(k.fingerprint).catch(() => {}); return null
    },
    async put(entry, { quiet = false } = {}) {
        if (!acct() && (entry.privateKey?.extractable !== false || entry.signingKey && entry.signingKey.extractable !== false)) throw new TypeError('a private key that can be taken out is not kept')
        await mine.put(entry)
        if (!quiet) { asked = true; stay() }
        return entry
    },
}
/** So that the browser does not clear them to make room, where it can. */
const stay = () => { navigator.storage?.persist?.().catch(() => {}) }

/** The people that this person sends to, by fingerprint. Only the public half of a key is let in, and only the fields of a contact. */
const others = place('contacts')
export const contacts = {
    ...others,
    async put(entry) {
        entry = shape(entry)
        await others.put(entry)
        stay()
        return entry
    },
    /** The same rules, in one transaction with what is kept now: change(now) gives the fields to change, or null for none. Gives the contact as it is kept now, or null. */
    update: (fingerprint, change) => others.update(fingerprint, now => { const more = change(now); return more ? shape({ ...now, ...more }) : null }),
}
/** A contact with only the fields of a contact. */
function shape({ fingerprint, publicText, name, from, created, compared, card = null, expect = null, echo = null, seen = [], last = 0, together = false, comparedCard = null, mineCard = null, gave = null, early = false }) {          // early: kept while this browser had no persona yet, by a page that knows personas: it goes into the persona with the first key (first-persona.mjs)          // gave: the id of the card of mine that they have, by what this browser gave them (#844). comparedCard: the id of the card that was compared (hex): "compared" belongs to a card; mineCard: the id of my card that was used with them in the swap          // card: their key card, version 2 (issue 410); expect, echo: the numbers of the round trip; seen: hashes of their records
    if (!/^to\.[\w-]+$/.test(publicText) || !name) throw new TypeError('a contact is a name and a public key')
    const entry = { fingerprint, publicText, name, from, created, compared }
    for (const [k, v] of Object.entries({ card, expect, echo, seen: seen.slice(-50), last, together, comparedCard, mineCard, gave, early })) if (Array.isArray(v) ? v.length : v) entry[k] = v          // only what a contact from a key card has
    return entry
}
