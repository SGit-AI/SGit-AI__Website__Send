/* test_place_suite.mjs: the checks that every place for files shares (places/suite.mjs, Issues__Send #508), on Google Drive: in a real browser, with the pretend Google. Every word is made up.
 * Two devices are here two places in one page, with one sign-in. Two browsers, each with a sign-in of its own: test_place_drive.mjs.
 *   node --test tests/test_place_suite.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pretend } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor, origin, says, WAIT } from './browser.mjs'
import { CHECKS } from './places/suite.mjs'

const cleanup = []; before(start); after(async () => { for (const f of cleanup) f(); await end() })
const SUITE = (await readFile(path.join(import.meta.dirname, 'places/suite.mjs'), 'utf8')).replace(/^export /gm, '')
const lying = g => [...g.files.values()].filter(f => !f.trashed)
const ours = (g, id, data = 'sealed:made up', kind = 'send-kept') => g.files.set(id, { id, name: 'made up', data: Buffer.from(data), appProperties: { kind, v: '1' }, permissions: [], trashed: false })

/** What a test can do to the pretend Google: the half of a world that lives here. The other half, the place, lives in the page. */
function hands(g, v, page) {
    let pumping = false; const cut = '**/drive/files/*alt=media'
    /** google.js tries again for a minute or more before it gives up. The clock of the page runs ahead for that, and for nothing else. */
    const ahead = async on => { if (!on) { pumping = false; return page.clock.resume() } await page.clock.install(); pumping = true; (async () => { while (pumping) { await page.clock.runFor(16000).catch(() => { pumping = false }); await new Promise(r => setTimeout(r, 40)) } })() }
    const make = {
        offline: async on => { await v.context.setOffline(on); await ahead(on) }, lostAnswer: async on => { g.o.lostAnswers = on; await ahead(on) }, full: on => { g.o.full = on }, signedOut: on => { if (on) g.tokens.clear() },
        damaged: on => on ? page.route(cut, async r => { const a = await r.fetch(), b = await a.body(); b[b.length - 1] ^= 1; await r.fulfill({ response: a, body: b }) }) : page.unroute(cut),
        slow: on => on ? page.route(u => u.href.startsWith(g.base), async r => { await new Promise(ok => setTimeout(ok, 300)); await r.continue().catch(() => {}) }) : page.unrouteAll({ behavior: 'ignoreErrors' })
    }
    return { make: async (what, on) => { assert.ok(make[what], what); await make[what](on) }, foreign: () => { const id = '1' + 'foreign'.padEnd(30, 'x'); ours(g, id, 'sealed:not ours', 'made-up-site'); return id }, fill: n => { for (let i = 0; i < n; i++) ours(g, '1' + String(i).padStart(30, '0')) },
        count: () => lying(g).length, seen: () => g.log.map(r => [r.method, r.url, JSON.stringify(r.headers), r.body.toString('utf8')].join(' ')).concat([...g.files.values()].map(({ data, ...f }) => JSON.stringify(f))).join('\n') }
}
async function world() {
    const g = await pretend({ page: 200 }, { origin, cleanup }), v = await visitor({ server: false, lost: true }), { page } = v; await v.context.addInitScript(s => { try { localStorage.setItem('send.sgit.ai.google-test', s) } catch { /* the pretend Google's own page */ } }, JSON.stringify(g.settings))
    await page.goto(origin + '/admin/drive-check/'); const [p] = await Promise.all([page.waitForEvent('popup', { timeout: WAIT }), page.click('#trial-sign-in')]); await p.click('#yes'); await says(page, '#trial-says', /Send made in this Drive|No file that Send made/); g.log.length = 0
    const h = hands(g, v, page); for (const [name, f] of Object.entries(h)) await page.exposeFunction('hand_' + name, f)
    await page.evaluate(`{ ${SUITE}; window.suite = run }`)
    await page.evaluate(async names => {
        const at = document.querySelector('script[src*="drive-check"]').src, mod = x => import(new URL(x, at).href), [google, own, { GOOGLE }, { drivePlace }] = await Promise.all([mod('google.js'), mod('google-identity.mjs'), mod('google-config.js'), mod('place-drive.mjs')]), sealed = b => new TextDecoder().decode(b.subarray(0, 7)) === 'sealed:'
        window.world = { device: () => drivePlace({ google, own, at: GOOGLE, sealed }), bare: () => drivePlace({ google, own, at: GOOGLE }), seal: t => new Blob(['sealed:' + t]), ...Object.fromEntries(names.map(n => [n, window['hand_' + n]])) }
    }, Object.keys(h))
    return { page, close: () => v.context.close() }
}

describe('Google Drive, the checks that all places share (508)', { concurrency: 3, skip: parts('all').skip('all') }, () => {
    for (const { name } of CHECKS) test(name, async t => { const w = await world(); try { const r = await w.page.evaluate(async n => { try { return { did: await suite(n, world) } } catch (e) { return { why: String(e?.message ?? e) } } }, name); assert.equal(r.why, undefined, r.why); t.diagnostic(r.did) } finally { await w.close() } })
})
