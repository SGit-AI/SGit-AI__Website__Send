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
    const mark = (list, id, more = {}) => ({ list, id, at: T, ...more }), C = '2026-12-27T10:00:00.000Z'
    test('a removed contact does not come back, and the removal travels; added again, it is another one, and stays', () => {
        const m = merge(file({ removed: [mark('contacts', 'sha256:1', { was: C })] }), file({ contacts: [person('sha256:1', 'Jo')] }))
        assert.deepEqual(m.contacts, []); assert.deepEqual(m.removed, [mark('contacts', 'sha256:1', { was: C })])
        const back = merge(file({ contacts: [person('sha256:1', 'Jo', { created: '2026-12-27T13:00:00.000Z' })] }), m); assert.deepEqual(back.contacts.map(c => c.name), ['Jo'])
        const twice = merge(file({ removed: [mark('contacts', 'sha256:1', { was: '2026-12-27T13:00:00.000Z' })] }), back); assert.deepEqual(twice.contacts, []); assert.equal(twice.removed.length, 2, 'both removals are remembered'); assert.deepEqual(merge(file({ contacts: [person('sha256:1', 'Jo')] }), twice).contacts, [], 'the first one neither')
    })
    for (const [what, created, at] of [['ahead by ten minutes', '2026-12-27T10:10:00.000Z', '2026-12-27T10:05:00.000Z'], ['behind by a day', '2026-12-26T10:00:00.000Z', '2026-12-27T10:05:00.000Z'], ['in 2099', '2099-01-01T00:00:00.000Z', '2026-12-27T10:05:00.000Z']]) test(`a contact from a device whose clock is ${what}, removed on another one, is gone on both`, () => {
        const there = file({ contacts: [person('sha256:1', 'Jo', { created })] }), here = file({ removed: [mark('contacts', 'sha256:1', { was: created, at })] })
        for (const m of [merge(here, there), merge(there, here)]) { assert.deepEqual(m.contacts, []); assert.deepEqual(merge(there, m).contacts, []) }
    })
    test('a removal whose clock is in 2099 does not stop the contact from being added again', () => {
        const two = merge(file({ removed: [mark('contacts', 'sha256:1', { was: C, at: '2099-01-01T00:00:00.000Z' })] }), file({ contacts: [person('sha256:1', 'Jo')] })); assert.deepEqual(two.contacts, [])
        assert.deepEqual(merge(file({ contacts: [person('sha256:1', 'Jo', { created: '2026-12-27T13:00:00.000Z' })] }), two).contacts.map(c => c.name), ['Jo'])
    })
    test('what was sent, and the other entries: removed is removed, whatever any clock says', () => {
        for (const list of ['sent', 'other']) for (const created of [undefined, '2026-12-27T10:00:00.000Z', '2099-01-01T00:00:00.000Z']) for (const at of ['2020-01-01T00:00:00.000Z', T]) {
            const e = { id: 'a', kind: list === 'sent' ? 'send-transfer' : 'vault', created }; assert.deepEqual(merge(file({ [list]: [e] }), file({ removed: [mark(list, 'a', { at })] }))[list], []); assert.deepEqual(merge(file({ removed: [mark(list, 'a', { at })] }), file({ [list]: [e] }))[list], []) }
    })
    test('one contact added on both devices by itself: they agree on one, so a removal on either removes it', () => {
        const a = file({ contacts: [person('sha256:1', 'Jo', { created: '2026-12-27T11:00:00.000Z' })] }), b = file({ contacts: [person('sha256:1', 'Jo B')] }), [x, y] = [merge(a, b), merge(b, a)]
        assert.equal(x.contacts[0].created, C); assert.equal(y.contacts[0].created, C); assert.deepEqual(merge(file({ removed: [mark('contacts', 'sha256:1', { was: x.contacts[0].created })] }), y).contacts, [])
    })
    test('keys are never merged: other keys stop it, with a sentence', () => {
        assert.throws(() => merge(file(), file({ keys: [key('sha256:bbbb')] })), e => e.code === 'EKEYS' && /choose which one to keep/.test(e.message))
        assert.throws(() => merge(file(), file({ keys: [key('sha256:aaaa'), key('sha256:bbbb')] })), e => e.code === 'EKEYS')
        assert.deepEqual(merge(file(), file({ keys: [] })).keys, file().keys, 'a file with no key at all is no other persona: ours go into it (#848)'); assert.throws(() => merge(file({ keys: [] }), file()), e => e.code === 'EKEYS', 'and keys never come out of one by themselves')
    })
    test('what goes to Drive never has less of a key than what lies there: the half that only Drive has stays, and one that is here is not changed', () => {
        const k = (sign, card) => ({ ...key('sha256:aaaa'), sign: sign && { private: sign, public: sign }, card }), keys = (mine, theirs) => merge(file({ keys: [mine] }), file({ keys: [theirs] })).keys
        assert.deepEqual(keys(k(null, null), k('s', 'c')), [k('s', 'c')], 'half a key here'); assert.deepEqual(keys(k('s', 'c'), k(null, null)), [k('s', 'c')], 'half a key there')
        assert.deepEqual(keys(k('s', null), k('t', 'c')), [k('t', 'c')], 'a card always goes with the key that signed it'); assert.deepEqual(keys(k(null, 'c'), k('t', 'd')), [k('t', 'd')], 'a card here without its key: the two of Drive, never one of each'); assert.deepEqual(keys(k(null, null), k('t', null)), [k('t', null)]); assert.deepEqual(keys(k('s', 'c'), k('t', 'd')), [k('s', 'c')], 'two cards: this browser\'s, as before')
    })
    test('the same contact on both: this browser\'s copy, but a comparison made on the other device is kept', () => {
        const m = merge(file({ contacts: [person('sha256:1', 'Jo here')] }), file({ contacts: [person('sha256:1', 'Jo there', { compared: T, comparedCard: 'made-up-card' })] }))
        assert.equal(m.contacts.length, 1); assert.equal(m.contacts[0].name, 'Jo here'); assert.equal(m.contacts[0].compared, T); assert.equal(m.contacts[0].comparedCard, 'made-up-card')
    })
    test('the same removal on both devices is one marker', () => {
        const m = merge(file({ removed: [mark('sent', 'a')] }), file({ removed: [mark('sent', 'a', { at: '2026-12-27T11:00:00.000Z' })] })); assert.equal(m.removed.length, 1)
    })
})
