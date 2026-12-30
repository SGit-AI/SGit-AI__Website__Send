/* test_credit.mjs: the number at the top, the honesty box (Issues__Send #82): what is kept, where, and that nothing of it leaves the browser.
 *
 *   node --test tests/test_credit.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { start, end, visitor, go, look, noFault, countSteps, WWW, WAIT } from './browser.mjs'
import { PRICES, PAY } from '../website/assets/app/prices.mjs'

before(start, { timeout: WAIT }); after(end)
const KEY = 'send.sgit.ai.credit', kept = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY), put = (page, x) => page.evaluate(([k, x]) => localStorage.setItem(k, typeof x === 'string' ? x : JSON.stringify(x)), [KEY, x]), top = page => page.innerText('.row > .cr')
const today = () => new Date().toISOString().slice(0, 10)
async function sendText(page, text) { await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.click('#start-text'); await page.keyboard.type(text); await page.waitForSelector('#live-card[data-state=ready]', { timeout: WAIT }); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); if (await page.isVisible('#save-picture')) await page.click('#save-picture') }

describe('the number at the top (#82)', { concurrency: 2 }, () => {
    test('it starts at £5.00 and nothing is kept for looking; what is sent takes its price off, with the kind and the day alone; no request, and no note of the site, has any of it', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v, SECRET = 'tulip ladder 42', asked = []; page.on('request', r => asked.push(r.url() + ' ' + (r.postData() ?? ''))); await countSteps(v.context); await go(page, '/'); assert.equal(await top(page), '£5.00'); assert.equal(await kept(page), null)
        await sendText(page, SECRET); await page.waitForFunction(() => document.querySelector('.row > .cr').textContent !== '£5.00', null, { timeout: WAIT }); assert.equal(await top(page), `£${((500 - PRICES.secret) / 100).toFixed(2)}`); assert.deepEqual(await kept(page), { v: 1, left: 500 - PRICES.secret, list: [{ kind: 'secret', pence: PRICES.secret, at: today() }] })
        await page.click('#again'); await page.setInputFiles('#file', { name: 'made-up-name.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).list.length === 2, KEY, { timeout: WAIT })
        const e = await kept(page); assert.equal(e.left, 500 - PRICES.secret - PRICES.file); assert.deepEqual(e.list[0], { kind: 'file', pence: PRICES.file, at: today() }); assert.doesNotMatch(JSON.stringify(e), /made-up-name|tulip/)
        await page.waitForTimeout(500); assert.ok(!asked.some(a => /credit"|send\.sgit\.ai\.credit|"left"|"pence"/.test(a)), 'nothing of it in any request'); assert.deepEqual((await page.evaluate(() => window.__steps ?? [])).flat(9).filter(x => /credit|pence|£/.test(String(x))), []); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('no closed page, and none where something is opened, has the number, reads the entry or adds to it', async () => {
        const v = await visitor(), { page } = v
        for (const p of ['/open/', '/secret/', '/secret/share/', '/contacts/', '/tools/cards/', '/tools/photo-data/', '/briefing/', '/feedback/', '/pt/open/']) { const html = await readFile(path.join(WWW, p, 'index.html'), 'utf8').catch(() => ''); if (html) assert.doesNotMatch(html, /class="cr"/, p) }
        await go(page, '/secret/share/'); await page.evaluate(async () => (await import('/assets/app/credit.mjs')).note('secret')).catch(() => {}); assert.equal(await kept(page), null, 'the code itself refuses there')
        for (const p of ['/', '/send/', '/learn/', '/pt/', '/use/credit/']) assert.match(await readFile(path.join(WWW, p, 'index.html'), 'utf8'), /class="cr" href="\/(pt\/)?use\/credit\/"/, p); await v.context.close()
    })
    test('what stands in the storage is not trusted: a wrong entry is £5.00, and of the list only what is in the form, 50 at most, is shown, as text', async () => {
        const v = await visitor(), { page } = v; await go(page, '/use/credit/')
        for (const bad of ['no json', '[]', 'null', { v: 2, left: 1 }, { v: 1, left: '3' }, { v: 1, left: 4.5 }, { v: 1, left: 1e9 }, { v: 1, left: '<img src=x onerror=alert(1)>' }]) { await put(page, bad); await page.reload(); await page.waitForSelector('#credit-prices td'); assert.equal(await top(page), '£5.00', JSON.stringify(bad)); assert.equal(await page.innerText('#credit-left'), '£5.00') }
        const good = { kind: 'file', pence: 5, at: '2026-12-30' }; await put(page, { v: 1, left: -27, list: [{ ...good, kind: '<b>x</b>' }, { ...good, pence: -5 }, { ...good, at: '2026-12-30T10:00' }, null, 7, { ...good, name: 'holiday.jpg' }, ...Array.from({ length: 70 }, () => good)] }); await page.reload(); await page.waitForSelector('#credit-list li')
        assert.equal(await top(page), '-£0.27'); assert.ok(await page.locator('.row > .cr.minus').count()); assert.match(await page.innerText('#credit-says'), /Nothing stops/); assert.equal(await page.locator('#credit-list li').count(), 50); assert.doesNotMatch(await page.innerText('#credit-list'), /holiday|<b>/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('"Do not count this" gives it back once; "Clear this list" takes the list away and leaves the number; another tab follows; the prices come from one file; no button to pay without an address', async () => {
        const v = await visitor(), { page } = v, other = await v.context.newPage(); await go(page, '/use/credit/'); await put(page, { v: 1, left: 493, list: [{ kind: 'file', pence: 5, at: '2026-12-30' }, { kind: 'secret', pence: 2, at: '2026-12-29' }] }); await page.reload(); await go(other, '/learn/'); assert.equal(await top(other), '£4.93')
        await page.locator('#credit-list button').first().click(); assert.equal(await top(page), '£4.98'); assert.equal(await page.locator('#credit-list .off').count(), 1); assert.equal(await page.locator('#credit-list button').count(), 1); await other.waitForFunction(() => document.querySelector('.row > .cr').textContent === '£4.98', null, { timeout: WAIT })
        await page.click('#credit-clear button'); assert.equal(await page.locator('#credit-list li').count(), 0); assert.equal(await top(page), '£4.98'); assert.deepEqual(await kept(page), { v: 1, left: 498, list: [] })
        const rows = await page.locator('#credit-prices tr').allInnerTexts(); assert.equal(rows.length, Object.keys(PRICES).length); Object.values(PRICES).forEach((p, i) => assert.match(rows[i], new RegExp(p ? `${p}p\\s+${Math.floor(500 / p)} for £5` : 'Free')))
        assert.equal(await page.locator('a[href*="stripe" i]').count(), PAY ? 1 : 0); if (!PAY) { assert.equal(await page.getByRole('button', { name: /pay/i }).count(), 0); assert.match(await page.innerText('#credit-pay'), /not open yet/) } else assert.match(await page.getAttribute('#credit-pay a', 'rel'), /noopener noreferrer/)
        await v.context.close()
    })
    test('the prices stand in one file, and in no page of ours', async () => {
        const all = (await readdir(path.join(WWW, '../website/pages'), { recursive: true })).filter(f => /index\.(html|md)$/.test(f) && !/admin|articles|briefs/.test(f)); for (const f of all) assert.doesNotMatch(await readFile(path.join(WWW, '../website/pages', f), 'utf8'), /\b\d+p for (a|each)|costs \d+p\b/, f)
    })
    test('the page and the bar at 1280, 390 and 320, light and dark, English and Portuguese: one row, no sideways scroll, axe', async () => {
        for (const [width, scheme, at] of [[1280, 'light', '/use/credit/'], [1280, 'dark', '/pt/use/credit/'], [390, 'light', '/pt/use/credit/'], [320, 'dark', '/use/credit/']]) {
            const v = await visitor({ viewport: { width, height: 844 }, colorScheme: scheme }), { page } = v; await go(page, at); await put(page, { v: 1, left: -12345, list: [{ kind: 'file', pence: 5, at: '2026-12-30' }, { kind: 'paid', pence: 500, at: '2026-12-29' }] }); await page.reload(); await page.waitForSelector('#credit-list li'); await page.waitForTimeout(400)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); assert.equal(await page.isVisible('.row > .cr'), width >= 412)
            if (at.startsWith('/pt')) assert.doesNotMatch(await page.innerText('main'), /\b(the|you|your|and|with|this|nothing|price|free|December)\b/i); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.credit ol')).listStyleType), 'decimal'); assert.match(await page.innerText('nav.site .nl.here'), /Pr/); await noFault(page, `credit-${width}-${scheme}`); await look(page, `credit-${width}-${scheme}`); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('the bar stays one line at every width, with a persona and without: the number goes first when there is no room, and the other language is always there', async () => {
        const v = await visitor(), { page } = v
        for (const at of ['/use/credit/', '/pt/use/credit/']) for (const who of [false, true]) {
            await go(page, at); await put(page, { v: 1, left: -1234, list: [] }); await page.evaluate(who => { sessionStorage.clear(); if (who) sessionStorage.setItem('send.sgit.ai.acct.tab', JSON.stringify({ id: 'x', name: 'Given Ongoing Longname' })) }, who); await page.reload(); await page.waitForTimeout(200)
            for (const width of [320, 380, 390, 414, 411, 412, 430, 450, 480, 559, 560, 600, 649, 650, 700, 800, 1024, 1159, 1160, 1280]) {
                await page.setViewportSize({ width, height: 800 }); const middles = await page.evaluate(() => [...document.querySelectorAll('nav.site .row > *')].map(e => e.getBoundingClientRect()).filter(b => b.height > 5 && b.height < 80).map(b => b.top + b.height / 2))
                assert.ok(Math.max(...middles) - Math.min(...middles) < 8, `${at} ${width} persona ${who}: ${middles.map(Math.round)}`); assert.equal(await page.isVisible('.row > .cr'), width >= (who ? 390 : 412), `${width} ${who}`); assert.equal(await page.locator('.sg-lang a:visible').count(), width < 380 ? 1 : 2, 'both languages stay (676)'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); assert.equal(await page.isVisible('.nav-items .cr'), false)
            }
            await page.setViewportSize({ width: 360, height: 800 }); await page.click('.nav-toggle'); assert.ok(await page.isVisible('.nav-items .cr'), 'in the menu, where the bar has no room'); assert.equal(await page.innerText('.nav-items .cr'), '-£12.34')
        }
        await v.context.close()
    })
    test('the counting of the site says the same with the entry and without it', async () => {
        const said = []; for (const entry of [null, { v: 1, left: -900, list: [{ kind: 'file', pence: 5, at: '2026-12-30' }] }]) {
            const v = await visitor({ acceptDownloads: true }), { page } = v, asked = []; page.on('request', r => { if (r.method() !== 'GET') asked.push(r.postData() ?? '') }); await countSteps(v.context); await go(page, '/'); if (entry) await put(page, entry); await page.reload(); await sendText(page, 'tulip ladder 42'); await page.waitForTimeout(500)
            said.push(await page.evaluate(() => JSON.stringify(window.__steps))); assert.ok(!asked.some(a => /pence|-900|credit"/.test(a))); await v.context.close()
        }
        assert.equal(said[0], said[1]); assert.ok(said[0].length > 5)
    })
    test('a persona and the number: the file of a persona, which is also what goes to Google Drive, has nothing of it, and the page says so; the number is one for this browser, with a persona and without', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v; await go(page, '/use/credit/'); assert.match(await page.innerText('main'), /It does not go along with a persona: not in its file, and not to Google Drive\./); await put(page, { v: 1, left: 377, list: [{ kind: 'file', pence: 123, at: '2026-12-30' }] })
        await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.start('never', { name: 'Made Up' }); const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(); await (await import('/assets/app/mykey.js')).firstKey(send) })
        await go(page, '/login/'); await page.waitForSelector('#take-file', { timeout: WAIT }); assert.equal(await top(page), '£3.77'); const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#take-file')]), body = await readFile(await d.path(), 'utf8')
        assert.match(body, /Made Up/); assert.doesNotMatch(body, /credit|pence|377|"left"/); assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes('credit')).join()), KEY, 'one entry, and none inside a persona'); await v.context.close()
    })
    test('nothing breaks with no JavaScript, nor where the browser gives no storage: the bar says £5.00, and a secret goes as before', async () => {
        const n = await visitor({ javaScriptEnabled: false }); await go(n.page, '/use/credit/'); assert.equal(await n.page.innerText('.row > .cr'), '£5.00'); assert.match(await n.page.textContent('main noscript'), /needs JavaScript/); await n.context.close()
        const v = await visitor({ acceptDownloads: true }), { page } = v; await page.addInitScript(() => { if (location.origin === 'null') return; const set = Storage.prototype.setItem, get = Storage.prototype.getItem; Storage.prototype.setItem = function (k, x) { if (String(k).includes('credit')) throw new DOMException('no room', 'QuotaExceededError'); return set.call(this, k, x) }; Storage.prototype.getItem = function (k) { if (String(k).includes('credit')) throw new DOMException('no', 'SecurityError'); return get.call(this, k) } })
        await go(page, '/'); await sendText(page, 'tulip ladder 42'); await page.waitForTimeout(400); assert.equal(await top(page), '£5.00'); await go(page, '/use/credit/'); assert.equal(await page.innerText('#credit-left'), '£5.00'); assert.equal(await page.locator('#credit-prices tr').count(), 3); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('where sending lowers the number, no page says a bare "Free": it says "Free*", and leads to what that means, in both languages', async () => {
        for (const pt of ['', 'pt/']) for (const n of (await readdir(path.join(WWW, pt, 'use-cases'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name)) {
            const html = await readFile(path.join(WWW, pt, 'use-cases', n, 'index.html'), 'utf8'), says = /<p class="u-free">([\s\S]*?)<\/p>/.exec(html)?.[1]; if (!says) continue
            if (/class="cr"/.test(html)) assert.match(says, /^<a href="\/(pt\/)?use\/credit\/">(Free|Grátis)\*<\/a>/, pt + n); else assert.doesNotMatch(says, /\*/, pt + n)
        }
    })
})
