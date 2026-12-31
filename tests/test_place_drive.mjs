/* test_place_drive.mjs: place-drive.mjs, a person's Google Drive as a place for files, in the form of Issues__Send #508. In a real browser, with the pretend Google. Every word is made up.
 *   node --test tests/test_place_drive.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { pretend } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor, origin, says, WAIT } from './browser.mjs'
import { join } from '../website/assets/app/drive-list.mjs'

const cleanup = []; before(start); after(async () => { for (const f of cleanup) f(); await end() })
/** Two devices of one person: each a browser of its own, signed in to the same pretend Google. In the page: P the place, S(text) sealed bytes, T(blob) their text, tried(f) what came out, or the code of the fault. */
async function devices(n = 1, o = {}) {
    const g = await pretend(o, { origin, cleanup }), all = []
    for (let i = 0; i < n; i++) {
        const v = await visitor({ server: false, lost: true }); await v.context.addInitScript(s => { try { localStorage.setItem('send.sgit.ai.google-test', s) } catch { /* the pretend Google's own page */ } }, JSON.stringify(g.settings))
        const { page } = v; await page.goto(origin + '/admin/drive-check/'); const [p] = await Promise.all([page.waitForEvent('popup', { timeout: WAIT }), page.click('#trial-sign-in')]); await p.click('#yes'); await says(page, '#trial-says', /Send made in this Drive|No file that Send made/)
        await page.evaluate(async () => {
            const at = document.querySelector('script[src*="drive-check"]').src, mod = x => import(new URL(x, at).href), [google, own, { GOOGLE }, { drivePlace, PlaceFault }] = await Promise.all([mod('google.js'), mod('google-identity.mjs'), mod('google-config.js'), mod('place-drive.mjs')])
            Object.assign(window, { google, P: drivePlace({ google, own, at: GOOGLE, sealed: b => new TextDecoder().decode(b.subarray(0, 7)) === 'sealed:' }), bare: drivePlace({ google, own, at: GOOGLE }), S: t => new Blob(['sealed:' + t]), T: async b => (await b.text()).slice(7),
                all: async () => { const out = []; for await (const page of P.list()) out.push(...page); return out }, tried: async f => { try { const r = await f(); return r instanceof Blob ? await T(r) : r ?? 'done' } catch (e) { if (!(e instanceof PlaceFault)) return 'not a fault of a place: ' + e; return e.code } } })
        }); all.push({ v, page })
    }
    return { g, all, page: all[0].page, close: () => Promise.all(all.map(x => x.v.context.close())) }
}

describe('Google Drive as a place for files (508)', { concurrency: 3, skip: parts('all').skip('all') }, () => {
    test('write, list, read: the same bytes; Google is told no name, no folder and no word about it; a new saving is a new file that names the one before', async () => {
        const { g, page, close } = await devices(), r = await page.evaluate(async () => { const steps = [], a = await P.write(S('one'), { progress: (n, all) => steps.push([n, all]) }), b = await P.write(S('two'), { from: a.id }); return { a, b, text: [await T(await P.read(a.id)), await T(await P.read(b.id))], list: await all(), last: steps.at(-1), can: P.can(), room: await P.room() } })
        assert.deepEqual(r.text, ['one', 'two']); assert.equal(r.b.from, r.a.id); assert.equal(r.a.size, 10); assert.deepEqual(r.last, [10, 10]); assert.deepEqual(r.list.map(e => e.id).sort(), [r.a.id, r.b.id].sort()); assert.ok(r.list.every(e => Object.keys(e).every(k => ['id', 'place', 'size', 'made', 'changed', 'version', 'from'].includes(k)))); assert.deepEqual(r.room, { used: 4026531840, free: 12079595520 })
        for (const f of g.files.values()) { assert.match(f.name, /^Send, encrypted file, \d{4}-\d\d-\d\d$/); assert.ok(Object.keys(f.appProperties).every(k => ['kind', 'v', 'from'].includes(k))); assert.ok(!f.permissions.some(p => p.type === 'anyone'), 'shared with nobody') }
        const seen = join([...g.files.values()], []); assert.deepEqual([seen.kept.length, seen.ours.length, seen.others.length], [2, 0, 0], '/drive/ knows them as files that somebody keeps')
        assert.equal(r.can.notices, 'looks-first'); assert.deepEqual(r.can.stays.bin, { where: 'the bin of Google Drive', days: 30 }); assert.equal(r.can.stays.remove.days, null); await close()
    })
    test('the answer to a write gets lost: the file is found by the id that was asked for before, and a second try makes no second file; the same id for other bytes is refused', async () => {
        const { g, page, close } = await devices(); g.o.lostAnswers = true; const id = await page.evaluate(async () => window.id = await P.newId()); await page.clock.install(); const wait = page.evaluate(() => tried(() => P.write(S('one'), { id: window.id }))); for (let i = 0; i < 30; i++) { await page.clock.runFor(16000); await page.waitForTimeout(60) }
        const first = await wait; assert.equal(first.id, id, 'it is there, although Google never said so'); g.o.lostAnswers = false; assert.equal(g.files.size, 1)
        assert.equal((await page.evaluate(() => tried(() => P.write(S('one'), { id: window.id })))).id, id); assert.equal(g.files.size, 1, 'no second file'); assert.equal(await page.evaluate(() => tried(() => P.write(S('other'), { id: window.id }))), 'ECHANGED'); assert.equal(await page.evaluate(() => tried(() => P.read(window.id))), 'one'); await close()
    })
    test('two devices: each saving is a file of its own, and nothing is lost; a list that is written over is refused for the older one, which then joins', async () => {
        const { g, all: [a, b], close } = await devices(2), e = await a.page.evaluate(() => P.write(S('first')))
        for (const x of [a, b]) await x.page.evaluate(id => P.write(S('mine'), { from: id }), e.id); assert.equal((await a.page.evaluate(() => all())).filter(x => x.from === e.id).length, 2)
        const list = await a.page.evaluate(async () => P.write(S('list 1'))), done = await a.page.evaluate(([id, v]) => P.replace(id, S('list 2'), { if: v }), [list.id, list.version]); assert.notEqual(done.version, list.version); assert.equal(done.id, list.id)
        assert.equal(await b.page.evaluate(([id, v]) => tried(() => P.replace(id, S('older'), { if: v })), [list.id, list.version]), 'ECHANGED'); assert.equal(await b.page.evaluate(id => tried(() => P.read(id)), list.id), 'list 2'); assert.equal((await b.page.evaluate(([id, v]) => tried(() => P.replace(id, S('joined'), { if: v })), [list.id, done.version])).id, list.id)
        assert.equal(await b.page.evaluate(id => tried(() => P.replace(id, S('blind'))), list.id), 'ECANNOT', 'never blind'); assert.equal(await a.page.evaluate(id => tried(() => P.read(id)), list.id), 'joined'); assert.equal(g.files.size, 4); await close()
    })
    test('it touches its own files only: a persona, a file that was sent and one of another site are not there for it; nothing that is not encrypted goes in', async () => {
        const { g, page, close } = await devices(); const kinds = { persona: 'send-identity', sent: 'send-file', other: 'made-up-site', none: null }, ids = {}
        for (const [name, kind] of Object.entries(kinds)) { const id = ids[name] = '1' + name.padEnd(30, 'x'); g.files.set(id, { id, name: 'made up', data: Buffer.from('sealed:not mine'), ...kind && { appProperties: { kind, v: '1' } }, permissions: [], trashed: false }) }
        assert.deepEqual(await page.evaluate(() => all()), []); for (const id of Object.values(ids)) for (const call of ['read', 'bin', 'remove', 'replace']) assert.equal(await page.evaluate(([id, call]) => tried(() => call === 'replace' ? P.replace(id, S('x'), { if: 'r0' }) : P[call](id)), [id, call]), 'ENOTFOUND', call)
        assert.equal(g.files.size, 4); assert.ok([...g.files.values()].every(f => !f.trashed && String(f.data) === 'sealed:not mine'))
        assert.deepEqual(await page.evaluate(async () => [await tried(() => P.write(new Blob(['a letter']))), await tried(() => bare.write(S('x'))), await tried(() => P.write(S('x'), { from: 'Ada' })), await tried(() => P.read('../about'))]), ['ECANNOT', 'ECANNOT', 'ECANNOT', 'ENOTFOUND']); assert.equal(g.files.size, 4); assert.ok(!g.log.some(r => /files\/\.\.|\/about$/.test(r.url))); await close()
    })
    test('bin and undo, and remove for good, also from the bin; what is not there any more is said', async () => {
        const { g, page, close } = await devices(), id = await page.evaluate(async () => { const e = await P.write(S('one')); window.U = await P.bin(e.id); return e.id })
        assert.equal(g.files.get(id).trashed, true); assert.deepEqual(await page.evaluate(() => all()), []); assert.equal(await page.evaluate(id => tried(() => P.read(id)), id), 'ENOTFOUND'); assert.equal((await page.evaluate(() => U.undo())).id, id); assert.equal(await page.evaluate(id => tried(() => P.read(id)), id), 'one')
        await page.evaluate(async id => { window.U = await P.bin(id); await P.remove(id) }, id); assert.equal(g.files.size, 0); assert.equal(await page.evaluate(() => tried(() => U.undo())), 'ENOTFOUND'); assert.equal(await page.evaluate(id => tried(() => P.remove(id)), id), 'ENOTFOUND'); await close()
    })
    test('damaged, full, stopped, signed out: each has its code, and nothing is left behind', async () => {
        const { g, page, close } = await devices(), id = await page.evaluate(async () => (await P.write(S('one'))).id); g.o.full = true; assert.equal(await page.evaluate(() => tried(() => P.write(S('x')))), 'EROOM'); g.o.full = false
        g.o.damaged = true; assert.equal(await page.evaluate(() => tried(() => P.write(S('x')))), 'EDAMAGED'); g.o.damaged = false; assert.equal([...g.files.values()].filter(f => !f.trashed).length, 1)
        await page.route('**/drive/files/*alt=media', r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': origin }, body: 'sealed:0ne' })); assert.equal(await page.evaluate(id => tried(() => P.read(id)), id), 'EDAMAGED', 'the same length, and other bytes'); await page.unroute('**/drive/files/*alt=media')
        g.o.slow = 300; assert.equal(await page.evaluate(() => { const c = new AbortController(); setTimeout(() => c.abort(), 80); return tried(() => P.write(S('x'), { signal: c.signal })) }), 'EABORT'); g.o.slow = 0; await page.waitForTimeout(500); assert.equal([...g.files.values()].filter(f => !f.trashed).length, 1); assert.equal(await page.evaluate(() => { const c = new AbortController(); c.abort(); return tried(() => P.write(S('x'), { signal: c.signal })) }), 'EABORT')
        await page.evaluate(() => google.signOut()); assert.deepEqual(await page.evaluate(async id => [P.can().write, await tried(() => P.read(id)), await tried(() => all()), await tried(() => P.write(S('x')))], id), [false, 'ESIGNEDOUT', 'ESIGNEDOUT', 'ESIGNEDOUT']); await close()
    })
    test('500 files and more come page by page, without content', async () => {
        const { g, page, close } = await devices(1, { page: 200 }); for (let i = 0; i < 510; i++) { const id = '1' + String(i).padStart(30, '0'); g.files.set(id, { id, name: 'made up', data: Buffer.from('sealed:x'), appProperties: { kind: 'send-kept', v: '1' }, permissions: [], trashed: false }) }
        const from = g.log.length; assert.deepEqual(await page.evaluate(async () => { const n = []; for await (const p of P.list()) n.push(p.length); return n }), [200, 200, 110]); assert.equal(g.log.slice(from).filter(r => r.method === 'GET').length, 3); await close()
    })
})
