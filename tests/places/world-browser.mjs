/* world-browser.mjs: what suite.mjs needs to check this browser as a place (Issues__Send #508): in memory (name: null) and in a database. It imports nothing, so it runs in Node and inside a page. Every word is made up.
 * What a database cannot be told to do, being slow, is done with the hash that the place takes of every file. The full disk is pretended here; in test_files_layer.mjs the browser itself enforces a limit, and a persona ends. */
export function worldOf(browserPlace, name) {
    const sealed = b => new TextDecoder().decode(b.subarray(0, 7)) === 'sealed:', seal = t => new Blob(['sealed:' + t]), memory = name === null ? browserPlace({ db: null, sealed }) : null, device = () => memory ?? browserPlace({ db: name, sealed })
    const wait = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
    /** The stores, without the place. */
    async function look(f, mode = 'readonly') { for await (const _ of device().list()) break; const db = await wait(indexedDB.open(name)), t = db.transaction(['entries', 'bytes'], mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = () => no(t.error) }); try { const r = await f(t.objectStore('entries'), t.objectStore('bytes')); await done; return r } finally { db.close() } }
    const list = async () => { const out = []; for await (const p of memory.list()) out.push(...p); return out }, id = () => Array.from(crypto.getRandomValues(new Uint8Array(22)), b => (b % 36).toString(36)).join('')
    const digest = crypto.subtle.digest, put = globalThis.IDBObjectStore?.prototype.put
    const make = {
        slow: on => { if (on) crypto.subtle.digest = async (...a) => { await new Promise(ok => setTimeout(ok, 300)); return digest.apply(crypto.subtle, a) }; else delete crypto.subtle.digest },
        full: on => { IDBObjectStore.prototype.put = on ? function (...a) { if (this.name === 'bytes') throw new DOMException('made up', 'QuotaExceededError'); return put.apply(this, a) } : put },
        damaged: () => look(async (_, bytes) => { for (const k of await wait(bytes.getAllKeys())) { const b = await wait(bytes.get(k)); b[b.length - 1] ^= 1; await wait(bytes.put(b, k)) } }, 'readwrite')          // twice is as before
    }
    const line = 'there is no line between the page and this place'
    return {
        device, seal, bare: () => browserPlace({ db: name }), make: async (what, on) => { if (!make[what]) throw new Error('not known here: ' + what); await make[what](on) },
        never: { offline: line, lostAnswer: line, signedOut: 'nobody signs in here; when the persona ends its database goes for good, and test_files_layer.mjs looks at that', ...memory && { full: 'in memory nothing says how much room there is', damaged: 'nobody reaches the bytes in memory' } },
        /** Bytes with no entry: nothing that the place wrote. */
        foreign: async () => { const x = id(); if (!memory) await look((_, bytes) => wait(bytes.put(new Uint8Array(9), x)), 'readwrite'); return x },
        fill: async n => { if (memory) { for (let i = 0; i < n; i++) await memory.write(seal(String(i))); return } await look((entries, bytes) => Promise.all(Array.from({ length: n }, (_, i) => { const x = id(), made = new Date(i).toISOString(); return Promise.all([wait(entries.put({ id: x, size: 9, made, changed: made, version: 1, hash: '' })), wait(bytes.put(new Uint8Array(9), x))]) })), 'readwrite') },
        count: async () => memory ? (await list()).length : look(async entries => (await wait(entries.getAll())).filter(e => !e.binned).length),
        seen: async () => memory ? JSON.stringify(await list()) : look(async (entries, bytes) => { const all = await wait(entries.getAll()), b = await wait(bytes.getAll()); return JSON.stringify([all, b.map(x => new TextDecoder('latin1').decode(x))]) }),
    }
}
