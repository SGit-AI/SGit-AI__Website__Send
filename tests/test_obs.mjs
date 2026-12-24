/* test_obs.mjs: what send.sgit.ai counts (Issues__Send #206), in Chromium.
 *
 *   node --test tests/test_obs.mjs
 *
 * Every page is served from www/ as https://send.sgit.ai, so the counter believes it is live. Requests to the note host
 * (dev.send.sgraph.ai) are answered here and never leave this machine; every other outside request is refused. The
 * notes are read with SGObs.sent(), which lists them as they were before they were sealed.
 * It prints SKIP when Playwright, Chromium or www/ is missing. CI treats a skip as a failure. */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www')
const stop = why => { console.log('SKIP: ' + why); process.exit(0) }
if (!existsSync(path.join(WWW, 'secret/done/index.html'))) stop('www/ is not built; run python3 tools/build.py')
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' }
const SITE = 'https://send.sgit.ai', NOTES = 'dev.send.sgraph.ai'
// Everything a note may hold. A field outside this list fails the test: nothing is counted that the privacy page does not name.
const ALLOWED = new Set(['v', 'type', 'site', 'path', 'pv', 'ref', 'screen', 'ver', 'via', 'agent', 'name', 'value', 'visible_s', 'scroll'])
let browser

before(async () => { browser = await chromium.launch().catch(e => stop('Chromium: ' + e.message)) })
after(async () => { await browser?.close() })

/** A visitor at send.sgit.ai. `init` runs before any page script. Returns the page and the requests made to the note host. */
async function visitor(init) {
    const context = await browser.newContext()
    const posted = []
    await context.route('**/*', async route => {
        const url = new URL(route.request().url())
        if (url.host === NOTES) { posted.push(url.pathname); return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }) }
        if (url.origin !== SITE) return route.abort()
        let file = path.join(WWW, decodeURIComponent(url.pathname))
        if (url.pathname.endsWith('/')) file = path.join(file, 'index.html')
        if (!file.startsWith(WWW) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' })
        return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: await readFile(file) })
    })
    if (init) await context.addInitScript(init)
    const page = await context.newPage()
    return { page, posted, context }
}
const notes = page => page.evaluate(() => window.SGObs ? window.SGObs.sent() : null)
const settle = page => page.waitForFunction(() => window.SGObs && window.SGObs.sent().some(n => n.type === 'view'), null, { timeout: 10000 }).catch(() => { })
const fields = list => new Set(list.flatMap(n => Object.keys(n.note || n)))

test('a page view sends one note, with only the fields the privacy page names', async () => {
    const { page, posted, context } = await visitor()
    await page.goto(SITE + '/learn/')
    await settle(page)
    const sent = await notes(page)
    assert.ok(sent && sent.length >= 1, 'a view note')
    const extra = [...fields(sent)].filter(k => !ALLOWED.has(k))
    assert.deepEqual(extra, [], 'no field beyond those named')
    const text = JSON.stringify(sent)
    assert.doesNotMatch(text, /"(country|vid|visitor)"/, 'no country and no lasting number in this version')
    assert.ok(posted.length >= 1, 'the note went to the note host, sealed')
    await context.close()
})

test('the four steps carry a band at most, and free text is refused', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/about/privacy/')
    await settle(page)
    const r = await page.evaluate(async () => {
        const { count, sizeBand } = await import('/assets/obs/count.js')
        return {
            sent: count('file.sent', sizeBand(5 * 1024 * 1024)),
            opened: count('share.opened', 'vault'),
            name: count('file.sent', 'Holiday photos.zip'),
            other: count('typed.text', 'x'),
            bands: [0, 1048576, 10485760, 104857600, 1073741824].map(sizeBand),
        }
    })
    assert.equal(r.sent, true); assert.equal(r.opened, true)
    assert.equal(r.name, false, 'a file name is refused'); assert.equal(r.other, false, 'a step not on the list is refused')
    assert.deepEqual(r.bands, ['under-1mb', '1mb-10mb', '10mb-100mb', '100mb-1gb', 'over-1gb'])
    const events = (await notes(page)).filter(n => (n.note || n).type === 'event').map(n => n.note || n)
    assert.deepEqual(events.map(e => [e.name, e.value]), [['file.sent', '1mb-10mb'], ['share.opened', 'vault']])
    await context.close()
})

test('/secret/ loads no counter and sends nothing', async () => {
    const { page, posted, context } = await visitor()
    await page.goto(SITE + '/secret/')
    await page.waitForLoadState('load')
    assert.equal(await page.evaluate(() => typeof window.SGObs), 'undefined')
    assert.equal(posted.length, 0)
    await context.close()
})

test('/secret/done/ counts a made secret once, from the last link, and never from the address', async () => {
    const { page, posted, context } = await visitor()
    await page.goto(SITE + '/secret/')
    await page.waitForLoadState('load')
    await page.evaluate(() => { document.getElementById('done').hidden = false })
    await page.click('#next-made')
    await page.waitForURL(SITE + '/secret/done/')
    await settle(page)
    const events = (await notes(page)).map(n => n.note || n).filter(n => n.type === 'event')
    assert.deepEqual(events.map(e => e.name), ['secret.made'])
    assert.equal(await page.evaluate(() => sessionStorage.getItem('send.secret.done')), null, 'the word is gone')
    assert.ok(!/[?#]/.test(page.url()), 'nothing in the address')
    const views = (await notes(page)).map(n => n.note || n).filter(n => n.type === 'view')
    assert.ok(views.every(v => !v.ref || v.ref === 'self'), 'no referrer beyond this site')
    await page.reload(); await settle(page)
    assert.equal((await notes(page)).map(n => n.note || n).filter(n => n.type === 'event').length, 0, 'a reload counts nothing')
    assert.ok(posted.length >= 1)
    await context.close()
})

test('/secret/done/ opened directly counts no step', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/secret/done/')
    await settle(page)
    assert.equal((await notes(page)).map(n => n.note || n).filter(n => n.type === 'event').length, 0)
    assert.equal(await page.isVisible('[data-done="none"]'), true)
    await context.close()
})

for (const [why, init] of [
    ['Global Privacy Control', () => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true })],
    ['Do Not Track', () => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' })],
    ['the pause switch', () => localStorage.setItem('sg.obs.off', '1')],
]) test(`${why} stops every note`, async () => {
    const { page, posted, context } = await visitor(init)
    await page.goto(SITE + '/about/privacy/')
    await page.waitForLoadState('load')
    await page.evaluate(async () => { const { count } = await import('/assets/obs/count.js'); count('file.sent', 'under-1mb') })
    await page.waitForTimeout(300)
    assert.equal(posted.length, 0, 'nothing reached the note host')
    await context.close()
})

test('the pages that hold keys or secrets, and the designs, load no counter and send nothing', async () => {
    for (const where of ['/keys/', '/settings/', '/secret/share/', '/designs/', '/designs/2/', '/contacts/', '/tools/']) {
        const { page, posted, context } = await visitor()
        await page.goto(SITE + where)
        await page.waitForLoadState('load')
        assert.equal(await page.evaluate(() => typeof window.SGObs), 'undefined', where)
        assert.equal(posted.length, 0, where)
        await context.close()
    }
})

test('a page inside a frame counts nothing (the designs in the pop-up of the home page)', async () => {
    const { page, posted, context } = await visitor()
    await page.goto(SITE + '/learn/')
    await settle(page)
    const before = posted.length
    await page.evaluate(site => { const f = document.createElement('iframe'); f.src = site + '/index.html'; document.body.append(f) }, SITE)
    const frame = await (await page.waitForSelector('iframe')).contentFrame()
    await frame.waitForLoadState('load'); await page.waitForTimeout(500)
    const statuses = await frame.evaluate(() => window.SGObs ? window.SGObs.sent().map(n => n.status) : [])
    assert.ok(statuses.every(x => /^not sent/.test(x)), `in the frame: ${statuses}`)
    assert.equal(posted.length, before, 'the frame sent nothing')
    await context.close()
})

test('a note never holds a key, an id, a query or anything after # in the address', async () => {
    const secret = 'madeupkeypart0123456789'
    for (const where of [`/open/#${secret}`, `/open/?id=${secret}#${secret}`, `/send/?access_token=${secret}`, `/?ref=${secret}#${secret}`]) {
        const { page, context } = await visitor()
        await page.goto(SITE + where)
        await settle(page)
        const text = JSON.stringify(await notes(page))
        assert.ok(text.length > 2, `${where}: a note was made`)
        assert.ok(!text.includes(secret), `${where}: nothing from the address beyond its path`)
        assert.ok(!/"path":"[^"]*[#?]/.test(text), `${where}: the path has no # and no query`)
        await context.close()
    }
})
