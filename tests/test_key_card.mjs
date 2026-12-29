/* test_key_card.mjs: the card with which two people swap keys, version 2 (Issues__Send #410: the format and the module, no page yet).
 * Every name and key here is made up. A card goes there and back; a changed letter, a card that is too long, a newer version, a date in
 * the future and an unsafe name are refused; another card with the same name is told apart; "Answer with my key" opens only for the
 * person who asked; a signed message is refused when its signature, its person or its content does not fit; a card with somebody
 * else's key that encrypts is valid and still cannot answer the number; the signing key goes into a backup and back; and the
 * signatures are sgit's own (tests/sgit-signature.json, and sgit itself both ways when it is installed).
 *
 *   node --test tests/test_key_card.mjs
 *
 * The encryption is the pinned release of the SG/Send API (SEND_API=<checkout>, as in test_lock.mjs). When that is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import * as card from '../website/assets/secret/key-card.mjs'
import { stop } from './stop.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
if (!existsSync(path.join(RELEASE, 'send/send-api.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
const send = await import(path.join(RELEASE, 'send/send-api.js'))
const refused = (promise, code) => assert.rejects(promise, e => { assert.ok(e instanceof card.CardError, String(e)); assert.equal(e.code, code, e.message); assert.equal(e.message, card.SAY[code] ?? e.message); return true })
const pem = (name, der) => `-----BEGIN ${name}-----\n${Buffer.from(der).toString('base64').replace(/.{1,64}/g, '$&\n')}-----END ${name}-----\n`
const fromPem = text => new Uint8Array(Buffer.from(text.replace(/-----[A-Z ]+-----|\s/g, ''), 'base64'))
const sgit = (() => { try { execFileSync('sgit', ['--help'], { stdio: 'ignore' }); return true } catch { return false } })()

/** A person: their key pair for encryption (as /keys/ makes it), a signing key, and their card. */
async function person(name, more = {}) {
    const pair = await send.keys.makeKeyPair(), signing = await card.makeSigningKey()
    const bytes = await card.makeCard({ encryptKey: pair.publicKey, signing, name, ...more })
    return { pair, signing, bytes, read: await card.readCard(bytes) }
}
let ana, ben, mal
before(async () => { [ana, ben, mal] = await Promise.all([person('Ana Made-Up', { mailbox: 'm.' + 'x'.repeat(148) }), person('Ben 🦊'), person('Ana Made-Up')]) })

describe('the card', () => {
    test('there and back, with its name, both fingerprints as sgit writes them, and one text to compare', async () => {
        const r = ana.read
        assert.equal(r.name, 'Ana Made-Up'); assert.equal(r.mailbox.length, 150); assert.ok(ana.bytes.length <= card.LIMITS.card, String(ana.bytes.length))
        assert.equal(r.fingerprint, await send.keys.fingerprint(ana.pair.publicKey)); assert.match(r.signingFingerprint, /^sha256:[0-9a-f]{16}$/)
        assert.match(r.compare, /^([0-9a-f]{4} ){7}[0-9a-f]{4}$/); assert.equal(ben.read.name, 'Ben 🦊')
        console.log(`# a card is ${ben.bytes.length} bytes, ${ana.bytes.length} with a mailbox of 150`)
    })
    test('a changed letter anywhere is refused', async () => {
        for (const at of [5, 300, 560, 620, ana.bytes.length - 100, ana.bytes.length - 1]) {
            const bad = ana.bytes.slice(); bad[at] ^= 1
            await assert.rejects(card.readCard(bad), e => e instanceof card.CardError && ['changed', 'keys', 'damaged', 'name'].includes(e.code), `byte ${at}`)
        }
        const name = ana.bytes.slice(), i = Buffer.from(name).indexOf('Ana'); name[i] = 'E'.charCodeAt(0); await refused(card.readCard(name), 'changed')
    })
    test('cut, too long, a newer version, a date in the future, and an unsafe name are refused', async () => {
        await refused(card.readCard(ana.bytes.subarray(0, 400)), 'damaged'); await refused(card.readCard(new Uint8Array(card.LIMITS.card + 1)), 'damaged')
        const newer = ana.bytes.slice(); newer[0] = 3; await refused(card.readCard(newer), 'newer')
        await refused(card.readCard(ana.bytes, { now: Date.now() - 3 * 86400e3 }), 'date')
        for (const name of ['', ' Ana', 'Ana\u202eniD', 'Ana\nBen', 'x'.repeat(65), 'e\u0301', 'Ben \u{1F469}\u200d\u{1F4BB}', 'An\u{e0041}a', 'An\u3164a']) await refused(card.makeCard({ encryptKey: ana.pair.publicKey, signing: ana.signing, name }), 'name')
    })
    test('another card with the same name is told apart: other keys, another text to compare', () => {
        assert.equal(mal.read.name, ana.read.name); assert.notEqual(mal.read.compare, ana.read.compare)
        assert.notEqual(mal.read.fingerprint, ana.read.fingerprint); assert.notEqual(mal.read.signingFingerprint, ana.read.signingFingerprint)
    })
    test('the strip of a picture: the mark, then the card; and an answer is told from a card', () => {
        const strip = card.toStrip(card.CARD, ana.bytes), got = card.fromStrip(strip); assert.equal(got.kind, 'card'); assert.deepEqual(got.bytes, ana.bytes)
        assert.equal(card.fromStrip(new TextEncoder().encode('to.abc')), null)
    })
})

describe('one text to compare for the two of them', () => {
    test('both sides get the same text, in either order; a person in the middle gives two different ones', async () => {
        const ab = await card.pairCompare(ana.read, ben.read); assert.deepEqual(ab, await card.pairCompare(ben.read, ana.read))
        assert.equal(ab.length, 8); assert.ok(ab.every(g => /^\d{5}$/.test(g)), '40 digits in 8 groups of 5: 128 bits, nothing cut off')
        const [m1, m2] = await Promise.all([person('Ben 🦊'), person('Ana Made-Up')])          // Mal: towards Ana a card named Ben, towards Ben a card named Ana
        const anaSees = await card.pairCompare(ana.read, m1.read), benSees = await card.pairCompare(m2.read, ben.read)
        assert.notDeepEqual(anaSees, benSees, 'read to each other on a call, they differ')
    })
})

describe('"Answer with my key"', () => {
    let answer
    before(async () => { answer = await card.makeAnswer({ send, mine: ben.bytes, to: ana.read }) })
    test('opens only for the person who asked, with the other card and the number', async () => {
        assert.ok(answer.bytes.length + card.ANSWER.length <= card.LIMITS.answer, String(answer.bytes.length))
        const got = await card.openAnswer({ send, bytes: answer.bytes, me: ana.read, privateKey: ana.pair.privateKey })
        assert.equal(got.card.name, 'Ben 🦊'); assert.equal(got.card.compare, ben.read.compare); assert.deepEqual(got.ask, answer.ask)
        console.log(`# an answer is ${answer.bytes.length + card.ANSWER.length} bytes of 1,500`)
    })
    test('an answer meant for somebody else is refused before anything is opened, also when it is for their card with my name', async () => {
        await refused(card.openAnswer({ send, bytes: answer.bytes, me: mal.read, privateKey: mal.pair.privateKey }), 'forOther')
        await refused(card.openAnswer({ send, bytes: answer.bytes, me: ben.read, privateKey: ben.pair.privateKey }), 'forOther')
    })
    test('a changed answer is refused', async () => {
        for (const at of [20, 600, answer.bytes.length - 3]) { const bad = answer.bytes.slice(); bad[at] ^= 1; await refused(card.openAnswer({ send, bytes: bad, me: ana.read, privateKey: ana.pair.privateKey }), 'answer') }
    })
    test('an answer to a card of version 1 (no key that signs, no id) opens for the owner of that key, and for nobody else', async () => {
        const old = { encSpki: ana.read.encSpki, encryptKey: ana.pair.publicKey }, a = await card.makeAnswer({ send, mine: ben.bytes, to: old })
        const got = await card.openAnswer({ send, bytes: a.bytes, me: ana.read, privateKey: ana.pair.privateKey }); assert.equal(got.card.name, 'Ben 🦊')
        await refused(card.openAnswer({ send, bytes: a.bytes, me: mal.read, privateKey: mal.pair.privateKey }), 'forOther')
    })
    test('an answer to a card with a large mailbox still fits a picture', async () => {
        const a = await card.makeAnswer({ send, mine: ana.bytes, to: ben.read }); assert.ok(a.bytes.length + card.ANSWER.length <= card.LIMITS.answer, String(a.bytes.length))
    })
})

describe('a signed message', () => {
    const content = new TextEncoder().encode('A made-up secret for Ben.')
    test('signed by Ana for Ben, with the number from his answer: it fits, and the number comes back', async () => {
        const { ask } = await card.makeAnswer({ send, mine: ben.bytes, to: ana.read })
        const rec = await card.signRecord({ send, signer: ana.signing, from: ana.read, to: ben.read, content, purpose: 'secret', name: 'note.txt', kind: 'text', echo: ask })
        const got = await card.readRecord({ bytes: rec.bytes, from: ana.read, me: ben.read, content, purpose: 'secret' })
        assert.equal(got.purpose, 'secret'); assert.equal(got.name, 'note.txt'); assert.deepEqual(got.echo, ask); assert.equal(got.ask.length, 16)
        const again = await card.readRecord({ bytes: rec.bytes, from: ana.read, me: ben.read, content, purpose: 'secret' }); assert.equal(again.hash, got.hash, 'a repeat is told by the hash of the body'); assert.match(got.hash, /^[0-9a-f]{64}$/)
    })
    test('another content, another person, or another signing key is refused', async () => {
        const rec = await card.signRecord({ send, signer: ana.signing, from: ana.read, to: ben.read, content })
        await refused(card.readRecord({ bytes: rec.bytes, from: ana.read, me: ben.read, content: new TextEncoder().encode('something else'), purpose: 'file' }), 'content')
        await refused(card.readRecord({ bytes: rec.bytes, from: ana.read, me: mal.read, content, purpose: 'file' }), 'notForMe')
        const forged = await card.signRecord({ send, signer: mal.signing, from: ana.read, to: ben.read, content })
        await refused(card.readRecord({ bytes: forged.bytes, from: ana.read, me: ben.read, content, purpose: 'file' }), 'record')
        const bad = rec.bytes.slice(); bad[40] ^= 1; await refused(card.readRecord({ bytes: bad, from: ana.read, me: ben.read, content, purpose: 'file' }), 'record')
        for (const other of ['secret', 'text']) await refused(card.readRecord({ bytes: rec.bytes, from: ana.read, me: ben.read, content, purpose: other }), 'record')          // each reader asks for its own purpose (security, #574)
        await assert.rejects(card.readRecord({ bytes: rec.bytes, from: ana.read, me: ben.read, content }), TypeError, 'a reader that names no purpose is a mistake in the code')
    })
    test('a card with Ana\'s key that encrypts and Mal\'s key that signs is valid, but cannot give back the number of an answer to it', async () => {
        const mixed = await card.readCard(await card.makeCard({ encryptKey: ana.pair.publicKey, signing: mal.signing, name: 'Ana Made-Up' }))
        assert.equal(mixed.fingerprint, ana.read.fingerprint); assert.notEqual(mixed.compare, ana.read.compare, 'the text to compare is not Ana\'s')
        const answer = await card.makeAnswer({ send, mine: ben.bytes, to: mixed })
        await refused(card.openAnswer({ send, bytes: answer.bytes, me: mal.read, privateKey: mal.pair.privateKey }), 'forOther')          // Mal cannot open it: it is for Ana's key
        const guess = await card.signRecord({ send, signer: mal.signing, from: mixed, to: ben.read, content, echo: send.crypto.randomBytes(16) })
        const got = await card.readRecord({ bytes: guess.bytes, from: mixed, me: ben.read, content, purpose: 'file' })
        assert.notDeepEqual(got.echo, answer.ask, 'without the number the card is never taken as confirmed')
    })
})

describe('the signing key: its backup, and sgit', () => {
    test('into a backup with words and back; kept, it cannot be taken out', async () => {
        const words = send.friendly.randomWords(8).join(' '), backup = await card.backupSigningKey({ send, privateKey: ana.signing.privateKey, passphrase: words })
        assert.match(backup, /^s\./); const back = await card.restoreSigningKey({ send, backup, passphrase: words }); assert.equal(back.extractable, false)
        const data = new TextEncoder().encode('made-up'); assert.ok(await card.verifyBytes(ana.signing.publicKey, await card.signBytes(back, data), data))
        await assert.rejects(card.restoreSigningKey({ send, backup, passphrase: 'wrong words entirely here' }))
    })
    test('a signature and a fingerprint made by sgit read here (tests/sgit-signature.json)', async () => {
        const v = JSON.parse(await readFile(path.join(ROOT, 'tests/sgit-signature.json'), 'utf8')), spki = fromPem(v.sign)
        const key = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify'])
        assert.ok(await card.verifyBytes(key, Buffer.from(v.signature, 'base64'), new TextEncoder().encode(v.message)))
        assert.equal(await card.fingerprintOfSpki(spki), v.signing_fingerprint); assert.equal(await card.fingerprintOfSpki(fromPem(v.encrypt)), v.fingerprint)
    })
    test('sgit itself verifies a signature made here, with the card\'s keys in its bundle', { skip: !sgit && 'sgit is not installed' }, async () => {
        const home = await mkdtemp(path.join(os.tmpdir(), 'sgit-'))
        // sgit gets a home of its own, and its code may be in the real one: pip puts it there when it is not root, as at GitHub
        const env = { ...process.env, HOME: home, PYTHONUSERBASE: process.env.PYTHONUSERBASE || path.join(os.homedir(), '.local') }
        try {
            const bundle = path.join(home, 'bundle.json'), file = path.join(home, 'message.txt'), message = 'A made-up message, signed by the site for sgit.'
            await writeFile(bundle, JSON.stringify({ v: 1, encrypt: pem('PUBLIC KEY', ben.read.encSpki), sign: pem('PUBLIC KEY', ben.read.signSpki), label: 'ben-made-up' }))
            execFileSync('sgit', ['pki', 'import', bundle], { env, stdio: 'pipe' })          // what it says stands in the error
            await writeFile(file, message); const sig = await card.signBytes(ben.signing.privateKey, new TextEncoder().encode(message))
            await writeFile(file + '.sig', JSON.stringify({ signature: Buffer.from(sig).toString('base64'), fingerprint: ben.read.signingFingerprint }))
            const report = JSON.parse(execFileSync('sgit', ['pki', 'verify', '--json', file, file + '.sig'], { env }).toString())
            assert.equal(report.valid, true); assert.equal(report.signing_fingerprint, ben.read.signingFingerprint)
        } finally { await rm(home, { recursive: true, force: true }) }
    })
})
