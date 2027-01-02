/* test_sealed_page.mjs: "Your key" on /keys/ inside an identity (Issues__Send #605, before that #507). No words any more: the key is made at once and
 * kept as one that can leave as a file (#605, PRINCIPLES.md 7), and the page says so; an old key sealed with words is opened once with them and kept the new way, refused when its clear copy was
 * changed, or removed and replaced with no words; a tab identity has its key at once, for as long as the tab; two tabs keep two identities, and one tab's sign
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
async function inAccount(page, ends = 'never') { await go(page, '/login/'); await page.waitForSelector('#how-long summary, #back-new', { timeout: M.WAIT }); if (await page.locator('#back-new').count()) { await page.click('#back-new'); await page.click('#preview-other') } await page.click('#how-long summary'); await page.check(`input[name=ends][value=${ends}]`); await page.click('#start'); await page.waitForSelector('#mine') }          // things from before: "Welcome back", a new one, another way (#843)

/** In this page's persona: an old key sealed with words, as accounts had before #605. Gives its fingerprint. */
const sealOld = (page, words) => page.evaluate(async words => {
    const send = await (await import('/assets/app/api.js')).loadApi(), S = await import('/assets/app/sealed-key.mjs'), a = (await import('/assets/app/accounts.mjs')).current()
    await S.make({ send, storage: a.storage, way: { kind: 'words', words }, iterations: 1000 }); return S.publicParts(a.storage)[0].fingerprint
}, words)
const hasSealed = page => page.evaluate(async () => { const S = await import('/assets/app/sealed-key.mjs'), a = (await import('/assets/app/accounts.mjs')).current(); return [S.hasFile(a.storage), S.publicParts(a.storage).length] })
const WORDS = 'acorn bridge candle dolphin ember falcon garden harbor'

const out = (page, print) => page.evaluate(async print => { const { myKeys } = await import('/assets/app/keystore.js'), k = await myKeys.get(print); try { await crypto.subtle.exportKey('pkcs8', k.privateKey); return 'out' } catch { return 'kept in' } }, print)
describe('the key on /keys/, in a persona (605)', () => {
    test('Start in this browser makes the key at once: no words, no code, no passkey; a key that can leave as a file, and the page says so (PRINCIPLES.md 7, 9)', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT })
        assert.doesNotMatch(await page.innerText('main'), /eight words|recovery code|passkey/i); const s = await stored(page); assert.ok(s.keys >= 1, 'a CryptoKey at rest'); assert.ok(!s.text.includes('PRIVATE KEY'))
        assert.equal(await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); const [k] = await myKeys.list(); try { await crypto.subtle.exportKey('pkcs8', k.privateKey); return 'out' } catch { return 'kept in' } }), 'out')
        await look(page, 'identity-key-390'); clean(v); await v.context.close()
    })
    test('an old key sealed with words: wrong words open nothing; the right words open it once, and it is kept the new way, the sealed file gone', async () => {
        const v = await visitor(), { page } = v; await inAccount(page); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); const print = await sealOld(page, WORDS)
        await page.reload(); await says(page, '#legacy-key', /sealed with words from before/); await page.click('#legacy-words summary')
        await page.fill('#unlock-words', 'acorn '.repeat(8).trim()); await page.click('#open-key'); await says(page, '#legacy-says', /did not open your key/); assert.deepEqual(await hasSealed(page), [true, 1])
        await page.fill('#unlock-words', WORDS); await page.click('#open-key'); await page.waitForSelector(`#my-key [data-key="${print}"]`, { timeout: M.WAIT }); assert.deepEqual(await hasSealed(page), [false, 0])
        await page.reload(); await page.waitForSelector(`#my-key [data-key="${print}"]`, { timeout: M.WAIT }); assert.equal(await page.locator('#legacy-key').count(), 0)
        assert.equal(await out(page, print), 'out', 'moved into a persona, it can leave as a file'); clean(v); await v.context.close()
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
    test('a swap inside a persona: both keys of the card can leave; a key for one exchange cannot; outside a persona nothing can (605)', async () => {
        const v = await visitor(), { page } = v; await go(page, '/keys/')
        const where = () => page.evaluate(async once => { const send = await (await import('/assets/app/api.js')).loadApi(), { mine } = await import('/assets/app/swap.js'), k = await mine(send, 'Made Up', once), t = async key => { try { await crypto.subtle.exportKey('pkcs8', key); return 'out' } catch { return 'kept in' } }; return [await t(k.privateKey), await t(k.signingKey)] }, false)
        await page.evaluate(() => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'made-up', kind: 'send-transfer' }] })))          // a browser with something from before: there a first key is made outside of a persona, as before (#843 c)
        assert.deepEqual(await where(), ['kept in', 'kept in'], 'outside a persona, as before')
        await page.evaluate(() => localStorage.removeItem('send.sgit.ai.keyring.v1'))
        await inAccount(page); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT })
        await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); for (let calm = 0; calm < 5; calm++) { const all = await myKeys.list(); if (all.length) calm = -1; for (const k of all) await myKeys.remove(k.fingerprint); await new Promise(ok => setTimeout(ok, 100)) } })          // until none comes back: the page itself may still be writing its own key
        const once = await page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), { mine } = await import('/assets/app/swap.js'), k = await mine(send, 'Made Up', true), t = async key => { try { await crypto.subtle.exportKey('pkcs8', key); return 'out' } catch { return 'kept in' } }; const r = [await t(k.privateKey), await t(k.signingKey)]; await (await import('/assets/app/keystore.js')).myKeys.remove(k.fingerprint); return r })
        assert.deepEqual(once, ['kept in', 'kept in'], 'a key for one exchange never leaves')
        assert.deepEqual(await where(), ['out', 'out'], 'a persona can leave as one file')
        const names = await page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), A = await import('/assets/app/accounts.mjs'), { mine } = await import('/assets/app/swap.js'), a = A.current(), before = (await mine(send, 'Asked Name')).name; A.rename(a.id, 'Renamed Made-Up'); return [a.name, before] })
        await page.reload(); names.push(await page.evaluate(async () => (await (await import('/assets/app/swap.js')).mine(await (await import('/assets/app/api.js')).loadApi())).name))
        assert.deepEqual(names, [names[0], names[0], 'Renamed Made-Up'], 'the card says the name of the persona, and the new one after a rename')
        await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('send.sgit.ai.accts')); all.forEach(a => { a.name = '\u0436'.repeat(40) + '\u202e' }); localStorage.setItem('send.sgit.ai.accts', JSON.stringify(all)) })          // named before the rule
        await page.reload(); assert.equal(await page.evaluate(async () => (await (await import('/assets/app/swap.js')).mine(await (await import('/assets/app/api.js')).loadApi())).name), '\u0436'.repeat(32), 'a name from before the rule still gets a card'); clean(v); await v.context.close()
    })
    test('two that ask for the API at once: neither gets it before the persona is known', async () => {
        const v = await visitor(), { page } = v; await inAccount(page); await go(page, '/404.html')
        assert.deepEqual(await page.evaluate(async () => { const { loadApi, accountNow } = await import('/assets/app/api.js'), one = async () => { await loadApi(); try { return !!accountNow() } catch (e) { return e.message } }; const first = one(); const more = []; for (let i = 0; i < 200; i++) { more.push(one()); await new Promise(ok => setTimeout(ok, i % 10 ? 0 : 1)) } return [...new Set([await first, ...await Promise.all(more)])] }), [true]); clean(v); await v.context.close()
    })
    test('a persona of one tab: its key is there at once and lasts as long as the tab, across its pages; it can leave; sign out removes it (security round 235)', async () => {
        const v = await visitor(), { page } = v; await inAccount(page, 'tab'); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.equal(await page.locator('#make-key').count(), 0)
        const print = await page.getAttribute('#my-key [data-key]', 'data-key'); assert.equal(await out(page, print), 'out'); assert.match(await page.innerText('#tab-only'), /lasts as long as this tab, across its pages\. After you close the tab, it stays in this browser for 14 days, because a reopened tab can bring it back, .* To delete it now, sign out\. A copy of this tab is the same persona\./)
        const where = await page.evaluate(() => { const t = JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab')); return { id: t.id, tabs: Object.keys(JSON.parse(localStorage.getItem('send.sgit.ai.acct.tabs') ?? '{}')), text: Object.values(localStorage).concat(Object.values(sessionStorage)).join('') } })
        assert.deepEqual(where.tabs, [where.id], 'only the id, with a time'); assert.ok(!/PRIVATE|pkcs8|"d":/.test(where.text), 'no key as text anywhere in storage')
        await go(page, '/contacts/'); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.equal(await page.getAttribute('#my-key [data-key]', 'data-key'), print, 'the same key on the next page')
        await page.reload(); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.equal(await page.getAttribute('#my-key [data-key]', 'data-key'), print, 'and after a reload')
        await go(page, '/login/'); await page.click('#sign-out'); await page.waitForSelector('#start', { timeout: M.WAIT })
        assert.equal(await page.evaluate(async id => (await indexedDB.databases()).some(d => d.name === `send.sgit.ai.keys.${id}`), where.id), false, 'its database is gone'); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.acct.tabs')), '{}')
        clean(v); await v.context.close()
    })
    test('two tabs and a clock set forward: an open tab keeps its keys however old; a new tab has no persona; a closed one is swept after 14 days (conductor; security round 235)', async () => {
        const v = await visitor(), { page } = v; await inAccount(page, 'tab'); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT })
        const id = await page.evaluate(() => JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab')).id), name = `send.sgit.ai.keys.${id}`
        const other = await v.context.newPage(); await go(other, '/keys/'); assert.equal(await other.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.tab')), null, 'a new tab, not a copy, has no persona')
        const sweepAt = async days => { await other.evaluate(([id, days]) => { const t = JSON.parse(localStorage.getItem('send.sgit.ai.acct.tabs')); t[id] = Date.now() - days * 86400e3; localStorage.setItem('send.sgit.ai.acct.tabs', JSON.stringify(t)) }, [id, days]); await go(other, '/keys/'); await other.waitForTimeout(500) }
        const there = () => other.evaluate(async name => (await indexedDB.databases()).some(d => d.name === name), name)
        await sweepAt(30); assert.equal(await there(), true, 'not seen for 30 days, but open: it holds its lock')
        await page.close(); await sweepAt(13); assert.equal(await there(), true, 'closed, 13 days: a reopened tab could still bring it back')
        await sweepAt(15);
        for (let i = 0; i < 20 && await there(); i++) await other.waitForTimeout(100); assert.equal(await there(), false, 'closed and 15 days: swept')
        assert.equal(await other.evaluate(id => id in JSON.parse(localStorage.getItem('send.sgit.ai.acct.tabs')), id), false); clean(v); await v.context.close()
    })
    test('a tab whose database is removed under its open page makes no new key: it says so on /login/ (security round 243)', async () => {
        const v = await visitor(), { page } = v; await inAccount(page, 'tab'); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT })
        const id = await page.evaluate(() => JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab')).id), other = await v.context.newPage(); await go(other, '/404.html')
        await Promise.all([page.waitForURL(/\/login\//, { timeout: M.WAIT }), other.evaluate(name => new Promise(ok => { const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = ok }), `send.sgit.ai.keys.${id}`)])
        await page.waitForSelector('#start', { timeout: M.WAIT }); assert.match(await page.innerText('#ended'), /removed in another page of it, so this page stopped/)
        assert.equal(await other.evaluate(async name => (await indexedDB.databases()).some(d => d.name === name), `send.sgit.ai.keys.${id}`), false, 'no new key was made in its place'); clean(v); await v.context.close()
    })
    test('a key for one exchange in a tab persona never leaves: not extractable, and not in its file (security round 243)', async () => {
        const v = await visitor(), { page } = v; await inAccount(page, 'tab'); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-key]', { timeout: M.WAIT })
        const once = await page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), { myKeys } = await import('/assets/app/keystore.js'); for (const k of await myKeys.list()) await myKeys.remove(k.fingerprint); const k = await (await import('/assets/app/swap.js')).mine(send, 'Made Up', true); return { print: k.fingerprint, out: await crypto.subtle.exportKey('pkcs8', k.privateKey).then(() => 'out', () => 'kept in') } })
        assert.equal(once.out, 'kept in'); await go(page, '/login/'); await page.waitForSelector('#take-file', { timeout: M.WAIT })
        const file = await M.saved(page, () => page.click('#take-file'), '#take-file-status'), body = String(file.body); assert.ok(!body.includes(once.print), 'not in the file'); clean(v); await v.context.close()
    })
    test('a tab whose persona was swept while it slept says so plainly, and nothing fails (security round 235, 7)', async () => {
        const v = await visitor(), { page } = v; await inAccount(page, 'tab'); await page.evaluate(() => localStorage.setItem('send.sgit.ai.acct.tabs', '{}'))
        await go(page, '/login/'); await page.waitForSelector('#start', { timeout: M.WAIT }); assert.match(await page.innerText('#ended'), /This tab's persona was removed after 14 days unused\./)
        await page.reload(); await page.waitForSelector('#start', { timeout: M.WAIT }); assert.equal(await page.locator('#ended').count(), 0, 'said once'); clean(v); await v.context.close()
    })
    test('two tabs, two personas: each bar names its own; sign out in one leaves the other tab, its persona and its key', async () => {
        const v = await visitor(), one = v.page; await inAccount(one); const a = await one.innerText('#mine')
        const two = await v.context.newPage(); await go(two, '/login/'); await says(two, '#mine', new RegExp(a)); await two.click('#sign-out'); await two.waitForSelector('#start', { timeout: M.WAIT }); await two.click('#start'); await two.waitForSelector('#mine', { timeout: M.WAIT })
        const b = await two.innerText('#mine'); assert.notEqual(a, b); await go(one, '/'); await go(two, '/'); assert.equal(await one.getAttribute('a.nl.sign', 'aria-label'), `You: ${a}`); assert.equal(await two.getAttribute('a.nl.sign', 'aria-label'), `You: ${b}`)
        await go(two, '/login/'); await two.click('#sign-out'); await two.waitForSelector('#identities', { timeout: M.WAIT }); assert.equal(await two.locator('[data-use]').count(), 2, 'both stay in this browser')
        await go(one, '/login/'); await says(one, '#mine', new RegExp(a)); await go(one, '/keys/'); await one.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); clean(v); await v.context.close()
    })
    test('a tab keeps its persona: tab 2 took the one used last; tab 1 signs out and starts another; tab 2, loaded again, has the first still (605)', async () => {
        const v = await visitor(), one = v.page; await inAccount(one); const a = await one.innerText('#mine')
        const two = await v.context.newPage(); await go(two, '/keys/'); await two.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.equal(await two.getAttribute('a.nl.sign', 'aria-label'), `You: ${a}`)
        await go(one, '/login/'); await one.click('#sign-out'); await one.waitForSelector('#identities', { timeout: M.WAIT }); await one.click('#start'); await one.waitForSelector('#mine', { timeout: M.WAIT })
        const b = await one.innerText('#mine'); assert.notEqual(a, b); assert.equal(await one.getAttribute('a.nl.sign', 'aria-label'), `You: ${b}`, 'the bar names it at once')
        await two.reload(); await two.waitForSelector('#my-key [data-key]', { timeout: M.WAIT }); assert.equal(await two.getAttribute('a.nl.sign', 'aria-label'), `You: ${a}`); await go(two, '/login/'); await says(two, '#mine', new RegExp(a)); clean(v); await v.context.close()
    })
})
