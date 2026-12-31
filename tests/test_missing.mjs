/* test_missing.mjs: the step code.missing (website/assets/obs/missing.js, Issues__Send #528): when a part of our own code does not load, one note says so, with the age of the page, and nothing else. The site is played here
 * from www/ as https://send.sgit.ai, as in test_obs.mjs; nothing leaves this machine.
 *   node --test tests/test_missing.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { stop } from './stop.mjs'
import { launch } from './chromium.mjs'

const WWW = path.resolve(import.meta.dirname, '..', 'www'), SITE = 'https://send.sgit.ai', TYPES = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' }
if (!existsSync(path.join(WWW, 'version.json'))) stop('www/ is not built; run python3 tools/build.py')
let browser; before(async () => { browser = await launch() }); after(() => browser?.close())
/** live: what /version.js says. gone: which files say 404, once it is set. */
async function visitor(live) {
    const context = await browser.newContext(), v = { context, gone: null, faults: [] }
    await context.route('**/*', async r => {
        const u = new URL(r.request().url()); if (u.host === 'dev.send.sgraph.ai') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }); if (u.origin !== SITE) return r.abort()
        if (u.pathname === '/version.js' && live) return live === 'none' ? r.abort() : r.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(live)}` })
        const f = path.join(WWW, u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname); return v.gone?.test(u.pathname) || !existsSync(f) ? r.fulfill({ status: 404, body: 'gone' }) : r.fulfill({ contentType: TYPES[path.extname(f)] ?? 'application/octet-stream', body: await readFile(f) })
    })
    v.page = await context.newPage(); v.page.on('console', m => { if (/Content Security Policy/.test(m.text())) v.faults.push(m.text()) }); return v
}
const code = page => page.evaluate(() => (window.SGObs?.sent() ?? []).map(n => n.note ?? n).filter(n => n.name === 'code.missing')), come = page => page.waitForFunction(() => (window.SGObs?.sent() ?? []).some(n => (n.note ?? n).name === 'code.missing'), null, { timeout: 10000 }), ready = async (page, at) => { await page.goto(SITE + at); await page.waitForLoadState('networkidle'); await page.waitForTimeout(300) }
const late = page => page.evaluate(() => import(document.querySelector('script[src*="/assets/nav.js"]').src.replace('nav.js', 'app/made-up-late.js')).then(() => 'came', () => 'caught'))

test('a part that a press asks for and that is gone, also when the page catches the fault itself: one note, with "older" for a page from before a release, and no more', async () => {
    const v = await visitor('v99.0.0'), { page } = v; await ready(page, '/open/'); assert.deepEqual(await code(page), [], 'nothing while all is well'); assert.equal(await late(page), 'caught'); await come(page); await late(page); await page.waitForTimeout(500)
    const all = await code(page); assert.equal(all.length, 1, 'once for a page'); assert.equal(all[0].value, 'older'); assert.doesNotMatch(JSON.stringify(all), /made-up-late|assets|Failed|fetch/, 'never which part, and no words of the error'); await v.context.close()
})
test('"current" when the page is of the live version, "unknown" when it cannot tell, on pages of every policy, and no policy refuses the question', async () => {
    for (const [live, at, want] of [[null, '/open/', 'current'], ['none', '/open/', 'unknown'], [null, '/learn/', 'current'], ['v99.0.0', '/admin/timeline/', 'older'], ['<b>', '/', 'unknown']]) { const v = await visitor(live), { page } = v; await ready(page, at); await late(page); await come(page); assert.equal((await code(page))[0].value, want, `${at} ${live}`); assert.deepEqual(v.faults, []); await v.context.close() }
})
test('what is missing already when the page comes is counted too; a file that is not our code, and a browser that is offline, are not', async () => {
    const v = await visitor('v99.0.0'), { page } = v; v.gone = /\/secret\/drag\.mjs$/; await ready(page, '/send/'); await come(page); assert.equal((await code(page)).length, 1); await v.context.close()
    const w = await visitor({ refuses: /nothing-here\.json/ }); await ready(w.page, '/open/'); await w.page.evaluate(() => fetch('/nothing-here.json').catch(() => {})); await w.page.evaluate(() => new Promise(ok => { const i = new Image(); i.onerror = ok; i.src = '/assets/none.svg' })); await w.page.waitForTimeout(500); assert.deepEqual(await code(w.page), [])
    await w.page.evaluate(() => Object.defineProperty(navigator, 'onLine', { get: () => false })); await late(w.page); await w.page.waitForTimeout(500); assert.deepEqual(await code(w.page), []); await w.context.close()
})
test('a closed page loads nothing of it', async () => { const v = await visitor(), { page } = v, asked = []; page.on('request', r => asked.push(r.url())); await ready(page, '/secret/'); assert.ok(!asked.some(u => /obs\/missing/.test(u))); await late(page); assert.equal(await page.evaluate(() => 'SGObs' in window), false); await v.context.close() })
