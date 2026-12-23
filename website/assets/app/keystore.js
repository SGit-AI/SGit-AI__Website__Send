/* keystore.js: where this browser keeps the keys that open what was locked for this person. One small place with four
 * functions, list, get, put and remove, so that something else (contacts, or another place to keep them) can stand beside it.
 *
 * It is IndexedDB, because that can hold a CryptoKey that no page can take the bytes out of: this page can use the private
 * key to open something, and nothing can copy it. An entry is { fingerprint, privateKey, publicText, created, backup }. */
const DB = 'send.sgit.ai.keys', VERSION = 1, STORES = { mine: 'fingerprint' }        // name: the field that finds an entry. A new store needs the next VERSION

const ask = request => new Promise((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error) })

/** One of the stores above, as a place with four functions. */
export function place(name) {
    let db = null
    const open = () => db ??= new Promise((ok, no) => {
        const cannot = () => { db = null; no(Object.assign(new Error('This browser does not let us keep a key. A private window can be the reason. Try a normal window.'), { code: 'ESTORE' })) }
        if (!globalThis.indexedDB) return cannot()
        const r = indexedDB.open(DB, VERSION)
        r.onupgradeneeded = () => { for (const [s, by] of Object.entries(STORES)) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: by }) }
        r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null }; ok(r.result) }
        r.onerror = r.onblocked = cannot
    })
    const work = async (mode, f) => {
        const t = (await open()).transaction(name, mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error) })
        const [value] = await Promise.all([ask(f(t.objectStore(name))), done])
        return value
    }
    return {
        list:   async () => (await work('readonly', s => s.getAll())).sort((a, b) => String(b.created).localeCompare(String(a.created))),
        get:    async id => (await work('readonly', s => s.get(id))) ?? null,
        put:    entry => work('readwrite', s => s.put(entry)),
        remove: id => work('readwrite', s => s.delete(id)),
    }
}

/** The keys of the person at this browser, by fingerprint. Only a private key that cannot be taken out is let in. */
const mine = place('mine')
export const myKeys = {
    ...mine,
    async put(entry) {
        if (entry.privateKey?.extractable !== false) throw new TypeError('a private key that can be taken out is not kept')
        await mine.put(entry)
        navigator.storage?.persist?.().catch(() => {})              // so that the browser does not clear it to make room, where it can
        return entry
    },
}
