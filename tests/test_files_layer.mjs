/* test_files_layer.mjs: the layer for files of Issues__Send #508: this browser as a place (in memory and in a database of a real browser), and files.mjs, the one list over all places. Every name, key and byte is made up.
 *   SEND_API=<checkout> node --test tests/test_files_layer.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { trouble } from './places/trouble.mjs'
import { readFile } from 'node:fs/promises'
import { CHECKS, run as check } from './places/suite.mjs'
import { worldOf } from './places/world-browser.mjs'
import { start, end, visitor, origin } from './browser.mjs'
import { parts } from './stop.mjs'
import { browserPlace, LIMITS } from '../website/assets/app/place-browser.mjs'
import { filesOf, namesIn, LIST } from '../website/assets/app/files.mjs'
const run = parts('memory', 'database')

/** A lock for the tests: AES-GCM with a key of its own, behind a mark. How a persona locks is another module, and read by security. The page gets the same function. */
const lockOf = async raw => { const mark = [77, 65, 68, 69], key = await crypto.subtle.importKey('raw', new Uint8Array(32).fill(raw), 'AES-GCM', false, ['encrypt', 'decrypt']); return {
    sealed: b => mark.every((x, i) => b[i] === x),
    async seal(b) {  const iv = crypto.getRandomValues(new Uint8Array(12)); return new Blob([new Uint8Array(mark), iv, await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, b)]) },
    async open(b) { try { return { bound: true, bytes: new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(4, 16) }, key, b.slice(16))) } } catch { throw Object.assign(new Error('not for this persona'), { code: 'ENOKEY' }) } } } }
const blob = t => new Blob([t]), code = async (f, want, why) => assert.rejects(f, e => { assert.equal(e.name, 'PlaceFault', String(e)); assert.equal(e.code, want, why); return true })
const all = async (files, o) => { const out = { entries: [], done: [], faults: {} }; for await (const x of files.list(o)) { if (x.entries) out.entries.push(...x.entries); if (x.done) out.done.push(x.place); if (x.fault) out.faults[x.place] = x.fault } return out }

describe('this browser as a place, in memory (508)', { skip: run.skip('memory') }, () => {
    test('a list that is written over: of twenty at the same moment one goes through; a write with no version is refused', async () => {
        const lock = await lockOf(1), p = browserPlace({ sealed: lock.sealed }), e = await p.write(await lock.seal(new Uint8Array(3)))
        const tried = await Promise.allSettled(Array.from({ length: 20 }, async (_, i) => p.replace(e.id, await lock.seal(new Uint8Array(i + 4)), { if: e.version }))), good = tried.filter(t => t.status === 'fulfilled')
        assert.equal(good.length, 1); assert.ok(tried.filter(t => t.status === 'rejected').every(t => t.reason.code === 'ECHANGED')); await code(async () => p.replace(e.id, await lock.seal(new Uint8Array(1))), 'ECANNOT', 'never blind')
        assert.equal((await p.read(e.id)).size, good[0].value.size)
    })
    test('the bin keeps a file for thirty days and not longer; nothing that is not encrypted goes in; an id that says something is refused', async () => {
        let t = Date.parse('2026-12-31T12:00:00Z'); const lock = await lockOf(1), p = browserPlace({ sealed: lock.sealed, now: () => t }), a = await p.write(await lock.seal(new Uint8Array(3))), b = await p.write(await lock.seal(new Uint8Array(3)))
        const list = async () => { const out = []; for await (const x of p.list()) out.push(...x.map(e => e.id)); return out }
        const ua = await p.bin(a.id); t += 29 * 86400e3; assert.deepEqual(await list(), [b.id]); assert.equal((await ua.undo()).id, a.id); assert.equal((await list()).length, 2)
        const ub = await p.bin(b.id); t += LIMITS.binDays * 86400e3; assert.deepEqual(await list(), [a.id]); await code(() => ub.undo(), 'ENOTFOUND')
        await code(() => p.write(blob('a letter')), 'ECANNOT'); await code(async () => browserPlace().write(await lock.seal(new Uint8Array(1))), 'ECANNOT', 'with nothing that says what is encrypted'); await code(async () => p.write(await lock.seal(new Uint8Array(1)), { from: 'for Ada' }), 'ECANNOT'); assert.equal((await list()).length, 1)
    })
})

describe('the checks that every place shares, in memory (508)', { skip: run.skip('memory') }, () => { for (const { name } of CHECKS) test(name, async t => t.diagnostic(await check(name, worldOf(browserPlace, null)))) })

describe('one list over all places (508)', { skip: run.skip('memory') }, () => {
    const made = async () => { const lock = await lockOf(1), home = browserPlace({ sealed: lock.sealed }), far = trouble({ id: 'far', sealed: lock.sealed }), names = namesIn(home, lock); return { lock, home, far, names, files: filesOf({ places: [home, far.place], lock, names }) } }
    test('save, list and open: the name, the folder and for whom come back, and a place holds none of them', async () => {
        const { files, home, far } = await made(), a = await files.save(blob('one'), { name: 'Rent 2026.txt', kind: 'text/plain', folder: 'Home', for: 'Ada', words: { model: 'made-up-1', price: '0.02' } }, { place: 'far' }), b = await files.save(blob('two'), { name: 'Rent 2027.txt', kind: 'text/plain' }, { place: 'far', from: a })
        const r = await all(files); assert.deepEqual(r.done.sort(), ['browser', 'far']); assert.deepEqual(r.entries.map(e => e.name).sort(), ['Rent 2026.txt', 'Rent 2027.txt'], 'and not the list itself'); const e = r.entries.find(e => e.id === a.id); assert.deepEqual([e.folder, e.for, e.words, e.kind, e.place], ['Home', 'Ada', { model: 'made-up-1', price: '0.02' }, 'text/plain', 'far']); assert.equal(r.entries.find(e => e.id === b.id).from, a.id)
        const o = await files.open(b); assert.equal(await o.blob.text(), 'two'); assert.deepEqual([o.name, o.kind, o.from], ['Rent 2027.txt', 'text/plain', a.id]); assert.equal(o.blob.type, 'application/octet-stream', 'no type of a file runs on a page of ours')
        for (const p of [home, far.place]) for await (const page of p.list()) for (const e of page) { assert.ok(Object.keys(e).every(k => ['id', 'place', 'size', 'made', 'changed', 'version', 'from'].includes(k))); const raw = Buffer.from(await (await p.read(e.id)).arrayBuffer()).toString('latin1'); assert.doesNotMatch(raw, /Rent|Home|Ada|made-up-1|two/) }
    })
    test('the size as the person knows it stands in the list, and the place holds another; a list from before has none, and none is guessed; a list that cannot be read is said with what it means (cl-2.send.design, 1119)', async () => {
        const { files, names, home, far, lock } = await made(); const a = await files.save(blob('seven b'), { name: 'a.txt', bytes: 999 }, { place: 'far' }); await files.save(blob(''), { name: 'empty.txt' }, { place: 'far' }); assert.equal(a.bytes, 7, 'counted here, not told')
        let r = await all(files), by = n => r.entries.find(e => e.name === n); assert.equal(by('a.txt').bytes, 7); assert.ok(by('a.txt').size > 7); assert.equal(by('empty.txt').bytes, 0)
        for (const bad of [undefined, -1, 1.5, '7', 1e300]) { await names.change(l => { const k = [...l.keys()].find(k => k.endsWith(a.id)); l.set(k, { ...l.get(k), bytes: bad }) }); r = await all(files); assert.ok(!('bytes' in by('a.txt')), String(bad)) }
        const other = await lockOf(2), said = []; for await (const x of filesOf({ places: [home, far.place], lock: other, names: namesIn(home, other) }).list()) if (x.place === null) said.push(x.words); assert.equal(said.length, 1); assert.match(said[0], /without names and folders\. Each file still says its own name/)
    })
    test('a place that never answers holds up no other, and one that is signed out says so; the list can be stopped', { timeout: 20000 }, async () => {
        const { files, far, lock, names, home } = await made(); await files.save(blob('here'), { name: 'here.txt' }, { place: 'browser' }); await files.save(blob('there'), { name: 'there.txt' }, { place: 'far' })
        far.o.signedOut = true; let r = await all(files); assert.deepEqual(r.entries.map(e => e.name), ['here.txt']); assert.deepEqual(r.faults, { far: 'ESIGNEDOUT' }); await code(() => files.save(blob('x'), { name: 'x' }, { place: 'far' }), 'ESIGNEDOUT'); far.o.signedOut = false
        far.o.never = true; const stop = new AbortController(), seen = []; await code(async () => { for await (const x of files.list({ signal: stop.signal })) { seen.push(...x.entries ?? []); if (x.done) stop.abort() } }, 'EABORT'); assert.deepEqual(seen.map(e => e.name), ['here.txt'])
        far.o.never = false; r = await all(files); assert.equal(r.entries.length, 2)
        const other = await lockOf(2); r = await all(filesOf({ places: [home, far.place], lock: other, names: namesIn(home, other) })); assert.equal(r.faults.null, 'ENOKEY'); assert.equal(r.entries.length, 2, 'the files are there'); assert.ok(r.entries.every(e => !('name' in e)), 'and no name is guessed'); await code(() => filesOf({ places: [home], lock: other, names }).open(r.entries.find(e => e.place === 'browser')), 'ENOKEY')
    })
    test('the list of the names is lost: each file still says its own name; its line cannot be written: the file is kept, and that is said', async () => {
        const { files, home, lock } = await made(), a = await files.save(blob('one'), { name: 'one.txt', folder: 'F' }, { place: 'far' }); await home.remove(LIST); const r = await all(files); assert.equal(r.entries.length, 1); assert.ok(!('name' in r.entries[0])); assert.equal((await files.open(a)).name, 'one.txt')
        const t = trouble({ id: 'browser', inner: home }), files2 = filesOf({ places: [t.place], lock, names: namesIn(t.place, lock) }); t.o.breaks.write = 2; const e = await files2.save(blob('two'), { name: 'two.txt' }, { place: 'browser' }); assert.equal(e.listed, false); assert.equal((await files2.open(e)).name, 'two.txt')
        const w = home.write, given = []; const noId = filesOf({ places: [{ ...home, newId: async () => null, write: (b, o) => { given.push('id' in o); return w(b, o) } }], lock, names: namesIn(home, lock) }); await noId.save(blob('y'), { name: 'y' }, { place: 'browser' }); assert.deepEqual(given, [false], 'a place that gives no id before the write gets none')
        await code(() => files.save(blob('x'), { name: '' }, { place: 'far' }), 'ECANNOT'); await code(() => files.save(blob('x'), { name: 'a\nb' }, { place: 'far' }), 'ECANNOT'); await code(() => files.open({ id: a.id, place: 'nowhere' }), 'ENOTFOUND')
    })
    test('bytes that another put there: a head that is wrong, too long or newer is said, and nothing of it reaches the page', async () => {
        const { files, far, lock } = await made(), head = (h, n) => { const b = new TextEncoder().encode(h), out = new Uint8Array(4 + b.length); new DataView(out.buffer).setUint32(0, n ?? b.length); out.set(b, 4); return out }, put = async b => ({ ...await far.place.write(await lock.seal(b)), place: 'far' })
        for (const [b, want] of [[new Uint8Array(2), 'EDAMAGED'], [head('{"v":1}', 4e9), 'EDAMAGED'], [head('not json'), 'EDAMAGED'], [head('null'), 'ECANNOT'], [head('{"v":2}'), 'ECANNOT']]) await code(async () => files.open(await put(b)), want)
        const o = await files.open(await put(head('{"v":1,"name":"a\\u0000b","kind":"<script>","from":"../x","made":"never","more":1}'))); assert.deepEqual(Object.keys(o), ['blob'])
    })
    test('500 files and more, without content; forty names at once, and each is there', async () => {
        const { files, far, names } = await made(), lock = await lockOf(1), b = await lock.seal(new Uint8Array(1)); for (let i = 0; i < 510; i++) await far.place.write(b); far.place.read = () => assert.fail('a list reads no content')
        const sizes = []; for await (const x of files.list()) if (x.entries) sizes.push(x.entries.length); assert.deepEqual(sizes, [500, 10])
        await Promise.all(Array.from({ length: 40 }, (_, i) => names.change(l => l.set(`far/${i}`, { name: `n${i}` })))); assert.equal((await names.read()).lines.size, 40)
    })
})

describe('this browser as a place, in its database (508)', { skip: run.skip('database') }, () => {
    before(() => start()); after(end)
    const tab = async v => {
        const page = await v.context.newPage(); await page.goto(origin + '/keys/')
        await page.evaluate(async lock => {
            const at = [...document.querySelectorAll('script[src*="/assets/"]')].map(s => s.src).find(s => /\/r\/[0-9a-f]+\/assets\//.test(s)), mod = x => import(at.replace(/\/assets\/.*$/, '/assets/app/' + x))
            const [{ browserPlace }, F] = await Promise.all([mod('place-browser.mjs'), mod('files.mjs')])
            Object.assign(window, { lock, browserPlace, P: browserPlace({ db: 'send.sgit.ai.files.made-up', sealed: lock.sealed }) }); window.N = F.namesIn(P, lock); window.F = F.filesOf({ places: [P], lock, names: N })
            window.tried = async f => { try { return await f() } catch (e) { return e.name === 'PlaceFault' ? e.code : 'no fault of a place: ' + e } }
        }, await page.evaluateHandle(lockOf, 1)); return page
    }
    test('a file is there after the page is closed, in another tab too; two tabs that write names at the same moment lose none', async () => {
        const v = await visitor({ server: false }), one = await tab(v), two = await tab(v), e = await one.evaluate(async () => F.save(new Blob(['one']), { name: 'one.txt', folder: 'A' }, { place: 'browser' }))
        await Promise.all([one, two].map((p, t) => p.evaluate(t => Promise.all(Array.from({ length: 20 }, (_, i) => N.change(l => l.set(`far/${t}-${i}`, { name: `n${t}-${i}` })))), t)))
        assert.equal(await two.evaluate(async () => (await N.read()).lines.size), 41); await one.close(); await two.close(); const three = await tab(v)
        assert.deepEqual(await three.evaluate(async e => { const o = await F.open(e), names = []; for await (const x of F.list()) names.push(...(x.entries ?? []).map(e => e.name)); return [o.name, await o.blob.text(), names] }, e), ['one.txt', 'one', ['one.txt']]); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('bytes that were changed in the database are said and not given; the database goes with the persona, and an open page makes no empty one again', async () => {
        const v = await visitor({ server: false }), page = await tab(v), id = await page.evaluate(async () => (await P.write(await lock.seal(new Uint8Array([1, 2, 3])))).id)
        const flip = () => page.evaluate(id => new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.files.made-up'); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction('bytes', 'readwrite'), s = t.objectStore('bytes'); s.get(id).onsuccess = e => { const b = e.target.result; b[b.length - 1] ^= 1; s.put(b, id) }; t.oncomplete = () => { r.result.close(); ok() } } }), id)
        await flip(); assert.equal(await page.evaluate(id => tried(() => P.read(id)), id), 'EDAMAGED')
        await page.evaluate(() => new Promise((ok, no) => { const r = indexedDB.deleteDatabase('send.sgit.ai.files.made-up'); r.onsuccess = ok; r.onerror = no }))
        assert.equal(await page.evaluate(async () => tried(async () => P.write(await lock.seal(new Uint8Array(1))))), 'ESIGNEDOUT'); assert.equal(await page.evaluate(() => P.can().write), false, 'and can() says so'); assert.ok(!(await page.evaluate(async () => (await indexedDB.databases()).map(d => d.name))).includes('send.sgit.ai.files.made-up')); await v.context.close()
    })
    test('20 MB go in and come back the same; the room is told; no room is EROOM', async () => {
        const v = await visitor({ server: false }), page = await tab(v); const r = await page.evaluate(async () => {
            const b = new Uint8Array(20 * 1024 * 1024); for (let i = 0; i < b.length; i += 65536) crypto.getRandomValues(b.subarray(i, i + 65536)); const h = async x => String(new Uint8Array(await crypto.subtle.digest('SHA-256', x)))
            const steps = [], e = await F.save(new Blob([b]), { name: 'large' }, { place: 'browser', progress: (n, of) => steps.push(n === of) }), o = await F.open(e); return { same: await h(await o.blob.arrayBuffer()) === await h(b), room: await P.room(), steps }
        }); assert.ok(r.same); assert.ok(r.room.used > 0 && r.room.free > 0); assert.deepEqual(r.steps, [true])
        await v.context.close()
        const small = await visitor({ server: false }), p2 = await tab(small), cdp = await small.context.newCDPSession(p2); await cdp.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 1024 * 1024 })   // before the first write: Chromium remembers the room for a moment
        assert.deepEqual(await p2.evaluate(async () => { const kept = await P.write(await lock.seal(new Uint8Array(1000))), far = await tried(async () => P.write(await lock.seal(new Uint8Array(5 * 1024 * 1024)))), ids = []; for await (const x of P.list()) ids.push(...x.map(e => e.id)); return [far, ids.length, ids[0] === kept.id] }), ['EROOM', 1, true], 'nothing half written stays, and what was there does'); await small.context.close()
    })
    test('the checks that every place shares, each on a database of its own', async t => {
        const v = await visitor({ server: false }), page = await tab(v), code = async f => (await readFile(new URL(f, import.meta.url), 'utf8')).replace(/^export /gm, '')
        await page.evaluate(`{ ${await code('./places/suite.mjs')}; window.suite = run }`); await page.evaluate(`{ ${await code('./places/world-browser.mjs')}; window.worldOf = worldOf }`)
        for (const [i, { name }] of CHECKS.entries()) await t.test(name, async t => { const r = await page.evaluate(async ([n, db]) => { try { return { did: await suite(n, worldOf(browserPlace, db)) } } catch (e) { return { why: String(e?.stack ?? e) } } }, [name, 'made-up-' + i]); assert.equal(r.why, undefined, r.why); t.diagnostic(r.did) })
        await v.context.close()
    })
})
