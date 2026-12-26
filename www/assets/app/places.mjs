/* places.mjs: one way to talk to three places where a person keeps things: this browser, their Google Drive, and a vault
 * (Issues__Send #508, part of #485). It knows nothing of pages, and it never encrypts: for what is private it is given what
 * keyring.mjs (#486) made, and it keeps those bytes exactly as they came.
 *
 * Every place has the same five calls:
 *   list(prefix = '')                 -> [{ name, size, changed, version }], by name
 *   read(name)                        -> { bytes, version } | null
 *   write(name, bytes, { ifVersion }) -> { version }       ifVersion: the version read before; null for "must not exist yet"
 *   remove(name, { ifVersion })       -> { removed }
 *   can()                             -> { kind, everyDevice, share, versions, notices, writable }
 * notices: 'refuses' (a write over a newer version is refused), 'check-first' (the version is read just before the write,
 * so a short window is left), or 'no'. A refused write throws an Error with code 'ECHANGED'; a write where writing is
 * not possible, code 'EREADONLY'. A vault's version is that of the whole vault: a write elsewhere in it also makes an older
 * ifVersion stale, which is safe (it refuses) but coarse.
 *
 *   browserPlace({ name })                                         IndexedDB in this browser
 *   drivePlace({ token, api, upload, space, fetch })               space 'app': the hidden folder of the app; 'files': files that the person sees
 *   vaultPlace({ send, vault, folder })                            a vault of the Send API, opened by the page
 *   many([a, b, ...])                                              several at once: writes to each, says for each whether it came through
 *   newId()                                                        a random id for a name: names say nothing private
 */

export const changed = name => Object.assign(new Error(`${name} was changed somewhere else since it was read.`), { code: 'ECHANGED' })
const readOnly = () => Object.assign(new Error('This place can only be read.'), { code: 'EREADONLY' })
const bytesOf = b => { if (!(b instanceof Uint8Array)) throw new TypeError('a place keeps bytes: a Uint8Array'); return b }
/** Google and a server see the names, so a name says nothing private: a short word ('keyring.json'), or a word and a random id
 * ('files/<newId()>'), never the name of a file or of a person (the conductor's wish, 26 Dec 2026). */
const NAME = /^[a-z][a-z0-9-]{0,31}(\.json)?$|^[a-z][a-z0-9-]{0,31}\/[A-Za-z0-9_-]{16,64}$/
const checkName = n => { if (typeof n !== 'string' || !NAME.test(n)) throw new TypeError(`not a name for a place: a word, or a word and newId(): ${String(n).slice(0, 40)}`); return n }
/** A random id for a name: 16 bytes, 22 letters. */
export const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const sameVersion = (want, have) => want === undefined || (want === null ? have == null : String(want) === String(have))

/** This browser: IndexedDB, because localStorage holds only about 5 MB. Each name has a version that counts up; other tabs hear of a change. */
export function browserPlace({ name = 'send.sgit.ai.places', idb = globalThis.indexedDB } = {}) {
    let db = null
    const open = () => db ??= new Promise((ok, no) => {
        if (!idb) return no(Object.assign(new Error('This browser does not let us keep anything. A private window can be the reason.'), { code: 'ESTORE' }))
        const r = idb.open(name, 1)
        r.onupgradeneeded = () => r.result.createObjectStore('things', { keyPath: 'name' })
        r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null }; ok(r.result) }
        r.onerror = r.onblocked = () => { db = null; no(r.error ?? new Error('blocked')) }
    })
    const told = typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null
    const ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
    /** One transaction: f gets the store and returns a value or a promise of one; it all happens, or none of it. */
    const work = async (mode, f) => {
        const t = (await open()).transaction('things', mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error) })
        let value, fault = null
        try { value = await f(t.objectStore('things'), ask) } catch (e) { fault = e; try { t.abort() } catch {} }
        try { await done } catch (e) { if (!fault) throw e }
        if (fault) throw fault
        return value
    }
    return {
        async list(prefix = '') {
            const all = await work('readonly', (s, q) => q(s.getAll()))
            return all.filter(t => t.name.startsWith(prefix)).map(t => ({ name: t.name, size: t.bytes.length, changed: t.changed, version: t.version })).sort((a, b) => a.name.localeCompare(b.name))
        },
        async read(n) { const t = await work('readonly', (s, q) => q(s.get(checkName(n)))); return t ? { bytes: new Uint8Array(t.bytes), version: t.version } : null },
        async write(n, bytes, { ifVersion } = {}) {
            checkName(n); const copy = new Uint8Array(bytesOf(bytes))
            const version = await work('readwrite', async (s, q) => {
                const old = await q(s.get(n))
                if (!sameVersion(ifVersion, old?.version)) throw changed(n)
                const v = (old?.version ?? 0) + 1; s.put({ name: n, bytes: copy, version: v, changed: new Date().toISOString() }); return v
            })
            told?.postMessage({ name: n, version }); return { version }
        },
        async remove(n, { ifVersion } = {}) {
            checkName(n)
            const removed = await work('readwrite', async (s, q) => {
                const old = await q(s.get(n)); if (!old) return false
                if (!sameVersion(ifVersion, old.version)) throw changed(n)
                s.delete(n); return true
            })
            if (removed) told?.postMessage({ name: n, version: null })
            return { removed }
        },
        can: () => ({ kind: 'browser', everyDevice: false, share: false, versions: false, notices: 'refuses', writable: true }),
        /** How sure it is that what is kept here stays, for the page to say (#507). persisted: the browser promised not to clear it on its own
         * when space runs short. Safari, whatever it promised, may remove everything a site keeps after seven days of Safari use with no
         * press, tap or key on that site; a site added to the Home Screen counts its own days (webkit.org, "Full Third-Party Cookie
         * Blocking and More", March 2020, and "Updates to Storage Policy", 2023). Sure is never true: the person can clear it at any time. */
        async lasting() {
            const st = globalThis.navigator?.storage, persisted = !!(await st?.persisted?.().catch(() => false)), e = await st?.estimate?.().catch(() => null)
            return { persisted, sure: false, used: e?.usage ?? null, room: e?.quota ?? null, safariDays: 7 }
        },
        /** Asks the browser to keep it (navigator.storage.persist). Some browsers decide by themselves, and Safari often says no. */
        async persist() { return !!(await globalThis.navigator?.storage?.persist?.().catch(() => false)) },
        /** f({ name, version }) when another tab of this browser changed something. Returns the function that stops it. */
        onChange(f) { if (!told) return () => {}; const g = e => f(e.data); told.addEventListener('message', g); return () => told.removeEventListener('message', g) },
        close() { told?.close(); db?.then(d => d.close(), () => {}); db = null },
    }
}

/** Google Drive. token(): the access token of the sign-in, from the page; it is never kept here. space 'app' is the hidden folder of the
 * app (scope drive.appdata): the person does not see it in Drive, and only Send can read it. 'files' are files that Send made and the
 * person sees (scope drive.file). Drive cannot refuse a write over a newer version, so the version is read just before. */
export function drivePlace({ token, api = 'https://www.googleapis.com/drive/v3', upload = 'https://www.googleapis.com/upload/drive/v3', space = 'app', fetch = globalThis.fetch.bind(globalThis) } = {}) {
    if (!['app', 'files'].includes(space)) throw new TypeError("space is 'app' or 'files'")
    const where = space === 'app' ? 'appDataFolder' : 'drive', parent = space === 'app' ? ['appDataFolder'] : undefined
    const call = async (url, init = {}) => {
        const t = await token(); if (!t) throw Object.assign(new Error('Sign in with Google first.'), { code: 'ESIGNIN' })
        const r = await fetch(url, { ...init, credentials: 'omit', headers: { ...init.headers, Authorization: 'Bearer ' + t } })
        if (!r.ok && r.status !== 404) throw Object.assign(new Error(`Google answered ${r.status}.`), { code: r.status === 401 ? 'ESIGNIN' : 'EGOOGLE', status: r.status })
        return r
    }
    const q = s => encodeURIComponent(s), quote = s => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
    const FIELDS = 'id,name,size,modifiedTime,version'
    const find = async n => {
        const r = await call(`${api}/files?spaces=${where}&q=${q(`name = ${quote(n)} and trashed = false`)}&fields=${q(`files(${FIELDS})`)}&pageSize=10`)
        const files = (await r.json()).files ?? []
        return files.sort((a, b) => String(a.id).localeCompare(String(b.id)))[0] ?? null          // two with one name cannot be made by this module; the same one is chosen every time
    }
    const shape = f => ({ name: f.name, size: Number(f.size ?? 0), changed: f.modifiedTime ?? '', version: String(f.version ?? '') })
    return {
        async list(prefix = '') {
            const out = []; let page = ''
            do {
                const filter = `trashed = false${prefix ? ` and name contains ${quote(prefix)}` : ''}`
                const r = await call(`${api}/files?spaces=${where}&q=${q(filter)}&fields=${q(`nextPageToken,files(${FIELDS})`)}&pageSize=1000${page ? `&pageToken=${q(page)}` : ''}`)
                const j = await r.json(); out.push(...(j.files ?? []).filter(f => f.name.startsWith(prefix)).map(shape)); page = j.nextPageToken ?? ''
            } while (page)
            return out.sort((a, b) => a.name.localeCompare(b.name))
        },
        async read(n) {
            const f = await find(checkName(n)); if (!f) return null
            const r = await call(`${api}/files/${q(f.id)}?alt=media`); if (r.status === 404) return null
            return { bytes: new Uint8Array(await r.arrayBuffer()), version: String(f.version ?? '') }
        },
        async write(n, bytes, { ifVersion } = {}) {
            checkName(n); bytesOf(bytes)
            const f = await find(n)
            if (!sameVersion(ifVersion, f ? String(f.version ?? '') : null)) throw changed(n)
            let r
            if (f) r = await call(`${upload}/files/${q(f.id)}?uploadType=media&fields=${q(FIELDS)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes })
            else {
                const meta = JSON.stringify({ name: n, mimeType: 'application/octet-stream', ...(parent ? { parents: parent } : {}) }), b = `places-${Math.random().toString(36).slice(2)}`
                const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: application/octet-stream\r\n\r\n`, bytes, `\r\n--${b}--`])
                r = await call(`${upload}/files?uploadType=multipart&fields=${q(FIELDS)}`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body })
            }
            return { version: String((await r.json()).version ?? '') }
        },
        async remove(n, { ifVersion } = {}) {
            const f = await find(checkName(n)); if (!f) return { removed: false }
            if (!sameVersion(ifVersion, String(f.version ?? ''))) throw changed(n)
            const r = await call(`${api}/files/${q(f.id)}`, { method: 'DELETE' }); return { removed: r.status !== 404 }
        },
        can: () => ({ kind: space === 'app' ? 'drive-app' : 'drive-files', everyDevice: true, share: space === 'files', versions: true, notices: 'check-first', writable: true }),
    }
}

/** A vault of the Send API, opened by the page with its key (it can write) or its read key (it can only read). send: the loaded API.
 * Each write is published at once; the vault's compare-and-swap refuses a publish over a newer one, and merges when it can. */
export function vaultPlace({ send, vault, folder = '/places' }) {
    const V = send.vault, path = n => { const parts = checkName(n).split('/'); return { dir: [folder, ...parts.slice(0, -1)].join('/'), file: parts.at(-1) } }
    const head = () => String(vault._refManager?.lastRawRef?.(vault._refFileId) ?? '')
    const files = async () => await V.listAll(vault, folder).catch(() => [])          // a vault with no such folder yet has nothing
    const rel = p => String(p).replace(/^\/+/, '').slice(folder.replace(/^\/+/, '').length).replace(/^\/+/, '')
    const place = {
        async list(prefix = '') {
            return (await files()).map(f => ({ name: rel(f.path), size: Number(f.size ?? 0), changed: '', version: head() })).filter(f => f.name.startsWith(prefix)).sort((a, b) => a.name.localeCompare(b.name))
        },
        async read(n) {
            const { dir, file } = path(n)
            try { const b = await V.readFile(vault, dir, file); return b ? { bytes: new Uint8Array(b), version: head() } : null } catch { return null }
        },
        async write(n, bytes, { ifVersion } = {}) {
            if (!vault.writable) throw readOnly()
            const { dir, file } = path(n); bytesOf(bytes)
            if (ifVersion !== undefined) { await vault.getBehindCount?.(); const now = await place.read(n); if (!sameVersion(ifVersion, now ? head() : null)) throw changed(n) }
            await V.writeFile(vault, dir, file, bytes)
            try { await V.publish(vault) } catch (e) { if (e.code === 'ECONFLICT') throw changed(n); throw e }
            return { version: head() }
        },
        async remove(n, { ifVersion } = {}) {
            if (!vault.writable) throw readOnly()
            const { dir, file } = path(n), had = await place.read(n); if (!had) return { removed: false }
            if (!sameVersion(ifVersion, had.version)) throw changed(n)
            await V.ensureLoaded(vault, dir); await vault.removeFile(dir, file)
            try { await V.publish(vault) } catch (e) { if (e.code === 'ECONFLICT') throw changed(n); throw e }
            return { removed: true }
        },
        can: () => ({ kind: 'vault', everyDevice: true, share: true, versions: true, notices: 'refuses', writable: !!vault.writable }),
    }
    return place
}

/** Several places at once. A write goes to every place that can write; list says where each name is; read takes the first that has it. */
export function many(places) {
    if (!places.length) throw new TypeError('many places, so at least one')
    const each = async f => {
        const done = []
        for (const [i, p] of places.entries()) {
            if (!p.can().writable) { done.push({ at: i, ok: false, error: 'EREADONLY' }); continue }
            try { done.push({ at: i, ok: true, ...(await f(p)) }) } catch (e) { done.push({ at: i, ok: false, error: e.code ?? e.message }) }
        }
        return { kept: done.every(d => d.ok), done }
    }
    return {
        places,
        async list(prefix = '') {
            const seen = new Map()
            for (const [i, p] of places.entries()) for (const f of await p.list(prefix).catch(() => [])) { const e = seen.get(f.name) ?? { ...f, where: [] }; e.where.push(i); seen.set(f.name, e) }
            return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
        },
        async read(n) { for (const [i, p] of places.entries()) { const got = await p.read(n).catch(() => null); if (got) return { ...got, from: i } } return null },
        /** done: one entry for each place, { at, ok, version } or { at, ok: false, error }, places that only read included. kept: true only
         * when every place took it, so that a page never says "kept" when only one of two did. */
        async write(n, bytes) { return each(p => p.write(n, bytes)) },
        async remove(n) { return each(p => p.remove(n)) },
        can: () => ({ kind: 'many', everyDevice: places.some(p => p.can().everyDevice), share: places.some(p => p.can().share), versions: places.some(p => p.can().versions), notices: 'no', writable: places.some(p => p.can().writable) }),
    }
}
