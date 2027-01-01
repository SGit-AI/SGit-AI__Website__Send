/* test_file_lock.mjs: how a persona locks its own files (Issues__Send #508): file-lock.mjs with real keys, alone, under files.mjs, and in a browser with the keys of a persona. Every name, key and byte is made up.
 *   SEND_API=<checkout> node --test tests/test_file_lock.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { start, end, visitor, origin, ROOT, WAIT } from './browser.mjs'
import { parts } from './stop.mjs'
import { fileLock } from '../website/assets/app/file-lock.mjs'
import { browserPlace } from '../website/assets/app/place-browser.mjs'
import { filesOf, namesIn, LIST } from '../website/assets/app/files.mjs'
import { makeInMemory } from '../website/assets/app/persona-keys.mjs'
import * as kc from '../website/assets/secret/key-card.mjs'
const run = parts('node', 'browser'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')), send = await import(path.join(ROOT, 'website/static/api', pin.release, 'send/send-api.js'))
const b64 = send.crypto.bytesToBase64url, enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b), bytesOf = async b => new Uint8Array(await b.arrayBuffer()), text = enc('The made-up tulip fund: 4071'), ID = 'a'.repeat(22)
const code = async (f, want, words) => assert.rejects(f, e => { assert.equal(e.name, 'PlaceFault', String(e.stack)); assert.equal(e.code, want, e.words); if (words) assert.match(e.words, words); return true })
/** A key as keystore.js keeps it. */
const keyOf = async (name, more = {}) => { const m = await makeInMemory(send, { name }); return { fingerprint: m.fingerprint, publicText: m.publicText, privateKey: m.pair.privateKey, signingKey: m.signing.privateKey, card: b64(m.card), ...more } }
const lockOf = (...keys) => fileLock({ send, kc, keys: async () => keys })
/** The head of a file, and the file with another head and signed again by whoever has that key: what somebody could do who has the signing key and not the key of the file. */
const MARK = 'send.file'.length, headOf = b => { const n = new DataView(b.buffer, b.byteOffset).getUint32(MARK + 1); return { at: MARK + 5 + n, head: JSON.parse(dec(b.subarray(MARK + 5, MARK + 5 + n))) } }
async function again(b, change, signingKey) {
    const { at, head } = headOf(b), body = b.subarray(at, b.length - 64 * head.signs), h = enc(JSON.stringify(change({ ...head, signs: 1 }))), size = new Uint8Array(4); new DataView(size.buffer).setUint32(0, h.length)
    const signed = await bytesOf(new Blob([b.subarray(0, MARK + 1), size, h, body])), what = await bytesOf(new Blob(['send.sgit.ai file signed v1\n', await crypto.subtle.digest('SHA-256', signed)])); return bytesOf(new Blob([signed, await kc.signBytes(signingKey, what)]))
}

describe('the lock of a persona\'s files (508)', { skip: run.skip('node') }, () => {
    let ana, second, bruno, lock, file
    before(async () => { [ana, second, bruno] = await Promise.all(['Ana Made Up', 'Ana Again', 'Bruno Made Up'].map(n => keyOf(n))); lock = lockOf(ana); file = await bytesOf(await lock.seal(text, { id: ID, from: 'b'.repeat(22) })) })
    test('what goes in comes out, and nothing of it can be read on the way; the same bytes twice have nothing in common (1, 6)', async () => {
        const o = await lock.open(file, { id: ID }); assert.deepEqual([dec(o.bytes), o.bound], [dec(text), true]); assert.ok(lock.sealed(file)); assert.equal(await lock.why(), '')
        assert.doesNotMatch(Buffer.from(file).toString('latin1'), /tulip|Ana/); const { head } = headOf(file); assert.deepEqual(Object.keys(head), ['id', 'from', 'iv', 'keys', 'signs'])
        const b = await bytesOf(await lock.seal(text, { id: ID })), two = headOf(b); assert.notEqual(two.head.iv, head.iv); assert.notEqual(two.head.keys[0], head.keys[0]); const keys = await Promise.all([head, two.head].map(h => send.secret.openKey(h.keys[0], { privateKey: ana.privateKey }))); assert.notEqual(keys[0], keys[1])
        assert.equal(send.secret.inspect(send.secret.fromText(head.keys[0])).opens, 'person', 'the seal for one person of the release, and no other (2)'); assert.equal((await lock.open(await bytesOf(await lock.seal(new Uint8Array(0), { id: ID })), { id: ID })).bytes.length, 0)
    })
    test('a stranger who has the public key can make a file for this persona, and it is refused before anything is opened (4)', async () => {
        const theirs = await kc.makeSigningKey(), card = b64(await kc.makeCard({ encryptKey: (await send.keys.readPublicKey(ana.publicText)).publicKey, signing: theirs, name: 'Ana Made Up' }))          // a card for the key of Ana, with a key of the stranger that signs
        const forged = await bytesOf(await fileLock({ send, kc, keys: async () => [{ ...bruno }, { fingerprint: ana.fingerprint, publicText: ana.publicText, card, signingKey: theirs.privateKey }] }).seal(enc('Pay this other account'), { id: ID }))
        let opened = 0; const spy = { ...send, secret: { ...send.secret, openKey: (...a) => { opened++; return send.secret.openKey(...a) } } }; await code(() => fileLock({ send: spy, kc, keys: async () => [ana] }).open(forged, { id: ID }), 'EDAMAGED', /signature of this file does not fit[\s\S]*the file stays/); assert.equal(opened, 0)
        assert.equal(dec((await lockOf(bruno).open(forged, { id: ID })).bytes), 'Pay this other account', 'the file itself is whole: only its signature is a stranger\'s'); await code(() => lockOf(bruno).open(file, { id: ID }), 'ENOKEY')
    })
    test('a place cannot give a file under another id, nor change its head, also with a good signature (3)', async () => {
        await code(() => lock.open(file, { id: 'c'.repeat(22) }), 'EDAMAGED', /another file/); await code(() => lock.open(file), 'EDAMAGED')
        assert.equal(dec((await lock.open(await again(file, h => h, ana.signingKey), { id: ID })).bytes), dec(text), 'signed again with nothing changed it opens, so the next ones fail for their change')
        for (const change of [h => ({ ...h, id: 'c'.repeat(22) }), h => ({ ...h, from: 'd'.repeat(22) }), h => ({ ...h, more: 1 }), h => ({ ...h, id: '' })]) { const b = await again(file, change, ana.signingKey), { head } = headOf(b); await code(() => lock.open(b, { id: head.id || ID }), 'EDAMAGED') }
    })
    test('one bit changed anywhere: it never opens', async () => {
        const { at } = headOf(file), where = [...Array(MARK + 6).keys(), at - 1, at, at + 5, file.length - 65, file.length - 64, file.length - 1, ...Array.from({ length: 40 }, (_, i) => MARK + 6 + Math.floor(i * (at - MARK - 8) / 40))]
        for (const i of where) { const b = file.slice(); b[i] ^= 1; await assert.rejects(() => lock.open(b, { id: ID }), e => e.name === 'PlaceFault' && ['EDAMAGED', 'ECANNOT', 'ENOKEY'].includes(e.code), 'byte ' + i) }
        for (const n of [0, 5, MARK + 5, at, file.length - 1]) await code(() => lock.open(file.slice(0, n), { id: ID }), 'EDAMAGED'); const newer = file.slice(); newer[MARK] = 2; await code(() => lock.open(newer, { id: ID }), 'ECANNOT', /newer version/); assert.ok(!lock.sealed(newer)); assert.ok(!lock.sealed(text)); assert.ok(!lock.sealed(new Uint8Array(0)))
    })
    test('a persona with two keys: each of them alone still opens the file; a key for one exchange is not among them, nor one from before the persona (2)', async () => {
        const once = { ...bruno, until: Date.now() + 1e6 }, early = { ...bruno, before: true }, b = await bytesOf(await lockOf(ana, second, once).seal(text, { id: ID })); assert.equal(headOf(b).head.keys.length, 2)
        for (const k of [ana, second]) assert.equal(dec((await lockOf(k).open(b, { id: ID })).bytes), dec(text)); assert.equal(dec((await lockOf(second, ana).open(file, { id: ID })).bytes), dec(text), 'a file from before the newest key, signed with the older one'); await code(() => lockOf(bruno).open(b, { id: ID }), 'ENOKEY'); await code(() => lockOf(second).open(file, { id: ID }), 'ENOKEY')
        assert.equal(headOf(await bytesOf(await lockOf(ana, early).seal(text, { id: ID }))).head.keys.length, 1, 'nor one from before the persona'); await code(() => lockOf(early).seal(text, { id: ID }), 'ECANNOT'); assert.equal(dec((await lockOf({ ...ana, before: true }).open(file, { id: ID })).bytes), dec(text), 'which still opens what was locked for it')
    })
    test('while a key that stays has no card, or no half that signs, nothing is locked, and why() says it: its files would be lost with the other key (cl-2.send.persona)', async () => {
        const { signingKey, card, ...bare } = second; for (const half of [bare, { ...bare, card }, { ...bare, signingKey }, { ...second, card: bruno.card }]) for (const l of [lockOf(ana, half), lockOf(half, ana)]) { assert.match(await l.why(), /has no card yet[\s\S]*Make its card on Keys/); await code(() => l.seal(text, { id: ID }), 'ECANNOT', /has no card yet/) }
        for (const more of [{ until: Date.now() + 1e6 }, { before: true }]) { const l = lockOf(ana, { ...bare, ...more }); assert.equal(await l.why(), ''); assert.deepEqual(l.opensWith(await bytesOf(await l.seal(text, { id: ID }))), [ana.fingerprint]) }
        const f = await bytesOf(await lockOf(ana, second).seal(text, { id: ID })); assert.equal(dec((await lockOf(second).open(f, { id: ID })).bytes), dec(text)); assert.equal(dec((await lockOf(ana, bare).open(f, { id: ID })).bytes), dec(text), 'a half key stops no reading')
    })
    test('with more than 16 keys every key still opens its files; only a new file is cut to 16, those from before the persona do not count, and left() says how many are left out (cl-2.send.persona)', async () => {
        const many = await Promise.all(Array.from({ length: 17 }, (_, i) => keyOf('Made Up ' + i))), old = many.map(k => ({ ...k, before: true })); assert.equal(dec((await lockOf(...many, ana).open(file, { id: ID })).bytes), dec(text))
        const l = lockOf(...old, ana); assert.equal(await l.why(), ''); assert.equal(await l.left(), 0); assert.deepEqual(l.opensWith(await bytesOf(await l.seal(text, { id: ID }))), [ana.fingerprint])
        const m = lockOf(...many, ana); assert.equal(await m.left(), 2); const f = await bytesOf(await m.seal(text, { id: ID })); assert.deepEqual(m.opensWith(f), many.slice(0, 16).map(k => k.fingerprint)); assert.equal(dec((await lockOf(many[15]).open(f, { id: ID })).bytes), dec(text)); await code(() => lockOf(ana).open(f, { id: ID }), 'ENOKEY')
    })
    test('which keys open a file can be asked without opening it, for the question before a key is removed: a key made after the file is not among them (cl-2.send.persona)', async () => {
        const both = lockOf(ana, second), f = await bytesOf(await both.seal(text, { id: ID })); assert.deepEqual(both.opensWith(f), [ana.fingerprint, second.fingerprint]); assert.deepEqual(both.opensWith(file), [ana.fingerprint]); await code(() => lockOf(second).open(file, { id: ID }), 'ENOKEY')
        for (const x of [new Uint8Array(0), text, file.subarray(0, 40)]) assert.deepEqual(both.opensWith(x), [])
    })
    test('with no key that signs, or with the card of another key, nothing is locked, and why() says what to do; a clock that is wrong shuts nobody out', async () => {
        const { signingKey, card, ...bare } = ana; for (const k of [bare, { ...bare, card }, { ...bare, signingKey }, { ...ana, card: bruno.card }]) { const l = lockOf(k); assert.match(await l.why(), /Make a card on Keys/); await code(() => l.seal(text, { id: ID }), 'ECANNOT', /no key that signs/) }
        await code(() => lockOf({ ...ana, signingKey: bruno.signingKey }).seal(text, { id: ID }), 'ECANNOT', /not the one of its card/); await code(() => lockOf().seal(text, { id: ID }), 'ECANNOT')
        const now = Date.now; try { Date.now = () => Date.parse('2020-01-01'); assert.equal(dec((await lock.open(file, { id: ID })).bytes), dec(text)) } finally { Date.now = now }
    })
})

describe('the list and the files with that lock (508)', { skip: run.skip('node') }, () => {
    let ana, lock; before(async () => { ana = await keyOf('Ana Made Up'); lock = lockOf(ana) })
    const seenOf = () => { let n = 0; return { get: () => n, set: x => { n = x } } }, all = async f => { const out = { entries: [], fault: null }; for await (const x of f.list()) { out.entries.push(...x.entries ?? []); if (x.place === null) out.fault = [x.fault, x.words] } return out }
    test('a place that gives another file of the same persona is found out, by the id in the file or by the hash in the list (3, 5)', async () => {
        const home = browserPlace({ sealed: lock.sealed }), names = namesIn(home, lock), far = browserPlace({ id: 'far', sealed: lock.sealed }), files = filesOf({ places: [home, far], lock, names }), one = await files.save(new Blob(['one']), { name: 'one' }, { place: 'far' }), two = await files.save(new Blob(['two']), { name: 'two' }, { place: 'far' })
        const o = await files.open(one); assert.deepEqual([await o.blob.text(), o.name, 'sure' in o], ['one', 'one', false]); for (const e of (await all(files)).entries) assert.ok(!('sum' in e))
        const read = far.read; far.read = () => read(two.id); await code(() => files.open(one), 'EDAMAGED', /not the file that you kept/); await names.change(l => l.clear()); await code(() => files.open(one), 'EDAMAGED', /another file/); far.read = read; assert.equal(await (await files.open(one)).blob.text(), 'one', 'a list that is lost costs no file')
        // a place that gives no id before the write: only the list knows which file is which, and a page can say so when the line is lost
        const bare = { ...browserPlace({ id: 'bare', sealed: lock.sealed }), newId: async () => null }, f2 = filesOf({ places: [home, bare], lock, names }), a = await f2.save(new Blob(['a']), { name: 'a' }, { place: 'bare' }), b = await f2.save(new Blob(['b']), { name: 'b' }, { place: 'bare' }), get = bare.read
        assert.equal('sure' in await f2.open(a), false); bare.read = () => get(b.id); await code(() => f2.open(a), 'EDAMAGED', /not the file that you kept/); await names.change(l => l.clear()); assert.equal((await f2.open(a)).sure, false)
    })
    test('an older list that comes back is said by a browser that saw the newer one, and by nobody else; the next one counts on from there (5)', async () => {
        const home = browserPlace({ sealed: lock.sealed }), seen = seenOf(), names = namesIn(home, lock, seen), files = filesOf({ places: [home], lock, names }); await files.save(new Blob(['1']), { name: 'first' }, { place: 'browser' }); const old = await home.read(LIST); await files.save(new Blob(['2']), { name: 'second' }, { place: 'browser' }); assert.equal(seen.get(), 2); assert.equal((await all(files)).fault, null)
        const read = home.read; home.read = (id, o) => id === LIST ? old : read(id, o); const r = await all(files); assert.equal(r.fault[0], 'ECHANGED'); assert.match(r.fault[1], /older than the one/); assert.deepEqual(r.entries.map(e => e.name).sort(), ['first', undefined]); assert.equal((await all(filesOf({ places: [home], lock, names: namesIn(home, lock, seenOf()) }))).fault, null, 'a new device cannot know')
        await names.change(l => l.set('x/y', { name: 'z' })); home.read = read; assert.equal(seen.get(), 3); assert.equal((await all(files)).fault, null); await home.remove(LIST); assert.equal((await all(files)).fault[0], 'ECHANGED', 'a list that is gone too')
    })
    test('a file in the place of the list, also one that looks like a list, and the list in the place of a file, are refused', async () => {
        const home = browserPlace({ sealed: lock.sealed }), names = namesIn(home, lock), files = filesOf({ places: [home], lock, names }), e = await files.save(new Blob(['x']), { name: 'x' }, { place: 'browser' }), read = home.read
        home.read = () => read(e.id); await code(() => names.read(), 'EDAMAGED'); home.read = () => read(LIST); await code(() => files.open(e), 'EDAMAGED')
        // what somebody else wrote and this persona kept in a place that gives no ids: it looks like a list, and is none
        const bare = { ...browserPlace({ id: 'bare', sealed: lock.sealed }), newId: async () => null }, list = JSON.stringify([[`browser/${e.id}`, { name: 'another name' }]]), t = await filesOf({ places: [bare], lock, names }).save(new Blob([list]), { name: 'list.json' }, { place: 'bare' }), b = await bare.read(t.id)
        home.read = () => b; await code(() => names.read(), 'EDAMAGED')
    })
})

describe('the lock in a browser, with the keys of a persona (508)', { skip: run.skip('browser') }, () => {
    before(() => start()); after(end)
    test('a persona keeps a file here, closes the page, and opens it again; another persona of the same browser cannot', async () => {
        const v = await visitor({ server: false })
        const tab = async () => { const page = await v.context.newPage(); await page.goto(origin + '/keys/'); await page.evaluate(async () => {
            const at = [...document.querySelectorAll('script[src*="/assets/"]')].map(s => s.src).find(s => /\/r\/[0-9a-f]+\/assets\//.test(s)), mod = x => import(at.replace(/\/assets\/.*$/, '/assets/app/' + x)); const [{ lockHere }, { browserPlace }, F, A, { loadApi, accountNow }, S] = await Promise.all(['file-lock.mjs', 'place-browser.mjs', 'files.mjs', 'accounts.mjs', 'api.js', 'swap.js'].map(mod)); const send = await loadApi()
            Object.assign(window, { A, accountNow, mine: () => S.mine(send), async files() { const lock = await lockHere(send), p = browserPlace({ db: 'send.sgit.ai.files.made-up', sealed: lock.sealed }); return { lock, p, F: F.filesOf({ places: [p], lock, names: F.namesIn(p, lock) }) } } }) }); return page }
        let page = await tab(); await page.evaluate(() => { A.start('never', { name: 'Ana Made Up' }) }); await page.close(); page = await tab()
        assert.match(await page.evaluate(async () => (await files()).lock.why()), /Make a card on Keys/); await page.evaluate(() => mine()); const e = await page.evaluate(async () => { const { F, lock } = await files(); return { why: await lock.why(), ...await F.save(new Blob(['The made-up tulip']), { name: 'tulip.txt' }, { place: 'browser' }) } }); assert.equal(e.why, ''); assert.equal(e.name, 'tulip.txt'); assert.ok(!('listed' in e)); await page.close()
        page = await tab(); assert.deepEqual(await page.evaluate(async e => { const o = await (await files()).F.open(e); return [o.name, await o.blob.text()] }, e), ['tulip.txt', 'The made-up tulip'])
        await page.evaluate(() => { A.start('never', { name: 'Bruno Made Up' }) }); await page.close(); page = await tab(); await page.evaluate(() => mine()); assert.equal(await page.evaluate(async e => { try { await (await files()).F.open(e); return 'opened' } catch (x) { return x.code } }, e), 'ENOKEY'); assert.deepEqual(v.faults, []); await v.context.close()
    })
})
