/* pretend-google.mjs: a Google on this machine, for test_google.mjs and test_file.mjs: a sign-in page, uploads in pieces that can lose the connection, sharing, the public address, the bin,
 * and deleting. Nothing here reaches the real one. pretend(o, { origin, cleanup }): o says what goes wrong. size: of the encrypted file, when the test wants to be sure of it. slow: milliseconds
 * for each piece. late: milliseconds before it says that it has the whole file. account: another person who signs in, { displayName, emailAddress }. noAbout: it does not say who. noDelete, noBin, noSharing, full, damaged, drops, public: what it refuses. g.log has every request. */
import assert from 'node:assert/strict'
import http from 'node:http'
import { createHash, randomBytes } from 'node:crypto'

export const SCOPE = 'https://www.googleapis.com/auth/drive.file', HIDDEN = 'https://www.googleapis.com/auth/drive.appdata', CLIENT = 'made-up.apps.googleusercontent.com', KEY = 'made-up-public-key', UNIT = 256 * 1024

export async function pretend(o = {}, { origin, cleanup }) {
    const g = { hidden: new Map(), scopes: new Map(), o,          // hidden: the files of appDataFolder, seen only with a token for it (#509)
         log: [], ids: new Set(), tokens: new Set(), revoked: [], files: new Map(), sessions: new Map(), who: new Map(), dropped: 0, deleted: 0 }
    const s = http.createServer(async (q, r) => {
        const chunks = []; let got = 0
        const u = new URL(q.url, 'http://x'), entry = { method: q.method, url: q.url, headers: q.headers, body: Buffer.alloc(0) }; g.log.push(entry)
        const cors = { 'access-control-allow-origin': origin, 'access-control-expose-headers': 'Location, Range' }
        const answer = (status, body, headers = {}) => { r.writeHead(status, { ...cors, 'content-type': 'application/json', ...headers }); r.end(Buffer.isBuffer(body) ? body : JSON.stringify(body)) }
        const no = (status, reason) => answer(status, { error: { code: status, message: reason, errors: [{ reason }] } })
        if (q.method === 'OPTIONS') { r.writeHead(200, { ...cors, 'access-control-allow-methods': 'DELETE,GET,PATCH,POST,PUT', 'access-control-allow-headers': q.headers['access-control-request-headers'] || '' }); return r.end() }
        const upload = u.searchParams.get('upload_id'), session = u.pathname === '/upload/files' && q.method === 'PUT' && g.sessions.get(upload)
        /** o.stumble: { start, share, open }: how often Google answers 503 there before it works. o.late503: the share arrives all the same. o.off: an organisation that lets no app in. */
        const stumbles = what => o.stumble?.[what] > 0 && !!o.stumble[what]--
        try {
            for await (const c of q) {
                chunks.push(c); got += c.length
                if (session && session.kept >= 8 * UNIT && g.dropped < (o.drops || 0) && got > UNIT + 1000) {        // part of a piece arrives, and the line goes dead
                    const from = Number(/\d+/.exec(q.headers['content-range'])[0])
                    g.dropped++; session.data.set(Buffer.concat(chunks).subarray(0, UNIT), from); session.kept = Math.max(session.kept, from + UNIT); entry.body = Buffer.concat(chunks); return q.socket.destroy()
                }
            }
        } catch { return }
        if (session && o.slow && /^bytes \d/.test(q.headers['content-range'])) { await new Promise(ok => setTimeout(ok, o.slow)); if (!g.sessions.has(upload)) return answer(499, {}) }
        if (upload && q.method === 'DELETE') { g.sessions.delete(upload); return answer(499, {}) }          // an upload that is given up (#418)
        const body = entry.body = Buffer.concat(chunks), bearer = (q.headers.authorization || '').replace('Bearer ', '')
        if (u.pathname === '/auth') {
            const p = u.searchParams, back = answers => p.get('redirect_uri') + '#' + new URLSearchParams({ state: o.state ?? p.get('state'), ...answers })
            const token = 'pretend-token-' + randomBytes(12).toString('hex'); g.tokens.add(token); g.ask = p; g.token = token; if (o.account) g.who.set(token, o.account)
            const yes = back({ access_token: token, token_type: 'Bearer', expires_in: '3599', scope: o.scope ?? p.get('scope') }); g.scopes.set(token, o.scope ?? p.get('scope'))
            r.writeHead(200, { 'content-type': 'text/html', 'cross-origin-opener-policy': o.cut ? 'same-origin' : 'unsafe-none' })
            return r.end(`<!doctype html><title>Pretend Google</title><a id="yes" href="${yes.replace(/&/g, '&amp;')}">Agree</a> <a id="no" href="${back({ error: 'access_denied' }).replace(/&/g, '&amp;')}">Cancel</a>`)
        }
        if (u.pathname === '/drive/about' && o.noAbout) return no(403, 'insufficientPermissions')
        if (u.pathname === '/drive/about' && /^storageQuota/.test(u.searchParams.get('fields'))) { assert.equal(u.searchParams.get('fields'), 'storageQuota(limit,usage,usageInDriveTrash)'); return !g.tokens.has(bearer) ? no(401, 'authError') : o.noRoom ? no(403, 'insufficientPermissions') : answer(200, { storageQuota: o.room ?? { limit: '16106127360', usage: '4026531840', usageInDriveTrash: '1048576' } }) }          // how much room is left (#490)
        if (u.pathname === '/drive/about') { assert.equal(u.searchParams.get('fields'), 'user(displayName,emailAddress,photoLink)'); return g.tokens.has(bearer) ? answer(200, { user: g.who.get(bearer) ?? { displayName: 'Maren Tulipfield', emailAddress: 'maren@example.com', photoLink: o.photo ?? '' } }) : no(401, 'authError') }      // who is signed in, for the card (#385)
        if (u.pathname === '/revoke') { const t = new URLSearchParams(String(body)).get('token'); g.tokens.delete(t); g.revoked.push(t); return answer(200, {}) }
        if (session) {
            const m = /^bytes (?:(\d+)-(\d+)|\*)\/(\d+)$/.exec(q.headers['content-range'] || ''); assert.ok(m && !bearer)
            const total = Number(m[3]); if (!session.size) { session.size = total; session.data = Buffer.alloc(total) } assert.equal(total, session.size)
            if (m[1]) { const from = Number(m[1]); assert.ok(from <= session.kept, 'no gap'); assert.ok(body.length % UNIT === 0 || Number(m[2]) + 1 === total); session.data.set(body, from); session.kept = Math.max(session.kept, from + body.length) }     // Chromium repeats a piece by itself once, so a piece can overlap
            if (session.kept < total) { r.writeHead(308, { ...cors, ...(session.kept ? { range: `bytes=0-${session.kept - 1}` } : {}) }); return r.end() }
            const id = session.id ??= session.wanted ?? '1' + randomBytes(24).toString('base64url'); if (!g.files.has(id)) g.files.set(id, { id, name: session.name, ...(session.mark && { appProperties: session.mark }), data: session.data, permissions: [{ id: 'owner1', type: 'user' }], trashed: false }); if (o.late) await new Promise(ok => setTimeout(ok, o.late)); if (o.lostAnswers) return q.socket.destroy(); return answer(200, { id, sha256Checksum: o.damaged ? 'f'.repeat(64) : createHash('sha256').update(session.data).digest('hex') })
        }
        if (u.pathname === '/upload/files' && q.method === 'PUT') return no(404, 'notFound')
        if (g.scopes.get(bearer) === HIDDEN && /^\/drive\/files/.test(u.pathname)) {          // the hidden folder, and nothing of the Drive
            if (!g.tokens.has(bearer)) return no(401, 'authError')
            const hid = u.pathname.split('/')[3], hf = g.hidden.get(hid)
            if (!hid) { assert.equal(u.searchParams.get('spaces'), 'appDataFolder'); return answer(200, { files: [...g.hidden.values()].map(({ data, ...f }) => ({ size: String(data.length), createdTime: '2026-12-27T18:00:00.000Z', modifiedTime: '2026-12-28T18:00:00.000Z', ...f })) }) }
            if (!hf) return no(404, 'notFound')
            if (q.method === 'DELETE') { g.hidden.delete(hid); r.writeHead(204, cors); return r.end() }
            assert.equal(q.method, 'GET'); return answer(200, hf.data, { 'content-type': 'application/octet-stream' })
        }
        /** A file as place-drive.mjs asks for it (#508). o.other(file): another device writes between two calls. */
        const META = 'id,size,createdTime,modifiedTime,headRevisionId,sha256Checksum,trashed,appProperties', whole = x => ({ id: x.id, size: String(x.data.length), createdTime: x.createdTime ?? '2026-12-27T18:00:00.000Z', modifiedTime: x.modifiedTime ?? '2026-12-27T18:00:00.000Z', headRevisionId: 'r' + (x.rev ?? 0), sha256Checksum: createHash('sha256').update(x.data).digest('hex'), trashed: !!x.trashed, ...x.appProperties && { appProperties: x.appProperties } })
        if (u.pathname === '/drive/files/generateIds') { if (!g.tokens.has(bearer)) return no(401, 'authError'); const some = Array.from({ length: Number(u.searchParams.get('count')) }, () => '1' + randomBytes(24).toString('base64url')); some.forEach(x => g.ids.add(x)); return answer(200, { ids: some, space: 'drive' }) }
        if (u.searchParams.get('fields') === META && q.method === 'GET') { if (!g.tokens.has(bearer)) return no(401, 'authError'); const x = g.files.get(u.pathname.split('/')[3]); return x ? answer(200, whole(x)) : no(404, 'notFound') }
        const [, id, sub] = /^\/drive\/files\/([^/]+)(\/permissions.*)?$/.exec(u.pathname) || [], f = g.files.get(id)
        if (q.method === 'GET' && u.searchParams.get('alt') === 'media' && bearer) { if (!g.tokens.has(bearer)) return no(401, 'authError'); if (!f) return no(404, 'notFound'); const part = /^bytes=0-(\d+)$/.exec(q.headers.range ?? ''); if (!part || o.noRange) return answer(200, f.data, { 'content-type': 'text/plain' }); const some = f.data.subarray(0, Number(part[1]) + 1); return answer(206, some, { 'content-type': 'text/plain', 'content-range': `bytes 0-${some.length - 1}/${f.data.length}` }) }          // an identity file, read by the one who signed in (#605 piece E)
        if (q.method === 'GET' && u.searchParams.get('alt') === 'media') {                                                       // the public address: a key, and no sign-in
            assert.equal(u.searchParams.get('key'), KEY); assert.ok(!bearer && !q.headers.cookie)
            if (o.public) return no(...o.public)
            if (stumbles('open')) return no(503, 'backendError')
            return f && f.permissions.some(p => p.type === 'anyone') ? answer(200, f.data, { 'content-type': 'application/octet-stream' }) : no(404, 'notFound')     // also from the bin, as Google does
        }
        if (q.method === 'GET' && u.searchParams.get('fields') === 'size,properties') { assert.equal(u.searchParams.get('key'), KEY); assert.ok(!bearer); return f && f.permissions.some(p => p.type === 'anyone') ? answer(200, { size: String(f.data.length), ...(f.properties && !o.noProperties && { properties: f.properties }) }) : no(404, 'notFound') }          // is it still there? (#418), and where is its preview (#840). o.noProperties: Google keeps them to itself
        if (!g.tokens.has(bearer)) return no(401, 'authError')
        if (q.method === 'GET' && u.pathname === '/drive/files') {          // the files of this app: what drive.file shows (#605); an identity file by its appProperties
            if (!u.searchParams.has('q')) { assert.match(u.searchParams.get('fields'), /trashed,appProperties,properties/); return answer(200, { files: [...g.files.values()].map(f => ({ id: f.id, name: f.name, size: String(f.data.length), createdTime: f.createdTime ?? '2026-12-27T18:00:00.000Z', modifiedTime: f.modifiedTime ?? f.createdTime ?? '2026-12-27T18:00:00.000Z', mimeType: f.mimeType ?? 'application/octet-stream', shared: f.permissions.some(p => p.type === 'anyone'), trashed: !!f.trashed, ...f.appProperties && { appProperties: f.appProperties }, ...f.properties && { properties: f.properties } })) }) }          // /drive/, with the bin
            const ask = u.searchParams.get('q'), kind = /appProperties has \{ key='kind' and value='([\w-]+)' \} and trashed = false/.exec(ask)?.[1]; assert.ok(ask === 'trashed = false' || kind, ask)
            const all = [...g.files.values()].filter(f => !f.trashed && (!kind || f.appProperties?.kind === kind)).map(f => ({ id: f.id, name: f.name, size: String(f.data.length), createdTime: f.createdTime ?? '2026-12-27T18:00:00.000Z', shared: f.permissions.some(p => p.type === 'anyone'), ...(f.appProperties && { appProperties: f.appProperties }) }))
            if (u.searchParams.get('fields') === `nextPageToken,files(${META})`) all.forEach((x, n) => { all[n] = whole(g.files.get(x.id)) })
            const from = Number(u.searchParams.get('pageToken') ?? 0), most = Math.min(o.page ?? 1000, Number(u.searchParams.get('pageSize'))); return answer(200, { files: all.slice(from, from + most), ...(from + most < all.length && { nextPageToken: String(from + most) }) })          // o.page: so many at a time
        }
        if (q.method === 'POST' && u.pathname === '/drive/files') { const m = JSON.parse(body); assert.deepEqual(Object.keys(m.appProperties).sort(), ['id', 'kind', 'v']); const fid = '1' + randomBytes(24).toString('base64url'); g.files.set(fid, { id: fid, name: m.name, data: Buffer.alloc(0), appProperties: m.appProperties, rev: 0, permissions: [{ id: 'owner1', type: 'user' }], trashed: false }); return answer(200, { id: fid }) }
        { const [, pid] = /^\/upload\/files\/([^/]+)$/.exec(u.pathname) || []; if (pid && q.method === 'PATCH') { const pf = g.files.get(pid); if (!pf) return no(404, 'notFound'); if (o.noContent) { o.noContent = false; return no(403, 'storageQuotaExceeded') } pf.data = body; pf.rev = (pf.rev ?? 0) + 1; return answer(200, u.searchParams.get('fields') === META ? whole(pf) : { headRevisionId: 'r' + pf.rev }) } }
        if (q.method === 'GET' && f && u.searchParams.get('fields') === 'headRevisionId' && o.other) { const other = o.other; o.other = null; other(f) }          // o.other(file): another device writes between the read and this check
        if (q.method === 'GET' && f && /^headRevisionId/.test(u.searchParams.get('fields') ?? '')) return answer(200, { headRevisionId: 'r' + (f.rev ?? 0), ...(f.appProperties ? { appProperties: f.appProperties } : {}) })          // the files of this app: what drive.file shows (#605, /admin/drive-check/)
        if (q.method === 'DELETE' && !sub) { if (o.noDelete) return no(403, 'insufficientFilePermissions'); if (!g.files.delete(id)) return no(404, 'notFound'); g.deleted++; r.writeHead(204, cors); return r.end() }          // Cancel: for good (#418)
        if (u.pathname === '/upload/files' && q.method === 'POST') {
            if (o.off) return no(403, 'domainPolicy')
            if (stumbles('start')) return no(503, 'backendError')
            if (o.full) return no(403, 'storageQuotaExceeded')
            const wanted = JSON.parse(body).id; if (wanted) { assert.ok(g.ids.has(wanted), 'an id that Google gave'); if (g.files.has(wanted)) return no(409, 'fileIdInUse') }          // place-drive.mjs (#508)
            const sid = randomBytes(8).toString('hex'); g.sessions.set(sid, { wanted, name: JSON.parse(body).name, mark: JSON.parse(body).appProperties, size: o.size, data: Buffer.alloc(o.size ?? 0), kept: 0 }); return answer(200, {}, { location: `${g.base}/upload/files?uploadType=resumable&upload_id=${sid}` })
        }
        if (!f) return no(404, 'notFound')
        if (sub && q.method === 'POST') { const late = stumbles('share'); if (late && !o.late503) return no(503, 'backendError'); if (o.noSharing) return no(403, 'publishOutNotPermitted'); const p = JSON.parse(body); assert.deepEqual(p, { type: 'anyone', role: 'reader', allowFileDiscovery: false }); f.permissions.push({ id: 'anyoneWithLink', type: 'anyone' }); if (late) return no(503, 'backendError'); return answer(200, { id: 'anyoneWithLink' }) }
        if (sub && q.method === 'GET') return answer(200, { permissions: f.permissions })
        if (sub && q.method === 'DELETE') { f.permissions = f.permissions.filter(p => p.id !== sub.split('/')[2]); r.writeHead(204, cors); return r.end() }
        if (q.method === 'PATCH' && JSON.parse(body).properties) { const p = JSON.parse(body); assert.deepEqual([Object.keys(p), Object.keys(p.properties)], [['properties'], ['preview']]); f.properties = p.properties; return answer(200, { id }) }          // where its preview is (#840)
        if (q.method === 'PATCH') { if (o.noBin) return no(403, 'insufficientFilePermissions'); const { trashed, ...rest } = JSON.parse(body); assert.ok(typeof trashed === 'boolean'); assert.deepEqual(rest, {}); f.trashed = trashed; return answer(200, { id }) }
        no(400, 'notInThisTest')
    })
    await new Promise(ok => s.listen(0, '127.0.0.1', ok)); g.base = `http://127.0.0.1:${s.address().port}`
    cleanup.push(() => { s.closeAllConnections(); s.close() })
    g.settings = { clientId: CLIENT, apiKey: KEY, signIn: g.base + '/auth', revoke: g.base + '/revoke', drive: g.base + '/drive', upload: g.base + '/upload' }
    return g
}
