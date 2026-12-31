/* test_issues.mjs: /admin/issues/, every issue of Send, to search and to follow (Issues__Send #515).
 * Every file here is made up. Nothing is asked of sovereignwebsite.github.io: this machine answers for it. The page is as it is published, with its own policy.
 *
 *   node --test tests/test_issues.mjs
 *
 * The settings are those of browser.mjs: SEND_API, AXE, SHOTS. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, look, go } from './browser.mjs'

const AT = 'https://sovereignwebsite.github.io/Issues__Send/', HUB = 'https://github.com/SovereignWebsite/Issues__Send/issues/'
const issue = (number, title, more = {}) => ({ number, title, status: 'open', waiting_for: null, labels: [], source: 'folder', ...more })
const files = () => ({
    'issues.json': { v: 1, issues: [issue(1, 'The made-up top'), issue(2, 'A made-up middle', { status: 'closed' }), issue(3, 'A made-up leaf', { labels: ['ready', 'next'] }), issue(4, 'Asks for a word', { status: 'waiting', waiting_for: 'Dinis, by voice', labels: ['dinis:voice'] }), issue(5, 'Only on GitHub', { source: 'github' }), issue(30, 'Another leaf', { labels: ['security'] })] },
    'graph.json': { v: 1, nodes: [], edges: [{ from: 'send-2', verb: 'part-of', to: 'send-1' }, { from: 'send-3', verb: 'part-of', to: 'send-2' }, { from: 'send-30', verb: 'part-of', to: 'send-1' }, { from: 'send-4', verb: 'blocks', to: 'send-3' }, { from: 'send-4', verb: 'part-of', to: 'send-99' }, { from: 'stranger', verb: 'blocks', to: 'send-1' }] },
    'issues/send-3/issue.json': { description: 'What the leaf is about.' }
})
async function open(at = '/admin/issues/', { answer = {}, from = new Date(), ...options } = {}) {
    const v = await visitor({ server: false, lost: true, ...options }), all = { ...files(), ...answer }; v.read = []
    await v.context.route('https://sovereignwebsite.github.io/**', r => { const f = r.request().url().replace(AT, ''), x = all[f]; v.read.push(`${r.request().method()} ${f}`); return typeof x === 'object' ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'last-modified': from.toUTCString() }, body: JSON.stringify(x) }) : r.fulfill({ status: x ?? 404, headers: { 'access-control-allow-origin': '*' }, body: '' }) })
    await go(v.page, at); return v
}
const seen = page => page.$$eval('.a-row', a => a.map(x => Number(new URL(x.href).searchParams.get('issue')))), press = (page, name) => page.getByRole('button', { name, exact: true }).click()

describe('Issues in Admin', { concurrency: 3 }, () => {
    before(() => start({ asIs: true }), { timeout: WAIT }); after(end)

    test('the open ones first, the newest at the top; each button has its number and shows those; it reads two files and says from when they are', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); assert.deepEqual(await seen(page), [30, 5, 4, 3, 1]); assert.deepEqual(v.read.sort(), ['GET graph.json', 'GET issues.json'])
        assert.match(await page.innerText('.a-from'), /^From sovereignwebsite\.github\.io, not signed yet\. Comments and later changes are on GitHub\.$/); assert.match(await page.innerText('#i-line'), /^5 open, 1 marked for you\. As of \d+ \w+ at \d\d:\d\d UTC$/); assert.equal(await page.locator('.a-old').count(), 0)
        for (const [name, want] of [['Marked for you 1', [4]], ['Ready 1', [3]], ['Next 1', [3]], ['Closed 1', [2]], ['All 6', [30, 5, 4, 3, 2, 1]], ['Open 5', [30, 5, 4, 3, 1]]]) { await press(page, name); assert.deepEqual(await seen(page), want, name); assert.equal(await page.getByRole('button', { name, exact: true }).getAttribute('aria-pressed'), 'true') }
        assert.equal(await page.locator('.a-choice').first().locator('[aria-pressed=true]').count(), 1); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a search takes every word, a number finds a closed one too, and nothing found says what to do', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); const find = async (x, want, count) => { await page.fill('#i-find', x); assert.deepEqual(await seen(page), want, x); assert.equal(await page.innerText('#i-count'), count) }
        await find('LEAF made', [3], '1 issue'); await find('#3', [30, 3], '2 issues'); await find('2', [2], '1 issue'); await find('nothing like it', [], '0 issues'); assert.match(await page.innerText('#i-rows'), /None fits\. Take away a word, or press All\./); assert.equal(v.read.length, 2, 'what one types goes nowhere'); await v.context.close()
    })
    test('by what it belongs to: a hit stands under those above it, also a closed one; and a ring of issues is not lost', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); await page.selectOption('#i-how', 'map'); await page.fill('#i-find', 'leaf made')
        assert.deepEqual(await page.$$eval('.a-rows > li > .a-row, .a-rows > li > ul > li > .a-row, .a-rows > li > ul > li > ul > li > .a-row', a => a.map(x => x.getAttribute('href'))), ['?issue=1', '?issue=2', '?issue=3']); assert.equal(await page.innerText('#i-count'), '1 issue'); await v.context.close()
        const ring = files()['graph.json']; ring.edges.push({ from: 'send-1', verb: 'part-of', to: 'send-3' }); const w = await open('/admin/issues/', { answer: { 'graph.json': ring } }); await w.page.waitForSelector('.a-row'); await w.page.selectOption('#i-how', 'map'); assert.deepEqual((await seen(w.page)).sort((a, b) => a - b), [1, 2, 3, 4, 5, 30]); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('one issue: its words, what it belongs to and waits for, and the two ways on; the way back; an address that leads to it', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); await page.locator('.a-row[href="?issue=3"]').click(); await page.waitForFunction(() => /What the leaf is about/.test(document.querySelector('#i-one').textContent)); assert.equal(await page.evaluate(() => document.activeElement.id), 'i-one')
        assert.match(await page.innerText('#i-one'), /Issue 3\s+A made-up leaf\s+Ready\s*Next\s+What the leaf is about\.\s+Read all of it\s*Comment on GitHub\s+Part of\s+2: A made-up middle \(closed\)\s+Waits for\s+4: Asks for a word/); assert.deepEqual(await page.$$eval('.i-go a', a => a.map(x => x.href)), [AT + 'issues/send-3/', HUB + 3]); assert.equal(await page.locator('.i-go a[rel=noreferrer]').count(), 2); assert.equal(v.read.at(-1), 'GET issues/send-3/issue.json')
        assert.match(page.url(), /\/admin\/issues\/\?issue=3$/); await page.getByRole('link', { name: /^4: / }).click(); await page.waitForFunction(() => /Issue 4/.test(document.querySelector('#i-one').textContent)); await page.goBack(); await page.waitForFunction(() => /Issue 3/.test(document.querySelector('#i-one').textContent))
        assert.ok(await page.getByRole('button', { name: 'Back to the list' }).isHidden(), 'beside the list there is no way back to it'); await page.setViewportSize({ width: 390, height: 844 }); assert.ok(await page.isHidden('#i-rows')); await press(page, 'Back to the list'); await page.waitForSelector('#i-one', { state: 'hidden' }); assert.match(page.url(), /\/admin\/issues\/$/); assert.equal(await page.evaluate(() => document.activeElement.id), 'i-find'); await v.context.close()
        const w = await open('/admin/issues/?issue=1'); await w.page.waitForSelector('#i-one h2'); assert.match(await w.page.innerText('#i-one'), /Issue 1\s[^]*short text did not load[^]*Its open parts: 1\s+30: Another leaf\s+Its closed parts: 1/); assert.deepEqual(w.faults, []); await w.context.close()
        const x = await open('/admin/issues/?issue=5'); await x.page.waitForSelector('#i-one h2'); assert.match(await x.page.innerText('#i-one'), /no folder yet, so its text is on GitHub only/); assert.equal(x.read.length, 2); await x.context.close()
    })
    test('what comes from the files is text, and an address in them is never used', async () => {
        const title = '<img src=x onerror=alert(1)>', all = files()['issues.json']; Object.assign(all.issues[2], { title, page: 'https://stranger.example/', discuss: 'javascript:alert(1)' }); const v = await open('/admin/issues/?issue=3', { answer: { 'issues.json': all, 'issues/send-3/issue.json': { description: '<b>x</b> https://stranger.example/' } } }), { page } = v; await page.waitForFunction(() => /<b>x/.test(document.querySelector('#i-one')?.textContent))
        assert.equal(await page.innerText('#i-one h2'), title); assert.equal(await page.locator('#issues img, #issues a[href*="stranger"], #issues a[href^="javascript"]').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file that does not come, or has another form, is refused whole and said, and "Try again" reads it again', async () => {
        const of = more => ({ 'issues.json': { issues: [{ ...issue(1, 'x'), ...more }] } }), bad = { gone: { 'graph.json': 500 }, number: of({ number: '1' }), title: of({ title: 5 }), turned: of({ title: 'a \u202e b' }), labels: of({ labels: 'ready' }), edges: { 'graph.json': { edges: [{ from: 1, verb: 'x', to: 'y' }] } }, large: { 'graph.json': { edges: [], more: 'x'.repeat(2000001) } } }
        for (const [name, answer] of Object.entries(bad)) { const v = await open('/admin/issues/', { answer }); await v.page.waitForSelector('[role=alert]'); assert.match(await v.page.innerText('[role=alert]'), /This did not load\. Last try: \d+ \w+ at \d\d:\d\d UTC/, name); assert.equal(await v.page.locator('.a-row').count(), 0, name); assert.deepEqual(v.faults, [], name); await v.context.close() }
        const answer = { 'graph.json': 404 }, v = await open('/admin/issues/', { answer }); await v.page.waitForSelector('[role=alert]'); await v.context.route(AT + 'graph.json', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(files()['graph.json']) })); await press(v.page, 'Try again'); await v.page.waitForSelector('.a-row'); assert.equal(await v.page.locator('[role=alert]').count(), 0); await v.context.close()
    })
    test('data older than a day is said at the top, in the colour of a warning; and on a phone the first issue is seen without scrolling', async () => {
        const v = await open('/admin/issues/', { from: new Date(Date.now() - 2 * 86400000), viewport: { width: 390, height: 844 } }), { page } = v; await page.waitForSelector('.a-row'); assert.match(await page.innerText('#i-line .a-old'), /^It can be old: as of /)
        const y = await page.locator('.a-row').first().evaluate(e => e.getBoundingClientRect().top); assert.ok(y < 560, `the first issue begins at ${y}`); await v.context.close()
    })
    for (const colorScheme of ['light', 'dark']) test(`how it looks, ${colorScheme}: phone and computer, and nothing wider than the screen with double text`, async () => {
        for (const width of [320, 390, 1280]) for (const at of ['', '?issue=3']) {
            const v = await open('/admin/issues/' + at, { colorScheme, viewport: { width, height: 844 } }), { page } = v; await page.waitForSelector(at ? '#i-one h2' : '.a-row'); await look(page, `issues${at ? '-one' : ''}-${colorScheme}-${width}`)
            for (const size of ['100%', '200%']) { await page.evaluate(s => { document.documentElement.style.fontSize = s }, size); const wide = await page.evaluate(() => document.documentElement.scrollWidth); assert.ok(wide <= width, `${width} ${size}: ${wide}`) } await v.context.close()
        }
    })
})
