/* test_device.mjs: "Remove everything from this browser" on /keys/ (issue 71). Every place where Send keeps something is filled by using the
 * pages, and then looked at from outside: nothing may be left, in this tab and in another one.
 *
 *   node --test tests/test_device.mjs          The settings are those of browser.mjs: SEND_API, AXE, SHOTS */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, saved, look, go, toSend, says, origin, agents, lockSecret, api, keyFromBackup } from './browser.mjs'
import { oldLink } from './old-link.mjs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import * as M from './browser.mjs'
before(start, { timeout: WAIT }); after(end)

/** What the browser says itself, and not what our page says. */
async function stored(v) {
    // Only names matter. Reading the records with Playwright can hold the database open during removal.
    const { origins, cookies } = await v.context.storageState(), mine = origins.find(o => o.origin === origin) ?? { localStorage: [] }
    const more = await v.page.evaluate(async () => ({ session: Object.keys(sessionStorage), caches: await caches.keys(), dbs: (await indexedDB.databases()).map(d => d.name) }))
    return { local: mine.localStorage.map(x => x.name).sort(), cookies: cookies.length, ...more }
}
const NOTHING = { local: [], cookies: 0, session: [], caches: [], dbs: [] }
/** The server, the access key and a mark are put there once. browser.mjs would give them again to each page that has none, also to the tab that was just emptied, and then something is left indeed. */
async function person(options) {
    const v = await visitor({ server: false, ...options }); await go(v.page, '/404.html')
    await v.page.evaluate(([base, token]) => {
        localStorage.setItem('something.we.add.next.year', 'x'); localStorage.setItem('send.sgit.ai.endpoint', base)
        localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value: token, endpoint: base }] }))
    }, [api.base, api.token])
    return v
}
/** A browser that was used: a key, a file, a vault that was opened, a contact, a badge, the colours, another server, and a note. */
async function used() {
    const v = await person(), { page } = v
    await keyFromBackup(page); await page.waitForSelector('#copy-public-picture', { timeout: WAIT })          // a key outside of a persona, from its backup (#843 c)
    await toSend(page); await page.setInputFiles('#file', { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.click('#go'); await oldLink(page)
    await go(page, '/vaults/'); await page.fill('#new-name', 'Made up'); await page.click('#create'); await page.waitForSelector('#vault-box .link a', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#add-files', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') }); await page.click('#add'); await page.waitForFunction(() => /Saved/.test(document.querySelector('#progress').textContent), null, { timeout: WAIT })
    const read = await page.$eval('#vault-box .link a', a => new URL(a.href).hash); await go(page, '/open/' + read); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#files li button', { timeout: WAIT }); await saved(page, () => page.click('#files li button'))
    await toSend(page, '#' + agents[0].publicKey); await page.waitForSelector('#keep-button', { timeout: WAIT }); await page.click('#keep-button'); await page.waitForFunction(() => document.querySelector('#keep-them').classList.contains('hidden') || !document.querySelector('#keep-button')?.offsetParent, null, { timeout: WAIT })
    await page.evaluate(() => { localStorage.setItem('sgit.send.ui.theme', 'night'); localStorage.setItem('send.sgit.ai.credit', '{"v":1,"left":495,"list":[{"kind":"file","pence":5,"at":"2026-12-30"}]}'); sessionStorage.setItem('send.sgit.ai.contact', 'x') })
    await go(page, '/designs/'); await page.click('[data-designs="6"]'); await page.getByRole('button', { name: /Use this one/ }).click()          // the design of the home page
    return v
}

test('after it nothing is left, of all that a browser that was used has kept, and another tab is empty too', async () => {
    const v = await used(), { page } = v, was = await stored(v)
    for (const k of ['send.sgit.ai.keyring.v1', 'send.sgit.ai.badges', 'send.sgit.ai.credit', 'send.sgit.ai.endpoint', 'sgit.send.ui.theme', 'sgit.send.ui.design']) assert.ok(was.local.includes(k), k + ': ' + was.local); assert.deepEqual(was.dbs, ['send.sgit.ai.keys']); assert.equal(was.session.length, 1)
    const other = await v.context.newPage(); await toSend(other, '#' + agents[0].publicKey); await other.waitForSelector('#their-print', { timeout: WAIT }); await lockSecret(other, 'still on the screen'); await other.evaluate(() => sessionStorage.setItem('send.sgit.ai.pass-on', 'x'))
    await go(page, '/keys/'); await page.waitForSelector('#keys li', { timeout: WAIT }); await page.click('#remove-all'); await page.waitForSelector('#remove-yes', { timeout: WAIT })
    const asks = await page.innerText('#device-ask'); for (const w of [/Your own key\./, /2 keys of vaults/, /The list of 1 file that you sent/, /Your access key\. Without it you can send only what is free/, /design that you chose for the home page/, /1 contact\./, /badge/, /Nobody can bring it back/]) assert.match(asks, w); await look(page, 'device-asks')
    const ring = await saved(page, () => page.click('#save-ring')); assert.equal(JSON.parse(ring.body).entries.length, 4); assert.match(ring.name, /^send\.sgit\.ai-keys-/); assert.match(String((await saved(page, () => page.click('#save-contacts'))).body), /"send\.sgit\.ai contacts"/)
    assert.deepEqual((await stored(v)).local, was.local, 'nothing goes before the yes')
    await page.click('#remove-yes'); await page.waitForSelector('#removed', { timeout: WAIT }); assert.equal(await page.innerText('#removed h1'), 'Everything is removed', 'what the page found left: ' + await page.innerText('#removed')); await look(page, 'device-removed')
    await other.waitForURL(origin + '/', { timeout: WAIT }); await other.waitForLoadState('networkidle')
    assert.deepEqual(await stored(v), NOTHING); assert.deepEqual(await other.evaluate(() => Object.keys(sessionStorage)), [])
    for (const p of ['/', '/keys/', '/contacts/', '/vaults/']) { await go(page, p); await page.waitForLoadState('networkidle') }          // the pages start as for somebody new
    await go(page, '/'); assert.equal(new URL(page.url()).pathname, '/', 'the usual home page again')
    await go(page, '/keys/'); await page.waitForSelector('#make-key', { timeout: WAIT }); assert.match(await page.innerText('#kept'), /keeps no keys for you yet/); assert.deepEqual(v.faults.filter(f => !/status of 404/.test(f)), [])      // a new vault looks for parts that are not there yet
})
test('a browser that cannot say which databases it has, as Firefox before 126: what Messages keeps for each persona goes too', async () => {
    const v = await visitor(), { page } = v; await go(page, '/404.html')
    const got = await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'), all = indexedDB.databases.bind(indexedDB), names = async () => (await all()).map(d => d.name).filter(n => n.endsWith('.feedback')); for (const ends of ['never', 'tab']) { const a = A.start(ends, { name: 'Made-up' }); await new Promise(ok => { const r = indexedDB.open(`send.sgit.ai.keys.${a.id}.feedback`, 1); r.onsuccess = () => { r.result.close(); ok() } }) }
        const was = await names(); IDBFactory.prototype.databases = undefined; await (await import('/assets/app/device.js')).removeAll(); return { was: was.length, now: await names() } })
    assert.deepEqual(got, { was: 2, now: [] }); await v.context.close()
})
test('a damaged list of personas does not stop it: everything goes all the same', async () => {
    const v = await visitor(), { page } = v; await go(page, '/404.html')
    for (const damaged of ['{}', '[null]', 'null', 'not a list {']) assert.deepEqual(await page.evaluate(async damaged => { for (const k of ['send.sgit.ai.accts', 'send.sgit.ai.acct.tabs']) localStorage.setItem(k, damaged); localStorage.setItem('sgit.send.ui.theme', 'night'); await (await import('/assets/app/device.js')).removeAll(); return Object.keys(localStorage) }, damaged), [], damaged)
    await v.context.close()
})
test('a browser that cannot say which databases it has, as Firefox before 126: the keys and the files of each persona go too', async () => {
    const v = await visitor(), { page } = v; await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
    await page.evaluate(async () => { const [A, { browserPlace }] = await Promise.all([import('/assets/app/accounts.mjs'), import('/assets/app/place-browser.mjs')]); await browserPlace({ db: A.filesDb(A.current().id), sealed: () => true }).write(new Blob(['made up'])) }); await go(page, '/404.html')
    const got = await page.evaluate(async () => { const all = indexedDB.databases.bind(indexedDB), was = (await all()).map(d => d.name); IDBFactory.prototype.databases = undefined; await (await import('/assets/app/device.js')).removeAll(); return { was, now: (await all()).map(d => d.name) } })
    assert.ok(got.was.some(n => /\.files\./.test(n)) && got.was.some(n => /\.keys\./.test(n)), String(got.was)); assert.deepEqual(got.now, []); await v.context.close()
})
test('before everything goes, it says of a backup of the key only what this browser knows: none, saved, or perhaps in Google Drive; and that other personas go too', async () => {
    const words = JSON.parse(await readFile(path.join(M.ROOT, 'website/lang/pt/keys-device.json'), 'utf8')), text = async page => (await page.innerText('#device-ask')).replace(/\s+/g, ' '), NONE = 'This browser knows of no backup of your key. Without one it is gone for ever, and so is everything encrypted for it.', SAVED = 'A backup of your key was saved. This page cannot know if you still have it: look for it first.'
    const ask = async (page, lang = '') => { await go(page, `${lang}/keys/`); await page.waitForSelector('#my-key [data-backup]', { state: 'attached', timeout: WAIT }); await page.click('#remove-all'); await page.waitForSelector('#remove-yes', { timeout: WAIT }); return text(page) }
    for (const lang of ['', '/pt']) {
        const v = await visitor({ viewport: { width: 390, height: 664 }, ...lang && { locale: 'pt-PT' } }), { page } = v, t = x => lang ? words[x] : x; await go(page, `${lang}/login/`); await page.click('#start', { timeout: WAIT }); await page.waitForSelector('#mine', { timeout: WAIT })
        let said = await ask(page, lang); assert.ok(said.includes(t(NONE)), said); assert.ok(!said.includes(t(SAVED)), 'nobody saved one'); await look(page, `device-no-backup${lang.replace('/', '-')}`)
        await page.click('#backup-save'); await page.waitForSelector('#take-file', { timeout: WAIT }); await saved(page, () => page.click('#take-file'), '#take-file-status'); await page.waitForFunction(async () => { const { keysIn } = await import('/assets/app/identity-store.mjs'), A = await import('/assets/app/accounts.mjs'); return (await keysIn(A.current().keys)).every(k => k.filed) }, null, { timeout: WAIT })
        said = await ask(page, lang); assert.ok(said.includes(t(SAVED)), said); assert.equal(await page.locator('#backup-none').count(), 0, 'a file was saved')
        await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'), { myKeys } = await import('/assets/app/keystore.js'); for (const { filed: _, ...k } of await myKeys.list()) await myKeys.put(k); A.setDrive(A.current().id, { fileId: 'made-up', revision: '1' }) })
        said = await ask(page, lang); assert.ok(said.includes(t(NONE)), said); assert.equal(await page.getAttribute('#backup-drive a', 'href'), `${lang}/login/drive/`, 'it does not know, and asks')
        await go(page, `${lang}/login/?new`); await page.click('#start', { timeout: WAIT }); await page.waitForSelector('#mine', { timeout: WAIT }); said = await ask(page, lang); assert.ok(said.includes(t('{} more persona.').replace('{}', '1')), said)
        assert.deepEqual(v.faults, []); await v.context.close()
    }
    const v = await person(), { page } = v; await keyFromBackup(page); let said = await ask(page); assert.ok(said.includes(SAVED), 'a key that came from its backup: ' + said)
    await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); for (const k of await myKeys.list()) await myKeys.put({ ...k, backup: false }) })
    said = await ask(page); assert.ok(said.includes(NONE) && said.includes('This key cannot get a backup any more.'), said); assert.equal(await page.locator('#backup-save').count(), 0, 'outside a persona there is no file to save')
    await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); for (const { backup: _, ...k } of await myKeys.list()) await myKeys.put(k) }); said = await ask(page); assert.ok(said.includes(NONE) && !said.includes(SAVED), 'an old key that says nothing of a backup: ' + said); await v.context.close()
})
test('on a phone: it asks, "Keep it" keeps all of it, and two presses remove it', async () => {
    const v = await person({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'dark' }), { page } = v; await go(page, '/keys/'); await page.tap('#remove-all'); await page.waitForSelector('#remove-no', { timeout: WAIT }); await look(page, 'device-phone')
    await page.tap('#remove-no'); assert.equal(await page.locator('#device-ask > *').count(), 0); assert.ok((await stored(v)).local.includes('send.sgit.ai.keyring.v1')); assert.equal(await page.evaluate(() => document.activeElement.id), 'remove-all')
    await page.tap('#remove-all'); await page.tap('#remove-yes'); await page.waitForSelector('#removed', { timeout: WAIT }); assert.deepEqual(await stored(v), NOTHING); assert.deepEqual(v.faults, [])
    // a part of the page that is still busy asks for the keys after that: it gets none, and makes no new place for them
    assert.deepEqual(await page.evaluate(async () => { const { myKeys, contacts } = await import('/assets/app/keystore.js'); return Promise.all([myKeys, contacts].map(p => Promise.race([p.list().then(() => 'a list', e => e.code), new Promise(ok => setTimeout(ok, 500, 'nothing'))]))) }), ['nothing', 'nothing']); assert.deepEqual(await stored(v), NOTHING)
})
test('a part of the page that comes late asks for the keys when everything is removed already: it gets none, makes no place for them, and is no fault of the page', async () => {
    const v = await visitor(), { page } = v; await go(page, '/keys/'); await page.click('#make-key'); await page.waitForSelector('#file-offer summary', { timeout: WAIT }); await page.getByRole('button', { name: 'Delete this key' }).click(); await page.waitForTimeout(500); await page.click('#remove-all'); await page.waitForSelector('#remove-yes', { timeout: WAIT }); await page.click('#remove-yes'); await page.waitForSelector('#removed', { timeout: WAIT })
    await page.evaluate(() => { import('/assets/app/keystore.js').then(({ myKeys, contacts }) => { myKeys.list(); contacts.list() }) })          // nobody waits for the answer, as with swap.js on a busy machine (30 December 2026)
    await page.waitForTimeout(1000); assert.deepEqual(v.faults, []); assert.deepEqual(await stored(v), NOTHING); await v.context.close()
})
test('everything is removed while a first key is still being made: no key, no fault, and no other tab waits for the page that says it', async () => {
    for (const persona of [true, false]) {
        const v = await visitor(), { page } = v; await go(page, '/keys/'); if (persona) { await page.click('#make-key'); await page.waitForSelector('#file-offer summary', { timeout: WAIT }) }
        await page.evaluate(async () => { const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(), { firstKey } = await import('/assets/app/mykey.js'), wait = new Promise(ok => { globalThis.goOn = ok }); firstKey({ ...send, keys: { ...send.keys, makeKeyPair: async () => { await wait; return send.keys.makeKeyPair() } } }) })
        await page.click('#remove-all'); await page.click('#remove-yes', { timeout: WAIT }); await page.waitForSelector('#removed', { timeout: WAIT }); await page.evaluate(() => globalThis.goOn()); await page.waitForTimeout(1500)
        assert.deepEqual(v.faults, []); assert.deepEqual(await stored(v), NOTHING); assert.deepEqual(await page.evaluate(async () => (await navigator.locks.query()).held.map(l => l.name)), [], 'no lock is held'); await v.context.close()
    }
})
test('when the browser does not let go of something, the page says what is left, and does not say that it is done', async () => {
    const v = await visitor({ token: true }), { page } = v; await v.context.addInitScript(() => { Storage.prototype.clear = () => { throw new DOMException('', 'SecurityError') } }); await go(page, '/keys/'); await page.click('#remove-all'); await page.click('#remove-yes'); await page.waitForSelector('#removed', { timeout: WAIT })
    assert.equal(await page.innerText('#removed h1'), 'Something is left'); assert.match(await page.innerText('#removed'), /localStorage: send\.sgit\.ai\.keyring\.v1/)
})
test('nothing was kept: it says so, and offers nothing to remove', async () => {
    const v = await visitor(), { page } = v; await go(page, '/keys/'); await page.waitForSelector('#make-key', { timeout: WAIT }); await page.evaluate(async () => { localStorage.clear(); sessionStorage.clear(); for (const d of await indexedDB.databases()) await new Promise(ok => { const r = indexedDB.deleteDatabase(d.name); r.onsuccess = r.onerror = ok }) })
    await page.click('#remove-all'); await says(page, '#device-ask', /There is nothing to remove/); assert.equal(await page.locator('#remove-yes').count(), 0)
})

test('the pause of the counting goes too, and the list says so (Issues__Send #206)', async () => {
    const v = await visitor({ token: true }), { page } = v
    await go(page, '/keys/'); await page.evaluate(() => localStorage.setItem('sg.obs.off', '1'))
    await page.click('#remove-all'); await page.waitForSelector('#remove-yes', { timeout: WAIT })
    assert.match(await page.innerText('#device-ask'), /The pause of the counting\. Pages count again/)
    await page.click('#remove-yes'); await page.waitForSelector('#removed', { timeout: WAIT })
    assert.equal(await page.evaluate(() => localStorage.getItem('sg.obs.off')), null)
})

test('on a slow connection a button waits until the page is ready, and no press is lost', async () => {
    const v = await visitor({ token: true }), { page } = v; let slow; await v.context.route(/send-api\.js/, async r => { await slow; return r.fallback() })
    for (const [at, buttons] of [['/vaults/', ['#create']], ['/settings/', ['#settings-form [type=submit] >> nth=0', '#server-part [type=submit]']], ['/contacts/', ['#team-choose', '#import']]]) {
        let let_go; slow = new Promise(ok => { let_go = ok }); await go(page, at)
        for (const b of buttons) assert.equal(await page.locator(b).isDisabled(), true, at + b + ' before')
        let_go(); await page.waitForFunction(s => [...document.querySelectorAll(s)].every(b => !b.disabled), buttons.map(b => b.replace(/ >> .*/, '')).join(), { timeout: WAIT })
    }
    slow = new Promise(ok => setTimeout(ok, 1500)); await go(page, '/vaults/'); await page.fill('#new-name', 'Made up early'); await page.click('#create'); await page.waitForSelector('#vault-box .link a', { state: 'attached', timeout: WAIT }); assert.match(await page.innerText('#vault-list'), /Made up early/)
})
