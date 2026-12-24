/* test_file_picture_page.mjs: a file in a picture, with no server, in the box that sends (Issues__Send #280, step 3). Every file here is made up.
 * The home page offers "In a picture" beside Google Drive; the picture is made with a bar and Cancel, then saved; it opens again on the
 * home page and on /open/, with the six words; a changed picture is refused with its sentence; a file over 20 MB is told; nothing of
 * it loads before a file is chosen; and it holds at 320 px, with large text, dark, and with the accessibility check (AXE=).
 *
 *   node --test tests/test_file_picture_page.mjs
 *
 * Serves www/ on a local port, with the pinned release of the SG/Send API (SEND_API=<checkout>), as test_lock.mjs. SHOTS=/some/folder
 * keeps pictures at 390 and 1280 px. It prints SKIP when the release, Playwright, Chromium or www/ is missing. CI treats a skip as a failure. */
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
if (!existsSync(path.join(WWW, 'send/index.html'))) stop('www/ is not built; run python3 tools/build.py')
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' }
const WAIT = Number(process.env.WAIT) || 60000, SHOTS = process.env.SHOTS, axe = process.env.AXE && await readFile(path.join(process.env.AXE, 'axe.min.js'), 'utf8')
const MB = 1048576, NAME = 'plan-for-maren.bin'
const bytesOf = (n, seed = 3) => { const b = Buffer.alloc(n); let x = seed; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24 } return b }
let server, origin, browser

before(async () => {
    server = http.createServer(async (q, r) => {
        const f = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
        try { if (!f.startsWith(WWW)) throw 0; const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'text/plain' }); r.end(f.endsWith('.html') ? forThisMachine(String(b)) : b) } catch { r.writeHead(404); r.end() }
    })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); origin = `http://127.0.0.1:${server.address().port}`
    browser = await chromium.launch().catch(() => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })).catch(() => stop('chromium is not available'))
})
after(async () => { await browser?.close(); server?.close() })

/** A browser of its own. Its faults are page errors and console errors (the strict policy says what it refuses there). */
async function visitor(options = {}) {
    const context = await browser.newContext({ locale: 'en-GB', timezoneId: 'Europe/London', viewport: { width: 1280, height: 900 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], ...options })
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
const shot = async (page, name) => { if (!SHOTS || !name) return; mkdirSync(SHOTS, { recursive: true }); const at = page.locator('#start, #open-box').first(); await (await at.count() ? at.screenshot({ path: path.join(SHOTS, `${name}.png`) }) : page.screenshot({ path: path.join(SHOTS, `${name}.png`) })) }          // the box only
const checkAxe = async (page, where) => { if (!axe) return; const r = await page.evaluate(`${axe}; axe.run({ runOnly: ['wcag2a', 'wcag2aa'] })`); assert.deepEqual(r.violations.map(x => `${x.id}: ${x.nodes.map(n => n.target).join(' ')}`), [], where) }
/** On the home page: the file in the box, and the card "In a picture". */
async function choosePicture(page, buffer, name = NAME) {
    await page.goto(origin + '/'); await page.setInputFiles('#file', { name, mimeType: 'application/octet-stream', buffer })
    await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]')
}
/** Makes the picture, and gives { png, words }: the saved picture, and the six words that open it. */
async function makeIt(v, buffer, prefix = '') {
    const { page } = v
    await choosePicture(page, buffer)
    assert.equal(await page.innerText('#go'), 'Make the picture')
    assert.equal(await page.locator('input[name=who][value=passphrase]').isChecked(), true, 'six words by default')
    await shot(page, `${prefix}cards`)
    await page.click('#go')
    await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
    const words = (await page.innerText('#result .words')).trim()
    assert.equal(words.split(/\s+/).length, 6); assert.ok(await page.locator('#told-them').isVisible())
    const order = await page.$$eval('#result-main .row-actions > *', xs => xs.map(x => x.id))
    assert.deepEqual(order.slice(0, 1), ['give-save']); assert.ok(order.indexOf('as-file') > order.indexOf('give-copy'), 'the note stands beside Copy')
    await shot(page, `${prefix}after`)
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#give-save')])
    const png = await readFile(await download.path())
    assert.equal(download.suggestedFilename(), 'a-file-for-you.png')
    return { png, words }
}
/** Opens the picture in the box at the top of the home page, with the words, and gives the saved file. */
async function openAtHome(v, png, words) {
    const { page } = v
    await page.goto(origin + '/'); await page.setInputFiles('#file', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png })
    await page.waitForSelector('#open-card:not(.hidden) #unlock input', { timeout: WAIT })
    await page.fill('#unlock input', words); await page.keyboard.press('Enter')
    await page.waitForSelector('#open-card #got', { timeout: WAIT })
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save-file')])
    return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) }
}

describe('a file in a picture, in the box that sends', () => {
    let made, v
    before(async () => { v = await visitor(); made = await makeIt(v, bytesOf(MB), SHOTS ? '1280-' : '') })
    after(async () => v?.context.close())
    test('nothing of it loads before a file is chosen', async () => {
        const w = await visitor(); await w.page.goto(origin + '/'); await w.page.waitForLoadState('networkidle'); await w.page.waitForTimeout(1500)
        assert.deepEqual(w.sent.filter(u => /picture-file|file-picture/.test(u)), []); await w.context.close()
    })
    test('the cards: In a picture and Google Drive; the access key is a small line, Send is no card without one', async () => {
        const w = await visitor(); await choosePicture(w.page, bytesOf(1000))
        assert.ok(await w.page.locator('#via-google').isVisible()); assert.ok(await w.page.locator('#have-key').isVisible()); assert.equal(await w.page.locator('#via-transfer').isVisible(), false)
        await checkAxe(w.page, 'the cards'); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('it opens again on the home page, with the six words, byte for byte with its name', async () => {
        const w = await visitor(), got = await openAtHome(w, made.png, made.words)
        assert.equal(got.name, NAME); assert.equal(Buffer.compare(got.bytes, bytesOf(MB)), 0); await shot(w.page, '1280-opened'); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('it opens on /open/ too', async () => {
        const w = await visitor(), { page } = w
        await page.goto(origin + '/open/'); await page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: made.png })
        await page.waitForSelector('#unlock input', { timeout: WAIT }); await page.fill('#unlock input', made.words); await page.keyboard.press('Enter')
        await page.waitForSelector('#got', { timeout: WAIT }); assert.match(await page.innerText('#got'), new RegExp(NAME.replace('.', '\\.'))); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('a changed picture is refused with its sentence, and nothing opens', async () => {
        const w = await visitor(), bad = Buffer.from(made.png); bad[Math.floor(bad.length / 2)] ^= 0x10
        await w.page.goto(origin + '/'); await w.page.setInputFiles('#file', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: bad })
        await w.page.waitForFunction(() => /changed on its way|not whole/.test(document.querySelector('#picture')?.textContent ?? ''), null, { timeout: WAIT })
        assert.equal(await w.page.locator('#open-card #got').count(), 0); await w.context.close()
    })
    test('the page after holds the accessibility check', async () => { await checkAxe(v.page, 'after'); assert.deepEqual(v.faults, []) })
})

describe('sizes, Cancel and looks', () => {
    test('a hand choice of "whoever has it", made for Google, says before the picture is made what it means there (security, round 48)', async () => {
        const w = await visitor({ viewport: { width: 390, height: 844 } }), { page } = w; await choosePicture(page, Buffer.from('made up')); const goes = () => page.innerText('#goes')
        assert.equal(await page.inputValue('input[name=who]:checked'), 'passphrase'); assert.match(await goes(), /nothing leaves this browser/)
        await page.check('input[name=via][value=google]'); await page.evaluate(() => { document.querySelector('#more').open = true }); await page.check('input[name=who][value=passphrase]'); await page.check('input[name=who][value=open]'); await page.check('input[name=via][value=picture]')
        assert.equal(await page.inputValue('input[name=who]:checked'), 'open'); assert.match(await goes(), /Anyone who has the picture can open the file, for ever\. It cannot be taken back/); assert.ok(await page.isVisible('#goes'))
        await page.check('input[name=who][value=passphrase]'); assert.match(await goes(), /nothing leaves this browser/); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('a file over 20 MB is told, and the button waits', async () => {
        const w = await visitor(); await choosePicture(w.page, Buffer.alloc(21 * MB))
        assert.match(await w.page.innerText('#many-note'), /A picture takes up to 20 MB/); assert.equal(await w.page.locator('#go').isDisabled(), true); await w.context.close()
    })
    test('20 MB with Cancel in the middle: stopped, nothing made, the file still chosen', async () => {
        const w = await visitor(), { page } = w
        await choosePicture(page, bytesOf(20 * MB)); await page.click('#go')
        await page.waitForFunction(() => Number(document.querySelector('#send-bar')?.value) > 0.15, null, { timeout: WAIT, polling: 50 })
        await shot(page, '1280-making'); await page.click('#send-cancel')
        await page.waitForFunction(() => /Stopped/.test(document.querySelector('#progress')?.textContent ?? ''), null, { timeout: WAIT })
        assert.equal(await page.locator('#result #file-picture').count(), 0); assert.match(await page.innerText('#picked'), /plan-for-maren/); assert.deepEqual(w.faults, []); await w.context.close()
    })
    for (const [label, options] of [['320 px', { viewport: { width: 320, height: 800 } }], ['390 px', { viewport: { width: 390, height: 844 } }], ['390 px, dark', { viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 1 }]]) test(`${label}: the cards and the page after fit`, async () => {
        const w = await visitor(options), name = label.replace(/\W+/g, '-')
        await makeIt(w, bytesOf(200000), SHOTS ? `${name}-` : '')
        assert.ok(await w.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing is wider than the screen')
        await checkAxe(w.page, label); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('large text: the cards and the page after still fit', async () => {
        const w = await visitor({ viewport: { width: 390, height: 844 } }); await w.context.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%' }) })
        await makeIt(w, bytesOf(100000), SHOTS ? '390-large-' : '')
        assert.ok(await w.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing is wider than the screen'); assert.deepEqual(w.faults, []); await w.context.close()
    })
})
