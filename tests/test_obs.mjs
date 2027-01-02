/* test_obs.mjs: what send.sgit.ai counts (Issues__Send #206), in Chromium.
 *
 *   node --test tests/test_obs.mjs
 *
 * Every page is served from www/ as https://send.sgit.ai, so the counter believes it is live. Requests to the note host
 * (dev.send.sgraph.ai) are answered here and never leave this machine; every other outside request is refused. The
 * notes are read with SGObs.sent(), which lists them as they were before they were sealed.
 * When Playwright, Chromium or www/ is missing it says SKIP and fails: stop.mjs. */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { stop } from './stop.mjs'
import { launch } from './chromium.mjs'
import { CLOSED as SHUT } from './page-kinds.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www')
if (!existsSync(path.join(WWW, 'secret/done/index.html'))) stop('www/ is not built; run python3 tools/build.py')
const TYPES = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' }
const SITE = 'https://send.sgit.ai', NOTES = 'dev.send.sgraph.ai'
// Everything a note may hold. A field outside this list fails the test: nothing is counted that the privacy page does not name.
const ALLOWED = new Set(['input', 'v', 'type', 'site', 'path', 'pv', 'ref', 'screen', 'ver', 'via', 'agent', 'name', 'value', 'visible_s', 'scroll', 'host', 'vid', 'country'])
let browser

before(async () => { browser = await launch() })
after(async () => { await browser?.close() })

/** A visitor at send.sgit.ai. `init` runs before any page script. Returns the page and the requests made to the note host. */
async function visitor(init, options = {}) {
    const context = await browser.newContext(options)
    const posted = [], bodies = []
    await context.route('**/*', async route => {
        const url = new URL(route.request().url())
        if (url.host === NOTES) { posted.push(url.pathname); bodies.push(route.request().postData() || ''); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }) }
        if (url.origin !== SITE) return route.abort()
        let file = path.join(WWW, decodeURIComponent(url.pathname))
        if (url.pathname.endsWith('/')) file = path.join(file, 'index.html')
        if (!file.startsWith(WWW) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' })
        return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: await readFile(file) })
    })
    if (init) await context.addInitScript(init)
    const page = await context.newPage()
    return { page, posted, bodies, context }
}
const policyOf = page => page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]').content)
const notes = page => page.evaluate(() => window.SGObs ? window.SGObs.sent() : null)
const settle = page => page.waitForFunction(() => window.SGObs && window.SGObs.sent().some(n => (n.note || n).type === 'view'), null, { timeout: 10000 }).catch(() => { })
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
    assert.doesNotMatch(text, /"(email|account)"/, 'no persona'); assert.doesNotMatch(text, /Europe\/|Lisbon/, 'never the time zone itself')
    assert.ok(posted.length >= 1, 'the note went to the note host, sealed')
    await context.close()
})

test('the country is two letters from the time zone of the browser, and none when that names no country', async () => {
    for (const [timezoneId, want] of [['Europe/Lisbon', 'PT'], ['Europe/London', 'GB'], ['UTC', undefined]]) {
        const { page, context } = await visitor(null, { timezoneId }); await page.goto(SITE + '/learn/'); await settle(page)
        const sent = (await notes(page)).map(n => n.note || n).filter(n => n.type === 'view'); assert.ok(sent.length, timezoneId); assert.equal(sent[0].country, want, timezoneId); await context.close()
    }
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

test('the files that were sent are five counts apart (Issues__Send #853, #1108): each note its own random number, no visitor, no country, no referrer, and only words of the lists', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/about/privacy/?via=synthetic-checks')
    await settle(page)
    await page.evaluate(async () => {
        const m = await import('/assets/app/files-count.js'); m.WAIT.least = 10; m.WAIT.spread = 200
        m.countSent({ files: [{ name: 'Holiday photo.jpg', type: 'image/jpeg', size: 3 << 20 }, { name: 'Second.png', type: 'image/png', size: 2 << 20 }], bytes: 5 << 20, way: 'several' })
    })
    await page.waitForFunction(() => window.SGObs.sent().filter(n => (n.note || n).type === 'event').length >= 6, null, { timeout: 10000 })
    const all = (await notes(page)).map(n => n.note || n), view = all.find(n => n.type === 'view'), events = all.filter(n => n.type === 'event')
    assert.deepEqual(events.map(e => [e.name, e.value ?? ''].join(':')).sort(), ['file.chosen:', 'file.sent:', 'file.sent:', 'file.size:4m', 'file.type:image', 'file.way:several'])
    assert.ok(view.vid, 'the page view itself carries the visitor number here')
    for (const e of events) {
        assert.equal(e.vid, undefined); assert.equal(e.country, undefined); assert.equal(e.ref, ''); assert.notEqual(e.pv, view.pv, 'not the number of the page')
        for (const k of Object.keys(e)) assert.ok(ALLOWED.has(k), k)
        assert.ok(e.input === undefined || ['yes', 'no'].includes(e.input), 'one word, and never what, where or when')
        assert.ok(!JSON.stringify(e).includes('Holiday') && !JSON.stringify(e).includes('jpg') && !/5242880|3145728/.test(JSON.stringify(e)))
    }
    assert.equal(new Set(events.map(e => e.pv)).size, events.length, 'each its own number')
    await context.close()
})

test('/secret/ loads no counter itself, and can reach no server', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/secret/')
    await page.waitForLoadState('load')
    assert.equal(await page.evaluate(() => typeof window.SGObs), 'undefined')
    assert.ok(!/connect-src/.test(await policyOf(page)), 'connect-src stays shut')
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
]) test(`${why} stops every note, and keeps no number`, async () => {
    const { page, posted, context } = await visitor(init)
    await page.goto(SITE + '/about/privacy/')
    await page.waitForLoadState('load')
    await page.evaluate(async () => { const { count } = await import('/assets/obs/count.js'); count('file.sent', 'under-1mb') })
    await page.waitForTimeout(300)
    assert.equal(posted.length, 0, 'nothing reached the note host')
    assert.equal(await page.evaluate(() => localStorage.getItem('sg.obs.vid')), null, 'no number is kept')
    await context.close()
})

test('the closed pages (secrets, contacts, tools, and the use cases with a secret) load no counter and keep their policy shut', async () => {
    for (const where of SHUT.map(p => `/${p}/`)) {
        const { page, context } = await visitor()
        await page.goto(SITE + where)
        await page.waitForLoadState('load')
        assert.equal(await page.evaluate(() => typeof window.SGObs), 'undefined', where)
        assert.ok(!/connect-src/.test(await policyOf(page)), `${where}: connect-src stays shut`)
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

const SILENT = ['use/credit/thanks']          // closed, and not even counted: a payment comes back there with its id (Issues__Send #82)
const CLOSED = Object.fromEntries(SHUT.filter(p => !SILENT.includes(p)).map(p => [`/${p}/`, p.replaceAll('/', '-')]))
const counting = page => page.waitForFunction(() => document.querySelector('iframe[src^="/count/"]'), null, { timeout: 5000 }).then(() => page.frames().find(f => /\/count\//.test(f.url())))

test('a page that is not counted has no counter, no frame and no way out, and sends nothing', async () => {
    for (const p of SILENT) {
        assert.ok(SHUT.includes(p), 'closed too'); const { page, context } = await visitor(), asked = []; context.on('request', r => asked.push(`${r.method()} ${new URL(r.url()).origin}`)); await page.goto(`${SITE}/${p}/?session_id=cs_live_madeUp`); await page.waitForTimeout(2500)
        const policy = await policyOf(page); assert.ok(!/connect-src|frame-src/.test(policy)); assert.match(policy, /default-src 'none'/); assert.equal(await page.evaluate(() => typeof window.SGObs), 'undefined'); assert.equal(await page.locator('iframe').count(), 0); assert.deepEqual([...new Set(asked)], [`GET ${new URL(SITE).origin}`]); await context.close()
    }
})

test('a closed page keeps connect-src shut, and a sealed frame sends only the view of its own address', async () => {
    for (const [where, word] of Object.entries(CLOSED)) {
        const { page, posted, context } = await visitor()
        await page.goto(SITE + where)
        const policy = await policyOf(page)
        assert.ok(!/connect-src/.test(policy), `${where}: no connect-src`)
        assert.match(policy, /frame-src https:\/\/send\.sgit\.ai\/count\/;/, where)
        assert.equal(await page.evaluate(() => typeof window.SGObs), 'undefined', `${where}: no counter in the page itself`)
        const frame = await counting(page)
        assert.equal(await page.getAttribute('iframe[src^="/count/"]', 'sandbox'), 'allow-scripts', `${where}: sandboxed, without allow-same-origin`)
        await frame.waitForFunction(() => window.SGObs && window.SGObs.sent().some(n => (n.note || n).type === 'view'), null, { timeout: 10000 })
        const sent = (await frame.evaluate(() => window.SGObs.sent())).map(n => n.note || n)
        assert.ok(sent.every(n => n.path === `/count/${word}.htm` && !n.ref), `${where}: the path is the word, and no referrer`)
        assert.ok(sent.every(n => !('country' in n)), `${where}: no country from a closed page`)
        assert.deepEqual([...new Set(sent.flatMap(Object.keys))].filter(k => !ALLOWED.has(k)), [], where)
        assert.ok(posted.length >= 1, `${where}: a note went out, from the frame`)
        await context.close()
    }
})

test('a made-up secret typed into a closed page is in no request and in no note', async () => {
    const secret = 'madeupsecret-7f3a91c2'
    for (const where of ['/secret/share/', '/tools/password/', '/contacts/']) {
        const { page, bodies, context } = await visitor(), urls = []
        page.on('request', r => urls.push(r.url()))
        await page.goto(SITE + where); const frame = await counting(page)
        for (const box of await page.locator('textarea:visible, input[type=text]:visible, input:not([type]):visible').all()) await box.fill(secret).catch(() => {})
        await page.waitForTimeout(400); await page.goto('about:blank'); await page.waitForTimeout(400)
        assert.ok(!urls.some(u => u.includes(secret)) && !bodies.some(b => b.includes(secret)), `${where}: nothing typed left the page`)
        await context.close()
    }
})

for (const [why, init] of [
    ['the pause', () => localStorage.setItem('sg.obs.off', '1')],
    ['Do Not Track', () => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' })],
    ['Global Privacy Control', () => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true })],
]) test(`a closed page makes no counting frame with ${why}`, async () => {
    const { page, posted, context } = await visitor(init)
    await page.goto(SITE + '/secret/'); await page.waitForLoadState('load'); await page.waitForTimeout(500)
    assert.equal(await page.locator('iframe[src^="/count/"]').count(), 0); assert.equal(posted.length, 0)
    await context.close()
})

test('a frame of /count/ made without the sandbox can send its note, and nothing else to that host (the policy names the box, not the host)', async () => {
    const { page, posted, context } = await visitor()
    const refused = []
    page.on('console', m => { if (/Content Security Policy/.test(m.text())) refused.push(m.text()) })
    await page.goto(SITE + '/secret/'); await counting(page)
    await page.evaluate(() => { const f = document.createElement('iframe'); f.id = 'bad'; f.src = '/count/secret.htm'; document.body.append(f) })      // what a script that got into the page could do
    const bad = await (await page.waitForSelector('#bad')).contentFrame()
    await bad.waitForFunction(() => window.SGObs && window.SGObs.sent().some(n => (n.note || n).type === 'view'), null, { timeout: 10000 })
    const tried = await bad.evaluate(async () => { try { await fetch('https://dev.send.sgraph.ai/api/transfers/create', { method: 'POST', body: '{}' }); return 'sent' } catch (e) { return 'refused' } })
    assert.equal(tried, 'refused', 'a transfer cannot be made from the counting frame')
    assert.ok(!posted.some(p => !p.startsWith('/api/vault/append/write/ug9ljyzp')), `only the box was reached: ${posted}`)
    assert.ok(posted.length >= 1, 'the note still goes')
    await context.close()
})

const kept = page => page.evaluate(() => JSON.parse(localStorage.getItem('sg.obs.vid') || 'null'))
const vidOf = async page => (await notes(page)).map(n => n.note || n).find(n => n.type === 'view').vid

test('one number for this browser on two pages, a new one after 30 days, and only the number is sent (408)', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/learn/'); await settle(page)
    const first = await vidOf(page)
    assert.match(first, /^[0-9a-f]{16}$/)
    await page.goto(SITE + '/about/privacy/'); await settle(page)
    assert.equal(await vidOf(page), first, 'the same browser, the same number')
    assert.doesNotMatch(JSON.stringify(await notes(page)), /"made"/, 'the date it was made is not sent')
    await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('sg.obs.vid')); v.made = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10); localStorage.setItem('sg.obs.vid', JSON.stringify(v)) })
    await page.goto(SITE + '/learn/'); await settle(page)
    assert.notEqual(await vidOf(page), first, 'after 30 days it is another number')
    await context.close()
})

test('Pause deletes the number that is there, and so does Global Privacy Control (408)', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/about/privacy/'); await settle(page)
    assert.ok(await kept(page), 'there is a number')
    await page.locator('[data-sg-obs-switch] button').first().click()
    assert.equal(await kept(page), null, 'Pause deletes it')
    await page.locator('[data-sg-obs-switch] button').first().click()
    await page.goto(SITE + '/learn/'); await settle(page)
    assert.ok(await kept(page), 'counting again makes a new one')
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }))
    await page.goto(SITE + '/about/privacy/'); await page.waitForLoadState('load')
    assert.equal(await kept(page), null, 'the signal deletes it')
    await context.close()
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}: Pause and Resume by keyboard keep the focus on the button, with Enter and with Space (sg-obs v1.6.2, #648)`, { skip: !existsSync(path.join(WWW, lang, 'about/privacy/index.html')) && `no ${lang}/about/privacy/ in this build: it comes with #644` }, async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + lang + '/about/privacy/'); await settle(page)
    const on = () => page.evaluate(() => document.activeElement?.classList.contains('sg-obs-btn') && !!document.activeElement.closest('[data-sg-obs-switch]')), off = () => page.evaluate(() => localStorage.getItem('sg.obs.off'))
    await page.locator('[data-sg-obs-switch] .sg-obs-btn').first().focus()
    await page.keyboard.press('Enter'); assert.equal(await off(), '1', 'Enter pauses'); assert.ok(await on(), 'still on the button after Pause')
    await page.keyboard.press('Space'); assert.equal(await off(), null, 'Space resumes'); assert.ok(await on(), 'still on the button after Resume')
    await page.keyboard.press('Space'); assert.equal(await off(), '1'); await page.keyboard.press('Enter'); assert.equal(await off(), null); assert.ok(await on(), 'and again')
    assert.equal(await page.evaluate(() => window.SGObs.version), '1.6.4')
    await context.close()
})

test('nobody can be named: persona is off, whatever a page or a script asks (408)', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/learn/'); await settle(page)
    assert.deepEqual(await page.evaluate(() => [window.SGObs.identify({ email: 'made-up@example.com', account: 'made-up' }), window.SGObs.share(true), window.SGObs.identity().sharing]), [false, false, false])
    assert.equal(await page.locator('.sg-obs-who').count(), 0, 'no box to tick yet')
    await context.close()
})

test('a closed page makes no number, and its frame sends none (408)', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/secret/')
    const inside = await counting(page)
    const list = await (inside?.evaluate ? inside : page.frames().find(f => f.url().includes('/count/'))).evaluate(() => window.SGObs.sent())
    assert.doesNotMatch(JSON.stringify(list), /"vid"/)
    assert.equal(await page.evaluate(() => localStorage.getItem('sg.obs.vid')), null)
    await context.close()
})

test('a picture given on /open/ counts that one of ours was read, or that it could not be read, and only the name (574)', async () => {
    const { execFileSync } = await import('node:child_process'), { mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os')
    const dir = mkdtempSync(path.join(tmpdir(), 'obs-picture-')); execFileSync('node', [path.join(ROOT, 'website/static/test-agents/letters.mjs'), 'key', dir, 'Made-Up Owl'], { env: { PATH: process.env.PATH, HOME: dir } })
    const card = await readFile(path.join(dir, 'my-key.png'))
    const { page, context } = await visitor(); await page.goto(SITE + '/open/'); await settle(page)
    const steps = async () => (await notes(page)).map(n => n.note || n).filter(n => n.type === 'event')
    const plain = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(8, 8, 20, 20); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64')          // a photo with nothing of ours in it
    await page.setInputFiles('#open-picture', { name: 'a-photo.jpg', mimeType: 'image/jpeg', buffer: plain })
    await page.waitForFunction(() => window.SGObs.sent().some(n => (n.note || n).name === 'picture.unread'), null, { timeout: 10000 })
    await page.setInputFiles('#open-picture', { name: 'their-key.png', mimeType: 'image/png', buffer: card })
    await page.waitForFunction(() => window.SGObs.sent().some(n => (n.note || n).name === 'secret.read'), null, { timeout: 10000 })
    const got = await steps(); assert.deepEqual(got.map(e => [e.name, e.value ?? null]), [['picture.unread', null], ['secret.read', null]])
    assert.doesNotMatch(JSON.stringify(got), /Owl|a-photo|their-key|card/i, 'nothing of the picture')
    await context.close()
})

test('Remove everything with the counting on: the number goes, this page writes none again, and the page says what comes next (sg-obs v1.6.1)', async () => {
    const { page, context } = await visitor()
    await page.goto(SITE + '/keys/'); await settle(page); await page.evaluate(() => localStorage.setItem('sgit.send.ui.theme', 'night'))          // something of the person's to remove
    assert.ok(await kept(page), 'a number for counting visits is kept, before')
    await page.reload(); await settle(page); await page.click('#remove-all', { timeout: 10000 }); await page.click('#remove-yes', { timeout: 10000 }); await page.waitForSelector('#removed', { timeout: 10000 })
    assert.equal(await page.innerText('#removed h1'), 'Everything is removed', await page.innerText('#removed'))
    assert.match(await page.innerText('#count-again'), /If you open a page of Send in this browser again, it gets a new random number for counting visits, and a new persona with a key is made\. To have none, press "Not here" on the line that says so\. You can pause the counting, and read about the persona, on What this site counts\./)
    assert.equal(await page.getAttribute('#count-again a', 'href'), '/about/privacy/')
    await page.evaluate(() => window.SGObs.event('made-up-after'))          // a note after the removal goes without a number
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(300)
    assert.equal(await kept(page), null, 'no number is written again by this page')
    const after = (await notes(page)).map(n => n.note || n).filter(n => n.type !== 'view' || n.name === 'made-up-after').slice(-1)[0]
    assert.ok(!after || !after.vid, 'what this page sends after the removal has no number: ' + JSON.stringify(after))
    await context.close()
})
