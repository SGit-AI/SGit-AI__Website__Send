/* A picture with several signed files in it (Issues__Send #857): assets/briefing/read.mjs refuses everything that is not exactly right. The bad ones are made here, by hand.
 *   node --test tests/test_briefing.mjs */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { read, mayBe, LIMITS } from '../website/assets/briefing/read.mjs'
import { strip } from '../website/assets/secret/photo-data.mjs'
import { check, idOf, MOST } from '../website/assets/briefing/reply.mjs'
import { signerOf, numberOf } from '../website/assets/briefing/signers.mjs'
import { crc32 } from '../website/assets/app/zip.js'
import { parcel, zip, PNG, P, te, sha } from './parcel.mjs'

const refused = async (code, b) => assert.rejects(async () => read(await b), e => { assert.equal(e.name, 'BriefingError', e.stack); assert.equal(e.code, code); return true })

describe('reading a picture with signed files (#857)', () => {
    test('a good one comes out whole', async () => {
        const b = await parcel(), r = await read(b); assert.deepEqual([...r.files.keys()], ['debrief.json', 'a.txt']); assert.equal(new TextDecoder().decode(r.files.get('a.txt')), 'hello')
        assert.equal(r.says.by, 'somebody'); assert.equal(r.cover.length, PNG.length); assert.match(r.step, /^[0-9a-f]{64}$/); assert.equal(await mayBe(new Blob([b])), true)
        assert.equal(await mayBe(new Blob([PNG])), false); assert.equal(await mayBe(new Blob([zip([['a', 'b']], 0), Buffer.alloc(600)])), false); assert.equal(signerOf(r.key), null); assert.match(await numberOf(r.key), /^([0-9a-f]{4} ){4}[0-9a-f]{4}$/)
    })
    test('changed after it was signed: a file, the picture, the list, the signature', async () => {
        await refused('changed', parcel(undefined, { entries: e => e.map(x => x[0] === 'files/a.txt' ? ['files/a.txt', 'HELLO'] : x) }))
        await refused('changed', parcel(undefined, { change: s => ({ ...s, picture: sha('another') }) })); await refused('changed', parcel(undefined, { sign: te('something else') }))
        await refused('changed', parcel(undefined, { change: s => ({ ...s, files: s.files.map(f => ({ ...f, sha256: sha('x') })) }) }))
        const [a, b] = await Promise.all([1, 2].map(() => crypto.subtle.generateKey(P, true, ['sign', 'verify']))), k = await crypto.subtle.exportKey('jwk', b.publicKey); await refused('changed', parcel(undefined, { keys: a, change: s => ({ ...s, key: { ...s.key, x: k.x, y: k.y } }) }))
    })
    test('the first words of the signed list are looked at first: the same list in another order is not one of ours', async () => {
        await refused('newer', parcel(undefined, { change: ({ format, step, ...s }) => ({ step, format, ...s }) })); await refused('newer', parcel(undefined, { change: s => ({ ...s, format: 'send.sgit.ai feedback v1' }) }))
    })
    test('a file that is missing, one that nobody signed, and a later step', async () => {
        await refused('changed', parcel(undefined, { entries: e => e.slice(0, -1) })); await refused('changed', parcel(undefined, { entries: e => [...e, ['files/more.txt', 'x']] })); await refused('changed', parcel(undefined, { entries: e => [...e, ['evil.html', 'x']] }))
        await refused('newer', parcel(undefined, { entries: e => [...e, ['parcel/2.json', '{}']] })); await refused('newer', parcel(undefined, { change: s => ({ ...s, format: 'picture-parcel 2' }) }))
    })
    test('names: up and out, absolute, a backslash, empty parts, hidden signs, a drive', async () => {
        for (const n of ['../a', 'a/../../b', '/etc/x', 'a\\b', 'a//b', './a', 'a/', 'a\u202egnp.txt', 'a\nb', 'C:x', ' a', 'x'.repeat(LIMITS.name)]) await refused('damaged', parcel({ [n]: 'x' }))
    })
    test('two names that are one: the same, in another case, in another form of Unicode', async () => {
        const twice = (a, b) => parcel({ [a]: 'x' }, { entries: e => [...e, ['files/' + b, 'x']] }); for (const [a, b] of [['a.txt', 'a.txt'], ['a.txt', 'A.TXT'], ['\u00e9.txt', 'e\u0301.txt']]) await refused('damaged', twice(a, b))
    })
    test('what the list says and what stands before the file have to agree', async () => {
        for (const l of [{ packed: 1 }, { whole: 1 }, { crc: 1 }, { method: 0 }, { flags: 0 }, { name: 'files/b.txt' }]) await refused('damaged', parcel(undefined, { opts: { 'a.txt': { l } } }))
        await refused('damaged', parcel(undefined, { zipped: { gap: 3 } })); await refused('damaged', parcel(undefined, { zipped: { comment: 5 } }))
        const b = await parcel(); await refused('damaged', new Uint8Array([...b, 0])); await refused('damaged', b.slice(0, -5)); await refused('damaged', new Uint8Array([...PNG, 0, ...b.slice(PNG.length)]))
    })
    test('links, folders, encrypted files, other ways to pack', async () => {
        for (const both of [{ flags: 0x801 }, { flags: 0x808 }, { method: 12 }]) await refused('damaged', parcel(undefined, { opts: { 'a.txt': { both } } }))
        for (const c of [{ mode: 0o120777 }, { mode: 0o040755 }, { attr: 0x10 }]) await refused('damaged', parcel(undefined, { opts: { 'a.txt': { c } } }))
    })
    test('made to blow up: the ratio, one that says it is small, too many, too much in all', async () => {
        await refused('large', parcel({ 'a.txt': Buffer.alloc(5e6) }))
        const body = deflateRawSync(Buffer.alloc(3e7)), t = performance.now(); await refused('damaged', parcel({ 'a.txt': 'hello' }, { opts: { 'a.txt': { body, both: { whole: 5, crc: crc32(te('hello')), packed: body.length } } } })); assert.ok(performance.now() - t < 3000)
        await refused('large', parcel(Object.fromEntries(Array.from({ length: LIMITS.entries }, (_, i) => [`f${i}`, 'x'])))); await refused('large', new Uint8Array(LIMITS.file + 1))
        await refused('large', parcel(undefined, { opts: { 'a.txt': { both: { whole: LIMITS.one + 1, packed: 2e6 } } } }))
const big = Buffer.alloc(18e6); for (let i = 0; i < big.length; i += 90) big[i] = i * 7919 >> 5          // each one is within the limits, and the three together are not
        await refused('large', parcel({ a: big, b: big, c: big }))
    })
    test('noise: refused, or nothing that is shown is different (the dates in a ZIP and README.txt are not signed, and nobody reads them here)', async () => {
        const good = await parcel(), all = r => JSON.stringify([r.says, r.key, r.step, [...r.files].map(([n, d]) => [n, sha(d)]), sha(r.cover)]), want = all(await read(good)); let seed = 7; const r = n => (seed = seed * 48271 % 2147483647) % n
        for (let i = 0; i < 400; i++) { const b = good.slice(); for (let k = 0; k < 1 + r(3); k++) { const at = r(b.length); b[at] ^= 1 + r(255) } try { assert.equal(all(await read(b)), want) } catch (e) { assert.equal(e.name, 'BriefingError', e.stack) } }
    })
})

test('the reply that comes out of the frame: exactly the form, and nothing beside it (#857)', () => {
    const good = { seen: true, picks: [{ id: 'records', pick: 0 }, { id: 'needs/1', text: 'later' }], notes: [{ on: 'blockers/0', asks: [0, 1], text: 'which?' }, { on: 'work/2', asks: [], text: 'why' }] }
    assert.deepEqual(check(good), good); assert.notEqual(check(good), good); assert.deepEqual(check({ seen: true, picks: [], notes: [] }), { seen: true, picks: [], notes: [] })
    const p = x => ({ seen: true, picks: [x], notes: [] }), n = x => ({ seen: true, picks: [], notes: [x] }), long = 'x'.repeat(MOST.text + 1)
    for (const bad of [null, [], 'x', {}, { ...good, seen: false }, { ...good, more: 1 }, { seen: true, picks: {}, notes: [] }, p({ id: 'a' }), p({ id: 'a b', pick: 0 }), p({ id: ['a'], pick: 0 }), p({ id: 'x'.repeat(65), pick: 0 }), p({ id: 'a', pick: -1 }), p({ id: 'a', pick: MOST.choices }), p({ id: 'a', pick: '0' }), p({ id: 'a', pick: 0.5 }), p({ id: 'a', text: long }), p({ id: 'a', text: '' }), p({ id: 'a', pick: 0, url: 'x' }),
        n({ on: 'a', asks: [2] }), n({ on: 'a', asks: [0, 0] }), n({ on: 'a', asks: [] }), n({ on: '<b>', asks: [0] }), n({ on: 'a', asks: 'x' }), { seen: true, picks: [{ id: 'a', pick: 0 }, { id: 'a', pick: 1 }], notes: [] }, { seen: true, picks: Array.from({ length: MOST.picks + 1 }, (_, i) => ({ id: `a${i}`, pick: 0 })), notes: [] }, { seen: true, picks: [], notes: Array.from({ length: MOST.notes + 1 }, (_, i) => ({ on: `a${i}`, asks: [0] })) }]) assert.equal(check(bad), null, JSON.stringify(bad)?.slice(0, 80))
    assert.equal(idOf('records', 'needs/0'), 'records'); for (const x of ['a b', '', 5, null, '../<']) assert.equal(idOf(x, 'needs/0'), 'needs/0')
})

test('cleaning a photo never takes the files out of such a picture: it goes as it is, and the reader still opens it; any other picture with something behind it is cleaned as before (#857)', async () => {
    const b = await parcel(), r = await strip(new Blob([b], { type: 'image/png' })); assert.equal(r.carries, true); assert.match(r.say, /has signed files in it, so it goes as it is/); assert.equal((await read(new Uint8Array(await r.blob.arrayBuffer()))).files.size, 2)
    const other = await strip(new Blob([PNG, zip([['a.txt', 'x']], PNG.length), Buffer.alloc(600)])); assert.ok(!other.carries); assert.equal(other.blob.size, PNG.length)
})
