/* test_sealed_page.mjs: "Your key" on /keys/ inside an identity (Issues__Send #605, before that #507). No words any more: the key is made at once and
 * kept as one that cannot be taken out; an old key sealed with words is opened once with them and kept the new way, refused when its clear copy was
 * changed, or removed and replaced with no words; a tab identity keeps its key in the page only; two tabs keep two identities, and one tab's sign
 * out leaves the other's. Every word is made up or made by the page.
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

/** In this page's identity: an old key sealed with words, as accounts had before #605. Gives its fingerprint. */
const sealOld = (page, words) => page.evaluate(async words => {
    const send = await (await import('/assets/app/api.js')).loadApi(), S = await import('/assets/app/sealed-key.mjs'), a = (await import('/assets/app/accounts.mjs')).current()
    await S.make({ send, storage: a.storage, way: { kind: 'words', words }, iterations: 1000 }); return S.publicParts(a.storage)[0].fingerprint
}, words)
const hasSealed = page => page.evaluate(async () => { const S = await import('/assets/app/sealed-key.mjs'), a = (await import('/assets/app/accounts.mjs')).current(); return [S.hasFile(a.storage), S.publicParts(a.storage).length] })
const WORDS = 'acorn bridge candle dolphin ember falcon garden harbor'

describe('the key on /keys/, in an identity (605)', () => {
    test('Start in this browser makes the key at once: no words, no code, no passkey; kept as a key that cannot be taken out', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT })
        assert.doesNotMatch(await page.innerText('main'), /eight words|recovery code|passkey/i); const s = await stored(page); assert.ok(s.keys >= 1, 'a CryptoKey at rest'); assert.ok(!s.text.includes('PRIVATE KEY'))
        assert.equal(await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); const [k] = await myKeys.list(); try { await crypto.subtle.exportKey('pkcs8', k.privateKey); return 'out' } catch { return 'kept in' } }), 'kept in')
        await look(page, 'identity-key-390'); clean(v); await v.context.close()
    })
    test('an old key sealed with words: wrong words open nothing; the right words open it once, and it is kept the new way, the sealed file gone', async () => {
        const v = await visitor(), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); const print = await sealOld(page, WORDS)
        await page.reload(); await says(page, '#legacy-key', /sealed with words from before/); await page.click('#legacy-words summary')
        await page.fill('#unlock-words', 'acorn '.repeat(8).trim()); await page.click('#open-key'); await says(page, '#legacy-says', /did not open your key/); assert.deepEqual(await hasSealed(page), [true, 1])
        await page.fill('#unlock-words', WORDS); await page.click('#open-key'); await page.waitForSelector(`#my-key [data-key="${print}"]`, { timeout: M.WAIT }); assert.deepEqual(await hasSealed(page), [false, 0])
        await page.reload(); await page.waitForSelector(`#my-key [data-key="${print}"]`, { timeout: M.WAIT }); assert.equal(await page.locator('#legacy-key').count(), 0); clean(v); await v.context.close()
    })
    test('a clear copy changed by something else is refused at the move: nothing is kept, the sealed file stays', async () => {
        const v = await visitor(), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); const print = await sealOld(page, WORDS)
        await page.evaluate(async () => { const S = await import('/assets/app/sealed-key.mjs'), a = (await import('/assets/app/accounts.mjs')).current(), [p] = S.publicParts(a.storage); a.storage.setItem(S.PUBLIC, JSON.stringify([{ ...p, fingerprint: 'sha256:0000000000000000' }])) })
        await page.reload(); await page.click('#legacy-words summary'); await page.fill('#unlock-words', WORDS); await page.click('#open-key'); await says(page, '#legacy-says', /changed by something else/)
        assert.deepEqual(await hasSealed(page), [true, 1]); assert.equal(await page.locator(`[data-key="${print}"]`).count(), 0, 'the key is not kept'); clean(v); await v.context.close()
    })
    test('Remove this key and make a new one needs no words: a new key first, then the sealed file and its clear copy go', async () => {
        const v = await visitor(), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); const print = await sealOld(page, WORDS)
        await page.reload(); await page.waitForSelector('#legacy-remove', { timeout: M.WAIT }); assert.match(await page.innerText('#legacy-key'), /Clearing this browser, or closing a private window, loses this key/)
        await page.click('#legacy-remove'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.match(v.asked, /Everything encrypted for this key can never be opened again\. Contacts need your new card\./)
        assert.deepEqual(await hasSealed(page), [false, 0]); assert.equal(await page.locator(`[data-key="${print}"]`).count(), 0); clean(v); await v.context.close()
    })
    test('an identity of one tab: its key is made in this page only, and gone after a reload', async () => {
        const v = await visitor(), { page } = v; await inAccount(page, 'tab'); await go(page, '/keys/'); await page.click('#make-key'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT })
        assert.equal((await stored(page)).keys, 0, 'nothing at rest'); await page.reload(); await page.waitForSelector('#make-key', { timeout: M.WAIT }); clean(v); await v.context.close()
    })
    test('two tabs, two identities: each bar names its own; sign out in one leaves the other tab, its identity and its key', async () => {
        const v = await visitor(), one = v.page; await inAccount(one); const a = await one.innerText('#mine')
        const two = await v.context.newPage(); await go(two, '/login/'); await says(two, '#mine', new RegExp(a)); await two.click('#sign-out'); await two.waitForSelector('#start', { timeout: M.WAIT }); await two.click('#start'); await two.waitForSelector('#mine', { timeout: M.WAIT })
        const b = await two.innerText('#mine'); assert.notEqual(a, b); await go(one, '/'); await go(two, '/'); assert.equal(await one.innerText('a.nl.sign'), 'User area: ' + a); assert.equal(await two.innerText('a.nl.sign'), 'User area: ' + b)
        await go(two, '/login/'); await two.click('#sign-out'); await two.waitForSelector('#identities', { timeout: M.WAIT }); assert.equal(await two.locator('[data-use]').count(), 2, 'both stay in this browser')
        await go(one, '/login/'); await says(one, '#mine', new RegExp(a)); await go(one, '/keys/'); await one.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); clean(v); await v.context.close()
    })
    test('a tab keeps its identity: tab 2 took the one used last; tab 1 signs out and starts another; tab 2, loaded again, has the first still (605)', async () => {
        const v = await visitor(), one = v.page; await inAccount(one); const a = await one.innerText('#mine')
        const two = await v.context.newPage(); await go(two, '/keys/'); await two.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.equal(await two.innerText('a.nl.sign'), 'User area: ' + a)
        await go(one, '/login/'); await one.click('#sign-out'); await one.waitForSelector('#new-identity', { timeout: M.WAIT }); await one.click('#new-identity'); await one.waitForSelector('#mine', { timeout: M.WAIT })
        const b = await one.innerText('#mine'); assert.notEqual(a, b); assert.equal(await one.innerText('a.nl.sign'), 'User area: ' + b, 'the bar names it at once')
        await two.reload(); await two.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.equal(await two.innerText('a.nl.sign'), 'User area: ' + a); await go(two, '/login/'); await says(two, '#mine', new RegExp(a)); clean(v); await v.context.close()
    })
})
