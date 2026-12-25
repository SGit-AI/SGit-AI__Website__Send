/* send.mjs: a twin of the SG/Send server that lives in one browser. Made-up files only. Nothing here can reach a network.
 *
 *   const { request, settings, reset } = twin()                  // keeps what it is given in local storage
 *   const answer = await request('/api/info/health')             // a Response, as fetch gives it
 *
 * It speaks the addresses that the release v0.1.3 of our API uses: transfers, vaults, and its own health. The settings can be
 * changed while it runs, and an instance has its own: another tab shares what is kept, and not the settings. */
const PLACE = 'send.twin.v1/'
const TRANSFER_ID = /^[a-z0-9]{8,32}$/i, VAULT_ID = /^[a-z0-9]{4,24}$/, HASH = /^[0-9a-f]{64}$/
/** The only access key that a twin takes. A real one is refused, and it is neither kept nor written down. */
export const TWIN_KEY = 'twin-key-that-opens-nothing-real'

export const SETTINGS = {
    usesLeft: null,         // how many more transfers the access key may create. null: no end
    dayLimit: null,         // how many transfers everybody together may create in one day. null: no end
    largest: 4_500_000,     // bytes in one request. The hosted service took 4.3 MB and refused 4.6 MB (issue 277)
    space: 3_000_000,       // bytes that the twin keeps in all, because a browser gives about 5 MB of text
    clock: 0,               // milliseconds that the clock is ahead: a link can end now
    slow: 0,                // milliseconds that every answer waits
    offline: false,         // no answer at all, as without a connection
    fail: null,             // { path: '/api/transfers/upload/', status: 500 } answers that instead, for every address that starts so
}

/** A place to keep things that is gone with the page, for tests. It has the part of the shape of localStorage that the twin uses. */
export function memory() {
    const kept = new Map()
    return { getItem: k => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, String(v)) }, removeItem: k => { kept.delete(k) }, key: i => [...kept.keys()][i] ?? null, get length() { return kept.size } }
}

const toText = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s) }
const toBytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))
const sha256 = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), b => b.toString(16).padStart(2, '0')).join('')
const say = (status, body) => Response.json(body, { status })
const no = (status, detail) => say(status, { detail })
const bytesOf = (body, headers = {}) => new Response(body, { headers: { 'content-type': 'application/octet-stream', ...headers } })

export function twin({ storage = globalThis.localStorage, ...wanted } = {}) {
    const settings = Object.seal({ ...SETTINGS })                              // a setting that does not exist is an error, not a silence
    Object.assign(settings, wanted)
    const now = () => Date.now() + settings.clock
    const names = under => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(k => k?.startsWith(PLACE + under)).map(k => k.slice(PLACE.length))
    const read = name => { const v = storage.getItem(PLACE + name); return v === null ? null : JSON.parse(v) }
    const remove = name => { const there = storage.getItem(PLACE + name) !== null; storage.removeItem(PLACE + name); return there }
    /** Keeps all of them or none: a browser that is full stops in the middle. */
    function keep(entries) {
        const before = entries.map(([name]) => [name, storage.getItem(PLACE + name)])
        const undo = () => before.forEach(([name, old]) => old === null ? storage.removeItem(PLACE + name) : storage.setItem(PLACE + name, old))
        try { for (const [name, value] of entries) storage.setItem(PLACE + name, JSON.stringify(value)) } catch (e) { undo(); if (e.name === 'QuotaExceededError') return false; throw e }
        const size = names('').reduce((n, name) => n + storage.getItem(PLACE + name).length, 0)
        if (size * 3 / 4 > settings.space) { undo(); return false }            // three bytes are four letters
        return true
    }
    const full = () => no(507, 'the twin is full: this browser keeps only a few small files')

    async function transfer({ method, headers, body }, verb, id) {
        const known = headers.get('x-sgraph-access-token') === TWIN_KEY, at = 't/' + id, t = id ? read(at) : null
        const route = `${method} ${verb}`
        if (route === 'POST create') {
            if (!known) return no(401, 'access token required')
            let b; try { b = JSON.parse(new TextDecoder().decode(body) || '{}') } catch { return no(400, 'bad json') }
            const asked = b.transfer_id, given = asked !== undefined && asked !== null && asked !== ''
            if (given && !TRANSFER_ID.test(String(asked))) return no(400, 'invalid_transfer_id_format')
            if (given && read('t/' + asked)) return no(409, 'transfer_id_exists')
            const day = 'made/' + new Date(now()).toISOString().slice(0, 10), made = read(day) ?? 0
            if (settings.usesLeft !== null && settings.usesLeft < 1) return no(401, 'access token has no uses left')
            if (settings.dayLimit !== null && made >= settings.dayLimit) return no(429, 'the limit for today is reached')
            const tid = given ? String(asked) : crypto.randomUUID().replaceAll('-', '').slice(0, 12)
            const fresh = { transfer_id: tid, status: 'created', file_size_bytes: Number(b.file_size_bytes) || 0, content_type_hint: String(b.content_type_hint || 'application/octet-stream'),
                max_downloads: Number(b.max_downloads) || 0, auto_delete: b.auto_delete !== false, expires_at: Number(b.expires_at) || 0, created_at: now(), download_count: 0, encrypted_size: 0 }
            const erase = typeof b.delete_auth_hash === 'string' && HASH.test(b.delete_auth_hash) ? b.delete_auth_hash : null
            if (!keep([['t/' + tid, { info: fresh, erase }], [day, made + 1]])) return full()
            if (settings.usesLeft !== null) settings.usesLeft--
            return say(200, { transfer_id: tid, upload_url: `/api/transfers/upload/${tid}`, expires_at: fresh.expires_at })
        }
        const forSender = ['POST upload', 'POST complete', 'DELETE delete'].includes(route)
        if (!forSender && !['GET info', 'GET download', 'GET download-base64'].includes(route)) return no(404, 'not found')
        if (forSender && !known) return no(401, 'access token required')
        if (!t) return no(404, 'transfer not found')
        const { info, erase } = t
        if (verb === 'upload') {
            Object.assign(info, { encrypted_size: body.length, status: 'uploaded' })
            return keep([['f/' + id, toText(body)], [at, t]]) ? say(200, { transfer_id: id, status: 'uploaded', size: body.length }) : full()
        }
        if (verb === 'complete') {
            if (read('f/' + id) === null) return no(400, 'nothing uploaded')
            info.status = 'ready'
            return keep([[at, t]]) ? say(200, { transfer_id: id, status: 'ready', download_url: `/d/${id}` }) : full()
        }
        if (verb === 'info') return say(200, { ...info, revocable: !!erase, ...settings.clock && { is_expired: !!info.expires_at && now() > info.expires_at } })          // the pages go by it, when a server says it; the one in the tests of the API does not
        if (verb === 'delete') {
            if (!erase) return no(403, 'deletion was not enabled for this transfer')
            if (await sha256(headers.get('x-sgraph-transfer-delete-auth') ?? '') !== erase) return no(403, 'delete auth does not match')
            remove(at); remove('f/' + id)
            return say(200, { transfer_id: id, deleted: true })
        }
        if (info.status !== 'ready') return no(404, 'transfer not ready')
        if (info.expires_at && now() > info.expires_at) return no(410, 'expired')
        if (info.max_downloads && info.download_count >= info.max_downloads) return no(410, 'download limit reached')
        info.download_count++
        if (!keep([[at, t]])) return full()
        const text = read('f/' + id)
        return verb === 'download' ? bytesOf(toBytes(text)) : say(200, { transfer_id: id, size: info.encrypted_size, content_base64: text })
    }

    async function vault({ method, headers, body, query }, verb, vid, path) {
        if (!VAULT_ID.test(vid ?? '')) return no(400, 'bad vault id')
        const at = name => `v/${vid}/${name}`, route = `${method} ${verb}`, writeKey = headers.get('x-sgraph-vault-write-key') ?? ''
        const owner = HASH.test(writeKey) ? await sha256(writeKey) : null      // before anything is read, so that nothing waits between a look and a change
        /** null when this person may write. The first who writes to a vault owns it. */
        const refused = () => {
            if (headers.get('x-sgraph-access-token') !== TWIN_KEY) return no(401, 'access token missing or wrong')
            if (!owner) return no(403, 'x-sgraph-vault-write-key missing')
            const known = read('o/' + vid)
            if (known && known !== owner) return no(403, 'write key does not match the one that created this vault')
            return known || keep([['o/' + vid, owner]]) ? null : full()
        }
        if (route === 'GET read') {
            const text = read(at(path))
            return text === null ? no(404, 'not found') : bytesOf(toBytes(text), { 'cache-control': path.includes('-imm-') ? 'public, max-age=31536000, immutable' : 'no-store' })
        }
        if (route === 'PUT write') return refused() ?? (keep([[at(path), toText(body)]]) ? say(200, { status: 'ok', file_id: path }) : full())
        if (route === 'DELETE delete') return refused() ?? say(200, { status: 'ok', deleted: remove(at(path)) })
        if (route === 'POST batch') {
            let ops; try { ops = JSON.parse(new TextDecoder().decode(body)).operations || [] } catch { return no(400, 'bad json') }
            const stop = ops.some(o => o.op !== 'read') ? refused() : null
            if (stop) return stop
            const results = []
            for (const { op, file_id, data, match } of ops) {
                const there = read(at(file_id))
                if (op === 'read') { results.push(there === null ? { status: 'not_found', file_id } : { status: 'ok', file_id, data: there }); continue }
                if (op === 'write-if-match' && there !== (match ? match : null)) {
                    results.push({ status: 'conflict', file_id, current: there, message: `CAS mismatch on ${file_id}` })
                    return say(200, { status: 'conflict', results })           // nothing after it is done, and what came before it stays
                }
                if (op === 'delete') remove(at(file_id))
                else if (!keep([[at(file_id), toText(toBytes(data))]])) return full()
                results.push({ status: 'ok', file_id })
            }
            return say(200, { status: 'ok', results })
        }
        if (route === 'GET list') {
            const files = names(at(query.get('prefix') ?? '')).map(k => k.slice(at('').length))
            return say(200, { files, count: files.length })
        }
        if (verb === 'presigned') return no(400, 'presigned URLs are not available on this server')
        if (route === 'GET public-info' || route === 'GET health') {
            const { length } = names(at(''))
            return length ? say(200, { vault_id: vid, files: length }) : no(404, 'vault not found')
        }
        return no(404, 'not found')
    }

    /** One request, with what fetch takes. It answers with a Response, or it fails as fetch does when nobody is there. */
    async function request(path, init = {}) {
        const { signal } = init, address = typeof path === 'string' && /^\/(?!\/)/.test(path) ? new URL(path, 'https://send.twin.invalid') : null
        if (address?.host !== 'send.twin.invalid') throw new TypeError('The twin takes a path that starts with /, and nothing that leaves this browser')
        signal?.throwIfAborted()
        const asked = new Request(address, { method: init.method, headers: init.headers, body: init.body })
        const body = new Uint8Array(await asked.arrayBuffer())
        if (settings.slow) await new Promise(done => setTimeout(done, settings.slow))
        signal?.throwIfAborted()
        if (settings.offline) throw new TypeError('Failed to fetch')
        if (settings.fail && address.pathname.startsWith(settings.fail.path)) return no(settings.fail.status, 'the twin was told to fail here')
        if (body.length > settings.largest) return no(413, 'payload too large')
        const { method, headers } = asked, [api, part, ...rest] = address.pathname.split('/').filter(Boolean), what = { method, headers, body, query: address.searchParams }
        if (api !== 'api') return no(404, 'not found')
        if (part === 'transfers') return transfer(what, ...rest)
        if (part === 'vault') return vault(what, rest[0], rest[1], rest.slice(2).map(decodeURIComponent).join('/'))
        if (part === 'presigned' && rest[0] === 'capabilities') return say(200, { direct: true, presigned: false, multipart: false })
        if (method === 'GET' && part === 'info' && rest[0] === 'health') return say(200, { status: 'ok', time: new Date(now()).toISOString() })
        if (method === 'GET' && part === 'info' && rest[0] === 'version') return say(200, { version: 'twin', release: 'v0.1.3' })
        return no(404, part === 'health' ? 'Not Found' : 'not found')
    }

    return { request, settings, reset: () => names('').forEach(remove) }
}
