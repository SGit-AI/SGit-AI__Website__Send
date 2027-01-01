/* test_login_keys.mjs: on /login/ a persona and its key are kept together, however one comes to it: Start twice on one page, a persona deleted between, a wrong
 * file first, a write that fails, a browser that is full, a list that cannot be read. After each: the key is in the store of the persona of this tab, and
 * no other store holds one. And what Keys says before everything goes. Every name is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_login_keys.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
import { pt } from './lang.mjs'
const { visitor, go, says, saved, WAIT } = M
before(M.start); after(M.end)

const OLD = 'send.sgit.ai.keys', ready = page => page.waitForSelector('#mine', { timeout: WAIT }), clean = v => assert.deepEqual(v.faults, [])
const accounts = page => page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts') ?? '[]'))
/** Every store of keys of this browser with the prints in it, and the persona of this tab. Read past the code of the page. */
const stores = page => page.evaluate(async () => {
    const all = {}; for (const { name } of await indexedDB.databases()) if (/^send\.sgit\.ai\.keys(\.[\w-]{22})?$/.test(name)) all[name] = await new Promise(ok => { const r = indexedDB.open(name); r.onerror = () => ok(null); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains('mine')) { d.close(); return ok([]) } const q = d.transaction('mine').objectStore('mine').getAllKeys(); q.onsuccess = () => { d.close(); ok(q.result) } } })
    return { all, here: JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab') ?? 'null')?.id ?? sessionStorage.getItem('send.sgit.ai.acct.chosen') }
})
/** The persona of this tab has its one key, in its own store; no other store holds a key, and no store is left of a persona that went. Gives its print. */
async function whole(page, what) {
    await page.waitForFunction(async () => (await indexedDB.databases()).filter(d => /^send\.sgit\.ai\.keys\.[\w-]{22}$/.test(d.name)).length <= 1, null, { timeout: WAIT }).catch(() => {})          // a store that is being deleted needs a moment
    const { all, here } = await stores(page), mine = `${OLD}.${here}`; assert.ok(here, `${what}: a persona`); assert.equal(all[mine]?.length, 1, `${what}: its key is in its store: ${JSON.stringify({ all, here })}`)
    assert.deepEqual(Object.entries(all).filter(([n, k]) => n !== mine && (n !== OLD || k.length)), [], `${what}: no key anywhere else`); return all[mine][0]
}
const inFile = async (page, button = '#take-file') => { const { body } = await saved(page, () => page.click(button)), text = String(body); return JSON.parse(text.slice(text.indexOf('\n{') + 1)).keys.map(k => k.fingerprint) }
const fresh = async (at = '/login/?new', more) => { const v = await visitor(more); await go(v.page, at); await v.page.waitForSelector('#start', { timeout: WAIT }); return v }
const asTest = v => v.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } })
/** A key from before personas, in the old store; with sent: that many files in the old list. */
const keyBefore = (page, { sent = 0, extractable = false } = {}) => page.evaluate(async ([sent, extractable]) => {
    const send = await (await import('/assets/app/api.js')).loadApi(), pair = await send.keys.makeKeyPair(), k = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable })
    const entry = { fingerprint: k.fingerprint, privateKey: k.privateKey, publicText: await send.keys.publicKeyText(k.publicKey), created: new Date().toISOString(), backup: false, name: 'Elsa' }
    await new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys', 2); r.onupgradeneeded = () => { for (const s of ['mine', 'contacts']) r.result.createObjectStore(s, { keyPath: 'fingerprint' }) }; r.onerror = no; r.onsuccess = () => { const t = r.result.transaction('mine', 'readwrite'); t.objectStore('mine').put(entry); t.oncomplete = () => { r.result.close(); ok() } } })
    if (sent) localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: Array.from({ length: sent }, (_, i) => ({ id: 'old' + i, kind: 'send-transfer', label: `made-up file ${i}.txt`, value: `old${i}/key`, endpoint: 'https://send.sgraph.ai', transferId: 'old' + i, created: new Date().toISOString() })) }))
    return k.fingerprint
}, [sent, extractable])
const progress = (page, re) => page.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector('#progress')?.textContent ?? ''), [re.source, re.flags], { timeout: WAIT })

describe('a persona on /login/ and its key', { concurrency: 2 }, () => {
    test('Start, delete it, Start again on the same page: the second one has its key, and the file that is saved holds it; for a persona that stays and for one of this tab', async () => {
        for (const ends of ['never', 'tab']) {
            const v = await fresh(), { page } = v, press = async () => { if (ends === 'tab') { await page.click('#how-long summary'); await page.check('input[name=ends][value=tab]') } await page.click('#start'); await ready(page) }
            await press(); const one = await whole(page, 'the first'); await page.click('#remove'); await page.click('#end-now'); await progress(page, /^Deleted\./); await page.waitForTimeout(500); assert.equal(await page.locator('#ended').count(), 0, 'this page deleted it, and no other')
            await press(); const two = await whole(page, `the second, ${ends}`); assert.notEqual(one, two); assert.deepEqual(await inFile(page), [two], 'the file'); await progress(page, /Your persona is ready/); assert.match(await page.innerText('#take-file-status'), /^Saved\./)
            await go(page, '/login/'); await ready(page); assert.equal(await whole(page, 'after a load'), two); clean(v); await v.context.close()
        }
    })

    test('two presses at once make one persona, from Start and from the page that shows who one would be', async () => {
        const v = await fresh(), { page } = v; await page.evaluate(() => { const b = document.querySelector('#start'); b.click(); b.click() }); await ready(page); assert.equal((await accounts(page)).length, 1); await whole(page, 'Start'); clean(v); await v.context.close()
        const w = await visitor(); await asTest(w); await go(w.page, '/login/'); await w.page.waitForSelector('#keep-it', { timeout: WAIT }); await w.page.evaluate(() => { const all = [...document.querySelectorAll('#preview button')].filter(b => b.textContent === document.querySelector('#keep-it').textContent); if (all.length < 2) throw Error('one button'); for (const b of [...all, document.querySelector('#preview-keep-name')]) b.click() })
        await ready(w.page); await w.page.waitForTimeout(1500); assert.equal((await accounts(w.page)).length, 1); await whole(w.page, 'Keep this one'); clean(w); await w.context.close()
    })

    test('a wrong file first, then Start: the key goes into the persona and can leave with it', async () => {
        const v = await fresh(), { page } = v; await page.click('#from-file summary'); await page.setInputFiles('#from-file-input', { name: 'wrong.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await says(page, '#from-file-says', /not a file of a persona/)
        await page.click('#start'); await ready(page); const k = await whole(page, 'after a wrong file'); assert.deepEqual(await inFile(page), [k])
        await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); clean(v); await v.context.close()
    })

    test('a persona from its file, then another with Start on the page of the ways in: each has its own key', async () => {
        const a = await fresh(); await a.page.click('#start'); await ready(a.page); const { body } = await saved(a.page, () => a.page.click('#take-file')); await a.context.close()
        const v = await fresh(), { page } = v; await page.click('#from-file summary'); await page.setInputFiles('#from-file-input', { name: 'mine.txt', mimeType: 'text/plain', buffer: body }); await ready(page); await whole(page, 'from its file'); await page.click('#remove'); await page.click('#end-now'); await progress(page, /^Deleted\./)
        await page.click('#start'); await ready(page); const k = await whole(page, 'Start after it'); assert.deepEqual(await inFile(page), [k]); clean(v); await v.context.close()
    })

    test('the key cannot be written once, then Start again: no half persona stays, and the next one is whole', async () => {
        for (const how of ['full', 'aborted']) {
            const v = await fresh(), { page } = v; await page.evaluate(how => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name !== 'mine') return put.apply(this, a); IDBObjectStore.prototype.put = put; if (how === 'full') throw new DOMException('no', 'QuotaExceededError'); const r = put.apply(this, a); this.transaction.abort(); return r } }, how)
            await page.click('#start'); await page.waitForFunction(() => document.querySelector('#progress').textContent.trim() && !document.querySelector('#start').disabled, null, { timeout: WAIT }); assert.deepEqual(await accounts(page), [])
            await page.click('#start'); await ready(page); const k = await whole(page, how); assert.deepEqual(await inFile(page), [k]); clean(v); await v.context.close()
        }
    })

    test('a browser with no room for the old list: the key from before comes in and is not lost, the page says what stayed, no page of Send stops, and the list comes in when there is room', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html'); const old = await keyBefore(page, { sent: 400 }); await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT })
        await page.evaluate(() => { let n = 5300000; for (let i = 0; n >= 1 && i < 400; i++) try { localStorage.setItem('made-up.' + i, 'x'.repeat(n)) } catch { n = Math.floor(n / 2) } const k = ['made-up.0', 'made-up.1'].find(k => localStorage.getItem(k)); localStorage.setItem(k, localStorage.getItem(k).slice(20000)) })
        await page.click('#bring-in'); await progress(page, /no room to bring in everything from before/); await ready(page); assert.equal(await whole(page, 'nearly full'), old); assert.equal((await accounts(page)).length, 1)
        for (const at of ['/login/', '/keys/']) { await go(page, at); await page.waitForSelector(at === '/login/' ? '#mine' : `[data-backup="${old}"]`, { state: 'attached', timeout: WAIT }); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.length), 400, 'the list is still where it was') }
        await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('made-up.')) localStorage.removeItem(k) }); await go(page, '/login/'); await ready(page); await says(page, '#h-sent ~ .login-count', /^400$/); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1')), null); assert.equal(await whole(page, 'with room'), old); clean(v); await v.context.close()
    })

    test('the list cannot be read back after the key from before came in: the persona stays, with the only copy of that key', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html'); const old = await keyBefore(page, { sent: 3 }); await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT })
        await page.evaluate(() => { const get = Storage.prototype.getItem, set = Storage.prototype.setItem; let wrote = false; Storage.prototype.setItem = function (k, v) { if (/^send\.sgit\.ai\.acct\..+\/send\.sgit\.ai\.keyring\.v1$/.test(k)) wrote = true; return set.call(this, k, v) }; Storage.prototype.getItem = function (k) { if (wrote && k.endsWith('/send.sgit.ai.keyring.v1')) { wrote = false; Storage.prototype.getItem = get; return null } return get.call(this, k) } })
        await page.click('#bring-in'); await progress(page, /could not be read back/); await ready(page); assert.equal(await whole(page, 'after the fault'), old); assert.equal((await accounts(page)).length, 1)
        await go(page, '/login/'); await ready(page); await says(page, '#h-sent ~ .login-count', /^3$/); assert.equal(await whole(page, 'after a load'), old); clean(v); await v.context.close()
    })

    test('the code of Send does not load at Bring them in: no persona without a key stays, and the key from before is where it was', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html'); const old = await keyBefore(page); await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT }); await page.route('**/send-api.js', r => r.abort())
        await page.click('#bring-in'); await page.waitForFunction(() => document.querySelector('#progress').textContent.trim(), null, { timeout: WAIT }); await page.waitForSelector('#welcome-back', { timeout: WAIT }); assert.deepEqual(await accounts(page), []); assert.deepEqual((await stores(page)).all[OLD], [old]); v.faults.length = 0; await v.context.close()
    })

    test('a list of personas that is there and cannot be read is never written over: the page says so, in English and Portuguese, and a persona of this tab still works', async () => {
        for (const lang of ['', '/pt']) for (const bad of ['[{"id":"made-up', '{"id":1}']) {
            const v = await visitor(lang ? { locale: 'pt-PT' } : {}), { page } = v, t = s => lang ? pt(s) : s; await go(page, '/404.html'); await page.evaluate(bad => localStorage.setItem('send.sgit.ai.accts', bad), bad); await go(page, `${lang}/login/`); await page.waitForSelector('#start', { timeout: WAIT })
            const list = () => page.evaluate(() => localStorage.getItem('send.sgit.ai.accts')); await page.waitForFunction(s => document.querySelector('#list-unreadable')?.textContent.trim() === s, t('The list of the personas in this browser cannot be read, so no new one that stays can be made: it would take the place of the list. Nothing was changed. Do not clear this browser: the keys can still be in it. Until then, a persona that ends with this tab works.'), { timeout: WAIT })
            await page.click('#start'); await page.waitForFunction(s => document.querySelector('#progress').textContent.trim() === s, t('The list of the personas in this browser cannot be read, so nothing was changed.'), { timeout: WAIT }); assert.equal(await list(), bad); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.acct.here')), null)
            await page.click('#how-long summary'); await page.check('input[name=ends][value=tab]'); await page.click('#start'); await ready(page); await whole(page, 'of this tab'); await page.click('#remove'); await page.click('#end-now'); await page.waitForSelector('#start', { timeout: WAIT }); assert.equal(await list(), bad, 'as it was'); clean(v); await v.context.close()
        }
    })

    test('no file is called saved when it has no key: a persona without one gets it first, and one whose only key is from before is told', async () => {
        const v = await fresh(), { page } = v; await page.click('#start'); await ready(page); await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'), I = await import('/assets/app/identity-store.mjs'), d = await I.db(A.current().keys), t = d.transaction('mine', 'readwrite'); t.objectStore('mine').clear(); await I.done(t); d.close(); A.current().storage.setItem(A.SAVED_AT, new Date().toISOString()) })          // as v0.2.85 left some, with a file that holds no key
        for (const at of ['/login/', '/keys/', '/login/']) { await go(page, at); if (at === '/keys/') await page.waitForSelector('#my-key [data-backup]', { state: 'attached', timeout: WAIT }); else { await ready(page); assert.equal(await page.innerText('#take-again'), 'The file that you saved from here does not hold the key of this persona. Save it once more, and keep the new one.') } }          // before its key is there, and after Keys made one
        const held = await inFile(page), k = await whole(page, 'healed'); assert.deepEqual(held, [k]); assert.match(await page.innerText('#take-file-status'), /^Saved\./); await page.waitForTimeout(300); await go(page, '/login/'); await ready(page); assert.equal(await page.locator('#take-again').count(), 0, 'the new file holds it'); clean(v); await v.context.close()
        const w = await visitor(); await go(w.page, '/404.html'); await keyBefore(w.page); await go(w.page, '/login/'); await w.page.click('#bring-in', { timeout: WAIT }); await ready(w.page); assert.deepEqual(await inFile(w.page), []); await says(w.page, '#take-file-status', /^This file has no key in it/); assert.equal(await w.page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); return A.current().storage.getItem(A.SAVED_AT) }), null); clean(w); await w.context.close()
    })

    test('before everything goes, Keys offers the backup that can still be made, and names the personas of other tabs', async () => {
        const v = await visitor(), { page } = v, ask = async () => { await page.click('#remove-all'); await page.waitForSelector('#remove-yes', { timeout: WAIT }); return (await page.innerText('#device-ask')).replace(/\s+/g, ' ') }, NEVER = 'This key cannot get a backup any more.'
        await go(page, '/404.html'); await page.evaluate(() => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'made-up', kind: 'send-transfer' }] }))); await go(page, '/keys/'); await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#backup-offer', { timeout: WAIT })
        let said = await ask(); assert.ok(!said.includes(NEVER) && said.includes('Save a backup of this key first. That works only now, from this tab.'), said); await page.click('#backup-now'); assert.equal(await page.evaluate(() => document.activeElement.id), 'save-backup'); assert.ok(await page.isVisible('#backup-words'))
        await go(page, '/keys/'); await page.waitForSelector('#my-key [data-backup]', { state: 'attached', timeout: WAIT }); said = await ask(); assert.ok(said.includes(NEVER), 'after a load it cannot: ' + said)
        const tab = await v.context.newPage(); await go(tab, '/login/?new'); await tab.click('#how-long summary'); await tab.check('input[name=ends][value=tab]'); await tab.click('#start'); await ready(tab); await go(page, '/keys/'); await page.waitForSelector('#my-key [data-backup]', { state: 'attached', timeout: WAIT }); said = await ask(); assert.ok(said.includes('One persona of another tab. With their keys and contacts'), said); clean(v); await v.context.close()
        const w = await visitor(); await go(w.page, '/404.html'); await keyBefore(w.page, { extractable: true }); await go(w.page, '/keys/'); await w.page.waitForSelector('#my-key [data-backup]', { state: 'attached', timeout: WAIT }); await w.page.click('#remove-all'); await w.page.click('#backup-older', { timeout: WAIT }); await w.page.waitForSelector('#before-file-offer', { timeout: WAIT }); clean(w); await w.context.close()
    })
})
