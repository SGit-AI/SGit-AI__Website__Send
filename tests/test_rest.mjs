/* test_rest.mjs: the page "Use the REST API" and its programs (Issues__Send #289). Each command is taken from the built page and run as it stands there, against the twin of the
 * server (tools/twin/send.mjs) on a local port, and what it made is opened in a browser on /open/. Made-up files and a made-up access key only.
 *
 *   node --test tests/test_rest.mjs          It needs python3 with cryptography and segno, curl and bash. See browser.mjs for the rest */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile, execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WWW, WAIT, start, end, stop, visitor, go, toOpen, look, saved } from './browser.mjs'
import { twin, memory, TWIN_KEY } from '../tools/twin/send.mjs'

try { execFileSync('python3', ['-c', 'import cryptography, segno'], { stdio: 'ignore' }) } catch { stop('python3 with cryptography and segno is not here') }
const AT = path.join(WWW, 'use/rest-api'), md = await readFile(path.join(AT, 'index.md'), 'utf8'), api = JSON.parse(await readFile(path.join(AT, 'openapi.json'), 'utf8'))
/** The commands under one heading of the page, as they stand there. */
const commands = (text, heading) => { const m = new RegExp(`\\n## ${heading}[^\\n]*\\n[^]*?\`\`\`\\w+\\n([^]*?)\\n\`\`\``).exec(text); assert.ok(m, heading); return m[1] }
const API = path.resolve(process.env.SEND_API ?? path.join(ROOT, '..', 'SGit-AI__Website__Send__API'))
const NAME = 'réport & notes.txt', TEXT = 'Made-up numbers for a made-up report: 42.\n'
let box, server, host, log, sg

before(async () => {
    await start(); box = await mkdtemp(path.join(tmpdir(), 'rest-')); sg = twin({ storage: memory() }); log = []
    server = http.createServer(async (q, r) => {
        const parts = []; for await (const p of q) parts.push(p)
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, x-sgraph-access-token, content-type', 'access-control-allow-methods': '*' }
        if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end() }
        const a = await sg.request(q.url, { method: q.method, headers: q.headers, ...!['GET', 'HEAD'].includes(q.method) && { body: Buffer.concat(parts) } })
        log.push({ call: `${q.method} ${q.url}`, headers: q.headers, body: Buffer.concat(parts), status: a.status }); r.writeHead(a.status, { ...Object.fromEntries(a.headers), ...cors }); r.end(Buffer.from(await a.arrayBuffer()))
    })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); host = `http://127.0.0.1:${server.address().port}`
})
after(async () => { server?.closeAllConnections(); server?.close(); await end(); if (box) await rm(box, { recursive: true, force: true }) })

/** A new folder with a file and what the page says to save. */
async function room(name = 'report.pdf') {
    const at = await mkdtemp(path.join(box, 'r-')); await writeFile(path.join(at, name), TEXT)
    for (const f of ['send_file.py', 'send-file.mjs']) await copyFile(path.join(AT, f), path.join(at, f))
    await symlink(API, path.join(at, 'SGit-AI__Website__Send__API')); sg.reset(); log.length = 0; return at
}
/** Runs commands in bash. Only what would leave this machine or change it is taken out: pip and git. The access key and the address of the server are ours. */
const run = (cwd, script, env = {}) => new Promise(ok => execFile('bash', ['-c', 'set -euo pipefail\n' + script.replace(/^(pip install|git clone) .*$/gm, ':').replace('SEND_ACCESS_KEY=...', `SEND_ACCESS_KEY=${env.SEND_ACCESS_KEY ?? TWIN_KEY}`).replace('SEND_HOST=https://send.sgraph.ai', `SEND_HOST=${host}`)],
    { cwd, env: { PATH: process.env.PATH, HOME: process.env.HOME, PYTHONUTF8: '1', SEND_HOST: host, SEND_ACCESS_KEY: TWIN_KEY, ...env } }, (e, out, err) => ok({ code: e?.code ?? 0, out: out + err })))
/** Gives the picture to /open/ in a new browser, and gives { name, body } of what a person saves there. */
async function opened(picture, words) {
    const v = await visitor(), { page } = v; await page.goto('about:blank'); await v.context.addInitScript(h => { if (location.protocol === 'http:') localStorage.setItem('send.sgit.ai.endpoint', h) }, host)
    await toOpen(page); await page.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: picture })
    if (words) { await page.waitForSelector('#unlock-phrase', { timeout: WAIT }); await page.fill('#unlock-phrase', words); await page.press('#unlock-phrase', 'Enter') }
    await page.waitForSelector('#save-file', { timeout: WAIT }); const shown = await page.locator('main').innerText(); const got = await saved(page, () => page.click('#save-file'))
    assert.deepEqual(v.faults, []); await v.context.close(); return { shown, name: got.name, text: got.body.toString() }
}
/** What the server got: no name, no text and no key of the file, and the access key only in a header. */
async function serverKnowsNothing(at, name) {
    const { key } = JSON.parse(await readFile(path.join(at, name + '.private.json'), 'utf8')); assert.match(key, /^[\w-]{43}$/)
    for (const { call, headers, body } of log) { const all = call + JSON.stringify(headers) + body.toString('latin1'); for (const no of [key, 'Made-up numbers', 'report']) assert.ok(!all.includes(no), `${call} has ${no}`); assert.ok(!call.includes(TWIN_KEY) && !body.includes(TWIN_KEY)) }
}
const CALLS = [/^POST \/api\/transfers\/create$/, /^POST \/api\/transfers\/upload\/\w+$/, /^POST \/api\/transfers\/complete\/\w+$/]
const threeCalls = () => { assert.equal(log.length, 3); CALLS.forEach((c, i) => { assert.match(log[i].call, c); assert.equal(log[i].status, 200) }) }

for (const [title, heading] of [['Python', 'Python'], ['JavaScript', 'JavaScript'], ['curl', 'curl']]) test(`${title}: the commands of the page send a file, and it opens in a browser`, async () => {
    const at = await room(), did = await run(at, commands(md, heading)); assert.equal(did.code, 0, did.out); threeCalls(); await serverKnowsNothing(at, 'report.pdf')
    assert.ok(!did.out.includes(TWIN_KEY)); assert.equal((await stat(path.join(at, 'report.pdf.private.json'))).mode & 0o777, 0o600)
    const made = JSON.parse(log[0].body), days = (made.expires_at - Date.now()) / 86400e3; assert.ok(days > 6.9 && days <= 7, `${days} days`)
    const { shown, ...got } = await opened(await readFile(path.join(at, 'report.pdf.png'))); assert.ok(shown.includes('report.pdf')); assert.deepEqual(got, { name: 'report.pdf', text: TEXT })
    if (process.env.SHOTS) { await mkdir(process.env.SHOTS, { recursive: true }); await copyFile(path.join(at, 'report.pdf.png'), path.join(process.env.SHOTS, `rest-${title}.png`)) }
})
for (const program of ['python3 send_file.py send', 'node send-file.mjs']) test(`${program}: a passphrase, and a name with other letters`, async () => {
    const at = await room(NAME), words = '  six  made-up words é here now ', did = await run(at, `${program} '${NAME}'`, { SEND_WORDS: words }); assert.equal(did.code, 0, did.out); assert.match(did.out, /with your passphrase/)
    const got = await opened(await readFile(path.join(at, NAME + '.png')), 'six made-up words é here now'); assert.equal(got.text, TEXT); assert.ok(got.shown.includes(NAME), got.shown)          // the page shows the name. The name of the saved file depends on the language of the machine
})
test('check it and take it back, with Python, whoever sent it', async () => {
    for (const program of ['python3 send_file.py send', 'node send-file.mjs']) {
        const at = await room(); assert.equal((await run(at, `${program} report.pdf`)).code, 0)
        let did = await run(at, 'python3 send_file.py open report.pdf && cat report.pdf.opened', { SEND_ACCESS_KEY: '' }); assert.equal(did.code, 0, did.out); assert.ok(did.out.includes(TEXT))
        did = await run(at, 'python3 send_file.py delete report.pdf'); assert.equal(did.code, 0, did.out)
        did = await run(at, 'python3 send_file.py open report.pdf'); assert.equal(did.code, 1); assert.match(did.out, /The server said 404/)
    }
})
test('a wrong access key: the program says 401 and stops, and does not print the key', async () => {
    for (const script of ['python3 send_file.py send report.pdf', 'node send-file.mjs report.pdf', commands(md, 'curl')]) {
        const at = await room(), did = await run(at, script, { SEND_ACCESS_KEY: 'wrong-made-up-key' }); assert.notEqual(did.code, 0); assert.match(did.out, /401|access token required/); assert.ok(!did.out.includes('wrong-made-up-key')); assert.equal(log.length, 1)
    }
})
test('the example for a web page, on /use/', async () => {
    sg.reset(); log.length = 0; const code = commands(await readFile(path.join(WWW, 'use/index.md'), 'utf8'), 'From a page').replace("'https://send.sgraph.ai'", `'${host}'`)
    const v = await visitor({ bypassCSP: true }), p = v.page; await go(p, '/not-a-page'); await p.setContent(`<!doctype html><script>const accessToken = '${TWIN_KEY}', bytes = new TextEncoder().encode(${JSON.stringify(TEXT)})</script>${code}`)
    await p.waitForSelector('#qr svg', { timeout: WAIT }); const shot = await p.locator('#qr svg').screenshot(); await v.context.close()
    const { shown, ...got } = await opened(shot); assert.ok(shown.includes('report.pdf')); assert.deepEqual(got, { name: 'report.pdf', text: TEXT })
})
test('openapi.json: every address answers in the twin as it says, and the page shows each one', async () => {
    await room(); const hash = async s => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('hex'), KEY = { 'x-sgraph-access-token': TWIN_KEY }
    const seen = {}, ask = async (method, at, id, init = {}) => { const a = await sg.request(at.replace('{transfer_id}', id), { method: method.toUpperCase(), ...init }); (seen[`${method} ${at}`] ||= new Set()).add(String(a.status)); return a }
    const T = '/api/transfers/', create = body => ask('post', T + 'create', '', { headers: { ...KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) }), id = 'made0up0id', secret = 'a made-up delete secret'
    await ask('post', T + 'create', '', { body: '{}' }); await create({ transfer_id: id, max_downloads: 2, delete_auth_hash: await hash(secret) }); await create({ transfer_id: id })
    for (const [method, verb, extra] of [['post', 'upload', { body: 'x' }], ['post', 'complete', {}], ['delete', 'delete', {}]]) { const at = `${T}${verb}/{transfer_id}`; await ask(method, at, id, extra); await ask(method, at, 'nobody0has0this', { ...extra, headers: KEY }) }
    await ask('post', T + 'upload/{transfer_id}', id, { headers: KEY, body: 'x' }); await ask('post', T + 'upload/{transfer_id}', id, { headers: KEY, body: new Uint8Array(4_600_000) }); await ask('post', T + 'complete/{transfer_id}', id, { headers: KEY })
    const info = await (await ask('get', T + 'info/{transfer_id}', id)).json(); for (const k of Object.keys(api.paths[T + 'info/{transfer_id}'].get.responses[200].content['application/json'].example)) assert.ok(k in info, `info says ${k}`)
    for (const verb of ['info', 'download', 'download-base64']) await ask('get', `${T}${verb}/{transfer_id}`, 'nobody0has0this')
    for (const verb of ['download', 'download-base64']) await ask('get', `${T}${verb}/{transfer_id}`, id)
    for (const verb of ['download', 'download-base64']) await ask('get', `${T}${verb}/{transfer_id}`, id)
    await ask('delete', T + 'delete/{transfer_id}', id, { headers: { ...KEY, 'x-sgraph-transfer-delete-auth': 'wrong' } }); await ask('delete', T + 'delete/{transfer_id}', id, { headers: { ...KEY, 'x-sgraph-transfer-delete-auth': secret } }); await ask('get', '/api/info/health', '')
    const says = {}; for (const [at, ways] of Object.entries(api.paths)) for (const [method, what] of Object.entries(ways)) {
        says[`${method} ${at}`] = Object.keys(what.responses).sort(); assert.ok(what.summary && what.description, at); assert.ok(md.includes(`| ${method.toUpperCase()} **${at.replace('/api/transfers/', '').replace('{transfer_id}', '{id}')}** |`), `the page has ${at}`)
        assert.equal(!!what.security, says[`${method} ${at}`].includes('401'), `${at}: an access key, or none`)
    }
    assert.deepEqual(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v].sort()])), says)
    for (const f of Object.values(api.components.schemas.Create.properties)) assert.ok(f.description)
})
test('the page: no link with a key in it, and it looks right on a computer and on a phone', async () => {
    const all = md + await readFile(path.join(AT, 'send_file.py')) + await readFile(path.join(AT, 'send-file.mjs')) + await readFile(path.join(WWW, 'use/index.md')) + await readFile(path.join(WWW, 'use/agents/index.md'))
    assert.doesNotMatch(all, /\/open\/#|transferLink|access_token=/)
    for (const [name, viewport] of [['rest-computer', { width: 1280, height: 900 }], ['rest-phone', { width: 360, height: 780 }]]) for (const colorScheme of ['light', 'dark']) { const v = await visitor({ viewport, colorScheme }); await go(v.page, '/use/rest-api/'); await look(v.page, `${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close() }
})
