/* test_usage.mjs: the log of what somebody did, and what it cost (Issues__Send #82): on for everybody, said in one line at the first visit, and off with one press; not in a driven browser, which these tests are unless they say that a person sits there; a strict form, no word of anybody in it, and nothing of it leaves the browser.
 *
 *   node --test tests/test_usage.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { start, end, visitor, go, look, countSteps, WWW, WAIT, saved } from './browser.mjs'
import { pt } from './lang.mjs'

before(start, { timeout: WAIT }); after(end)
const ON = 'send.sgit.ai.used-on', PRE = 'send.sgit.ai.used.', all = page => page.evaluate(p => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith(p))), 'send.sgit.ai.used'), top = page => page.innerText('.row > .cr')
const today = page => page.evaluate(() => { const d = new Date(), n = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}` }), lines = async page => JSON.parse(await page.evaluate(k => localStorage.getItem(k), PRE + await today(page)) ?? '[]')
const on = context => context.addInitScript(k => { if (location.protocol.startsWith('http') && !sessionStorage.getItem('was')) { sessionStorage.setItem('was', '1'); if (localStorage.getItem(k) === null && !localStorage.getItem('never')) localStorage.setItem(k, 'yes') } }, ON)
const topIs = async (page, want) => { await page.waitForFunction(w => document.querySelector('.row > .cr').innerText === w, want, { timeout: WAIT }).catch(() => {}); assert.equal(await top(page), want) }
const wait = (page, n) => page.waitForFunction(([p, n]) => Object.keys(localStorage).filter(k => /\d{4}-\d\d-\d\d$/.test(k) && k.startsWith(p)).reduce((a, k) => a + JSON.parse(localStorage.getItem(k)).length, 0) >= n, [PRE, n], { timeout: WAIT })
const code = async () => { const r = (await readdir(path.join(WWW, 'r'))); for (const id of r) try { return await import(path.join(WWW, 'r', id, 'assets/usage/units.mjs')) } catch { /* an older release */ } throw new Error('units.mjs is not built') }
/** The line of the first visit in Portuguese, from the list of words: a translation stands in one place only. */
const PT_LINE = new RegExp('^' + pt('This browser keeps a list of what you do here, and what it costs: {} a page, {} a press. Only this browser has it. You start with £5.00, and nobody has to pay.', '1p', '0.1p').replaceAll('.', '\\.'))
/** A browser in which a person sits, and not a test. */
const person = async (o = {}) => { const v = await visitor({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', ...o }); await v.context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } }); return v }

describe('the log of usage (#82)', { concurrency: 3 }, () => {
    test('for a driven browser and a robot there is nothing of it: no code is loaded, nothing is written, and the page of the number is as it was', async () => {
        const v = await visitor(), { page } = v, asked = []; page.on('request', r => asked.push(r.url())); for (const p of ['/', '/use/credit/', '/learn/']) await go(page, p); await page.waitForTimeout(300)
        assert.ok(!asked.some(a => /usage\//.test(a))); assert.deepEqual(await all(page), {}); assert.equal(await page.locator('.used-box').count(), 0); await v.context.close()
    })
    test('no amount stands at the top, on /use/credit/ or on /sent/used/ before the real one is known, and the place keeps its width, on a slow connection too; where the code does not come, there is no amount; and switched off, the number is there at once', async () => {
        for (const width of [1280, 430]) for (const at of ['/learn/', '/pt/learn/', '/use/credit/', '/sent/used/']) {
            const { page, context } = await person({ viewport: { width, height: 800 } }); await on(context); let come; const held = new Promise(r => { come = r })
            await context.addInitScript(() => { if (!localStorage.getItem('was-here')) { localStorage.setItem('was-here', '1'); const d = new Date(), n = x => String(x).padStart(2, '0'); localStorage.setItem(`send.sgit.ai.used.${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`, JSON.stringify([{ t: 1, u: 'page', p: '/learn/', c: 10 }, { t: 1, u: 'page', p: '/learn/', c: 10 }])) } })
            await context.route(/assets\/usage\/log\.mjs/, async r => { await held; await r.continue() }); await go(page, at); await page.waitForFunction(() => document.readyState !== 'loading' && window.sendCredit, null, { timeout: WAIT }); await page.waitForTimeout(300)
            const all = () => page.evaluate(() => ({ top: [...document.querySelectorAll('.cr')].map(c => [...c.childNodes].filter(n => n.nodeName !== 'NOSCRIPT').map(n => n.textContent).join('').trim() + (/\d/.test(c.getAttribute('aria-label')) ? '!' : '')), big: document.getElementById('credit-left')?.innerText.trim() ?? '', left: document.getElementById('used-credit')?.innerText.trim() ?? '', wide: document.querySelector('.row > .cr').getBoundingClientRect().width }))
            const was = await all(); assert.ok(was.top.every(x => x === ''), `${at}: ${was.top}`); assert.equal(was.big + was.left, '', at); come()
            await page.waitForFunction(() => /^£4\.97$/.test(document.querySelector('.row > .cr').textContent), null, { timeout: WAIT }); const is = await all(); assert.ok(Math.abs(is.wide - was.wide) < .6, `${at} ${width}: ${was.wide} then ${is.wide}`)
            assert.match(await page.getAttribute('.row > .cr', 'aria-label'), /: £4\.97$/); if (at === '/use/credit/') await page.waitForFunction(() => document.getElementById('credit-left').textContent === '£4.97', null, { timeout: WAIT }); if (at === '/sent/used/') assert.match(is.left, /^£4\.97 /); await context.close()
        }
        const lost = await person(); await on(lost.context); await lost.context.route(/assets\/usage\/log\.mjs/, r => r.abort()); await go(lost.page, '/learn/'); await lost.page.waitForTimeout(600); assert.equal((await top(lost.page)).trim(), ''); assert.equal(await lost.page.getAttribute('.row > .cr', 'href'), '/use/credit/'); await lost.context.close()
        const off = await person(), asked = []; off.page.on('request', r => asked.push(r.url())); await off.context.addInitScript(k => { try { localStorage.setItem(k, 'no') } catch { /* about:blank */ } }, ON); await go(off.page, '/learn/'); await off.page.waitForFunction(() => document.querySelector('.row > .cr').textContent === '£5.00', null, { timeout: WAIT }); assert.ok(!asked.some(a => /usage\//.test(a))); await off.context.close()
    })
    test('the first cost notice leaves the main actions clear on phones (#1174)', async () => {
        for (const at of ['/', '/pt/', '/drive/', '/pt/drive/', '/open/', '/open/?lang=pt', '/login/', '/pt/login/']) {
            const pt = at.startsWith('/pt/') || at.endsWith('lang=pt')
            const { page, context } = await person({ viewport: { width: 320, height: 760 }, colorScheme: pt ? 'dark' : 'light' })
            try {
                await go(page, at)
                const line = page.locator('#used-first')
                await line.waitFor({ timeout: WAIT })
                await page.evaluate(() => document.fonts.ready)
                assert.equal(await line.locator('a').getAttribute('href'), pt ? '/pt/use/credit/' : '/use/credit/', at)
                for (const width of [320, 360, 390, 1280, 320]) {
                    await page.setViewportSize({ width, height: 760 })
                    const box = await line.evaluate(el => {
                        const b = el.getBoundingClientRect(), main = document.querySelector('main')
                        const covered = [...main.querySelectorAll('button, a, input, [role="button"]')].filter(c => !el.contains(c))
                            .map(c => c.getBoundingClientRect()).some(r => r.width && r.height && r.top < b.bottom && r.bottom > b.top)
                        const first = document.querySelector('[data-costs-after]')          // where somebody opens what they got, the line comes after it
                        return { after: first && Math.abs(first.getBoundingClientRect().bottom - b.top) < 2, position: getComputedStyle(el).position, height: b.height, right: b.right, top: b.top, bottom: b.bottom,
                            header: document.querySelector('.sg-header').getBoundingClientRect().bottom,
                            main: main.getBoundingClientRect().top, covered, fits: el.scrollWidth <= el.clientWidth }
                    })
                    const why = at + ' at ' + width + ' ' + JSON.stringify(box)
                    if (width === 1280) { assert.equal(box.position, 'fixed', why); continue }
                    assert.ok(box.height > 0 && (box.after ?? (box.top >= box.header - 1 && box.bottom <= box.main + 1)), why); assert.equal(box.after !== null, at.startsWith('/open/'), why)
                    assert.ok(box.fits && box.right <= width && !box.covered, why)
                }
                await line.getByRole('button').click()
                await line.waitFor({ state: 'detached', timeout: WAIT })
            } finally { await context.close() }
        }
    })
    test('a person: one line at the first visit, in the page as it is, before the one of the persona; it goes with the cross and does not come back; each page counts from the first (Dinis Cruz, 31 December 2026)', async () => {
        for (const [at, words, scheme, width] of [['/learn/', /^This browser keeps a list of what you do here, and what it costs: 1p a page, 0\.1p a press\. Only this browser has it\. You start with £5\.00, and nobody has to pay\. See the list/, 'light', 1280], ['/pt/learn/', PT_LINE, 'dark', 390], ['/open/', /^This browser keeps a list/, 'light', 320], ['/secret/', /^This browser keeps a list/, 'dark', 390]]) {
            const v = await person({ viewport: { width, height: 800 }, colorScheme: scheme }), { page } = v; await go(page, at); const line = page.locator('#used-first'); await line.waitFor({ timeout: WAIT }); await wait(page, 1); assert.match((await line.innerText()).replace(/\s+/g, ' '), words); assert.equal(await line.locator('a').getAttribute('href'), at.startsWith('/pt') ? '/pt/use/credit/' : '/use/credit/')
            await page.waitForTimeout(1500); assert.equal(await page.locator('.first-line').count(), 1, 'one line at a time'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await look(page, `usage-first${at.replaceAll('/', '-')}${width}`)
            await line.getByRole('button').click(); await line.waitFor({ state: 'detached' }); if (at.endsWith('learn/')) await page.locator('#first-line').waitFor({ timeout: WAIT }); assert.equal((await all(page))[ON], 'yes'); const n = (await lines(page)).filter(x => x.u === 'page').length; assert.equal(n, 1); await go(page, '/learn/'); await wait(page, 2); await page.waitForTimeout(300); assert.equal(await line.count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('on a phone the line has a place of its own under the bar, and lies over nothing, at the top and further down; on a wide window it stays at the lower edge (#1174)', async () => {
        const under = p => p.evaluate(() => { const own = document.querySelector('#used-first'), l = own.getBoundingClientRect(); return [...document.querySelectorAll('main, main :is(a, button, label, input, select, textarea, summary), footer a')].filter(e => !own.contains(e) && !e.contains(own) && e.checkVisibility() && [...e.getClientRects()].some(r => r.width && r.bottom > l.top + 1 && r.top < l.bottom - 1)).map(e => e.id || e.innerText.slice(0, 40)) })
        await Promise.all([[320, 568], [360, 640], [390, 664]].map(async ([width, height]) => {
            const v = await person({ viewport: { width, height }, isMobile: true, hasTouch: true }), { page } = v
            for (const at of ['/', '/pt/', '/send/', '/pt/send/', '/open/', '/drive/', '/pt/drive/', '/login/', '/keys/', '/settings/']) {
                await go(page, at); await page.locator('#used-first').waitFor({ timeout: WAIT }); const name = `${at} at ${width}`; assert.deepEqual(await under(page), [], name); assert.ok(await page.evaluate(() => Math.abs(document.querySelector('#used-first').getBoundingClientRect().top - (document.querySelector('[data-costs-after]') ?? document.querySelector('.sg-header')).getBoundingClientRect().bottom) < 2), name)
                for (const y of [300, 1e6]) { await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(50); assert.deepEqual(await under(page), [], `${name}, further down`) }
            }
            assert.deepEqual(v.faults, []); await v.context.close()
        }))
        const w = await person(); await go(w.page, '/learn/'); await w.page.locator('#used-first').waitFor({ timeout: WAIT }); assert.ok(await w.page.evaluate(() => Math.abs(document.querySelector('#used-first').getBoundingClientRect().bottom - innerHeight) < 2)); await w.context.close()
    })
    for (const [lang, at, options] of [['English', '/open/', {}], ['Portuguese', '/open/?lang=pt', { locale: 'pt-PT' }]]) test(`${lang}: whoever opens a letter on a phone reads the letter first, then its buttons, and then what things cost; and it is there again at the top of the next page (#1174, #1127)`, async () => {
        const size = { viewport: { width: 412, height: 839 }, isMobile: true, hasTouch: true }, a = await visitor(size); await go(a.page, '/use-cases/write-to-each-other/'); await a.page.click('#letter-new'); await a.page.fill('#lo-text', 'Dear Maren,\nThe spare key is with the neighbour.'); await a.page.waitForSelector('#lo-pic[data-state=ready]', { timeout: WAIT }); const file = await saved(a.page, () => a.page.click('#lo-save')); await a.context.close()
        const v = await person({ ...size, ...options }), { page } = v, line = page.locator('#used-first'); await go(page, at); await line.waitFor({ timeout: WAIT }); await page.setInputFiles('#open-picture', { name: 'letter.png', mimeType: 'image/png', buffer: file.body }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); await line.waitFor({ timeout: WAIT })
        const y = await page.evaluate(() => ['#read-text', '#read-next-link', '#used-first'].map(s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.top, b.bottom] })); assert.ok(y[0][1] < y[1][0] && y[1][1] < y[2][0], JSON.stringify(y)); assert.ok(y[0][1] < 839, 'the letter is in the first screen: ' + JSON.stringify(y))
        await go(page, '/learn/'); await line.waitFor({ timeout: WAIT }); assert.ok(await page.evaluate(() => Math.abs(document.querySelector('#used-first').getBoundingClientRect().top - document.querySelector('.sg-header').getBoundingClientRect().bottom) < 2)); assert.deepEqual(v.faults, []); await v.context.close()
    })
    for (const [lang, options] of [['English', {}], ['Portuguese', { locale: 'pt-PT' }]]) test(`${lang}: the page of secrets has two jobs: whoever opens reads what things cost after the box, whoever makes one before the form, also with Back (#1174, #1127)`, async () => {
        const v = await person({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, ...options }), { page } = v, line = page.locator('#used-first'); await go(page, `/secret/${lang === 'English' ? '' : '?lang=pt'}`); await line.waitFor({ timeout: WAIT })
        const under = async (sel, why) => { await page.waitForFunction(s => Math.abs(document.querySelector('#used-first').getBoundingClientRect().top - document.querySelector(s).getBoundingClientRect().bottom) < 2, sel, { timeout: WAIT }).catch(() => assert.fail(why)); assert.equal(await line.count(), 1, why) }
        await under('.h-stage', 'who opens'); await page.click('#doors a[href*="/secret/share/"]'); await page.waitForSelector('.sealed[data-step=make]', { timeout: WAIT }); await under('.sg-header', 'who makes one')
        await page.goBack(); await page.waitForSelector('.sealed[data-step=open]', { timeout: WAIT }); await under('.h-stage', 'Back to the box'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('whoever has scrolled on a phone before the line comes sees nothing move (#1174)', async () => {
        for (const holds of [true, false]) {          // false: a browser that does not hold the page by itself, as Safari
            const v = await person({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }), { page } = v; let free; const wait = new Promise(ok => { free = ok }); await page.route('**/assets/first-line.css*', async r => { await wait; await r.continue() })
            if (!holds) await v.context.addInitScript(() => { const s = CSS.supports.bind(CSS); CSS.supports = (...a) => a[0] === 'overflow-anchor' ? false : s(...a); document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.overflowAnchor = 'none' }) })
            await go(page, '/learn/'); await page.evaluate(() => scrollTo({ top: 400, behavior: 'instant' })); await page.waitForTimeout(100); const y = () => page.evaluate(() => document.querySelector('main').getBoundingClientRect().top), was = await y(); free(); await page.locator('#used-first').waitFor({ state: 'attached', timeout: WAIT }); await page.waitForTimeout(200)
            assert.ok(Math.abs(await y() - was) < 2, `${holds}: ${was} and now ${await y()}`); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('a person on the page of the number: no line, for the page says it; "Stop" holds on the next pages, and nothing is asked again; a robot is left alone', async () => {
        const v = await person(), { page } = v; await go(page, '/use/credit/'); await page.waitForSelector('.used-box li'); assert.equal(await page.locator('#used-first').count(), 0); assert.equal((await lines(page)).length, 1); assert.equal(await top(page), '£4.99'); assert.match(await page.innerText('.used-box'), /This stops your list, and not our count of steps\. That one has a switch of its own: What this site counts\./); await page.getByRole('button', { name: 'Stop writing it down' }).click(); assert.equal(await top(page), '£5.00'); assert.match(await page.innerText('.used-box'), /Switched off: pages and presses are not written down, and cost nothing\./); assert.doesNotMatch(await page.innerText('.used-box'), /false|This stops your list/)
        const kept = await all(page); await go(page, '/learn/'); await page.waitForTimeout(500); assert.deepEqual(await all(page), kept); assert.equal(await page.locator('#used-first').count(), 0); await go(page, '/use/credit/'); await page.getByRole('button', { name: 'Write down what I do here' }).click(); await wait(page, 3); assert.equal((await all(page))[ON], 'yes'); assert.deepEqual(v.faults, []); await v.context.close()
        const r = await person({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }); await go(r.page, '/learn/'); await r.page.waitForTimeout(500); assert.deepEqual(await all(r.page), {}); assert.equal(await r.page.locator('#used-first').count(), 0); await r.context.close()
    })
    test('an address alone switches nothing on; the button does, each page and each press goes down in the form, also a page again and Back, and "Stop" stops it', async () => {
        const v = await visitor(), { page } = v; await go(page, '/use/credit/?try=usage'); await page.waitForSelector('.used-box'); assert.deepEqual(await all(page), {})
        await page.getByRole('button', { name: 'Write down what I do here' }).click(); await wait(page, 1); await go(page, '/learn/'); await wait(page, 2); await page.reload(); await wait(page, 3); assert.equal(await top(page), '£4.97')
        await page.locator('main h1').click(); const n = (await lines(page)).length; await page.locator('nav.site .nl').first().focus(); await page.evaluate(() => { const b = document.createElement('button'); document.body.append(b); b.click(); b.remove() }); assert.ok((await lines(page)).every(x => x.u === 'page') && n === 3, 'a press on nothing, and one that a script made, are no presses')
        await go(page, '/use/credit/'); await page.waitForSelector('.used-box li'); const got = await lines(page); for (const x of got) { assert.deepEqual(Object.keys(x), ['t', 'u', 'p', 'c']); assert.ok(x.t >= 0 && x.t < 24) }
        await page.getByRole('button', { name: 'The bill' }).click(); const more = await lines(page); assert.deepEqual([more.at(-1).u, more.at(-1).p, more.at(-1).c], ['press', '/use/credit/', 1])
        await page.getByRole('button', { name: 'Stop writing it down' }).click(); const still = await all(page); await go(page, '/learn/'); await page.waitForTimeout(300); assert.equal(still[ON], 'no'); assert.deepEqual(await all(page), still); assert.equal(await top(page), '£5.00'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('closed pages write one line and no press, and what is private has no name; the page after a payment writes nothing', async () => {
        const v = await visitor(), { page } = v; await on(v.context); let n = 0
        for (const [p, says] of [['/tools/uuid/', '/tools/uuid/'], ['/secret/share/', 'private'], ['/open/', 'private'], ['/tools/read-a-key/', 'private'], ['/keys/', 'private'], ['/login/', 'private'], ['/contacts/', 'private'], ['/pt/learn/', '/learn/']]) {
            await go(page, p); await wait(page, ++n); if (p !== '/pt/learn/') { await page.locator('button:visible, summary:visible').first().click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(100) } const l = await lines(page); assert.equal(l.length, n, `${p}: one line`); assert.deepEqual([l.at(-1).u, l.at(-1).p], ['page', says], p)
        }
        await go(page, '/use/credit/thanks/?session_id=cs_test_made0up'); await page.waitForTimeout(300); assert.equal((await lines(page)).length, n); assert.doesNotMatch(JSON.stringify(await all(page)), /secret|open|keys|login|contacts|cs_test/); await v.context.close()
    })
    test('a password that is sent: one line at its price and not a press beside it, no word of it anywhere, and nothing of the log in a request or in what the site counts', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v, asked = []; await on(v.context); page.on('request', r => asked.push(r.url() + ' ' + (r.postData() ?? ''))); await countSteps(v.context); await go(page, '/?made=up#tulip-hash'); await wait(page, 1)
        await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.click('#start-text'); await page.keyboard.type('tulip ladder 42'); await page.waitForSelector('#live-card[data-state=ready]', { timeout: WAIT }); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); if (await page.isVisible('#save-picture')) await page.click('#save-picture')
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).some(x => x.j === 'pass-a-password'), PRE + await today(page), { timeout: WAIT }); const l = await lines(page), kept = JSON.stringify(await all(page)); const i = l.findIndex(x => x.j), { t, ...job } = l[i]; assert.deepEqual(job, { j: 'pass-a-password', s: ['type', 'picture', 'hand-over'], e: 'done', c: 20 }); assert.equal(i, 0, 'the page and the presses are in the job'); assert.ok(l.slice(1).every(x => x.u === 'press'), 'a press after it is a press'); assert.doesNotMatch(kept, /tulip|ladder|made|hash|go"|save"/)
        assert.equal(await top(page), '£4.98')
        await page.waitForTimeout(400); assert.ok(!asked.some(a => /ai\.used|"u":"(page|press)"/.test(a))); assert.deepEqual((await page.evaluate(() => window.__steps ?? [])).flat(9).filter(x => /press|used|"c"/.test(String(x))), []); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file, from start to end: its steps count on the way, 5p in all when it worked, half way only the steps, and nothing when it failed', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v, file = { name: 'made-up-name.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }, pick = async () => { await page.setInputFiles('#file', file); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }) }, jobs = async () => (await lines(page)).filter(x => x.j).map(({ t, ...x }) => x)
        await on(v.context); await go(page, '/send/'); await wait(page, 1); await pick(); await page.waitForFunction(() => window.sendUsed === 20, null, { timeout: WAIT }); assert.deepEqual(await jobs(), [], 'it is written down when it ends'); await go(page, '/learn/'); await page.waitForFunction(() => window.sendUsed === 20, null, { timeout: WAIT }); assert.deepEqual((await jobs())[0], { j: 'send-a-file', s: ['open', 'choose'], e: 'stopped', c: 10 }); assert.ok(!(await lines(page)).some(x => x.p === '/send/'), 'the page is in the job')
        await go(page, '/send/'); await pick(); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).filter(x => x.j).length === 2, PRE + await today(page), { timeout: WAIT }); assert.deepEqual((await jobs())[1], { j: 'send-a-file', s: ['open', 'choose', 'way', 'encrypt', 'hand-over'], e: 'done', c: 50 })
        assert.equal(await page.evaluate(() => window.sendUsed), 20, 'one step job that stopped, and one page: the 5p went off the other entry'); assert.equal(await top(page), '£4.93')
        await go(page, '/learn/'); await page.waitForFunction(() => window.sendUsed === 30, null, { timeout: WAIT }); await page.evaluate(async () => { const f = x => document.dispatchEvent(new CustomEvent('send-job', { detail: x })); f(['send-a-file', 'choose']); f(['send-a-file', 'choose']); f(['send-a-file', 'nothing']); f(['toString', 'open']); f(null); f([null, 'failed']) }); assert.deepEqual((await jobs())[2], { j: 'send-a-file', s: ['open', 'choose'], e: 'failed', c: 0 }); assert.doesNotMatch(JSON.stringify(await all(page)), /made-up/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    // From the round for v0.2.77 (cl-1.send.qa, 31 December 2026)
    const plan = { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }, choose = async (page, way) => { await page.setInputFiles('#file', plan); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check(`input[name=via][value=${way}]`); await page.waitForSelector('#go:not([disabled])', { timeout: WAIT }) }, jobsOf = async page => (await lines(page)).filter(x => x.j)
    test('a file that went through Send, with an access key, is not "not finished"', async () => {
        const v = await visitor({ token: true }), { page } = v; await on(v.context); await go(page, '/send/'); await wait(page, 1); await choose(page, 'transfer'); await page.click('#go'); await page.waitForSelector('#sent-note', { state: 'attached', timeout: WAIT }); await page.waitForTimeout(800); await go(page, '/learn/'); await page.waitForTimeout(400)
        assert.deepEqual((await jobsOf(page)).filter(x => x.e !== 'done'), [], 'it was sent'); await v.context.close()
    })
    test('Cancel, and then it is sent: one job costs no more than its price', async () => {
        const v = await visitor({ token: true }), { page } = v; await on(v.context); await go(page, '/send/'); await wait(page, 1); await choose(page, 'transfer'); let free, there; const held = new Promise(ok => { free = ok }), came = new Promise(ok => { there = ok })
        await v.context.route('**/api/transfers/create**', async r => { if (r.request().method() !== 'POST') return r.continue(); there(); await held; return r.continue().catch(() => {}) }); await page.click('#go'); await came; await page.click('#send-cancel'); setTimeout(free, 200); await page.waitForSelector('#send-form:not([data-sending])', { timeout: WAIT })
        await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).some(x => x.e === 'done'), PRE + await today(page), { timeout: WAIT }); const sum = (await jobsOf(page)).reduce((a, x) => a + x.c, 0); assert.ok(sum <= 50, `${sum / 10}p for one file of 5p`); await v.context.close()
    })
    test('away in the middle and Back, and the browser kept the page: its steps are not charged again', async () => {
        const v = await visitor(), { page } = v; await on(v.context); await go(page, '/send/'); await wait(page, 1); await choose(page, 'picture'); await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })) })
        await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).some(x => x.e === 'done'), PRE + await today(page), { timeout: WAIT }); const sum = (await jobsOf(page)).reduce((a, x) => a + x.c, 0); assert.ok(sum <= 50, `${sum / 10}p for one file of 5p`); await v.context.close()
    })
    test('switched off in the middle of a job and on again: what was begun before costs nothing any more', async () => {
        const v = await visitor(), { page } = v, other = await v.context.newPage(); await on(v.context); await go(page, '/send/'); await wait(page, 1); await choose(page, 'picture'); await go(other, '/use/credit/'); await other.getByRole('button', { name: 'Stop writing it down' }).click(); await page.waitForFunction(() => window.sendUsed === 0, null, { timeout: WAIT })
        await other.getByRole('button', { name: 'Write down what I do here' }).click(); await page.waitForTimeout(300); await go(page, '/learn/'); await page.waitForTimeout(400); assert.deepEqual((await jobsOf(page)).filter(x => x.c > 0), []); await v.context.close()
    })
    test('an example of ours that is chosen is no step of a job: the bill says "chosen" where the count does (cl-1.send.dev-ops, 31 December 2026)', async () => {
        const v = await visitor(), { page } = v; await on(v.context); await go(page, '/send/'); await wait(page, 1); await page.click('#examples [data-try]'); await page.waitForSelector('#picked li', { timeout: WAIT }); await page.waitForTimeout(400); await go(page, '/learn/'); await wait(page, 2); assert.deepEqual(await jobsOf(page), []); assert.ok((await lines(page)).some(x => x.u === 'page' && x.p === '/send/')); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('what stands in the storage is not trusted: only what is in the form is counted and shown, as text', async () => {
        const v = await visitor(), { page } = v; await go(page, '/use/credit/?try=usage'); const d = await today(page), good = { t: 9, u: 'page', p: '/learn/', c: 10 }
        const bad = [null, 7, 'x', { ...good, t: 24 }, { ...good, t: 9.5 }, { ...good, u: '<b>x</b>' }, { ...good, u: 'constructor' }, { ...good, p: '<img src=x onerror=alert(1)>' }, { ...good, p: '/not/ours/' }, { ...good, p: 'toString' }, { ...good, c: -5 }, { ...good, c: 1001 }, { ...good, c: '10' }, { ...good, u: 'send-a-file' }, { t: 9, j: 'toString', s: [], e: 'done', c: 5 }, { t: 9, j: 'send-a-file', s: ['<b>'], e: 'done', c: 5 }, { t: 9, j: 'send-a-file', s: ['open', 'open'], e: 'done', c: 5 }, { t: 9, j: 'send-a-file', s: [], e: 'x', c: 5 }]
        await page.evaluate(([on, pre, d, list]) => { localStorage.setItem(on, 'yes'); localStorage.setItem(pre + d, JSON.stringify(list)); localStorage.setItem(pre + 'days', '{"v":1,"before":"1e9","days":{"2026-01-01":{"page":["x",1]},"<b>":{}}}'); localStorage.setItem(pre + 'worth', '{"page /learn/":7,"<b>":0,"press":2}') }, [ON, PRE, d, [...bad, { ...good, name: 'holiday.jpg' }]])
        await page.reload(); await page.waitForSelector('.used-box li'); await wait(page, 2); assert.equal(await page.locator('.used-box li').count(), 2); assert.equal(await top(page), '£4.98'); assert.doesNotMatch(JSON.stringify(await lines(page)), /holiday|<|ours/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the list has no buttons on its lines; the bill changes an item only when somebody asks for it, and the number follows; "Clear" takes the lines and leaves the number', async () => {
        const v = await visitor(), { page } = v; await go(page, '/use/credit/?try=usage'); const d = await today(page); await page.evaluate(([on, pre, d]) => { localStorage.setItem(on, 'yes'); localStorage.setItem(pre + d, JSON.stringify(Array.from({ length: 20 }, () => ({ t: 9, u: 'page', p: '/learn/', c: 10 })))) }, [ON, PRE, d]); await page.reload(); await wait(page, 21); await page.waitForSelector('.used-box li')
        assert.equal(await top(page), '£4.79'); assert.equal(await page.locator('.used-box li button').count(), 0); await page.getByRole('button', { name: 'The bill' }).click(); assert.equal(await page.locator('.used-box tbody button').count(), 0); await page.getByRole('button', { name: 'Make changes' }).click(); assert.equal(await page.locator('.used-edit').count(), 0)
        await page.locator('.used-box tbody button', { hasText: '/learn/' }).click(); await page.locator('.used-edit select').selectOption('0'); const before = await top(page); assert.match(before, /^£4\.9[89]$/); await page.getByRole('button', { name: 'Clear this list' }).click(); assert.equal(await page.locator('.used-box li').count(), 0); const kept = await all(page); assert.ok(!Object.keys(kept).some(k => /\d$|worth$/.test(k))); assert.ok(Math.abs(Number(before.slice(1)) - Number((await top(page)).slice(1))) < .011); await v.context.close()
    })
    test('the bill and the number say the same: a press at half its price takes half off the number too, and after "Stop" the large number is the one at the top (cl-1.send.qa, 31 December 2026)', async () => {
        const v = await visitor(), { page } = v; await go(page, '/use/credit/?try=usage'); const d = await today(page); await page.evaluate(([on, pre, d]) => { localStorage.setItem(on, 'yes'); localStorage.setItem(pre + d, JSON.stringify(Array.from({ length: 400 }, () => ({ t: 9, u: 'press', p: '/learn/', c: 1 })))); localStorage.setItem(pre + 'worth', '{"press":0.5}') }, [ON, PRE, d]); await page.reload(); await wait(page, 401); await page.waitForSelector('.used-box li')
        await page.getByRole('button', { name: 'The bill' }).click(); const bill = Number(/([\d.]+)p\s*$/.exec(await page.innerText('.used-box tfoot'))[1]), number = 500 - 100 * Number((await top(page)).slice(1)); assert.ok(Math.abs(bill - number) <= 1.01, `the bill says ${bill}p, and the number lost ${Math.round(number)}p`)
        await page.getByRole('button', { name: 'Stop writing it down' }).click(); await page.waitForTimeout(300); assert.equal(await page.innerText('#credit-left'), await top(page)); await v.context.close()
    })
    test('the page of the number is open, and something is sent in another tab: the number follows, with no error (cl-1.send.qa, 31 December 2026)', async () => {
        const v = await visitor(), { page } = v, other = await v.context.newPage(); await go(page, '/use/credit/?try=usage'); await page.getByRole('button', { name: 'Write down what I do here' }).click(); await wait(page, 1); await go(other, '/learn/'); await wait(page, 2)
        await other.evaluate(() => localStorage.setItem('send.sgit.ai.credit', JSON.stringify({ v: 1, left: 480, list: [{ kind: 'secret', pence: 2, at: '2026-12-31' }] }))); await page.waitForFunction(() => /^£4\.7\d$/.test(document.querySelector('.row > .cr').innerText), null, { timeout: WAIT }); await page.waitForTimeout(300); assert.equal(await page.innerText('#credit-left'), await top(page)); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('after 30 days only totals are left, after 90 one number, and the number at the top never jumps', async () => {
        const v = await visitor(), { page } = v; await go(page, '/learn/'); const ago = n => page.evaluate(n => { const d = new Date(), t = x => String(x).padStart(2, '0'); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${t(d.getMonth() + 1)}-${t(d.getDate())}` }, n), ds = await Promise.all([2, 40, 100].map(ago))
        await page.evaluate(([on, pre, ds]) => { localStorage.setItem(on, 'yes'); for (const d of ds) localStorage.setItem(pre + d, JSON.stringify([{ t: 1, u: 'page', p: '/learn/', c: 10 }, { t: 1, u: 'secret', p: '/', c: 20 }])) }, [ON, PRE, ds]); await page.reload(); await topIs(page, '£4.96')          // four pages; the secrets are in the other entry. The entries are there before the page has read them, so the number itself is waited for
        const kept = await all(page), old = JSON.parse(kept[`${PRE}days`]); assert.deepEqual(Object.keys(kept).filter(k => /\d$/.test(k)).sort(), [PRE + ds[0], PRE + await today(page)].sort()); assert.deepEqual(old.days, { [ds[1]]: { page: [1, 10], secret: [1, 20] } }); assert.equal(old.before, 20); await page.reload(); await topIs(page, '£4.95'); await v.context.close()
    })
    test('the pages that it may name are those of the build, every secret and open page is private, and the units are the copy that was read', async () => {
        const { PAGES, PRICE } = await code(), units = JSON.parse(await readFile(path.join(WWW, '../website/data/usage-units.json'), 'utf8')), of = u => units.around.find(x => x.id === u).price; assert.deepEqual(PRICE, { page: of('page'), press: of('press') }); assert.ok(Object.keys(PAGES).length > 60); assert.ok(!('/use/credit/thanks/' in PAGES))
        for (const [p, kind] of Object.entries(PAGES)) if (/^\/(secret|open|keys|login|contacts)\//.test(p)) assert.equal(kind, 'private', p); const kinds = JSON.parse(await readFile(path.join(WWW, '../website/data/page-kinds.json'), 'utf8')).pages; for (const [p, x] of Object.entries(kinds)) if (x.closed && PAGES[`/${p}/`] !== undefined) assert.notEqual(PAGES[`/${p}/`], '', `${p} is closed`)
    })
    test('Choose a file is visible before dismissing the first cost notice (#1165)', async () => {
        for (const at of ['/', '/pt/']) {
            const { page, context } = await person({ viewport: { width: 320, height: 568 }, hasTouch: true })
            try {
                await go(page, at)
                await page.locator('#used-first').waitFor({ timeout: WAIT })
                await page.evaluate(() => document.fonts.ready)
                const b = await page.locator('#m-file').boundingBox()
                assert.ok(b && b.y >= 0 && b.y + b.height <= 568, at + JSON.stringify(b))
                assert.equal(await page.evaluate(() => scrollY), 0)
                await page.locator('#m-file').click({ trial: true, timeout: WAIT })
                assert.equal(await page.evaluate(() => scrollY), 0)
            } finally { await context.close() }
        }
    })
    test('the page at 1280, 390 and 320, light and dark, English and Portuguese: no sideways scroll, axe', async () => {
        for (const lang of ['', '/pt']) for (const [width, colorScheme] of [[1280, 'light'], [390, 'dark'], [320, 'light']]) {
            const v = await visitor({ viewport: { width, height: 800 }, colorScheme }), { page } = v; await go(page, `${lang}/use/credit/?try=usage`); const d = await today(page); await page.evaluate(([on, pre, d]) => { localStorage.setItem(on, 'yes'); localStorage.setItem(pre + d, JSON.stringify([['page', '/', 10], ['press', '/', 1], ['press', '/', 1], ['secret', '/', 20], ['page', 'private', 10], ['page', '/use-cases/write-to-each-other/', 10]].map(([u, p, c]) => ({ t: 9, u, p, c })).concat([{ t: 9, j: 'send-a-file', s: ['open', 'choose', 'way', 'encrypt', 'hand-over'], e: 'done', c: 50 }, { t: 9, j: 'send-a-file', s: ['open'], e: 'failed', c: 0 }]))) }, [ON, PRE, d]); await page.reload(); await page.waitForSelector('.used-box li'); await wait(page, 9); await page.evaluate(() => document.querySelectorAll('.used-box details').forEach(d => { d.open = true }))
            await look(page, `usage-did${lang.replace('/', '-')}-${width}-${colorScheme}`); await page.locator('.used-tab').nth(1).click(); await page.locator('#used-list p button').click(); await page.locator('.used-box tbody button').first().click(); await look(page, `usage-bill${lang.replace('/', '-')}-${width}-${colorScheme}`); if (lang) assert.doesNotMatch(await page.innerText('.used-box'), /\b(the|you|your|and|page|press|nothing|price)\b/i); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
})
