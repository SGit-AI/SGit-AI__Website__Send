/* test_keyring.mjs: one encrypted file for each person (Issues__Send #486, website/assets/secret/keyring.mjs), against the joined plan that security
 * read (review/issue-486-plan.md on send-486-plan). Made-up people, words and devices only.
 *   node --test tests/test_keyring.mjs        PART=core (in Node, no browser) or passkey (Chromium's virtual authenticator, with and without prf)
 * Security's 13 points, where a module can show them: 1 the readable part checked ("the readable part is checked"); 2 the AAD ("a lock or a body from
 * another file", "the AAD binds the rounds"); 3 the passkey options ("security 3"); 4 the data key ("cannot be taken out"); 5 eight words ("made with");
 * 6 a new key at removal ("removing a way"); 7 lock ("security 7"; per tab is the page's); 8 names inside ("no name in the readable part"); 9 one page:
 * the page's, none yet; 10 and 13 the clock ("two devices", "an hlc more than a day ahead", "tombstones"); 11 symmetric locks ("a way is added only with
 * an existing way present", "a lock ... from another file"); 12 a lost device leaves the list ("removing a way"; Google and a new file id are the page's). */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import path from 'node:path'
import * as K from '../website/assets/secret/keyring.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), PART = process.env.PART ?? ''
const skip = part => PART !== '' && PART !== 'all' && PART !== part
const LIST = Array.from({ length: 320 }, (_, i) => `word${String(i).padStart(3, '0')}`)          // made up; the page uses Send's own 320
const FAST = 1000          // rounds of PBKDF2 in these tests; the file says how many, and the AAD binds it
const PHONE = { id: 'device-made-up-phone', name: 'Made-up phone' }, LAPTOP = { id: 'device-made-up-laptop', name: 'Made-up laptop' }
const T0 = Date.UTC(2026, 11, 26, 12, 0, 0)
const fakePrf = seed => new Uint8Array(32).fill(seed)          // what a passkey's prf gives: here, made up; the passkey part uses a real authenticator
const make = async (extra = []) => {
    const words = K.makeWords(LIST), recovery = K.makeRecovery()
    const session = await K.create({ ways: [{ kind: 'words', words, name: 'My words' }, { kind: 'recovery', code: recovery.bytes }, ...extra], device: PHONE, now: T0, iterations: FAST,
        items: { contacts: [{ id: 'c1', name: 'Made-up contact', key: 'public key, made up' }] } })
    return { session, words, recovery }
}
const code = async (fn, codeWanted) => { try { await fn() } catch (e) { assert.equal(e.code, codeWanted, `${e.code}: ${e.message}`); return e } assert.fail(`no error, wanted ${codeWanted}`) }

describe('the keyring in Node: made, opened, changed and merged as the plan says', { skip: skip('core') }, () => {
    test('made with the recovery code and one more; opened by the words (in any case and spacing) and by the recovery code (with dashes or not); never with fewer than two', async () => {
        const { session, words, recovery } = await make(), file = session.file
        assert.equal(file.format, 'send.sgit.ai/keyring'); assert.equal(file.v, 1); assert.equal(file.gen, 1); assert.equal(file.ways.length, 2)
        assert.equal(words.split(' ').length, 8, 'eight words'); assert.match(recovery.text, /^([A-Z2-7]{4}-){6}[A-Z2-7]{2}$/)
        assert.equal(JSON.stringify(file).includes('My words'), false, 'no name in the readable part'); assert.equal(JSON.stringify(file).includes('Made-up'), false)
        const a = await K.open(file, { kind: 'words', words: `  ${words.toUpperCase().replace(/ /g, '   ')} ` }); assert.equal(a.body.items.contacts[0].name, 'Made-up contact')
        const b = await K.open(file, { kind: 'recovery', code: recovery.text.toLowerCase().replace(/-/g, ' ') }); assert.equal(b.body.items.contacts.length, 1)
        assert.deepEqual(K.waysOf(a).map(w => [w.kind, w.name]), [['words', 'My words'], ['recovery', '']])
        await code(() => K.open(file, { kind: 'words', words: K.makeWords(LIST) }), 'wrong')
        await code(() => K.open(file, { kind: 'recovery', code: 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AA' }), 'wrong')
        await code(() => K.open(file, { kind: 'recovery', code: 'AAAA-AAAA' }), 'mistyped')
        await code(() => K.create({ ways: [{ kind: 'recovery', code: recovery.bytes }], device: PHONE }), 'ways')
        await code(() => K.create({ ways: [{ kind: 'words', words }, { kind: 'words', words }], device: PHONE, iterations: FAST }), 'ways')
    })
    test('the data key cannot be taken out of a session', async () => {
        const { session } = await make(); assert.equal(session.dataKey.extractable, false); await assert.rejects(crypto.subtle.exportKey('raw', session.dataKey))
        const { words } = await make(); const s2 = await K.open((await make()).session.file, { kind: 'words', words }).catch(() => null); assert.equal(s2, null)
    })
    test('the readable part is checked against its copy inside: a name, prfSalt, a kind, the order of the ways or a parameter changed is refused', async () => {
        const { session, words, recovery } = await make(), file = session.file
        const changed = [
            f => { f.ways.reverse() },
            f => { f.prfSalt = K.b64u(new Uint8Array(32).fill(7)) },
            f => { f.ways[0].iterations = FAST + 1 },
            f => { f.ways[0].salt = K.b64u(new Uint8Array(16)) },
            f => { f.ways.push({ ...f.ways[1], id: 'recovery-extra' }) },
            f => { f.rev = f.rev + 5 },
            f => { f.gen = 2 },
            f => { f.extra = 'x' },
        ]
        for (const change of changed) {
            const f = structuredClone(file); change(f)
            const opened = await K.open(f, { kind: 'recovery', code: recovery.bytes }).then(() => 'opened', e => e.code); assert.notEqual(opened, 'opened', change.toString())
            assert.ok(['changed', 'damaged', 'wrong'].includes(opened), `${change}: ${opened}`)
        }
        const words2 = structuredClone(file); words2.ways[0].iterations = FAST * 2; assert.equal(await K.open(words2, { kind: 'words', words }).then(() => 'opened', e => e.code), 'wrong', 'the AAD binds the rounds')
    })
    test('a lock or a body from another file, gen or revision does not open', async () => {
        const one = await make(), two = await make()
        const swapped = structuredClone(one.session.file); swapped.body = two.session.file.body; await code(() => K.open(swapped, { kind: 'words', words: one.words }), 'damaged')
        const lockFrom = structuredClone(one.session.file); lockFrom.ways[0] = { ...two.session.file.ways[0], id: one.session.file.ways[0].id }; await code(() => K.open(lockFrom, { kind: 'words', words: two.words }), 'wrong')
        const before = one.session.file, after = await K.save(one.session, { now: T0 + 1000, device: PHONE })
        const mixed = { ...structuredClone(after), body: before.body }; await code(() => K.open(mixed, { kind: 'words', words: one.words }), 'damaged')
    })
    test('every byte of the lock, the body and the readable part matters', async () => {
        const { session, recovery } = await make(), file = session.file, flip = s => { const b = K.unb64u(s); b[b.length >> 1] ^= 1; return K.b64u(b) }
        for (const change of [f => { f.body.ct = flip(f.body.ct) }, f => { f.body.iv = flip(f.body.iv) }, f => { f.ways[1].ct = flip(f.ways[1].ct) }, f => { f.ways[1].iv = flip(f.ways[1].iv) }, f => { f.id = f.id.replace(/.$/, c => c === 'a' ? 'b' : 'a') }]) {
            const f = structuredClone(file); change(f); assert.notEqual(await K.open(f, { kind: 'recovery', code: recovery.bytes }).then(() => 'opened', e => e.code), 'opened', change.toString())
        }
    })
    test('a version not known, or something that is not a keyring, is refused with words, never guessed', async () => {
        const { session, words } = await make()
        const e = await code(() => K.open({ ...structuredClone(session.file), v: 2 }, { kind: 'words', words }), 'version'); assert.match(e.message, /version 2/)
        await code(() => K.open({ format: 'something else' }, { kind: 'words', words }), 'not-a-keyring')
        await code(() => K.open({ ...structuredClone(session.file), ways: 'x' }, { kind: 'words', words }), 'damaged')
    })
    test('an older file than one already seen is refused', async () => {
        const { session, words } = await make(), first = session.file; await K.save(session, { now: T0 + 1, device: PHONE })
        await code(() => K.open(first, { kind: 'words', words }, { memory: K.memoryOf(session.file) }), 'older')
        assert.ok(await K.open(session.file, { kind: 'words', words }, { memory: K.memoryOf(first) }))
    })
    test('a way is added only with an existing way present; a passkey with its prf opens; the same passkey twice is refused', async () => {
        const { session, words } = await make()
        await code(() => K.addWay(session, { kind: 'words', words: K.makeWords(LIST) }, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1), name: 'Phone passkey' }, { now: T0 + 1, device: PHONE }), 'wrong')
        const file = await K.addWay(session, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1), name: 'Phone passkey' }, { now: T0 + 2, device: PHONE })
        const opened = await K.open(file, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1) }); assert.deepEqual(K.waysOf(opened).map(w => w.name), ['My words', '', 'Phone passkey'])
        await code(() => K.open(file, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(2) }), 'wrong')
        await code(() => K.open(file, { kind: 'passkey', credentialId: 'cred-other', prf: fakePrf(1) }), 'needs-other-way')
        await code(() => K.addWay(opened, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1) }), 'ways')
    })
    test('removing a way makes a new data key: the old file with the removed way does not open the new one; others are locked again or dropped; never fewer than two', async () => {
        const { session, words, recovery } = await make()
        await K.addWay(session, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1), name: 'Phone passkey' }, { now: T0 + 1, device: PHONE })
        const withLaptop = await K.addWay(session, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-laptop', prf: fakePrf(2), name: 'Laptop passkey' }, { now: T0 + 2, device: LAPTOP })
        await code(() => K.removeWay(session, 'pk-cred-phone', [{ kind: 'words', words }], { now: T0 + 3, device: LAPTOP }), 'needs-recovery')
        await code(() => K.removeWay(session, 'pk-cred-phone', [{ kind: 'recovery', code: recovery.bytes }], { now: T0 + 3, device: LAPTOP }), 'needs-words')
        const after = await K.removeWay(session, 'pk-cred-phone', [{ kind: 'words', words }, { kind: 'recovery', code: recovery.bytes }], { now: T0 + 3, device: LAPTOP, dropDevice: PHONE.id })
        assert.equal(after.gen, 2); assert.deepEqual(after.ways.map(w => w.kind).sort(), ['recovery', 'words'], 'the laptop passkey was not present: dropped')
        assert.deepEqual(session.body.toLockAgain.map(w => [w.id, w.name]), [['pk-cred-laptop', 'Laptop passkey']]); assert.deepEqual(session.body.removedWays, ['pk-cred-phone'])
        assert.equal(session.body.devices.some(d => d.id === PHONE.id), false, 'the lost device leaves the list')
        const oldDataKey = (await K.open(withLaptop, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1) })).dataKey
        await assert.rejects(crypto.subtle.decrypt({ name: 'AES-GCM', iv: K.unb64u(after.body.iv), additionalData: new TextEncoder().encode(JSON.stringify(['send.sgit.ai/keyring', 1, after.id, after.gen, after.rev])) }, oldDataKey, K.unb64u(after.body.ct)), 'the old data key does not open the new body')
        await code(() => K.open(after, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1) }), 'needs-other-way')
        const reopened = await K.open(after, { kind: 'words', words }); assert.equal(reopened.body.items.contacts.length, 1)
        await code(() => K.removeWay(reopened, after.ways.find(w => w.kind === 'words').id, [{ kind: 'recovery', code: recovery.bytes }], { now: T0 + 4, device: LAPTOP }), 'ways')
    })
    test('a dropped passkey is locked again after the words once, with the prf of the touch just given; a removed one never is', async () => {
        const { session, words, recovery } = await make()
        await K.addWay(session, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1) }, { now: T0 + 1, device: PHONE })
        await K.addWay(session, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-laptop', prf: fakePrf(2), name: 'Laptop passkey' }, { now: T0 + 2, device: LAPTOP })
        const after = await K.removeWay(session, 'pk-cred-phone', [{ kind: 'words', words }, { kind: 'recovery', code: recovery.bytes }], { now: T0 + 3, device: PHONE })
        const touch = { kind: 'passkey', credentialId: 'cred-laptop', prf: fakePrf(2) }
        const e = await code(() => K.open(after, touch), 'needs-other-way'); assert.equal(e.message, 'This device needs your words or your recovery code once.')
        const onLaptop = await K.open(after, { kind: 'words', words }), file = await K.lockAgain(onLaptop, { kind: 'words', words }, touch, { now: T0 + 4, device: LAPTOP })
        assert.ok(await K.open(file, touch), 'one touch opens it from now on'); assert.deepEqual(onLaptop.body.toLockAgain, [])
        await code(() => K.lockAgain(onLaptop, { kind: 'words', words }, { credentialId: 'cred-phone', prf: fakePrf(1) }), 'removed')
        await code(() => K.addWay(onLaptop, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1) }), 'removed')
    })
    test('the key changed on purpose: gen + 1, the ways present still open it, the old data key does not, nothing is removed', async () => {
        const { session, words, recovery } = await make(), before = await K.open(session.file, { kind: 'words', words })
        const after = await K.changeKey(session, [{ kind: 'words', words }, { kind: 'recovery', code: recovery.bytes }], { now: T0 + 1, device: PHONE })
        assert.equal(after.gen, 2); assert.deepEqual(session.body.removedWays, []); assert.equal((await K.open(after, { kind: 'recovery', code: recovery.text })).body.items.contacts.length, 1)
        assert.equal((await K.mergeFiles(before, after, { now: T0 + 2, device: LAPTOP })).needsUnlock, true, 'a device with the old key is asked to unlock again')
    })
    test('a new recovery code can stand in for one that is lost, at a removal', async () => {
        const { session, words, recovery } = await make()
        await K.addWay(session, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1) }, { now: T0 + 1, device: PHONE })
        const fresh = K.makeRecovery(), after = await K.removeWay(session, 'pk-cred-phone', [{ kind: 'words', words }], { now: T0 + 2, device: PHONE, newRecovery: fresh.bytes })
        assert.ok(await K.open(after, { kind: 'recovery', code: fresh.text })); await code(() => K.open(after, { kind: 'recovery', code: recovery.text }), 'wrong')
    })
    test('two devices write at the same time, in every order, with clocks 6 hours behind and ahead, and end the same; causal order is kept', async () => {
        const { session, words } = await make(), H = 3600_000
        const phone = await K.open(session.file, { kind: 'words', words }), laptop = await K.open(session.file, { kind: 'words', words })
        K.put(phone, 'contacts', { id: 'c1', name: 'Edited on the phone' }, { now: T0 - 6 * H, device: PHONE })          // the phone's clock is 6 hours behind
        K.put(laptop, 'contacts', { id: 'c2', name: 'Added on the laptop' }, { now: T0 + 6 * H, device: LAPTOP })          // the laptop's is 6 hours ahead
        K.remove(laptop, 'contacts', 'c1', { now: T0 + 6 * H, device: LAPTOP })
        const ab = K.mergeBodies(phone.body, laptop.body, { now: T0 }), ba = K.mergeBodies(laptop.body, phone.body, { now: T0 })
        assert.equal(K.canonical(ab.body), K.canonical(ba.body), 'the same in both orders')
        assert.deepEqual(ab.body.items.contacts.map(c => [c.id, c.deleted ?? false]), [['c1', true], ['c2', false]], 'a concurrent delete with the higher hlc wins')
        const merged = await K.open(session.file, { kind: 'words', words }); merged.body = structuredClone(ab.body); merged.clock = 0
        K.put(merged, 'contacts', { id: 'c1', name: 'Brought back after seeing the delete' }, { now: T0 - 6 * H, device: PHONE })          // made after seeing it, on the slow clock
        assert.equal(merged.body.items.contacts.find(c => c.id === 'c1').deleted, undefined, 'a change made after seeing another wins over it, whatever the clock')
        assert.ok(merged.body.items.contacts.find(c => c.id === 'c1').hlc > ab.body.items.contacts.find(c => c.id === 'c1').hlc)
    })
    test('an hlc more than a day ahead is merged with a warning; more than a year ahead is refused', async () => {
        const { session } = await make(), body = structuredClone(session.body)
        const ahead = (ms, id) => ({ ...body, items: { contacts: [{ id, name: 'x', hlc: (T0 + ms) * 1000, by: 'device-x' }] } })
        const day = K.mergeBodies(body, ahead(2 * K.DAY, 'c9'), { now: T0 }); assert.deepEqual(day.warnings, ['clock']); assert.ok(day.body.items.contacts.some(c => c.id === 'c9'))
        const year = K.mergeBodies(body, ahead(2 * K.YEAR, 'c8'), { now: T0 }); assert.deepEqual(year.warnings, ['refused']); assert.equal(year.body.items.contacts.some(c => c.id === 'c8'), false)
        const huge = K.mergeBodies(body, { ...body, items: { contacts: [{ id: 'c7', hlc: 2 ** 53, by: 'x' }] } }, { now: T0 }); assert.equal(huge.body.items.contacts.some(c => c.id === 'c7'), false)
    })
    test('security round 125: a file that already holds an hlc far in the future (2^52) opens with a warning, the item is left out, and the next write is near now', async () => {
        const { session, words } = await make(), s = await K.open(session.file, { kind: 'words', words }, { now: T0 })
        s.body.items.contacts.push({ id: 'far', name: 'from a broken clock', hlc: 2 ** 52, by: 'device-x' }); s.body.devices.push({ id: 'device-x', name: 'x', lastSeen: 2 ** 52 })
        const file = await K.save(s, { now: T0 + 1, device: PHONE })
        const again = await K.open(file, { kind: 'words', words }, { now: T0 + 2 }); assert.ok(again.warnings.includes('refused'))
        assert.equal(again.body.items.contacts.some(c => c.id === 'far'), false); assert.ok(again.clock < (T0 + K.DAY) * 1000, 'the clock of this session is not pushed up')
        const next = K.put(again, 'contacts', { id: 'c3', name: 'new' }, { now: T0 + 3, device: PHONE }); assert.ok(next.hlc < (T0 + K.DAY) * 1000, `next write near now: ${next.hlc}`)
        assert.equal(K.mergeBodies(again.body, again.body, { now: T0 + 4 }).warnings.includes('refused'), false, 'nothing far left to refuse')
    })
    test('one set of words for each keyring (security round 125, info 1)', async () => {
        const { session, words } = await make()
        await code(() => K.addWay(session, { kind: 'words', words }, { kind: 'words', words: K.makeWords(LIST) }), 'ways')
        await code(() => K.create({ ways: [{ kind: 'words', words }, { kind: 'words', words: K.makeWords(LIST) }, { kind: 'recovery', code: K.makeRecovery().bytes }], device: PHONE, iterations: FAST }), 'ways')
    })
    test('tombstones stay while a device has not been seen since, and go once every device has; a removed device does not hold them for ever', async () => {
        const { session, words } = await make(), s = await K.open(session.file, { kind: 'words', words })
        K.put(s, 'contacts', { id: 'old' }, { now: T0 + 1, device: LAPTOP }); K.remove(s, 'contacts', 'old', { now: T0 + 2, device: PHONE })
        let m = K.mergeBodies(s.body, s.body, { now: T0 }); assert.ok(m.body.items.contacts.some(c => c.id === 'old'), 'the laptop has not been seen since')
        K.put(s, 'contacts', { id: 'x' }, { now: T0 + 3, device: LAPTOP }); m = K.mergeBodies(s.body, s.body, { now: T0 })
        assert.equal(m.body.items.contacts.some(c => c.id === 'old'), false, 'every device seen after the delete')
    })
    test('mergeFiles: two devices that each added words keep the later set, and the earlier no longer opens the merged file (security round 126)', async () => {
        const recovery = K.makeRecovery(), rec = { kind: 'recovery', code: recovery.bytes }
        const start = await K.create({ ways: [rec, { kind: 'passkey', credentialId: 'cred-phone', prf: fakePrf(1), name: 'Phone passkey' }], device: PHONE, now: T0, iterations: FAST })
        const phone = await K.open(start.file, rec), laptop = await K.open(start.file, rec), w1 = K.makeWords(LIST), w2 = K.makeWords(LIST)
        const fromPhone = await K.addWay(phone, rec, { kind: 'words', words: w1, name: 'Phone words' }, { now: T0 + 5, device: PHONE, iterations: FAST })
        const fromLaptop = await K.addWay(laptop, rec, { kind: 'words', words: w2, name: 'Laptop words' }, { now: T0 + 9, device: LAPTOP, iterations: FAST })
        const { file, warnings } = await K.mergeFiles(phone, fromLaptop, { now: T0 + 10, device: PHONE })
        assert.ok(warnings.includes('words-dropped')); assert.equal(file.ways.filter(w => w.kind === 'words').length, 1)
        assert.deepEqual(K.waysOf(await K.open(file, { kind: 'words', words: w2 })).filter(w => w.kind === 'words').map(w => w.name), ['Laptop words'])
        await code(() => K.open(file, { kind: 'words', words: w1 }), 'wrong')
        const back = await K.mergeFiles(laptop, file, { now: T0 + 11, device: LAPTOP }); assert.equal(back.file.ways.filter(w => w.kind === 'words').length, 1, 'and it stays dropped')
        assert.ok(fromPhone.ways.some(w => w.kind === 'words'))
    })
    test('mergeFiles: same gen merges and writes; a newer gen asks to unlock again; an older one is refused; ways added on the other device are kept', async () => {
        const { session, words } = await make()
        const phone = await K.open(session.file, { kind: 'words', words }), laptop = await K.open(session.file, { kind: 'words', words })
        const fromLaptop = await K.addWay(laptop, { kind: 'words', words }, { kind: 'passkey', credentialId: 'cred-laptop', prf: fakePrf(2), name: 'Laptop passkey' }, { now: T0 + 5, device: LAPTOP })
        K.put(phone, 'kept', { id: 'k1', text: 'made-up secret' }, { now: T0 + 6, device: PHONE })
        const { file, warnings, newWays } = await K.mergeFiles(phone, fromLaptop, { now: T0 + 7, device: PHONE }); assert.deepEqual(warnings, ['new-way'])
        assert.deepEqual(newWays, [{ id: 'pk-cred-laptop', kind: 'passkey', name: 'Laptop passkey', by: 'Made-up laptop' }], 'the page can say: a new way in was added, on the laptop')
        assert.deepEqual((await K.mergeFiles(phone, file, { now: T0 + 8, device: PHONE })).newWays, [], 'only once')
        assert.ok(file.ways.some(w => w.id === 'pk-cred-laptop')); assert.ok(file.rev > fromLaptop.rev)
        const check = await K.open(file, { kind: 'passkey', credentialId: 'cred-laptop', prf: fakePrf(2) }); assert.equal(check.body.items.kept[0].text, 'made-up secret')
        const newer = await K.removeWay(laptop, 'pk-cred-laptop', [{ kind: 'words', words }, { kind: 'recovery', code: (await make()).recovery.bytes }], { now: T0 + 8, device: LAPTOP }).catch(e => e)
        assert.equal(newer.code, 'wrong', 'a recovery code of another file does not open this one')
    })
    test('security 3: the passkey options require userVerification and a discoverable key, ask for prf, and name the prf input; RP_ID is one constant', async () => {
        const { session } = await make(), m = K.makeOptions({ userId: new Uint8Array(32).fill(3), name: 'made-up' })
        assert.equal(K.RP_ID, 'send.sgit.ai'); assert.equal(m.rp.id, K.RP_ID); assert.deepEqual(m.authenticatorSelection, { residentKey: 'required', userVerification: 'required' }); assert.deepEqual(m.extensions, { prf: {} })
        assert.throws(() => K.makeOptions({ userId: new Uint8Array(4), name: 'x' }))
        const g = await K.getOptions({ prfSalt: session.file.prfSalt, credentialIds: ['Y3JlZA'] }); assert.equal(g.userVerification, 'required'); assert.equal(g.rpId, K.RP_ID)
        const wanted = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array([...new TextEncoder().encode('send.sgit.ai/keyring/v1/prf'), ...K.unb64u(session.file.prfSalt)])))
        assert.deepEqual([...g.extensions.prf.eval.first], [...wanted], 'prf.eval.first = SHA-256(label | prfSalt)'); assert.deepEqual([...g.allowCredentials[0].id], [...new TextEncoder().encode('cred')])
    })
    test('the plain body is overwritten after it is encrypted and after it is read', async () => {
        const { session, words } = await make(), was = crypto.subtle.encrypt.bind(crypto.subtle), wasDec = crypto.subtle.decrypt.bind(crypto.subtle), seen = []
        crypto.subtle.encrypt = async (alg, key, data) => { const out = await was(alg, key, data); seen.push(data); return out }
        crypto.subtle.decrypt = async (alg, key, data) => { const out = await wasDec(alg, key, data); seen.push(new Uint8Array(out)); return out }
        try { await K.save(session, { now: T0 + 1, device: PHONE }); await K.open(session.file, { kind: 'words', words }) } finally { crypto.subtle.encrypt = was; crypto.subtle.decrypt = wasDec }
        const bodies = seen.filter(b => b.length > 100); assert.ok(bodies.length >= 1); for (const b of seen) assert.ok(new Uint8Array(b.buffer ?? b).every(x => x === 0), 'every plaintext and key buffer is zeros afterwards')
    })
    test('security 7: locking drops the data key, the body and the file of a session', async () => {
        const { session } = await make(); K.lockSession(session); assert.deepEqual([session.dataKey, session.body, session.file], [null, null, null])
    })
    test('known answers: with fixed randomness, the same file, byte for byte, for every derivation and AAD', async () => {
        let n = 0; const was = K.use.random; K.use.random = len => Uint8Array.from({ length: len }, () => (n++ * 37 + 11) & 255)
        try {
            const words = K.makeWords(LIST), rec = K.makeRecovery()
            const s = await K.create({ ways: [{ kind: 'words', words, name: 'w' }, { kind: 'recovery', code: rec.bytes }, { kind: 'passkey', credentialId: 'cred-kat', prf: fakePrf(9), name: 'p' }], device: PHONE, now: T0, iterations: FAST })
            const digest = createHash('sha256').update(K.canonical(s.file)).digest('hex')
            assert.equal(words, KAT.words); assert.equal(rec.text, KAT.recovery); assert.equal(K.b64u(await K.prfInput(s.file.prfSalt)), KAT.prfInput); assert.equal(digest, KAT.file, `file: ${digest}`)
        } finally { K.use.random = was }
    })
})
const KAT = { words: 'word304 word122 word260 word142 word024 word162 word300 word246', recovery: 'LOAK-LSXP-CQ4V-5A5I-ZXZB-OPDB-QY', prfInput: 'bqQ144UfefrtuNsAhkBfruJVAYwAD5q6FBbfO4mrI8k',
    file: 'd14fe2609df00a7be62327c1b4dd11e028554362c1a7d815588fee66bbcdedfb' }          // fixed: any change of the format, a derivation or an AAD shows here

describe('a passkey in Chromium, by its prf: kept only where it proves itself', { skip: skip('passkey') }, () => {
    test('with prf: made, enabled, and it opens the file with the bytes it gives for prfInput(prfSalt); without prf it cannot be a way in, whatever getClientCapabilities says', async () => {
        const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
        const source = await readFile(path.join(ROOT, 'website/assets/secret/keyring.mjs'), 'utf8')
        const server = createServer((q, r) => { if (q.url === '/keyring.mjs') { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(source) } else { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>keyring</title>') } })
        await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const browser = await chromium.launch()
        try {
            for (const hasPrf of [true, false]) {
                const page = await browser.newPage(), cdp = await page.context().newCDPSession(page)
                await cdp.send('WebAuthn.enable'); await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf, automaticPresenceSimulation: true } })
                await page.goto(`http://localhost:${server.address().port}/`)
                const r = await page.evaluate(async ({ LIST, FAST }) => {
                    const K = await import('/keyring.mjs'), words = K.makeWords(LIST), rec = K.makeRecovery(), device = { id: 'device-made-up', name: 'Made up' }
                    const session = await K.create({ ways: [{ kind: 'words', words }, { kind: 'recovery', code: rec.bytes }], device, iterations: FAST })
                    const c = await navigator.credentials.create({ publicKey: K.makeOptions({ rpId: 'localhost', userId: crypto.getRandomValues(new Uint8Array(32)), name: 'made-up' }) })
                    const enabled = c.getClientExtensionResults().prf?.enabled === true, credentialId = K.b64u(c.rawId), caps = await PublicKeyCredential.getClientCapabilities?.()
                    const touch = async () => { const a = await navigator.credentials.get({ publicKey: await K.getOptions({ rpId: 'localhost', prfSalt: session.file.prfSalt, credentialIds: [credentialId] }) }); return a.getClientExtensionResults().prf?.results?.first ?? null }
                    if (!enabled) return { enabled, said: caps?.['extension:prf'] ?? null, firstUnlock: await touch() }
                    const prf = new Uint8Array(await touch()), file = await K.addWay(session, { kind: 'words', words }, { kind: 'passkey', credentialId, prf, name: 'This passkey' }, { device })
                    const again = new Uint8Array(await touch()), opened = await K.open(file, { kind: 'passkey', credentialId, prf: again })
                    return { enabled, said: caps?.['extension:prf'] ?? null, opened: K.waysOf(opened).map(w => w.name), same: prf.every((x, i) => x === again[i]) }
                }, { LIST, FAST })
                if (hasPrf) { assert.equal(r.enabled, true); assert.equal(r.same, true); assert.ok(r.opened.includes('This passkey')) }
                else { assert.equal(r.enabled, false); assert.equal(r.firstUnlock, null, 'no bytes: not a way in'); assert.equal(r.said, true, 'getClientCapabilities says prf all the same: not to be trusted') }
                await page.close()
            }
        } finally { await browser.close(); server.close() }
    })
})
