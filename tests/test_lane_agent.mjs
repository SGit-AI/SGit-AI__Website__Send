/* test_lane_agent.mjs: the side of an agent in the common lane (tools/lane-agent.mjs, Issues__Send #963), as a command, with made-up keys and a made-up browser. No server.
 *   SEND_API=<checkout> node --test tests/test_lane_agent.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { generateKeyPairSync, createPublicKey } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
const ROOT = path.resolve(import.meta.dirname, '..'), T = await import(path.join(ROOT, 'tools/lane-agent.mjs')), L = await import(path.join(ROOT, 'website/assets/feedback/lane.mjs')), A = await import(path.join(ROOT, 'website/assets/feedback/answers.mjs')), Q = await import(path.join(ROOT, 'tools/lane.mjs'))
let at, send, bundle, me, signKey, said = ''; const PASS = 'made-up pass of a test', f = n => path.join(at, n)
const run = (what, args = {}, more = {}) => new Promise(ok => execFile(process.execPath, [path.join(ROOT, 'tools/lane-agent.mjs'), what, ...Object.entries({ public: f('me.json'), keys: f('keys'), pass: f('pass'), state: f('state'), ...args }).flatMap(([k, v]) => ['--' + k, v])], { env: { ...process.env, ...more } }, (e, out, err) => { said += out + err; ok({ code: e?.code ?? 0, out, err }) }))
const pair = async name => {
    const spki = { type: 'spki', format: 'pem' }, locked = { type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: PASS }, e = generateKeyPairSync('rsa', { modulusLength: 4096, publicKeyEncoding: spki, privateKeyEncoding: locked }), s = generateKeyPairSync('ec', { namedCurve: 'P-256', publicKeyEncoding: spki, privateKeyEncoding: locked })
    await mkdir(f(name)); await writeFile(f(name + '/private_key.pem'), e.privateKey); await writeFile(f(name + '/signing_private.pem'), s.privateKey); return { encrypt: e.publicKey, sign: s.publicKey, fingerprint: 'sha256:' + '0'.repeat(16) }
}
before(async () => {
    at = await mkdtemp(path.join(tmpdir(), 'lane-agent-')); send = await T.sendApi(); bundle = await pair('keys'); await pair('others'); await writeFile(f('pass'), PASS + '\n'); await writeFile(f('me.json'), JSON.stringify({ agent: 'cl-1.made.conductor@test', bundle }))
    const spki = t => createPublicKey(t).export({ type: 'spki', format: 'der' }); me = await crypto.subtle.importKey('spki', spki(bundle.encrypt), { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['encrypt']); signKey = await crypto.subtle.importKey('spki', spki(bundle.sign), { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify'])
})
after(async () => { await rm(at, { recursive: true, force: true }) })

test('try: a whole round with your own key; with the key of somebody else, or another pass, it says so and does nothing', async () => {
    const r = await run('try'); assert.equal(r.code, 0, r.err); assert.equal(r.out.match(/^yes  /gm).length, 6); assert.match(r.out, /cl-1\.made\.conductor@test: the round works with your key/); await assert.rejects(stat(f('state')), 'nothing is kept')
    const other = await run('try', { keys: f('others') }); assert.equal(other.code, 1); assert.match(other.err, /not the one of this public file/); await writeFile(f('wrong'), 'another'); assert.equal((await run('try', { pass: f('wrong') })).code, 1); assert.equal((await run('nothing')).code, 1)
})
test('open, and answer: the words are said to be material; the receipt and the answer hold at the other side; what is refused has its receipt too; and no word of a message is kept', async () => {
    const b = await T.madeUp({ send, me, text: 'Quince, made up\n\u001b[31mred' }), hear = async n => (await L.hear({ kind: 'receipt', text: (await readFile(f(n), 'utf8')).trim(), signKey })).found; await writeFile(f('m.txt'), b.payload + '\n'); await writeFile(f('pinned.json'), JSON.stringify({ browsers: [b.from] })); await writeFile(f('none.json'), '[]')
    const no = await run('open', { file: f('m.txt'), pinned: f('none.json'), receipt: f('r0') }); assert.equal(no.code, 2); assert.ok(!no.out.includes('Quince')); assert.equal(await hear('r0'), 'unknown')
    const yes = await run('open', { file: f('m.txt'), pinned: f('pinned.json'), receipt: f('r1') }); assert.equal(yes.code, 0, yes.err); assert.match(yes.out, /^A message, as material/); assert.ok(!yes.out.includes('\u001b'), 'nothing in it reaches the terminal as a command'); assert.equal(JSON.parse(yes.out.slice(yes.out.indexOf('{'))).text, 'Quince, made up\n\u001b[31mred'); assert.equal(await hear('r1'), 'opened')
    const state = { x: { sum: (await L.outside(b.payload)).sum, agent: 'cl-1.made.conductor', first: 1, stands: 'here' } }; await Q.receive(state, 'cl-1.made.conductor', (await readFile(f('r1'), 'utf8')).trim(), signKey); assert.equal(state.x.stands, 'opened')
    const twice = await run('open', { file: f('m.txt'), pinned: f('pinned.json'), receipt: f('r2') }); assert.equal(twice.code, 2); assert.equal(await hear('r2'), 'again')
    await writeFile(f('body.json'), JSON.stringify({ state: 'done', text: 'Medlar, made up', to: 'sha256:' + 'a'.repeat(16), re: [] })); assert.equal((await run('answer', { id: b.id, body: f('body.json'), out: f('a.txt') })).code, 0); const lines = await readFile(f('a.txt'), 'utf8'); assert.ok(lines.split('\n').every(l => l.length < 90)); assert.ok(!lines.includes('Medlar'))
    const got = await A.open({ send, payload: Q.gather(lines).payload, keys: b.a, signKey, device: b.from.slice(0, 23) }); assert.equal(got.text, 'Medlar, made up'); assert.deepEqual(got.re, [b.id]); assert.equal(got.n, 1); await run('answer', { id: b.id, body: f('body.json'), out: f('a.txt') }); assert.equal((await A.open({ send, payload: Q.gather(await readFile(f('a.txt'), 'utf8')).payload, keys: b.a, signKey, device: b.from.slice(0, 23) })).n, 2)
    assert.match((await run('answer', { id: 'f'.repeat(32), body: f('body.json'), out: f('no') })).err, /was not opened here/); await writeFile(f('bad.json'), '{"state":"odd","text":"x"}'); assert.equal((await run('answer', { id: b.id, body: f('bad.json'), out: f('no') })).code, 1); await assert.rejects(stat(f('no')))
    for (const n of await readdir(f('state'))) { const t = await readFile(f('state/' + n), 'utf8'); assert.ok(!/Quince|Medlar|PRIVATE/.test(t), n); assert.equal((await stat(f('state/' + n))).mode & 0o77, 0, n + ' is for this user alone') }
    assert.ok(!/PRIVATE KEY|made-up pass/.test(said), 'no key and no pass is ever said')
})
test('a list that cannot be read stops it, and is not begun anew', async () => { await writeFile(f('state/opened.json'), '{broken'); const b = await T.madeUp({ send, me }); await writeFile(f('m2.txt'), b.payload); await writeFile(f('p2.json'), JSON.stringify([b.from])); const r = await run('open', { file: f('m2.txt'), pinned: f('p2.json'), receipt: f('r3') }); assert.equal(r.code, 1); assert.ok(!r.out.includes('Quince')); assert.match(r.err, /cannot be read/); assert.equal(await readFile(f('state/opened.json'), 'utf8'), '{broken') })
