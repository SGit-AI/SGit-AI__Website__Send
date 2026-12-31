/* test_short.mjs: a failure about two long runs of bytes is short (short.mjs).   node --test tests/test_short.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import './short.mjs'

test('two pictures that differ: a short line at once, with the words of the test; what is equal passes, and another type is still another', () => {
    const a = Buffer.alloc(200000, 7), b = Buffer.from(a), from = performance.now(); b[1234] = 8
    for (const how of ['deepEqual', 'deepStrictEqual']) { assert.throws(() => assert[how](a, b, 'the picture'), e => e.code === 'ERR_ASSERTION' && e.message === 'the picture: 200000 and 200000 bytes, and they differ from byte 1234 on'); assert[how](a, Buffer.from(a)) }
    assert.throws(() => assert.deepEqual(a, a.subarray(1)), /200000 and 199999 bytes, and they differ from byte 199999 on/); assert.throws(() => assert.deepEqual(a, new Uint8Array(a)), { code: 'ERR_ASSERTION' }); assert.throws(() => assert.deepEqual([1], [2]), /\+ actual - expected/); assert.throws(() => assert.deepEqual(a, b, new TypeError('own')), TypeError)
    assert.ok(performance.now() - from < 5000)
})
