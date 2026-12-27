/* test_pair.mjs: a secret in two pictures (Issues__Send #522), pair.mjs, in Node with the pinned release of the Send API. Every secret is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_pair.mjs */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
const P = await import(path.join(ROOT, 'website/assets/secret/pair.mjs'))
const sealed = async (m, text = 'The made-up door code is 4071.', name = 'password') => send.secret.seal({ text, template: P.template(name, m), opens: 'open', endsAt: null })
const fails = (fn, code) => assert.throws(fn, e => e instanceof P.PairError && e.code === code, code)

describe('a secret in two pictures', () => {
    test('split and joined again, it opens as it always did; the template comes back without the mark', async () => {
        const m = P.mark(), { part, key } = P.split(await sealed(m), m)
        const a = P.which(part), b = P.which(key); assert.equal(a.kind, 'part'); assert.equal(b.kind, 'key'); assert.equal(a.mark, m); assert.equal(b.mark, m)
        const { sealed: back, inner } = P.rejoin(a, b), got = await send.secret.open(back); assert.equal(inner, '')
        assert.equal(got.text, 'The made-up door code is 4071.'); assert.equal(P.checked(got, m), 'password')
    })
    test('neither half opens anything alone, and the key picture holds the key and the mark only', async () => {
        const m = P.mark(), s = await sealed(m), { part, key } = P.split(s, m)
        assert.equal(key.length, P.KEY.length + P.MARK + 32); assert.deepEqual(key.subarray(P.KEY.length + P.MARK), s.subarray(5, 37))
        assert.ok(!Buffer.from(part).includes(Buffer.from(s.subarray(5, 37))), 'the key is not in the data picture')
        await assert.rejects(send.secret.open(part)); await assert.rejects(send.secret.open(P.which(part).rest))          // an old page, given the data picture: it does not open
        fails(() => P.rejoin(P.which(part), P.which(part)), 'half'); fails(() => P.rejoin(P.which(key), P.which(part)), 'key')
    })
    test('two halves of different pairs are told before anything is tried, and a wrong key that claims the mark fails at AES-GCM', async () => {
        const m1 = P.mark(), m2 = P.mark(), one = P.split(await sealed(m1), m1), two = P.split(await sealed(m2), m2)
        if (m1 !== m2) fails(() => P.rejoin(P.which(one.part), P.which(two.key)), 'other')
        const forged = P.which(two.key); forged.mark = m1; await assert.rejects(send.secret.open(P.rejoin(P.which(one.part), forged).sealed))
    })
    test('strict: only version 1 of the open kind, the exact length of the key, a mark of four letters of the list; any other kind is refused', async () => {
        const m = P.mark(), s = await sealed(m), words = await send.secret.seal({ text: 'x', opens: 'passphrase', passphrase: 'made up words here', endsAt: null })
        fails(() => P.split(words, m), 'kind')
        const { part, key } = P.split(s, m), bad = Uint8Array.from(part); bad[P.PART.length + P.MARK] = 0x12                      // a part that claims the passphrase kind
        fails(() => P.rejoin(P.which(bad), P.which(key)), 'kind')
        fails(() => P.which(key.subarray(0, key.length - 1)), 'damaged'); fails(() => P.which(Uint8Array.from([...P.KEY].map(c => c.charCodeAt(0)).concat([...'AB1O'].map(c => c.charCodeAt(0)), new Array(32).fill(0)))), 'damaged')
        assert.match(P.mark(), new RegExp(`^[${P.LETTERS}]{4}$`)); for (const c of 'il1o0') assert.ok(!P.LETTERS.includes(c), 'no look-alike: ' + c)
        assert.throws(() => P.template('x'.repeat(28), m), TypeError); assert.equal(P.template('wifi', m), 'wifi-' + m); assert.equal(P.which(Uint8Array.from([115, 46, 1, 2])), null)
    })
    test('a file key or an access key goes in two pictures the same way, and says what it is', async () => {
        const m = P.mark(), s = await sealed(m, '1\nfor.ab12\nmade-up-key', 'file'), { part, key } = P.split(s, m, 'file.')
        const a = P.which(part); assert.equal(a.inner, 'file.'); const j = P.rejoin(a, P.which(key)); assert.equal(j.inner, 'file.'); assert.equal(P.checked(await send.secret.open(j.sealed), m), 'file')
    })
    test('an older page (the code of v0.2.13, which stays at /assets/) takes neither half for anything of its own, and the Send API opens neither (security, #522 b)', async () => {
        const m = P.mark(), { part, key } = P.split(await sealed(m), m), { whatIs } = await import(path.join(ROOT, 'www/assets/secret/carry.mjs'))          // not the release kept live: from v0.2.20 on that one knows the halves
        await assert.rejects(readFile(path.join(ROOT, 'www/assets/secret/pair.mjs')), 'code that came after the freeze is not at /assets/')
        for (const half of [part, key]) assert.equal(whatIs(half).kind, 'secret')          // so it goes to open(), as any secret does, and is refused there
        for (const half of [part, key]) await assert.rejects(send.secret.open(half))
    })
})
