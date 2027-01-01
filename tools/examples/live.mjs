/* live.mjs: does every example of /examples/ open, on the live site, for somebody who has never been there? For every day, and not for the gate: it needs the network (Issues__Send #493).
 * The three that are there to stay closed have to say why (#722).
 * check.mjs asks whether the pictures in the vault are the right ones. This one presses "Open it here" in a new browser, signed out, at 390 and at 1280 pixels, and saves what opens.
 *
 *   node tools/examples/live.mjs [name ...]       all of them, or only these. SITE=<another address>. AT=390 or AT=1280 for one width. AT_ONCE=4 browsers side by side
 *
 * The browser has no network of its own: tests/chromium.mjs reads for it, by GET, and only from the site, its code, the server that holds the examples, and the one that the drawings come from. So a look is never counted as a visit.
 * It sends nothing, makes nothing and changes nothing. The end is 0 when all of them open, and 1 when one does not, with a line for each. */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { launch } from '../../tests/chromium.mjs'
import * as files from './files.mjs'
const { MESSAGES, CLOSED = [] } = files          // CLOSED: the three that do not open (#722), from the version that has them on
const site = (process.env.SITE ?? 'https://send.sgit.ai').replace(/\/$/, ''), WAIT = Number(process.env.WAIT) || 60000, only = process.argv.slice(2)
const { examples } = JSON.parse(await readFile(path.resolve(import.meta.dirname, '../../website/data/examples.json'), 'utf8')), widths = [390, 1280].filter(w => !process.env.AT || w === Number(process.env.AT))
const all = [...examples.map(e => ({ id: e.id, open: file(e) })), ...MESSAGES.map(m => ({ id: m.id, open: words(m) })), ...CLOSED.map(c => ({ id: c.id, open: why(c) }))], want = all.filter(x => !only.length || only.includes(x.id)), unknown = only.filter(n => !all.some(x => x.id === n))
if (unknown.length || !want.length) { console.error(`No example has this name: ${unknown.join(', ')}`); process.exit(2) }

/** A file is shown with its name, and what is saved has its size. */
function file(e) { return async page => {
    await page.waitForSelector('#save-file', { timeout: WAIT }); const got = await page.locator('#got').innerText(); if (!got.includes(e.file)) throw new Error(`the page does not name ${e.file}`)
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save-file')]), { length } = await readFile(await d.path()); if (length !== e.bytes) throw new Error(`${d.suggestedFilename()} has ${length} bytes, and not ${e.bytes}`)
} }
/** A message is read on the page, word for word. */
function words(m) { return async page => { await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); if (await page.evaluate(() => document.querySelector('#read-text').textContent) !== m.secret) throw new Error('another text') } }
/** One of the three that do not open says why not, and nothing is opened (#722). */
function why(c) { return async page => {
    await page.waitForFunction(re => { const all = [document.querySelector('#progress')?.innerText ?? '', ...[...document.querySelectorAll('#open-box p')].map(p => p.innerText)]; return all.some(t => new RegExp(re).test(t)) }, c.why.source, { timeout: WAIT }); if (await page.locator('#secret-text, #save-file').count()) throw new Error('it opened')
} }

const browser = await launch({ reach: [new URL(site).host, 'api.send.sgit.ai', 'send.sgraph.ai', 'static.sgraph.ai'] }), jobs = widths.flatMap(width => want.map(x => ({ width, ...x }))), wrong = []
async function one({ width, id, open }) {
    const phone = width < 600, context = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, acceptDownloads: true }), page = await context.newPage(), t = Date.now()
    try {
        await page.goto(site + '/examples/?via=synthetic-checks', { waitUntil: 'load', timeout: WAIT }); const press = page.locator(`#x-${id}`).getByRole('link', { name: /^(Open it here|Try to open it)/ }); await press.scrollIntoViewIfNeeded(); await (phone ? press.tap() : press.click())
        await open(page); const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 1) throw new Error(`it opens, and the page is ${wide} pixels wider than the screen`)
        console.log(`ok     ${width}  ${id}  ${((Date.now() - t) / 1000).toFixed(1)} s`)
    } catch (e) { const says = await page.locator('#progress').innerText({ timeout: 500 }).catch(() => ''); wrong.push(id); console.log(`WRONG  ${width}  ${id}  ${String(e.message).split('\n')[0]}${says && `. The page says: ${says}`}`) }
    await context.close()
}
await Promise.all(Array.from({ length: Number(process.env.AT_ONCE) || 4 }, async () => { for (let j; (j = jobs.shift());) await one(j) })); await browser.close()
console.log(`${want.length} examples at ${widths.join(' and ')} pixels, ${wrong.length} wrong`); process.exit(wrong.length ? 1 : 0)
