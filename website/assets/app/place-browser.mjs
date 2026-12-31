/* place-browser.mjs: this browser as a place for a person's files, in the form of Issues__Send #508. No page uses it yet.
 *
 *   const place = browserPlace({ db, sealed })      db: the name of the database of this persona; null: in memory, for as long as the page is open (a persona of one tab, and the tests)
 *                                                   sealed(bytes): are these bytes encrypted by us? With no such function nothing is written
 *   place.can()                                     facts, for before a press is offered. It asks nobody
 *   place.room()                                    -> { used, free } | null
 *   for await (const entries of place.list())       { id, place, size, made, changed, version, from }, the newest first, never content
 *   place.newId()                                   an id before the write
 *   place.write(blob, { id, from, signal, progress }) -> entry. Always a new file. The same id with the same bytes a second time: the entry of the first; with other bytes: ECHANGED
 *   place.read(id, { signal, progress })            -> Blob, compared with the hash of what was written
 *   place.replace(id, blob, { if })                 -> entry. Only for the persona's own lists. A write over a newer one is refused: ECHANGED
 *   place.bin(id) -> { undo }, place.remove(id)     the bin keeps a file for 30 days; remove leaves nothing here
 *
 * It takes no name, no folder and no word about a file, like every place: they live in the persona's encrypted list (files.mjs). Whoever looks into this browser sees how many files there are, how large and from when.
 * Before a page uses it: the database has to go when its persona ends (accounts.mjs), like the one of its keys. */
import { PlaceFault, no, faultOf } from './place-fault.mjs'

const MB = 1024 * 1024, DAY = 86400e3, ID = /^[A-Za-z0-9_-]{22}$/
export const LIMITS = Object.freeze({ largest: 100 * MB, list: 5 * MB, page: 500, binDays: 30 })
const hashOf = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('')
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const stopped = signal => { if (signal?.aborted) no('EABORT') }
const known = id => typeof id === 'string' && ID.test(id) ? id : no('ENOTFOUND')

/** The two stores in a database: what is known of a file, and its bytes, so that a list never loads content. work(mode, f): one transaction, all of it or nothing. */
function inDatabase(name, idb) {
    let db = null, over = false
    const open = () => over ? no('ESIGNEDOUT') : db ??= new Promise((ok, fail) => {
        const cannot = () => { db = null; fail(new PlaceFault('ECANNOT', 'This browser does not let us keep a file. A private window can be the reason.')) }
        if (!idb) return cannot()
        let r; try { r = idb.open(name, 1) } catch { return cannot() }
        r.onupgradeneeded = () => { r.result.createObjectStore('entries', { keyPath: 'id' }); r.result.createObjectStore('bytes') }
        r.onsuccess = () => { r.result.onversionchange = e => { r.result.close(); db = null; if (e.newVersion === null) over = true }; ok(r.result) }          // deleted: the persona has ended. This page makes no empty one in its place
        r.onerror = r.onblocked = cannot
    })
    const ask = q => new Promise((ok, fail) => { q.onsuccess = () => ok(q.result); q.onerror = () => fail(q.error) })
    return Object.assign(async (mode, f) => {
        const t = (await open()).transaction(['entries', 'bytes'], mode), done = new Promise((ok, fail) => { t.oncomplete = ok; t.onabort = t.onerror = () => fail(t.error) })
        const store = n => { const s = t.objectStore(n); return { get: id => ask(s.get(id)), all: () => ask(s.getAll()), put: (v, k) => ask(k === undefined ? s.put(v) : s.put(v, k)), delete: id => ask(s.delete(id)) } }
        let value, fault = null
        try { value = await f(store('entries'), store('bytes')) } catch (e) { fault = e; try { t.abort() } catch { /* it has ended */ } }
        try { await done } catch (e) { fault = fault instanceof PlaceFault ? fault : e ?? fault }
        if (fault) throw fault
        return value
    }, { over: () => over })
}
/** The same in memory. One after another, as a database does it. */
function inMemory() {
    const m = { entries: new Map(), bytes: new Map() }; let last = Promise.resolve()
    const store = (s, by) => ({ get: id => s.get(id), all: () => [...s.values()], put: (v, k) => { s.set(k ?? v[by], v) }, delete: id => { s.delete(id) } })
    return (mode, f) => { const now = last.then(() => f(store(m.entries, 'id'), store(m.bytes))); last = now.catch(() => {}); return now }
}

export function browserPlace({ db = null, sealed = () => false, id: placeId = 'browser', idb = globalThis.indexedDB, now = Date.now } = {}) {
    const work = db === null ? inMemory() : inDatabase(db, idb), here = db === null ? 'this tab' : 'this browser'
    const guarded = f => async (...a) => { try { return await f(...a) } catch (e) { throw faultOf(e) } }
    const entryOf = e => ({ id: e.id, place: placeId, size: e.size, made: e.made, changed: e.changed, version: String(e.version), ...e.from && { from: e.from } })
    const encrypted = async (blob, most) => {
        if (blob?.size > most) no('ETOOLARGE'); if (!(blob instanceof Blob)) no('ECANNOT')
        const bytes = new Uint8Array(await blob.arrayBuffer()); if (!await sealed(bytes)) no('ECANNOT', 'Only what is encrypted is kept here.'); return bytes
    }
    /** What stands there and is not in the bin, or with binned what is in it. */
    const there = async (entries, id, binned = false) => { const e = await entries.get(known(id)); return e && !!e.binned === binned ? e : no('ENOTFOUND') }
    /** What lay in the bin for its thirty days goes for good, at the next look at the list. */
    const empty = () => work('readwrite', async (entries, bytes) => { for (const e of await entries.all()) if (e.binned && e.binned <= now() - LIMITS.binDays * DAY) { await entries.delete(e.id); await bytes.delete(e.id) } })

    return {
        id: placeId,
        /** stays: what is left after bin and after remove, and for how many days. null: nothing. */
        can: () => ({ write: db === null || !!idb && !work.over(), from: true, bin: true, versions: false, notices: 'refuses-older', readers: here, key: 'persona', room: null, largest: LIMITS.largest,
            stays: { bin: { where: here, days: LIMITS.binDays }, remove: null } }),
        room: guarded(async () => { const e = db === null ? null : await globalThis.navigator?.storage?.estimate?.().catch(() => null); return e?.quota ? { used: e.usage ?? 0, free: Math.max(0, e.quota - (e.usage ?? 0)) } : null }),
        async * list({ signal } = {}) {
            let all; try { stopped(signal); all = await work('readonly', entries => entries.all()); if (all.some(e => e.binned)) await empty(); stopped(signal) } catch (e) { throw faultOf(e) }
            all = all.filter(e => !e.binned).sort((a, b) => a.made < b.made ? 1 : a.made > b.made ? -1 : a.id < b.id ? 1 : -1)
            for (let i = 0; i < all.length; i += LIMITS.page) { if (signal?.aborted) no('EABORT'); yield all.slice(i, i + LIMITS.page).map(entryOf) }
        },
        newId: async () => newId(),
        write: guarded(async (blob, { id = newId(), from, signal, progress } = {}) => {
            stopped(signal); if (!ID.test(id) || from !== undefined && !(typeof from === 'string' && /^[\w-]{1,200}$/.test(from))) no('ECANNOT')          // from: an id of this place or of another one, and nothing that says something
            const data = await encrypted(blob, LIMITS.largest), hash = await hashOf(data); stopped(signal)
            const made = new Date(now()).toISOString(), entry = await work('readwrite', async (entries, bytes) => {
                const old = await entries.get(id); if (old) return old.hash === hash && !old.binned ? old : no('ECHANGED')
                const e = { id, size: data.length, made, changed: made, version: 1, hash, ...from && { from } }; await entries.put(e); await bytes.put(data, id); return e
            })
            progress?.(data.length, data.length); return entryOf(entry)
        }),
        read: guarded(async (id, { signal, progress } = {}) => {
            stopped(signal); const { e, data } = await work('readonly', async (entries, bytes) => { const e = await there(entries, id); return { e, data: await bytes.get(id) } }); stopped(signal)
            if (!data || data.length !== e.size || await hashOf(data) !== e.hash) no('EDAMAGED')
            stopped(signal); progress?.(e.size, e.size); return new Blob([data], { type: 'application/octet-stream' })
        }),
        replace: guarded(async (id, blob, { if: version, signal } = {}) => {
            stopped(signal); if (typeof version !== 'string' || !version) no('ECANNOT')          // never blind
            const data = await encrypted(blob, LIMITS.list), hash = await hashOf(data); stopped(signal)
            return entryOf(await work('readwrite', async (entries, bytes) => {
                const old = await there(entries, id); if (String(old.version) !== version) no('ECHANGED')
                const e = { ...old, size: data.length, hash, version: old.version + 1, changed: new Date(now()).toISOString() }; await entries.put(e); await bytes.put(data, id); return e
            }))
        }),
        bin: guarded(async id => {
            await work('readwrite', async entries => entries.put({ ...await there(entries, id), binned: now() }))
            return { undo: guarded(() => work('readwrite', async entries => { const { binned, ...e } = await there(entries, id, true); await entries.put(e); return entryOf(e) })) }
        }),
        remove: guarded(async id => { await work('readwrite', async (entries, bytes) => { if (!await entries.get(known(id))) no('ENOTFOUND'); await entries.delete(id); await bytes.delete(id) }); return {} }),
    }
}
