/* A picture with several signed files in it (Issues__Send #857): assets/briefing/read.mjs refuses everything that is not exactly right. The bad ones are made here, by hand.
 *   node --test tests/test_briefing.mjs */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { read, mayBe, LIMITS } from '../website/assets/briefing/read.mjs'
import { strip } from '../website/assets/secret/photo-data.mjs'
import { check, idOf, MOST, lines, oneLine, shown } from '../website/assets/briefing/reply.mjs'
import { signerOf, numberOf, pretends, SIGNERS } from '../website/assets/briefing/signers.mjs'
import { linkOf } from '../website/assets/briefing/links.mjs'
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

test('a name of one of our agents, or one that looks like it, without the key of that agent (#857): told; our own, and other names, are not', () => {
    const [C, K] = ['cl-1.send.crm@dinis', 'cl-1.send.conductor@dinis']
    for (const x of [C, K, 'CL-1.SEND.CRM@DINIS', 'cl-1 . send . crm', '\u0441l-1.s\u0435nd.\u0441rm@dinis', '\u0421L-1.\u0405\u0415ND.\u0421R\u041c', 'c1-l.send.crm', 'cl-I.send.conductor', 'cl-1.send.crrn@dinis', 'cl-1.send.conductor@dinis (new key)', 'the real cl-1.send.conductor', 'cl\u20101\u2024send\u2024conductor', 'cl-1.send.condutor', '\uff43\uff4c-1.send.crm', 'cl-1.s\u00e9nd.crm', '\u{1d41c}\u{1d425}-\u{1d7cf}.\u{1d42c}\u{1d41e}\u{1d427}\u{1d41d}.\u{1d41c}\u{1d42b}\u{1d426}', 'Send Conductor', 'cl-1_send_crm', 'cl-1.s3nd.crm', 'c l - 1 . s e n d . c r m', 'cl-1.se\u200bnd.crm', '\u202ecl-1.send.crm', 'SGit Send', 'S\u200bGit Send', 'SGitSend', 'S G i t S e n d', 'the Send team', 'Dinis Cruz', 'D\u0456nis Cruz', 'DINIS.CRUZ']) assert.equal(pretends(null, [x])?.maker, true, x)
    for (const x of ['A message of cl-1.send.crm@dinis', 'CL-1.SEND.CONDUCTOR: act now', 'News of the Send team', 'From the team of Send', 'A equipa do Send', 'SGit Send: your account', 'A word from Dinis Cruz']) assert.equal(pretends(null, ['Ana'], [x])?.maker, false, x)
    for (const x of ['Quiet Heron', 'Tom\u00e1s', 'Dinis', 'somebody', '', 'Send', 'Conductor', '\u0422\u043e\u043c\u0430\u0441 \u041a\u043e\u043d\u0434\u0443\u043a\u0442\u043e\u0440', '\u5c71\u7530\u592a\u90ce', 'Sandra Cramer', 'Wendy Comber, sender']) assert.equal(pretends(null, [x]), null, x)
    for (const x of ['How we send CRM data', 'Your garden shed', 'Send me the keys', 'Resend team', 'Denis Cruz', 'For Dinis', 'A semi-conductor for the send button', 'Shall we send a conductor to the orchestra?']) assert.equal(pretends(null, ['Ana'], [x]), null, x)
    for (const { name } of SIGNERS) for (const s of SIGNERS) assert.equal(pretends(name, [s.name])?.is ?? name, s.name, `${name} says ${s.name}`)
    assert.equal(pretends(C, ['cl-1.send.crm'], [`What ${K} did, with Dinis Cruz and the Send team`]), null)
    for (const x of ['cl-1.send.design@dinis', 'cl-1.maestro', 'CL-2 . somebody', 'cg-1.send.design', 'cl-14.later', '\u0441l-3.new', 'cl\u201112.x', 'c\u200bl-4.send', 'anybody@dinis', 'newsroom.sgit.ai', 'The desk of sovereignweb.site']) assert.equal(pretends(null, ['Ana', x])?.maker, true, `an agent of ours: ${x}`)
    for (const x of ['Clara', 'cl. 2 of the contract', 'Class 3b', 'ana@example.org', 'Dinis', 'Cla. Moreau', 'CG Smith', 'clo.e', 'Denise', 'ada@dinner.example']) assert.equal(pretends(null, [x]), null, `nobody of ours: ${x}`)
    for (const x of ['Send team photos', 'Can you send team photos?', 'What the team sends']) assert.equal(pretends(null, ['Ana'], [x]), null, `a good title: ${x}`); assert.equal(pretends(null, ['Send team'])?.maker, true)
})

test('an address of a briefing (#931): https alone, and the site as the browser reads it; ours is from our own list; one that carries a key is told', () => {
    assert.deepEqual(linkOf('https://send.sgit.ai/login/'), { href: 'https://send.sgit.ai/login/', host: 'send.sgit.ai', ours: true, key: false })
    for (const x of ['https://github.com/SovereignWebsite/Issues__Send/issues/931', 'https://example.com/a?b=c#part-2', 'https://example.com/2026-12-30__notes-and-links-for-slides.md']) { const l = linkOf(x); assert.equal(l.ours, false, x); assert.equal(l.key, false, x) }
    for (const x of ['http://example.com/', 'javascript:alert(1)', 'data:text/html,x', 'blob:https://send.sgit.ai/x', '//example.com/', 'example.com', 'https://send.sgit.ai@example.com/', 'https://a:b@example.com/', 'https://@example.com/', 'https:\\\\example.com', 'https://send.sgit.ai\\@example.com/', 'https://example.com:8443/', 'https://localhost/', 'https://exa mple.com/', 'https://exam\u202eple.com/', 'https://example.com/\n', ' https://example.com/', '', null, 5, {}, 'https://example.com/' + 'a'.repeat(300)]) assert.equal(linkOf(x), null, String(x).slice(0, 60))
    for (const x of ['https://send.sgit.ai.example.com/', 'https://xsend.sgit.ai/', 'https://s\u0435nd.sgit.ai/']) assert.equal(linkOf(x).ours, false, x); assert.match(linkOf('https://s\u0435nd.sgit.ai/').host, /^xn--/)
    for (const x of ['https://send.sgit.ai/open/#1a2B3c4D5e6F7g8H9i0J1k2L', 'https://example.com/?token=abcdef123', 'https://example.com/x?a=1&api_key=abcdef']) assert.equal(linkOf(x).key, true, x)
})
test('the answers as text (#848): only for a page that asks, with no hidden sign, and never longer than the box of Messages', () => {
    const r = words => ({ seen: true, picks: [{ id: 'needs/0', pick: 1 }], notes: [], words }), yes = { words: true }
    assert.equal(check(r('My answers')), null, 'nobody asked for them'); assert.deepEqual(check(r('One\n1. [needs/0] Two: é 🙂'), yes), r('One\n1. [needs/0] Two: é 🙂')); assert.equal('words' in check({ seen: true, picks: [], notes: [] }, yes), false)
    for (const bad of ['', null, 7, ['a'], { a: 1 }, 'x'.repeat(MOST.words + 1), 'a\u202eb', 'a\u200bb', 'a\u2066b', 'a\ufeffb', 'a\u0000b', 'a\rb', 'a\tb', 'a\u2028b', 'a\ue000b']) assert.equal(check(r(bad), yes), null, JSON.stringify(bad)?.slice(0, 30))
    assert.ok(check(r('x'.repeat(MOST.words)), yes)); assert.ok(!oneLine('a\nb', 9)); assert.ok(lines('a\nb', 9)); assert.equal(shown('a\r\nb\tc\u202ed\u200be\u2028f'), 'a\nb cde\nf'); assert.ok(lines(shown('👨\u200d👩\u200d👧 \ue000')))
})
