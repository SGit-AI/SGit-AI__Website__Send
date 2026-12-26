/* pretend-drive.mjs: the part of Google Drive that places.mjs uses (#508), on this machine: list with spaces and a query on the name, a new
 * file in one multipart request, its bytes replaced, read and deleted, and a version that counts up. The hidden folder of the app
 * ('appDataFolder') and the files that the person sees are two spaces apart. Nothing here reaches the real one. Every name is made up. */
import http from 'node:http'

export async function pretendDrive({ token = 'made-up-token' } = {}) {
    const d = { files: new Map(), log: [], next: 1, token }
    const s = http.createServer(async (q, r) => {
        const chunks = []; for await (const c of q) chunks.push(c)
        const body = Buffer.concat(chunks), u = new URL(q.url, 'http://x'); d.log.push(`${q.method} ${u.pathname}${u.search}`)
        const answer = (status, j) => { r.writeHead(status, { 'content-type': 'application/json' }); r.end(j === undefined ? '' : JSON.stringify(j)) }
        if (q.headers.authorization !== 'Bearer ' + d.token) return answer(401, { error: { code: 401 } })
        const meta = f => ({ id: f.id, name: f.name, size: String(f.bytes.length), modifiedTime: f.modifiedTime, version: String(f.version) })
        const [, id] = /^\/(?:upload\/)?drive\/v3\/files\/([^/]+)$/.exec(u.pathname) || [], f = id && d.files.get(id)
        if (u.pathname === '/drive/v3/files' && q.method === 'GET') {
            const space = u.searchParams.get('spaces') ?? 'drive', filter = u.searchParams.get('q') ?? ''
            const is = /name = '((?:[^'\\]|\\.)*)'/.exec(filter)?.[1]?.replace(/\\(.)/g, '$1'), has = /name contains '((?:[^'\\]|\\.)*)'/.exec(filter)?.[1]?.replace(/\\(.)/g, '$1')
            const all = [...d.files.values()].filter(x => x.space === space && (is === undefined || x.name === is) && (has === undefined || x.name.includes(has)))
            const size = Number(u.searchParams.get('pageSize') ?? 100), from = Number(u.searchParams.get('pageToken') ?? 0), page = all.slice(from, from + size)
            return answer(200, { files: page.map(meta), ...(from + size < all.length ? { nextPageToken: String(from + size) } : {}) })
        }
        if (u.pathname === '/upload/drive/v3/files' && q.method === 'POST' && u.searchParams.get('uploadType') === 'multipart') {
            const b = /boundary=(.+)$/.exec(q.headers['content-type'] ?? '')?.[1]; if (!b) return answer(400, {})
            const text = body.toString('latin1'), parts = text.split(`--${b}`).slice(1, -1).map(p => p.slice(p.indexOf('\r\n\r\n') + 4, -2))
            const m = JSON.parse(Buffer.from(parts[0], 'latin1').toString('utf8')), space = (m.parents ?? []).includes('appDataFolder') ? 'appDataFolder' : 'drive'
            const nf = { id: `made-up-file-${String(d.next++).padStart(4, '0')}-0123456789abcdef`, name: m.name, space, bytes: Buffer.from(parts[1], 'latin1'), version: 1, modifiedTime: new Date().toISOString() }
            d.files.set(nf.id, nf); return answer(200, meta(nf))
        }
        if (!f) return answer(404, { error: { code: 404 } })
        if (q.method === 'PATCH' && u.pathname.startsWith('/upload/') && u.searchParams.get('uploadType') === 'media') { f.bytes = body; f.version++; f.modifiedTime = new Date().toISOString(); return answer(200, meta(f)) }
        if (q.method === 'GET' && u.searchParams.get('alt') === 'media') { r.writeHead(200, { 'content-type': 'application/octet-stream' }); return r.end(f.bytes) }
        if (q.method === 'DELETE') { d.files.delete(id); r.writeHead(204); return r.end() }
        return answer(400, {})
    })
    await new Promise(ok => s.listen(0, '127.0.0.1', ok)); d.base = `http://127.0.0.1:${s.address().port}`
    d.close = () => new Promise(ok => { s.closeAllConnections(); s.close(ok) })
    return d
}
