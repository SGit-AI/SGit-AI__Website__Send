#!/usr/bin/env node
/* test_app.mjs: the app pages, in Chromium, end to end.
 *
 * Serves www/ on a local port; starts the SG/Send API in memory from the API repository's pinned release
 * (SEND_API=<checkout>, or ../SGit-AI__Website__Send__API); routes every request for https://api.send.sgit.ai/<release>/
 * to that release directory with the CORS header GitHub Pages sends. So the pages are the real pages, the code is the
 * pinned release, and nothing is mocked but the host name. Then: save settings, send a file, open the link and compare
 * the bytes, create a vault, add a file, open its read key. Skips with a message, never silently, when Playwright or
 * Chromium is missing; CI treats a skip as a failure.
 */
import fs from 'fs'
import http from 'http'
import path from 'path'
import { execSync } from 'child_process'
import { forThisMachine } from '../tools/serve.mjs'
import { oldLink } from './old-link.mjs'
import { stop } from './stop.mjs'
/** "Who can open it" and "Where" are under "More choices" (Issues__Send #385): open it, then choose. */
const choice = async (page, selector) => { const more = page.locator('#more'); if (await more.count() && !(await more.evaluate(d => d.open))) await page.click('#more summary'); await page.check(selector) }

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const WWW = path.join(ROOT, 'www')
const pin = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/api.json'), 'utf8'))
const API_ROOT = process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API')
const RELEASE = path.join(API_ROOT, 'releases', pin.release)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.md': 'text/markdown', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml' }
const CORS = { 'access-control-allow-origin': '*' }
let failed = 0
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++ }

if (!fs.existsSync(path.join(RELEASE, 'send/send-api.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
if (!fs.existsSync(path.join(WWW, 'index.html'))) stop('www/ is not built; run python3 tools/build.py')

async function playwright() {
    try { return await import('playwright') } catch (e) {
        try { const g = execSync('npm root -g').toString().trim(); return await import(path.join(g, 'playwright', 'index.mjs')) }
        catch (e2) { stop('playwright is not installed') }
    }
}
const serve = (root) => new Promise(resolve => {
    const s = http.createServer((req, res) => {
        let p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname))
        if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html')
        if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); res.end('not found'); return }
        res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(p.endsWith('.html') ? forThisMachine(fs.readFileSync(p, 'utf8')) : fs.readFileSync(p))
    })
    s.listen(0, '127.0.0.1', () => resolve(s))
})

const { startServer } = await import(path.join(RELEASE, 'tests/server.mjs'))
const api = await startServer()
const site = await serve(WWW)
const origin = `http://127.0.0.1:${site.address().port}`
const pw = await playwright()
let browser
try { browser = await pw.chromium.launch() } catch (e) {
    try { browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }) } catch (e2) { stop('chromium is not available') }
}
const ctx = await browser.newContext({ acceptDownloads: true })
const apiHits = []          // the pinned release: from its own host, or from this site at /api/<release>/ (tools/api.json served)
ctx.on('request', r => { const m = new RegExp(`/api/${pin.release.replace(/\./g, '\\.')}/(.+)$`).exec(new URL(r.url()).pathname); if (pin.served && m) apiHits.push(m[1]) })
await ctx.route(`${pin.host}/**`, route => {
    const u = new URL(route.request().url())
    const m = new RegExp(`^/${pin.release.replace(/\./g, '\\.')}/(.+)$`).exec(u.pathname)
    const f = m ? path.join(RELEASE, decodeURIComponent(m[1])) : ''
    if (!m || !f.startsWith(RELEASE) || !fs.existsSync(f)) return route.fulfill({ status: 404, headers: CORS, body: '' })
    apiHits.push(m[1])
    return route.fulfill({ status: 200, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', ...CORS }, body: fs.readFileSync(f) })
})
const errors = []
const page = await ctx.newPage()
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()) })   // resource failures are judged by the response handler below
page.on('response', r => { if (r.status() >= 400 && !(r.status() === 404 && (/\/api\/vault\/read\//.test(r.url()) || r.url() === `${api.base}/api/transfers/complete/access-key-check`))) errors.push(`${r.status()} ${r.url()}`) })   // a missing clone ref on first open is a 404 the library expects, and so is the answer to a right access key in Settings
page.on('dialog', d => d.accept())

try {
    // settings: the local server and its token
    await page.goto(`${origin}/settings/`)
    await page.waitForSelector('#endpoint option', { state: 'attached' })
    await page.selectOption('#endpoint', 'custom')
    await page.fill('#custom', api.base)
    await page.fill('#token', api.token)
    await page.click('#settings-form button[type=submit]')
    await page.waitForFunction(() => /answers/.test(document.querySelector('#progress')?.textContent), null, { timeout: 20000 })
    check(apiHits.some(h => h === 'send/send-api.js'), 'the page loaded the pinned release')

    // send a file
    const original = Buffer.alloc(3000); for (let i = 0; i < original.length; i++) original[i] = (i * 7) % 251
    await page.goto(`${origin}/send/`)
    await page.waitForSelector('#drop')

    // several files become one zip that goes as one file (issue 406), and with an access key they can go into a vault one by one, where that is chosen
    const small = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })
    const shown = () => page.evaluate(() => ({ where: document.querySelector('input[name=where]:checked').value, name: document.querySelector('#vault-name').offsetParent !== null, expires: document.querySelector('#expires').offsetParent !== null }))
    await page.waitForFunction(() => document.querySelector('#vault-pick').options.length > 0)   // the page's script has run
    await page.setInputFiles('#file', [small('one.txt'), small('two.txt')])
    await page.waitForFunction(() => /files\.zip/.test(document.querySelector('#picked').textContent)); let now = await shown()
    check(now.where === 'transfer' && !now.name, 'several files are one zip, for a link')
    await page.evaluate(() => { document.querySelector('#more').open = true }); await page.check('input[name=where][value=vault]'); now = await shown()
    check(now.where === 'vault' && now.name && !now.expires, 'chosen: a vault, with a box for its name')
    await page.check('input[name=where][value=transfer]')
    await page.setInputFiles('#file', small('one.txt'))
    now = await shown()
    check(now.where === 'transfer' && !now.name && now.expires, 'with one file again the box goes away')
    await choice(page, 'input[name=where][value=vault]')
    await page.setInputFiles('#file', small('two.txt'))
    now = await shown()
    check(now.where === 'vault' && now.name, 'a vault the visitor chose stays chosen with one file')
    await choice(page, 'input[name=where][value=transfer]')

    // the file to send
    await page.setInputFiles('#file', { name: 'report.bin', mimeType: 'application/octet-stream', buffer: original })
    await page.click('#go')
    const link = await oldLink(page)
    check(/\/open\/#[a-z0-9]{8,32}\/[A-Za-z0-9_-]{43}$/.test(link), `a link with the key was built: ${link.replace(/#.*/, '#…')}`)
    check(await page.$('#result .qr svg path') !== null, 'the QR code is drawn')
    check(api.transfers.size === 1 && ![...api.log].some(l => l.includes('report.bin')), 'one transfer on the server, and the name in no request')
    check(!api.log.some(l => l.includes(api.token)), 'the access key appears in no request path')

    // open it and compare the bytes
    await page.goto(link.replace(/^https?:\/\/[^/]+/, origin))
    await page.waitForSelector('#get', { timeout: 20000 })
    await page.click('#get'); await page.waitForSelector('#save-file', { timeout: 30000 })
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#save-file')])
    check(download.suggestedFilename() === 'report.bin', `saved as ${download.suggestedFilename()} (the name came from the envelope)`)
    const got = fs.readFileSync(await download.path())
    check(got.equals(original), 'the bytes are the original, byte for byte')

    // keys: the transfer is there with its delete secret
    await page.goto(`${origin}/keys/`)
    await page.waitForSelector('#keys h3')
    check(await page.$('[data-revoke]') !== null, 'the transfer is in the keyring with a revoke button')

    // a vault: create, add a file, publish, open the read key
    await page.goto(`${origin}/vaults/`)
    await page.waitForSelector('#create')
    await page.fill('#new-name', 'Test vault')
    await page.click('#create')
    await page.waitForSelector('#vault-box .link a', { timeout: 60000 })
    const readLink = await page.$eval('#vault-box .link a', a => a.href)
    check(/\/open\/#sgit_public_read_[0-9a-f]{64}:[a-z0-9]{4,24}$/.test(readLink), 'the share link carries a public read key')
    check(!(await page.content()).includes('sgit_private_vault_'), 'the vault key is on no part of the vaults page')
    await page.setInputFiles('#add-files', { name: 'notes.md', mimeType: 'text/markdown', buffer: Buffer.from('# from the test') })
    await page.click('#add')
    await page.waitForFunction(() => [...document.querySelectorAll('#files li .mono')].some(e => e.textContent === '/notes.md') && /Committed 1 new/.test(document.querySelector('#progress').textContent), null, { timeout: 60000 })
    // the real server takes about 4 MB in one request (Issues__Send 277): a larger file is stopped here, and several go in groups
    const five = { name: 'five.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(5 * 1024 * 1024, 7) }, three = n => ({ name: `part-${n}.bin`, mimeType: 'application/octet-stream', buffer: Buffer.alloc(3 * 1024 * 1024, n) })
    const batches = [], weigh = r => { if (/\/api\/vault\/batch\//.test(r.url())) batches.push((r.postDataBuffer() || Buffer.alloc(0)).length) }; page.on('request', weigh)
    await page.setInputFiles('#add-files', [three(1), five]); await page.click('#add'); await page.waitForSelector('#progress.error')
    check(/^five\.bin is 5\.00 MB\. A file has to be under 4 MB, also in a vault\. Nothing was added\.$/.test(await page.textContent('#progress')) && !batches.length, 'a file over 4 MB is stopped before anything is sent')
    await page.setInputFiles('#add-files', [three(1), three(2), three(3)]); await page.click('#add'); await page.waitForFunction(() => /Committed 3 new/.test(document.querySelector('#progress').textContent), null, { timeout: 60000 }); page.off('request', weigh)
    check(batches.length >= 3 && Math.max(...batches) < 6e6, `three files of 3 MB go in separate requests: ${batches.join(', ')} bytes`)
    await page.goto(readLink.replace(/^https?:\/\/[^/]+/, origin)); await page.click('#get')
    await page.waitForSelector('#files li', { timeout: 60000 })
    const listed = await page.$$eval('#files li .mono', els => els.map(e => e.textContent))
    check(listed.includes('/notes.md'), `the read key lists the file: ${listed.join(', ')}`)
    check((await page.textContent('#open-box')).includes('Already in your keys'), 'the read key is recognised as already kept on this device')
    check(api.vaults().length === 1, 'one vault on the server')
    check(errors.length === 0, errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors')
} catch (e) {
    check(false, `error: ${e.message}`)
} finally {
    await browser.close(); site.close(); await api.close()
}
console.log(failed ? `${failed} failure(s)` : 'app: PASSED')
process.exit(failed ? 1 : 0)
