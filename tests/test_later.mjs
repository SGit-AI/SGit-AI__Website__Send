/* test_later.mjs: node tests/run.mjs --later <days> moves the date in node and in the page, by as much and only once, and a test that sets the clock itself still has the last word (Issues__Send #535).
 * Without this a mistake there would look like a fault of Send, or like none.
 *   node --test tests/test_later.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch } from './chromium.mjs'

const ME = fileURLToPath(import.meta.url), AFTER = path.join(import.meta.dirname, 'later.cjs'), DAY = 86400000, SET = Date.UTC(2026, 1, 3)
if (process.env.LATER_CHILD) {          // what the date says in a process that began 40 days later
    const b = await launch(), page = await (await b.newContext()).newPage(), look = () => page.evaluate(() => [Date.now(), +new Date(), new Date(5).getTime(), new Date() instanceof Date, Object.keys(Date).length, new Date().constructor === Date]), out = { node: [Date.now(), +new Date(), new Date(5).getTime(), new Date() instanceof Date, Object.keys(Date).length, new Date().constructor === Date] }
    out.page = await look(); await page.goto('data:text/html,<p>made up'); out.next = await look(); out.sum = await page.evaluate(() => performance.timeOrigin + performance.now()); const alone = await b.newPage(); out.alone = await alone.evaluate(() => Date.now()); await page.clock.setFixedTime(SET); out.set = await look(); await page.goto('data:text/html,<p>again'); out.setNext = await look()
    out.real = performance.timeOrigin + performance.now(); await b.close(); console.log(JSON.stringify(out))
} else test('forty days later, in node and in every page, and once', { timeout: 120000 }, () => {
    const env = { ...process.env, LATER: '40', LATER_CHILD: 'yes' }, got = JSON.parse(execFileSync(process.execPath, ['--require', AFTER, '--require', AFTER, ME], { env: { ...env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --require ${JSON.stringify(AFTER)}` }, encoding: 'utf8' }).trim().split('\n').at(-1))
    const near = (t, what) => assert.ok(Math.abs(t - got.real - 40 * DAY) < 60000, `${what}: ${(t - got.real) / DAY} days`)
    for (const at of ['node', 'page', 'next']) { const [now, made, five, is, keys, same] = got[at]; near(now, at); near(made, at); assert.deepEqual([five, is, keys, same], [5, true, 0, true], at) }
    near(got.sum, 'the clock of performance in a page'); near(got.alone, 'a page with no context of its own'); for (const at of ['set', 'setNext']) assert.deepEqual(got[at].slice(0, 2), [SET, SET], `${at}: page.clock has the last word`)
})
