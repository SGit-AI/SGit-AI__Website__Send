/* test_rest.mjs: the page "Use the REST API" and its programs (Issues__Send #289). Each command is taken from the built page and run as it stands there, against the twin of the
 * server (tools/twin/send.mjs) on a local port, and what it made is opened in a browser on /open/. Made-up files and a made-up access key only.
 *
 *   node --test tests/test_rest.mjs          It needs python3 with cryptography and segno, curl and bash. See browser.mjs for the rest */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile, execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { ROOT, WWW, WAIT, start, end, stop, visitor, go, toOpen, look, saved, says, agents } from './browser.mjs'
import { twin, memory, TWIN_KEY } from '../tools/twin/send.mjs'

try { execFileSync('python3', ['-c', 'import cryptography, segno'], { stdio: 'ignore' }) } catch { stop('run this first: python3 -m pip install cryptography segno') }
const AT = path.join(WWW, 'use/rest-api'), md = await readFile(path.join(AT, 'index.md'), 'utf8'), api = JSON.parse(await readFile(path.join(AT, 'openapi.json'), 'utf8'))
/** The commands under one heading of the page, as they stand there. */
const commands = (text, heading) => { const part = text.split(/\n## /).find(p => p.startsWith(heading)), all = [...part?.matchAll(/```\w+\n([^]*?)\n```/g) ?? []].map(m => m[1]); assert.ok(all.length, heading); return all.join('\n') }
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')).release)
const NAME = 'réport & notes.txt', TEXT = 'Made-up numbers for a made-up report: 42.\n'
let box, server, host, log, sg

before(async () => {
    await start(); box = await mkdtemp(path.join(tmpdir(), 'rest-'))
    // api.send.sgit.ai for the program in Node: the checkout of the release, and no network. BAD: a file that somebody changed. Each file that was asked for is written down
    await writeFile(path.join(box, 'release.mjs'), `import { appendFileSync, readFileSync } from 'node:fs'\nconst real = fetch, R = 'https://api.send.sgit.ai/v0.1.3/'\nglobalThis.fetch = async (u, i) => { if (!String(u).startsWith(R)) return real(u, i); const f = String(u).slice(R.length); appendFileSync('asked.txt', f + '\\n'); return new Response(readFileSync(${JSON.stringify(RELEASE)} + '/' + f) + (f === process.env.BAD ? ' ' : '')) }\n`)
    sg = twin({ storage: memory() }); log = []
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
    sg.reset(); log.length = 0; return at
}
/** Runs commands in bash. Only pip is taken out. The access key, which is also what is typed, and the address of the server are ours. */
const run = (cwd, script, env = {}) => new Promise(ok => { const child = execFile('bash', ['-c', 'set -euo pipefail\n' + script.replace(/^pip install .*$/gm, ':').replace('SEND_HOST=https://send.sgraph.ai', `SEND_HOST=${host}`)],
    { cwd, env: { PATH: process.env.PATH, HOME: process.env.HOME, PYTHONUTF8: '1', NODE_OPTIONS: `--import=${path.join(box, 'release.mjs')}`, SEND_HOST: host, SEND_ACCESS_KEY: TWIN_KEY, ...env } }, (e, out, err) => ok({ code: e?.code ?? 0, out: out + err })); child.stdin.on('error', () => {}); child.stdin.end((env.SEND_ACCESS_KEY ?? TWIN_KEY) + '\n') })
/** Gives the picture, or the two pictures of a pair one after the other, to /open/ in a new browser, and gives { name, body } of what a person saves there. own: a private key that the browser holds. */
async function opened(pictures, { own = null } = {}) {
    const v = await visitor(), { page } = v; await page.goto('about:blank'); await v.context.addInitScript(h => { if (location.protocol === 'http:') localStorage.setItem('send.sgit.ai.endpoint', h) }, host)
    await toOpen(page); if (own) await page.evaluate(async text => { const { myKeys } = await import('/assets/app/keystore.js'), s = await import('/api/v0.1.3/send/send-keys.js'), k = await s.importPrivateKey(text); await myKeys.put({ fingerprint: k.fingerprint ?? await s.fingerprint(k.publicKey), privateKey: k.privateKey, publicText: await s.publicKeyText(k.publicKey), created: '2026-12-31', backup: true }) }, own)
    for (const [i, picture] of [pictures].flat().entries()) { if (i) await page.waitForSelector('#pair-next', { timeout: WAIT }); await page.setInputFiles('#open-picture', { name: `p${i}.png`, mimeType: 'image/png', buffer: picture }) }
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
    assert.match(did.out, /report\.pdf\.png and report\.pdf\.key\.png open it at https:\/\/send\.sgit\.ai\/open\/, together\. Send them by two different ways/)
    const { shown, ...got } = await opened([await readFile(path.join(at, 'report.pdf.png')), await readFile(path.join(at, 'report.pdf.key.png'))]); assert.ok(shown.includes('report.pdf')); assert.deepEqual(got, { name: 'report.pdf', text: TEXT })
    if (process.env.SHOTS) { await mkdir(process.env.SHOTS, { recursive: true }); await copyFile(path.join(at, 'report.pdf.png'), path.join(process.env.SHOTS, `rest-${title}.png`)) }
})
const lamp = agents.find(a => a.id === 'lamp'), exists = f => stat(f).then(() => true, () => false)
for (const program of ['python3 send_file.py send', 'node send-file.mjs']) {
    test(`${program}: SEND_WORDS is set, so it stops before it sends anything, and says what to use now (#522 step 5)`, async () => {
        const at = await room(), did = await run(at, `${program} report.pdf`, { SEND_WORDS: 'six made-up words' }); assert.notEqual(did.code, 0); assert.match(did.out, /SEND_WORDS is set[\s\S]*Nothing was sent[\s\S]*two pictures[\s\S]*--for THEIR-KEY[\s\S]*--anybody/)
        assert.equal(log.length, 0); assert.ok(!await exists(path.join(at, 'report.pdf.png'))); assert.ok(!await exists(path.join(at, 'report.pdf.encrypted')))
    })
    test(`${program} --anybody, and a name with other letters: one picture for whoever has it`, async () => {
        const at = await room(NAME); await writeFile(path.join(at, NAME + '.key.png'), 'from before'); const did = await run(at, `${program} '${NAME}' --anybody`); assert.equal(did.code, 0, did.out); assert.match(did.out, /for whoever has it/); assert.ok(!await exists(path.join(at, NAME + '.key.png')), 'a key picture from before is gone')
        const got = await opened(await readFile(path.join(at, NAME + '.png'))); assert.equal(got.text, TEXT); assert.ok(got.shown.includes(NAME), got.shown)          // the page shows the name. The name of the saved file depends on the language of the machine
    })
    test(`${program} --for THEIR-KEY: only their key opens it; a file that is no public key stops it before anything is sent`, async () => {
        const at = await room(); await writeFile(path.join(at, 'lamp.txt'), lamp.publicKey + '\n'); await writeFile(path.join(at, 'wrong.txt'), 'not a key')
        let did = await run(at, `${program} report.pdf --for wrong.txt`); assert.notEqual(did.code, 0); assert.match(did.out, /is not a public key[\s\S]*Nothing was sent/); assert.equal(log.length, 0)
        did = await run(at, `${program} report.pdf --for lamp.txt`); assert.equal(did.code, 0, did.out); assert.ok(did.out.includes(`only with the key ${lamp.fingerprint}`), did.out)
        const png = await readFile(path.join(at, 'report.pdf.png')); assert.equal((await opened(png, { own: lamp.privateKey })).text, TEXT)
        const v = await visitor(); await toOpen(v.page); await v.page.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: png }); await says(v.page, '#no-key', new RegExp(lamp.fingerprint)); await v.context.close()
    })
}
test('check it and take it back, with Python, whoever sent it', async () => {
    for (const program of ['python3 send_file.py send', 'node send-file.mjs']) {
        const at = await room(); assert.equal((await run(at, `${program} report.pdf`)).code, 0)
        let did = await run(at, 'python3 send_file.py open report.pdf && cat report.pdf.opened', { SEND_ACCESS_KEY: '' }); assert.equal(did.code, 0, did.out); assert.ok(did.out.includes(TEXT))
        did = await run(at, 'python3 send_file.py delete report.pdf'); assert.equal(did.code, 0, did.out)
        did = await run(at, 'python3 send_file.py open report.pdf'); assert.equal(did.code, 1); assert.match(did.out, /The server said 404/)
    }
})
/** Runs a command in a terminal of its own, and types an answer after each question. Gives what stood on the screen. */
const typed = (cwd, command, answers) => new Promise((ok, no) => execFile('python3', ['-c', `import os, pty, sys, time
pid, fd = pty.fork()
if pid == 0: os.execvp(sys.argv[1], sys.argv[1:])
screen, answers = b'', ${JSON.stringify(answers)}
while True:
    try: data = os.read(fd, 4096)
    except OSError: break
    if not data: break
    screen += data
    if answers and screen.endswith(b': '): time.sleep(.3); os.write(fd, answers.pop(0).encode() + b'\\r')
sys.stdout.buffer.write(screen); sys.exit(os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1]))`, ...command], { cwd, timeout: WAIT, env: { PATH: process.env.PATH, HOME: process.env.HOME, PYTHONUTF8: '1', NODE_OPTIONS: `--import=${path.join(box, 'release.mjs')}`, SEND_HOST: host } }, (e, out, err) => e ? no(new Error(out + err)) : ok(out)))
for (const command of [['python3', 'send_file.py', 'send', 'report.pdf'], ['node', 'send-file.mjs', 'report.pdf']]) test(`${command[0]}: it asks for the access key and does not show it, and asks for no words`, async () => {
    const at = await room(), screen = await typed(at, command, [TWIN_KEY]); threeCalls(); await serverKnowsNothing(at, 'report.pdf')
    assert.match(screen, /access key \(it is not shown\)/); assert.doesNotMatch(screen, /passphrase/i); assert.match(screen, /together/); assert.ok(!screen.includes(TWIN_KEY), screen)
    assert.equal((await opened([await readFile(path.join(at, 'report.pdf.key.png')), await readFile(path.join(at, 'report.pdf.png'))])).text, TEXT, 'the key picture first')
})
test('files with a key in them are always new, and only their owner can read them', async () => {
    for (const script of ['python3 send_file.py send report.pdf', 'node send-file.mjs report.pdf', commands(md, 'curl')]) {
        const at = await room(), old = ['report.pdf.private.json', 'key.txt']; for (const f of old) await writeFile(path.join(at, f), 'old', { mode: 0o644 })
        const did = await run(at, script); assert.equal(did.code, 0, did.out); for (const f of script.includes('key.txt') ? old : old.slice(0, 1)) { const s = await stat(path.join(at, f)); assert.equal(s.mode & 0o777, 0o600, `${script.slice(0, 30)} ${f}`); assert.notEqual(await readFile(path.join(at, f), 'utf8'), 'old') }
    }
})
test('the program in Node runs only the code that we released', async () => {
    const program = await readFile(path.join(AT, 'send-file.mjs'), 'utf8'), list = await readFile(path.join(ROOT, 'tools/api-manifest.json')); assert.ok(program.includes(createHash('sha256').update(list).digest('hex')), 'the hash of the list of this release'); assert.ok(program.includes(path.basename(RELEASE)))
    const asked = async at => (await readFile(path.join(at, 'asked.txt'), 'utf8').catch(() => '')).split('\n').filter(Boolean)
    for (const BAD of ['manifest.json', 'send/send-crypto.js']) { const at = await room(), did = await run(at, 'node send-file.mjs report.pdf', { BAD }); assert.equal(did.code, 1); assert.match(did.out, /is not the file that we released/); assert.equal(log.length, 0) }
    const at = await room(); assert.equal((await run(at, 'node send-file.mjs report.pdf')).code, 0); const first = (await asked(at)).length; assert.ok(first > 10)
    await run(at, 'node send-file.mjs report.pdf'); assert.equal((await asked(at)).length, first, 'the second time nothing is asked for')
    await writeFile(path.join(at, 'send-v0.1.3/send/send-crypto.js'), 'throw new Error("changed")'); const did = await run(at, 'node send-file.mjs report.pdf'); assert.equal(did.code, 0, did.out); assert.deepEqual((await asked(at)).slice(first), ['send/send-crypto.js'], 'a file that was changed here comes again')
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
