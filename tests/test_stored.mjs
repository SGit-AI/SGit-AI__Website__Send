/* test_stored.mjs: no picture and no text that is stored for the tests, or shown as an example, has an end that is still to come. Two of them ended on 29 December 2026 at 14:45Z, in the middle of a release, and
 * a test was red from then on (Issues__Send #534). One that has ended already is fine: it says the same for ever. Something that has to end in a test is made in that test, or the test sets the clock.
 *   SEND_API=<checkout> node --test tests/test_stored.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { stop } from './stop.mjs'
import { main } from '../website/static/test-agents/send.mjs'
const ROOT = path.resolve(import.meta.dirname, '..'), all = ['tests', 'website/static', 'website/data'].flatMap(d => readdirSync(path.join(ROOT, d), { recursive: true, withFileTypes: true })).filter(f => f.isFile() && !/node_modules|\/vendor\//.test(f.parentPath)).map(f => path.join(f.parentPath, f.name)), short = f => path.relative(ROOT, f)
const { release, host } = JSON.parse(readFileSync(path.join(ROOT, 'tools/api.json'), 'utf8')), api = path.join(process.env.SEND_API ?? path.join(ROOT, '../SGit-AI__Website__Send__API'), 'releases', release, 'send/send-api.js'); if (!existsSync(api)) stop(`the pinned release ${release} is not at ${api}; set SEND_API=<a checkout of ${host}>`)
const { inspect, fromText } = (await import(api)).secret
/** When a stored picture ends, or null: read as send.mjs reads one, half of a pair or whole. */
const endOf = async f => (await main(['what', f])).answer.ends ?? null

test('no stored picture has an end that is still to come', { timeout: 300000 }, async t => {
    const pictures = all.filter(f => /\.(?:png|jpe?g|webp)$/i.test(f)), late = []; let ours = 0; assert.ok(pictures.length > 50, `${pictures.length} pictures`)
    for (const f of pictures) { const { answer } = await main(['what', f]); if (!answer.ok) continue; ours++; if (answer.ends && Date.parse(answer.ends) > Date.now()) late.push(`${short(f)} ends on ${answer.ends}`) }
    t.diagnostic(`${pictures.length} pictures, ${ours} of ours`); assert.ok(ours > 40, `${ours} of ours`); assert.deepEqual(late, [], 'Make it again with no end (--days 0), or make it in the test')
})
test('nor has a stored text', () => {
    const late = []; for (const f of all.filter(f => /\.(?:m?js|json|txt|md|py|html)$/.test(f))) for (const [text] of readFileSync(f, 'utf8').matchAll(/\bs\.[A-Za-z0-9_-]{60,}/g)) { let at = null; try { at = inspect(fromText(text)).endsAt } catch { continue } if (at && at > Date.now()) late.push(`${short(f)}: ${text.slice(0, 12)}… ends on ${at.toISOString()}`) }
    assert.deepEqual(late, [])
})
test('and the check would see one', async () => {
    const real = Date.now, two = ['balloon', 'alpine'].map(n => path.join(ROOT, 'tests/small-pictures', `${n}.jpg`)); try { Date.now = () => Date.parse('2026-12-28T12:00:00Z'); for (const f of two) assert.ok(Date.parse(await endOf(f)) > Date.now(), short(f)) } finally { Date.now = real }
})
