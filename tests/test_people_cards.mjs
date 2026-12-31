/* test_people_cards.mjs: the key cards of our agents in website/data/people.json, and what tools/people-cards.mjs and people.py refuse (Issues__Send #963). By code alone.
 *   node --test tests/test_people_cards.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import * as kc from '../website/assets/secret/key-card.mjs'
import { problems } from '../tools/people-cards.mjs'
const ROOT = path.resolve(import.meta.dirname, '..'), DATA = JSON.parse(readFileSync(path.join(ROOT, 'website/data/people.json'), 'utf8')), copy = () => structuredClone(DATA), RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: Uint8Array.of(1, 0, 1), hash: 'SHA-256' }
const made = async (name, more = {}) => { const card = await kc.makeCard({ encryptKey: (await crypto.subtle.generateKey(RSA, true, ['encrypt', 'decrypt'])).publicKey, signing: await kc.makeSigningKey(), name, ...more }); return Buffer.from(card).toString('base64url') }

test('the list that is on the page: each card holds the two keys of its entry, and carries its name', async () => {
    assert.deepEqual(await problems(DATA), []); assert.ok(DATA.people.some(p => p.card), 'at least one agent of ours has a card')
})
test('a card of other keys, a changed one, another name, a mailbox, a retired one and a list that is none are refused', async () => {
    const first = d => d.people.find(p => p.card), says = async change => { const d = copy(); await change(first(d), d); return (await problems(d)).join('\n') }, { name } = first(DATA)
    assert.match(await says(async p => { p.card = await made(name) }), /its card holds the key sha256:\w+, and the entry[^]*its card is signed by/); assert.match(await says(async p => { p.card = await made(name, { mailbox: 'https://example.com/x' }) }), /holds a mailbox/)
    assert.match(await says(p => { const b = Buffer.from(p.card, 'base64url'); b[b.length - 80] ^= 1; p.card = b.toString('base64url') }), /damaged|signature does not fit/); assert.match(await says(p => { p.name = 'Another name' }), /the name on its card is another one/); assert.match(await says(p => { p.signing = 'sha256:0000000000000000' }), /and the entry says sha256:0{16}/)
    const id = Buffer.from((await kc.readCard(new Uint8Array(Buffer.from(first(DATA).card, 'base64url')))).id).toString('hex'); assert.match(await says((p, d) => { d.retired = [id] }), /its card is retired/); assert.match(await says((p, d) => { d.retired = 'x' }), /not a list/); assert.match(await says((p, d) => { d.people.push({ ...p, id: 'twice' }) }), /the same card as/)
})
test('people.py: a card is only for an agent of ours, and never without the key that signs', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'people-')), f = path.join(dir, 'p.json'), run = change => { const d = copy(); change(d.people.find(p => p.card)); writeFileSync(f, JSON.stringify(d)); const r = spawnSync('python3', [path.join(ROOT, 'tools/people.py'), '--check', f], { encoding: 'utf8' }); return [r.status, r.stdout] }
    try { assert.equal(run(() => {})[0], 0); for (const change of [p => { delete p.signing }, p => { p.team = 'Another' }, p => { p.kind = 'person' }, p => { p.card = 'x' }]) { const [status, out] = run(change); assert.equal(status, 1); assert.match(out, /a card is only for an agent of ours/) } } finally { rmSync(dir, { recursive: true }) }
})
