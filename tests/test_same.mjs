/* test_same.mjs: a run here ends as at GitHub (same.mjs, chromium.mjs), its last words are every red line (progress.mjs), and the short set is what found most (quick.mjs, found.json). Issues__Send #535.
 *   node --test tests/test_same.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { NOWHERE, chromium, launch } from './chromium.mjs'
import { redList, reds } from './progress.mjs'
import { cost, key, quick, unknown } from './quick.mjs'
import { FONTS, same } from './same.mjs'

const HERE = import.meta.dirname, read = f => JSON.parse(readFileSync(path.join(HERE, f), 'utf8')), clean = () => { const e = { ...process.env }; for (const k of ['NODE_TEST_CONTEXT', 'SAME', 'SAME_FONTS', 'GITHUB_ACTIONS', 'LATE']) delete e[k]; return e }

test('the letters: a page here is drawn with those of GitHub, and with no other, whatever list of fonts this machine has', async t => {
    if (process.env.SAME === 'no') return t.skip('SAME=no')
    const b = await launch(), p = await b.newPage(); await p.setContent('<p id=a style="font:20px system-ui,Roboto,sans-serif">Identidade</p><p id=b style="font:20px Arial">Identidade</p><p id=c style="font:20px Georgia,serif">Identidade</p><p id=d style="font:20px Menlo,monospace">Identidade</p>')
    const s = await p.context().newCDPSession(p); await s.send('DOM.enable'); await s.send('CSS.enable'); const { root } = await s.send('DOM.getDocument'), used = []
    for (const id of 'abcd') { const { nodeId } = await s.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${id}` }); used.push((await s.send('CSS.getPlatformFontsForNode', { nodeId })).fonts.map(f => f.familyName).join()) }
    await b.close(); assert.deepEqual(used, ['DejaVu Sans', 'Liberation Sans', 'Liberation Serif', 'DejaVu Sans Mono'])
    assert.equal(process.env.TZ, 'UTC'); assert.equal(new Date(2026, 6, 1).getTimezoneOffset(), 0)
})
test('a machine without these fonts, one without fontconfig, GitHub itself, and SAME=no: it says what is so, and changes nothing that it cannot', () => {
    const some = same({}, { fonts: () => new Map([['DejaVuSans.ttf', '/x/DejaVuSans.ttf']]) }); assert.equal(some.env.FONTCONFIG_FILE, undefined); assert.match(some.says, /Missing: .*LiberationSans-Regular\.ttf.*apt-get install fonts-dejavu-core fonts-liberation/); assert.equal(some.env.TZ, 'UTC')
    assert.match(same({}, { fonts: () => null }).says, /no fontconfig/); assert.equal(same({ GITHUB_ACTIONS: 'true' }, { fonts: () => assert.fail('not asked') }).env.FONTCONFIG_FILE, undefined)
    assert.deepEqual(same({ SAME: 'no' }).env, {}); assert.equal(new Set(FONTS).size, 20); const ci = readFileSync(path.join(HERE, '../.github/workflows/ci.yml'), 'utf8'); for (const m of ci.matchAll(/(?:sans-serif|serif|monospace):(DejaVu\w+\.ttf)/g)) assert.ok(FONTS.includes(m[1]), `ci.yml wants ${m[1]}`)
})
test('no page of a test reaches another machine, a route of the test comes first, and --late makes code of ours late', async () => {
    const s = http.createServer((q, r) => { r.writeHead(200, { 'content-type': q.url.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(q.url.endsWith('.js') ? 'window.came = performance.now()' : '<title>x</title><script src="/a.js"></script>') }); await new Promise(ok => s.listen(0, '127.0.0.1', ok))
    const at = `http://localhost:${s.address().port}/`, ask = "const { launch } = await import(process.argv[1]); const b = await launch(), p = await b.newPage(); await p.context().route('https://mine.example/**', r => r.fulfill({ body: 'mine', headers: { 'access-control-allow-origin': '*' } })); await p.goto(process.argv[2]); console.log(JSON.stringify(await p.evaluate(async () => ({ other: (await fetch('https://conductor.agents.sovereignweb.site/x.json')).status, mine: await (await fetch('https://mine.example/')).text(), came: window.came })))); await b.close()"
    const go = env => new Promise(async ok => { const { spawn } = await import('node:child_process'), c = spawn(process.execPath, ['--input-type=module', '-e', ask, new URL('chromium.mjs', import.meta.url).href, at], { env: { ...clean(), ...env } }); let out = ''; c.stdout.on('data', d => { out += d }); c.stderr.on('data', d => { out += d }); c.on('close', () => ok(out)) })
    try { const [plain, late] = (await Promise.all([go({}), go({ LATE: '900' })])).map(t => JSON.parse(t)); assert.equal(plain.other, 204); assert.equal(plain.mine, 'mine'); assert.ok(late.came >= 900, `the code came after ${late.came} ms`) } finally { s.closeAllConnections(); s.close() }
})
test('what a page sends while it is closed or left reaches nobody, with a proxy on this machine and without one', async () => {
    const heard = [], s = http.createServer((q, r) => { heard.push(q.url); r.writeHead(204).end() }); s.on('connect', (q, k) => { heard.push(q.url); k.on('error', () => {}); k.end('HTTP/1.1 502 no\r\n\r\n') }); await new Promise(ok => s.listen(0, '127.0.0.1', ok)); const at = `127.0.0.1:${s.address().port}`
    const html = `<script>const go = why => { for (const to of ['http://notes.example/', 'https://notes.example/']) { navigator.sendBeacon(to + 'beacon-' + why, 'x'); fetch(to + 'fetch-' + why, { method: 'POST', body: 'x', keepalive: true, mode: 'no-cors' }).catch(() => {}) } }; addEventListener('pagehide', () => go('hide')); document.addEventListener('visibilitychange', () => go('seen')); go('now')</script>`
    const proxy = { ...process.env, http_proxy: `http://${at}`, https_proxy: `http://${at}`, HTTP_PROXY: `http://${at}`, HTTPS_PROXY: `http://${at}`, no_proxy: '', NO_PROXY: '' }, none = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/_proxy$/i.test(k)))
    const ways = { close: p => p.close(), person: p => p.close({ runBeforeUnload: true }), left: p => p.goto('about:blank'), on: p => p.goto('http://page.example/next'), context: p => p.context().close() }
    const out = async (env, args) => {          // what gets out, with a route that answers everything
        heard.length = 0; const how = { env, args }, b = await chromium.launch(how).catch(() => chromium.launch({ ...how, executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })), said = {}
        for (const [name, end] of Object.entries(ways)) { const c = await b.newContext(), p = await c.newPage(), n = heard.length; await c.route('**/*', r => r.fulfill(new URL(r.request().url()).host === 'page.example' ? { contentType: 'text/html', body: html } : { status: 204 })); await p.goto('http://page.example/'); await end(p); await new Promise(ok => setTimeout(ok, 400)); await c.close().catch(() => {}); said[name] = heard.length - n }
        await b.close(); return said
    }
    const nobody = Object.fromEntries(Object.keys(ways).map(k => [k, 0])), straight = [`--host-resolver-rules=MAP notes.example ${at}`, '--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWarn,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights']          // the trap is on this machine, and Chromium keeps a page from elsewhere away from that
    try {
        assert.ok((await out(proxy, [])).close > 0, 'without the dead proxy a note gets out: the trap works'); assert.ok((await out(none, straight)).close > 0, 'and without a proxy too')
        assert.deepEqual(await out(proxy, NOWHERE), nobody); assert.deepEqual(await out(none, [...straight, ...NOWHERE]), nobody)
    } finally { s.closeAllConnections(); s.close() }
    for (const f of readdirSync(HERE).filter(f => /\.mjs$/.test(f) && !/^(chromium|test_same)\.mjs$/.test(f))) for (const m of readFileSync(path.join(HERE, f), 'utf8').matchAll(/chromium\.launch\w*\([^)]*\)/g)) assert.ok(/args: NOWHERE|\bhow\b/.test(m[0]), `${f} starts a browser of its own, with a network: ${m[0].slice(0, 80)}`)
})
test('every red line of a part is kept, with its place and what it says, and one that is only red because of another is not', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'reds-')), file = path.join(dir, 'test_made_up.mjs'), notes = path.join(dir, 'notes'), env = clean()
    writeFileSync(file, `import { after, describe, test } from 'node:test'\nimport assert from 'node:assert/strict'\ntest('good', () => {})\ndescribe('a suite', () => {\n  test('one', () => assert.equal(1, 2, 'one is not two'))\n  test('two', async t => { await t.test('inside', () => { throw new Error('first\\nsecond') }) })\n})\ntest('three', () => assert.ok(false, 'no'))\nafter(() => { throw new Error('the policy refused it') })`)
    try {
        spawnSync(process.execPath, ['--test', `--test-reporter=${new URL('progress.mjs', import.meta.url).href}`, `--test-reporter-destination=${notes}`, file], { env }); const r = reds(readFileSync(notes, 'utf8'))
        assert.deepEqual(r.map(x => x.name), ['one', 'inside', 'three', 'the end of the file, after its tests']); assert.deepEqual(r.map(x => x.at), ['tests/test_made_up.mjs:5', 'tests/test_made_up.mjs:6', 'tests/test_made_up.mjs:8', 'tests/test_made_up.mjs:9'])
        assert.match(r[0].says, /^one is not two/); assert.equal(r[1].says, 'first / second')
        const text = redList([{ name: 'made up, all', why: 'x', reds: r, again: 'node tests/run.mjs made_up:all' }, { name: 'other', why: 'it was stopped after 180 seconds', reds: [r[0]], stopped: true, again: 'y' }]); assert.match(text, /^ALL THAT IS RED: 5 lines in 2 parts\n/); for (const x of r) assert.ok(text.includes(x.name)); assert.match(text, /it was stopped after 180 seconds\n {4}again: y$/)
        assert.equal(redList([]), ''); assert.match(redList([{ name: 'z', why: 'it skipped', reds: [], again: 'a' }]), /1 line in 1 part\n\n {2}z\n {4}it skipped/)
    } finally { rmSync(dir, { recursive: true, force: true }) }
})
test('run.mjs says them all at its end, and a hint for a suite without parts is a command that works', () => {
    const run = readFileSync(path.join(HERE, 'run.mjs'), 'utf8'); assert.match(run, /redList\(\[\.\.\.gate, \.\.\.bad\]\)/); assert.match(run, /p\.part \? `:\$\{p\.part\}` : ''/); assert.ok(existsSync(path.join(HERE, 'found.json')))
})
test('the short set fits its time, takes what found most for its seconds, and every line of found.json names parts that exist', () => {
    const { parts } = read('parts.json'), { reds: before } = read('found.json'); assert.deepEqual(unknown(parts, before), [], 'found.json names a part that is not there'); assert.equal(new Set(before.map(r => r.run)).size, before.length, 'a run is there twice')
    for (const r of before) { assert.match(r.day, /^20\d\d-\d\d-\d\d$/); assert.match(r.version, /^v\d+\.\d+\.\d+$/); assert.ok(r.parts.length && r.what); assert.ok(['letters', 'early', 'words', 'page', 'list', 'browser'].includes(r.kind), r.kind) }
    const s = quick(parts, before, 800); assert.ok(s.parts.reduce((n, p) => n + cost(p), 0) <= 800); assert.equal(new Set(s.parts.map(key)).size, s.parts.length); assert.ok(s.found > quick(parts, before, 200).found)
    assert.equal(cost({ seconds: 10 }), 12); assert.equal(cost({ seconds: 10, here: 40 }), 40); const made = [['a', 10], ['b', 100], ['c', 10], ['d', 10]].map(([file, seconds]) => ({ file, part: 'all', seconds })), was = [['a:all', 'c:all'], ['b:all'], ['b:all'], ['a:all'], ['c:all']].map(p => ({ parts: p })), q = quick(made, was, 40)
    assert.deepEqual(q.parts.map(p => p.file), ['a', 'c']); assert.equal(q.found, 3); assert.equal(q.of, 5); assert.deepEqual(unknown(made, [{ parts: ['x:all'] }]), ['x:all'])
})
