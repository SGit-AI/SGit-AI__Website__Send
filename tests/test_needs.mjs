/* test_needs.mjs: "Waits for you" on /admin/: the questions for Dinis that stand on our issues (Issues__Send #521).
 * Every issue here is made up. Nothing is asked of api.github.com: this machine answers for it. The page is as it is published, with its own policy.
 *
 *   node --test tests/test_needs.mjs
 *
 * The settings are those of browser.mjs: SEND_API, AXE, SHOTS. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, look, go } from './browser.mjs'

const MEDIA = JSON.parse(await readFile(path.join(ROOT, 'website/data/media.json'), 'utf8')).items.filter(i => i.state === 'waiting').length
/** The number beside "Waits for you", when it is the one that it has to be: n questions, what waits in Media, and "+" because the file of the decisions does not come in these tests. */
const beside = (page, n) => page.waitForFunction(([words]) => { const e = document.querySelector('#waits-n'); return words ? !e.hidden && e.textContent === words : e.hidden }, [n + MEDIA ? `${n + MEDIA}+` : ''], { timeout: 10000 })

const back = h => new Date(Date.now() - h * 3600000).toISOString().slice(0, 19) + 'Z', OUR = 'riskmandate-agent'
const issue = (number, hours, body, more = {}) => ({ number, title: `Made-up issue ${number}`, body, comments: 0, created_at: back(hours), user: { login: 'DinisCruz' }, html_url: 'javascript:alert(1)', ...more })
const says = (hours, body, login = OUR) => ({ body, created_at: back(hours), user: { login }, author_association: 'OWNER' })
const found = (items, more = {}) => ({ total_count: items.length, incomplete_results: false, items, ...more }), ASK = '**Blocking question** for Dinis, from cl-9.made.up@dinis (account X). It blocks only this: **shall we go on with v0.2.99 as drawn?** I would say yes.'
/** marked, asked: what the two searches find. talks: the comments of each issue, or a number for a status. */
async function open({ marked = found([]), asked = found([]), talks = {}, ...options } = {}) {
    const v = await visitor({ server: false, lost: true, ...options }), reply = (r, x) => r.fulfill(typeof x === 'number' ? { status: x, headers: { 'access-control-allow-origin': '*' }, body: '' } : { contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) }); v.read = []; v.reply = reply
    await v.context.route('https://conductor.agents.sovereignweb.site/**', r => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
    await v.context.route('https://api.github.com/**', r => {
        const u = new URL(r.request().url()), q = u.searchParams.get('q'); v.read.push([u.pathname, q, u.searchParams.get('page'), r.request().method(), r.request().headers().authorization].filter(Boolean).join(' '))
        return reply(r, q ? (q.includes('label:') ? marked : asked) : talks[/issues\/(\d+)\/comments$/.exec(u.pathname)[1]] ?? 404)
    })
    await go(v.page, '/admin/'); await v.page.waitForFunction(() => !document.querySelector('#needs > .a-load')); return v
}
const rows = page => page.$$eval('#needs .a-row', a => a.map(x => [x.getAttribute('href'), x.querySelector('b').textContent])), one = async (body, more) => { const v = await open({ asked: found([issue(7, 50, '')]), talks: { 7: Array.isArray(body) ? body : [says(1, body)] }, ...more }), r = await rows(v.page); await v.context.close(); return r }

describe('What needs Dinis, from our issues', { concurrency: 3 }, () => {
    before(() => start({ asIs: true }), { timeout: WAIT }); after(end)

    test('the questions of labels and of comments in one list, those of the last three days above the older ones and in each group the oldest first, each with one sentence and one link that stays in Admin; and what it asks GitHub', async () => {
        const v = await open({ marked: found([issue(3, 200, '> **For Dinis, by voice:** Do you agree with [the table](https://stranger.example/a?b)? It has more.\n\nText'), issue(4, 300, '> a quote first\n\n> **For Dinis, at a computer:** open the settings, then choose "Our team". No agent can.'), issue(5, 9, 'No question here')]),
            asked: found([issue(6, 400, 'x'), issue(9, 2, 'x')]), talks: { 6: [says(5, 'Something'), says(3, ASK)], 9: [says(71, '**Blocking question** for Dinis: may this go?')] } }), { page } = v
        assert.deepEqual(await rows(page), [['/admin/issues/?issue=9', 'May this go?'], ['/admin/issues/?issue=6', 'Shall we go on with v0.2.99 as drawn?'], ['/admin/issues/?issue=4', 'Open the settings, then choose "Our team".'], ['/admin/issues/?issue=3', 'Do you agree with the table?']])
        assert.deepEqual(await page.$$eval('#needs > h3, #needs > ul', a => a.map(x => x.tagName === 'H3' ? x.textContent : x.children.length)), ['The last three days', 2, 'Older', 2])
        await beside(page, 4); assert.match(await page.innerText('#needs'), /Made-up issue 6 · asked 3 hours ago/); assert.match(await page.innerText('#needs'), /Made-up issue 3 · issue of 8 days ago/)
        assert.match(await page.innerText('#needs .a-from'), /^1 more issue is marked for you, with no question at the top\. From our issues at GitHub, read now, and only what our own accounts wrote\. GitHub sees your address\.$/)
        assert.deepEqual(v.read.sort(), ['/repos/SovereignWebsite/Issues__Send/issues/6/comments 1 GET', '/repos/SovereignWebsite/Issues__Send/issues/9/comments 1 GET', '/search/issues repo:SovereignWebsite/Issues__Send is:issue is:open in:comments "Blocking question for Dinis" GET', '/search/issues repo:SovereignWebsite/Issues__Send is:issue is:open label:"dinis:voice","dinis:computer" GET'])
        assert.ok(await page.evaluate(() => document.querySelector('#needs').getBoundingClientRect().top < document.querySelector('#waiting').getBoundingClientRect().top)); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('only our own accounts are read, whatever a comment or an issue says of itself; and a stranger cannot take a question away', async () => {
        assert.deepEqual(await one([says(2, ASK, 'a-stranger')]), []); assert.deepEqual(await one([says(3, ASK), says(1, '**Decided by Dinis**', 'a-stranger')]), [['/admin/issues/?issue=7', 'Shall we go on with v0.2.99 as drawn?']])
        const v = await open({ marked: found([issue(8, 3, '> **For Dinis, by voice:** Will you pay?', { user: { login: 'a-stranger' } })]) }); assert.deepEqual(await rows(v.page), []); assert.match(await v.page.innerText('#needs'), /No question waits on our issues/); await v.context.close()
    })
    test('a newer question takes the place of the one before, and "Decided by Dinis" or "Answered by Dinis" takes it away; words about a question are none', async () => {
        const later = '**Blocking question** for Dinis, in place of the one before: **which of the two?** I propose one.', at = words => [['/admin/issues/?issue=7', words]]
        assert.deepEqual(await one([says(5, ASK), says(4, later)]), at('Which of the two?')); for (const end of ['cl-1.made.up: **Decided by Dinis, 31 December:** yes', '**Answered by Dinis:** the first']) assert.deepEqual(await one([says(5, ASK), says(4, end)]), []); assert.deepEqual(await one([says(5, ASK), says(4, '**Decided by Dinis**'), says(2, later)]), at('Which of the two?'))
        for (const none of ['On the blocking question for Dinis: it waits.', '**Blocking question** for security: how?', '> **Blocking question** for Dinis: a quote?']) assert.deepEqual(await one(none), [], none)
        for (const [said, words] of [['**Blocking question for Dinis:** yes or no?', 'Yes or no?'], ['**Blocking question** for Dinis\n\nMay it go? Or not.', 'May it go?'], ['**Blocking question** for Dinis: choose one of these. Then we go on.', 'Choose one of these.'], ['**Blocking question** for Dinis', 'A question on this issue']]) assert.deepEqual(await one(said), at(words), said)
        const v = await open({ marked: found([issue(7, 90, 'No question at the top')]), asked: found([issue(7, 90, '')]), talks: { 7: [says(1, ASK)] } }); assert.equal((await rows(v.page)).length, 1); assert.equal(await v.page.locator('#needs h3').count(), 0, 'one group needs no title'); assert.doesNotMatch(await v.page.innerText('#needs'), /marked for you/); await v.context.close()
    })
    test('what comes from GitHub is text: no markup, no address of its own, a letter that turns the text is seen, and a long sentence is cut', async () => {
        const v = await open({ asked: found([issue(7, 9, '', { title: '<b>x</b> \u202e' })]), talks: { 7: [says(1, '**Blocking question** for Dinis: <img src=x onerror=alert(1)> [here](https://stranger.example/) a\u202eb ' + 'long '.repeat(90) + '?')] } }), { page } = v, words = (await rows(page))[0][1]
        assert.match(words, /^<img src=x onerror=alert\(1\)> here a\ufffdb long/); assert.equal(words.length, 240); assert.match(words, /\.\.\.$/); assert.match(await page.innerText('#needs small'), /^<b>x<\/b> \ufffd · asked/); assert.equal(await page.locator('#needs img, #needs b b, #needs a:not([href^="/admin/issues/"])').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('an issue with many comments: the newest two pages of them are read', async () => {
        const v = await open({ asked: found([issue(7, 9, '', { comments: 201 })]), talks: { 7: [says(1, ASK)] } }); assert.deepEqual(v.read.filter(x => x.startsWith('/repos')).sort(), [2, 3].map(p => `/repos/SovereignWebsite/Issues__Send/issues/7/comments ${p} GET`)); await v.context.close()
    })
    test('what did not come is said, and never "nothing waits": GitHub has enough, another form, the comments of one, or not all of them', async () => {
        for (const [asked, words] of [[403, /This did not load[^]*Wait a minute, and try again/], [500, /This did not load/], [{ items: [] }, /This did not load/], [found([issue('7', 1, '')]), /This did not load/]]) { const v = await open({ asked }); assert.match(await v.page.innerText('#needs'), words); assert.doesNotMatch(await v.page.innerText('#needs'), /No question/); await beside(v.page, 0); await v.context.close() }
        const v = await open({ asked: found([issue(7, 9, ''), issue(8, 9, '')]), talks: { 7: [says(1, ASK)], 8: 500 } }); assert.equal((await rows(v.page)).length, 1); assert.match(await v.page.innerText('#needs'), /GitHub did not give the comments of 8\. A question can be there\./); await v.context.close()
        const w = await open({ asked: found([], { incomplete_results: true }) }); assert.match(await w.page.innerText('#needs'), /No question was found\.\s+GitHub did not give all of them/); await w.context.close(); const many = Array.from({ length: 13 }, (_, i) => issue(i + 1, 9, '')), x = await open({ asked: found(many), talks: Object.fromEntries(many.map(i => [i.number, []])) }); assert.match(await x.page.innerText('#needs'), /did not give all of them/); assert.equal(x.read.filter(r => r.startsWith('/repos')).length, 12); await x.context.close()
        const y = await open({ asked: 500 }); await y.context.route('https://api.github.com/**', r => y.reply(r, found([]))); await y.page.locator('#needs').getByRole('button', { name: 'Try again' }).click(); await y.page.waitForFunction(() => /No question waits on our issues/.test(document.querySelector('#needs').textContent)); await y.context.close()
    })
    for (const colorScheme of ['light', 'dark']) test(`how it looks, ${colorScheme}: on a phone the first question is on the first screen, and nothing is wider than the screen with double text`, async () => {
        for (const width of [320, 390, 1280]) {
            const v = await open({ colorScheme, viewport: { width, height: 844 }, marked: found([issue(3, 200, '> **For Dinis, by voice:** Do you agree with the table?'), issue(4, 300, 'x')]), asked: found([issue(6, 400, 'x')]), talks: { 6: [says(3, ASK)] } }), { page } = v; await look(page, `needs-${colorScheme}-${width}`)
            const y = await page.locator('#needs .a-row').first().evaluate(e => e.getBoundingClientRect().bottom); assert.ok(y < 600, `${width}: the first question ends at ${y}`)
            for (const size of ['100%', '200%']) { await page.evaluate(s => { document.documentElement.style.fontSize = s }, size); const wide = await page.evaluate(() => document.documentElement.scrollWidth); assert.ok(wide <= width, `${width} ${size}: ${wide}`) } await v.context.close()
        }
    })
})
