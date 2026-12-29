/* test_large.mjs (Issues__Send #18): the limits for large files and the device they depend on, without a browser.
 *
 *   node --test tests/test_large.mjs
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MB, MOST, PHONE_SENDS, PHONE_OPENS, device, sizeSaid, beforeSending, beforeOpening, outOfMemory, memorySays } from '../website/assets/app/large.js'

const media = set => q => set.includes(q)
const phone = { phone: true }, computer = { phone: false }

test('the device: the memory the browser tells first, then a touch screen with no mouse, then the size of the screen', () => {
    assert.deepEqual(device({ deviceMemory: 4 }, media([])), { phone: true, why: 'memory' })
    assert.deepEqual(device({ deviceMemory: 8 }, media(['(pointer: coarse)'])), { phone: false, why: 'memory' }, 'the memory wins over the pointer')
    assert.deepEqual(device({}, media(['(pointer: coarse)'])), { phone: true, why: 'pointer' })
    assert.equal(device({}, media(['(pointer: coarse)', '(any-pointer: fine)'])).phone, false, 'a touch screen with a mouse too')
    globalThis.screen = { width: 390, height: 844 }; assert.deepEqual(device({}, media([])), { phone: true, why: 'screen' })
    globalThis.screen = { width: 1280, height: 800 }; assert.equal(device({}, media([])).phone, false)
    delete globalThis.screen
})

test('sending: only more than 100 MB is refused; a phone above 40 MB and anyone above 50 MB is warned, and goes on', () => {
    assert.deepEqual(beforeSending(10 * MB, phone), { refuse: null, warn: null })
    assert.deepEqual(beforeSending(PHONE_SENDS, phone), { refuse: null, warn: null })
    assert.match(beforeSending(PHONE_SENDS + 1, phone).warn, /^This file is 41 MB\. A phone may run out of memory to send more than 40 MB\. You can try, or send it from a computer\.$/)
    assert.equal(beforeSending(45 * MB, computer).warn, null, 'a computer sends 45 MB with no word')
    assert.match(beforeSending(60 * MB, computer).warn, /^On a phone it may not open/, 'a file from a computer may be opened on a phone')
    assert.match(beforeSending(60 * MB, phone).warn, /send it from a computer\. On a phone it may not open/)
    assert.equal(beforeSending(MOST, computer).refuse, null)
    assert.equal(beforeSending(MOST + 1, computer).refuse, 'This file is 101 MB. Send takes files of up to 100 MB for now.')
    assert.ok(beforeSending(MOST + 1, phone).refuse)
})

test('opening: a phone is told before more than 50 MB loads; a computer is not', () => {
    assert.equal(beforeOpening(PHONE_OPENS, phone), null)
    assert.equal(beforeOpening(80 * MB, phone), 'This file is 80 MB. A phone may run out of memory to open more than 50 MB. You can try, or open this link on a computer.')
    assert.equal(beforeOpening(80 * MB, computer), null)
})

test('running out of memory is recognised, and the words give the way out', () => {
    assert.ok(outOfMemory(new RangeError('Array buffer allocation failed')))
    assert.ok(outOfMemory({ name: 'Error', message: 'Out of memory' }))
    assert.ok(!outOfMemory(new Error('the storage answered 503')))
    assert.match(memorySays(true), /send it from a computer\.$/); assert.match(memorySays(false), /open this link on a computer\.$/)
})

test('sizes as a person says them', () => {
    assert.equal(sizeSaid(400 * 1024), '400 KB'); assert.equal(sizeSaid(1.5 * MB), '1.5 MB'); assert.equal(sizeSaid(3 * MB), '3 MB'); assert.equal(sizeSaid(44.6 * MB), '45 MB')
})
