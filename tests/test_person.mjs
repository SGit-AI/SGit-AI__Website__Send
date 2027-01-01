/* test_person.mjs: the main pages, as somebody sees them who comes for the first time with a phone. The site gives some lines to people alone, and none to a browser that a test drives:
 * the line of the first visit lay over the button that sends, live, and no test saw it (cl-1.send.qa, 31 December 2026; brought to v0.2.81 by cl-2.send.qa). So visitor({ person: true }) looks like a person's.
 *   SEND_API=<checkout> node --test tests/test_person.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { start, end, visitor, go, origin, WWW, WAIT } from './browser.mjs'
import { page as local } from '../tools/serve.mjs'
before(start); after(end)

const PHONES = [[320, 568], [360, 640], [390, 664]], phone = ([width, height]) => visitor({ person: true, viewport: { width, height }, isMobile: true, hasTouch: true })
/** Each page and its main button. The line about the costs is for everybody on a first visit, on every page. file: the button that sends, once a file is chosen. */
const LINE = '#used-first', PAGES = [['/', '#send-form .drop-btn', 'file'], ['/pt/', '#send-form .drop-btn', 'file'], ['/send/', '#paste-button', 'file'], ['/settings/', '#access-button'], ['/open/', '#choose-picture'], ['/secret/', '#choose'], ['/secret/share/', '#made-up'], ['/keys/', null], ['/drive/', '#dv-sign-in'], ['/login/', '#keep-it']]
/** What a finger meets at a tenth, the middle and nine tenths of the height, and at both ends of the row in the middle. */
const meets = (page, at) => page.evaluate(at => { const e = document.querySelector(at), g = e.getBoundingClientRect(); return [[.5, .1], [.5, .5], [.5, .9], [.1, .5], [.9, .5]].map(([x, y]) => { const hit = document.elementFromPoint(g.left + g.width * x, g.top + g.height * y); return hit && (e.contains(hit) || e.closest('label')?.contains(hit)) ? 'it' : hit ? hit.closest('[id]')?.id ?? hit.tagName : 'nothing' }).filter(x => x !== 'it') }, at)
/** First where the page leaves it, when all of it is on the screen; then in the middle, where a person can always bring it. */
async function free(page, at, name) {
    const whole = () => page.evaluate(at => { const g = document.querySelector(at).getBoundingClientRect(); return g.top >= 0 && g.bottom <= innerHeight }, at); if (await whole()) assert.deepEqual(await meets(page, at), [], `${name}: something lies over ${at}`)
    await page.evaluate(at => document.querySelector(at).scrollIntoView({ block: 'center', behavior: 'instant' }), at); await page.waitForTimeout(100); assert.deepEqual(await meets(page, at), [], `${name}: ${at} cannot be brought free`)
}
const away = v => v.sent.map(r => r.split(' ')[1]).filter(u => /^https?:/.test(u) && !['localhost', '127.0.0.1', 'api.send.sgit.ai'].includes(new URL(u).hostname))          // answered from the pinned release, on this machine

for (const size of PHONES) test(`a first visit on a phone of ${size.join(' x ')}: nothing lies over the main button, before and after a file is chosen; no error, and nothing goes out`, { concurrency: 3 }, async t => {
    await Promise.all(PAGES.map(([at, main, then]) => t.test(at, async () => {
        const v = await phone(size), { page } = v, name = `${at} at ${size.join(' x ')}`; await go(page, at); assert.equal(await page.evaluate(() => navigator.webdriver), false)
        await page.waitForSelector(LINE, { timeout: WAIT }); await page.waitForTimeout(300)          // without the line this test sees nothing
        if (main) { await page.waitForSelector(main, { timeout: WAIT }); await free(page, main, name) }
        if (then) {
            await page.evaluate(() => scrollTo(0, 0)); await page.waitForSelector('#paste-button:not(.waits)', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#file', { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.waitForSelector('#send-form:not([data-looking]) #go', { timeout: WAIT }); await page.waitForTimeout(1000); await free(page, '#go', `${name}, with a file`)
            if (size[0] === 360 && at === '/send/') { await page.locator('label:has(input[name=via][value=picture])').tap(); await page.locator('#go').tap(); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }) }          // once for real, with a finger
        }
        assert.deepEqual(away(v), [], name); assert.deepEqual(v.faults, [], name); await v.context.close()
    })))
})

test('the line lies over no link and no button of the page, at its start and at its end', async () => {
    for (const size of PHONES) for (const at of ['/send/', '/settings/', '/open/']) {
        const v = await phone(size), { page } = v; await go(page, at); await page.waitForSelector(LINE, { timeout: WAIT }); await page.waitForTimeout(300)
        for (const end of [false, true]) { await page.evaluate(end => scrollTo({ top: end ? document.documentElement.scrollHeight : 0, behavior: 'instant' }), end); await page.waitForTimeout(200)
            assert.deepEqual(await page.evaluate(line => { const e = document.querySelector(line), l = e.getBoundingClientRect(); return [...document.querySelectorAll(':is(main, footer) :is(a, button)')].filter(x => x.checkVisibility() && [...x.getClientRects()].some(r => { const X = r.left + r.width / 2, Y = r.top + r.height / 2; return r.bottom > l.top + 1 && r.top < l.bottom - 1 && e.contains(document.elementFromPoint(X, Y)) })).map(x => x.innerText.trim()) }, LINE), [], `${at} at ${size.join(' x ')}, ${end ? 'the end' : 'the start'}`) }
        await v.context.close()
    }
})

test('at the address of our own site a visit like a person\'s is counted as one, and the note is answered on this machine: no other server hears of it', async () => {
    const v = await visitor({ person: true, server: false }), { page, context } = v; await context.route('https://send.sgit.ai/**', async r => { const p = await local(WWW, new URL(r.request().url()).pathname, true); await r.fulfill({ status: p ? 200 : 404, contentType: p?.type ?? 'text/plain', body: p?.body ?? '' }) })
    const noted = page.waitForRequest(r => r.method() === 'POST' && r.url().startsWith('https://dev.send.sgraph.ai/api/vault/append/write/'), { timeout: WAIT }); await page.goto('https://send.sgit.ai/send/?via=synthetic-checks'); const answer = await (await noted).response(); assert.equal(answer.status(), 204, 'the answer of this machine, and not of a server'); assert.equal(await answer.serverAddr(), null)
    assert.equal(await page.evaluate(() => window.SGObs.sent().some(n => n.agent)), false); assert.deepEqual([...new Set(away(v).map(u => new URL(u).host))].sort(), ['dev.send.sgraph.ai', 'send.sgit.ai']); await context.close()
})
