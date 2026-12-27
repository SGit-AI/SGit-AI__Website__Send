/* test_sealed.mjs: sealed-key.mjs (Issues__Send #507, security's must 5, plan C) in Node. A key made at the first need, sealed into the keyring
 * file, opened by eight words or the recovery code; nothing open at rest; the clear public copy checked at every unlock. Every word is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_sealed.mjs */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
const S = await import(path.join(ROOT, 'website/assets/app/sealed-key.mjs')), K = await import(path.join(ROOT, 'website/assets/secret/keyring.mjs'))
const LIST = Array.from({ length: 2048 }, (_, i) => 'word' + String(i).padStart(4, '0')), FAST = 1000
class Store { constructor() { this.m = new Map() } getItem(k) { return this.m.get(k) ?? null } setItem(k, v) { this.m.set(k, String(v)) } removeItem(k) { this.m.delete(k) } }
const everything = s => [...s.m.values()].join('\n')

describe('the sealed key of an account', () => {
    test('made with eight words: the private half is nowhere in the clear; the words, the recovery code and the key bytes are in no stored value; it opens what was sent to it', async () => {
        const storage = new Store(), words = K.makeWords(LIST)
        const { recovery, key } = await S.make({ send, storage, way: { kind: 'words', words }, iterations: FAST })
        assert.equal(key.privateKey.extractable, false); assert.match(recovery, /^[A-Z2-7]{4}(-[A-Z2-7]{2,4}){6}$/)
        const all = everything(storage); for (const secret of [words, recovery, recovery.replace(/-/g, '')]) assert.ok(!all.includes(secret), 'not stored: ' + secret.slice(0, 9))
        assert.deepEqual(S.publicParts(storage).map(p => p.fingerprint), [key.fingerprint]); assert.ok(!all.includes('PRIVATE KEY'))
        const [again] = await S.unlock({ storage, secret: { kind: 'words', words } }); assert.equal(again.fingerprint, key.fingerprint); assert.equal(again.privateKey.extractable, false); assert.equal(S.checked(key.fingerprint), true)
        const [moving] = await S.unlock({ storage, secret: { kind: 'words', words }, extractable: true }); assert.equal(moving.privateKey.extractable, true, 'moved into an identity, it can leave as a file (605)')
        const recipient = await send.keys.readPublicKey(key.publicText), sealed = await globalThis.crypto.subtle.encrypt({ name: 'RSA-OAEP' }, recipient.publicKey, new TextEncoder().encode('made-up secret'))
        assert.equal(new TextDecoder().decode(await globalThis.crypto.subtle.decrypt({ name: 'RSA-OAEP' }, again.privateKey, sealed)), 'made-up secret')
        const [byCode] = await S.unlock({ storage, secret: { kind: 'recovery', code: recovery } }); assert.equal(byCode.fingerprint, key.fingerprint)
        await assert.rejects(() => S.unlock({ storage, secret: { kind: 'words', words: K.makeWords(LIST) } }), e => e.code === 'wrong' || /not the words/.test(e.message))
        await assert.rejects(() => S.make({ send, storage, way: { kind: 'words', words }, iterations: FAST }), e => e.code === 'EHAVE')
    })
    test('a public copy that something else changed is refused at the next unlock, and not counted as checked', async () => {
        const storage = new Store(), words = K.makeWords(LIST), { key } = await S.make({ send, storage, way: { kind: 'words', words }, iterations: FAST })
        const other = await send.keys.makeKeyPair({ extractable: false }), theirs = await send.keys.publicKeyText(other.publicKey)
        storage.setItem(S.PUBLIC, JSON.stringify([{ fingerprint: key.fingerprint, publicText: theirs, created: 'x' }]))
        await assert.rejects(() => S.unlock({ storage, secret: { kind: 'words', words } }), e => e.code === 'EPUBLIC'); assert.equal(S.checked(key.fingerprint), false)
    })
    test('an account of one tab (the old sealed way, kept for old keys): a key in this page only, that cannot be taken out, and nothing stored', async () => {
        const k = await S.makeOnlyHere(send); assert.equal(k.privateKey.extractable, false); assert.match(k.fingerprint, /^sha256:/)
    })
})
