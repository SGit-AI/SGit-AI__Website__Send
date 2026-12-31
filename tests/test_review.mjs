/* test_review.mjs: /admin/review/ (Issues__Send #1045): the workflows, each step on its real page, and what the page tells Messages about it.
 *
 *   SEND_API=<checkout> node --test tests/test_review.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import * as M from './browser.mjs'
const { go, visitor, WAIT } = M, data = async f => JSON.parse(await readFile(path.join(M.ROOT, 'website/data', f), 'utf8'))
before(M.start); after(M.end)
const KEY = 'send.sgit.ai.review', LOOK = 'send.sgit.ai.messages-look', kept = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key)

test('review.json: each step is on a page that is there, each agent is in people.json, and an id says one step', async () => {
    const d = await data('review.json'), ids = new Set((await data('people.json')).people.map(p => p.id)), { STEP } = await import('data:text/javascript,' + encodeURIComponent((await readFile(path.join(M.ROOT, 'website/assets/app/review.mjs'), 'utf8')).match(/^export const .*$/m)[0]))
    const steps = d.workflows.flatMap(w => w.steps.map((s, i) => ({ ...s, id: `${w.id}/${i + 1}` }))); assert.ok(steps.length >= 11); assert.equal(new Set(steps.map(s => s.id)).size, steps.length)
    for (const s of steps) { assert.match(s.id, STEP); assert.ok(ids.has(s.agent), `${s.id}: ${s.agent}`); assert.ok(existsSync(path.join(M.WWW, s.page.split('?')[0], 'index.html')), `${s.id}: ${s.page}`) }
    for (const p of d.parts) assert.ok(ids.has(p.agent), p.part); assert.ok(d.parts.some(p => !p.pages.length), 'somebody for all the rest')
})
test('where Messages is set up, a press on a step goes to its page with the panel open, and keeps its id and nothing else; what was said is shown; without Messages nothing is kept', async () => {
    const v = await visitor({ viewport: { width: 1280, height: 900 } }), { page } = v; await go(page, '/admin/review/'); assert.ok(await page.isVisible('#r-without')); assert.equal(await page.locator('.r-card').count(), 3); assert.equal(new Set(await page.locator('.r-card h2').evaluateAll(h => h.map(x => Math.round(x.getBoundingClientRect().top)))).size, 1, 'the titles stand in one line'); await M.look(page, 'review-1280')
    for (const width of [390, 320]) { await page.setViewportSize({ width, height: 800 }); await go(page, '/admin/review/'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); await M.look(page, 'review-' + width) } await page.setViewportSize({ width: 1280, height: 900 }); await go(page, '/admin/review/')
    await page.click('[data-step="file/2"]'); await page.waitForURL('**/send/'); assert.equal(await kept(page, KEY), null, 'nothing is kept where there is no Messages')
    await page.evaluate(() => localStorage.setItem('send.sgit.ai.feedback-on', '1')); await go(page, '/admin/review/'); assert.ok(await page.isHidden('#r-without'))
    await page.click('#fb-button'); await page.waitForSelector('#fb-pane:not([hidden])', { timeout: WAIT }); await page.click('.fb-x')          // the panel stands beside this page too (security, 31 December 2026)
    await page.click('li [data-step="file/2"]'); await page.waitForURL('**/send/'); const k = await kept(page, KEY); assert.deepEqual(Object.keys(k).sort(), ['at', 'step']); assert.equal(k.step, 'file/2'); assert.equal((await kept(page, LOOK)).open, true); await page.waitForSelector('#fb-pane:not([hidden])', { timeout: WAIT })
    // as Messages will write it; a word that is not ours is not shown
    await page.evaluate(([key, k]) => localStorage.setItem(key, JSON.stringify({ ...k, said: { 'file/1': 'fine', 'file/2': 'said', 'password/1': '<b>odd</b>' } })), [KEY, k]); await go(page, '/admin/review/'); const file = page.locator('.r-card').nth(1)
    assert.deepEqual(await file.locator('.r-said').allInnerTexts(), ['Good as it is', 'You said something', '']); assert.equal(await file.locator('.r-go a').innerText(), 'Go on'); assert.equal(await file.locator('.r-go a').getAttribute('data-step'), 'file/3'); assert.equal(await page.locator('.r-card').first().locator('.r-said').first().innerText(), ''); assert.equal(await page.locator('.r-card').first().locator('.r-go a').innerText(), 'Start')
    // what was begun comes first, also where something was sent already, and wherever it stands; and a step that was passed over is offered before the first one (cg-2.send.conductor, #1044)
    const shows = async (said, begun) => { await page.evaluate(([key, v]) => localStorage.setItem(key, JSON.stringify(v)), [KEY, { said, begun }]); await go(page, '/admin/review/'); const b = file.locator('.r-go a'); return [await b.innerText(), await b.getAttribute('data-step')] }
    for (const n of [1, 2, 3]) assert.deepEqual(await shows({ 'file/1': 'fine', 'file/2': 'said', 'file/3': 'fine' }, { [`file/${n}`]: true }), ['Finish what you began', `file/${n}`])
    assert.equal(await file.locator('.r-said').nth(2).innerText(), 'Begun, not sent'); assert.deepEqual(await shows({ 'file/1': 'fine', 'file/2': 'said', 'file/3': 'fine' }, {}), ['Walk it again', 'file/1']); assert.deepEqual(await shows({ 'file/3': 'fine' }), ['Go on', 'file/1']); assert.deepEqual(await shows(null, { 'file/2': 'odd' }), ['Start', 'file/1'])
    await page.evaluate(() => localStorage.setItem('send.sgit.ai.review', '{broken')); await go(page, '/admin/review/'); assert.equal(await file.locator('.r-go a').innerText(), 'Start'); await v.context.close()
})
test('a step on a page that may hold no panel, and every step on a phone: the button says that a review is on and which step, follows it from another window, and is quiet again when it ends or is an hour old', async () => {
    const v = await visitor({ viewport: { width: 1280, height: 900 } }), { page } = v; await go(page, '/admin/review/'); await page.evaluate(() => localStorage.setItem('send.sgit.ai.feedback-on', '1')); await go(page, '/admin/review/')
    const says = async (page, words) => { await page.waitForFunction(w => document.getElementById('fb-button')?.textContent === w, words, { timeout: WAIT }) }
    await page.locator('.r-card').first().locator('.r-go a').click(); await page.waitForURL('**/use-cases/send-a-password/'); await says(page, 'Review, step 1: open Messages'); assert.equal(await page.locator('#fb-pane').count(), 0); await M.look(page, 'review-step-closed')          // the button stands in a landmark of its own
    const other = await v.context.newPage(); await go(other, '/about/privacy/'); const put = r => other.evaluate(r => localStorage.setItem('send.sgit.ai.review', r), typeof r === 'string' ? r : JSON.stringify(r)), at = Date.now()
    await put({ step: 'password/2', at }); await says(page, 'Review, step 2: open Messages')
    for (const odd of [{ at }, { step: 'password/2', at: at - 3_700_000 }, { step: 'password/2', at: at + 3_700_000 }, { step: 'password/2' }, { step: '<b>1</b>/1', at }, { step: ['password/2'], at }, '{broken', 'null']) { await put({ step: 'password/2', at }); await says(page, 'Review, step 2: open Messages'); await put(odd); await says(page, 'Messages') }
    await put({ step: 'file/1', at }); for (const width of [390, 320]) { await page.setViewportSize({ width, height: 800 }); await go(page, '/send/'); await says(page, 'Review, step 1: open Messages'); const b = await page.locator('#fb-button').boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= width && b.height < 70, `${width}: ${JSON.stringify(b)}`); await M.look(page, 'review-step-' + width) }
    await v.context.close()
})
test('the bar on a small phone: the last word in it is whole, in English and in Portuguese, and nothing lies over anything', async () => {
    for (const at of ['/', '/pt/']) for (const width of [320, 360]) {
        const v = await visitor({ viewport: { width, height: 700 } }), { page } = v; await go(page, at)
        const r = await page.evaluate(() => { const s = document.querySelector('nav.site .sign'), b = [...document.querySelector('nav.site .row').children].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect()).filter(b => b.width).sort((a, b) => a.left - b.left); return { cut: s.scrollWidth - s.clientWidth, over: b.slice(1).some((x, i) => x.left < b[i].right - .5), wide: document.documentElement.scrollWidth > innerWidth } })
        assert.deepEqual(r, { cut: 0, over: false, wide: false }, `${at} ${width}`); await v.context.close()
    }
})
