/* test_drive_merge.mjs: drive-merge.mjs, two copies of one identity file as one (Issues__Send #605 piece E), in Node. Every name and key is made up.
 *   node --test tests/test_drive_merge.mjs */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
const { merge } = await import(path.join(import.meta.dirname, '../website/assets/app/drive-merge.mjs'))

const key = p => ({ fingerprint: p, encrypt: { private: 'made-up', public: 'made-up' }, sign: null, card: null })
const person = (p, name, more = {}) => ({ name, fingerprint: p, publicText: 'made-up ' + p, card: null, compared: null, comparedCard: null, mineCard: null, created: '2026-12-27T10:00:00.000Z', ...more })
const file = more => ({ format: 'send.sgit.ai identity', version: 1, made: '2026-12-27T10:00:00.000Z', identity: { name: 'Made Up', ends: 'never', until: null }, keys: [key('sha256:aaaa')], contacts: [], sent: [], other: [], removed: [], ...more })
const T = '2026-12-27T12:00:00.000Z'

describe('two devices, one persona (605 piece E)', () => {
    test('what each device added is in both', () => {
        const m = merge(file({ contacts: [person('sha256:1', 'Jo')], sent: [{ id: 'a', kind: 'send-transfer' }] }), file({ contacts: [person('sha256:2', 'Al')], sent: [{ id: 'b', kind: 'send-transfer' }] }))
        assert.deepEqual(m.contacts.map(c => c.name).sort(), ['Al', 'Jo']); assert.deepEqual(m.sent.map(e => e.id).sort(), ['a', 'b'])
    })
    test('a removal on one device wins over the older copy on the other, and travels', () => {
        const m = merge(file({ contacts: [], removed: [{ list: 'contacts', id: 'sha256:1', at: T }] }), file({ contacts: [person('sha256:1', 'Jo')] }))
        assert.deepEqual(m.contacts, [], 'a removed contact does not come back'); assert.deepEqual(m.removed, [{ list: 'contacts', id: 'sha256:1', at: T }])
        const back = merge(file({ contacts: [person('sha256:1', 'Jo', { created: '2026-12-27T13:00:00.000Z' })] }), m)
        assert.deepEqual(back.contacts.map(c => c.name), ['Jo'], 'added again after the removal, it stays')
    })
    test('an entry with no time is older than a removal', () => {
        const m = merge(file({ sent: [{ id: 'a', kind: 'send-transfer' }] }), file({ removed: [{ list: 'sent', id: 'a', at: T }] }))
        assert.deepEqual(m.sent, [])
    })
    test('keys are never merged: other keys stop it, with a sentence', () => {
        assert.throws(() => merge(file(), file({ keys: [key('sha256:bbbb')] })), e => e.code === 'EKEYS' && /choose which one to keep/.test(e.message))
        assert.throws(() => merge(file(), file({ keys: [key('sha256:aaaa'), key('sha256:bbbb')] })), e => e.code === 'EKEYS')
    })
    test('the same contact on both: this browser\'s copy, but a comparison made on the other device is kept', () => {
        const m = merge(file({ contacts: [person('sha256:1', 'Jo here')] }), file({ contacts: [person('sha256:1', 'Jo there', { compared: T, comparedCard: 'made-up-card' })] }))
        assert.equal(m.contacts.length, 1); assert.equal(m.contacts[0].name, 'Jo here'); assert.equal(m.contacts[0].compared, T); assert.equal(m.contacts[0].comparedCard, 'made-up-card')
    })
    test('a wrong clock never wins for ever: an entry from 2099 can be removed, and a removal from 2099 does not stop a contact that is added again', () => {
        const now = Date.parse(T), far = '2099-01-01T00:00:00.000Z', later = n => new Date(now + n * 60000).toISOString()
        const one = merge(file(), file({ contacts: [person('sha256:1', 'Jo', { created: far })] }), { now }); assert.equal(one.contacts[0].created, T, 'cut to now')
        assert.deepEqual(merge(file({ removed: [{ list: 'contacts', id: 'sha256:1', at: later(5) }] }), one, { now: now + 6 * 60000 }).contacts, [], 'and then a removal holds')
        const two = merge(file({ removed: [{ list: 'contacts', id: 'sha256:1', at: far }] }), file({ contacts: [person('sha256:1', 'Jo')] }), { now }); assert.deepEqual(two.contacts, []); assert.equal(two.removed[0].at, T)
        assert.deepEqual(merge(file({ contacts: [person('sha256:1', 'Jo', { created: later(5) })] }), two, { now: now + 6 * 60000 }).contacts.map(c => c.name), ['Jo'], 'added again, it stays')
        const near = '2026-12-27T20:00:00.000Z'; assert.equal(merge(file({ sent: [{ id: 'a', kind: 'send-transfer', created: near }] }), file(), { now }).sent[0].created, near, 'a few hours ahead stay as they are')
    })
    test('two markers for one entry: the newer one stays', () => {
        const m = merge(file({ removed: [{ list: 'sent', id: 'a', at: '2026-12-27T11:00:00.000Z' }] }), file({ removed: [{ list: 'sent', id: 'a', at: T }] }))
        assert.deepEqual(m.removed, [{ list: 'sent', id: 'a', at: T }])
    })
})
