/* app/places.mjs, with its comments: website/assets/app/places.mjs of github.com/SGit-AI/SGit-AI__Website__Send */

export const changed = name => Object.assign(new Error(`${name} was changed somewhere else since it was read.`), { code: 'ECHANGED' })
const readOnly = () => Object.assign(new Error('This place can only be read.'), { code: 'EREADONLY' })
const bytesOf = b => { if (!(b instanceof Uint8Array)) throw new TypeError('a place keeps bytes: a Uint8Array'); return b }
const NAME = /^[a-z][a-z0-9-]{0,31}(\.json)?$|^[a-z][a-z0-9-]{0,31}\/[A-Za-z0-9_-]{16,64}$/
const checkName = n => { if (typeof n !== 'string' || !NAME.test(n)) throw new TypeError(`not a name for a place: a word, or a word and newId(): ${String(n).slice(0, 40)}`); return n }
export const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const need = want => { if (want === undefined) throw new TypeError("name the version that was read, null, or '*' for a blind write"); return want }
const sameVersion = (want, have) => { need(want); return want === '*' || (want === null ? have == null : String(want) === String(have)) }
export const KEYRING_FORMAT = 'send.sgit.ai/keyring'
export function isSealed(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length > 64 * 1024 * 1024) return false
    try { const f = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); return f?.format === KEYRING_FORMAT && typeof f.body?.iv === 'string' && typeof f.body?.ct === 'string' && f.body.ct.length > 0 && f.body.iv.length > 0 } catch { return false }
}
const leaving = (bytes, plain) => { bytesOf(bytes); if (plain !== true && !isSealed(bytes)) throw Object.assign(new Error('Only what the keyring sealed leaves this browser.'), { code: 'EPLAIN' }) }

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
            need(ifVersion); checkName(n); const copy = new Uint8Array(bytesOf(bytes))
            const version = await work('readwrite', async (s, q) => {
                const old = await q(s.get(n))
                if (!sameVersion(ifVersion, old?.version)) throw changed(n)
                const v = (old?.version ?? 0) + 1; s.put({ name: n, bytes: copy, version: v, changed: new Date().toISOString() }); return v
            })
            told?.postMessage({ name: n, version }); return { version }
        },
        async remove(n, { ifVersion } = {}) {
            need(ifVersion); checkName(n)
            const removed = await work('readwrite', async (s, q) => {
                const old = await q(s.get(n)); if (!old) return false
                if (!sameVersion(ifVersion, old.version)) throw changed(n)
                s.delete(n); return true
            })
            if (removed) told?.postMessage({ name: n, version: null })
            return { removed }
        },
        can: () => ({ kind: 'browser', everyDevice: false, share: false, versions: false, notices: 'refuses', writable: true }),
        async lasting() {
            const st = globalThis.navigator?.storage, persisted = !!(await st?.persisted?.().catch(() => false)), e = await st?.estimate?.().catch(() => null)
            return { persisted, sure: false, used: e?.usage ?? null, room: e?.quota ?? null, safariDays: 7 }
        },
        async persist() { return !!(await globalThis.navigator?.storage?.persist?.().catch(() => false)) },
        onChange(f) { if (!told) return () => {}; const g = e => f(e.data); told.addEventListener('message', g); return () => told.removeEventListener('message', g) },
        close() { told?.close(); db?.then(d => d.close(), () => {}); db = null },
    }
}

const GOOGLE_API = 'https://www.googleapis.com'
export function drivePlace({ token, api = GOOGLE_API + '/drive/v3', upload = GOOGLE_API + '/upload/drive/v3', space = 'app', fetch = globalThis.fetch.bind(globalThis), pretend = false } = {}) {
    if (!['app', 'files'].includes(space)) throw new TypeError("space is 'app' or 'files'")
    const allowed = pretend === true ? [new URL(api).origin, new URL(upload).origin] : [GOOGLE_API]          // the token goes to Google's API only; only the boolean true lets it go to the tests' own Drive on this machine (round 137)
    for (const u of [api, upload]) if (!allowed.includes(new URL(u).origin)) throw new TypeError(`the token goes only to ${GOOGLE_API}`)
    const where = space === 'app' ? 'appDataFolder' : 'drive', parent = space === 'app' ? ['appDataFolder'] : undefined
    const call = async (url, init = {}) => {
        if (!allowed.includes(new URL(url).origin)) throw new TypeError(`the token goes only to ${GOOGLE_API}`)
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
        if (files.length > 1) throw Object.assign(new Error(`There are ${files.length} files named ${n}.`), { code: 'ETWO', versions: files.map(f => String(f.version ?? '')) })
        return files[0] ?? null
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
        async write(n, bytes, { ifVersion, plain } = {}) {
            need(ifVersion); checkName(n); leaving(bytes, plain)
            const f = await find(n)
            if (!sameVersion(ifVersion, f ? String(f.version ?? '') : null)) throw changed(n)
            let r
            if (f) r = await call(`${upload}/files/${q(f.id)}?uploadType=media&fields=${q(FIELDS)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes })
            else {
                const meta = JSON.stringify({ name: n, mimeType: 'application/octet-stream', ...(parent ? { parents: parent } : {}) }), b = `places-${crypto.randomUUID()}`
                const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: application/octet-stream\r\n\r\n`, bytes, `\r\n--${b}--`])
                r = await call(`${upload}/files?uploadType=multipart&fields=${q(FIELDS)}`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body })
            }
            return { version: String((await r.json()).version ?? '') }
        },
        async remove(n, { ifVersion } = {}) {
            need(ifVersion); const f = await find(checkName(n)); if (!f) return { removed: false }
            if (!sameVersion(ifVersion, String(f.version ?? ''))) throw changed(n)
            const r = await call(`${api}/files/${q(f.id)}`, { method: 'DELETE' }); return { removed: r.status !== 404 }
        },
        can: () => ({ kind: space === 'app' ? 'drive-app' : 'drive-files', everyDevice: true, share: space === 'files', versions: true, notices: 'check-first', writable: true }),
    }
}

export function vaultPlace({ send, vault, folder = '/places' }) {
    const V = send.vault, path = n => { const parts = checkName(n).split('/'); return { dir: [folder, ...parts.slice(0, -1)].join('/'), file: parts.at(-1) } }
    if (typeof vault._refManager?.lastRawRef !== 'function') throw Object.assign(new Error('This version of the vault library cannot say its version.'), { code: 'EAPI' })
    const head = () => String(vault._refManager.lastRawRef(vault._refFileId) ?? '')
    const files = async () => await V.listAll(vault, folder).catch(() => [])          // a vault with no such folder yet has nothing
    const rel = p => String(p).replace(/^\/+/, '').slice(folder.replace(/^\/+/, '').length).replace(/^\/+/, '')
    const place = {
        async list(prefix = '') {
            return (await files()).map(f => ({ name: rel(f.path), size: Number(f.size ?? 0), changed: '', version: head() })).filter(f => f.name.startsWith(prefix)).sort((a, b) => a.name.localeCompare(b.name))
        },
        async read(n) {
            const { dir, file } = path(n)
            if (!(await V.listFolder(vault, dir)).some(e => e.name === file && e.type !== 'folder')) return null
            const b = await V.readFile(vault, dir, file); if (!b) throw Object.assign(new Error(`${n} is listed and cannot be read.`), { code: 'EVAULT' })
            return { bytes: new Uint8Array(b), version: head() }
        },
        async write(n, bytes, { ifVersion, plain } = {}) {
            need(ifVersion); if (!vault.writable) throw readOnly()
            const { dir, file } = path(n); leaving(bytes, plain)
            if (ifVersion !== '*') { await vault.getBehindCount?.(); const now = await place.read(n); if (!sameVersion(ifVersion, now ? head() : null)) throw changed(n) }
            await V.writeFile(vault, dir, file, bytes)
            try { await V.publish(vault) } catch (e) { if (e.code === 'ECONFLICT') throw changed(n); throw e }
            return { version: head() }
        },
        async remove(n, { ifVersion } = {}) {
            need(ifVersion); if (!vault.writable) throw readOnly()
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

export function many(places) {
    if (!places.length) throw new TypeError('many places, so at least one')
    const versions = ifVersions => {
        if (ifVersions === '*') return places.map(() => '*')
        if (!Array.isArray(ifVersions) || ifVersions.length !== places.length) throw new TypeError("name the version read in each place, or '*' for a blind write")
        return ifVersions
    }
    const each = async (ifVersions, f) => {
        const want = versions(ifVersions), done = []
        for (const [i, p] of places.entries()) {
            if (!p.can().writable) { done.push({ at: i, ok: false, error: 'EREADONLY' }); continue }
            try { done.push({ at: i, ok: true, ...(await f(p, want[i])) }) } catch (e) { done.push({ at: i, ok: false, error: e.code ?? e.message }) }
        }
        return { kept: done.every(d => d.ok), done }
    }
    return {
        places,
        async list(prefix = '') {
            const seen = new Map()
            for (const [i, p] of places.entries()) for (const f of await p.list(prefix).catch(() => [])) { const e = seen.get(f.name) ?? { ...f, where: [], versions: places.map(() => null) }; e.where.push(i); e.versions[i] = f.version; seen.set(f.name, e) }
            return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
        },
        async read(n) { for (const [i, p] of places.entries()) { const got = await p.read(n).catch(() => null); if (got) return { ...got, from: i } } return null },
        async write(n, bytes, { ifVersions, plain } = {}) { return each(ifVersions, (p, v) => p.write(n, bytes, { ifVersion: v, plain })) },
        async remove(n, { ifVersions } = {}) { return each(ifVersions, (p, v) => p.remove(n, { ifVersion: v })) },
        can: () => ({ kind: 'many', everyDevice: places.some(p => p.can().everyDevice), share: places.some(p => p.can().share), versions: places.some(p => p.can().versions), notices: 'no', writable: places.some(p => p.can().writable) }),
    }
}
