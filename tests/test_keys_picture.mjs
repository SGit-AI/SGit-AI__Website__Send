/* test_keys_picture.mjs: the picture of a sent file, made again on /keys/ (Issues__Send #418), and why it cannot be for six words.
 * (The rest of this header is test_swap.mjs's, whose server and browsers it uses.)
 * test_swap.mjs: swap keys with somebody, in three messages (Issues__Send #410). Two browsers side by side, both new: Ana's key as a picture,
 * Ben's answer with his key, and then a secret from Ana that opens for Ben as "From somebody who calls themselves Ana". Every name and
 * secret here is made up. Nobody types a name, writes words down or saves a backup on the way. The loop is timed. An answer that is given
 * to a third browser is refused with its sentence, and nothing of the swap loads before it is used.
 *
 *   node --test tests/test_swap.mjs
 *
 * Serves www/ with the pinned release of the SG/Send API (SEND_API=<checkout>), as test_lock.mjs. AXE=<axe-core> adds the accessibility
 * check, SHOTS=<folder> keeps pictures at 390 and 1280 px. It prints SKIP when something it needs is missing. CI treats a skip as a failure. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, mkdirSync } from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'
import { forThisMachine } from '../tools/serve.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www')
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
const stop = why => { console.log('SKIP: ' + why); process.exit(0) }
if (!existsSync(path.join(RELEASE, 'send/send-api.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
if (!existsSync(path.join(WWW, 'index.html'))) stop('www/ is not built; run python3 tools/build.py')
const { startServer } = await import(path.join(RELEASE, 'tests/server.mjs'))
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const WAIT = Number(process.env.WAIT) || 60000, SHOTS = process.env.SHOTS, axe = process.env.AXE && await readFile(path.join(process.env.AXE, 'axe.min.js'), 'utf8')
const SECRET = 'The made-up door code is 4071.'
let server, origin, browser, api

before(async () => {
    api = await startServer()
    server = http.createServer(async (q, r) => {
        const f = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
        try { if (!f.startsWith(WWW)) throw 0; const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'text/plain' }); r.end(f.endsWith('.html') ? forThisMachine(String(b)) : b) } catch { r.writeHead(404); r.end() }
    })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); origin = `http://127.0.0.1:${server.address().port}`
    browser = await chromium.launch().catch(() => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })).catch(() => stop('chromium is not available'))
})
after(async () => { await browser?.close(); server?.close(); await api?.close?.() })

async function visitor({ token = false, ...options } = {}) {
    const context = await browser.newContext({ locale: 'en-GB', timezoneId: 'Europe/London', viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...options })
    await context.addInitScript(([base, token]) => {          // our own API server, in memory; an access key only for who sends a file
        if (location.protocol !== 'http:' || localStorage.getItem('send.sgit.ai.endpoint')) return
        localStorage.setItem('send.sgit.ai.endpoint', base)
        if (token) localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value: token, endpoint: base }] }))
    }, [api.base, token && api.token])
    const v = { context, faults: [], sent: [] }
    context.on('request', r => v.sent.push(r.url()))
    context.on('page', p => { p.on('pageerror', e => v.faults.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) v.faults.push(m.text()) }); p.on('dialog', d => d.accept()) })
    await context.route(`${pin.host}/**`, async route => {
        const f = path.join(RELEASE, new URL(route.request().url()).pathname.replace(`/${pin.release}/`, ''))
        return f.startsWith(RELEASE) && existsSync(f) ? route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(f) }) : route.fulfill({ status: 404 })
    })
    v.page = await context.newPage()
    return v
}
const home = async page => { await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }          // the box that sends is there
const give = (page, name, buffer) => page.setInputFiles('#file', { name, mimeType: 'image/png', buffer })
const saved = async (page, selector) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click(selector)]); return readFile(await d.path()) }
const shot = async (page, name) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const at = page.locator('#start, #open-box').first(); await (await at.count() ? at : page).screenshot({ path: path.join(SHOTS, `${name}.png`) }) }
const checkAxe = async (page, where) => { if (!axe) return; const r = await page.evaluate(`${axe}; axe.run({ runOnly: ['wcag2a', 'wcag2aa'] })`); assert.deepEqual(r.violations.map(x => `${x.id}: ${x.nodes.map(n => n.target).join(' ')}`), [], where) }

const send1 = async (page, name, bytes, words = false) => {
    await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
    await page.setInputFiles('#file', { name, mimeType: 'text/plain', buffer: bytes }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT })
    await page.check('input[name=via][value=transfer]')
    if (words) { await page.click('#more summary'); await page.check('input[name=who][value=passphrase]') }
    await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT })
}
describe('/keys/ makes the picture of a sent file again', () => {
    test('for whoever has it: "Make the picture", and it opens the file in another browser, byte for byte; the address says that it opens nothing alone', async () => {
        const ana = await visitor({ token: true }), ben = await visitor(), bytes = Buffer.from('A made-up file, sent before, given again.\n'.repeat(20))
        await send1(ana.page, 'again.txt', bytes)
        await ana.page.goto(origin + '/keys/'); await ana.page.click('button[id^="make-picture-"]', { timeout: WAIT })
        await ana.page.waitForFunction(() => /Ready/.test(document.querySelector('.keys-picture-box .progress')?.textContent ?? ''), null, { timeout: WAIT })
        assert.match(await ana.page.innerText('main'), /Copy the address[\s\S]*The address alone opens nothing\./)
        const picture = await saved(ana.page, 'button[id^="save-picture-"]')
        await ben.page.goto(origin + '/open/'); await ben.page.setInputFiles('#open-picture', { name: 'send-file.png', mimeType: 'image/png', buffer: picture })
        await ben.page.waitForSelector('#got', { timeout: WAIT })
        const [d] = await Promise.all([ben.page.waitForEvent('download', { timeout: WAIT }), ben.page.click('#save-file')]); assert.equal(Buffer.compare(await readFile(await d.path()), bytes), 0)
        assert.deepEqual(ana.faults, []); assert.deepEqual(ben.faults, []); await ana.context.close(); await ben.context.close()
    })
    test('for six words: no "Make the picture", one sentence why, and the link with the encrypted key', async () => {
        const ana = await visitor({ token: true }); await send1(ana.page, 'words.txt', Buffer.from('made-up'), true)
        await ana.page.goto(origin + '/keys/'); await ana.page.waitForSelector('text=Copy the link with the encrypted key', { timeout: WAIT })
        assert.equal(await ana.page.locator('button[id^="make-picture-"]').count(), 0)
        assert.match(await ana.page.innerText('main'), /encrypted with six words or for one person, so its picture cannot be made again here/)
        await ana.context.close()
    })
})
