/* test_lane.mjs: one message in the common lane, for one of our agents (Issues__Send #963), lane.mjs, in Node: what stands outside, who can open it, and all that is refused.
 * Every key, page and word is made up, and no server is asked.
 *
 *   SEND_API=<checkout> node --test tests/test_lane.mjs */
import { describe, test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
const L = await import(path.join(ROOT, 'website/assets/feedback/lane.mjs')), E = await import(path.join(ROOT, 'website/assets/feedback/envelope.mjs'))
const RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, DAY = 86_400_000
const fails = (p, code) => assert.rejects(p, e => e instanceof L.LaneError && e.code === code && !/tulip/.test(JSON.stringify(e) + e.message), code)

let conductor, designer, answers, browser, stranger, ids, pinned, team
before(async () => {
    [conductor, designer, answers] = await Promise.all([1, 2, 3].map(() => crypto.subtle.generateKey(RSA, false, ['encrypt', 'decrypt']))); [browser, stranger] = await Promise.all([E.makeSigner(), E.makeSigner()])
    ids = { conductor: await L.wholeOf(conductor.publicKey), designer: await L.wholeOf(designer.publicKey), browser: await L.wholeOf(browser.publicKey), stranger: await L.wholeOf(stranger.publicKey) }
    pinned = new Set([ids.browser]); team = new Map([[ids.conductor, 'The made-up conductor'], [ids.designer, 'The made-up designer']])
})
const made = (over = {}) => L.record({ to: ids.conductor, from: ids.browser, on: '/send/', version: 'v0.2.75', w: 1280, h: 800, text: 'The made-up tulip is too dark.', ...over })
const sealed = (r = made(), signer = browser, to = conductor) => L.seal({ send, record: r, signer, to: to.publicKey })
const opened = (payload, more = {}) => L.open({ send, payload, privateKey: conductor.privateKey, me: conductor.publicKey, pinned, ...more })
const bytes = p => Buffer.from(p, 'base64'), flip = (p, at) => { const b = bytes(p); b[at < 0 ? b.length + at : at] ^= 1; return b.toString('base64') }

/** A message made without seal(), as anybody with the token could make one: body is text, and everything around it is right, but for what over says. */
async function forged(body, { signer = browser, to = conductor, tail = 0, over = body.length, sign = body, head: tag = to } = {}) {
    const head = E.join(Uint8Array.of(3), await send.crypto.fingerprintBytes(tag.publicKey)), sig = new Uint8Array(await crypto.subtle.sign(E.SIGN, signer.privateKey, E.join(E.encode(L.DOMAIN), head, E.encode(sign))))
    const inner = new Uint8Array(2048 - 9 - send.crypto.WRAPPED_BYTES - send.crypto.OVERHEAD); inner.set(sig); inner.set(new Uint8Array(await crypto.subtle.exportKey('raw', signer.publicKey)), 64)
    new DataView(inner.buffer).setUint32(129, over); inner.set(E.encode(body), 133); if (tail) inner[inner.length - 1] = tail
    const key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key))
    return E.b64(E.join(head, await send.crypto.wrapBytes(to.publicKey, raw), await send.crypto.encryptBytes(key, inner, E.join(E.encode(L.DOMAIN), head))))
}

describe('the common lane: one message for one agent', () => {
    test('the agent that it is for opens it, the same; no other agent can, and neither can who empties the lane', async () => {
        const r = made({ step: 'password/2', answers: Buffer.from(await crypto.subtle.exportKey('spki', answers.publicKey)).toString('base64'), re: { title: 'A made-up question?', seen: 'ab'.repeat(32), item: 'waiting 3' } }), p = await sealed(r)
        assert.deepEqual(await opened(p), r)
        await fails(opened(p, { privateKey: designer.privateKey, me: designer.publicKey }), 'forOther')
        const b = bytes(p); (await send.crypto.fingerprintBytes(designer.publicKey)).forEach((x, i) => { b[1 + i] = x }); await fails(opened(b.toString('base64'), { privateKey: designer.privateKey, me: designer.publicKey }), 'damaged')          // its tag changed to another agent
    })
    test('outside stands the version and the tag of the agent, and the size is a power of two: nothing of the words, the page, the browser or the time', async () => {
        const p = await sealed(), o = await L.outside(p), raw = bytes(p).toString('latin1')
        assert.deepEqual(Object.keys(o), ['v', 'tag', 'size', 'sum']); assert.equal(o.tag, ids.conductor.slice(7, 23)); assert.equal(o.v, 3)
        for (const s of ['tulip', '/send/', 'v0.2.75', 'sha256:', ids.browser.slice(7, 23)]) assert.ok(!raw.includes(s), s)
        for (const n of [1, 40, 700, 3000, 20_000]) { const { size } = await L.outside(await sealed(made({ text: 'x'.repeat(n) }))); assert.equal(Math.log2(size) % 1, 0, `${n} letters: ${size}`) }
        assert.equal((await L.outside(await sealed(made({ text: 'a'.repeat(300) })))).size, (await L.outside(await sealed(made({ text: 'a'.repeat(900) })))).size, 'a short and a longer line look the same')
    })
    test('a line with the key for the answer fits what is handed on by message; the longest words are said to be too large, and not cut', async () => {
        const key = Buffer.from(await crypto.subtle.exportKey('spki', answers.publicKey)).toString('base64')
        assert.ok((await L.outside(await sealed(made({ answers: key })))).size <= L.HAND); assert.ok((await L.outside(await sealed(made({ answers: key, text: 'x'.repeat(5000) })))).size <= L.HAND)
        assert.equal((await L.outside(await sealed(made({ answers: key, text: 'x'.repeat(20_000) })))).size, 32_768); await sealed(made({ text: '\u6f22'.repeat(20_000) })); await fails(sealed(made({ text: '\u0001'.repeat(20_000) })), 'big')
    })
    test('sort() needs no key: each agent gets its own, byte for byte; what is for nobody or damaged is named with the reason alone', async () => {
        const [a, b] = [await sealed(), await sealed(made({ to: ids.designer }), browser, designer)], c = flip(a, 2), s = await L.sort([a, b, c, 'no message', flip(a, 0)], team)
        assert.deepEqual(s.forAgent.map(x => [x.agent, x.payload]), [['The made-up conductor', a], ['The made-up designer', b]]); assert.deepEqual(s.nobody.map(x => x.why), ['forNobody', 'damaged', 'older']); assert.ok(!s.nobody.some(x => 'payload' in x))
        await assert.rejects(L.sort([], new Map([[ids.conductor, 'A'], [ids.conductor.slice(0, 23) + '0'.repeat(48), 'B']])), /one tag/); await assert.rejects(L.sort([], new Map([[ids.conductor.slice(0, 23), 'A']])), TypeError)
    })
    test('one wrong letter in what was handed on is found by its sum, before anything is opened', async () => {
        const p = await sealed(), { sum } = await L.outside(p); await opened(p, { sum })
        const at = 700, other = p.slice(0, at) + (p[at] === 'A' ? 'B' : 'A') + p.slice(at + 1); await fails(opened(other, { sum, privateKey: null }), 'copied')
        await fails(opened(p.slice(0, -4), { sum }), 'copied'); await fails(opened(p + '\n'), 'damaged')
    })
})

describe('the common lane: what is refused, and an error never carries a word of the message', () => {
    test('a browser that is not pinned: its fingerprint, and nothing else', async () => {
        const e = await opened(await sealed(made({ from: ids.stranger }), stranger)).catch(x => x); assert.equal(e.code, 'unknown'); assert.deepEqual({ ...e }, { name: 'LaneError', code: 'unknown', signer: ids.stranger })
    })
    test('a stranger who says "from" a pinned browser, and a signature for other words', async () => {
        const body = E.canonical(made()); assert.deepEqual(await opened(await forged(body)), JSON.parse(body), 'the forger makes a right one, so what follows fails for its own reason')
        await fails(opened(await forged(body, { signer: stranger })), 'unknown'); await fails(opened(await forged(body, { signer: stranger }), { pinned: new Set([ids.browser, ids.stranger]) }), 'damaged')
        await fails(opened(await forged(body, { sign: body + ' ' })), 'unsigned')
    })
    test('a message for the designer, passed on to the conductor by somebody who could open it', async () => {
        await fails(opened(await forged(E.canonical(made({ to: ids.designer })))), 'forOther')
        const body = E.canonical(made()), one = await forged(body, { head: designer }); await fails(opened(one), 'forOther')          // signed for the outside of another agent
    })
    test('the same message a second time; one that was refused does not count as seen', async () => {
        const seen = new Set(), r = made(), p = await sealed(r); await fails(opened(p, { seen, pinned: new Set() }), 'unknown'); assert.equal(seen.size, 0)
        await opened(p, { seen }); await fails(opened(p, { seen }), 'again'); await fails(opened(await sealed(r), { seen }), 'again')          // sealed anew, the same id
    })
    test('too old, or from the future', async () => {
        await fails(opened(await sealed(made({ now: Date.now() - 9 * DAY }))), 'time'); await fails(opened(await sealed(made({ now: Date.now() + 3 * DAY }))), 'time'); await opened(await sealed(made({ now: Date.now() - 7 * DAY })))
    })
    test('one byte changed anywhere; another size; too large, before it is read', async () => {
        const p = await sealed(); for (const at of [0, 1, 8, 9, 300, 520, 521, 540, -1]) await assert.rejects(opened(flip(p, at)), L.LaneError, 'byte ' + at)
        await fails(opened(Buffer.concat([bytes(p), Buffer.alloc(1)]).toString('base64')), 'damaged'); await fails(opened('A'.repeat(90_000)), 'big'); await fails(opened(''), 'damaged'); await fails(opened(null), 'damaged')
        const b = bytes(p); b[0] = 4; await fails(opened(b.toString('base64')), 'newer')
    })
    test('a record of another form, also when it is signed by a pinned browser: a field more, a link, a page with a key in it, spaces, words after the end', async () => {
        const r = made(), signed = (x, o) => forged(typeof x === 'string' ? x : E.canonical(x), o)
        for (const bad of [{ ...r, more: 1 }, { ...r, on: 'https://example.com/' }, { ...r, on: '/open/#k' }, { ...r, text: '' }, { ...r, v: 2 }, { ...r, id: 'x' }, { ...r, at: '1' }, { ...r, re: { title: 'x', seen: 'y', item: 'waiting 1' } }, { ...r, re: { title: 'x', seen: 'ab'.repeat(32), item: 'waiting 1', more: 1 } }, { ...r, answers: 'x' }, { ...r, step: 'tulip <b>' }, { ...r, step: '../x/1' }, { ...r, step: 'password/0' }, [], 'null', '{', JSON.stringify(r, null, 1), '\ufeff' + E.canonical(r)]) await fails(opened(await signed(bad)), 'damaged')
        await fails(opened(await signed(r, { tail: 7 })), 'damaged'); await fails(opened(await signed(r, { over: 60_000 })), 'damaged')
    })
    test('the page cannot make one that the agent would refuse', async () => {
        for (const over of [{ on: '/x/?a=1' }, { text: '  ' }, { text: 'x'.repeat(20_001) }, { to: 'sha256:abcd' }, { from: undefined }, { w: NaN }, { re: { title: 'x' } }]) assert.throws(() => made(over), TypeError, JSON.stringify(over))
        await assert.rejects(sealed(made(), stranger), TypeError); await assert.rejects(sealed(made(), browser, designer), TypeError)
    })
    test('the reader of today refuses it as newer, and this one refuses a message of today', async () => {
        await assert.rejects(E.open({ send, payload: await sealed(), privateKey: conductor.privateKey, me: conductor.publicKey, signers: new Map() }), e => e.code === 'newer')
        const old = await E.seal({ send, record: E.record({ on: '/', version: '', w: 1, h: 1, text: 'tulip' }), signer: browser, to: { encryptKey: conductor.publicKey } }); await fails(opened(old), 'older')
    })
})

describe('the common lane: the small signed notes, and the tool of who empties it', () => {
    const at = 1_798_718_400_000, sums = ['a', 'b'].map(x => x.repeat(64)); let T, lane, dir, F, agents, posts
    before(async () => { T = await import(path.join(ROOT, 'tools/lane.mjs')); F = await import('node:fs/promises'); dir = await F.mkdtemp(path.join((await import('node:os')).tmpdir(), 'lane-')); agents = team })
    /** The made-up lane, with the calls of the real one: list by pages of two, fetch, mark-processed. */
    const make = files => { posts = []; const waiting = new Map(Object.entries(files)); lane = { waiting, taken: [] }
        return async (url, { body, headers }) => { const what = url.split('/').at(-2), b = JSON.parse(body); posts.push(what); assert.equal(headers['x-sgraph-vault-enum-key'], 'made-up-read'); assert.equal(b.inbox, 'made-up-token'); const ids = [...waiting.keys()].sort()
            const j = what === 'list' ? (() => { const i = b.after_file_id ? ids.indexOf(b.after_file_id) + 1 : 0; return { entries: ids.slice(i, i + 2).map(file_id => ({ file_id, inbox: 'made-up-token' })), truncated: i + 2 < ids.length } })()
                : what === 'fetch' ? { files: b.file_ids.map(file_id => ({ file_id, content: waiting.get(file_id) })) } : (b.file_ids.forEach(f => { lane.taken.push(f); waiting.delete(f) }), { status: 'ok' })
            return { ok: true, json: async () => j } } }
    const look = (fetchImpl, state, more = {}) => T.look({ endpoint: 'https://lane.example', vault: 'madeuplane01', token: 'made-up-token', readKey: 'made-up-read', team: agents, state, now: at, fetchImpl, ...more })

    test('a note is believed only from its signer, for its kind, in its one form', async () => {
        const b = { v: 1, at, next: at + 600_000, messages: [{ sum: sums[0], stands: 'here' }, { sum: sums[1], stands: 'opened' }] }, t = await L.say({ kind: 'arrived', body: b, privateKey: browser.privateKey })
        assert.deepEqual(await L.hear({ kind: 'arrived', text: t, signKey: browser.publicKey }), b); await fails(L.hear({ kind: 'arrived', text: t, signKey: stranger.publicKey }), 'unsigned'); await fails(L.hear({ kind: 'receipt', text: t, signKey: browser.publicKey }), 'unsigned'); await fails(L.hear({ kind: 'arrived', text: t + 'x', signKey: browser.publicKey }), 'damaged')
        for (const bad of [{ ...b, at: at + 1 }, { ...b, next: at }, { ...b, words: 'x' }, { ...b, messages: [{ sum: sums[0], stands: 'maybe' }] }, { ...b, messages: [b.messages[0], b.messages[0]] }]) await assert.rejects(L.say({ kind: 'arrived', body: bad, privateKey: browser.privateKey }), TypeError)
    })
    test('a look: each agent gets its own, closed and byte for byte, once; nothing is taken away; messages of the earlier kinds are left alone', async () => {
        const [a, b] = [await sealed(), await sealed(made({ to: ids.designer }), browser, designer)], old = await E.seal({ send, record: E.record({ on: '/', version: '', w: 1, h: 1, text: 'tulip' }), signer: browser, to: { encryptKey: conductor.publicKey } })
        const f = make({ f1: a, f2: b, f3: old, f4: 'no message' }), state = {}, r = await look(f, state)
        assert.deepEqual(r.fresh.map(x => [x.agent, x.payload]), [['The made-up conductor', a], ['The made-up designer', b]]); assert.equal(r.older, 1); assert.deepEqual(lane.taken, []); assert.ok(!posts.includes('mark-processed'))
        const kept = JSON.stringify(state); assert.ok(!kept.includes(a.slice(0, 60)) && !kept.includes('tulip'), 'no message is in the state'); assert.equal((await look(f, state)).fresh.length, 0, 'told once')
    })
    test('taken away: what its agent has a receipt for, what is for nobody or damaged, and what is past its time. Never an earlier kind, whatever its age', async () => {
        const [a, b] = [await sealed(), await sealed(made({ to: ids.designer }), browser, designer)], gone = await crypto.subtle.generateKey(RSA, false, ['encrypt', 'decrypt']), c = await L.seal({ send, record: made({ to: await L.wholeOf(gone.publicKey) }), signer: browser, to: gone.publicKey })
        const old = await E.seal({ send, record: E.record({ on: '/', version: '', w: 1, h: 1, text: 'tulip' }), signer: browser, to: { encryptKey: conductor.publicKey } }), f = make({ f1: a, f2: b, f3: c, f4: old, f5: 'no message' }), state = {}
        const say = (sum, by = browser) => L.say({ kind: 'receipt', body: { v: 1, sum, found: 'opened', at }, privateKey: by.privateKey }), mine = (await L.outside(a)).sum
        await look(f, state); await fails(T.receive(state, 'The made-up conductor', await say(mine, stranger), browser.publicKey), 'unsigned'); await assert.rejects(T.receive(state, 'The made-up conductor', { v: 1, sum: mine, found: 'opened', at }, browser.publicKey), L.LaneError); assert.ok(Object.values(state).every(x => x.stands !== 'opened'), 'only a signed one counts')
        await T.receive(state, 'The made-up conductor', await say(mine), browser.publicKey); await assert.rejects(T.receive(state, 'The made-up conductor', await say('c'.repeat(64)), browser.publicKey), /no such/)
        await assert.rejects(T.receive(state, 'The made-up conductor', await say(Object.values(state).find(x => x.agent === 'The made-up designer').sum), browser.publicKey), /is for/)          // one agent cannot have away what is for another
        await look(f, state, { take: true }); assert.deepEqual(lane.taken.sort(), ['f1', 'f3', 'f5']); await look(f, state, { take: true, now: at + 7 * DAY - 1 }); assert.equal(lane.taken.length, 3)
        await look(f, state, { take: true, now: at + 7 * DAY }); assert.deepEqual(lane.taken.sort(), ['f1', 'f2', 'f3', 'f5']); assert.deepEqual([...lane.waiting.keys()], ['f4'])
        const n = T.arrived(state, { now: at + 5, next: at + 600_000 }); assert.deepEqual(n.messages.map(m => m.stands).sort(), ['nobody', 'opened', 'over']); await L.say({ kind: 'arrived', body: n, privateKey: browser.privateKey })
    })
    test('a call that fails says the call and the number, and never the token, the key or what the server said', async () => {
        const f = async () => ({ ok: false, status: 401, json: async () => ({ inbox: 'made-up-token' }) }); await assert.rejects(look(f, {}), e => /401/.test(e.message) && !/made-up/.test(e.message))
    })
    test('half full: said', async () => { const r = await look(make(Object.fromEntries(Array.from({ length: 4 }, (_, i) => ['f' + i, 'x']))), {}, { most: 8 }); assert.equal(r.waiting, 4); assert.equal(r.full, true) })
    test('the same message after a restart is refused, as its id is kept in a file; a list that cannot be read opens nothing', async () => {
        const file = path.join(dir, 'seen.json'), p = await sealed(), once = (more = {}) => T.openOnce({ file, send, payload: p, privateKey: conductor.privateKey, me: conductor.publicKey, pinned, ...more })
        await fails(once({ pinned: new Set() }), 'unknown'); await assert.rejects(F.readFile(file), { code: 'ENOENT' }); assert.equal((await once()).text, 'The made-up tulip is too dark.'); await fails(once(), 'again'); assert.ok(!(await F.readFile(file, 'utf8')).includes('tulip')); assert.equal((await F.stat(file)).mode & 0o77, 0)
        for (const bad of ['', '{}', '["x"]']) { await F.writeFile(file, bad); await assert.rejects(once(), /nothing was opened/) }
        const p2 = await sealed(); await assert.rejects(T.openOnce({ file: path.join(dir, 'no-folder', 'seen.json'), send, payload: p2, privateKey: conductor.privateKey, me: conductor.publicKey, pinned }), { code: 'ENOENT' })
    })
    test('a closed text in short lines: together again in any order; a wrong or missing line is named, and only that one is asked for', async () => {
        const p = await sealed(), l = T.split(p).split('\n'), n = l.length - 1; assert.ok(l.every(x => x.length <= 90)); assert.deepEqual(T.gather([...l].reverse().join('\n')), { payload: p }); assert.deepEqual(T.gather(`words before\n${l.join('\r\n')}\nand after`), { payload: p })
        const one = [...l], i = 4, at = one[i].indexOf(' ') + 5; one[i] = one[i].slice(0, at) + (one[i][at] === 'A' ? 'B' : 'A') + one[i].slice(at + 1); assert.deepEqual(T.gather(one.join('\n')), { again: [i + 1] }); assert.deepEqual(T.gather([...one, l[i]].join('\n')), { payload: p })
        assert.deepEqual(T.gather(l.filter((_, j) => j !== 2 && j !== n - 1).join('\n')), { again: [3, n] }); assert.deepEqual(T.gather(l.slice(0, -1).join('\n')), { again: ['sha256'] }); assert.deepEqual(T.gather('nothing'), { again: ['all'] })
        assert.throws(() => T.gather(T.split(p) + '\n' + T.split(p.slice(0, 640))), /more than one/); assert.throws(() => T.split('not base64!'), TypeError)
    })
    test('closed messages in a folder: byte for byte, under names that say nothing', async () => {
        const a = await sealed(), { forAgent } = await L.sort([a], team), names = await T.place(path.join(dir, 'for'), forAgent); assert.match(names[0], /^[0-9a-f]{32}\.txt$/); assert.equal(await F.readFile(path.join(dir, 'for', names[0]), 'utf8'), a); assert.ok(!names[0].includes(forAgent[0].tag) && !forAgent[0].sum.startsWith(names[0].slice(0, 8)))
        await assert.rejects(T.place(path.join(dir, 'for'), [{ payload: 'words' }]), L.LaneError)
    })
})

test('to.mjs: each agent that a message can be for is one of the team in people.json, with the same key; none yet, until security and a release say so (#963)', async () => {
    const { AGENTS, keysOf } = await import(path.join(ROOT, 'website/assets/feedback/to.mjs')), team = JSON.parse(await readFile(path.join(ROOT, 'website/data/people.json'), 'utf8')).people
    for (const a of AGENTS) { const p = team.find(p => p.id === a.id); assert.ok(p?.key, a.id); assert.deepEqual([a.name, a.agent], [p.name, p.agent]); await keysOf(a); assert.equal(await L.wholeOf((await send.keys.readPublicKey(p.key)).publicKey), a.key) }
    assert.deepEqual(AGENTS, [])
})

test('lane-watch.mjs: asks for the list alone, ends when something is new, waits longer after a failure, and says nothing of what is there', async () => {
    const W = await import(path.join(ROOT, 'tools/lane-watch.mjs')), F = await import('node:fs/promises'), dir = await F.mkdtemp(path.join((await import('node:os')).tmpdir(), 'watch-')), state = path.join(dir, 's.json'), log = path.join(dir, 'log'), lane = { endpoint: 'https://lane.example', vault: 'madeuplane01', append_token: 'made-up-token', read_key: 'made-up-read' }
    let files = ['tulip-1', 'tulip-2', 'tulip-3'], down = 0; const calls = [], naps = [], fetchImpl = async (url, { body }) => { const what = url.split('/').at(-2), b = JSON.parse(body); calls.push(what); if (down) { down--; return { ok: false, status: 503, json: async () => ({}) } } const i = b.after_file_id ? files.indexOf(b.after_file_id) + 1 : 0; return { ok: true, json: async () => ({ entries: files.slice(i, i + 2).map(file_id => ({ file_id, inbox: 'made-up-token' })), truncated: i + 2 < files.length }) } }
    const go = (more = {}) => W.watch({ lane, state, log, fetchImpl, clock: () => 1_798_718_400_000, sleep: async s => { naps.push(s); if (naps.length === 4) files = [...files, 'tulip-4'] }, ...more })
    assert.deepEqual(await go({ once: true }), { fresh: 3, waiting: 3 }); assert.equal(await go({ once: true }), null); down = 2; assert.deepEqual(await go(), { fresh: 1, waiting: 4 }); assert.deepEqual(naps, [7200, 14400, 3600, 3600]); assert.deepEqual([...new Set(calls)], ['list'])
    assert.equal(W.pause({ every: 5, slow: 9, until: 10, now: 1, failed: 0 }), 600, 'never more often than each ten minutes'); assert.equal(W.pause({ every: 600, slow: 3600, until: 0, now: 1, failed: 9 }), 21_600)
    const kept = await F.readFile(state, 'utf8') + await F.readFile(log, 'utf8'); assert.ok(!/tulip|made-up|lane\.example/.test(kept)); assert.match(await F.readFile(log, 'utf8'), /^2026-12-31T\d\d:\d\d:\d\dZ waiting 3 new 3\n[\s\S]*failed 503\n[\s\S]*waiting 4 new 1\n$/)
    await F.writeFile(state, 'broken'); await assert.rejects(go({ once: true }), /cannot be read/)
})
