/* test_account_drive.mjs: account-drive.mjs (Issues__Send #507 with #508, security's plan D) in Node: an account kept in a Google Drive that two
 * devices share, against pretend-drive.mjs. Every name, word and file is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_account_drive.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pretendDrive } from './pretend-drive.mjs'
const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
const D = await import(path.join(ROOT, 'website/assets/app/account-drive.mjs')), S = await import(path.join(ROOT, 'website/assets/app/sealed-key.mjs'))
const K = await import(path.join(ROOT, 'website/assets/secret/keyring.mjs')), P = await import(path.join(ROOT, 'website/assets/app/places.mjs'))
const LIST = Array.from({ length: 2048 }, (_, i) => 'word' + String(i).padStart(4, '0')), FAST = 1000
class Store { constructor() { this.m = new Map() } getItem(k) { return this.m.get(k) ?? null } setItem(k, v) { this.m.set(k, String(v)) } removeItem(k) { this.m.delete(k) } }
const A = { id: 'device-a', name: 'Made-up phone' }, B = { id: 'device-b', name: 'Made-up laptop' }
const entry = (id, label) => ({ id, kind: 'send-transfer', label, value: `${id}/made-up-key-${id}`, deleteSecret: `made-up-delete-${id}`, created: '2026-12-26T10:00:00.000Z' })
const addSent = (storage, e) => { const r = JSON.parse(storage.getItem(D.RING) ?? '{"version":1,"entries":[]}'); r.entries.push(e); storage.setItem(D.RING, JSON.stringify(r)) }
const labels = storage => (JSON.parse(storage.getItem(D.RING) ?? '{"entries":[]}').entries).map(e => e.label).sort()

let d, place, wordsA, recovery, a, b
before(async () => {
    d = await pretendDrive(); place = () => P.drivePlace({ token: async () => d.token, api: d.base + '/drive/v3', upload: d.base + '/upload/drive/v3', space: 'app', pretend: true })
    a = new Store(); b = new Store(); wordsA = K.makeWords(LIST)
    const made = await S.make({ send, storage: a, way: { kind: 'words', words: wordsA }, iterations: FAST }); recovery = made.recovery
})
after(() => d.close())
const words = () => ({ kind: 'words', words: wordsA })

describe('an account kept in Google Drive, shared by two devices', () => {
    test('the first copy: only the sealed file goes, its outer part names nobody, and no request carries the list, the words or the code', async () => {
        addSent(a, entry('t1', 'made-up-plan.pdf'))
        const s = await D.save({ storage: a, place: place(), secret: words(), contacts: [{ fingerprint: 'sha256:0011223344556677', publicText: 'to.madeup', name: 'Jo Example', from: 'made up', created: 'x', compared: false }], device: A })
        assert.match(s.version, /^rev-/); assert.equal(D.savedOf(a).version, s.version)
        const [f] = [...d.files.values()]; assert.equal(f.name, 'keyring.json'); assert.equal(f.space, 'appDataFolder')
        const outer = JSON.parse(f.bytes.toString()); delete outer.body; const text = JSON.stringify(outer)
        for (const x of ['name', 'Made-up', 'Jo Example', 'made-up-plan', 'device-a']) assert.ok(!text.includes(x), 'the outer part names nobody: ' + x)
        const all = d.log.join('\n') + [...d.files.values()].map(x => x.bytes.toString()).join('\n')
        for (const secret of [wordsA, recovery, 'made-up-plan.pdf', 'made-up-key-t1', 'made-up-delete-t1', 'Jo Example', 'send.sgit.ai.acct']) assert.ok(!all.includes(secret), 'not sent to Google: ' + secret)
    })
    test('another device gets in with the recovery code alone: the list, the contacts and the key come with it, and the words open it there', async () => {
        const r = await D.restore({ storage: b, place: place(), secret: { kind: 'recovery', code: recovery } })
        assert.deepEqual(labels(b), ['made-up-plan.pdf']); assert.deepEqual(r.contacts.map(c => c.name), ['Jo Example'])
        const [k] = await S.unlock({ storage: b, secret: words() }); assert.equal(k.privateKey.extractable, false)
    })
    test('both devices change things, one after the other: each keeps what the other changed', async () => {
        addSent(a, entry('ta', 'from-the-phone.txt')); await D.save({ storage: a, place: place(), secret: words(), device: A })
        addSent(b, entry('tb', 'from-the-laptop.txt')); const s = await D.save({ storage: b, place: place(), secret: words(), device: B }); assert.equal(s.merged, true, 'b wrote over a version it had not read, so it merged')
        const c = new Store(); await D.restore({ storage: c, place: place(), secret: words() }); assert.deepEqual(labels(c), ['from-the-laptop.txt', 'from-the-phone.txt', 'made-up-plan.pdf'])
    })
    test('another device writes between the read and the write: told as raced, merged, and written again', async () => {
        const [id] = [...d.files.keys()], other = new Store(); await D.restore({ storage: other, place: place(), secret: words() }); addSent(other, entry('tx', 'sneaked-in.txt'))
        const theirs = await (async () => { const s = await K.open(JSON.parse(other.getItem(S.FILE)), words()); for (const e of JSON.parse(other.getItem(D.RING)).entries) K.put(s, 'sent', e, { device: B }); const f = await K.save(s, { device: B }); K.lockSession(s); return f })()
        let once = true; const sneaky = P.drivePlace({ token: async () => d.token, api: d.base + '/drive/v3', upload: d.base + '/upload/drive/v3', space: 'app', pretend: true, fetch: async (u, i) => { if (once && i?.method === 'PATCH') { once = false; d.otherWrites(id, JSON.stringify(theirs)) } return fetch(u, i) } })
        addSent(a, entry('ty', 'while-racing.txt')); const s = await D.save({ storage: a, place: sneaky, secret: words(), device: A }); assert.equal(s.merged, true)
        const c = new Store(); await D.restore({ storage: c, place: place(), secret: words() }); assert.ok(labels(c).includes('sneaked-in.txt') && labels(c).includes('while-racing.txt'), 'both kept')
    })
    test('a new key made on the other device: this one stops, asks to open it again, and writes nothing', async () => {
        const other = new Store(); await D.restore({ storage: other, place: place(), secret: words() })
        const s = await K.open(JSON.parse(other.getItem(S.FILE)), words()); const rotated = await K.changeKey(s, [words(), { kind: 'recovery', code: recovery }], { device: B }); K.lockSession(s)
        const [id] = [...d.files.keys()]; d.otherWrites(id, JSON.stringify(rotated)); const before = d.files.get(id).head
        addSent(a, entry('tz', 'after-rotation.txt'))
        await assert.rejects(() => D.save({ storage: a, place: place(), secret: words(), device: A }), e => e.code === 'ENEEDSUNLOCK'); assert.equal(d.files.get(id).head, before, 'nothing written over the newer key')
    })
    test('two first files of one name, from two devices at once: the lowest id is kept with both inside, the other removed only after that', async () => {
        const d2 = await pretendDrive(), p2 = () => P.drivePlace({ token: async () => d2.token, api: d2.base + '/drive/v3', upload: d2.base + '/upload/drive/v3', space: 'app', pretend: true })
        try {
            const x = new Store(), y = new Store(); await D.restore({ storage: x, place: place(), secret: words() }); await D.restore({ storage: y, place: place(), secret: words() })
            x.removeItem(D.SAVED); y.removeItem(D.SAVED); addSent(x, entry('x1', 'only-on-x.txt')); addSent(y, entry('y1', 'only-on-y.txt'))
            await D.save({ storage: x, place: p2(), secret: words(), device: A })
            const sy = await K.open(JSON.parse(y.getItem(S.FILE)), words()); for (const e of JSON.parse(y.getItem(D.RING)).entries) K.put(sy, 'sent', e, { device: B }); const fy = await K.save(sy, { device: B }); K.lockSession(sy)
            d2.files.set('aaaa-first-0000-0123456789abcdef', { id: 'aaaa-first-0000-0123456789abcdef', name: 'keyring.json', space: 'appDataFolder', bytes: Buffer.from(JSON.stringify(fy)), version: 1, head: 'rev-y', revisions: ['rev-y'] })
            const s = await D.save({ storage: y, place: p2(), secret: words(), device: B }); assert.equal(s.merged, true)
            assert.deepEqual([...d2.files.keys()], ['aaaa-first-0000-0123456789abcdef'], 'one file left, the lowest id')
            const c = new Store(); await D.restore({ storage: c, place: p2(), secret: words() }); assert.ok(labels(c).includes('only-on-x.txt') && labels(c).includes('only-on-y.txt'))
        } finally { await d2.close() }
    })
    test('a 401 in the middle: the account here stays as it was, and it says so', async () => {
        const fileBefore = a.getItem(S.FILE), savedBefore = a.getItem(D.SAVED); d.expired = true
        try { await assert.rejects(() => D.save({ storage: a, place: place(), secret: words(), device: A }), e => e.code === 'ESIGNIN') } finally { d.expired = false }
        assert.equal(a.getItem(S.FILE), fileBefore); assert.equal(a.getItem(D.SAVED), savedBefore)
    })
    test('a copy from Drive goes only into an empty account: one with its own key or its own list is left as it is (round 155)', async () => {
        const c = new Store(); addSent(c, entry('c1', 'only-here.txt'))
        await assert.rejects(() => D.restore({ storage: c, place: place(), secret: words() }), e => e.code === 'ENOTEMPTY'); assert.deepEqual(labels(c), ['only-here.txt']); assert.equal(c.getItem(S.FILE), null)
        const fileBefore = a.getItem(S.FILE), ringBefore = a.getItem(D.RING)
        await assert.rejects(() => D.restore({ storage: a, place: place(), secret: words() }), e => e.code === 'ENOTEMPTY'); assert.equal(a.getItem(S.FILE), fileBefore); assert.equal(a.getItem(D.RING), ringBefore)
    })
    test('what is removed on one device leaves the other at its next save, and an unchanged entry there does not bring it back (round 155)', async () => {
        const own = await pretendDrive(), there = () => P.drivePlace({ token: async () => own.token, api: own.base + '/drive/v3', upload: own.base + '/upload/drive/v3', space: 'app', pretend: true })
        try {
            const x = new Store(), w = K.makeWords(LIST); await S.make({ send, storage: x, way: { kind: 'words', words: w }, iterations: FAST }); const mine = () => ({ kind: 'words', words: w })
            addSent(x, entry('r1', 'stopped-later.txt')); addSent(x, entry('r2', 'stays.txt')); await D.save({ storage: x, place: there(), secret: mine(), device: A })
            const y = new Store(); await D.restore({ storage: y, place: there(), secret: mine() }); assert.deepEqual(labels(y), ['stays.txt', 'stopped-later.txt'])
            const r = JSON.parse(y.getItem(D.RING)); r.entries = r.entries.filter(e => e.id !== 'r1'); y.setItem(D.RING, JSON.stringify(r)); await D.save({ storage: y, place: there(), secret: mine(), device: B })
            addSent(x, entry('r3', 'new-on-x.txt')); await D.save({ storage: x, place: there(), secret: mine(), device: A }); assert.deepEqual(labels(x), ['new-on-x.txt', 'stays.txt'], 'removed on y, so it leaves x')
            await D.save({ storage: y, place: there(), secret: mine(), device: B }); assert.deepEqual(labels(y), ['new-on-x.txt', 'stays.txt'], 'what x sent comes to y')
            const z = new Store(); await D.restore({ storage: z, place: there(), secret: mine() }); assert.deepEqual(labels(z), ['new-on-x.txt', 'stays.txt'], 'and the copy in Drive agrees')
        } finally { own.close() }
    })
})
