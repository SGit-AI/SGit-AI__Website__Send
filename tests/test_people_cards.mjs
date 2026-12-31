/* test_people_cards.mjs: the key cards of our agents in website/data/people.json, and what tools/people-cards.mjs and people.py refuse (Issues__Send #963). By code alone.
 *   node --test tests/test_people_cards.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import * as kc from '../website/assets/secret/key-card.mjs'
import { HOMES, problems, unpublished, whole } from '../tools/people-cards.mjs'
const ROOT = path.resolve(import.meta.dirname, '..'), DATA = JSON.parse(readFileSync(path.join(ROOT, 'website/data/people.json'), 'utf8')), copy = () => structuredClone(DATA), RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: Uint8Array.of(1, 0, 1), hash: 'SHA-256' }
const made = async (name, more = {}) => { const card = await kc.makeCard({ encryptKey: (await crypto.subtle.generateKey(RSA, true, ['encrypt', 'decrypt'])).publicKey, signing: await kc.makeSigningKey(), name, ...more }); return Buffer.from(card).toString('base64url') }

test('the list that is on the page: each card holds the two keys of its entry, and carries its name', async () => {
    assert.deepEqual(await problems(DATA), []); assert.ok(DATA.people.some(p => p.card), 'at least one agent of ours has a card')
})
test('a card of other keys, a changed one, another name, a mailbox, a retired one and a list that is none are refused', async () => {
    const first = d => d.people.find(p => p.card), says = async change => { const d = copy(); await change(first(d), d); return (await problems(d)).join('\n') }, { name } = first(DATA)
    assert.match(await says(async p => { p.card = await made(name) }), /its card holds the key sha256:\w+, and the entry[^]*its card is signed by/); assert.match(await says(async p => { p.card = await made(name, { mailbox: 'https://example.com/x' }) }), /holds a mailbox/)
    assert.match(await says(p => { const b = Buffer.from(p.card, 'base64url'); b[b.length - 80] ^= 1; p.card = b.toString('base64url') }), /damaged|signature does not fit/); assert.match(await says(p => { p.name = 'Another name' }), /the name on its card is another one/); assert.match(await says(p => { p.signing = p.signing.slice(0, 23) }), /and the entry says sha256:\w{16}$/, '16 letters are not enough'); assert.match(await says(p => { p.signing = p.signing.slice(0, 23) + '0'.repeat(48) }), /and the entry says sha256:/, 'nor a key that has the same 16'); assert.match(await says(p => { p.published.path = 'issues/x.json' }), /its key file is not the one of/)
    const id = Buffer.from((await kc.readCard(new Uint8Array(Buffer.from(first(DATA).card, 'base64url')))).id).toString('hex'); assert.match(await says((p, d) => { d.retired = [id] }), /its card is retired/); assert.match(await says((p, d) => { d.retired = 'x' }), /not a list/); assert.match(await says((p, d) => { d.people.push({ ...p, id: 'twice' }) }), /the same card as/)
})
test('the key file of an agent is in one of four repositories of ours, on dev, and nowhere that an entry would like it to be (security, #963)', async () => {
    const says = async change => { const d = copy(); change(d.people.find(p => p.card).published); return (await problems(d)).join('\n') }
    for (const repository of ['SovereignWebsite/Issues__Send', 'somebody/Site__Agent__Conductor', 'SovereignWebsite/Site__Agent__Conductor2', '']) assert.match(await says(at => { at.repository = repository }), /no home of the keys of our agents/, repository); assert.match(await says(at => { at.branch = 'main' }), /no home/)
    const py = spawnSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools"); import people; print(json.dumps(people.HOMES))'], { cwd: ROOT, encoding: 'utf8' }); assert.deepEqual(JSON.parse(py.stdout), HOMES, 'both programs have the same list')
})
test('a card counts only with the keys that the agent published itself, whole, and only while they are in use', async () => {
    const p = DATA.people.find(x => x.card), c = await kc.readCard(new Uint8Array(Buffer.from(p.card, 'base64url'))), pem = der => `-----BEGIN PUBLIC KEY-----\n${Buffer.from(der).toString('base64').replace(/(.{64})/g, '$1\n')}\n-----END PUBLIC KEY-----\n`
    const file = { agent: p.agent, status: 'active', bundle: { encrypt: pem(c.encSpki), sign: pem(c.signSpki) } }, says = async change => { const f = structuredClone(file); change(f); return (await unpublished({ people: [p] }, async at => { assert.deepEqual(at, p.published); return JSON.stringify(f) })).join('\n') }
    assert.equal(await says(() => {}), ''); const other = new Uint8Array(await crypto.subtle.exportKey('spki', (await kc.makeSigningKey()).publicKey)), one = Uint8Array.from(c.encSpki); one[one.length - 9] ^= 1
    assert.match(await says(f => { f.bundle.sign = pem(other); f.signing_fingerprint = c.signingFingerprint }), /the key that signs in its card is not the one that it published/, 'also when the file still says the old fingerprint'); assert.match(await says(f => { f.bundle.encrypt = pem(one) }), /the key that opens in its card/); assert.match(await says(f => { delete f.bundle.sign }), /the key that signs/)
    assert.match(await says(f => { f.status = 'ended' }), /its key is ended/); assert.match(await says(f => { f.agent = 'somebody@else' }), /the key file is for somebody@else/); assert.match((await unpublished({ people: [p] }, async () => { throw new Error('its key file is not there (404)') })).join(), /not there/)
    // people.py works out the same number from the key in the file, and not from what the file says of it
    const run = f => spawnSync('python3', ['-c', 'import sys; sys.path.insert(0, "tools"); import people; print(people.signing_from(sys.stdin.read()))'], { cwd: ROOT, encoding: 'utf8', input: JSON.stringify(f) }), said = await whole(c.signSpki)
    assert.equal(run({ ...file, signing_fingerprint: said.slice(0, 23) }).stdout.trim(), said); assert.equal(said, p.signing); assert.match(run({ ...file, signing_fingerprint: 'sha256:0000000000000000' }).stderr, /the file says another one/)
})
test('people.py: a card is only for an agent of ours, and never without the key that signs', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'people-')), f = path.join(dir, 'p.json'), run = change => { const d = copy(); change(d.people.find(p => p.card)); writeFileSync(f, JSON.stringify(d)); const r = spawnSync('python3', [path.join(ROOT, 'tools/people.py'), '--check', f], { encoding: 'utf8' }); return [r.status, r.stdout] }
    try { assert.equal(run(() => {})[0], 0); for (const change of [p => { delete p.signing }, p => { p.team = 'Another' }, p => { p.kind = 'person' }, p => { p.card = 'x' }, p => { p.signing = p.signing.slice(0, 23) }]) { const [status, out] = run(change); assert.equal(status, 1); assert.match(out, /a card is only for an agent of ours/) } } finally { rmSync(dir, { recursive: true }) }
})
