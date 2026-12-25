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
import { readdir, readFile } from 'node:fs/promises'
import { existsSync, mkdirSync } from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'
import { createHash } from 'node:crypto'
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
    const order = await page.$$eval('#give-save, #as-file, #give-copy', xs => xs.map(x => x.id))
    assert.deepEqual(order, ['give-save', 'as-file', 'give-copy'], 'Save, and the note right below it'); assert.ok(await page.isHidden('#give-copy'), 'a pasted picture is a photo in many chats: Copy is behind that warning'); assert.match(await page.innerText('#as-file'), /"Document" or "File"/)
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
    test('a photo that a chat made of it is known by its card: the page says what to ask for, and does not offer to send it; and no other picture is taken for one', async () => {
        const w = await visitor(), { page } = w; await page.goto(origin + '/404.html')
        const seen = await page.evaluate(async png => {
            const { lost, LOST } = await import('/assets/app/picture-file-look.js'), { pictureCard } = await import('/assets/secret/file-picture-card.mjs'), { waves } = await import('/assets/secret/file-picture-art.mjs'), out = { LOST, missed: [], wrong: [] }
            const file = async (c, type, k) => { const d = Object.assign(document.createElement('canvas'), { width: Math.round(c.width * k), height: Math.round(c.height * k) }), x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, d.width, d.height); return new File([await new Promise(ok => d.toBlob(ok, type, .72))], 'x') }
            const put = (c, rgb, w, rows, top) => { const i = new ImageData(w, rows); for (let a = 0, b = 0; b < rgb.length; b += 3, a += 4) { i.data[a] = rgb[b]; i.data[a + 1] = rgb[b + 1]; i.data[a + 2] = rgb[b + 2]; i.data[a + 3] = 255 } c.getContext('2d').putImageData(i, 0, top) }
            for (const look of ['paper', 'night', 'dusk']) for (const width of [1000, 1500, 2400, 2828]) for (const opens of ['passphrase', 'open', 'person']) {
                const card = pictureCard({ width, look, size: width > 2000 ? '20 MB' : '25 KB', opens }), c = Object.assign(document.createElement('canvas'), { width, height: Math.round(width * 1.4) }); c.getContext('2d').fillRect(0, 0, c.width, c.height); put(c, card.rgb, width, card.height, 0)
                for (const [type, k] of [['image/jpeg', 1], ['image/jpeg', 1080 / c.height], ['image/png', 1600 / c.height], ['image/webp', 480 / c.height]]) if (!await lost(await file(c, type, Math.min(1, k)))) out.missed.push([look, width, opens, type, k])
            }
            const plain = (w, h, paint) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); paint(c.getContext('2d'), w, h); return c }
            for (const [name, paint] of Object.entries({ white: x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 9999, 9999) }, paper: x => { x.fillStyle = '#f3efe6'; x.fillRect(0, 0, 9999, 9999) }, night: x => { x.fillStyle = '#0b2036'; x.fillRect(0, 0, 9999, 9999) }, sky: (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f3efe6'); g.addColorStop(1, '#254f66'); x.fillStyle = g; x.fillRect(0, 0, w, h) }, page: (x, w, h) => { x.fillStyle = '#f3efe6'; x.fillRect(0, 0, w, h); x.fillStyle = '#254f66'; for (let y = 60; y < h; y += 90) x.fillRect(80, y, w * .6, 30) } })) if (await lost(await file(plain(900, 1300, paint), 'image/jpeg', 1))) out.wrong.push(name)
            return out
        }); assert.deepEqual(seen.missed, []); assert.deepEqual(seen.wrong, [])
        for (const name of (await readdir(path.join(ROOT, 'tests/old-pictures')))) { const b = await readFile(path.join(ROOT, 'tests/old-pictures', name)); assert.equal(await page.evaluate(async b64 => (await import('/assets/app/picture-file-look.js')).lost(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x')), b.toString('base64')), false, name) }
        const photo = Buffer.from(await page.evaluate(async b64 => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), c = document.createElement('canvas'), k = 1600 / i.height; c.width = i.width * k; c.height = 1600; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72).split(',')[1] }, made.png.toString('base64')), 'base64'), given = { name: 'IMG-0001.jpg', mimeType: 'image/jpeg', buffer: photo }
        await page.goto(origin + '/'); await page.setInputFiles('#file', given); await page.waitForFunction(t => document.querySelector('#picture').textContent.includes(t), seen.LOST, { timeout: WAIT }); assert.ok(await page.isHidden('#go'), 'no "Sign in with Google and send"'); await checkAxe(page, 'lost')
        await page.getByRole('button', { name: 'Send it as a file anyway' }).click(); assert.ok(await page.isVisible('#go')); assert.match(await page.innerText('#picked'), /IMG-0001/)
        await page.goto(origin + '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', given); await page.waitForFunction(t => document.querySelector('#progress').textContent.includes(t), seen.LOST, { timeout: WAIT }); assert.deepEqual(w.faults, []); await w.context.close()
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
    test('a small picture that claims a huge size is not decoded to see if it was one of ours (security, round 55)', async () => {
        const w = await visitor(), { page } = w; await page.goto(origin + '/404.html')
        assert.deepEqual(await page.evaluate(async () => {
            const { lost } = await import('/assets/app/picture-file-look.js'), real = window.createImageBitmap; let decoded = 0; window.createImageBitmap = (...a) => { decoded++; return real(...a) }
            const png = (width, height) => { const b = new Uint8Array(64), v = new DataView(b.buffer); b.set([137, 80, 78, 71, 13, 10, 26, 10]); v.setUint32(8, 13); b.set([73, 72, 68, 82], 12); v.setUint32(16, width); v.setUint32(20, height); return new File([b], 'x.png', { type: 'image/png' }) }
            const said = [await lost(png(60000, 84000)), await lost(png(4000, 400)), await lost(new File(['not a picture'], 'x.png', { type: 'image/png' })), decoded]; await lost(png(1000, 1400)); return [...said, decoded]
        }), [false, false, false, 0, 1]); assert.deepEqual(w.faults, []); await w.context.close()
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

test('a file that opens in the box of the home page: one title that one sees, its name once, in the middle, and Save on the screen of a tablet (#465)', async () => {
    const v = await visitor({ viewport: { width: 1180, height: 820 } }), { page } = v, photo = Buffer.from(await (await visitor()).page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 800 }), x = c.getContext('2d'); x.fillStyle = '#486'; x.fillRect(0, 0, 1200, 800); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64')
    await page.goto(origin + '/'); await page.setInputFiles('#file', { name: 'made-up.jpg', mimeType: 'image/jpeg', buffer: photo }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const words = (await page.innerText('#result .words')).trim(), [d] = await Promise.all([page.waitForEvent('download'), page.click('#give-save')]), png = await readFile(await d.path())
    for (const viewport of [{ width: 1180, height: 820 }, { width: 320, height: 640 }]) {
        const w = await visitor({ viewport }), q = w.page; await q.goto(origin + '/'); await q.setInputFiles('#file', { name: 'p.png', mimeType: 'image/png', buffer: png }); await q.waitForSelector('#unlock input', { timeout: WAIT }); await q.fill('#unlock input', words); await q.keyboard.press('Enter'); await q.waitForSelector('#save-file', { timeout: WAIT }); await q.waitForFunction(() => document.querySelector('.file-picture')?.complete && getComputedStyle(document.querySelector('#open-says')).position === 'absolute', null, { timeout: WAIT })
        const seen = await q.evaluate(() => { const big = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 }, box = document.querySelector('#start').getBoundingClientRect(); return { titles: [...document.querySelectorAll('.h-hero h1, .stage-title, #open-title')].filter(big).map(e => e.id), names: [...document.querySelectorAll('.h-hero p')].filter(e => big(e) && e.textContent.includes('made-up.jpg')).length, left: box.left, right: innerWidth - box.right, save: document.querySelector('#save-file').getBoundingClientRect().bottom, wide: document.documentElement.scrollWidth <= innerWidth } })
        assert.deepEqual(seen.titles, ['open-title']); assert.equal(seen.names, 1); assert.ok(Math.abs(seen.left - seen.right) < 20, JSON.stringify(seen)); assert.ok(seen.save <= viewport.height, JSON.stringify(seen)); assert.ok(seen.wide); await checkAxe(q, 'open in the box'); assert.deepEqual(w.faults, []); await w.context.close()
    }
})
test('a wide table that opens in the box of the home page scrolls in itself, and the box keeps its margins on a phone (#467)', async () => {
    const v = await visitor(), { page } = v, wide = Array.from({ length: 5 }, (_, r) => Array.from({ length: 12 }, (_, k) => `made-up-${'long'.repeat(5)}-${r}-${k}`).join(',')).join('\n'); await choosePicture(page, Buffer.from(wide), 'wide.csv'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const words = (await page.innerText('#result .words')).trim(), [d] = await Promise.all([page.waitForEvent('download'), page.click('#give-save')]), png = await readFile(await d.path())
    for (const width of [320, 390]) {
        const w = await visitor({ viewport: { width, height: 800 } }), q = w.page; await q.goto(origin + '/'); await q.setInputFiles('#file', { name: 'p.png', mimeType: 'image/png', buffer: png }); await q.waitForSelector('#unlock input', { timeout: WAIT }); await q.fill('#unlock input', words); await q.keyboard.press('Enter'); await q.waitForSelector('#file-table', { timeout: WAIT }); await q.waitForFunction(() => getComputedStyle(document.querySelector('#file-table')).overflowX === 'auto', null, { timeout: WAIT })
        const at = await q.evaluate(() => { const b = document.querySelector('#start').getBoundingClientRect(), t = document.querySelector('#file-table'); return { left: b.left, right: innerWidth - b.right, page: document.documentElement.scrollWidth, scrolls: t.scrollWidth > t.clientWidth } }); assert.ok(Math.abs(at.left - at.right) < 2 && at.page <= width && at.scrolls, JSON.stringify(at)); assert.deepEqual(w.faults, []); await w.context.close()
    }
    await v.context.close()
})
describe('several designs (#463)', () => {
    const sha = b => createHash('sha256').update(b).digest('hex'), take = async page => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]); return readFile(await d.path()) }
    for (const width of [320, 1280]) test(`${width} px: the swift is what one gets; another design with the keyboard, and an own photo: the same file, words and nothing of the photo but its dots`, async () => {
        const v = await visitor({ viewport: { width, height: 800 } }), { page } = v, file = bytesOf(200000); await choosePicture(page, file); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const words = (await page.innerText('#result .words')).trim(), pictures = [await take(page)]
        await page.click('#designs > summary'); const all = page.locator('.design'); assert.equal(await all.count(), 7); assert.equal(await page.getAttribute('[data-design="swift-paper"]', 'aria-pressed'), 'true')
        await page.focus('[data-design="swift-night"]'); await page.keyboard.press('Enter'); await page.waitForFunction(() => /Now with this design: The swift, at night/.test(document.querySelector('#design-says').textContent), null, { timeout: WAIT }); assert.equal(await page.evaluate(() => document.activeElement.dataset.design), 'swift-night'); assert.deepEqual(await page.$$eval('.design[aria-pressed=true]', x => x.map(b => b.dataset.design)), ['swift-night']); pictures.push(await take(page)); await checkAxe(page, 'designs'); await shot(page, `designs-${width}`)
        const jpeg = Buffer.from(await page.evaluate(async () => { const c = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 }), x = c.getContext('2d'); x.fillStyle = 'teal'; x.fillRect(0, 0, 3000, 2000); x.fillStyle = 'orange'; x.fillRect(800, 400, 900, 900); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64'), hidden = Buffer.from('MADE-UP-PLACE 0.5 -0.5'), withNote = Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xfe, 0, hidden.length + 2]), hidden, jpeg.subarray(2)])
        await page.setInputFiles('#design-photo', { name: 'mine.jpg', mimeType: 'image/jpeg', buffer: withNote }); await page.waitForFunction(() => /Your own photo/.test(document.querySelector('#design-says').textContent), null, { timeout: WAIT }); pictures.push(await take(page)); assert.ok(!pictures[2].includes('MADE-UP-PLACE')); await shot(page, `designs-own-${width}`)
        await page.setInputFiles('#design-photo', { name: 'no.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') }); await page.waitForFunction(() => /did not work, so the picture is as it was/.test(document.querySelector('#design-says').textContent), null, { timeout: WAIT }); assert.equal(sha(await take(page)), sha(pictures[2])); assert.equal(await page.getAttribute('[data-design="photo"]', 'aria-pressed'), 'true')
        assert.equal(new Set(pictures.map(sha)).size, 3); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); const w = await visitor()
        for (const p of pictures) { await w.page.goto(origin + '/open/'); await w.page.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: p }); await w.page.waitForSelector('#unlock input', { timeout: WAIT }); await w.page.fill('#unlock input', words); await w.page.keyboard.press('Enter'); await w.page.waitForSelector('#save-file', { timeout: WAIT }); const [d] = await Promise.all([w.page.waitForEvent('download'), w.page.click('#save-file')]); assert.equal(sha(await readFile(await d.path())), sha(file)) }
        assert.deepEqual([...v.faults, ...w.faults], []); await v.context.close(); await w.context.close()
    })
})
test('a photo that is opened on the home page looks as on /open/: its styles come with it, and no bare button of the browser stands behind it', async () => {
    const a = await visitor({ viewport: { width: 390, height: 844 } }), { page } = a; await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
    const photo = Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 900 }); c.getContext('2d').fillRect(0, 0, 600, 900); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64')
    await page.setInputFiles('#file', { name: 'made-up.jpg', mimeType: 'image/jpeg', buffer: photo }); await page.waitForSelector('#look', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT })
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]), body = await readFile(await d.path()), six = (await page.innerText('#result')).match(/([a-z]+(?: [a-z]+){5})\s+This page does not keep/)[1]; await a.context.close()
    const b = await visitor({ viewport: { width: 390, height: 844 } }), p = b.page; await p.goto(origin + '/'); await p.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await p.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: body })
    await p.locator('#open-card input:visible').first().fill(six, { timeout: WAIT }); await p.keyboard.press('Enter'); await p.waitForSelector('#open-card .file-larger img', { timeout: WAIT })
    assert.deepEqual(await p.$eval('#open-card .file-larger', x => { const s = getComputedStyle(x), i = getComputedStyle(x.firstChild); return [s.backgroundColor, s.borderTopWidth, s.paddingTop, i.borderTopLeftRadius] }), ['rgba(0, 0, 0, 0)', '0px', '0px', '14px']); assert.deepEqual(b.faults, []); await b.context.close()
})

test('the steps for agents on /use/agents/ hold: a file goes into a picture and comes out, by the names that the page gives', async () => {
    const guide = await readFile(path.join(WWW, 'use/agents/index.md'), 'utf8'); for (const n of ['#vault-pick', '#file', 'input[name=via][value=picture]', '#phrase', '#go', '#give-save', '#open-picture', '#unlock-phrase', '#save-file']) assert.ok(guide.includes('`' + n + '`'), n)
    const a = await visitor(), { page } = a, data = Buffer.from('made up, by an agent'), down = async (p, at) => { await p.waitForSelector(at, { timeout: WAIT }); const [d] = await Promise.all([p.waitForEvent('download', { timeout: WAIT }), p.click(at)]); return { name: d.suggestedFilename(), body: await readFile(await d.path()) } }
    await page.goto(origin + '/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0, null, { timeout: WAIT }); await page.setInputFiles('#file', { name: 'result.bin', mimeType: 'application/octet-stream', buffer: data }); await page.check('input[name=via][value=picture]')
    const words = await page.inputValue('#phrase'); assert.equal(words.split(' ').length, 6); await page.click('#go'); const picture = await down(page, '#give-save'); await a.context.close()
    const b = await visitor(), p = b.page; await p.goto(origin + '/open/'); await p.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: picture.body }); await p.waitForSelector('#unlock-phrase', { timeout: WAIT }); await p.fill('#unlock-phrase', words); await p.press('#unlock-phrase', 'Enter')
    const got = await down(p, '#save-file'); assert.equal(got.name, 'result.bin'); assert.ok(got.body.equals(data)); await b.context.close()
})
