/* test_login.mjs: /login/, the first screen of Your Send (Issues__Send #507). In an empty browser: two ways in, an account of just this
 * browser in one press, a file sent, and the file found in the area. Its end: this tab, one day, or never. Removing it. At 390 and 320
 * pixels, scrolled, and with the keyboard. Every name is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_login.mjs         AXE=<axe-core> adds the accessibility check, SHOTS=<folder> keeps pictures */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
const { visitor, go, says, look, WAIT } = M
before(M.start); after(M.end)

const clean = v => assert.deepEqual(v.faults, [])
const toServer = v => v.sent.filter(s => s.includes(M.api.base))
const account = page => page.evaluate(async () => { const P = await import('/assets/app/places.mjs'), got = await P.browserPlace().read('account.json'); return got && JSON.parse(new TextDecoder().decode(got.bytes)) })

describe('Your Send: the login page', () => {
    test('an empty browser: two ways in, one press makes an account of this browser, and it is there after a reload; nothing is sent', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/login/'); await says(page, '#login', /Just this browser/)
        assert.deepEqual(await page.locator('.login-ways h2').allInnerTexts(), ['Just this browser', 'With your Google account'])
        assert.equal(await page.locator('#google').isDisabled(), true); assert.match(await page.innerText('#no-list'), /We keep no list of accounts/)
        assert.equal(await page.isChecked('input[name=ends][value=day]'), true, 'one day at first')
        await look(page, 'login-ways-390')
        await page.click('#start'); await says(page, '#progress', /Your account is ready, in this browser/)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'mine'); assert.match(await page.innerText('#line'), /^In this browser, until \d+ \w+ 2026, \d\d:\d\d\. Made on /)
        assert.equal(await page.locator('#now a.btn').first().getAttribute('href'), '/send/', 'after Start, sending is the first thing offered')
        assert.deepEqual(await page.locator('.login-area h3').allInnerTexts(), ['What you can do now', 'Files', 'Secrets', 'People', 'Keys', 'On your other devices', 'End it'], 'what one has first, ending it last')
        assert.equal(await page.locator('#stays').getAttribute('open'), null, 'how long it stays is one line, with more behind it')
        assert.doesNotMatch(await page.innerText('#login'), /somebody else/, 'not said before it is true')
        assert.match(await page.innerText('#h-sent + p'), /Nothing sent yet/); assert.equal(await page.locator('#login a[href="/send/"]').count(), 1)
        const a = await account(page); assert.equal(a.ends, 'day'); assert.match(a.id, /^[\w-]{22}$/); assert.ok(Date.parse(a.until) - Date.parse(a.made) === 86400e3)
        await page.reload(); await says(page, '#mine', /Your Send/); assert.equal(await page.locator('#now').count(), 0)
        await page.click('#stays summary'); assert.match(await page.innerText('#safari'), /seven days/); assert.match(await page.innerText('#kept'), /This browser (has promised|may clear)/)
        assert.deepEqual(toServer(v), [], 'nothing went to our server'); assert.deepEqual(v.sent.filter(s => !s.split(' ')[1].startsWith(M.origin)), [], 'nor anywhere else')
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await look(page, 'login-area-390-scrolled'); clean(v); await v.context.close()
    })
    test('done when: an account of this browser, a file sent, and the file found in the area', async () => {
        const v = await visitor({ token: true }), { page } = v; await go(page, '/login/'); await page.click('#start'); await says(page, '#progress', /ready/)
        await M.toSend(page); await page.setInputFiles('#file', { name: 'made-up plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.click('#go'); await page.waitForSelector('#sent-note', { timeout: WAIT })
        await go(page, '/login/'); await says(page, '#last', /made-up plan\.txt/); assert.match(await page.innerText('#h-sent + p'), /One file sent from this browser/)
        assert.equal(await page.locator('#login a[href="/sent/"]').count(), 1); clean(v); await v.context.close()
    })
    test('its end after a day: on the next visit to a page that shows it, also after the browser was closed, everything of it is gone before the page runs', async () => {
        const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v; await go(page, '/login/'); await page.waitForSelector('#start')
        assert.deepEqual(await page.locator('input[name=ends]').evaluateAll(l => l.map(i => i.value)), ['day', 'never'], 'this tab is not offered yet')
        await page.focus('input[name=ends][value=never]'); await page.keyboard.press('ArrowUp'); assert.equal(await page.isChecked('input[name=ends][value=day]'), true)
        await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'start'); await page.keyboard.press('Enter'); await says(page, '#progress', /ready/)
        await page.evaluate(async () => {          // made in the account: a file sent and a contact; then the day is over while the browser is closed
            localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'made-up', kind: 'send-transfer', label: 'made-up.txt', value: 'id1/key', created: new Date().toISOString() }] }))
            const { contacts } = await import('/assets/app/keystore.js'); await contacts.put({ fingerprint: 'sha256:0011223344556677', publicText: 'to.madeup-public-key', name: 'Jo Example', from: 'made up', created: new Date().toISOString(), compared: false })
            localStorage.setItem('send.sgit.ai.account.until', new Date(Date.now() - 1000).toISOString())
        })
        await page.close(); const next = await v.context.newPage(); await go(next, '/sent/')
        await says(next, '#sent', /This browser sent no files yet/); assert.doesNotMatch(await next.innerText('main'), /made-up\.txt/, '/sent/ ended it before it showed anything')
        assert.deepEqual((await next.evaluate(() => Object.keys(localStorage))).filter(k => k !== 'send.sgit.ai.endpoint'), ['send.sgit.ai.account.ended'])
        await go(next, '/login/'); await says(next, '#ended', /Your account of this browser ended on .*, as you chose\. Everything of it is gone/)
        assert.deepEqual((await next.evaluate(async () => (await import('/assets/app/device.js')).left())).filter(x => !/send\.sgit\.ai\.endpoint/.test(x)), [], 'nothing of the account is left')
        await go(next, '/login/'); assert.equal(await next.locator('#ended').count(), 0, 'said once')
        assert.ok(await next.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await look(next, 'login-ended-320'); clean(v); await v.context.close()
    })
    test('end it: what goes and what it cannot do; keep it; take it with you as one file; then nothing is left', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.check('input[name=ends][value=never]'); await page.click('#start'); await says(page, '#progress', /ready/)
        if (await page.locator('#persist').count()) { await page.click('#stays summary'); await page.click('#persist'); await says(page, '#progress', /This browser said (yes|no)/) }
        await page.evaluate(() => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'made-up', kind: 'send-transfer', label: 'made-up.txt', value: 'id1/key', created: new Date().toISOString() }] })))
        await page.click('#remove'); await says(page, '#end', /End your account/); assert.match(await page.innerText('#login'), /still open for whoever has their picture/)
        await page.click('#keep'); await says(page, '#mine', /Your Send/); assert.ok(await account(page))
        await page.click('#remove'); const file = await M.saved(page, () => page.click('#take')); const taken = JSON.parse(String(file.body))
        assert.equal(taken.kind, 'send.sgit.ai/account'); assert.deepEqual(taken.entries.map(e => e.label), ['made-up.txt']); assert.match(file.name, /^send\.sgit\.ai-account-\d{4}-\d\d-\d\d\.json$/)
        await page.click('#end-now'); await says(page, '#progress', /Ended\. Send keeps nothing in this browser now\./); assert.equal(await page.evaluate(() => document.activeElement.id), 'start')
        assert.deepEqual(await page.evaluate(async () => (await import('/assets/app/device.js')).left()), [], 'nothing is left'); clean(v); await v.context.close()
    })
    test('a browser with things of Send from before: asked once to bring them in; not now starts nothing', async () => {
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.waitForSelector('#start')
        await page.evaluate(() => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'old', kind: 'send-transfer', label: 'older.txt', value: 'id1/key', created: '2026-12-01T10:00:00.000Z' }] })))
        await page.click('#start'); await says(page, '#bring', /Bring in what this browser has\?/); assert.match(await page.innerText('#login'), /one file that you sent[\s\S]*they go when it ends/)
        await page.click('#not-now'); await page.waitForSelector('#start'); assert.equal(await account(page), null)
        await page.click('#start'); await page.click('#bring-in'); await says(page, '#progress', /ready/); await says(page, '#last', /older\.txt/); clean(v); await v.context.close()
    })
})
