/* test_sealed_page.mjs: "Your key" on /keys/ inside an account of #507 (security's must 5, plan C). Made with eight words and a recovery code,
 * sealed, opened again after a reload, checked, refused when the clear copy was changed; nothing secret in any stored value; an account of one
 * tab keeps its key in the page only. Every word is made up or made by the page.
 *
 *   SEND_API=<checkout> node --test tests/test_sealed_page.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
const { visitor, go, says, look } = M
before(M.start); after(M.end)
const clean = v => assert.deepEqual(v.faults, [])
/** Every value that this address keeps: localStorage, sessionStorage, and every record of every IndexedDB store, as text; and whether any holds a CryptoKey. */
const stored = page => page.evaluate(async () => {
    const out = [...Object.values(localStorage), ...Object.values(sessionStorage)]; let keys = 0
    for (const d of await indexedDB.databases()) await new Promise(ok => { const r = indexedDB.open(d.name); r.onsuccess = async () => { const db = r.result; for (const s of db.objectStoreNames) { const all = await new Promise(k => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => k(q.result) }); for (const x of all) { out.push(JSON.stringify(x)); for (const v of Object.values(x)) if (v instanceof CryptoKey) keys++ } } db.close(); ok() }; r.onerror = ok })
    return { text: out.join('\n'), keys }
})
async function inAccount(page, ends = 'never') { await go(page, '/login/'); await page.check(`input[name=ends][value=${ends}]`); await page.click('#start'); await page.waitForSelector('#mine') }

describe('the sealed key on /keys/, in an account', () => {
    test('made with eight words and a recovery code; nothing secret stored; after a reload not checked until opened; the words open it and it is checked', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await inAccount(page)
        await go(page, '/keys/'); await says(page, '#sealed-key', /kept sealed/); await page.click('#make-key')
        const words = (await page.locator('#words li').allInnerTexts()).join(' '); assert.equal(words.split(' ').length, 8)
        assert.equal(await page.isDisabled('#seal-key'), true); await page.check('#wrote-words'); await page.click('#seal-key')
        await says(page, '#sealed-key h3', /Your recovery code/); const recovery = await page.innerText('#recovery'); assert.match(recovery, /^[A-Z2-7]{4}(-[A-Z2-7]{2,4}){6}$/)
        await page.click('#wrote-code'); await says(page, '#key-says', /made and sealed/); assert.equal(await page.locator('#copy-key').count(), 1)
        const print = await page.innerText('#my-print')
        let s = await stored(page); for (const secret of [words, recovery, recovery.replace(/-/g, '')]) assert.ok(!s.text.includes(secret), 'nothing secret is stored'); assert.equal(s.keys, 0, 'no CryptoKey at rest in an account')
        assert.ok(!s.text.includes('PRIVATE KEY'))
        await page.reload(); await says(page, '#not-checked', /Not checked in this page since/); assert.equal(await page.locator('#copy-key').count(), 0, 'not given out before it is checked')
        await page.fill('#unlock-words', 'acorn '.repeat(8).trim()); await page.click('#open-key'); await says(page, '#key-says', /did not open your key/); assert.equal(await page.inputValue('#unlock-words'), '', 'the field is cleared')
        await page.fill('#unlock-words', words.toUpperCase()); await page.click('#open-key'); await says(page, '#key-says', /Opened and checked/); assert.equal(await page.innerText('#my-print'), print); assert.equal(await page.locator('#copy-key').count(), 1)
        await page.reload(); await page.click('#unlock-key summary'); await page.fill('#unlock-code', recovery.toLowerCase()); await page.click('#open-code'); await says(page, '#key-says', /Opened and checked/)
        s = await stored(page); assert.ok(!s.text.includes(words)); await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await look(page, 'sealed-key-390'); clean(v); await v.context.close()
    })
    test('a clear copy changed by something else is refused at the unlock, and the key is not given out', async () => {
        const v = await visitor(), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.click('#make-key')
        const words = (await page.locator('#words li').allInnerTexts()).join(' '); await page.check('#wrote-words'); await page.click('#seal-key'); await page.click('#wrote-code')
        await page.evaluate(() => { const k = Object.keys(localStorage).find(k => k.endsWith('/send.sgit.ai.mykeys-public')), list = JSON.parse(localStorage.getItem(k)); list[0].publicText = 'to.' + 'A'.repeat(40); localStorage.setItem(k, JSON.stringify(list)) })
        await page.reload(); await page.fill('#unlock-words', words); await page.click('#open-key'); await says(page, '#key-says', /not the one in your sealed keyring[\s\S]*do not share it/)
        assert.equal(await page.locator('#copy-key').count(), 0); clean(v); await v.context.close()
    })
    test('a passkey of this device: added after the words once more, it opens the key; its prf output is in no stored value', async () => {
        const v = await visitor(), { page } = v, here = M.origin.replace('127.0.0.1', 'localhost')          // a passkey needs a name, not an address: localhost
        await v.context.addInitScript(() => { const get = navigator.credentials.get.bind(navigator.credentials); window.prfSeen = []; navigator.credentials.get = async o => { const a = await get(o), f = a?.getClientExtensionResults?.().prf?.results?.first; if (f) window.prfSeen.push(btoa(String.fromCharCode(...new Uint8Array(f.slice(0))))); return a } })
        const cdp = await v.context.newCDPSession(page); await cdp.send('WebAuthn.enable')
        await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf: true, automaticPresenceSimulation: true } })
        await page.goto(here + '/login/'); await page.click('#start'); await page.waitForSelector('#mine'); await page.goto(here + '/keys/'); await page.click('#make-key')
        const words = (await page.locator('#words li').allInnerTexts()).join(' '); await page.check('#wrote-words'); await page.click('#seal-key'); await page.click('#wrote-code')
        await page.click('#passkey-add summary'); await page.fill('#again-words', 'acorn '.repeat(8).trim()); await page.click('#add-passkey'); await says(page, '#key-says', /did not open your key, so no passkey was added/)
        await page.fill('#again-words', words); await page.click('#add-passkey'); await says(page, '#key-says', /this device can open your key with its passkey now/)
        await page.reload(); await says(page, '#unlock-key', /This page, Keys on send\.sgit\.ai, asks your passkey/); await page.click('#open-passkey'); await says(page, '#key-says', /Opened with your passkey and checked/)
        assert.equal(await page.locator('#copy-key').count(), 1)
        const seen = await page.evaluate(() => window.prfSeen); assert.ok(seen.length >= 1, 'the passkey gave its prf output')
        const s = await stored(page), hex = b => Buffer.from(b, 'base64').toString('hex'), url = b => b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
        for (const p of seen) for (const form of [p, url(p), hex(p)]) assert.ok(!s.text.includes(form), 'the prf output is not stored'); assert.ok(!s.text.includes(words)); assert.equal(s.keys, 0)
        clean(v); await v.context.close()
    })
    test('a secret encrypted for the sealed key opens on /open/ inside the account, after the words in that page; the clear copy is checked first', async () => {
        const v = await visitor(), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.click('#make-key')
        const words = (await page.locator('#words li').allInnerTexts()).join(' '); await page.check('#wrote-words'); await page.click('#seal-key'); await page.click('#wrote-code')
        const theirs = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith('/send.sgit.ai.mykeys-public'))))[0].publicText)
        const w = await visitor(), sender = w.page; await M.toSend(sender); await M.asSecret(sender); await sender.fill('#secret-text', 'a made-up secret for the sealed key')
        await M.choice(sender, 'input[name=who][value=person]'); await sender.fill('#their-key', theirs); await sender.waitForSelector('#their-print', { timeout: M.WAIT })
        const locked = await M.lockedText(sender); await w.context.close()
        await M.openText(page, locked); await says(page, '#open-sealed', /encrypted for your key, which is sealed in your account/)
        await page.fill('#unlock-words', 'acorn '.repeat(8).trim()); await page.click('#open-key'); await says(page, '#sealed-says', /did not open your key/)
        await page.fill('#unlock-words', words); await page.click('#open-key'); await says(page, 'main', /a made-up secret for the sealed key/)
        assert.equal((await stored(page)).keys, 0); clean(v); await v.context.close()
    })
    test('an account of one tab: the key in this page only, and gone after a reload', async () => {
        const v = await visitor(), { page } = v; await inAccount(page, 'tab'); await go(page, '/keys/'); await page.click('#make-key'); await says(page, '#sealed-key h3', /in this page only/)
        assert.equal((await stored(page)).keys, 0); await page.reload(); await says(page, '#sealed-key', /lives in this page only/); assert.equal(await page.locator('#copy-key').count(), 0); clean(v); await v.context.close()
    })
})
