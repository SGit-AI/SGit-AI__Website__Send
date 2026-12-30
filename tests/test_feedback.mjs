/* test_feedback.mjs: one message of feedback (Issues__Send #228), envelope.mjs, in Node: signed by a device, encrypted for the reader of the lane,
 * and refused when anything about it is wrong. Every key, page and word is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_feedback.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
const http = await import('node:http'), { execFile } = await import('node:child_process'), { mkdtemp, writeFile: put, readFile: get, readdir: list } = await import('node:fs/promises'), os = await import('node:os')
const E = await import(path.join(ROOT, 'website/assets/feedback/envelope.mjs')), T = await import(path.join(ROOT, 'tools/feedback.mjs')), U = await import(path.join(ROOT, 'website/assets/feedback/setup.mjs'))
const RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
const made = (over = {}) => E.record({ on: '/admin/media/', version: 'v0.2.14', w: 1280, h: 800, text: 'The made-up tulip picture is too dark.', ...over })

let reader, other, device, stranger, signers, readerExportable
before(async () => {
    [reader, other] = await Promise.all([1, 2].map(() => crypto.subtle.generateKey(RSA, false, ['encrypt', 'decrypt'])));
    [device, stranger] = await Promise.all([E.makeSigner(), E.makeSigner()])
    signers = new Map([[await E.signerOf(device.publicKey), device.publicKey]]); readerExportable = await crypto.subtle.generateKey(RSA, true, ['encrypt', 'decrypt'])
})
const sealed = (r = made(), signer = device, card = null) => E.seal({ send, record: r, signer, to: { encryptKey: reader.publicKey }, card })
const opened = (payload, more = {}) => E.open({ send, payload, privateKey: reader.privateKey, me: reader.publicKey, signers, ...more })
const fails = async (p, code) => assert.rejects(p, e => e instanceof E.EnvelopeError && e.code === code, code)

describe('feedback: one message, signed and encrypted', () => {
    test('what is sealed opens for its reader, the same, with the signer named; nothing of it is readable on the way', async () => {
        const r = made({ image: { type: 'image/png', bytes: new Uint8Array([137, 80, 78, 71, 1, 2, 3]) } }), payload = await sealed(r)
        const got = await opened(payload); assert.deepEqual(got.record, r); assert.equal(got.signer, await E.signerOf(device.publicKey)); assert.equal(got.card, null)
        const raw = Buffer.from(payload, 'base64').toString('latin1'); for (const s of ['tulip', 'admin/media', 'v0.2.14', 'sha256:']) assert.ok(!raw.includes(s), 'not readable: ' + s)
        assert.match(r.id, /^[0-9a-f]{32}$/); assert.notEqual(made().id, made().id, 'a fresh id every time, so a repeat is seen')
    })
    test('a signer whose card was never handed over: kept apart, with the card it brought, never trusted', async () => {
        const card = new Uint8Array([9, 9, 9]), e = await opened(await sealed(made(), stranger, card)).catch(x => x)
        assert.equal(e.code, 'unknown'); assert.equal(e.signer, await E.signerOf(stranger.publicKey)); assert.deepEqual(e.card, card)
    })
    test('a signature that does not fit: another key under a known name, or one byte changed anywhere', async () => {
        await fails(opened(await sealed(), { signers: new Map([[await E.signerOf(device.publicKey), stranger.publicKey]]) }), 'unsigned')
        const bytes = Buffer.from(await sealed(), 'base64'); for (const at of [0, 3, 9 + 100, bytes.length - 1]) { const b = Buffer.from(bytes); b[at] ^= 1; await assert.rejects(opened(b.toString('base64')), e => ['damaged', 'forOther', 'newer'].includes(e.code), 'byte ' + at) }
    })
    test('for another key, from a newer Send, damaged text, or too large: each said so', async () => {
        await fails(E.open({ send, payload: await sealed(), privateKey: other.privateKey, me: other.publicKey, signers }), 'forOther')
        const b = Buffer.from(await sealed(), 'base64'); b[0] = 3; await fails(opened(b.toString('base64')), 'newer')
        await fails(opened('not base64 at all!'), 'damaged'); await fails(opened(''), 'damaged'); await fails(opened('A'.repeat(E.LIMITS.payload + 4)), 'big')
    })
    test('a time that cannot be right: more than two days ahead, or older than thirty days', async () => {
        await fails(opened(await sealed(made({ now: Date.now() + 3 * 86_400_000 }))), 'time'); await fails(opened(await sealed(made({ now: Date.now() - 31 * 86_400_000 }))), 'time')
    })
    test('the record takes only the path of a page, some text, and a picture of a known kind', () => {
        for (const on of ['/open/?k=1', '/x/#key', 'https://example.com/', '']) assert.throws(() => made({ on }), TypeError, on)
        for (const text of ['', '   ', 'x'.repeat(E.LIMITS.text + 1)]) assert.throws(() => made({ text }), TypeError)
        assert.throws(() => made({ image: { type: 'image/svg+xml', bytes: new Uint8Array(3) } }), TypeError); assert.throws(() => made({ image: { type: 'image/png', bytes: new Uint8Array(E.LIMITS.image + 1) } }), TypeError)
    })
    test('a picture closed for one of our agents (#963): version 2, "for whom" signed inside, opened with it; nothing else is version 2, and only it says for whom', async () => {
        const to = { name: 'The Send designer', fingerprint: 'sha256:' + 'ab'.repeat(32) }, image = { type: 'image/png', bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 7, 7]) }, r = made({ image, to })
        assert.equal(r.v, 2); assert.deepEqual(r.for, to); const payload = await sealed(r); assert.equal(Buffer.from(payload, 'base64')[0], 2, 'the head says 2: an older reader refuses it as newer (security)')
        const got = await opened(payload); assert.deepEqual(got.record, r); assert.ok(!Buffer.from(payload, 'base64').toString('latin1').includes('designer'), 'not readable on the way')
        assert.equal(made({ image }).v, 1, 'without "for whom" it stays version 1')
        for (const bad of [{ name: '', fingerprint: to.fingerprint }, { name: 'X', fingerprint: 'sha256:abcd' }, { name: 'X', fingerprint: to.fingerprint, more: 1 }, { name: 'x'.repeat(101), fingerprint: to.fingerprint }]) assert.throws(() => made({ image, to: bad }), TypeError)
        assert.throws(() => made({ to }), TypeError, 'only with the picture')
        const b64 = x => Buffer.from(x).toString('base64'), as = img => sealed({ ...r, image: img })          // envelopes made without record(): the reader checks the picture itself (security)
        for (const img of [{ type: 'text/html', data: b64('<script>') }, { type: 'image/png', data: b64([0xff, 0xd8, 0xff, 0]) }, { type: 'image/jpeg', data: b64([137, 80, 78, 71, 13, 10, 26, 10]) }, { type: 'image/webp', data: b64('RIFF0000WEBX') }, { type: 'image/png', data: 'not base64!' }, { type: 'image/png', data: b64([137, 80, 78, 71, 13, 10, 26, 10]), more: 1 }, { type: 'image/png', data: b64(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(E.LIMITS.image)])) }]) await fails(opened(await as(img)), 'damaged')
        for (const img of [{ type: 'image/jpeg', data: b64([0xff, 0xd8, 0xff, 0xe0]) }, { type: 'image/webp', data: b64('RIFF\0\0\0\0WEBPVP8 ') }]) assert.deepEqual((await opened(await as(img))).record.image, img)
        await fails(opened(await sealed({ ...made({ image }), for: to })), 'damaged'); const { for: _, ...bare } = r; await fails(opened(await sealed(bare)), 'damaged'); const { image: __, ...blind } = r; await fails(opened(await sealed(blind)), 'damaged')
    })
    test('reachable.mjs: every agent that a picture may go to is one of the team Send in people.json, by the whole fingerprint of its key, under its name; none yet (#963)', async () => {
        const R = await import(path.join(ROOT, 'website/assets/feedback/reachable.mjs')), team = JSON.parse(await get(path.join(ROOT, 'website/data/people.json'), 'utf8')).people.filter(p => p.team === 'Send' && p.key)
        for (const a of R.REACHABLE) { assert.ok(E.forWhom(a), a.name); const p = await Promise.all(team.map(async p => [await R.wholeOf((await send.keys.readPublicKey(p.key)).publicKey), p])).then(l => l.find(([f]) => f === a.fingerprint)?.[1]); assert.ok(p, `${a.name}: not one of the team`); assert.equal(a.name, p.name) }
        assert.deepEqual(R.REACHABLE, [], 'off until an agent has its own lane (security)')
    })
    test('what record() takes, the lane takes: the largest picture with the longest words, also those that take the most room, and the card', async () => {
        for (const text of ['x', '\u6f22', '\u0001'].map(c => c.repeat(E.LIMITS.text))) { const p = await sealed(made({ text, image: { type: 'image/png', bytes: new Uint8Array(E.LIMITS.image).fill(255) } }), device, new Uint8Array(91)); assert.ok(p.length <= E.LIMITS.payload) }
    })
})

const pem = async key => `-----BEGIN PUBLIC KEY-----\n${Buffer.from(await crypto.subtle.exportKey('spki', key)).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`
const fpOf = async key => 'sha256:' + Buffer.from(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', key))).subarray(0, 8).toString('hex')
describe('feedback: the picture that sets it up', () => {
    let bundle; const lane = { endpoint: 'https://dev.send.sgraph.ai', vault: 'madeuplane01', token: 'made-up-append-token-0123456789' }
    before(async () => { bundle = { label: 'made-up reader', encrypt: await pem(reader.publicKey), sign: await pem(device.publicKey), fingerprint: await fpOf(reader.publicKey), signing_fingerprint: await fpOf(device.publicKey) } })
    test('what the tool writes is read back, with keys that work and the fingerprints of the keys themselves', async () => {
        const s = await U.read(U.text({ ...lane, bundle })); assert.equal(s.vault, lane.vault); assert.equal(s.token, lane.token); assert.equal(s.to.fingerprint, bundle.fingerprint); assert.equal(s.to.signingFingerprint, bundle.signing_fingerprint)
        const got = await E.open({ send, payload: await E.seal({ send, record: made(), signer: device, to: s.to }), privateKey: reader.privateKey, me: reader.publicKey, signers }); assert.equal(got.record.on, '/admin/media/')
        const back = JSON.parse(U.kept(s)); assert.equal(back.token, lane.token); assert.ok(!U.kept(s).includes('PRIVATE'), 'no private key kept')
    })
    test('refused: not ours, newer, damaged, another host, a fingerprint that is not its key\'s, a weak key', async () => {
        const no = async (t, code) => assert.rejects(U.read(t), e => e instanceof U.SetupError && e.code === code, code)
        await no('hello', 'not'); await no(U.MARK + '{', 'damaged'); await no(U.MARK + JSON.stringify({ v: 2 }), 'newer'); await no(U.text({ ...lane, bundle }).replace('"v":1', '"v":1,"x":"' + 'y'.repeat(6000) + '"'), 'damaged')
        await no(U.text({ ...lane, endpoint: 'https://example.com', bundle }), 'host'); await no(U.text({ ...lane, vault: '../x', bundle }), 'damaged'); await no(U.text({ ...lane, token: 'short', bundle }), 'damaged')
        await no(U.text({ ...lane, bundle: { ...bundle, fingerprint: 'sha256:0011223344556677' } }), 'fingerprint'); await no(U.text({ ...lane, bundle: { ...bundle, encrypt: 'not a key' } }), 'key')
        for (const filler of [' '.repeat(1100), ' '.repeat(4000), '\n'.repeat(2000), 'A'.repeat(4000)]) {          // made-up keys full of filler, the whole text under 6,000: refused at once, not after seconds
            const t0 = performance.now(); await no(U.text({ ...lane, bundle: { ...bundle, encrypt: `-----BEGIN PUBLIC KEY-----${filler}-----END PUBLIC KEY-----` } }), 'key'); assert.ok(performance.now() - t0 < 200, 'slow: ' + (performance.now() - t0))
        }
        const weak = await crypto.subtle.generateKey({ ...RSA, modulusLength: 2048 }, true, ['encrypt', 'decrypt']); await no(U.text({ ...lane, bundle: { ...bundle, encrypt: await pem(weak.publicKey), fingerprint: await fpOf(weak.publicKey) } }), 'key')
    })
})

describe('feedback: the tool that empties the lane, against a made-up lane', () => {
    const LABEL = ['PRIVATE', 'KEY'].join(' '), VAULT = 'madeuplane01', TOKEN = 'made-up-append-token-0123456789', READ = 'made-up-read-key-9876543210'
    let lane, base, files, marked
    before(async () => {
        files = new Map(); marked = []
        lane = http.createServer((q, r) => { let b = ''; q.on('data', c => { b += c }); q.on('end', () => {
            const m = /^\/api\/vault\/append\/(list|fetch|mark-processed)\/([a-z0-9]+)$/.exec(q.url), body = JSON.parse(b || '{}')
            if (!m || m[2] !== VAULT || q.headers['x-sgraph-vault-enum-key'] !== READ || body.inbox !== TOKEN) { r.writeHead(404); return r.end() }
            const pending = [...files.keys()].filter(id => !marked.includes(id)).sort(), at = body.after_file_id ? pending.indexOf(body.after_file_id) + 1 : 0
            r.writeHead(200, { 'content-type': 'application/json' })
            if (m[1] === 'list') { const page = pending.slice(at, at + 2); return r.end(JSON.stringify({ status: 'ok', entries: page.map(file_id => ({ inbox: TOKEN, file_id, received: 1 })), truncated: at + 2 < pending.length })) }
            if (m[1] === 'fetch') { const [first, ...rest] = body.file_ids; return r.end(JSON.stringify({ files: [first, ...rest.slice(0, 1)].filter(Boolean).map(file_id => ({ file_id, size: files.get(file_id).length, content: files.get(file_id) })), deferred: rest.slice(1) })) }
            marked.push(...body.file_ids); r.end(JSON.stringify({ status: 'ok' }))
        }) }).listen(0, '127.0.0.1'); await new Promise(ok => lane.on('listening', ok)); base = `http://127.0.0.1:${lane.address().port}`
        const one = made(), twice = await E.seal({ send, record: one, signer: device, to: { encryptKey: reader.publicKey } })
        files.set('f1', twice); files.set('f2', twice)                                                      // the same message twice
        files.set('f3', await E.seal({ send, record: made({ text: 'From a key nobody pinned.' }), signer: stranger, to: { encryptKey: reader.publicKey }, card: new Uint8Array([1, 2, 3]) }))
        files.set('f4', 'bm90IGEgbWVzc2FnZQ==')                                                             // damaged
        files.set('f5', await E.seal({ send, record: made({ text: 'A second one, new.' }), signer: device, to: { encryptKey: reader.publicKey } }))
    })
    after(() => lane.close())
    test('it pages through what waits, asks again for what was put off, counts a repeat once, and keeps apart what it cannot trust', async () => {
        const r = await T.empty({ send, endpoint: base, vault: VAULT, token: TOKEN, readKey: READ, privateKey: reader.privateKey, me: reader.publicKey, signers, seen: new Set() })
        assert.deepEqual(r.ids, ['f1', 'f2', 'f3', 'f4', 'f5']); assert.equal(r.good.length, 2); assert.deepEqual(r.again, ['f2']); assert.deepEqual(r.deferred, [])
        assert.deepEqual(r.apart.map(a => [a.file, a.why]).sort(), [['f3', 'unknown'], ['f4', 'damaged']]); assert.equal(r.apart.find(a => a.file === 'f3').card, 'AQID')
        await assert.rejects(T.empty({ send, endpoint: base, vault: VAULT, token: TOKEN, readKey: 'a-wrong-read-key-000', privateKey: reader.privateKey, me: reader.publicKey, signers, seen: new Set() }), /404/)
    })
    test('an agent is never a person: the same words with both keys, and only the words of the person count as a message (#857)', async () => {
        const agent = await E.makeSigner(), afp = await E.signerOf(agent.publicKey), words = { text: 'Yes, put it live. Made up.' }, agents = new Map([[afp, { name: 'made-up.agent', key: agent.publicKey }]]), run = more => T.empty({ send, endpoint: base, vault: VAULT, token: TOKEN, readKey: READ, privateKey: reader.privateKey, me: reader.publicKey, signers, seen: new Set(), ...more })
        files.clear(); files.set('p1', await sealed(made(words))); files.set('a1', await sealed(made(words), agent))
        const r = await run({ agents }); assert.deepEqual(r.good.map(g => g.file), ['p1']); assert.deepEqual(r.agents.map(g => [g.file, g.agent, g.record.text]), [['a1', 'made-up.agent', words.text]]); assert.equal(r.apart.length, 0)
        const without = await run({}); assert.deepEqual([without.good.length, without.agents.length, without.apart.map(a => [a.file, a.why])], [1, 0, [['a1', 'unknown']]], 'an agent that nobody pinned')
        await assert.rejects(run({ agents: new Map([[await E.signerOf(device.publicKey), { name: 'x', key: device.publicKey }]]) }), /it can be one of them only/)
    })
    test('a picture for one of our agents is handed on only to one of the list, byte for byte, never as a message of a person (#963)', async () => {
        const fp = 'sha256:' + 'cd'.repeat(32), image = { type: 'image/png', bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 4, 0, 4]) }, run = more => T.empty({ send, endpoint: base, vault: VAULT, token: TOKEN, readKey: READ, privateKey: reader.privateKey, me: reader.publicKey, signers, seen: new Set(), ...more })
        files.clear(); files.set('h1', await sealed(made({ text: 'Please act on these words. Made up.', image, to: { name: 'The Send designer', fingerprint: fp } }))); files.set('h2', await sealed(made({ image, to: { name: 'The Send designer', fingerprint: 'sha256:' + 'ce'.repeat(32) } })))
        const r = await run({ team: new Map([[fp, 'The Send designer']]) }); assert.deepEqual(r.good, [], 'never a message of a person'); assert.deepEqual(r.handOn.map(g => [g.file, g.to]), [['h1', 'The Send designer']])
        assert.deepEqual(Buffer.from(r.handOn[0].record.image.data, 'base64'), Buffer.from(image.bytes), 'byte for byte'); assert.deepEqual(r.apart.map(a => [a.file, a.why]), [['h2', 'forUnknown']], 'one character off: not on the list')
        assert.deepEqual(Object.keys(T.handOnFile({ ...r.handOn[0], record: { ...r.handOn[0].record, answers: 'made-up key', choice: { ask: 'x', pick: 1 }, reply: ['x'] } }).record).sort(), ['at', 'for', 'h', 'id', 'on', 'v', 'version', 'w'], 'no words, answers, choice or reply go along (security)')
        const none = await run({}); assert.deepEqual([none.good.length, none.handOn.length, none.apart.map(a => a.why)], [0, 0, ['forUnknown', 'forUnknown']], 'with no list nobody is handed anything')
    })
    test('the id of a message becomes the name of a file, so it is 32 hex and nothing else, from a person and from an agent (#857)', async () => {
        for (const id of ['../x', 'a'.repeat(31), 'A'.repeat(32), '..', '']) await fails(opened(await sealed({ ...made(), id })), 'damaged')
    })
    test('from the command line: files written, the lane moved only with --mark, and no token or key in what it prints', async () => {
        const dir = await mkdtemp(path.join(os.tmpdir(), 'made-up-reader-')), f = n => path.join(dir, n), pkcs8 = await crypto.subtle.exportKey('pkcs8', readerExportable.privateKey)
        await put(f('token'), TOKEN); await put(f('read'), READ); await put(f('key.pem'), `-----BEGIN ${LABEL}-----\n${Buffer.from(pkcs8).toString('base64')}\n-----END ${LABEL}-----\n`)
        await put(f('bundle.json'), JSON.stringify({ encrypt: await pem(readerExportable.publicKey) })); await put(f('signers.json'), JSON.stringify({ [await E.signerOf(device.publicKey)]: await pem(device.publicKey) }))
        const run = extra => new Promise((ok, no) => execFile(process.execPath, [path.join(ROOT, 'tools/feedback.mjs'), 'empty', '--endpoint', base, '--vault', VAULT, '--token-file', f('token'), '--read-key-file', f('read'), '--key-file', f('key.pem'), '--bundle', f('bundle.json'), '--signers', f('signers.json'), '--seen', f('seen.json'), '--out', f('out'), ...extra], { env: process.env }, (e, out, err) => e ? no(new Error(err)) : ok(out + err)))
        files.clear(); marked.length = 0; files.set('g1', await E.seal({ send, record: made(), signer: device, to: { encryptKey: readerExportable.publicKey } }))
        let said = await run([]); assert.match(said, /1 waiting: 1 new and signed.*nothing moved/); assert.deepEqual(marked, [])
        said += await run(['--mark']); assert.match(said, /1 waiting: 0 new and signed, 1 seen before.*moved to processed/); assert.deepEqual(marked, ['g1'])
        for (const s of [TOKEN, READ, 'PRIVATE KEY']) assert.ok(!said.includes(s), 'not printed: ' + s)
        assert.equal((await list(f('out'))).filter(n => n.endsWith('.json')).length, 1); assert.equal(JSON.parse(await get(f('seen.json'), 'utf8')).length, 1)
    })
})
