/* test_activity.mjs: /admin/activity/, what the agents of Send did on GitHub (Issues__Send #1052).
 * The file here is made up. Nothing is asked of maestro.agent.sovereignweb.site: this machine answers for it. The page is as it is published, with its own policy.
 *
 *   node --test tests/test_activity.mjs
 *
 * The settings are those of browser.mjs: SEND_API, AXE, SHOTS. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, look, go } from './browser.mjs'

const FILE = 'https://maestro.agent.sovereignweb.site/observatory/data/activity.json', back = h => new Date(Date.now() - h * 3600000).toISOString().slice(0, 19) + 'Z', HOME = 'SovereignWebsite/Made__Up'
const last = (h, title, more = {}) => ({ time: back(h), title, url: `https://github.com/${HOME}/commit/abcdef1234`, repository: HOME, ...more })
const agent = (name, day, week, last, more = {}) => ({ agent: name + '@dinis', account: 'x', role: 'Made up', commits_24h: day, commits_7d: week, last, issues: [], ...more })
const file = (more = {}, top = {}) => ({ schema: 'agent-activity/1', generated_at: back(1), note: 'A commit is a step.', ...top, send: { last_24h: 12, last_7d: 40, match: {},
    agents: [agent('x.one', 3, 30, last(3, 'send-7: a made-up step')), agent('x.two', 9, 9, last(5, 'Another step'), { issues: [{ number: 41, last_time: back(5) }, { number: 7, last_time: back(6) }] }), agent('x.rests', 0, 1, last(50, 'Long ago')), agent('x.never', 0, 0, null, { role: null })],
    repositories: [{ repository: HOME, commits_24h: 12, commits_7d: 40, last: { ...last(3, 'send-7: a made-up step'), agent: 'x.one@dinis' } }], by_hour: [{ hour: '2026-12-30T10:00Z', commits: 2 }, { hour: '2026-12-30T11:00Z', commits: 8 }], ...more } })
async function open(at = '/admin/activity/', { answer = file(), ...options } = {}) {
    const v = await visitor({ server: false, lost: true, ...options }); v.read = []
    await v.context.route('https://maestro.agent.sovereignweb.site/**', r => { v.read.push(`${r.request().method()} ${r.request().url()}`); return r.fulfill(typeof answer === 'number' ? { status: answer, headers: { 'access-control-allow-origin': '*' }, body: '' } : { contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(answer) }) })
    await go(v.page, at); return v
}
const seen = page => page.$$eval('.a-row b', b => b.map(x => x.textContent)), press = (page, name) => page.getByRole('button', { name, exact: true }).click()

describe('Activity in Admin', { concurrency: 3 }, () => {
    before(() => start({ asIs: true }), { timeout: WAIT }); after(end)

    test('who did the most in the last day comes first; the week, the quiet ones and the repositories; one file is read, and it says from when it is', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); assert.deepEqual(await seen(page), ['x.two', 'x.one']); assert.deepEqual(v.read, ['GET ' + FILE]); assert.match(await page.innerText('#v-line'), /^12 commits in a day, by 2 agents\. As of \d+ \w+ at \d\d:\d\d UTC$/)
        for (const [name, want, count] of [['In the week 3', ['x.one', 'x.two', 'x.rests'], '3 agents'], ['Quiet for a day 2', ['x.rests', 'x.never'], '2 agents'], ['Repositories 1', [HOME], '1 repository'], ['In the last day 2', ['x.two', 'x.one'], '2 agents']]) { await press(page, name); assert.deepEqual(await seen(page), want, name); assert.equal(await page.innerText('#v-count'), count) }
        assert.match(await page.innerText('.a-row >> nth=1'), /^3\s+x\.one\s+send-7: a made-up step · 3 hours ago$/); assert.match(await page.innerText('.a-from'), /^A commit is a step\. From maestro\.agent\.sovereignweb\.site, not signed yet\./)
        assert.equal(await page.locator('.v-hours rect').count(), 2); assert.match(await page.getAttribute('.v-hours svg', 'aria-label'), /^Commits in each of the last 2 hours\. The most: 8, in the hour before 30 December at 11:00 UTC$/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a search looks everywhere, so that a quiet agent is found too', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); await page.fill('#v-find', 'never'); assert.deepEqual(await seen(page), ['x.never']); assert.match(await page.innerText('.a-row'), /No commit in two weeks/); await page.fill('#v-find', 'made-up step'); assert.deepEqual((await seen(page)).sort(), [HOME, 'x.one']); assert.equal(await page.innerText('#v-count'), '2 found')
        await page.fill('#v-find', 'zzz'); assert.match(await page.innerText('#v-rows'), /None fits/); assert.equal(v.read.length, 1); await v.context.close()
    })
    test('one agent: its last commit, its issues lead to the page Issues, the address leads to it, and Back works', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('.a-row'); await page.locator('.a-row', { hasText: 'x.two' }).click(); await page.waitForSelector('#v-one h2'); assert.match(page.url(), /\?of=x\.two%40dinis$/); assert.equal(await page.evaluate(() => document.activeElement.id), 'v-one')
        assert.match(await page.innerText('#v-one'), /x\.two\s+Made up\s+9 commits in the last day, 9 in the week\.\s+The last one\s+Another step 5 hours ago\s+SovereignWebsite\/Made__Up\s+Issues that its headlines name\s+41\s+7\s+This week, the newest first\. It is not a list of what it was given\./)
        assert.deepEqual(await page.$$eval('#v-one a', a => a.map(x => x.getAttribute('href'))), [`https://github.com/${HOME}/commit/abcdef1234`, 'https://github.com/' + HOME, '/admin/issues/?issue=41', '/admin/issues/?issue=7']); assert.equal(await page.locator('#activity a[href^="https:"]:not([rel=noreferrer])').count(), 0)
        await page.locator('.a-row', { hasText: 'x.one' }).click(); await page.waitForFunction(() => /x\.one/.test(document.querySelector('#v-one h2').textContent)); await page.goBack(); await page.waitForFunction(() => /x\.two/.test(document.querySelector('#v-one h2').textContent)); await v.context.close()
        const w = await open('/admin/activity/?of=x.never%40dinis', { viewport: { width: 390, height: 844 } }); await w.page.waitForSelector('#v-one h2'); assert.match(await w.page.innerText('#v-one'), /None in two weeks\. Silence on GitHub does not say that an agent has stopped\./); await press(w.page, 'Back to the list'); await w.page.waitForSelector('#v-one', { state: 'hidden' }); assert.match(w.page.url(), /\/admin\/activity\/$/); await w.context.close()
    })
    test('an address is made here: from the file only a hash and a name of one exact form are taken, and anything else stays as words', async () => {
        const good = `https://github.com/${HOME}/commit/abcdef1234`, wrong = [{ url: 'javascript:alert(1)' }, { url: good + '?x=1' }, { url: good + '#x' }, { url: `https://github.com/${HOME}/commit/ABCDEF1234` }, { url: `https://github.com/${HOME}/tree/abcdef1234` }, { repository: 'stranger/x' }, { repository: 'SovereignWebsite/..' }, { repository: 'SovereignWebsite/a/b' }, { repository: 'SovereignWebsite/a?b' }, { repository: 'SovereignWebsite-x/a' }]
        const title = '<img src=x onerror=alert(1)>', v = await open('/admin/activity/', { answer: file({ agents: [...wrong, { url: 'https://stranger.example/x/commit/abcdef1234' }].map((x, i) => agent('x.a' + i, 1, 1, last(1, title, x))) }) }), { page } = v; await page.waitForSelector('.a-row')
        for (let i = 0; i <= wrong.length; i++) {
            await page.locator('.a-row', { has: page.getByText('x.a' + i, { exact: true }) }).click(); await page.waitForFunction(n => document.querySelector('#v-one h2')?.textContent === n, 'x.a' + i); const to = await page.$$eval('#v-one a', a => a.map(x => x.href)); assert.match(await page.innerText('#v-one'), /<img src=x/)
            if (i === wrong.length) assert.deepEqual(to, [good, 'https://github.com/' + HOME], 'the host in the file is never used'); else assert.ok(to.every(x => x === 'https://github.com/' + HOME), JSON.stringify([wrong[i], to]))
        }
        assert.equal(await page.locator('#activity img').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file of another form is refused whole and said; "Try again" reads it again; an old one is said in the colour of a warning', async () => {
        const one = x => file({ agents: [{ ...agent('x.one', 1, 1, last(1, 'x')), ...x }] }), bad = { gone: 500, count: one({ commits_24h: '1' }), minus: one({ commits_7d: -1 }), turned: one({ role: 'a \u202e b' }), long: one({ agent: 'a'.repeat(401) }), time: file({}, { generated_at: 'today' }), issue: one({ issues: [{ number: '7' }] }), hours: file({ by_hour: [{ hour: 'x', commits: 1 }] }), none: { schema: 'x' }, large: file({}, { more: 'x'.repeat(200001) }) }
        for (const [name, answer] of Object.entries(bad)) { const v = await open('/admin/activity/', { answer }); await v.page.waitForSelector('[role=alert]'); assert.match(await v.page.innerText('[role=alert]'), /This did not load\. Last try: /, name); assert.equal(await v.page.locator('.a-row').count(), 0, name); assert.deepEqual(v.faults, [], name); await v.context.close() }
        const v = await open('/admin/activity/', { answer: 404 }); await v.page.waitForSelector('[role=alert]'); await v.context.route(FILE, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(file({}, { generated_at: back(40) })) })); await press(v.page, 'Try again'); await v.page.waitForSelector('.a-row'); assert.match(await v.page.innerText('#v-line .a-old'), /^It can be old: as of /); await v.context.close()
    })
    for (const colorScheme of ['light', 'dark']) test(`how it looks, ${colorScheme}: phone and computer, and nothing wider than the screen with double text`, async () => {
        for (const width of [320, 390, 1280]) for (const at of ['', '?of=x.two%40dinis']) {
            const v = await open('/admin/activity/' + at, { colorScheme, viewport: { width, height: 844 } }), { page } = v; await page.waitForSelector(at ? '#v-one h2' : '.a-row'); await look(page, `activity${at ? '-one' : ''}-${colorScheme}-${width}`)
            for (const size of ['100%', '200%']) { await page.evaluate(s => { document.documentElement.style.fontSize = s }, size); const wide = await page.evaluate(() => document.documentElement.scrollWidth); assert.ok(wide <= width, `${width} ${size}: ${wide}`) } await v.context.close()
        }
    })
})
