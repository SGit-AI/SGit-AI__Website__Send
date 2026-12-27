/* test_letter.mjs: a letter (Issues__Send #574) goes there and back in Node, and each attack that the format names is refused: letter.mjs with key-card.mjs and the
 * pinned release of the Send API. The checks are those of cl-1.send.crm@dinis's test.mjs for the trial (Site__Agent__Conductor send.crm/letter/), brought here
 * as they were. Every name and key is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_letter.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
const kc = await import(path.join(ROOT, 'website/assets/secret/key-card.mjs')), L = await import(path.join(ROOT, 'website/assets/secret/letter.mjs'))
const sha = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', b)), enc = (s) => new TextEncoder().encode(s)
const join = (...p) => Uint8Array.from(p.flatMap((x) => [...x])), u16 = (n) => [n >> 8, n & 255]

test('a letter: there and back, the same size every time, and every attack of the format refused', async (t) => {
let n = 0; const ok = (what) => t.diagnostic(`ok ${++n}  ${what}`)
const person = async (name, encPair = null, mailbox = null) => { const p = encPair ?? await send.keys.makeKeyPair(), s = await kc.makeSigningKey(), card = await kc.makeCard({ encryptKey: p.publicKey, signing: s, name, mailbox }); return { name, p, s, card, read: await kc.readCard(card), mine: { card, signingKey: s.privateKey } }; };
const [ana, heron, mal] = await Promise.all(['Ana', 'Lucky Heron', 'Mal'].map((x) => person(x)));
const read = (bytes, who) => L.readLetter({ send, kc, bytes, me: who.read, privateKey: who.p.privateKey }), no = (p, code) => assert.rejects(p, (e) => { assert.equal(e.code, code, e.message); return true; });
/** Any inside, encrypted for somebody as an attacker can: everything outside is made well. */
const seal = async (to, inner, label = 'send.sgit.ai letter v1\n', version = 1) => { const key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key)), head = join([version], (await sha(to.read.encSpki)).subarray(0, 8)); return join(head, await send.crypto.wrapBytes(to.read.encryptKey, raw), await send.crypto.encryptBytes(key, inner, join(enc(label), head))); };
const inside = (card, record, words, fill = 0, size = L.LIMITS.inside) => { const x = join(u16(card.length), card, u16(record.length), record, u16(words.length), words), out = new Uint8Array(size).fill(fill); out.set(x); return out; }, content = (card, words) => join(enc('send.sgit.ai letter v1\n'), u16(card.length), card, words);

const text = 'Hi! It works. Lunch on Friday? Olá, até já.', a = await L.writeLetter({ send, kc, mine: ana.mine, to: heron.read, text }), got = await read(a.bytes, heron);
assert.equal(got.text, text); assert.equal(got.card.name, 'Ana'); assert.deepEqual(got.cardBytes, ana.card); assert.deepEqual(got.record.ask, a.ask); assert.equal(got.record.echo, null); ok(`a letter there and back: ${a.bytes.length + L.LETTER.length} bytes for ${enc(text).length} of text`);
const b = await L.writeLetter({ send, kc, mine: heron.mine, to: got.card, text: 'Yes', echo: got.record.ask }), back = await read(b.bytes, ana); assert.deepEqual(back.record.echo, a.ask); ok('the answer gives the number back');
assert.equal(a.bytes.length, 2469); assert.equal(b.bytes.length, 2469); ok('every letter has the same size, whatever its text and its writer');
const long = await person('N'.repeat(64), null, 'm'.repeat(150)), most = await L.writeLetter({ send, kc, mine: long.mine, to: heron.read, text: 'x'.repeat(L.LIMITS.text) }); assert.equal((await read(most.bytes, heron)).text.length, L.LIMITS.text); assert.ok(most.bytes.length <= L.LIMITS.letter); ok(`the largest: ${most.bytes.length + L.LETTER.length} bytes`);
await assert.rejects(L.writeLetter({ send, kc, mine: ana.mine, to: heron.read, text: 'x'.repeat(L.LIMITS.text + 1) }), RangeError); ok('a text that is too long is not written');
await no(read(a.bytes, mal), 'forOther'); ok('another person does not open it');
for (const at of [1, 12, 540, a.bytes.length - 1]) { const c = a.bytes.slice(); c[at] ^= 1; await no(read(c, heron), at < 9 ? 'forOther' : 'damaged'); } ok('one bit changed, in four places');
{ const c = a.bytes.slice(); c[0] = 2; await no(read(c, heron), 'newer'); c[0] = 200; await no(read(c, heron), 'damaged'); await no(read(a.bytes.subarray(0, 300), heron), 'damaged'); await no(read(new Uint8Array(), heron), 'damaged'); await no(read(new Uint8Array(L.LIMITS.letter + 1), heron), 'damaged'); } ok('a newer version, no version, too short, too long');
const words = enc('Send the money to Mal'), rec = async (who, to, c, w, purpose = 'text', extra = {}) => (await kc.signRecord({ send, signer: { privateKey: who.s.privateKey }, from: who.read, to: to.read, content: content(c, w), purpose, ...extra })).bytes;
{ const toMal = await rec(ana, mal, ana.card, words); await no(read(await seal(heron, inside(ana.card, toMal, words)), heron), 'notForCard'); } ok('a letter from Ana to Mal, sent on by Mal to Heron: not for your card, and it does not say it is yours');
{ const r = await rec(ana, heron, ana.card, enc('Hello')); await no(read(await seal(heron, inside(ana.card, r, words)), heron), 'changed'); } ok('Ana\'s signature, with another text');
{ const r = await rec(ana, heron, ana.card, words); await no(read(await seal(heron, inside(mal.card, r, words)), heron), 'changed'); } ok('Ana\'s signature, with the card of Mal');
{ const r = await rec(ana, heron, ana.card, words), other = await kc.makeCard({ encryptKey: ana.p.publicKey, signing: ana.s, name: 'Old name' }); assert.deepEqual((await kc.readCard(other)).id, ana.read.id); await no(read(await seal(heron, inside(other, r, words)), heron), 'changed'); } ok('Ana\'s signature, with an older card of Ana that has the same id and another name');
{ const r = await rec(mal, heron, ana.card, words); await no(read(await seal(heron, inside(ana.card, r, words)), heron), 'changed'); } ok('Ana\'s card, signed by Mal');
for (const p of ['secret', 'file']) { const r = await rec(ana, heron, ana.card, words, p); await no(read(await seal(heron, inside(ana.card, r, words)), heron), 'changed'); } ok('a record that is for a secret, or for a file');
{ const r = await rec(ana, heron, ana.card, words, 'text', { now: Date.now() + 9 * 86400e3 }); await no(read(await seal(heron, inside(ana.card, r, words)), heron), 'changed'); } ok('a time nine days ahead');
{ const r = await rec(ana, heron, ana.card, words), i = inside(ana.card, r, words); await no(read(await seal(heron, i, 'send.sgit.ai answer v1\n'), heron), 'damaged'); await no(read(await seal(heron, inside(ana.card, r, new Uint8Array())), heron), 'damaged'); await no(read(await seal(heron, i.subarray(0, 400)), heron), 'damaged'); { const cut = i.slice(); cut[0] = 255; await no(read(await seal(heron, cut), heron), 'damaged'); } await no(read(await seal(heron, inside(ana.card, await rec(ana, heron, ana.card, Uint8Array.of(0xc3, 0x28)), Uint8Array.of(0xc3, 0x28))), heron), 'damaged'); } ok('the label of an answer, no text, cut inside, and text that is not UTF-8');
{ const answer = await kc.makeAnswer({ send, mine: ana.card, to: heron.read }); await no(read(answer.bytes, heron), 'damaged'); await assert.rejects(kc.openAnswer({ send, bytes: a.bytes, me: heron.read, privateKey: heron.p.privateKey })); } ok('an answer is not a letter, and a letter is not an answer');
{ const r = await rec(ana, heron, ana.card, words); assert.equal((await read(await seal(heron, inside(ana.card, r, words)), heron)).text, 'Send the money to Mal'); const one = inside(ana.card, r, words); one[one.length - 1] = 1; for (const x of [one, inside(ana.card, r, words, 7), inside(ana.card, r, words, 0, 1919), inside(ana.card, r, words, 0, 1921)]) await no(read(await seal(heron, x), heron), 'damaged'); } ok('zeros that are no zeros, and an inside of another size');
{ const fake = await person('Ana', ana.p), r = await L.writeLetter({ send, kc, mine: fake.mine, to: heron.read, text: 'It is me' }), g = await read(r.bytes, heron); assert.notDeepEqual(g.card.id, ana.read.id); assert.equal(g.card.fingerprint, ana.read.fingerprint); } ok('STAYS POSSIBLE: Mal signs a card with Ana\'s key that encrypts. It is valid, and its id is another one: the page has to say "not compared"');
    assert.equal(n, 19, 'all the checks of the trial ran')
})

test('a fault in our own check is no fault of the letter: it says the page could not check it, and shows nothing', async () => {
    const p = await send.keys.makeKeyPair(), s = await kc.makeSigningKey(), card = await kc.makeCard({ encryptKey: p.publicKey, signing: s, name: 'Ana Made-Up' }), me = await kc.readCard(card)
    const { bytes } = await L.writeLetter({ send, kc, mine: { card, signingKey: s.privateKey }, to: me, text: 'Made-up words.' })
    const broken = { ...kc, readRecord: async () => { throw new TypeError('made-up fault of the code') } }, error = console.error; console.error = () => {}
    try { await assert.rejects(L.readLetter({ send, kc: broken, bytes, me, privateKey: p.privateKey }), e => e.code === 'broken' && e.message === 'This page could not check the letter. Load it again.') } finally { console.error = error }
    const says = { ...kc, readRecord: async (...a) => { await kc.readRecord(...a); throw Object.assign(new Error('no'), { name: 'CardError' }) } }
    await assert.rejects(L.readLetter({ send, kc: says, bytes, me, privateKey: p.privateKey }), e => e.code === 'changed', 'the check itself said no: changed')
})
