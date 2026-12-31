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
async function open(at = '/admin/issues/', { answer = {}, from = new Date(), talk = [], ...options } = {}) {
    const v = await visitor({ server: false, lost: true, ...options }), all = { ...files(), ...answer }; v.read = []
    await v.context.route('https://sovereignwebsite.github.io/**', r => { const f = r.request().url().replace(AT, ''), x = all[f]; v.read.push(`${r.request().method()} ${f}`); return typeof x === 'object' ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'last-modified': from.toUTCString() }, body: JSON.stringify(x) }) : r.fulfill({ status: x ?? 404, headers: { 'access-control-allow-origin': '*' }, body: '' }) })
    v.asked = []; await v.context.route('https://api.github.com/**', r => { v.asked.push(`${r.request().method()} ${r.request().url()} ${r.request().headers().authorization ?? 'no token'}`); return r.fulfill(typeof talk === 'number' ? { status: talk, headers: { 'access-control-allow-origin': '*' }, body: '{}' } : { contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(talk) }) })
    await go(v.page, at); return v
}
const seen = page => page.$$eval('.a-row', a => a.map(x => Number(new URL(x.href).searchParams.get('issue')))), press = (page, name) => page.getByRole('button', { name, exact: true }).click()

describe('Issues in Admin', { concurrency: 3 }, () => {
    before(() => start({ asIs: true }), { timeout: WAIT }); after(end)

    test('the open ones first, the newest at the top; each button has its number and shows those; it reads two files and says from when they are', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); assert.deepEqual(await seen(page), [30, 5, 4, 3, 1]); assert.deepEqual(v.read.sort(), ['GET graph.json', 'GET issues.json'])
        assert.match(await page.innerText('.a-from'), /^From sovereignwebsite\.github\.io, not signed yet\. Later changes are on GitHub\. When you open an issue, this page asks GitHub for its comments: GitHub then sees your address and which issue\. This browser keeps which issues were here when you looked last, and sends that to nobody\.$/); assert.deepEqual(v.asked, [], 'GitHub is not asked before an issue is open'); assert.match(await page.innerText('#i-line'), /^5 open, 1 marked for you\. As of \d+ \w+ at \d\d:\d\d UTC$/); assert.equal(await page.locator('.a-old').count(), 0)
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
    const by = (body, h = 1, more = {}) => ({ id: 1, body, created_at: new Date(Date.now() - h * 3600000).toISOString().slice(0, 19) + 'Z', user: { login: 'some-account', avatar_url: 'https://stranger.example/a.png' }, html_url: 'javascript:alert(1)', ...more })
    test('the comments of the open issue: asked of GitHub once, with no token, the newest first, with the name that it says and the account', async () => {
        const talk = [by('**cl-2.made.up@dinis (account B)**: the first', 30), ...[8, 7, 6, 5].map(h => by('Words ' + h, h)), by('cg-1.made.up: the newest\r\nand a second line\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_', 2)], v = await open('/admin/issues/?issue=3', { talk }), { page } = v; await page.waitForSelector('.i-talk li')
        assert.deepEqual(v.asked, ['GET https://api.github.com/repos/SovereignWebsite/Issues__Send/issues/3/comments?per_page=100 no token']); assert.match(await page.innerText('.i-comments'), /^Comments: 6, the newest first\s+cg-1\.made\.up \(it says it is\) · on GitHub as some-account · 2 hours ago\s+cg-1\.made\.up: the newest\nand a second line\s+No name · on GitHub as some-account · 5 hours ago/)
        assert.equal(await page.locator('.i-talk li').count(), 5); await press(page, 'Show all 6'); assert.equal(await page.locator('.i-talk li').count(), 6); assert.match(await page.innerText('.i-talk li >> nth=5'), /^cl-2\.made\.up \(it says it is\)/); assert.doesNotMatch(await page.innerText('.i-comments'), /Generated by/)
        await page.getByRole('link', { name: /^4: / }).click(); await page.waitForFunction(() => /Issue 4/.test(document.querySelector('#i-one').textContent)); await page.goBack(); await page.waitForFunction(() => /Issue 3/.test(document.querySelector('#i-one').textContent)); await page.waitForSelector('.i-talk li'); assert.equal(v.asked.length, 2, 'the same issue is asked for once'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a comment is text: no markup, no link, no picture; a letter that turns the text is seen; one of another form does not hide the rest', async () => {
        const talk = [by('## A title\n<img src=x onerror=alert(1)> [a](https://stranger.example/) ![b](https://stranger.example/b.png) a\u202eb 2**3 **bold**'), by(5), by('x', 1, { user: { login: '<b>' } }), by('y', 1, { created_at: 'now' }), by('z'.repeat(65537)), null], v = await open('/admin/issues/?issue=3', { talk }), { page } = v; await page.waitForSelector('.i-talk li')
        assert.equal(await page.locator('.i-talk li').count(), 1); assert.match(await page.innerText('.i-said'), /^A title\n<img src=x onerror=alert\(1\)> a \(picture: b\) a\ufffdb 2\*\*3 bold$/); assert.equal(await page.locator('.i-comments img, .i-talk a').count(), 0); assert.match(await page.innerText('.i-comments'), /5 comments have a form that this page does not show\./); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('GitHub says no: the 60 of an hour are used up, or it does not answer; the issue stays, with the way to GitHub', async () => {
        for (const [talk, words] of [[403, /60 questions an hour, and they are used up for now/], [429, /used up for now/], [500, /GitHub did not answer/], [{}, /GitHub did not answer/]]) { const v = await open('/admin/issues/?issue=3', { talk }), { page } = v; await page.waitForSelector('.i-comments a'); assert.match(await page.innerText('.i-comments'), words, String(talk)); assert.deepEqual(await page.$$eval('.i-comments a', a => a.map(x => [x.href, x.rel])), [[HUB + 3, 'noreferrer']]); assert.match(await page.innerText('#i-one h2'), /A made-up leaf/); await v.context.close() }
        const v = await open('/admin/issues/?issue=3'); await v.page.waitForFunction(() => /Comments: none/.test(document.querySelector('.i-comments').textContent)); await v.context.close()
    })
    const KEPT = 'send.sgit.ai.issues-looked', kept = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEPT)
    const later = () => { const all = files()['issues.json']; for (const i of all.issues) if (i.number === 1) i.status = 'closed'; else if (i.number === 2) i.status = 'open'; all.issues.push(issue(31, 'Came after')); return all }
    const answers = (v, all) => v.context.route(AT + 'issues.json', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(all) }))
    test('new since you looked: not at the first visit; then what came, what was closed and what is open again, also after a reload, until one says that one has seen them', async () => {
        const v = await open(), { page } = v, news = n => page.getByRole('button', { name: `New since you looked ${n}`, exact: true }); await page.waitForSelector('.a-row'); assert.equal(await page.getByRole('button', { name: /^New since/ }).count(), 0)
        const first = await kept(page); assert.deepEqual(Object.keys(first), ['at', 'open', 'closed']); assert.deepEqual([first.open.sort((a, b) => a - b), first.closed], [[1, 3, 4, 5, 30], [2]])
        await page.reload(); await news(0).click(); assert.match(await page.innerText('#i-rows'), /^You looked just now\.\s+Nothing is new since then\.$/); assert.equal(await page.getByRole('button', { name: 'I have seen them' }).count(), 0)
        await page.evaluate(k => { const x = JSON.parse(localStorage.getItem(k)); x.at = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 19) + 'Z'; localStorage.setItem(k, JSON.stringify(x)) }, KEPT); await answers(v, later())
        for (const again of [1, 2]) { await page.reload(); await news(3).click(); assert.deepEqual(await seen(page), [31, 2, 1], `load ${again}`) }
        assert.match(await page.innerText('#i-rows'), /^You looked 3 hours ago\.\s+I have seen them/); assert.deepEqual(await page.$$eval('.a-tag-news', a => a.map(x => x.textContent)), ['New', 'Open again', 'Closed since']); await look(page, 'issues-new-since')
        for (const width of [320, 390]) { await page.setViewportSize({ width, height: 844 }); await look(page, `issues-new-since-${width}`); for (const size of ['100%', '200%']) { await page.evaluate(x => { document.documentElement.style.fontSize = x }, size); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${width} ${size}`) } await page.evaluate(() => { document.documentElement.style.fontSize = '' }) } await page.setViewportSize({ width: 1280, height: 900 })
        await page.selectOption('#i-how', 'map'); assert.ok((await seen(page)).includes(31)); assert.ok(await page.getByRole('button', { name: 'I have seen them' }).isVisible()); await page.selectOption('#i-how', 'list')
        await press(page, 'I have seen them'); await news(0).waitFor(); assert.equal(await page.locator('.a-tag-news').count(), 0); assert.deepEqual(await seen(page), [31, 30, 5, 4, 3, 2]); assert.equal(await page.evaluate(() => document.activeElement.id), 'i-find'); await page.reload(); await news(0).waitFor()
        assert.ok(!v.sent.some(x => x.includes(first.at) || x.includes('issues-looked')), 'nothing of it is sent'); const keys = await v.context.newPage(); await go(keys, '/keys/'); await keys.click('#browser-notes > summary'); await keys.waitForFunction(() => /Which issues you saw last in Admin/.test(document.querySelector('#browser-notes').innerText), null, { timeout: WAIT })
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('what was kept in another form is not used, and a browser that keeps nothing shows the issues all the same', async () => {
        for (const bad of ['no json', '{}', '{"at":"now","open":[],"closed":[]}', '{"at":"2026-12-31T10:00:00Z","open":["<b>"],"closed":[]}']) { const v = await visitorWith(k => localStorage.setItem(k[0], k[1]), [KEPT, bad]); assert.equal(await v.page.getByRole('button', { name: /^New since/ }).count(), 0, bad); assert.equal((await kept(v.page)).open.length, 5); await v.context.close() }
        const v = await visitorWith(() => { Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('no storage') } }); assert.deepEqual(await seen(v.page), [30, 5, 4, 3, 1]); assert.equal(await v.page.getByRole('button', { name: /^New since/ }).count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    async function visitorWith(before, arg) { const v = await open('/about/'); await v.context.addInitScript(before, arg); await go(v.page, '/admin/issues/'); await v.page.waitForSelector('.a-row'); return v }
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
