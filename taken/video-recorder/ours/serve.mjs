/* serve.mjs: the recorder on this machine, as its own site would serve it (Issues__Send #416). Only the page, our files and the copy are served,
 * and nothing else of this folder; of the copy, not the files that a patched file of ours stands in for.   node serve.mjs [port]   then open http://localhost:<port>/ */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const HERE = import.meta.dirname, ROOT = path.dirname(HERE)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' }
const SERVED = [['/copy/files/', path.join(ROOT, 'copy', 'files')], ['/ours/', HERE]]
const OURS = /^(?!.*[\\/]page\.html$).*\.(js|css|html)$/          // of ours: the files that the page loads, never the tests, the notes, make.py or page.html (what make.py fills in)
const REPLACED = new Set(Object.keys(JSON.parse(readFileSync(path.join(HERE, 'patches.json'), 'utf8')).files).map(p => path.join(ROOT, 'copy', 'files', p)))          // a file of theirs that a patched one stands in for is not served

export function serve(port = 0) {
    const server = createServer(async (req, res) => {
        const url = new URL(req.url, 'http://localhost'), p = decodeURIComponent(url.pathname)
        let file = null
        if (p === '/') file = path.join(HERE, 'index.html')
        else for (const [prefix, dir] of SERVED) if (p.startsWith(prefix)) { const f = path.resolve(dir, p.slice(prefix.length)); if (f.startsWith(dir + path.sep) && (prefix !== '/ours/' || OURS.test(f)) && !REPLACED.has(f)) file = f }
        try { if (!file) throw 0; const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff' }); res.end(body) }
        catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not here') }
    })
    return new Promise(ok => server.listen(port, '127.0.0.1', () => ok(server)))
}

if (process.argv[1] === import.meta.filename) { const s = await serve(Number(process.argv[2] ?? 8416)); console.log(`http://localhost:${s.address().port}/`) }
