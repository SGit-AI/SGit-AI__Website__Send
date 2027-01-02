/* app/keystore.js, with its comments: website/assets/app/keystore.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { accountNow as acct } from './api.js'
const VERSION = 2, STORES = { mine: 'fingerprint', contacts: 'fingerprint' }

let ended = false
export const never = new Promise(() => {})
let stop
export const over = new Promise(ok => { stop = () => ok(null) })
export const keepNoMore = () => { ended = true; stop() }
function gone() { if (ended) return; keepNoMore();
    try { sessionStorage.removeItem('send.sgit.ai.acct.tab'); sessionStorage.setItem('send.sgit.ai.acct.swept', 'gone') } catch { /* no storage */ } location.assign('/login/') }
export const leaves = () => !!acct()

const ask = request => new Promise((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error) })

function changed(s, id, change) {
    const step = old => { const next = old == null ? null : change(old); if (next) s.put(next); return next ?? old ?? null }
    if (typeof IDBObjectStore === 'undefined' || !(s instanceof IDBObjectStore)) return step(s.get(id))
    const out = {}, r = s.get(id)
    r.onsuccess = () => { try { out.result = step(r.result); out.onsuccess?.() } catch (e) { out.error = e; out.onerror?.(); s.transaction.abort() } }
    r.onerror = () => { out.error = r.error; out.onerror?.() }
    return out
}

const opened = new Set()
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
        if (acct() && !acct().keys) { m ??= new Map(); return f({ count: () => m.size, getAll: () => [...m.values()], get: id => m.get(id), put: e => m.set(e[STORES[name]], e), delete: id => m.delete(id) }) }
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

const NEW = 'send.sgit.ai.first.new'; let asked = false, waits = false
export const touched = () => {
    try {
        const id = localStorage.getItem(NEW); if (id === null) return; if (asked || navigator.userActivation?.isActive) { localStorage.removeItem(NEW); return holdOn() }
        if (!id.endsWith(' read')) try { localStorage.setItem(NEW, `${id} read`) } catch { localStorage.removeItem(NEW) }
        if (!waits) { waits = true; addEventListener('click', function press(e) { if (!e.isTrusted || e.target.closest?.('#first-line')) return; removeEventListener('click', press, true); try { localStorage.removeItem(NEW) } catch { /* no storage */ } holdOn() }, true) }
    } catch { /* no storage */ }
}
export const holdOn = () => { if (!asked) { asked = true; stay() } }
const mine = place('mine')
export const myKeys = {
    ...mine,
    async list() {
        touched(); const now = Date.now(), all = await mine.list()
        for (const k of all) if (k.until && k.until < now) await mine.remove(k.fingerprint).catch(() => {})
        return all.filter(k => !k.until || k.until >= now)
    },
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
const stay = () => { navigator.storage?.persist?.().catch(() => {}) }

const others = place('contacts')
export const contacts = {
    ...others,
    async put(entry) {
        entry = shape(entry)
        await others.put(entry)
        stay()
        return entry
    },
    update: (fingerprint, change) => others.update(fingerprint, now => { const more = change(now); return more ? shape({ ...now, ...more }) : null }),
}
function shape({ fingerprint, publicText, name, from, created, compared, card = null, expect = null, echo = null, seen = [], last = 0, together = false, comparedCard = null, mineCard = null, gave = null, early = false }) {
    if (!/^to\.[\w-]+$/.test(publicText) || !name) throw new TypeError('a contact is a name and a public key')
    const entry = { fingerprint, publicText, name, from, created, compared }
    for (const [k, v] of Object.entries({ card, expect, echo, seen: seen.slice(-50), last, together, comparedCard, mineCard, gave, early })) if (Array.isArray(v) ? v.length : v) entry[k] = v
    return entry
}
