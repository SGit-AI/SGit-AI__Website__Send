/* test_chosen.mjs (Issues__Send #1108): a file that somebody chooses is counted once while the page is open, also when it is not sent. In Chromium, with the counter's own code and a note book in the place of the counter.
 *   node --test tests/test_chosen.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, go, says, countSteps, picture } from './browser.mjs'

before(() => start(), { timeout: WAIT }); after(end)
const steps = page => page.evaluate(() => (window.__steps ?? []).map(s => s.join(':'))), text = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from('made up') })
async function at(address) { const v = await visitor(); await countSteps(v.context); await go(v.page, address); await v.page.waitForLoadState('networkidle'); return v }
const until = (page, step) => page.waitForFunction(s => window.__steps?.some(x => x[0] === s), step, { timeout: WAIT })

for (const address of ['/send/', '/']) test(`${address}: a file, and then another one, is one note with no value; nothing was sent`, async () => {
    const v = await at(address), { page } = v; assert.deepEqual(await steps(page), [], 'nothing before a choice'); await page.setInputFiles('#file', text('plan.txt')); await until(page, 'file.chosen')
    await page.setInputFiles('#file', text('other.txt')); await says(page, '#picked', /other\.txt/); await page.waitForTimeout(500); assert.deepEqual(await steps(page), ['file.chosen']); assert.deepEqual(v.faults, []); await v.context.close()
})
test('several files are one note; a photo counts once the page knows that nobody sent it to this person', async () => {
    const v = await at('/send/'); await v.page.setInputFiles('#file', [text('a.txt'), text('b.txt')]); await until(v.page, 'file.chosen'); assert.deepEqual(await steps(v.page), ['file.chosen']); await v.context.close()
    const w = await at('/send/'), photo = await w.page.evaluate(async () => { const c = Object.assign(document.createElement('canvas'), { width: 300, height: 200 }), x = c.getContext('2d'); x.fillStyle = '#386'; x.fillRect(0, 0, 300, 200); const b = await new Promise(ok => c.toBlob(ok, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())] })
    await w.page.setInputFiles('#file', picture(Buffer.from(photo), 'hill.png')); await until(w.page, 'file.chosen'); assert.deepEqual(await steps(w.page), ['file.chosen']); await w.context.close()
})
test('not counted: an example of ours, and a picture that somebody sent', async () => {
    const v = await at('/send/'); await v.page.click('#examples [data-try]'); await says(v.page, '#example-note', /This is an example/); await v.page.waitForSelector('#picked li', { timeout: WAIT }); await v.page.waitForTimeout(3000); assert.deepEqual(await steps(v.page), []); await v.context.close()
    const w = await at('/send/'); await w.page.setInputFiles('#file', picture(await readFile(path.join(ROOT, 'website/static/agents/read/pictures/p01.png')))); await until(w.page, 'secret.read'); await w.page.waitForTimeout(1000); assert.deepEqual(await steps(w.page), ['secret.read']); await w.context.close()
})
