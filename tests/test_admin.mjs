/* test_admin.mjs: the frame of Admin and the pages that show data: /admin/, /admin/decisions/, status, agents and numbers (Issues__Send #521).
 * Every file here is made up. Nothing is asked of conductor.agents.sovereignweb.site: this machine answers for it. The pages are as they are published, with their own policy.
 *
 *   node --test tests/test_admin.mjs
 *
 * The settings are those of browser.mjs: SEND_API, AXE, SHOTS. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { WWW, ROOT, WAIT, start, end, visitor, look, go, origin } from './browser.mjs'

const AT = 'https://conductor.agents.sovereignweb.site/factory/dinis-cruz/cl-1/send/', now = () => new Date().toISOString().slice(0, 16) + 'Z', session = 'session_madeUp0000000000000001'
const waits = n => Array.from({ length: n }, (_, i) => ({ agent: 'made.up', session, title: `Made-up question ${i + 1}`, context: ['Look: https://github.com/SovereignWebsite/Issues__Send/issues/521, please.'], why: 'It is made up.', unlocks: 'Nothing.', say: `Yes, number ${i + 1}.`, issues: [521] }))
const files = () => ({
    'decisions/decisions.json': { v: 1, checked_at: now(), waiting: waits(5), review: [{ title: 'A made-up page', text: 'To read.', links: [['Read it', 'https://send.sgit.ai/learn/']], issue: 7, ask: 'Is it good?' }], maybe: [], done: [{ agent: 'made.up', session, when: '2026-12-01 10:00 UTC', text: 'It was decided.' }] },
    'status/status.json': { v: 1, working: [{ issue: 5, who: 'made.up', what: 'A made-up task', state: 'half done' }] },
    'agents/agents.json': { v: 1, checked_at: now(), states: { works: 'working', waits: 'waits' }, accounts: [{ name: 'Account X', ai: 'Made up', job: 'Nothing', agents: [{ name: 'x.one', does: 'Tests', state: 'works', session }, { name: 'x.two', does: 'Rests', state: 'waits', session }] }], helpers: [] },
    'kpis/kpis.json': { v: 1, checked_at: '2026-12-01', path: [], numbers: [{ id: 'a', name: 'Visits', meaning: 'A page was opened.', today: 'Nothing counts it.', issue: 206, weeks: [] }, { id: 'b', name: 'Files', meaning: 'Sent.', today: '', issue: 206, weeks: [{ week: '2026-11-30', value: 12 }] }] } })
/** answer: what each file is, or a number for a status. */
async function open(at, { answer = {}, ...options } = {}) {
    const v = await visitor({ server: false, lost: true, ...options }), all = { ...files(), ...answer }; v.read = []
    await v.context.route('https://conductor.agents.sovereignweb.site/**', r => { const f = r.request().url().replace(AT, ''); v.read.push(`${r.request().method()} ${f}`); const x = all[f]; return typeof x === 'object' ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) }) : r.fulfill({ status: x ?? 404, headers: { 'access-control-allow-origin': '*' }, body: '' }) })
    await go(v.page, at); return v
}
const media = JSON.parse(await readFile(path.join(ROOT, 'website/data/media.json'), 'utf8')).items.filter(i => i.state === 'waiting').length, menu = JSON.parse(await readFile(path.join(ROOT, 'website/data/admin.json'), 'utf8')).menu.flatMap(g => g.links)
const PAGES = (await readdir(path.join(WWW, 'admin'), { recursive: true })).filter(f => f.endsWith('.html')).map(f => '/admin/' + f.replace(/index\.html$/, ''))

describe('Admin', { concurrency: 3 }, () => {
    before(() => start({ asIs: true }), { timeout: WAIT }); after(end)

    test('the menu is on every page of Admin and on no other, it says where one is, and nothing in it leaves the site but the issues on GitHub, which is marked', async () => {
        assert.ok(PAGES.length >= 12, String(PAGES)); const v = await open('/admin/')
        for (const at of PAGES) {
            const html = await readFile(path.join(WWW, at.endsWith('/') ? at + 'index.html' : at), 'utf8'), nav = html.match(/<nav class="a-nav"[\s\S]*?<\/nav>/)?.[0]; assert.ok(nav, at)
            assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m => m[1]), menu.map(l => l.href), at); if (menu.some(l => l.href === at)) assert.match(nav, new RegExp(`href="${at}" aria-current="page"`), at)
        }
        for (const l of menu) l.href.startsWith('/') ? assert.ok((await v.page.request.get(origin + l.href)).ok(), l.href) : assert.match(l.href, /^https:\/\/github\.com\//)
        assert.deepEqual(await v.page.$$eval('.a-out', a => a.map(x => x.textContent)), menu.filter(l => !l.href.startsWith('/')).map(l => l.title))
        assert.ok(!(await readFile(path.join(WWW, 'index.html'), 'utf8')).includes('a-nav')); await v.context.close()
    })
    test('the overview: what waits comes first, the cards say how many and name the oldest, and each tile says from when it is', async () => {
        const v = await open('/admin/'), { page } = v; await page.waitForSelector('.a-go'); await page.waitForFunction(() => !/\.\.\./.test(document.querySelector('.a-tiles').textContent))
        assert.equal(await page.innerText('.a-nav [data-count=decisions]'), '6')
        assert.deepEqual(await page.$$eval('.a-go b', b => b.map(x => x.textContent)), ['5 for your word', '1 to look at', ...media ? [`${media} to approve in Media`] : []])
        assert.match(await page.innerText('#t-agents'), /1 of 2 at work\s+From /); assert.match(await page.innerText('#t-numbers'), /1 of 2 counted\s+Old: from 1 December/); assert.match(await page.innerText('#t-status'), /1 tasks?\s+The file does not say from when it is/)
        assert.deepEqual(v.read.sort(), ['GET agents/agents.json', 'GET decisions/decisions.json', 'GET kpis/kpis.json', 'GET status/status.json'])
        await page.getByRole('link', { name: /5 for your word Made-up question 1/ }).click(); await page.waitForSelector('#d1'); assert.equal(await page.evaluate(() => document.activeElement.id), 'd1'); assert.ok(!page.url().includes('#')); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the number beside "Waits for you" is everything under it: the questions on our issues, the decisions, what is to look at, and Media', async () => {
        const v = await visitor({ server: false, lost: true }), cors = { 'access-control-allow-origin': '*' }, json = x => ({ contentType: 'application/json', headers: cors, body: JSON.stringify(x) })
        await v.context.route('https://conductor.agents.sovereignweb.site/**', r => r.fulfill(json(files()[r.request().url().replace(AT, '')]))); const at = now().replace('Z', ':00Z')
        const one = { number: 7, title: 'Made up', body: '> **For Dinis, by voice:** Shall we?', comments: 0, created_at: at, user: { login: 'DinisCruz' } }
        await v.context.route('https://api.github.com/**', r => { const items = new URL(r.request().url()).searchParams.get('q').includes('label:') ? [one] : []; return r.fulfill(json({ total_count: items.length, incomplete_results: false, items })) })
        await go(v.page, '/admin/'); await v.page.waitForFunction(n => document.querySelector('#waits-n').textContent === n, String(1 + 5 + 1 + media), { timeout: 10000 }); assert.ok(await v.page.isVisible('#waits-n')); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file that does not come is said, with the time of the try and a button, and what did come stays', async () => {
        const answer = { 'decisions/decisions.json': 500, 'agents/agents.json': { v: 2 } }, v = await open('/admin/', { answer }), { page } = v; await page.waitForSelector('.a-lost button')
        assert.match(await page.innerText('.a-lost'), /This did not load\. Last try: \d+ \w+ at \d\d:\d\d UTC/); await page.waitForFunction(w => { const e = document.querySelector('#waits-n'); return w ? !e.hidden && e.textContent === w : e.hidden }, media ? `${media}+` : ''); await page.waitForFunction(() => /Not known/.test(document.querySelector('#t-agents').textContent)); assert.match(await page.innerText('#t-agents'), /This did not load/)
        await page.waitForFunction(() => /1 of 2 counted/.test(document.querySelector('#t-numbers').textContent)); await v.context.close()
        const w = await open('/admin/decisions/', { answer: { 'decisions/decisions.json': 404 } }); await w.page.waitForSelector('[role=alert]'); await w.context.route(AT + '**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(files()['decisions/decisions.json']) }))
        await w.page.getByRole('button', { name: 'Try again' }).click(); await w.page.waitForSelector('#d1'); assert.equal(await w.page.locator('[role=alert]').count(), 0); await w.context.close()
    })
    const put = (over, more = {}) => ({ answer: { 'decisions/decisions.json': { ...files()['decisions/decisions.json'], waiting: [{ ...waits(1)[0], ...over }], ...more } } })
    test('open decisions first, replies in this browser folded separately from decided items', async () => {
        const v = await open('/admin/decisions/', { viewport: { width: 320, height: 700 } }), { page } = v
        try {
            await page.waitForSelector('#d1')
            assert.equal(await page.locator('#said').count(), 0)
            await page.evaluate(() => localStorage.setItem('send.sgit.ai.answered', JSON.stringify({
                'Made-up question 1': Date.now(), 'A made-up page': Date.now()
            })))
            await page.reload()
            await page.waitForSelector('#said > summary')
            assert.equal(await page.innerText('#ask'), 'Your word (4)')
            assert.equal(await page.innerText('#look'), 'To look at (0)')
            assert.equal(await page.innerText('#said > summary'), 'Answered here (2)')
            assert.equal(await page.locator('#said article').count(), 2)
            assert.equal(await page.locator('#d1').isVisible(), false)
            assert.equal(await page.locator('#d2').isVisible(), true)
            await page.locator('#said > summary').press('Enter')
            await page.waitForSelector('#d1')
            assert.equal(await page.locator('#data > details[open]').count(), 1)
            await page.locator('#said > summary').press('Enter')
            await page.waitForSelector('#d1', { state: 'hidden' })
            await go(page, '/admin/decisions/?see=d1')
            await page.waitForSelector('#said[open] #d1:focus')
            assert.deepEqual(v.faults, [])
        } finally { await v.context.close() }
    })
    test('what comes from the file is text: markup stays words, and a link goes only to exact places', async () => {
        const wrong = ['https://stranger.example/a', 'https://github.com.stranger.example/SovereignWebsite/Issues__Send/issues/1', 'http://github.com/SovereignWebsite/Issues__Send/issues/1', 'https://a:b@github.com/SovereignWebsite/Issues__Send/issues/1', 'https://github.com:8443/SovereignWebsite/Issues__Send/issues/1',
            'https://github.com/stranger/Issues__Send/issues/1', 'https://github.com/SovereignWebsite/Issues__Send/../../stranger/x', 'https://github.com/SovereignWebsite/Issues__Send/issues/1?to=x', 'https://github.com/SovereignWebsite/Issues__Send/issues/1#x', 'https://github.com/SovereignWebsite/Issues__Send/issues/new', 'https://claude.ai/code/' + session, 'javascript:alert(1)', 'data:text/html,x', '//github.com/x', 'https://send.sgit.ai/%2e%2e//x', 'https://xn--github-0ra.com/SovereignWebsite/Issues__Send/issues/1']
        const good = ['https://github.com/SovereignWebsite/Issues__Send/issues/7', 'https://github.com/SovereignWebsite/Issues__Send/blob/dev/issues/send-1/README.md', 'https://sovereignwebsite.github.io/Issues__Send/issues/send-1/', 'https://conductor.agents.sovereignweb.site/factory/dinis-cruz/cl-1/send/', 'https://send.sgit.ai/keys/']
        const title = '<img src=x onerror=alert(1)>', v = await open('/admin/decisions/', put({ title, context: [`Go to ${[...wrong, ...good].join(' or ')} now`], issues: [7] }, { review: [wrong, good].map(x => ({ title: 'x', text: 'y', ask: 'z', issue: 1, links: x.map((l, i) => ['Link ' + i, l]) })) })), { page } = v
        await page.waitForSelector('#d1'); assert.equal(await page.innerText('#d1 h3'), title); assert.equal(await page.locator('#data img').count(), 0); const issue = 'https://github.com/SovereignWebsite/Issues__Send/issues/'
        assert.deepEqual(await page.$$eval('#data a', a => a.map(x => x.href)), [...good, issue + 7, issue + 1, ...good, issue + 1]); assert.match(await page.innerText('#data'), /stranger\.example/, 'a wrong address in a sentence stays as words'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('while the files are not signed: the page says where the words come from, and shows neither the words to say nor a session', async () => {
        for (const at of ['/admin/', '/admin/decisions/', '/admin/agents/', '/admin/status/', '/admin/numbers/']) {
            const v = await open(at), { page } = v; await page.waitForSelector('#waiting .a-from, #data .a-from'); assert.match(await page.innerText('#waiting .a-from, #data .a-from'), /These words come from conductor\.agents\.sovereignweb\.site, and are not signed yet\. (From|Old: from|The file does not say)/, at)
            const text = await page.innerText('main'); assert.doesNotMatch(text, /Yes, number|session_|Copy these words|Open the session/, at); assert.equal(await page.locator('a[href*="claude.ai"]').count(), 0, at); assert.deepEqual(v.sent.filter(r => !r.startsWith('GET') && !r.includes('/append/write/')), []); await v.context.close()
        }
    })
    test('what each agent says about itself: now, what waits for Dinis, what is done and how old it is; and a field of another form is left out alone', async () => {
        const back = min => new Date(Date.now() - min * 60000).toISOString().slice(0, 16) + 'Z', all = files()['agents/agents.json'], [one, two] = all.accounts[0].agents
        Object.assign(one, { now: 'It builds <b>x</b>', updated: back(180), waits_for_dinis: [{ what: 'A made-up yes', since: back(60 * 24 * 3) }, { what: 5 }], done: [{ when: back(30), text: 'A page is live', url: 'https://send.sgit.ai/keys/' }, { text: 'No date', url: 'https://stranger.example/' }] }); Object.assign(two, { now: 'turned \u202e', updated: 'yesterday', waits_for_dinis: 'x', done: [null] })
        const v = await open('/admin/agents/', { answer: { 'agents/agents.json': all } }), { page } = v; await page.waitForSelector('.a-list li'); const card = n => page.locator('#data > section').first().locator('> .a-list > li').nth(n); await card(0).locator('details summary').click()
        assert.match(await card(0).innerText(), /Now: It builds <b>x<\/b>\s+Waits for you:\s+A made-up yes, asked 3 days ago\s+[^]*Done lately \(2\)\s+A page is live send\.sgit\.ai\/keys\/ 3[01] minutes ago\s+No date\s+It said this 3 hours ago/); assert.equal(await card(0).locator('a').count(), 1); assert.match(await card(1).innerText(), /^x\.two waits\s+Rests$/)
        await look(page, 'admin-agents-said'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file of another form is refused whole: a wrong type, a missing field, too long, letters that turn the text, too large, not JSON', async () => {
        const of = put({}).answer['decisions/decisions.json'], bad = { type: put({ title: 5 }), object: put({ why: { toString: 1 } }), missing: put({ why: undefined }), issue: put({ issues: ['7'] }), list: put({ context: 'one' }), long: put({ title: 'a'.repeat(301) }), turned: put({ title: 'Say \u202eon' }), hidden: put({ title: 'a\u0007b' }), link: put({}, { review: [{ title: 'x', text: 'y', ask: 'z', issue: 1, links: [['a', 'b', 'c']] }] }), time: put({}, { checked_at: '<b>' }), large: put({}, { more: 'x'.repeat(200001) }), many: put({}, { waiting: Array(201).fill(of.waiting[0]) }), nothing: { answer: { 'decisions/decisions.json': null } } }
        for (const [name, options] of Object.entries(bad)) { if (options.answer['decisions/decisions.json'] === null) options.answer['decisions/decisions.json'] = [null]; const v = await open('/admin/decisions/', options); await v.page.waitForSelector('[role=alert]'); assert.match(await v.page.innerText('#data'), /This did not load/, name); assert.equal(await v.page.locator('.a-card').count(), 0, name); assert.deepEqual(v.faults, [], name); await v.context.close() }
        const w = await visitor({ server: false, lost: true }); await w.context.route(AT + '**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"v":1,' })); await go(w.page, '/admin/decisions/'); await w.page.waitForSelector('[role=alert]'); await w.context.close()
    })
    test('on a phone the menu is behind one button: it opens, Escape closes it, and with no script it is open', async () => {
        const v = await open('/admin/status/', { viewport: { width: 390, height: 844 } }), { page } = v, list = page.locator('#a-list'), button = page.getByRole('button', { name: 'Admin menu' }); await page.waitForSelector('.a-list li'); assert.ok(await list.isHidden())
        await button.click(); assert.ok(await list.isVisible()); assert.equal(await button.getAttribute('aria-expanded'), 'true'); await page.keyboard.press('Escape'); assert.ok(await list.isHidden()); assert.ok(await button.evaluate(b => b === document.activeElement)); await v.context.close()
        const w = await visitor({ server: false, javaScriptEnabled: false, viewport: { width: 390, height: 844 } }); await w.page.goto(origin + '/admin/'); assert.ok(await w.page.locator('#a-list').isVisible()); assert.ok(await w.page.locator('.a-menu').isHidden()); await w.context.close()
    })
    for (const colorScheme of ['light', 'dark']) test(`how it looks, ${colorScheme}: phone and computer, and nothing wider than the screen with double text`, async () => {
        for (const at of ['/admin/', '/admin/decisions/', '/admin/status/', '/admin/agents/', '/admin/numbers/', '/admin/links/', '/admin/debriefs/', '/admin/media/']) for (const width of [320, 390, 1280]) {
            const v = await open(at, { colorScheme, viewport: { width, height: 844 } }); if (/^\/admin\/(decisions|status|agents|numbers)?\/?$/.test(at)) await v.page.waitForSelector('.a-go, #data > .a-from'); await look(v.page, `admin${at.slice(6).replace(/\W/g, '-')}${colorScheme}-${width}`)
            for (const size of ['100%', '200%']) { await v.page.evaluate(s => { document.documentElement.style.fontSize = s }, size); const wide = await v.page.evaluate(() => document.documentElement.scrollWidth); assert.ok(wide <= width, `${at} ${width} ${size}: ${wide}`) } await v.context.close()
        }
    })
})
