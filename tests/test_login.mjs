/* test_login.mjs: /login/ and the accounts of just this browser (Issues__Send #507, step 2). Three ends (removed, a day, the tab), each takes only
 * what was made in the account; what this browser kept before stays until it is brought in, and bringing it in moves it. A page whose account
 * cannot load stops. At 390 and 320 pixels, scrolled, and with the keyboard. Every name is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_login.mjs         AXE=<axe-core> adds the accessibility check, SHOTS=<folder> keeps pictures */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import * as M from './browser.mjs'
import { pt } from './lang.mjs'
const { visitor, go, says, look, WAIT } = M
before(M.start); after(M.end)

const RING = 'send.sgit.ai.keyring.v1', clean = v => assert.deepEqual(v.faults, [])
const entry = (id, label) => ({ id, kind: 'send-transfer', label, value: `${id}/key`, endpoint: 'https://send.sgraph.ai', transferId: id, created: new Date().toISOString() })
const accounts = page => page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts') ?? '[]'))
const keysOf = page => page.evaluate(() => Object.keys(localStorage).sort())
/** What this browser kept before accounts: a file sent, and a contact in the store of keystore.js. */
async function before_(page) {
    await page.evaluate(async e => {
        localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [e] }))
        await new Promise(ok => { const r = indexedDB.open('send.sgit.ai.keys', 2); r.onupgradeneeded = () => { for (const s of ['mine', 'contacts']) r.result.createObjectStore(s, { keyPath: 'fingerprint' }) }; r.onsuccess = () => { const t = r.result.transaction('contacts', 'readwrite'); t.objectStore('contacts').put({ fingerprint: 'sha256:00112233aabbccdd', publicText: 'to.madeup-public-key', name: 'Jo Example', from: 'made up', created: new Date().toISOString(), compared: false }); t.oncomplete = () => { r.result.close(); ok() } } })
    }, entry('old', 'from-before.txt'))
}
const contactsIn = (page, name) => page.evaluate(name => new Promise(ok => { const r = indexedDB.open(name); r.onupgradeneeded = () => r.transaction.abort(); r.onerror = () => ok(null); r.onsuccess = () => { if (!r.result.objectStoreNames.contains('contacts')) { r.result.close(); return ok([]) } const q = r.result.transaction('contacts').objectStore('contacts').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map(c => c.name)) } } }), name)

describe('Your Send: accounts of just this browser', () => {
    for (const [at, lang] of [['/login/', 'en'], ['/pt/login/', 'pt']]) test(`the page of Google Drive sends people to a heading that is on the first page, by its words: ${lang}`, async () => {
        const v = await visitor(), { page } = v; await go(page, at); await page.waitForFunction(pt => document.querySelector('#way-google')?.textContent && (!pt || !/Keep it/.test(document.querySelector('#way-google').textContent)), lang === 'pt'); const heading = await page.innerText('#way-google')
        const code = await readFile(new URL('../website/assets/app/login-drive.js', import.meta.url), 'utf8'), { TO_DRIVE } = await page.evaluate(async () => ({ TO_DRIVE: (await import('/assets/app/identity-store.mjs')).TO_DRIVE }))
        const said = /said: `(Kept in your Google Drive too\.[^`]*)`/.exec(code)[1].replace('${TO_DRIVE}', TO_DRIVE), there = lang === 'en' ? said : JSON.parse(await readFile(new URL('../website/lang/pt/login-drive.json', import.meta.url), 'utf8'))[said]
        assert.equal(/"([^"]+)"/.exec(there)?.[1], heading); clean(v)
    })
    test('an empty browser: two ways in; three ends to choose; one press makes the persona with a made-up name; kept under its own names; nothing is sent', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/login/'); await says(page, '#login', /Keep it in this browser/)
        assert.deepEqual(await page.locator('.login-ways h2').allInnerTexts(), ['Keep it in this browser', 'Keep it in my Google Drive']); await page.waitForSelector('a#from-drive'); assert.equal(await page.getAttribute('#from-drive', 'href'), '/login/drive/?new'); assert.equal(await page.locator('#google').count(), 0, 'for everybody since v0.2.53')
        assert.deepEqual(await page.locator('input[name=ends]').evaluateAll(l => l.map(i => [i.value, i.checked])), [['never', true], ['day', false], ['tab', false]])
        assert.match(await page.textContent('#ends-says'), /only what was made in the persona goes\. What this browser kept before stays/); assert.doesNotMatch(await page.innerText('#login'), /somebody else/)
        assert.equal(await page.innerText('#leaves-says'), 'Your key is kept in this browser in a form that can be copied out, so that your persona can move to another browser as a file. Whoever has such a file is you: they can read what was sent to you and sign as you.')          // security's words, where an identity is made (605)
        assert.equal(await page.locator('#what-can-go-wrong[open]').count(), 0, 'the risks wait behind one summary'); await page.click('#what-can-go-wrong summary')
        const risks = await page.innerText('#what-can-go-wrong'); for (const r of [/bad browser extension/, /delete it if others use this browser/, /Google can read it/, /loses it, for good/, /nothing can switch it off/]) assert.match(risks, r)
        await look(page, 'login-ways-390'); await page.click('#start'); await says(page, '#progress', /Your persona is ready/)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'mine'); assert.match(await page.innerText('#line'), /^In this browser, until you remove it\. Made on /)
        assert.equal(await page.getAttribute('#send-first', 'href'), '/send/'); assert.deepEqual(await page.locator('.login-area h3').allInnerTexts(), ['People', 'Sent', 'Keys', 'Where this is kept', 'Google Drive'])
        const [a] = await accounts(page); assert.equal(a.ends, 'never'); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.acct.here')), a.id)
        assert.match(a.name, /^\S+ \S+$/, 'a made-up name'); assert.equal(await page.innerText('#mine'), a.name); assert.equal(await page.inputValue('#identity-name'), a.name)          // #605
        assert.equal(await page.innerText('#sign-out-says'), 'Signing out keeps this persona in this browser: anyone who uses this browser can choose it again. To remove it, use Delete this persona.'); assert.doesNotMatch(await page.innerText('#login'), /eight words|recovery code|passkey/i)
        await page.reload(); await says(page, '#mine', new RegExp(a.name)); await page.click('#stays summary'); assert.match(await page.innerText('#safari'), /seven days/)
        assert.deepEqual(v.sent.filter(s => !s.split(' ')[1].startsWith(M.origin)), [], 'nothing went anywhere'); await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await look(page, 'login-area-390-scrolled'); clean(v); await v.context.close()
    })
    test('done when: in an account a file is sent, it is in the area and in What you sent, and kept under the account\'s names only', async () => {
        const v = await visitor({ token: true }), { page } = v; await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT })          // a key of a vault from before, and no persona: "Welcome back" (#843)
        await page.click('#bring-in'); await says(page, '#progress', /Brought in/)          // the access key of this browser, into the account
        await M.toSend(page); await page.setInputFiles('#file', { name: 'made-up plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.click('#go'); await page.waitForSelector('#sent-note', { timeout: WAIT })
        await go(page, '/login/'); await says(page, '#last', /made-up plan\.txt/); await go(page, '/sent/'); await says(page, '#sent', /made-up plan\.txt/); assert.match(await page.innerText('.sg-lead'), /^The files that you sent from this persona\./)
        const [a] = await accounts(page), kept = await page.evaluate(id => [localStorage.getItem('send.sgit.ai.keyring.v1'), localStorage.getItem(`send.sgit.ai.acct.${id}/send.sgit.ai.keyring.v1`)], a.id)
        assert.ok(!kept[0] || !kept[0].includes('made-up plan'), 'not in the storage of this browser from before'); assert.match(kept[1], /made-up plan\.txt/); clean(v); await v.context.close()
    })
    test('a day: after it, also when the browser was closed over it, the first page shows nothing of it; what was there before is untouched', async () => {
        const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v; await go(page, '/login/'); await page.waitForSelector('#start'); await before_(page)
        await page.click('#how-long summary'); await page.focus('input[name=ends][value=never]'); await page.keyboard.press('ArrowDown'); assert.equal(await page.isChecked('input[name=ends][value=day]'), true)
        await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'start', 'Start stands above how long it stays'); await page.keyboard.press('Enter')
        await says(page, '#line', /^In this browser, until \d+ \w+ 20\d\d, \d\d:\d\d\./); assert.equal(await page.locator('#bring').count(), 0, 'a day account takes nothing in')
        const [a] = await accounts(page)
        await page.evaluate(([id, e]) => { localStorage.setItem(`send.sgit.ai.acct.${id}/send.sgit.ai.keyring.v1`, JSON.stringify({ version: 1, entries: [e] })); const l = JSON.parse(localStorage.getItem('send.sgit.ai.accts')); l[0].until = new Date(Date.now() - 1000).toISOString(); localStorage.setItem('send.sgit.ai.accts', JSON.stringify(l)) }, [a.id, entry('mine', 'made-in-the-day.txt')])
        await page.close(); const next = await v.context.newPage(); await go(next, '/sent/'); await says(next, '#sent', /from-before\.txt/)
        assert.doesNotMatch(await next.innerText('main'), /made-in-the-day/, '/sent/ ended it before it read anything'); assert.equal((await keysOf(next)).some(k => k.includes(a.id)), false)
        assert.deepEqual(await contactsIn(next, 'send.sgit.ai.keys'), ['Jo Example'], 'the contacts from before are untouched')
        await go(next, '/login/'); await says(next, '#ended', /ended on .*, as you chose\. What was made in it is gone\. What this browser kept before stays/)
        await look(next, 'login-ended-320'); clean(v); await v.context.close()
    })
    test('a tab: only in its tab, another tab does not see it, nothing of it in the storage of the browser; closing the tab ends it', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.click('#how-long summary'); await page.check('input[name=ends][value=tab]'); await page.click('#start'); await says(page, '#line', /until you close this tab/)
        const id = await page.evaluate(() => JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab')).id)
        await page.evaluate(id => sessionStorage.setItem(`send.sgit.ai.acct.${id}/send.sgit.ai.keyring.v1`, '{"version":1,"entries":[]}'), id)
        assert.equal((await keysOf(page)).some(k => k.includes(id)), false, 'nothing of it in localStorage')
        const other = await v.context.newPage(); await go(other, '/login/'); await says(other, '#login', /Keep it in this browser/); await other.close()
        await page.close(); const back = await v.context.newPage(); await go(back, '/login/'); await says(back, '#login', /Keep it in this browser/); clean(v); await v.context.close()
    })
    test('bring it in: asked once, for an account until removed; it moves, and the old place holds nothing of it; ending it takes only the account', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.waitForSelector('#start'); await before_(page)
        await page.click('#start'); await says(page, '#bring', /Bring in what this browser has\?/); assert.match(await page.innerText('#login'), /one file that you sent and one contact/); assert.doesNotMatch(await page.innerText('#login'), /Your key from before/, 'no key from before here: nothing is said of one')
        await page.click('#bring-in'); await says(page, '#progress', /Brought in/); await says(page, '#last', /from-before\.txt/); assert.match(await page.innerText('#h-people ~ p:not(.login-count)'), /One contact/)
        const [a] = await accounts(page)
        assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1')), null, 'moved, not copied'); assert.deepEqual(await contactsIn(page, 'send.sgit.ai.keys'), [], 'the contact moved too')
        assert.deepEqual(await contactsIn(page, `send.sgit.ai.keys.${a.id}`), ['Jo Example'])
        await page.click('#remove'); await says(page, '#end', /Delete this persona/); const file = await M.saved(page, () => page.click('#take'))
        const body = String(file.body), f = JSON.parse(body.slice(body.indexOf('\n{') + 1)); assert.match(body, /^This file is a Send identity with its private keys\./); assert.equal(f.format, 'send.sgit.ai identity'); assert.deepEqual([...f.sent, ...f.other].map(e => e.label), ['from-before.txt']); assert.deepEqual(f.contacts, [], 'its made-up key is no key: the reader would refuse it, so it was left out, on yes')
        assert.match(await page.innerText('#take-says'), /not encrypted/); await page.click('#end-now'); await says(page, '#progress', /Deleted\./)
        assert.equal((await keysOf(page)).some(k => k.includes(a.id)), false, 'nothing of the account is left'); assert.deepEqual(await accounts(page), []); clean(v); await v.context.close()
    })
    test('a browser that is full to the last letter: "End it now" deletes the persona, and when something of it stays, the page says so and the button works again (cl-2.send.qa, 31 December 2026)', async () => {
        for (const full of [true, false]) {
            const v = await visitor(), { page } = v; await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); const [{ id }] = await accounts(page)
            await go(page, '/login/'); await page.click('#remove', { timeout: WAIT }); await page.waitForSelector('#end-now', { timeout: WAIT }); await page.evaluate(full => {
                if (full) { let n = 4e6, k = 0; while (n >= 1) try { localStorage.setItem('made-up-' + k, 'x'.repeat(n)); k++ } catch { n = Math.floor(n / 2) } } else { const set = Storage.prototype.setItem; window.again = () => { Storage.prototype.setItem = set }; Storage.prototype.setItem = () => { throw new DOMException('no', 'QuotaExceededError') } }
            }, full)
            await page.click('#end-now'); if (!full) { await says(page, '#progress', /something of it is still in this browser/); await page.waitForSelector('#end-now:not([disabled])', { timeout: WAIT }); await page.evaluate(() => window.again()); await page.click('#end-now') }
            await says(page, '#progress', /^Deleted\./); assert.deepEqual(await accounts(page), []); assert.equal((await keysOf(page)).some(k => k.includes(id)), false, 'nothing of it is left'); clean(v); await v.context.close()
        }
    })
    test('a full browser makes a whole persona or none, and says so in the language of the page (#848, cl-2.send.qa, 1 January 2027)', async () => {
        const words = JSON.parse(await readFile(path.join(M.ROOT, 'website/lang/pt/login-first.json'), 'utf8')), NO = 'This browser has no room for a new persona, so none was made. Remove something from the list of what you sent, then try again.'; let none = 0, whole = 0
        for (const [at, free] of [['/pt/login/', 0], ...[0, 150, 200, 250, 300, 400, 2000].map(n => ['/login/', n])]) {
            const v = await visitor(), { page } = v; await go(page, at); await page.waitForSelector('#start', { timeout: WAIT })
            await page.evaluate(free => { let n = 5300000; for (let i = 0; n >= 1; i++) { const k = 'made-up.' + i; try { localStorage.setItem(k, 'x'.repeat(n)) } catch { n = Math.floor(n / 2) } if (i > 400) break } const big = localStorage.getItem('made-up.0') ?? localStorage.getItem('made-up.1'), key = localStorage.getItem('made-up.0') ? 'made-up.0' : 'made-up.1'; if (free) localStorage.setItem(key, big.slice(free)) }, free)
            await page.click('#start'); await page.waitForFunction(() => document.querySelector('#mine') || document.querySelector('#progress')?.textContent.trim(), null, { timeout: WAIT })
            const made = await accounts(page); const line = await page.locator('#mine').count() ? '' : (await page.innerText('#progress')).trim()
            if (line) { none++; assert.equal(line, at === '/login/' ? NO : words[NO], `${free} free`); assert.deepEqual(made.filter(a => !a.ending), [], `${free} free: none`); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.acct.here')), null) }
            else { whole++; assert.equal(made.length, 1); assert.ok(made[0].look, 'its look'); assert.equal(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).length), 1, 'its key') }
            clean(v); await v.context.close()
        }
        assert.ok(none >= 2 && whole >= 1, `${none} none, ${whole} whole`)
    })
    test('a browser that was told to keep nothing after the page was there: a press on Start says so, in the language of the page, makes nothing, and works again when it may (cl-2.security, 1 January 2027)', async () => {
        const words = JSON.parse(await readFile(path.join(M.ROOT, 'website/lang/pt/login-first.json'), 'utf8')), NO = 'This browser does not let this page read or keep anything just now, so no persona was made. Allow it in the settings of the browser, then load this page again.'
        for (const at of ['/login/', '/pt/login/']) {
            const v = await visitor(), { page } = v; await go(page, at); await page.waitForSelector('#start', { timeout: WAIT })
            await page.evaluate(() => { const was = ['localStorage', 'sessionStorage'].map(k => [k, Object.getOwnPropertyDescriptor(window, k)]); window.again = () => { for (const [k, d] of was) Object.defineProperty(window, k, d) }; for (const [k] of was) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('Access is denied for this document.', 'SecurityError') } }) })
            await page.click('#start'); await page.waitForFunction(() => document.querySelector('#progress')?.textContent.trim(), null, { timeout: WAIT }); assert.equal((await page.innerText('#progress')).trim(), at === '/login/' ? NO : words[NO]); await page.waitForSelector('#start:not([disabled])', { timeout: WAIT })
            await page.evaluate(() => window.again()); assert.deepEqual(await accounts(page), []); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); assert.equal((await accounts(page)).length, 1)
            clean(v); await v.context.close()
        }
    })
    test('a full browser that cannot make a new persona leaves the one of this tab as it was, with its key (#848)', async () => {
        let none = 0
        for (const free of [0, 150, 200, 250, 300, 400]) {
            const v = await visitor(), { page } = v; await go(page, '/login/'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#how-long summary'); await page.check('input[name=ends][value=tab]'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
            const here = () => page.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); const A = await import('/assets/app/accounts.mjs'), a = A.current(), { myKeys } = await import('/assets/app/keystore.js'); return { id: a?.id, name: a?.name, ends: a?.ends, keys: (await myKeys.list()).map(k => k.fingerprint) } })
            const was = await here(); assert.equal(was.ends, 'tab'); assert.equal(was.keys.length, 1)
            await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT })
            await page.evaluate(free => { let n = 5300000; for (let i = 0; n >= 1; i++) { const k = 'made-up.' + i; try { localStorage.setItem(k, 'x'.repeat(n)) } catch { n = Math.floor(n / 2) } if (i > 400) break } const key = localStorage.getItem('made-up.0') ? 'made-up.0' : 'made-up.1'; if (free) localStorage.setItem(key, localStorage.getItem(key).slice(free)) }, free)
            assert.ok(await page.isChecked('input[name=ends][value=never]'), 'the usual choice'); await page.click('#start'); await page.waitForFunction(() => document.querySelector('#mine') || document.querySelector('#progress')?.textContent.trim(), null, { timeout: WAIT })
            if (!await page.locator('#mine').count()) { none++; await go(page, '/login/'); assert.deepEqual(await here(), was, `${free} free`) }
            clean(v); await v.context.close()
        }
        assert.ok(none >= 2, `${none} none`)
    })
    test('leave them where they are: the account starts empty, and what was there before stays outside of it', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.waitForSelector('#start'); await before_(page)
        await page.click('#start'); await page.click('#leave'); await says(page, '#h-sent ~ p:not(.login-count)', /Nothing sent yet/)
        assert.match(await page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1')), /from-before/); assert.deepEqual(await contactsIn(page, 'send.sgit.ai.keys'), ['Jo Example']); clean(v); await v.context.close()
    })
    test('a page whose account cannot load stops, and writes nothing into the storage of this browser', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.click('#start'); await says(page, '#progress', /ready/)
        const was = await page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1'))
        await page.route('**/accounts.mjs', r => r.abort()); await go(page, '/sent/')
        await says(page, 'main [role=alert]', /Your persona did not load\. Load the page again\./); assert.equal(await page.locator('#sent li').count(), 0)
        assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1')), was, 'nothing written outside the account'); v.faults.length = 0; await v.context.close()
    })
})

test('the ways in fit a phone at double text, in English and Portuguese, and stand side by side on a computer (#638)', async () => {
    const v = await visitor(), { page } = v
    for (const lang of ['', '/pt']) for (const width of [320, 390, 1280]) for (const size of ['', '200%']) {
        const at = `${lang}/login/ ${width} ${size || '100%'}`; await page.setViewportSize({ width, height: 800 }); await go(page, `${lang}/login/`); await page.waitForSelector('#start', { timeout: WAIT }); await page.evaluate(s => { document.documentElement.style.fontSize = s }, size)
        const wide = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth); assert.ok(!await wide(), `${at}: no sideways scroll`)
        await page.click('#how-long summary'); await page.focus('input[name=ends]'); for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); assert.ok(!await wide(), `${at}: Tab ${i + 1}`) }
        await page.locator('#what-can-go-wrong summary').press('Enter'); assert.ok(!await wide(), `${at}: the help open`)
        if (width === 1280 && !size) { const tops = await page.$$eval('.login-ways > section', s => s.map(x => Math.round(x.getBoundingClientRect().top))); assert.ok(tops.length > 1 && new Set(tops).size === 1, `${at}: side by side`) }
    }
    clean(v); await v.context.close()
})

test('with the keyboard, in English and Portuguese: after the name is saved it is on the new name, and Keep this persona takes it back to the button that asked (#641)', async () => {
    for (const lang of ['', '/pt']) {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, on = () => page.evaluate(() => document.activeElement.id)
        await go(page, `${lang}/login/`); await page.locator('#start').press('Enter'); await page.waitForSelector('#mine', { timeout: WAIT })
        await page.locator('#rename').press('Enter'); await page.fill('#identity-name', 'Pebble 42'); await page.locator('#save-name').press('Enter'); await page.waitForFunction(() => document.querySelector('#mine').textContent === 'Pebble 42', null, { timeout: WAIT }); assert.equal(await on(), 'mine', `${lang}: on the new name`)
        for (const opener of ['remove']) {
            await page.locator('#' + opener).press('Enter'); await page.waitForSelector('#keep', { timeout: WAIT }); await page.locator('#keep').press('Enter'); await page.waitForSelector('#mine', { timeout: WAIT })
            assert.equal(await on(), opener, `${lang}: back on ${opener}`); assert.equal(await page.innerText('#mine'), 'Pebble 42', 'the persona is kept'); assert.ok(await page.evaluate(() => document.activeElement.matches(':focus-visible')), 'and the focus is seen')
        }
        clean(v); await v.context.close()
    }
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}: on Keys the picture of the public key says whose it is, in its words for people who cannot see it and in the name of its file; two personas, two names; a key with no name says "A public key" (#646)`, async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
    const picture = async () => { await go(page, `${lang}/keys/`); await page.waitForSelector('#make-key, #public-picture', { timeout: WAIT }); if (await page.locator('#make-key:visible').count()) await page.click('#make-key'); const c = page.locator('#public-picture canvas'); await c.waitFor({ timeout: WAIT }); const alt = await c.getAttribute('aria-label'); const { name } = await M.saved(page, () => page.click('#save-public-picture')); return { alt, name } }
    const named = async who => { await go(page, `${lang}/login/`); await page.waitForSelector('#start, #back-new', { timeout: WAIT }); if (await page.locator('#back-new').count()) { await page.click('#back-new'); await page.click('#keep-it') } else await page.click('#start');          // a key from before: "Welcome back", and a new one (#843)
        await page.waitForSelector('#mine', { timeout: WAIT }); await page.click('#rename'); await page.fill('#identity-name', who); await page.click('#save-name'); await page.waitForFunction(w => document.querySelector('#mine').textContent === w, who, { timeout: WAIT }) }
    await M.keyFromBackup(page); const outside = await picture();          // a key outside of a persona comes from its backup: a key made on Keys starts a persona (#843 c)
        assert.ok(outside.alt.includes(`: ${lang ? pt('A public key') : 'A public key'}.`), outside.alt); assert.match(outside.name, /^my-public-key-[0-9a-f]{16}\.png$/)
    // in an identity it is the card, with the name signed into it (#649)
    const card = async () => { await go(page, `${lang}/keys/`); const c = page.locator('#named-picture img'); await c.waitFor({ timeout: WAIT }); assert.equal(await page.locator('#public-picture').count(), 0, 'one picture to give away'); const alt = await c.getAttribute('alt'); const { name } = await M.saved(page, () => page.click('#save-card')); return { alt, name } }
    await named('Maren Harbour'); const one = await card(); assert.ok(one.alt.includes(': Maren Harbour.'), one.alt); assert.match(one.name, /^public-key-of-maren-harbour-[0-9a-f]{16}\.png$/)
    const long = 'Bartholomew Quillfeather Ashdown Pembury'; assert.equal(long.length, 40)
    await go(page, `${lang}/login/`); await page.click('#sign-out'); await named(long); const two = await card(); assert.ok(two.alt.includes(`: ${long}.`), 'a name of 40 letters fits'); assert.match(two.name, /^public-key-of-bartholomew-quillfeather-ashdown-pembury-[0-9a-f]{16}\.png$/)
    clean(v); await v.context.close()
})

/** Security's words beside the warning on Keys, for a key in a persona (cl-1.security.semgrep, Issues__Send #291, way (b) of #988 problem 2). */
const KEEP = ['To keep this key when the browser is cleared, save this persona as a file:', 'Take it with you →', '. That file holds your private keys and is not encrypted, so keep it like a password, and never send it to anyone.']
for (const lang of ['', '/pt']) for (const [width, height] of [[390, 844], [1366, 768]]) test(`${lang || 'English'}, ${width} px: beside the warning on Keys, a key in a persona has a link to "Take it with you" that saves nothing by itself and opens the user area there; a key outside one keeps its own words (#291)`, async () => {
    const v = await visitor({ viewport: { width, height } }), { page } = v, words = lang ? KEEP.map(w => pt(w)) : KEEP, saved = []          // a laptop too: there the button was below the fold (#1031)
    page.on('download', d => saved.push(d.suggestedFilename()))
    await M.keyFromBackup(page, undefined, `${lang}/keys/`); await page.waitForSelector('#public-picture', { timeout: WAIT })
    assert.equal(await page.locator('#keep-as-file').count(), 0, 'a key outside a persona: no link to a persona file')
    await go(page, `${lang}/login/`); await page.waitForSelector('#start, #back-new', { timeout: WAIT }); if (await page.locator('#back-new').count()) { await page.click('#back-new'); await page.click('#keep-it') } else await page.click('#start')
    await page.waitForSelector('#mine', { timeout: WAIT }); await go(page, `${lang}/keys/`); await page.waitForSelector('#keep-as-file', { state: 'visible', timeout: WAIT })
    assert.equal((await page.innerText('#keep-as-file')).replace(/\s+/g, ' '), `${words[0]} ${words[1]}${words[2]}`.replace(/\s+/g, ' '), 'security\'s words, whole')
    assert.equal(await page.innerText('#to-take'), words[1]); assert.equal(await page.getAttribute('#to-take', 'href'), `${lang}/login/`, 'no # in it (hashes.json)')
    assert.ok(await page.evaluate(() => { const w = document.querySelector('#keep-as-file').previousElementSibling; return !!w && /7/.test(w.textContent) }), 'right after the warning about clearing the browser')
    await page.click('#to-take'); await page.waitForSelector('#take-file', { timeout: WAIT }); await page.waitForFunction(() => document.activeElement?.id === 'h-where', null, { timeout: WAIT })
    assert.equal(new URL(page.url()).pathname, `${lang}/login/`); assert.ok(await page.locator('#take-file').isVisible())
    assert.ok(await page.evaluate(() => { const r = document.querySelector('#take-file').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }), '"Take it with you" is in sight')
    assert.ok(await page.evaluate(() => document.querySelector('#h-where').getBoundingClientRect().top >= parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) - 2), 'its heading below the top bar')
    assert.deepEqual(saved, [], 'the link saves nothing by itself'); assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'the note is taken')
    await page.reload(); await page.waitForSelector('#take-file', { timeout: WAIT }); await page.waitForTimeout(300); assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'h-where', 'once only: loaded again, the area starts at its top')
    clean(v); await v.context.close()
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}, 1366 x 768: a first key made on Keys, then the link to "Take it with you": the button is in sight, under the top bar (#1031)`, async () => {
    const v = await visitor({ viewport: { width: 1366, height: 768 } }), { page } = v          // the way of the visitor of #1031: nothing before, the key made on Keys, which starts the persona
    await go(page, `${lang}/keys/`); await page.click('#make-key', { timeout: WAIT }); await page.click('#to-take', { timeout: WAIT }); await page.waitForSelector('#take-file', { timeout: WAIT })
    await page.waitForFunction(() => document.activeElement?.id === 'h-where', null, { timeout: WAIT }); await page.waitForTimeout(500)
    const at = await page.evaluate(() => ({ head: document.querySelector('#h-where').getBoundingClientRect().top, pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop), take: document.querySelector('#take-file').getBoundingClientRect(), high: innerHeight }))
    assert.ok(at.take.top >= 0 && at.take.bottom <= at.high, `"Take it with you" is in sight: ${JSON.stringify(at)}`); assert.ok(at.head >= at.pad - 2, 'its heading below the top bar')
    clean(v); await v.context.close()
})

test('a file saved before the first card was given out brings the same card back: the same number, and the key that signs, in another browser', async () => {
    const v = await visitor(), w = await visitor(), number = page => page.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); const all = await (await import('/assets/app/keystore.js')).myKeys.list(), kc = await import('/assets/secret/key-card.mjs'); return [all.length, all[0].fingerprint, (await kc.readCard(Uint8Array.from(atob(all[0].card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).compare] })
    await go(v.page, '/login/'); await v.page.click('#start'); await v.page.waitForSelector('#take-file', { timeout: WAIT }); const file = await M.saved(v.page, () => v.page.click('#take-file'), '#take-file-status')          // at once: no card was shown yet
    await go(v.page, '/keys/'); await v.page.waitForSelector('#save-card', { timeout: WAIT }); const given = await number(v.page)
    await go(w.page, '/login/'); await w.page.click('#from-file summary'); await w.page.setInputFiles('#from-file-input', { name: file.name, mimeType: 'text/plain', buffer: file.body }); await w.page.waitForSelector('#mine', { timeout: WAIT }); await go(w.page, '/keys/'); await w.page.waitForSelector('#save-card', { timeout: WAIT })
    assert.deepEqual(await number(w.page), given); assert.equal(given[0], 1); clean(v); clean(w); await v.context.close(); await w.context.close()
})

test('half a key takes its other half from the whole copy, only for the same key and never over one that is here; each own key is made whole, also beside a key from before that is given out first', async () => {
    const v = await visitor(), w = await visitor(), x = await visitor(), P = v.page, Q = w.page, start = async page => { await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#take-file', { timeout: WAIT }) }
    const text = page => page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), F = await import('/assets/app/identity-file.mjs'), I = await import('/assets/app/identity-store.mjs'), a = (await import('/assets/app/accounts.mjs')).current(); return F.asText(await F.write({ send, account: a, keys: await I.keysIn(a.keys), contacts: [], ring: { entries: [] } })) })
    const complete = (page, whole = null) => page.evaluate(async whole => { const send = await (await import('/assets/app/api.js')).loadApi(), F = await import('/assets/app/identity-file.mjs'), S = await import('/assets/app/persona-save.mjs'), a = (await import('/assets/app/accounts.mjs')).current(), kc = await import('/assets/secret/key-card.mjs'), theirs = whole ? (await F.read({ send, text: whole })).keys : [], all = (await S.completeKeys(send, a.keys, theirs)).filter(k => !k.before); return Promise.all(all.map(async k => (await kc.readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).compare)) }, whole)
    await start(P); const half = await text(P); await go(P, '/keys/'); await P.waitForSelector('#save-card', { timeout: WAIT }); const whole = await text(P), [number] = await complete(P)
    await go(Q, '/login/?new=file'); await Q.setInputFiles('#from-file-input', { name: 'half.txt', mimeType: 'text/plain', buffer: Buffer.from(half) }); await says(Q, '#progress', /is here, from its file/); assert.deepEqual(await complete(Q, whole), [number], 'the half from the whole copy: the same number'); assert.deepEqual(await complete(Q), [number], 'and it stays')
    await start(x.page); const own = await complete(x.page, whole); assert.equal(own.length, 1); assert.notEqual(own[0], number, 'another key takes nothing of it, and gets a card of its own'); assert.deepEqual(await complete(x.page, whole), own, 'never over one that is here')
    const y = await visitor(), Y = y.page; await start(Y); await Y.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), K = await import('/assets/app/keystore.js'), pair = await send.keys.makeKeyPair(), k = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable: false }); await K.myKeys.put({ fingerprint: k.fingerprint, privateKey: k.privateKey, publicText: await send.keys.publicKeyText(k.publicKey), created: new Date(Date.now() + 5000).toISOString(), backup: false, before: true, name: 'From before' }); await (await import('/assets/app/swap.js')).mine(send) })
    const file = String((await M.saved(Y, () => Y.click('#take-file'), '#take-file-status')).body), keys = JSON.parse(file.slice(file.indexOf('\n{') + 1)).keys; assert.equal(keys.length, 1, 'the one from before is in no file'); assert.ok(keys[0].sign?.private && keys[0].card, "the persona's own is whole in the file, although the one from before is given out first")
    for (const q of [v, w, x, y]) { clean(q); await q.context.close() }
})

test('a file from before its key was whole says so to who brings it in, and who may have one is told until a file is saved again', async () => {
    const v = await visitor(), w = await visitor(), P = v.page, Q = w.page, text = page => page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), F = await import('/assets/app/identity-file.mjs'), I = await import('/assets/app/identity-store.mjs'), a = (await import('/assets/app/accounts.mjs')).current(); return F.asText(await F.write({ send, account: a, keys: await I.keysIn(a.keys), contacts: [], ring: { entries: [] } })) })
    const bring = async (page, body) => { await go(page, '/login/?new=file'); await page.setInputFiles('#from-file-input', { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from(body) }) }, made = (page, day) => page.evaluate(day => { const k = 'send.sgit.ai.accts'; localStorage.setItem(k, JSON.stringify(JSON.parse(localStorage.getItem(k)).map(a => ({ ...a, made: day })))) }, day), area = async page => { await go(page, '/login/'); await page.waitForSelector('#take-file', { timeout: WAIT }) }
    await go(P, '/login/'); await P.click('#start'); await P.waitForSelector('#take-file', { timeout: WAIT }); const half = await text(P); await made(P, '2026-12-30T10:00:00.000Z'); await area(P); assert.match(await P.innerText('#take-again'), /^Did you save this file before January 2027\? Save it once more/)
    const whole = String((await M.saved(P, () => P.click('#take-file'), '#take-file-status')).body); await area(P); assert.equal(await P.locator('#take-again').count(), 0, 'saved once more: not said again')
    await bring(Q, half); await says(Q, '#progress', /This file was saved before its key was whole, so people see another number for you here/); await bring(Q, whole); await says(Q, '#progress', /If it is your backup, keep it safe\./); assert.doesNotMatch(await Q.innerText('#progress'), /before its key was whole/)
    await made(Q, '2027-01-02T10:00:00.000Z'); await area(Q); assert.equal(await Q.locator('#take-again').count(), 0, 'made after the repair: nothing to say'); clean(v); clean(w); await v.context.close(); await w.context.close()
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}, 390 px: Keys says what it knows of the file of the persona; the backup form there sends a persona file to the user area and keeps nothing; "Try it" to one's own key says it is one's own (#1031, problems 1, 2, 3, 4)`, async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, say = (t, ...x) => lang ? pt(t, ...x) : x.reduce((a, y) => a.replace('{}', y), t), backup = () => page.locator('#about-my-key [data-backup]').innerText()
    await go(page, `${lang}/keys/`); await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#about-my-key', { timeout: WAIT }); await page.click('#about-my-key summary')
    assert.equal(await backup(), say('None yet. Save your persona as a file with Take it with you: if this browser is cleared without one, this key is lost, with everything encrypted for it.') + ' ' + say('You can keep it in your own Google Drive too.'), 'before a file: none yet, and the two ways to make one'); assert.match(await page.getAttribute('#copy-drive', 'href'), new RegExp(`^${lang}/login/drive/$`))
    await page.click('#to-take'); await page.waitForSelector('#take-file', { timeout: WAIT })
    assert.equal(await page.innerText('#take-file-says'), say('This file is not encrypted. Whoever has it is you, with your contacts and any access keys kept here. Keep it like a house key for as long as it is your backup. If you saved it only to move to another browser, delete it when the move is done.'), 'problem 3: "delete it" only for somebody who moves')
    const file = await M.saved(page, () => page.click('#take-file'), '#take-file-status')
    await go(page, `${lang}/keys/`); await page.waitForSelector('#about-my-key', { timeout: WAIT }); await page.click('#about-my-key summary'); const day = new Date().toISOString().slice(0, 10)
    assert.equal(await backup(), say('In the file of your persona, if you still have it: one was saved from this browser on {}. If this browser is cleared, that file brings the key back.', day), 'after: that a file was saved from here, and when; not that it still exists')
    // problem 1: the persona file given to the form for the backup of one key
    const keys = () => page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).length), before = await keys()
    await page.click('text=' + say('Bring another key back from a backup')); await page.setInputFiles('#backup-file', { name: file.name, mimeType: 'text/plain', buffer: file.body })
    await page.waitForSelector('#persona-file-here', { timeout: WAIT }); assert.equal(await page.getAttribute('#persona-file-here', 'href'), `${lang}/login/`)
    assert.ok((await page.innerText('#backup-says')).startsWith(say('This is the file of a persona, not the backup of one key. It comes in on the page of your persona:')), 'it says what the file is, and where it goes')
    await page.fill('#backup-phrase', 'made up words'); await page.locator('button[type=submit]', { hasText: say('Bring my key back') }).click(); await page.waitForTimeout(300)
    assert.ok(await page.locator('#persona-file-here').isVisible(), 'pressed anyway: the same, and nothing opened'); assert.equal(await keys(), before, 'nothing was kept')
    // problem 4: "Try it" goes to Send with one's own key
    await go(page, `${lang}/keys/`); await page.click('#try-it', { timeout: WAIT }); await page.waitForFunction(() => { const n = document.querySelector('#to-notice'); return n && !n.classList.contains('hidden') && n.textContent }, null, { timeout: WAIT })
    assert.equal(new URL(page.url()).pathname, `${lang}/send/`, 'Send in the language of Keys'); const own = say('This is your own key. What you send now opens only where your key is: in this browser, or in your persona brought back from its file.'); await page.waitForFunction(t => document.querySelector('#to-notice').textContent.trim() === t, own, { timeout: WAIT }).catch(() => {})
    assert.equal((await page.innerText('#to-notice')).trim(), own)
    const where = say('only where your key is: this browser, or your persona from its file'); await page.waitForFunction(t => document.querySelector('input[name=who][value=person] + span small')?.textContent === t, where, { timeout: WAIT }).catch(() => {})
    assert.equal(await page.textContent('input[name=who][value=person] + span small'), where, 'not "not even you"')
    clean(v); await v.context.close()
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}: Keys does not say that a file brings back a key that it does not hold, nor "None yet" for a persona kept in Google Drive (#1031, cl-3.maestro)`, async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, say = (t, ...x) => lang ? pt(t, ...x) : x.reduce((a, y) => a.replace('{}', y), t), backup = () => page.locator('#about-my-key [data-backup]').innerText()
    const open = async () => { await go(page, `${lang}/keys/`); await page.waitForSelector('#about-my-key', { timeout: WAIT }); await page.click('#about-my-key summary') }
    await go(page, `${lang}/keys/`); await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#about-my-key', { timeout: WAIT })
    // a file saved from this browser before this key: made up as the day that persona-save.mjs writes; this key is not marked as in it
    await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.current().storage.setItem(A.SAVED_AT, '2026-12-30T10:00:00.000Z') })
    await open(); assert.equal(await backup(), say('The file that you saved from this browser on {} does not have this key yet. Save your persona again with Take it with you.', '2026-12-30'), 'a key newer than the file: save again')
    // the same persona kept in Google Drive too, with no file that holds the key
    await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.setDrive(A.current().id, { fileId: 'made-up-file', revision: '1' }) })
    await open(); assert.equal(await backup(), say('In the copy of your persona in your Google Drive, once it is in step with this browser: Bring it in step now, on its Google Drive page.'), 'kept in Drive: neither "None yet" nor "lost"')
    clean(v); await v.context.close()
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}: the number to compare is the same on Keys and on Send: "Try it" brings the card's; the text of a key alone brings the key's, under its own words, which Keys shows too (#833)`, async () => {
    const v = await visitor({ viewport: { width: 1366, height: 768 } }), { page } = v, TEXT_ONLY = 'For somebody who has only the text of this key, compare this:'
    const words = async t => (await page.evaluate(() => document.documentElement.lang)).startsWith('pt') ? pt(t) : t          // Send may follow the browser's language
    await go(page, `${lang}/keys/`); await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#about-my-key', { timeout: WAIT }); await page.click('#about-my-key summary')
    await page.waitForSelector('#text-only-compare .compare', { timeout: WAIT })
    const card = await page.textContent('#about-my-key > p .compare'), alone = await page.textContent('#text-only-compare .compare'), text = await page.textContent('#receive-key')
    assert.notEqual(card, alone, 'two numbers: of the card, and of the key alone'); assert.equal((await page.innerText('#text-only-compare')).replace(alone, '').trim(), lang ? pt(TEXT_ONLY) : TEXT_ONLY)
    // (a) "Try it": the card comes along, so the number of the card, under the usual words
    await page.click('#try-it'); await page.waitForFunction(() => document.querySelector('#their-key-says .compare'), null, { timeout: WAIT })
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#their-key-says .compare')].map(e => e.textContent)), [card], '"Try it": the number of the card')
    assert.ok(!(await page.innerText('#their-key-says')).includes(await words(TEXT_ONLY)))
    // (b) somebody pastes only the text of the key: the number of the key alone, letter for letter as on Keys, and said so
    await go(page, `${lang}/send/`); await page.waitForSelector('#more', { state: 'attached', timeout: WAIT }); await page.waitForLoadState('networkidle')          // the code of the page is here, so it listens
    await page.evaluate(() => { document.querySelector('#more').open = true; document.querySelector('input[name=who][value=person]')?.click() }); await page.waitForSelector('#their-key', { state: 'visible', timeout: WAIT })
    await page.fill('#their-key', text); await page.waitForFunction(() => document.querySelector('#their-key-says .compare'), null, { timeout: WAIT })
    assert.equal(await page.textContent('#their-key-says .compare'), alone, 'the text alone: the number that Keys shows under the same words')
    assert.ok((await page.innerText('#their-key-says')).includes(await words(TEXT_ONLY)), 'said under its own words')
    clean(v); await v.context.close()
})

test('#665: each new persona gets a colour that none of the others has; its letters follow a new name; its look goes out in its file and comes back, tidied', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, looks = () => page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts')).map(a => a.look?.colour))
    const paint = id => page.evaluate(id => JSON.parse(localStorage.getItem(`send.sgit.ai.acct.${id}/look`)), id), ids = () => page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts')).map(a => a.id))
    for (let i = 0; i < 3; i++) { await go(page, '/login/'); await page.waitForSelector('#sign-out, #start', { timeout: WAIT }); if (await page.locator('#sign-out').count()) { await page.click('#sign-out'); await page.waitForSelector('#start', { timeout: WAIT }) } await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }) }
    const three = await looks(); assert.equal(three.length, 3); assert.equal(new Set(three).size, 3, `three colours: ${three}`)
    const [id] = (await ids()).slice(-1); await page.click('#rename'); await page.fill('#identity-name', 'Maren Harbour'); await page.click('#save-name'); await page.waitForFunction(() => document.querySelector('#mine').textContent === 'Maren Harbour', null, { timeout: WAIT })
    assert.deepEqual(Object.keys(await paint(id)).sort(), ['colour', 'letters', 'mode', 'tab']); assert.equal((await paint(id)).letters, 'MH'); assert.equal((await paint(id)).colour, three[2], 'a new name keeps the colour')
    const { body } = await M.saved(page, () => page.click('#take-file'), '#take-file-status'), file = JSON.parse(body.toString('utf8').replace(/^[^{]*/, '')); assert.deepEqual(file.identity.look, { colour: three[2], mode: '', band: 'hills', tab: '' })
    file.identity.look = { colour: 'url(https://example.invalid/x)', mode: 'night', band: 'stars', tab: 'ABCDEFG' }; await page.click('#sign-out'); await page.waitForSelector('#from-file-input', { state: 'attached', timeout: WAIT })
    await page.evaluate(() => { window.confirm = () => true }); await page.setInputFiles('#from-file-input', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(JSON.stringify(file)) }); await page.waitForSelector('#mine', { timeout: WAIT })
    const [back] = (await ids()).slice(-1); assert.deepEqual((await page.evaluate(id => JSON.parse(localStorage.getItem('send.sgit.ai.accts')).find(a => a.id === id).look, back)), { colour: 'teal', mode: 'night', band: 'stars', tab: 'AB' }, 'what is not on the lists becomes the usual one')
    clean(v); await v.context.close()
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}, 390 px: the first screen of a persona is its name, then the five things one can do, and nothing about storage or keys above them (#605 B)`, async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
    await go(page, `${lang}/login/`); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
    const tiles = page.locator('.login-do a'); assert.equal(await tiles.count(), 5); assert.deepEqual(await tiles.evaluateAll(l => l.map(a => new URL(a.href).pathname)), [`${lang}/send/`, '/secret/', `${lang}/use-cases/write-to-each-other/`, `${lang}/tools/cards/`, '/open/'])
    const [name, last] = await Promise.all([page.locator('#mine').boundingBox(), tiles.last().boundingBox()]); assert.ok(name.y < (await tiles.first().boundingBox()).y, 'the name first'); assert.ok(last.y + last.height <= 844, `the five in the first screen: ${Math.round(last.y + last.height)}`)
    assert.ok(await page.evaluate(() => { const nav = document.querySelector('.login-do'); return [...document.querySelectorAll('#where, #h-keys, #who-actions, #line')].every(e => nav.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) }), 'storage and keys come after them')
    assert.equal(await page.locator('[id^=remove]').count(), 1, 'one Delete, in Where this is kept'); assert.ok(await page.evaluate(() => document.querySelector('#where').contains(document.querySelector('#remove')) && document.querySelector('#who-actions').compareDocumentPosition(document.querySelector('#where')) & Node.DOCUMENT_POSITION_PRECEDING), 'Sign out after it, at the end'); assert.ok(!await page.locator('#identity-name').isVisible(), 'the name field waits behind the pencil')
    assert.ok(await page.locator('#key-loss').isVisible(), 'the warning about clearing the browser stays in sight'); assert.equal(await page.locator('#key-more[open]').count(), 0, 'the rest of the key is folded')
    const before = await page.innerText('#progress'); await page.click('#rename'); await page.fill('#identity-name', 'Pebble 42'); await page.click('#save-name'); await page.waitForFunction(() => document.querySelector('#name-says').textContent.length > 0, null, { timeout: WAIT }); assert.equal(await page.innerText('#progress'), before, 'the words beside what was pressed, not at the top')
    clean(v); await v.context.close()
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}: the name is the title of the user area, with a pencil that goes to its field and a link to where it is kept; five tiles with a drawing stand in one row where there is room (#605 B)`, async () => {
    const v = await visitor({ viewport: { width: 1280, height: 844 } }), { page } = v, titles = () => page.locator('h1:visible').allInnerTexts()
    await go(page, `${lang}/login/`); await page.waitForSelector('#start', { timeout: WAIT }); assert.equal((await titles()).length, 1, 'before: the title of the page')
    { const b = await page.locator('#start').boundingBox(); assert.ok(b.y + b.height <= 844 && b.height >= 56, 'one large Start, in the first screen') }
    await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); assert.deepEqual(await titles(), [await page.innerText('#mine')], 'the name, and no other title')
    const tops = await page.locator('.login-do a').evaluateAll(l => l.map(a => Math.round(a.getBoundingClientRect().top))); assert.equal(new Set(tops).size, 1, `one row: ${tops}`); assert.equal(await page.locator('.login-do a svg[aria-hidden=true] .mark').count(), 5, 'one mark each')
    await page.locator('#rename').press('Enter'); assert.equal(await page.evaluate(() => document.activeElement.id), 'identity-name')
    const seen = await page.locator('#save-name').evaluate(b => { const c = getComputedStyle(b); return [c.color, c.backgroundColor] }); assert.deepEqual(seen, ['rgb(10, 31, 51)', 'rgb(92, 214, 196)'], 'Save the name can be read on the band, by day and by night')
    await page.locator('#rename').press('Enter'); assert.ok(!await page.locator('#name-edit').isVisible(), 'a second press closes it'); assert.equal(await page.getAttribute('#rename', 'aria-expanded'), 'false')
    await page.locator('#to-where').press('Enter'); assert.equal(await page.evaluate(() => document.activeElement.id), 'h-where')
    for (const width of [320, 390, 800]) { await page.setViewportSize({ width, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: no sideways scroll`) }
    await page.click('#remove'); await page.waitForSelector('#keep', { timeout: WAIT }); assert.equal((await titles()).length, 1, 'the page that ends it has a title again'); assert.notEqual((await titles())[0], '')
    clean(v); await v.context.close()
})

for (const width of [390, 1440]) test(`${width} px: People, Sent and Keys stand in order, and side by side they are as high as each other, with nothing in them yet (#605 B)`, async () => {
    const v = await visitor({ viewport: { width, height: 900 } }), { page } = v; await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
    const [people, sent, keys] = await page.locator('.login-have > .login-box').evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left } })); assert.ok(sent.top >= people.bottom, 'Sent under People')
    if (width < 700) assert.ok(keys.top >= sent.bottom); else { assert.ok(Math.abs(keys.top - people.top) <= 1 && Math.abs(keys.bottom - sent.bottom) <= 1, JSON.stringify({ people, sent, keys })); assert.ok(keys.left > people.left) }
    clean(v); await v.context.close()
})
