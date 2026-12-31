/* test_jobs.mjs (Issues__Send #1108): the steps of a job that are counted (website/assets/obs/jobs.mjs), in Node and in Chromium, with a note book in the place of the counter.
 *   node --test tests/test_jobs.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, go, countSteps, asSecret, api } from './browser.mjs'

before(() => start(), { timeout: WAIT }); after(end)
const steps = page => page.evaluate(() => (window.__steps ?? []).map(s => s.join(':'))), plan = { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }
const until = (page, step) => page.waitForFunction(s => window.__steps?.some(x => x[0] === s), step, { timeout: WAIT })
async function at(address, options = {}, before = null) { const v = await visitor({ token: true, ...options }); await countSteps(v.context); if (before) await v.context.addInitScript(before); await go(v.page, address); await v.page.waitForLoadState('networkidle'); return v }

test('only a step of the list goes, once, with no value and on its own, never at once; one that failed belongs to the job before it; anything else that the page says goes nowhere', async () => {
    const was = [globalThis.window, globalThis.SGObs]; globalThis.window = globalThis; const got = []; globalThis.SGObs = { alone: (...a) => { got.push(a.filter(x => x !== undefined).join(':')); return true }, event: () => assert.fail('never event(): it carries the visit') }
    try {
        const { heard } = await import('../website/assets/obs/jobs.mjs'), { WAIT: wait } = await import('../website/assets/app/files-count.js'), kept = { ...wait }; Object.assign(wait, { least: 5, spread: 10 })
        for (const bad of [undefined, null, 'x', [], [null, 'failed'], ['send-a-file'], ['pass-a-password', 'the made-up door code'], ['__proto__', 'type'], ['file', 'sent'], ['file', 'name'], [{}, 'type']]) assert.equal(heard(bad), false, JSON.stringify(bad))
        assert.equal(heard(['pass-a-password', 'type']), true); assert.equal(heard(['pass-a-password', 'type']), false, 'once'); assert.deepEqual(got, [], 'not at once'); assert.equal(heard([null, 'failed']), true); assert.equal(heard(['send-a-file', 'encrypt']), false, 'not counted'); assert.equal(heard([null, 'failed']), true); assert.equal(heard([null, 'own-key']), false)
        await new Promise(ok => setTimeout(ok, 60)); assert.deepEqual(got.sort(), ['pass-a-password.failed', 'pass-a-password.type', 'send-a-file.failed']); Object.assign(wait, kept)
        delete globalThis.SGObs; assert.equal(heard(['send-a-file', 'stopped']), false, 'nothing without alone()')
    } finally { [globalThis.window, globalThis.SGObs] = was }
})
test('a password that somebody begins to type is one note, however long it gets, and has nothing of it', async () => {
    const v = await at('/send/'), { page } = v; await page.click('#start-text'); await page.waitForSelector('#send-form[data-stage="secret"]'); await page.waitForTimeout(500); assert.ok(!(await steps(page)).includes('pass-a-password.type'), 'nothing before a letter'); await page.locator('#secret-text').pressSequentially('tulip ladder 42'); await until(page, 'pass-a-password.type'); await page.waitForTimeout(500)
    const all = await steps(page); assert.equal(all.filter(s => s === 'pass-a-password.type').length, 1); assert.ok(!/tulip|ladder|42/.test(JSON.stringify(all))); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a password that is pasted into the first box has begun too, though no letter was typed in its own', async () => {
    const v = await at('/send/'), { page } = v; await page.fill('#start-text', 'tulip ladder 42'); await page.waitForSelector('#send-form[data-stage="secret"]'); await until(page, 'pass-a-password.type'); assert.equal((await steps(page)).filter(s => s === 'pass-a-password.type').length, 1); assert.ok(!/tulip/.test(JSON.stringify(await steps(page)))); await v.context.close()
})
test('a file whose sending does not work is one note, also when it does not work twice; and one that is stopped', async () => {
    const v = await at('/send/', { lost: true }), { page } = v; await v.context.route(api.base + '/api/transfers/**', r => r.abort()); await page.setInputFiles('#file', plan); await page.click('#go:enabled', { timeout: WAIT }); await until(page, 'send-a-file.failed')
    await page.click('#go:enabled', { timeout: WAIT }); await page.waitForTimeout(1500); assert.deepEqual((await steps(page)).filter(s => /^send-a-file/.test(s)), ['send-a-file.failed']); assert.ok(!(await steps(page)).includes('file.sent')); await v.context.close()
    const w = await at('/send/', { lost: true }); await w.context.route(api.base + '/api/transfers/**', async r => { await new Promise(ok => setTimeout(ok, 3000)); await r.continue().catch(() => {}) }); await w.page.setInputFiles('#file', plan); await w.page.click('#go:enabled', { timeout: WAIT }); await w.page.click('#send-cancel', { timeout: WAIT }); await until(w.page, 'send-a-file.stopped'); assert.ok(!(await steps(w.page)).includes('send-a-file.failed')); await w.context.close()
})
test('where the counting is paused on this device, its code is not even loaded', async () => {
    const v = await at('/send/', {}, () => { try { localStorage.setItem('sg.obs.off', '1') } catch { /* a frame with no storage */ } }), { page } = v; await asSecret(page); await page.fill('#secret-text', 'made up'); await page.waitForTimeout(1500); assert.ok(!v.sent.some(s => /obs\/jobs\.mjs/.test(s))); assert.ok(!(await steps(page)).includes('pass-a-password.type')); await v.context.close()
})
test('a card that is made on the home page: begun is one note and taken along is one, however often; the page for cards among the tools counts nothing', async () => {
    const cards = async page => (await steps(page)).filter(s => /^make-a-card/.test(s)), make = async page => { await page.fill('#text', 'made up'); await page.fill('#text', 'made up, longer'); for (let i = 0; i < 2; i++) { await page.waitForSelector('#save:not([disabled])', { timeout: WAIT }); await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save')]) } }
    const v = await at('/', { acceptDownloads: true }), { page } = v; await page.click('[data-make=card]'); await page.waitForSelector('#m-card #text', { timeout: WAIT }); await page.waitForTimeout(500); assert.deepEqual(await cards(page), [], 'our example on the card is none')
    await make(page); await until(page, 'make-a-card.hand-over'); await page.waitForTimeout(500); assert.deepEqual(await cards(page), ['make-a-card.write', 'make-a-card.hand-over']); assert.ok(!/made up/.test(JSON.stringify(await steps(page)))); assert.deepEqual(v.faults, []); await v.context.close()
    const w = await at('/tools/cards/', { acceptDownloads: true }); await w.page.waitForSelector('#text', { timeout: WAIT }); await make(w.page); await w.page.waitForTimeout(1500); assert.deepEqual(await cards(w.page), []); assert.ok(!w.sent.some(s => /obs\/jobs\.mjs/.test(s))); await w.context.close()
})
