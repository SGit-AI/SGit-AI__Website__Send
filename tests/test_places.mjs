/* test_places.mjs: places.mjs (Issues__Send #508): the same checks for the three places. This browser in Chromium (through a page, so its
 * IndexedDB is real), Google Drive against pretend-drive.mjs (the hidden folder of the app, and files that the person sees), and a vault
 * on the Send API's test server. Then several at once. Every name and byte is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_places.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import * as M from './browser.mjs'
import { pretendDrive } from './pretend-drive.mjs'
const P = await import(path.join(M.ROOT, 'website/assets/app/places.mjs'))
before(async () => {
    await M.start()
    const pin = JSON.parse(await readFile(path.join(M.ROOT, 'tools/api.json'), 'utf8')).release, lib = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(M.ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin, 'tests/_lib.mjs')
    ;(await import(lib)).loadVaultLibrary(); await M.send.vault.ready()
})
after(M.end)

const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b)
const big = () => { const b = new Uint8Array(5 * 1024 * 1024); for (let i = 0; i < b.length; i += 65536) crypto.getRandomValues(b.subarray(i, i + 65536)); return b }
const SEALED = enc(JSON.stringify({ format: 'send.sgit.ai/keyring', v: 1, id: 'made-up', gen: 1, rev: 1, ways: [], body: { iv: 'bWFkZS11cA', ct: 'bWFkZS11cCBjaXBoZXJ0ZXh0' } }))
const code = async (f, want) => { await assert.rejects(f, e => { assert.equal(e.code, want, e.message); return true }) }

/** The same checks for every place. */
async function same(raw, label) {
    const place = { ...raw, write: (n, b, o = {}) => raw.write(n, b, { plain: true, ifVersion: '*', ...o }), remove: (n, o = {}) => raw.remove(n, { ifVersion: '*', ...o }) }          // the suite's bytes are made up and plain on purpose; '*' said, not left out
    const c = place.can(); assert.deepEqual(Object.keys(c).sort(), ['everyDevice', 'kind', 'notices', 'share', 'versions', 'writable'], label)
    assert.deepEqual(await place.list(), [], `${label}: empty at first`); assert.equal(await place.read('keyring.json'), null)
    const a = await place.write('keyring.json', enc('{"made":"up"}'), { ifVersion: null })
    const got = await place.read('keyring.json'); assert.equal(dec(got.bytes), '{"made":"up"}'); assert.equal(String(got.version), String(a.version))
    await code(() => place.write('keyring.json', enc('second'), { ifVersion: null }), 'ECHANGED')
    const b = await place.write('keyring.json', enc('second'), { ifVersion: got.version }); assert.notEqual(String(b.version), String(a.version), `${label}: a new version`)
    if (c.notices !== 'no') await code(() => place.write('keyring.json', enc('third'), { ifVersion: a.version }), 'ECHANGED')
    assert.equal(dec((await place.read('keyring.json')).bytes), 'second', `${label}: a refused write changed nothing`)
    const E = 'files/' + 'e'.repeat(22), F = 'files/' + 'f'.repeat(22)
    await assert.rejects(() => raw.write('keyring.json', enc('x'), { plain: true }), TypeError, `${label}: never blind by leaving the version out`); await assert.rejects(() => raw.remove('keyring.json'), TypeError)
    const G = 'fresh/' + 'g'.repeat(22); await place.write(G, enc('new folder'), { ifVersion: null }); assert.equal(dec((await place.read(G)).bytes), 'new folder', `${label}: a first write into a folder not there yet`); await place.remove(G)
    await place.write(E, new Uint8Array(0)); assert.equal((await place.read(E)).bytes.length, 0, `${label}: 0 bytes`)
    const five = big(); await place.write(F, five); const back = (await place.read(F)).bytes
    assert.equal(back.length, five.length); assert.ok(Buffer.from(back).equals(Buffer.from(five)), `${label}: 5 MB, byte for byte`)
    assert.deepEqual((await place.list()).map(f => f.name), [E, F, 'keyring.json']); assert.deepEqual((await place.list('files/')).map(f => [f.name, f.size]), [[E, 0], [F, five.length]])
    for (const bad of ['../out', 'files/my tax return.pdf', 'files/short', 'Files/' + 'a'.repeat(22), 'people/Jo Example', 'a/b/' + 'c'.repeat(22)]) await assert.rejects(() => place.write(bad, enc('x')), TypeError, `${label}: ${bad} is refused`)
    await assert.rejects(() => place.write('a', 'text, not bytes'), TypeError)
    assert.deepEqual(await place.remove(F), { removed: true }); assert.deepEqual(await place.remove(F), { removed: false }); assert.equal(await place.read(F), null)
    assert.deepEqual((await place.list()).map(f => f.name), [E, 'keyring.json'])
}

/** The browser's place, worked from Node through a page of the site's origin, so that IndexedDB is the real one. */
async function inBrowser(page, name) {
    await page.goto(M.origin + '/no-such-page'); await page.evaluate(async name => { const P = await import('/assets/app/places.mjs'); window.place = P.browserPlace({ name }) }, name)
    const call = (what, ...args) => page.evaluate(async ([what, args]) => {
        const fix = a => a && a.__bytes ? new Uint8Array(a.__bytes) : a, out = await window.place[what](...args.map(fix)).catch(e => ({ __error: e.code ?? e.name, message: e.message }))
        return out && out.bytes ? { ...out, bytes: { __bytes: [...out.bytes] } } : out
    }, [what, args])
    const back = async p => { const r = await p; if (r?.__error) throw Object.assign(r.__error === 'TypeError' ? new TypeError(r.message) : new Error(r.message), { code: r.__error }); return r?.bytes?.__bytes ? { ...r, bytes: new Uint8Array(r.bytes.__bytes) } : r }
    const wire = b => b instanceof Uint8Array ? { __bytes: [...b] } : b
    return { list: p => back(call('list', p)), read: n => back(call('read', n)), write: (n, b, o) => back(call('write', n, wire(b), o)), remove: (n, o) => back(call('remove', n, o)), can: () => ({ kind: 'browser', everyDevice: false, share: false, versions: false, notices: 'refuses', writable: true }) }
}

describe('places: one way to talk to three places (#508)', () => {
    test('this browser: the checks, and a second tab hears of a change', async () => {
        const v = await M.visitor(), page = await v.context.newPage(), place = await inBrowser(page, 'test.places.one')
        assert.deepEqual(await page.evaluate(() => window.place.can()), { kind: 'browser', everyDevice: false, share: false, versions: false, notices: 'refuses', writable: true })
        const l = await page.evaluate(() => window.place.lasting()); assert.equal(typeof l.persisted, 'boolean'); assert.equal(l.sure, false); assert.equal(l.safariDays, 7); assert.ok(l.room > 0)
        assert.equal(typeof await page.evaluate(() => window.place.persist()), 'boolean')
        await same(place, 'browser')
        const other = await v.context.newPage(); await other.goto(M.origin + '/no-such-page')
        await other.evaluate(async () => { const P = await import('/assets/app/places.mjs'); window.heard = []; P.browserPlace({ name: 'test.places.one' }).onChange(e => window.heard.push(e)) })
        await place.write('keyring.json', enc('from the first tab'), { ifVersion: '*' })
        await other.waitForFunction(() => window.heard.length > 0); assert.equal((await other.evaluate(() => window.heard))[0].name, 'keyring.json')
        assert.equal(dec((await (await inBrowser(other, 'test.places.one')).read('keyring.json')).bytes), 'from the first tab', 'the other tab reads the same')
        await v.context.close()
    })
    test('Google Drive: the hidden folder of the app and the files that the person sees, each with the checks; one never shows the other', async () => {
        const d = await pretendDrive(), opts = { token: async () => d.token, api: d.base + '/drive/v3', upload: d.base + '/upload/drive/v3', pretend: true }
        try {
            const app = P.drivePlace({ ...opts, space: 'app' }), files = P.drivePlace({ ...opts, space: 'files' })
            assert.deepEqual(app.can(), { kind: 'drive-app', everyDevice: true, share: false, versions: true, notices: 'check-first', writable: true })
            await same(app, 'drive app'); await same(files, 'drive files')
            assert.ok(d.log.some(l => l.includes('spaces=appDataFolder')), 'the hidden folder is asked for by name')
            await code(() => app.write('plain', enc('{"made":"up"}'), { ifVersion: '*' }), 'EPLAIN'); await app.write('sealed', SEALED, { ifVersion: null }); assert.ok(P.isSealed(SEALED))
            assert.equal(P.isSealed(enc(JSON.stringify({ format: 'send.sgit.ai/keyring', body: { iv: '', ct: '' } }))), false, 'an empty body is not sealed')
            assert.throws(() => P.drivePlace({ token: async () => 'x', api: d.base + '/drive/v3' }), TypeError, 'the token goes to Google only, unless the test says pretend')
            for (const almost of [1, 'true', {}]) assert.throws(() => P.drivePlace({ ...opts, pretend: almost }), TypeError, 'only the boolean true')
            d.files.set('made-up-twin-0001-0123456789abcdef', { id: 'made-up-twin-0001-0123456789abcdef', name: 'twins', space: 'appDataFolder', bytes: Buffer.from('a'), version: 1 })
            d.files.set('made-up-twin-0002-0123456789abcdef', { id: 'made-up-twin-0002-0123456789abcdef', name: 'twins', space: 'appDataFolder', bytes: Buffer.from('b'), version: 3 })
            await code(() => app.read('twins'), 'ETWO'); await code(() => app.write('twins', SEALED, { ifVersion: '*' }), 'ETWO'); assert.equal((await app.list('twins')).length, 2, 'the list shows both')
            await app.write('only-hidden', enc('x'), { plain: true, ifVersion: null }); assert.equal((await files.list()).some(f => f.name === 'only-hidden'), false)
            await code(() => P.drivePlace({ ...opts, token: async () => '' }).list(), 'ESIGNIN'); await code(() => P.drivePlace({ ...opts, token: async () => 'wrong' }).list(), 'ESIGNIN')
            for (let i = 0; i < 12; i++) await files.write(`many/${String(i).padStart(2, '0')}${'m'.repeat(20)}`, enc(String(i)), { plain: true, ifVersion: null })
            const one = P.drivePlace({ ...opts, space: 'files', fetch: (u, i) => fetch(String(u).replace('pageSize=1000', 'pageSize=5'), i) })
            assert.equal((await one.list('many/')).length, 12, 'every page of the list')
        } finally { await d.close() }
    })
    test('a vault: the checks with its key; with its read key it reads and refuses to write', async () => {
        const send = M.send; await send.vault.ready(); const sg = send.vault.client({ endpoint: M.api.base, accessToken: M.api.token })
        const { vault, vaultKey, readKey } = await send.vault.createVault(sg, { name: 'made-up places' })
        const place = P.vaultPlace({ send, vault }); assert.equal(place.can().writable, true); assert.equal(place.can().notices, 'refuses')
        await code(() => place.write('keyring.json', enc('plain'), { ifVersion: '*' }), 'EPLAIN')
        assert.throws(() => P.vaultPlace({ send, vault: { writable: true } }), e => e.code === 'EAPI', 'a vault library that cannot say its version fails loudly')
        const offline = P.vaultPlace({ send: { vault: { ...send.vault, listFolder: async () => { throw Object.assign(new Error('offline'), { code: 'EOFFLINE' }) } } }, vault })
        await code(() => offline.read('keyring.json'), 'EOFFLINE')          // not null: a failed read is not "not there"
        await same(place, 'vault')
        const other = P.vaultPlace({ send, vault: await send.vault.openVault(sg, vaultKey) }); assert.equal(dec((await other.read('keyring.json')).bytes), 'second', 'another device reads what was published')
        const reader = P.vaultPlace({ send, vault: await send.vault.openReadOnly(sg, readKey) }); assert.equal(reader.can().writable, false)
        assert.equal(dec((await reader.read('keyring.json')).bytes), 'second'); await code(() => reader.write('keyring.json', enc('no'), { plain: true, ifVersion: '*' }), 'EREADONLY')
    })
    test('Drive and two devices: the version is the head revision; a write that another device beat is told as raced; two files of one name can be joined by id; a 401 changes nothing (#511, plan D)', async () => {
        const d = await pretendDrive(), base = { token: async () => d.token, api: d.base + '/drive/v3', upload: d.base + '/upload/drive/v3', pretend: true }
        try {
            const app = P.drivePlace({ ...base, space: 'app' }), first = await app.write('keyring.json', SEALED, { ifVersion: null }); assert.match(first.version, /^rev-/)
            const [id] = [...d.files.keys()], got = await app.read('keyring.json'); assert.equal(got.version, first.version)
            const calm = await app.write('keyring.json', SEALED, { ifVersion: got.version }); assert.equal(calm.raced, false)
            const sneaky = P.drivePlace({ ...base, space: 'app', fetch: async (u, i) => { if (i?.method === 'PATCH') d.otherWrites(id, Buffer.from('another device')); return fetch(u, i) } })
            await sneaky.read('keyring.json'); const beaten = await sneaky.write('keyring.json', SEALED, { ifVersion: calm.version }); assert.equal(beaten.raced, true, 'another device wrote between our read and our write')
            assert.ok(d.log.some(l => /\/files\/[^/]+\?fields=/.test(l)), 'after the first search the file is found by its id')
            d.files.set('made-up-twin-a-0123456789abcdef', { id: 'made-up-twin-a-0123456789abcdef', name: 'pair.json', space: 'appDataFolder', bytes: Buffer.from('a'), version: 1, head: 'rev-a' })
            d.files.set('made-up-twin-b-0123456789abcdef', { id: 'made-up-twin-b-0123456789abcdef', name: 'pair.json', space: 'appDataFolder', bytes: Buffer.from('b'), version: 1, head: 'rev-b' })
            await assert.rejects(() => app.read('pair.json'), e => e.code === 'ETWO' && e.files.map(f => f.id).join() === 'made-up-twin-a-0123456789abcdef,made-up-twin-b-0123456789abcdef')
            const both = await app.twins('pair.json'); assert.deepEqual(both.map(t => [t.id.slice(13, 14), Buffer.from(t.bytes).toString()]), [['a', 'a'], ['b', 'b']], 'lowest id first')
            await app.removeId(both[1].id); await app.keep('pair.json', both[0].id); assert.equal(Buffer.from((await app.read('pair.json')).bytes).toString(), 'a')
            d.expired = true; await assert.rejects(() => app.write('keyring.json', SEALED, { ifVersion: '*' }), e => e.code === 'ESIGNIN'); d.expired = false
            assert.equal((await app.read('keyring.json')).version, d.files.get(id).head, 'the 401 wrote nothing')
        } finally { await d.close() }
    })
    test('several at once: a write goes to each, the list says where, a read takes the first that has it', async () => {
        const d = await pretendDrive()
        try {
            const drive = P.drivePlace({ token: async () => d.token, api: d.base + '/drive/v3', upload: d.base + '/upload/drive/v3', pretend: true })
            await M.send.vault.ready(); const sg = M.send.vault.client({ endpoint: M.api.base, accessToken: M.api.token }), { vault } = await M.send.vault.createVault(sg, { name: 'made-up many' })
            const both = P.many([drive, P.vaultPlace({ send: M.send, vault })])
            await assert.rejects(() => both.write('keyring.json', SEALED), TypeError, 'never blind by leaving the versions out')
            const w = await both.write('keyring.json', enc('in both'), { ifVersions: [null, null], plain: true }); assert.equal(w.kept, true); assert.deepEqual(w.done.map(x => [x.at, x.ok, !!x.version]), [[0, true, true], [1, true, true]])
            const off = P.many([drive, P.drivePlace({ token: async () => '', api: d.base + '/drive/v3', upload: d.base + '/upload/drive/v3', pretend: true })])
            const half = await off.write('people', SEALED, { ifVersions: '*' }); assert.equal(half.kept, false, 'one of two is not "kept"'); assert.deepEqual(half.done.map(x => [x.at, x.ok, x.error ?? '']), [[0, true, ''], [1, false, 'ESIGNIN']])
            await drive.remove('people', { ifVersion: '*' })
            assert.match(P.newId(), /^[A-Za-z0-9_-]{22}$/); assert.notEqual(P.newId(), P.newId())
            await drive.write('only-drive', SEALED, { ifVersion: null })
            const listed = await both.list(); assert.deepEqual(listed.map(f => [f.name, f.where]), [['keyring.json', [0, 1]], ['only-drive', [0]]]); assert.equal(listed[1].versions[1], null)
            await code(async () => { const r = await both.write('keyring.json', SEALED, { ifVersions: [null, null] }); if (!r.kept) throw Object.assign(new Error('x'), { code: r.done[0].error }) }, 'ECHANGED')
            const r = await both.read('keyring.json'); assert.equal(r.from, 0); assert.equal(dec(r.bytes), 'in both')
            await drive.remove('keyring.json', { ifVersion: '*' }); assert.equal((await both.read('keyring.json')).from, 1, 'from the vault when Drive has it no more')
            assert.equal(both.can().everyDevice, true)
        } finally { await d.close() }
    })
})
