/* test_persona_keys.mjs (Issues__Send #843): the keys of a persona made in memory, as the plan says: the same keys as today, a card that reads,
 * a made-up name, and nothing stored and nothing sent while they are made.
 *
 *   node --test tests/test_persona_keys.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as send from '../website/static/api/v0.1.3/send/send-api.js'
import { readCard } from '../website/assets/secret/key-card.mjs'
import { makeInMemory } from '../website/assets/app/persona-keys.mjs'
import { madeUpName } from '../website/assets/app/made-up-name.mjs'

test('a made-up name is two words of the lists', () => {
    for (let i = 0; i < 50; i++) assert.match(madeUpName(), /^[A-Z][a-z]+ [A-Z][a-z]+$/)
})

test('made in memory: RSA-OAEP 4096 and P-256, a card that reads with the same name and key, and no fetch and no storage while it is made', async () => {
    const was = globalThis.fetch, asked = []; globalThis.fetch = (...a) => { asked.push(a); throw new Error('no request') }
    try {
        const p = await makeInMemory(send, { name: 'Gentle Otter' })
        assert.equal(p.name, 'Gentle Otter'); assert.equal(p.pair.publicKey.algorithm.modulusLength, 4096); assert.equal(p.signing.publicKey.algorithm.namedCurve, 'P-256')
        const read = await readCard(p.card); assert.equal(read.name, 'Gentle Otter')
        assert.equal(await send.keys.fingerprint(read.encryptKey), p.fingerprint, 'the card holds this key')
        assert.ok(p.ms >= 0); assert.deepEqual(asked, [], 'nothing is sent')
        assert.equal(typeof globalThis.localStorage, 'undefined', 'and there is no storage here that it could have used')
        const q = await makeInMemory(send); assert.match(q.name, /^[A-Z][a-z]+ [A-Z][a-z]+$/); assert.notEqual(q.fingerprint, p.fingerprint)
    } finally { globalThis.fetch = was }
})
