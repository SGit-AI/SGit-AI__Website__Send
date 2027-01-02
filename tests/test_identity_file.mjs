/* test_identity_file.mjs: an identity leaves as one file and comes in again (Issues__Send #605 piece F; the principles of Send, 7). Saved in one
 * browser and taken in by another, it is the same identity: the same key, the same card, the same contacts and what it sent. A reader refuses
 * a damaged or a strange file whole, and keeps nothing; a key that is here already is kept twice only when the person says so. Every name is
 * made up, and no server has a part in it.
 *   node --test tests/test_identity_file.mjs   (see browser.mjs) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
const { visitor, go, says, WAIT } = M
before(M.start); after(M.end)

const clean = v => assert.deepEqual(v.faults, [])
const accounts = page => page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts') ?? '[]'))
const sent = { id: 'made-up', kind: 'send-transfer', label: 'made-up.txt', value: 'made-up/key', endpoint: 'https://send.sgraph.ai', transferId: 'made-up', created: '2026-12-27T18:00:00.000Z' }
/** A persona with its key, its card, a contact and a file sent; then its file. */
async function saveOne(page) {
    await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
    const me = await page.evaluate(async sent => {
        const send = await (await import('/assets/app/api.js')).loadApi(), { mine } = await import('/assets/app/swap.js'), A = await import('/assets/app/accounts.mjs'), k = await mine(send)
        const other = await send.keys.makeKeyPair(), publicText = await send.keys.publicKeyText(other.publicKey), fingerprint = await send.keys.fingerprint(other.publicKey)
        await (await import('/assets/app/keystore.js')).contacts.put({ fingerprint, publicText, name: 'Jo Made-Up', created: new Date().toISOString() })
        A.current().storage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [sent] }))
        return { name: A.current().name, fingerprint: k.fingerprint, card: k.card, compare: (await (await import('/assets/secret/key-card.mjs')).readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).compare }
    }, sent)
    await go(page, '/login/'); await page.waitForSelector('#take-file', { timeout: WAIT }); assert.match(await page.innerText('#take-file-says'), /not encrypted\. Whoever has it is you, with your contacts and any access keys kept here/)
    const file = await M.saved(page, () => page.click('#take-file'), '#take-file-status'); await says(page, '#take-file-status', /Whoever has this file is you/)
    const body = String(file.body); return { me, file, body, json: JSON.parse(body.slice(body.indexOf('\n{') + 1)) }
}
async function bring(page, body, name = 'made-up.send-identity.json') {
    await page.setInputFiles('#from-file-input', { name, mimeType: 'application/json', buffer: Buffer.from(body) })
}

describe('the file of a persona (605 piece F)', () => {
    let one, two, saved
    test('Take it with you saves the persona whole: its key with both halves, its card, its contact and what it sent; no key for one exchange', async () => {
        one = await visitor(); saved = await saveOne(one.page); const f = saved.json
        assert.equal(f.format, 'send.sgit.ai identity'); assert.equal(Object.keys(f)[0], 'about'); assert.match(f.about, /^This file is a Send identity with its private keys\./); assert.equal(f.version, 1); assert.match(saved.file.name, /^send-identity-[\p{L}\p{N}-]+-\d{4}-\d\d-\d\d\.txt$/u); assert.ok(!saved.file.name.includes(saved.me.fingerprint.slice(7)), 'no fingerprint in the name')
        const [first, second, third] = saved.body.split('\n'); assert.equal(first, 'This file is a Send identity with its private keys. It is not encrypted. Whoever has it can read what was sent to this identity and sign as it.')
        assert.equal(second, `Identity: ${saved.me.name}. Made on ${f.made.slice(0, 10)}. Keys: ${saved.me.fingerprint}.`); assert.match(third, /^sha256: [0-9a-f]{64}$/)
        assert.equal(f.identity.name, saved.me.name); assert.equal(f.keys.length, 1); assert.equal(f.keys[0].fingerprint, saved.me.fingerprint)
        assert.ok(f.keys[0].encrypt.private.length > 1000 && f.keys[0].sign.private.length > 100, 'the private halves are in it'); assert.equal(f.keys[0].card, saved.me.card)
        assert.deepEqual(f.contacts.map(c => c.name), ['Jo Made-Up']); assert.deepEqual(f.sent.map(e => e.label), ['made-up.txt']); assert.equal('id' in f.identity, false, 'no local id')
    })
    test('another browser takes it in as a new persona: the same key, the same card and the same number to compare', async () => {
        two = await visitor(); const { page } = two; await go(page, '/login/'); await page.waitForSelector('#from-file-input', { state: 'attached', timeout: WAIT })
        await bring(page, saved.file.body); await says(page, '#progress', new RegExp(`${saved.me.name} is here, from its file: 1 key, 1 contact, 1 file sent\. If the file was only for this move, delete it now\. If it is your backup, keep it safe\.`)); await page.reload(); await page.waitForSelector('#mine', { timeout: WAIT })
        const back = await page.evaluate(async () => { const { myKeys, contacts } = await import('/assets/app/keystore.js'); await (await import('/assets/app/api.js')).loadApi(); const [k] = await myKeys.list(); return { fingerprint: k.fingerprint, card: k.card, contacts: (await contacts.list()).map(c => c.name), out: await crypto.subtle.exportKey('pkcs8', k.privateKey).then(() => 'out', () => 'kept in') } })
        assert.deepEqual(back, { fingerprint: saved.me.fingerprint, card: saved.me.card, contacts: ['Jo Made-Up'], out: 'out' })
        const ring = await page.evaluate(() => { const A = JSON.parse(localStorage.getItem('send.sgit.ai.accts')); return JSON.parse(localStorage.getItem(`send.sgit.ai.acct.${A[0].id}/send.sgit.ai.keyring.v1`)).entries.map(e => e.label) })
        assert.deepEqual(ring, ['made-up.txt']); clean(two); await two.context.close()
    })
    test('the language of a persona is in its file, and comes in with it; a file without one, from an older page, comes in with none, and one that is not ours is left out (#74)', async () => {
        const v = await visitor(), { page } = v; await saveOne(page); await go(page, '/login/'); await page.click('.sg-lang a[lang="pt"]'); await page.waitForURL(/\/pt\/login\//); await page.waitForFunction(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts'))[0].look.lang === 'pt', null, { timeout: WAIT })
        await go(page, '/pt/login/'); await page.waitForSelector('#take-file', { timeout: WAIT }); const body = String((await M.saved(page, () => page.click('#take-file'), '#take-file-status')).body), json = JSON.parse(body.slice(body.indexOf('\n{') + 1)); assert.equal(json.identity.look.lang, 'pt'); clean(v); await v.context.close()
        const { lang, ...rest } = json.identity.look, as = look => JSON.stringify({ ...json, identity: { ...json.identity, look } })
        for (const [text, want] of [[body, 'pt'], [as(rest), undefined], [as({ ...rest, lang: 'fr' }), undefined], [as({ ...rest, lang: ['pt'] }), undefined], [as({ ...rest, lang: '../../x' }), undefined]]) {
            const w = await visitor(); await go(w.page, '/login/'); await w.page.waitForSelector('#from-file-input', { state: 'attached', timeout: WAIT }); await bring(w.page, text); await w.page.waitForSelector('#mine', { timeout: WAIT }); const [a] = await accounts(w.page)
            assert.equal(a.look.lang, want); assert.equal(a.look.colour, rest.colour); if (want) { await go(w.page, '/login/'); await w.page.waitForURL(/\/pt\/login\/$/) } clean(w); await w.context.close()
        }
    })
    test('a damaged or strange file is refused whole, each with its own sentence, and no persona is made', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.waitForSelector('#from-file-input', { state: 'attached', timeout: WAIT })
        const f = saved.json, other = await page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), p = await send.keys.makeKeyPair(); return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('spki', p.publicKey)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') })
        const cases = [
            ['{ not JSON', /cannot be read as one/], ['a letter, not a persona', /not a file of a persona of Send/], [JSON.stringify({ ...f, format: 'something else' }), /not a file of a persona of Send/],
            [JSON.stringify({ ...f, version: 2 }), /made by a newer page/], [JSON.stringify({ ...f, identity: { ...f.identity, name: 'A\u202eB' } }), /not one that a card can hold/],
            [JSON.stringify({ ...f, keys: [f.keys[0], f.keys[0]] }), /same key twice/], [JSON.stringify({ ...f, keys: [{ ...f.keys[0], encrypt: { ...f.keys[0].encrypt, public: other } }] }), /does not match its own public half/],
            [JSON.stringify({ ...f, keys: [{ ...f.keys[0], card: f.keys[0].card.slice(0, -8) + 'AAAAAAAA' }] }), /not the card of its key/],
            [JSON.stringify({ ...f, contacts: [{ ...f.contacts[0], fingerprint: 'sha256:0000000000000000' }] }), /card of a contact/], [JSON.stringify({ ...f, keys: 'none' }), /damaged/]]
        cases.push([JSON.stringify({ ...f, sent: [{ ...f.sent[0], endpoint: 'https://made-up.example' }] }), /a server that Send does not use/], [JSON.stringify({ ...f, contacts: [{ ...f.contacts[0], name: '\u202e\u200f' }] }), /damaged/])
        assert.equal(await page.evaluate(async t => (await (await import('/assets/app/identity-file.mjs')).read({ send: await (await import('/assets/app/api.js')).loadApi(), text: t })).keys.length, saved.body.replace(/\n/g, '\r\n')), 1, 'saved again with CRLF, it is the same file')
        const flip = (text, at) => text.slice(0, at) + (text[at] === 'A' ? 'B' : 'A') + text.slice(at + 1), key = saved.body.indexOf(f.keys[0].encrypt.private) + 200
        cases.push([flip(saved.body, key), /damaged: it is not what was saved/], [JSON.stringify({ ...f, keys: [{ ...f.keys[0], encrypt: { ...f.keys[0].encrypt, private: flip(f.keys[0].encrypt.private, 200) } }] }), /does not match its own public half|damaged/])
        for (const [n, [body, said]] of cases.entries()) { await bring(page, body); await says(page, '#from-file-says', said).catch(e => { throw new Error(`case ${n}: ${e.message}`) }); assert.deepEqual(await accounts(page), [], String(said)) }
        clean(v); await v.context.close()
    })
    test('a file that its own reader would refuse is not saved: the page says which entry, and leaves it out only on yes (conductor)', async () => {
        for (const yes of [false, true]) {
            const v = await visitor({ accept: yes }), { page } = v; await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
            await page.evaluate(sent => { const A = JSON.parse(localStorage.getItem('send.sgit.ai.accts')); localStorage.setItem(`send.sgit.ai.acct.${A[0].id}/send.sgit.ai.keyring.v1`, JSON.stringify({ version: 1, entries: [sent, { ...sent, id: 'elsewhere', label: 'elsewhere.txt', endpoint: 'https://made-up.example' }] })) }, sent)
            await page.reload(); await page.waitForSelector('#take-file', { timeout: WAIT })
            if (!yes) { let downloaded = false; page.on('download', () => { downloaded = true }); await page.click('#take-file'); await says(page, '#take-file-status', /Not saved: elsewhere\.txt cannot go into the file\. Something in this file points at a server that Send does not use\./); assert.equal(downloaded, false) }
            else { const file = await M.saved(page, () => page.click('#take-file'), '#take-file-status'), body = String(file.body), f = JSON.parse(body.slice(body.indexOf('\n{') + 1)); assert.deepEqual(f.sent.map(e => e.label), ['made-up.txt'], 'the one entry left out, the rest saved') }
            clean(v); await v.context.close()
        }
    })
    test('a persona too large for one file is not saved, and the page says so', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
        await page.evaluate(() => new Promise((ok, no) => { const A = JSON.parse(localStorage.getItem('send.sgit.ai.accts')), r = indexedDB.open(`send.sgit.ai.keys.${A[0].id}`, 2); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction('contacts', 'readwrite'); for (let i = 0; i < 6; i++) t.objectStore('contacts').put({ fingerprint: `sha256:${String(i).padStart(16, '0')}`, name: `Made-Up ${i}`, publicText: 'x'.repeat(1000000) }); t.oncomplete = () => { r.result.close(); ok() }; t.onerror = no } }))          // contacts kept long ago, larger than one file may be
        await page.reload(); await page.waitForSelector('#take-file', { timeout: WAIT }); await page.click('#take-file'); await says(page, '#take-file-status', /Not saved\. This file is too large to be the file of a persona\./); clean(v); await v.context.close()
    })
    test('a persona of one tab leaves as a file too, with its key, now that its key lasts as long as the tab (security rounds 235 and 239)', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.click('#how-long summary'); await page.check('input[name=ends][value=tab]'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
        const file = await M.saved(page, () => page.click('#take-file'), '#take-file-status'), body = String(file.body), f = JSON.parse(body.slice(body.indexOf('\n{') + 1))
        assert.equal(f.keys.length, 1, 'its key is in it'); assert.equal(f.identity.ends, 'never', 'a file is never of one tab: it comes in as a persona that stays'); clean(v); await v.context.close()
    })
    test('a key that is in this browser already: asked first, and nothing is kept when the person says no', async () => {
        const v = await visitor({ accept: false }), { page } = v; await go(page, '/login/'); await page.waitForSelector('#from-file-input', { state: 'attached', timeout: WAIT })
        await bring(page, saved.file.body); await page.waitForSelector('#mine', { timeout: WAIT }); const [first] = await accounts(page)
        assert.ok(first.id); await page.click('#sign-out'); await page.waitForSelector('#from-file-input', { state: 'attached', timeout: WAIT })
        await bring(page, saved.file.body); await says(page, '#from-file-says', /Nothing was kept/); assert.equal((await accounts(page)).length, 1)
        clean(v); await v.context.close(); clean(one); await one.context.close()
    })
})
