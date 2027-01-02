/* test_secret.mjs: /secret/, a secret as a picture, and pictures on /send/, in Chromium. Every secret here is made up.
 *
 *   node --test tests/test_secret.mjs
 *
 * The pages are as they are published. See browser.mjs for SEND_API, AXE and SHOTS.
 * PART=reading, refusing, pictures, live, given, drawings, pages, back, screens-light, screens-dark or send runs one part, so that they can run at the same time.
 * WHERE=/use-cases/send-a-password/ runs the parts reading, refusing and pictures on that page, which has the same product on it (issue 303). It starts with
 * the form, so each visit first presses the button that leads to the first screen of /secret/; and it has decided for a drawing.
 * When something it needs is missing it says SKIP and fails: stop.mjs.
 *
 * No test here measures time, because a busy machine is slower. The reader of the strip stops after 2 seconds, so the
 * tests give it more, see browser.mjs. How much work a large picture is, is counted in pixels. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { DRAWINGS } from '../website/assets/secret/drawn/index.mjs'
import { parts } from './stop.mjs'
import { CODE } from './code.mjs'
import { NOWHERE, chromium } from './chromium.mjs'
import { start as begin, end, visitor as someone, choice, look as lookAt, pin, origin, send, ROOT, WWW, WAIT, oldLock, onClipboard, noFault } from './browser.mjs'
const ASSETS = path.join(CODE, 'secret')
const { seal, fromText, toText, checksum } = send.secret, { WORDS } = send.words, { modules } = send.qr
const DAY = 86400000, LIMIT = 240, PHRASE = 'maple otter lemon ridge cobalt wind'
/** The shape of a secret for one person, with invented bytes: whole, and nobody has a key for it. */
const FOR_ONE = (() => { const b = Uint8Array.from({ length: 580 }, (_, i) => i * 37 + 11 & 255); b.set([0x13, 0, 0, 0, 0]); b.set(checksum(b.subarray(0, -2)), 578); return toText(b) })()
const WHERE = process.env.WHERE || '/secret/', AWAY = WHERE !== '/secret/'
const PAGE = 'https://send.sgit.ai/open/'               // what the card and the message say
let base, home

/** Everything a person's browser sent, and everything it tried to keep. */
async function visitor(options = {}) {
    const { at, ...rest } = options
    const id = 'v' + Math.random().toString(36).slice(2)
    const { context, page, faults } = await someone({ server: false, accept: null, viewport: { width: 390, height: 844 }, userAgent: `test-${id}`, ...rest })
    const v = { context, page, faults, sent: [], hosts: new Set(), kept: [] }          // sent: its own, with what our server got
    seen.set(`test-${id}`, v.sent)
    await context.exposeFunction('reportKept', what => { v.kept.push(what) })
    await context.addInitScript(() => {                         // notes a write even when it is removed again
        const watch = (o, name, label) => { const f = o[name]; o[name] = function (...a) { window.reportKept(label); return f.apply(this, a) } }
        watch(Storage.prototype, 'setItem', 'storage'); watch(IDBFactory.prototype, 'open', 'indexedDB')
        if (window.CacheStorage) watch(CacheStorage.prototype, 'open', 'cache')
        const c = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')
        Object.defineProperty(Document.prototype, 'cookie', { ...c, set(x) { window.reportKept('cookie'); c.set.call(this, x) } })
        document.addEventListener('securitypolicyviolation', e => console.error('policy: ' + e.violatedDirective))
    })
    context.on('request', r => { v.hosts.add(new URL(r.url()).origin); v.sent.push(r.url().split('#')[0] + (r.postData() ?? '')) })
    v.page.on('filechooser', () => {})                     // from the start, so that a slow browser is ready when a test waits for one
    const goto = v.page.goto.bind(v.page)
    v.page.goto = async (...a) => { const r = await goto(...a); await ready(v.page); if (AWAY && v.page.url() === base && await v.page.isVisible('#make')) await v.page.click('#have-picture'); return r }
    if (at) await v.page.clock.setFixedTime(at)
    return v
}
const seen = new Map()
const OPEN_STEP = 'read'                                 // where a picture with no passphrase leads
const on = (page, id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: WAIT })
/** From one half of the page to the other: the two doors at the top of /secret/, and a button on a page for one job. */
const TO_MAKE = AWAY ? '#to-make' : '#doors a[href="/secret/share/"]', TO_OPEN = AWAY ? '#have-picture' : '#doors a[href="/secret/"]'
const sender = async page => { await page.goto(base); await on(page, 'open'); await page.click(TO_MAKE); await on(page, 'make'); await oldLock(page) }          // as the pages before #522 e started: the words of the pictures already out stay tested; the new start has its own test
/** The browser shows the page again from its memory: it starts from the beginning. */
const comeBack = async page => { await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); if (AWAY || page.url().endsWith('/secret/share/')) { await on(page, 'make'); await page.click(TO_OPEN) } await on(page, 'open') }
/** The template, the days, the kind of picture and the QR code are behind one press. */
const more = async page => { if (!await page.evaluate(() => document.getElementById('more-choices').open)) await page.click('#more-choices summary') }
/** What a sender does on the page. Gives the picture as it is saved. */
async function makePicture(page, { text = 'tulip-ladder-42', gmail, off, days, qr, strip } = {}) {
    await sender(page)
    if (qr || strip || days || gmail && !AWAY) await more(page)
    if (qr || strip) await page.getByLabel(qr ? 'QR code' : 'Plain colour code', { exact: true }).check()
    if (gmail && !AWAY) await page.getByLabel('Gmail').check()
    await page.fill('#secret', text)
    const words = await page.inputValue('#words')
    if (off) await oldLock(page, false)
    if (days) await page.getByLabel(days, { exact: true }).check()
    return { png: await save(page), words }
}
/** The picture on the page is the message, all the time (issue 406): it says ready, and nothing was pressed. */
const live = (page, state = 'ready') => page.waitForSelector(`#card[data-state=${state}]`, { state: 'attached', timeout: WAIT })
/** What stands on the page, as a file, with no button of ours: the bytes of the picture itself. */
const standing = async page => { await live(page); return Buffer.from(await page.evaluate(() => { const i = document.getElementById('card'), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/png').split(',')[1] }), 'base64') }
/** Saves the picture on the form. The page goes on to the words, or to the end when there are none. */
async function save(page) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save-picture')])
    assert.equal(d.suggestedFilename(), 'send-picture.png'); await taken(page)
    return readFile(await d.path())
}
const taken = page => page.waitForSelector('#say:not([hidden]), #send:not([hidden])', { timeout: WAIT })
/** An old link. The page makes none any more, so it is made here. */
async function makeLink(page, { text = 'tulip-ladder-42', off, gmail, days = 7, now = Date.now() } = {}) {
    const b = await seal({ text, template: gmail ? 'gmail' : '', opens: off ? 'open' : 'passphrase', passphrase: off ? undefined : PHRASE, endsAt: new Date(now + days * DAY), now })
    return { link: base + '#' + toText(b), words: PHRASE }
}
/** The page's code has run: a screen is shown. On other pages there is nothing to wait for. */
const ready = page => page.waitForFunction(() => !document.querySelector('.sealed') || document.querySelector('.sealed section:not([hidden])'), null, { timeout: WAIT })
const choose = async (page, buffer, name = 'picture.png', mimeType = 'image/png') => { await page.setInputFiles('#file', { name, mimeType, buffer }) }
/** Drops files on the page the way a browser does: an event with the files in it. */
const dropAt = async (page, at, ...files) => { await page.evaluate(([at, files]) => {
    const data = new DataTransfer()
    for (const f of files) data.items.add(new File([f.zeros ? new Uint8Array(f.zeros) : Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], f.name, { type: f.type }))
    const fire = type => document.querySelector(at).dispatchEvent(new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true }))
    if (fire('dragover')) throw Error('the page did not take the drag'); fire('drop')
}, [at, files.map(f => ({ name: 'picture.png', type: 'image/png', ...f, b64: f.data?.toString('base64') }))]) }
const drop = (page, ...files) => dropAt(page, 'header', ...files)
/** The one picture on the clipboard. */
const clipboard = async page => { const c = await onClipboard(page); return c.items === 1 && c.types.join() === 'image/png' ? c.png : Buffer.alloc(0) }          // one item, a picture and nothing else
const putOnClipboard = (page, png) => page.evaluate(b64 => navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/png' }) })]), png.toString('base64'))
/** The clipboard is one for all tests in this browser, so only one test at a time may use it. */
let queue = Promise.resolve()
const alone = f => { const r = queue.then(f); queue = r.catch(() => {}); return r }
/** What a chat or a screenshot does to a picture. f draws on a canvas, in the browser. */
async function change(page, png, { width, height, x = 0, y = 0, w, h, type = 'image/png', q, ground = '#fff', also = '' }) {
    const b64 = await page.evaluate(async o => {
        const b = await createImageBitmap(new Blob([Uint8Array.from(atob(o.b64), c => c.charCodeAt(0))])), c = document.createElement('canvas'), k = c.getContext('2d')
        const w = o.w ?? b.width, h = o.h ?? Math.round(w * b.height / b.width)
        c.width = o.width ?? w; c.height = o.height ?? h; k.fillStyle = o.ground; k.fillRect(0, 0, c.width, c.height); k.imageSmoothingQuality = 'high'
        if (o.also === 'chat') { k.fillStyle = '#25d366'; k.fillRect(10, 10, c.width / 2, 60); k.fillStyle = '#111'; k.font = '28px sans-serif'; for (let i = 0; i < 40; i++) k.fillText('Hello, here it is, the words come by phone. 12:0' + i % 10, 20, 50 + i * 60) }
        k.drawImage(b, o.x, o.y, w, h)
        if (o.also === 'hole') { k.fillStyle = '#fff'; k.fillRect(w * .3, h * .62, w * .4, h * .35) }
        return c.toDataURL(o.type, o.q).split(',')[1]
    }, { b64: png.toString('base64'), width, height, x, y, w, h, type, q, ground, also })
    return Buffer.from(b64, 'base64')
}
async function unlock(page, words, text) {
    if (words) { await on(page, 'ask'); assert.equal(await page.evaluate(() => document.activeElement.id), 'phrase', 'the field for the words has the focus'); await page.fill('#phrase', words); await page.click('#ask-button') }
    await on(page, 'read'); assert.equal(await page.textContent('#read-text'), text)
}
async function openLink(page, link, words) {
    await page.goto(link); if (!words) return                  // with no passphrase it opens at once
    await on(page, 'ask'); await page.fill('#phrase', words); await page.click('#ask-button')
}
/** No part of any of these was sent, nothing was kept, no host was asked but ours and the API's, and the page had no errors. */
async function clean(v, ...hidden) {
    for (const s of v.sent) for (const h of hidden) assert.ok(!leaks(s, h), 'a request carries it: ' + h.slice(0, 20))
    assert.deepEqual([...v.hosts].sort(), pin.served ? [new URL(base).origin] : [new URL(base).origin, pin.host])
    assert.deepEqual(v.faults, [])
    assert.deepEqual(v.kept, [])
    const left = await v.page.evaluate(async () => ({ l: localStorage.length, s: sessionStorage.length, c: document.cookie, i: (await indexedDB.databases()).length, k: (await caches.keys()).length, w: (await navigator.serviceWorker.getRegistrations()).length }))
    assert.deepEqual(left, { l: 0, s: 0, c: '', i: 0, k: 0, w: 0 })
    assert.deepEqual(await v.context.cookies(), [])
}
const leaks = (s, h) => [h, encodeURIComponent(h), h.replace(/ /g, '+'), Buffer.from(h).toString('base64').replace(/=+$/, ''), Buffer.from(h).toString('base64url')].some(x => s.includes(x))
/** An attacker's change: the checksum is made right again, so only the encryption can notice. */
const forge = (link, change) => { const b = fromText(link); change(b); b.set(checksum(b.subarray(0, -2)), b.length - 2); return base + '#' + toText(b) }
const body = page => page.evaluate(() => document.body.innerText + [...document.querySelectorAll('input,textarea')].map(x => x.value).join('\n'))

before(async () => {
    await begin({ asIs: true, hear: (q, body) => seen.get(q.headers['user-agent'])?.push([q.method, q.url, ...q.rawHeaders, body].join('\n')) })
    base = origin + WHERE
    home = new URL('/', base).href
})
after(end)

const { skip } = parts('reading', 'refusing', 'pictures', 'live', 'given', 'drawings', 'pages', 'back', 'screens-light', 'screens-dark', 'send')
const KINDS = AWAY ? { drawing: {} } : { drawing: {}, 'plain colour code': { strip: true }, 'QR code': { qr: true } }
const TEXTS = { short: {}, longest: { text: 'y'.repeat(LIMIT), gmail: true }, 'longest, no passphrase': { text: 'é🙂'.repeat(40), gmail: true, off: true } }
const jpeg = (q, more) => ({ type: 'image/jpeg', q, ...more }), chat = { width: 1170, height: 2532, x: 200, y: 700, w: 800, also: 'chat', ground: '#efe7dd' }, desk = { width: 1920, height: 1080, x: 700, y: 60, w: 760, also: 'chat', ground: '#101418' }
const WAYS = {
    PNG: {}, 'JPEG 80': jpeg(.8), 'JPEG 60': jpeg(.6), 'JPEG 50': jpeg(.5), 'WebP 60': { type: 'image/webp', q: .6 },
    '800 wide': { w: 800 }, '800 wide, JPEG 60': jpeg(.6, { w: 800 }), '800 wide, JPEG 50': jpeg(.5, { w: 800 }), '800 high, JPEG 60': jpeg(.6, { w: 640 }), '480 wide': { w: 480 }, '480 wide, JPEG 50': jpeg(.5, { w: 480 }),
    'a screenshot of a phone': chat, 'the same, JPEG 60': { ...chat, ...jpeg(.6) }, 'a dark screenshot of a computer': desk, 'the same, JPEG 80': { ...desk, ...jpeg(.8) }, 'all black around it, JPEG 50': jpeg(.5, { width: 1400, height: 1700, x: 160, y: 170, w: 1080, ground: '#000' }),
}
describe('reading: what chats do to a picture', { concurrency: 6, skip: skip('reading') }, () => {
    for (const [kind, k] of Object.entries(KINDS)) for (const [who, what] of Object.entries(TEXTS)) test(`${kind}, ${who}: ${Object.keys(WAYS).join('; ')}`, async () => {
        const a = await visitor(), b = await visitor(), { png, words } = await makePicture(a.page, { ...what, ...k }), bad = []
        await b.page.goto(base)
        for (const [way, how] of Object.entries(WAYS)) {
            await choose(b.page, await change(b.page, png, how), 'x'); await b.page.waitForFunction(() => !document.getElementById('ask').hidden || !document.getElementById('read').hidden || document.getElementById('open-error').textContent, null, { timeout: WAIT })
            if (!await b.page.isVisible(what.off ? '#read' : '#ask')) bad.push(`${way}: ${await b.page.innerText('#open-error')}`)
            await comeBack(b.page)
        }
        assert.deepEqual(bad, [])
        await choose(b.page, await change(b.page, png, WAYS['480 wide, JPEG 50'])); await unlock(b.page, what.off ? null : words, what.text ?? 'tulip-ladder-42')
    })
})
describe('pictures: making, sending and opening', { concurrency: 6, skip: skip('pictures') }, () => {
    for (const [kind, k] of Object.entries(KINDS)) test(`${kind}: a picture made in one browser opens in another, dropped, pasted and chosen; nothing sent, nothing kept`, async () => {
        const a = await visitor(), b = await visitor(), text = 'tulip-ladder-42 é 🙂\n  second line '
        const { png, words } = await makePicture(a.page, { text, ...k })
        assert.ok(words.split(' ').length === 6 && words.split(' ').every(w => WORDS.includes(w)))
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], k.strip || k.qr ? [1080, 1350] : [1200, 1500])
        await b.page.goto(base); await drop(b.page, { data: png }); await unlock(b.page, words, text)
        await b.page.goto(base); await choose(b.page, png); await unlock(b.page, words, text)
        await alone(async () => { await b.page.goto(base); await on(b.page, 'open'); await putOnClipboard(b.page, png); await b.page.keyboard.press('Control+V'); await on(b.page, 'ask') }); await unlock(b.page, words, text)
        await alone(async () => { await b.page.goto(base); await on(b.page, 'open'); await putOnClipboard(b.page, png); await b.page.click('#paste-button'); await on(b.page, 'ask') }); await unlock(b.page, words, text)
        assert.equal(await a.page.textContent('#say-words'), words)
        for (const v of [a, b]) {
            assert.ok(v.sent.length > 5); await clean(v, text, 'tulip-ladder-42', words, png.toString('base64').slice(200, 240), '\x89PNG', 's.E')
            for (const s of v.sent) assert.match(s, /^(GET\n\/(secret|use-cases|(r\/[0-9a-f]{10}\/)?assets|api\/v[\d.]+\/(send|vendor))\/[\w./-]*\n|http:\/\/localhost:\d+\/(secret|use-cases|(r\/[0-9a-f]{10}\/)?assets|api\/v[\d.]+\/(send|vendor))\/[\w./-]*$|https:\/\/api\.send\.sgit\.ai\/v[\d.]+\/(send|vendor)\/[\w./-]*$)/, 'only plain requests for our own files and the pinned release')
        }
    })
    test('"turn off your internet": with the page open and no network, it makes, saves and opens a picture, of both kinds, on the same page and on another', async () => {
        const a = await visitor(), b = await visitor()
        for (const v of [a, b]) {
            await v.page.goto(base); await on(v.page, 'open'); if (!AWAY) assert.match(await v.page.innerText('.sealed'), /when this page is open, turn off your internet\. It still makes and opens pictures/)
            await v.page.waitForSelector('.art-grid label', { state: 'attached' }); await v.page.waitForFunction(() => self.jsQR); await v.context.setOffline(true); v.sent.length = 0
        }
        assert.equal(await a.context.newPage().then(p => p.goto(base).then(() => 'loads', () => 'does not load')), 'does not load', 'the network is really off'); a.sent.length = 0; a.faults.length = 0
        await a.page.click(TO_MAKE)
        for (const qr of AWAY ? [false] : [false, true]) {
            await on(a.page, 'make'); await oldLock(a.page); if (AWAY) assert.ok(await a.page.isHidden('#art-picker')); else if (qr) { await more(a.page); await a.page.getByLabel('QR code', { exact: true }).check() } else { await on(a.page, 'art-picker'); await a.page.getByLabel('Monarch', { exact: true }).check() }
            await a.page.fill('#secret', 'tulip-ladder-42'); const words = await a.page.inputValue('#words'); const png = await save(a.page); await a.page.click('#told')
            await choose(b.page, png); await unlock(b.page, words, 'tulip-ladder-42'); await comeBack(b.page)
            await choose(a.page, png); await unlock(a.page, words, 'tulip-ladder-42'); await comeBack(a.page); await a.page.click(TO_MAKE)
        }
        for (const v of [a, b]) { assert.deepEqual(v.sent, [], 'it did not even try'); assert.deepEqual(v.faults, []) }
    })
    test('the picture is asked for by a phone: choosing is the big button, and it opens the file chooser', async () => {
        const a = await visitor(), { png, words } = await makePicture(a.page), { page } = await visitor({ isMobile: true, hasTouch: true })
        await page.goto(base); assert.match(await page.innerText('#open'), /Open the picture so that you see it alone, and save it or take a screenshot\. Choose that here/); assert.doesNotMatch(await page.innerText('#open'), /Ctrl/)
        const b = await page.locator('#choose').boundingBox(); assert.ok(b.height >= 60 && b.width > 280 && b.y + b.height < 480, JSON.stringify(b))
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.tap('#choose')]); assert.ok(!chooser.isMultiple())
        await chooser.setFiles({ name: 'x.png', mimeType: 'image/png', buffer: png }); await unlock(page, words, 'tulip-ladder-42')
    })
    test('another kind of code needs one module: every kind is tried', async () => {
        const v = await visitor(), { page } = v, index = await readFile(path.join(ASSETS, 'kinds/index.mjs'), 'utf8')
        // a pretend kind: one square for every four bits
        await v.context.route('**/kinds/dots.mjs', r => r.fulfill({ contentType: 'text/javascript', body: `const N = 40, S = 20
            export default { id: 'dots', name: 'Dots', shape: 'plain', draw(ctx, bytes, box) { [bytes.length, ...bytes].flatMap(b => [b >> 4, b & 15]).forEach((n, i) => { ctx.fillStyle = 'rgb(' + [n * 16, 90, 200] + ')'; ctx.fillRect(box.x + i % N * S, box.y + Math.floor(i / N) * S, S, S) }) },
            read(p) { const d = p.pixels(Infinity), at = i => { const x = 72 + i % N * S + 10, y = 646 + Math.floor(i / N) * S + 10, k = (y * d.width + x) * 4; return d.data[k + 2] === 200 ? d.data[k] >> 4 : -1 }, b = i => at(2 * i) << 4 | at(2 * i + 1); if (d.width !== 1080 || at(0) < 0) return []; return [Uint8Array.from({ length: b(0) }, (_, i) => b(i + 1))] } }` }))
        await v.context.route('**/kinds/index.mjs', r => r.fulfill({ contentType: 'text/javascript', body: index.replace("import qr from './qr.mjs'", "import qr from './qr.mjs'; import dots from './dots.mjs'").replace('KINDS = [drawn, strip, qr]', 'KINDS = [dots, drawn, strip, qr]') }))
        const { png, words } = await makePicture(page), old = await visitor(), was = await makePicture(old.page)
        await old.page.goto('about:blank'); await old.page.goto(base); await choose(old.page, png); await old.page.waitForSelector('#open-error p')        // it is neither of ours
        await page.click('#told'); await page.goto(base); await choose(page, png); await unlock(page, words, 'tulip-ladder-42')
        await page.goto(base); await choose(page, was.png); await unlock(page, was.words, 'tulip-ladder-42')
    })
    test('a picture that was made before v0.1.17, with the words Trial version on it, still opens, and its code is the same', async () => {
        const card = await readFile(path.join(ROOT, 'website/assets/secret/card.mjs'), 'utf8'), mark = "    // Large enough to read in a chat", v = await visitor(); assert.ok(card.includes(mark) && !/Trial/.test(card))
        const before = card.replace(mark, "    write('Trial version', 80, '#fff', WIDTH - PAD - wide('Trial version', 30))\n" + mark)
        await v.context.route('**/secret/card.mjs', r => r.fulfill({ contentType: 'text/javascript', body: before })); await v.context.route('**/secret/card.mjs?now', r => r.fulfill({ contentType: 'text/javascript', body: card }))
        const same = await (async () => { await sender(v.page); return v.page.evaluate(async () => {
            const { KINDS } = await import('/assets/secret/kinds/index.mjs'), bytes = Uint8Array.from({ length: 120 }, (_, i) => i * 7), out = []
            for (const kind of KINDS.slice(1)) { const [a, b] = await Promise.all(['', '?now'].map(async q => { const c = document.createElement('canvas'); await (await import('/assets/secret/card.mjs' + q)).drawCard(c, { title: 'A secret for you', address: 'https://send.sgit.ai/secret/', until: 'x', locked: true, bytes, kind }); return [0, 120].map(y => c.getContext('2d').getImageData(0, y, 1080, y ? 1230 : 120).data.join()) })); out.push([a[0] === b[0], a[1] === b[1]]) }
            return out }) })(); assert.deepEqual(same, [[false, true], [false, true]], 'only the line at the top is another')
        const { png, words } = await makePicture(v.page, AWAY ? {} : { strip: true }), { page } = await visitor(); await page.goto(base); await choose(page, png); await unlock(page, words, 'tulip-ladder-42')
    })
    test('a browser that changes pictures makes nothing', async () => {
        const v = await visitor(); await v.context.addInitScript(() => { const f = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function (...a) { const got = f.apply(this, a); got.data.fill(90, got.data.length >> 2, got.data.length >> 1); return got } })
        await sender(v.page); await v.page.fill('#secret', 'x'); await v.page.waitForSelector('#make-error:not([hidden])'); await live(v.page, 'error'); await v.page.click('#save-picture'); await v.page.waitForTimeout(1500); await live(v.page, 'error')
        assert.match(await v.page.innerText('#make-error'), /changes pictures[\s\S]*Nothing was made/); assert.ok(await v.page.isVisible('#make')); assert.equal(await v.page.inputValue('#message'), '')
    })
    test('the sender chooses the kind: a drawing at the start, quietly, and again after each secret', { skip: AWAY && 'that page has decided' }, async () => {
        const { page } = await visitor(); await sender(page); assert.equal(await page.innerText('#choices-now'), 'Plain, 7 days'); assert.ok(await page.isHidden('#kinds'))
        await more(page); assert.deepEqual(await page.locator('#kinds label').allInnerTexts(), ['Drawing', 'Plain colour code', 'QR code']); await page.getByLabel('QR code', { exact: true }).check(); assert.equal(await page.innerText('#choices-now'), 'Plain, 7 days, QR code')
        await page.waitForFunction(() => /^An example, with no message in it: [\s\S]*has a QR code and no drawing/.test(document.getElementById('card').alt), null, { timeout: WAIT }); await page.fill('#secret', 'x'); await live(page); assert.match(await page.getAttribute('#card', 'alt'), /^The picture to send: [\s\S]*has a QR code and no drawing/); await page.click('#save-picture'); await on(page, 'say')
        await page.click('#told'); await page.click('#again'); assert.equal(await page.innerText('#choices-now'), 'Plain, 7 days')
        await page.fill('#secret', 'x'); await live(page); assert.match(await page.getAttribute('#card', 'alt'), /The ring is the message/)
    })
    test('the end date on the card is a day that is safe everywhere, and the same in every browser, whatever it calls its time zone', async () => {
        const cards = []
        for (const [timezoneId, locale] of [['Europe/London', 'en-GB'], ['Asia/Kolkata', 'hi-IN'], ['America/Los_Angeles', 'en-US']]) for (const at of [Date.UTC(2026, 11, 22, 18, 15), Date.UTC(2026, 6, 24, 23, 45)]) {
            const { context, page } = await visitor({ at, timezoneId, locale })
            await context.addInitScript(() => {                    // a browser with other names for all of it, on the card only
                const D = Intl.DateTimeFormat; Intl.DateTimeFormat = function (...a) { const f = new D(...a); return { format: d => f.format(d) + ' GMT+0' } }
                const t = CanvasRenderingContext2D.prototype.fillText; window.said = []; CanvasRenderingContext2D.prototype.fillText = function (x, ...a) { window.said.push(x); return t.call(this, x, ...a) }
            })
            await sender(page); await live(page, 'example'); await page.evaluate(() => { window.said = [] }); await page.fill('#secret', 'x'); await live(page); const card = (await page.evaluate(() => window.said)).filter(x => x.startsWith('Our page opens it until')).join(); cards.push(card)
            assert.equal(await page.textContent('#send-until'), card.replace('opens it until', 'opens this picture until').replace(' Beta.', ''), 'the page names the day of the card, one day for both (Issues__Send #749)')
        }
        assert.deepEqual(cards, Array(3).fill(['Our page opens it until 28 December 2026. Beta.', 'Our page opens it until 30 July 2026. Beta.']).flat())
    })
    test('that day has ended everywhere before the picture does, and is never before the day it was made', async () => {
        const { untilLine } = await import(path.join(ASSETS, 'carry.mjs')), hour = 3600000
        for (let h = 0; h < 24 * 40; h++) for (const days of [7, 30]) {
            const now = Date.UTC(2026, 11, 1) + h * hour, end = now + days * DAY, day = Date.parse(untilLine(new Date(end), now).replace('Our page opens it until ', '') + ' UTC')
            assert.ok(day + DAY + 12 * hour <= end && day >= now, untilLine(new Date(end), now)); assert.ok(end - day < 3 * DAY)
        }
        assert.match(untilLine(new Date(DAY + 900000), 0), /^Open it the same day\. It ends 24 hours after it was made\.$/); assert.equal(untilLine(null), 'It has no end date')
    })
    test('the strip is drawn at its final size, on whole pixels, inside its place', async () => {
        const { page } = await visitor(); await page.goto(base)
        const r = await page.evaluate(async () => {
            const { drawCard } = await import('/assets/secret/card.mjs'), { drawStrip } = await import('/assets/secret/strip.mjs'), { KINDS } = await import('/assets/secret/kinds/index.mjs'), { loadPicture } = await import('/assets/secret/picture.mjs'), bad = [], cells = []
            for (let n = 50; n <= 320; n += 3) {                       // every size that a secret can have
                const bytes = crypto.getRandomValues(new Uint8Array(n)), c = document.createElement('canvas'); let box
                await drawCard(c, { title: 'x', address: 'x', until: 'x', locked: true, bytes, kind: { ...KINDS[1], draw: (ctx, b, at) => { box = at; return KINDS[1].draw(ctx, b, at) } } })
                let s; for (let aspect = 1.25; aspect <= 5; aspect += .25) { let t; try { t = drawStrip(bytes, { width: box.width, aspect }) } catch { continue } if (t.height <= box.height && !(s?.cell >= t.cell)) s = t }
                const k = c.getContext('2d'), x = box.x + Math.round((box.width - s.width) / 2), y = Math.round(box.y + (box.height - s.height) / 2), got = k.getImageData(x, y, s.width, s.height).data
                if (s.height > box.height || x < 0 || y + s.height > 1350 || !got.every((v, i) => v === s.data[i])) bad.push(n)
                cells.push(s.cell)
            }
            return { bad, least: Math.min(...cells) }
        })
        assert.deepEqual(r.bad, []); assert.ok(r.least >= 9, 'pixels in a cell: ' + r.least)
    })
    test('strip.mjs is the copy that kinds/strip.mjs names', async () => {
        const sum = createHash('sha256').update(await readFile(path.join(ASSETS, 'strip.mjs'))).digest('hex'); assert.ok((await readFile(path.join(ASSETS, 'kinds/strip.mjs'), 'utf8')).includes(sum))
    })
    test('the copy of jsQR is the one that its README names', async () => {
        const dir = path.join(WWW, 'assets/secret/vendor/jsqr/1.4.0'), sum = createHash('sha256').update(await readFile(path.join(ASSETS, 'vendor/jsqr/1.4.0/jsQR.js'))).digest('hex')
        assert.ok((await readFile(path.join(dir, 'README.md'), 'utf8')).includes(sum)); assert.match(await readFile(path.join(dir, 'LICENSE'), 'utf8'), /Apache License/)
    })
    test('a secret that is not finished is not lost by a drop', async () => {
        const { page } = await visitor(), { png, words } = await makePicture(page)
        await drop(page, { data: png }); assert.match(await page.innerText('#notice'), /still sharing a secret/); assert.ok(await page.isVisible('#say')); assert.equal(await page.textContent('#say-words'), words)
        await page.click('#back-link'); await on(page, 'make'); assert.ok(await page.isHidden('#notice')); await drop(page, { data: png }); assert.match(await page.innerText('#notice'), /still sharing a secret/); await page.click('#to-say'); assert.equal(await page.textContent('#say-words'), words)
        await page.click('#told'); await page.click('#again'); await page.fill('#secret', 'half'); await drop(page, { data: png }); assert.equal(await page.inputValue('#secret'), 'half')
        await page.fill('#secret', ''); await drop(page, { data: png }); await on(page, 'ask')
    })
    test('on a phone the main button copies, and beside it is one that shares the picture, with the plain message', async () => {
        const v = await visitor({ isMobile: true, hasTouch: true }), { page } = v
        await v.context.addInitScript(() => { navigator.canShare = d => d.files?.every(f => f.type === 'image/png'); navigator.share = async d => { if (window.stop1) throw new DOMException('x', 'AbortError'); if (window.late) { window.late = false; throw new DOMException('x', 'NotAllowedError') } window.shared = { text: d.text, url: d.url, title: d.title, n: d.files.length, name: d.files[0].name, b64: btoa(Array.from(new Uint8Array(await d.files[0].arrayBuffer()), c => String.fromCharCode(c)).join('')) } } })
        await sender(page); await page.fill('#secret', 'tulip-ladder-42'); const words = await page.inputValue('#words'), second = id => page.locator(id).evaluate(b => b.classList.contains('second')); assert.deepEqual([await second('#copy-picture'), await second('#share-picture'), await second('#save-picture')], [true, false, true], 'one large button: to share, where the phone can (#1324)')
        await page.evaluate(() => { window.stop1 = true }); await page.tap('#share-picture'); await page.getByText('Nothing was shared.').waitFor(); assert.ok(await page.isVisible('#make')); await page.evaluate(() => { window.stop1 = false; window.late = true })
        await page.tap('#share-picture'); await page.getByText('The picture is ready now. Press Share once more.').waitFor(); const png = await page.evaluate(async () => { const i = document.getElementById('card'), c = document.createElement('canvas'); c.width = 1200; c.height = 1500; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL() })
        await page.tap('#share-picture'); await on(page, 'say'); assert.equal(await page.innerText('#say-status'), 'Picture shared.'); assert.equal(await page.textContent('#say-words'), words)
        const got = await page.evaluate(() => window.shared); assert.deepEqual([got.n, got.name, got.url, got.title], [1, 'send-picture.png', undefined, undefined])
        assert.equal(await page.evaluate(async b64 => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), c = document.createElement('canvas'); c.width = 1200; c.height = 1500; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL() }, got.b64), png, 'what was shared is what stood on the page')
        assert.ok(got.text.includes(PAGE) && !/#|tulip|s\.E/.test(got.text) && !got.text.includes(words)); await clean(v, 'tulip-ladder-42', words)
    })
    test('the check for leaks does notice one', async () => {
        const v = await visitor({ refuses: /\/x\?secret/ }); await v.page.goto(base)
        await fetch(base + '?x=' + encodeURIComponent(PHRASE), { headers: { 'user-agent': await v.page.evaluate(() => navigator.userAgent) } })
        assert.ok(v.sent.some(s => leaks(s, PHRASE)))
        const r = await v.page.evaluate(() => Promise.all([fetch('/x?secret').then(() => 'sent', () => 'refused'), new Promise(ok => { try { document.body.innerHTML = 'x'; ok('changed') } catch { ok('refused') } })]))
        assert.deepEqual(r, ['refused', 'refused'], 'the policy of the page refuses requests and innerHTML')
    })
    test('the picture is copied, the message is plain and never has the words, and the step with the words has neither the picture nor the secret', async () => {
        const v = await visitor(), { page } = v; await sender(page); await page.fill('#secret', 'tulip-ladder-42'); const words = await page.inputValue('#words'); assert.ok(await page.isHidden('#share-picture'))
        await alone(async () => {
            await live(page); await page.click('#message-box summary'); await page.click('#copy-message'); await page.getByText('Message copied.').waitFor()
            const text = await page.evaluate(() => navigator.clipboard.readText())
            assert.ok(text.includes(PAGE)); assert.doesNotMatch(text, /#|s\.E|tulip-ladder/); assert.ok(!text.includes(words))
            const all = await page.evaluate(() => document.documentElement.outerHTML) + await body(page); assert.doesNotMatch(all, /s\.E[\w-]{10}|#s\./, 'no link with the secret anywhere, and no text before it is asked for')
            await page.click('#copy-picture'); await on(page, 'say'); assert.equal(await page.innerText('#say-status'), 'Picture copied. Paste it in the chat.')
            const got = await clipboard(page); const o = await visitor(); await o.page.goto(base); await choose(o.page, got); await unlock(o.page, words, 'tulip-ladder-42')
        })
        assert.ok(await page.isHidden('#card')); assert.equal(await page.textContent('#say-words'), words); assert.ok(!(await body(page)).includes('tulip-ladder')); await page.click('#told')
        assert.ok(!(await body(page)).includes(words)); assert.equal(await page.getAttribute('#card', 'src'), null)
    })
    test('the code holds the text form and no link, and the card says only what the template says', { skip: AWAY && 'that page has decided for a drawing and the plain template' }, async () => {
        const { page } = await visitor(); await page.addInitScript(() => { const f = CanvasRenderingContext2D.prototype.fillText; window.said = []; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.said.push(t); return f.call(this, t, ...a) } })
        for (const gmail of [false, true]) {
            const { png, words } = await makePicture(page, { gmail, qr: true }), said = (await page.evaluate(() => window.said)).join(' ').split('Example').at(-1)          // after the last example comes the picture itself
            const code = await page.evaluate(async b64 => { const p = await (await import('/assets/secret/picture.mjs')).loadPicture(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), i = p.pixels(1600); return self.jsQR(i.data, i.width, i.height).data }, png.toString('base64'))
            assert.match(code, /^s\.[\w-]+$/); assert.match(said, /Not sure who sent you this\? Call them first\. 1\. Save this picture\. 2\. Open  send\.sgit\.ai\/open\/ 3\. Choose it there\. 4\. Type the words\..* Our page opens it until \d+ \w+ \d{4}/); assert.doesNotMatch(said, /trial|beta/i); assert.equal(/Gmail/.test(said), gmail); assert.ok(!said.includes('tulip') && !said.includes(words.split(' ').slice(0, 3).join(' ')))
        }
    })
    test('two halves (#522): the data and the key as two pictures, with no words; one alone opens nothing, both open it, in any order', async () => {
        const a = await visitor(), text = 'The made-up door code is 4071.'
        await sender(a.page); await a.page.fill('#secret', text); await a.page.click('#to-pair'); await on(a.page, 'pair')
        await a.page.waitForSelector('#save-key:not([disabled])', { timeout: WAIT })
        const mark = (await a.page.textContent('#pair-status')).match(/^Pair ([a-z0-9]{4}):/)?.[1]; assert.ok(mark, await a.page.textContent('#pair-status'))
        const halves = {}
        for (const half of ['part', 'key']) { const [d] = await Promise.all([a.page.waitForEvent('download'), a.page.click(`#save-${half}`)]); assert.equal(d.suggestedFilename(), `send-${half === 'part' ? 'data' : 'key'}-${mark}.png`); halves[half] = await readFile(await d.path()) }
        assert.match(await a.page.textContent('#pair-status'), /another way than the data/)
        const alt = { part: await a.page.getAttribute('#pair-part', 'alt'), key: await a.page.getAttribute('#pair-key', 'alt') }
        for (const half of ['part', 'key']) assert.match(alt[half], /Open both pictures at send\.sgit\.ai\/open\//, half)
        assert.match(alt.key, / is the key\./); assert.doesNotMatch(alt.key, / is the message\./)
        const ground = await a.page.evaluate(() => ['part', 'key'].map(h => { const i = document.getElementById(`pair-${h}`), c = document.createElement('canvas'); c.width = 40; c.height = 50; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 40, 50); const [r, g, b] = x.getImageData(20, 2, 1, 1).data; return r + g + b }))
        assert.ok(Math.abs(ground[0] - ground[1]) > 200, 'the data and the key in other colours: ' + ground)          // one has a dark ground, the other a light one
        for (const [first, second] of [['key', 'part'], ['part', 'key']]) {
            const b = (await visitor()).page; await b.goto(base); await on(b, 'open')
            await choose(b, halves[first]); await b.waitForFunction(m => document.getElementById('open-status').textContent.includes(`pair ${m}`), mark, { timeout: WAIT })
            assert.ok(!(await b.textContent('body')).includes(text), 'one half opened something')
            assert.match(await b.textContent('#open-status'), new RegExp(`Choose the picture with the ${first === 'key' ? 'data' : 'key'} now`))
            await choose(b, halves[second]); await on(b, OPEN_STEP); await b.waitForFunction(t => document.getElementById('read-text').textContent === t, text, { timeout: WAIT })
            assert.equal(await b.textContent('#read-open'), 'Anyone else who has both pictures can read it too.'); assert.match(await b.textContent('#read-until'), /these two pictures[\s\S]*has both\./)
        }
        const c = (await visitor()).page, onSecret = c.waitForURL('**/secret/', { timeout: WAIT })          // on /open/ a secret to read is never opened: it goes to /secret/ with its mark (security round 174)
        await c.goto(new URL('/open/', base).href); await c.setInputFiles('#open-picture', { name: 'data.png', mimeType: 'image/png', buffer: halves.part })
        await c.waitForFunction(m => document.getElementById('progress')?.textContent.includes(`pair ${m}`), mark, { timeout: WAIT }); assert.equal(await c.textContent('#pair-next'), 'Choose the picture with the key')
        await c.setInputFiles('#open-picture', { name: 'key.png', mimeType: 'image/png', buffer: halves.key }); await onSecret
        await on(c, OPEN_STEP); await c.waitForFunction(t => document.getElementById('read-text').textContent === t, text, { timeout: WAIT })
        await a.page.click('#pair-done'); await on(a.page, 'done'); assert.match(await a.page.textContent('#done-kept'), new RegExp(`pair ${mark}`))
        assert.equal(a.kept.length, 0, 'nothing kept: ' + a.kept.join()); assert.deepEqual([...a.hosts].filter(h => !base.startsWith(h) && !h.startsWith('blob:') && h !== 'null'), [])
    })
})
describe('drawings: to choose from', { concurrency: 2, skip: skip('drawings') }, () => {
    test('they come with the page, only a sender sees them, each in each colour makes a picture of its own that opens, and a plain code has none', async () => {
        const v = await visitor(), { page } = v
        await page.goto(base); await on(page, 'open'); await page.waitForSelector('.art-grid label', { state: 'attached' }); assert.ok(await page.isHidden('#art-picker')); await page.click(TO_MAKE); await on(page, 'art-picker')
        const names = (await page.locator('.art-grid label').allInnerTexts()).map(s => s.trim()); assert.deepEqual(names, DRAWINGS.map(d => d.name))
        await more(page); for (const kind of ['QR code', 'Plain colour code']) { await page.getByLabel(kind, { exact: true }).check(); assert.ok(await page.isHidden('#art-picker')) } await page.getByLabel('Drawing', { exact: true }).check(); assert.ok(await page.isVisible('#art-picker'))
        const made = new Set()
        for (const name of names) for (const mood of [0, 1, 2]) {
            await page.getByLabel(name, { exact: true }).check(); await page.locator('#art-picker [name=mood]').nth(mood).check(); const text = `tulip-${name}-${mood}`
            await page.fill('#secret', text); await oldLock(page, false); await live(page)
            const a = await visitor(); made.add(await page.evaluate(() => { const c = document.createElement('canvas'), k = c.getContext('2d'); k.drawImage(document.getElementById('card'), -560, -700); return btoa(String.fromCharCode(...k.getImageData(0, 0, 60, 60).data)) })); const png = await save(page)
            await a.page.goto(base); await choose(a.page, png); await unlock(a.page, '', text); await a.context.close()
            await page.click('#open-done'); await page.click('#again'); await on(page, 'make')
        }
        assert.equal(made.size, 3 * DRAWINGS.length); await clean(v)
    })
    test('after the picture is taken, a Gmail password reminds the sender to tell the address, with the words and without them; a plain secret says nothing more (#749, item 6)', async () => {
        const { page } = await visitor(), TELL = 'Tell them the email address of the account too. Not in the chat with the picture.'
        for (const [more, step, other] of [[{ gmail: true }, 'say', 'send'], [{ gmail: true, off: true }, 'send', 'say'], [{}, 'say', 'send']]) {
            await makePicture(page, more)
            if (more.gmail) assert.equal(await page.innerText(`#${step}-tell`), TELL, step); else assert.ok(await page.isHidden(`#${step}-tell`), 'plain')
            assert.ok(await page.isHidden(`#${other}-tell`), other)
        }
    })
    test('the card says the words of the template, how to open it, until when, and whom to call; somebody who cannot see it hears the same', async () => {
        const { page } = await visitor(); await page.addInitScript(() => { const f = CanvasRenderingContext2D.prototype.fillText; window.said = []; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.said.push(t); return f.call(this, t, ...a) } })
        for (const [more, want] of [[{ gmail: true }, [/A Gmail password for you/, /It asks for the words\. The sender has them/]], [{ off: true }, [/A secret for you/, /Whoever has this can read it/]]]) {
            const { words } = await makePicture(page, more), said = (await page.evaluate(() => window.said)).join(' '), alt = await page.getAttribute('#card', 'alt')
            for (const text of [said, alt]) { for (const w of [...want, /Save this picture, then open it at send\.sgit\.ai\/open\//, /Not sure who sent you this\? Call them first/, /Our page opens it until \d+ \w+ \d{4}\. Beta\./, /The ring is the message\. Start behind the planet, go clockwise, inside to outside/]) assert.match(text, w); assert.ok(!text.includes('tulip') && !(words && text.includes(words.split(' ').slice(0, 3).join(' ')))) }
        }
    })
})

describe('refusing: what is wrong with a picture, and what to do next', { concurrency: 6, skip: skip('refusing') }, () => {
    for (const [kind, k] of Object.entries(KINDS)) test(`${kind}: every problem with a picture says what it is and what to do next`, async () => {
        const v = await visitor(), { page } = v, { png } = await makePicture(page, k)
        await page.goto('about:blank'); await page.goto(base)
        const blank = await change(page, png, { width: 600, height: 600, x: 700, w: 10, also: 'chat' }), hole = await change(page, png, { also: 'hole' }), small = await change(page, png, { w: k.strip ? 40 : 80 })
        const other = Buffer.from(await page.evaluate(async ({ n, d }) => { const c = document.createElement('canvas'); c.width = c.height = n * 8 + 64; const k = c.getContext('2d'); k.fillStyle = '#fff'; k.fillRect(0, 0, 999, 999); k.fillStyle = '#000'; for (const [r, q] of d) k.fillRect(32 + q * 8, 32 + r * 8, 8, 8); return c.toDataURL().split(',')[1] }, (() => { const m = modules('https://example.com/#menu'), d = []; for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.dark(r, c)) d.push([r, c]); return { n: m.size, d } })()), 'base64')
        const huge = Buffer.from(png); huge.writeUInt32BE(20000, 16); huge.writeUInt32BE(20000, 20)
        const cases = [
            [[{ data: blank }], /no secret in this picture that we can find[\s\S]*ask the sender to send it again/], [[{ data: hole }], /could not read it[\s\S]*Open the picture large in your chat/], [[{ data: small }], /very small[\s\S]*Open it large in your chat/],
            [[{ data: other }], /not one of ours/], [[{ data: Buffer.from('%PDF-1.7 hello'), name: 'a.pdf', type: 'application/pdf' }], /not a picture[\s\S]*Choose the picture that you got/], [[{ data: Buffer.alloc(0), name: 'folder', type: '' }], /not a picture/],
            [[{ data: Buffer.from('hello, not a png') }], /cannot read this kind[\s\S]*Take a screenshot/], [[{ data: png.subarray(0, 900) }], /not complete[\s\S]*Save it from the chat again/], [[{ data: png.subarray(0, 18) }], /not complete/],
            [[{ data: huge }], /too large[\s\S]*Take a screenshot/], [[{ zeros: 41 * 1024 * 1024 }], /too large/], [[{ data: png }, { data: png }], /more than one[\s\S]*one at a time/], [[], /no picture in that/],
        ]
        for (const [files, want] of cases) {
            await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await drop(page, ...files); await page.waitForSelector('#open-error p')
            const text = await page.innerText('#open-error'); assert.match(text, want); assert.match(text, /Nothing was opened/)
            const b = await page.locator('#choose').boundingBox(); assert.ok(b.y > 0 && b.y + b.height < 844, 'the next step is in view')
        }
        await drop(page, { data: png }); await on(page, 'ask')                       // and after a problem, a good one opens
        assert.deepEqual(v.kept, []); assert.deepEqual(v.faults, [])
    })
    for (const [kind, k] of Object.entries(KINDS)) test(`${kind}: a large photo-sized picture is read, and made smaller first`, async () => {
        const { page } = await visitor(), { png } = await makePicture(page, { text: 'y'.repeat(LIMIT), ...k }); await page.goto('about:blank'); await page.goto(base)
        const big = await change(page, png, { width: 6000, height: 8000, x: 900, y: 1200, w: 4200, type: 'image/jpeg', q: .8, ground: '#777' })
        // how much work it is: the pixels that the readers get. All 48 million at once would make a phone stand still
        await page.evaluate(() => { window.looked = []; const f = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function (...a) { const i = f.apply(this, a); window.looked.push([i.width, i.height]); return i } })
        await choose(page, big, 'photo.jpg', 'image/jpeg'); await on(page, 'ask')
        const looked = await page.evaluate(() => window.looked), million = looked.reduce((n, [w, h]) => n + w * h, 0) / 1e6
        assert.ok(looked.length); assert.deepEqual(looked[0], [1500, 2000], 'the first look is at a small copy')
        assert.ok(looked.every(([w, h]) => Math.max(w, h) <= 4096)); assert.ok(million < 32, `${million} million pixels in ${looked.length} looks`)
    })
    test('a picture that ended, was changed or needs something else is refused like a link', async () => {
        const at = Date.UTC(2026, 11, 22, 14, 0), a = await visitor({ at }), { png, words } = await makePicture(a.page), late = await visitor({ at: at + 7 * DAY })
        await late.page.goto(base); await choose(late.page, png); await on(late.page, 'ended'); assert.match(await late.page.innerText('#ended'), /Tuesday 29 December, 14:00/)
        const { page } = await visitor(), b = await seal({ text: 'x', passphrase: PHRASE, endsAt: null }), draw = async change => {
            const c = b.slice(); change(c); c.set(checksum(c.subarray(0, -2)), c.length - 2)
            return Buffer.from(await page.evaluate(async list => { const { drawCard } = await import('/assets/secret/card.mjs'), { KINDS } = await import('/assets/secret/kinds/index.mjs'), c = document.createElement('canvas'); await drawCard(c, { title: 'x', address: 'x', until: 'x', locked: true, bytes: Uint8Array.from(list), kind: KINDS[1] }); return c.toDataURL().split(',')[1] }, [...c]), 'base64')
        }
        await page.goto(base)
        for (const [change, id, say] of [[b => { b[0] = 0x22 }, 'unknown', /another version/], [b => { b[4] = 1 }, 'unknown', /how often/]]) { await choose(page, await draw(change)); await on(page, id); assert.match(await page.innerText('#' + id), say) }
        await choose(page, await draw(b => { b[30] ^= 1 })); await on(page, 'ask'); await page.fill('#phrase', PHRASE); await page.click('#ask-button'); await page.waitForSelector('#ask-error:not([hidden])'); assert.match(await page.innerText('#ask-error'), /did not open[\s\S]*ask for a new picture/)
        assert.ok(words)
    })
    test('two different secrets in one picture: it says so, and opens neither. The same one twice opens', { skip: AWAY && 'it needs a QR code, and that page has decided for a drawing' }, async () => {
        const { page } = await visitor(), one = await makePicture(page, { strip: true }), two = await makePicture(page, { qr: true, text: 'another' }), three = await makePicture(page, { text: 'a third' }), five = await makePicture(page, { strip: true, text: 'a fifth' }), four = await makePicture(page, { qr: true, text: 'a fourth' })
        await page.click('#told'); await page.goto(base)
        const pair = async (a, b, way) => Buffer.from(await page.evaluate(async ([a, b, way]) => { const c = document.createElement('canvas'), k = c.getContext('2d'), at = async x => createImageBitmap(new Blob([Uint8Array.from(atob(x), c => c.charCodeAt(0))])), [p, q] = [await at(a), await at(b)]; c.width = way === 'beside' ? 2200 : 1100; c.height = way === 'beside' ? 1370 : 2740; k.fillStyle = '#ddd'; k.fillRect(0, 0, 2200, 2740); k.drawImage(p, 10, 10, 1080, 1350); k.drawImage(q, way === 'beside' ? 1110 : 10, way === 'beside' ? 10 : 1380, 1080, 1350); return c.toDataURL().split(',')[1] }, [a.toString('base64'), b.toString('base64'), way]), 'base64')
        for (const way of ['beside', 'below']) for (const [name, a, b] of [['strip and QR', one, two], ['QR and strip', two, one], ['two strips', one, five], ['a drawing and a strip', three, one], ['a QR code and a drawing', two, three], ['two QR codes', two, four]]) {
            await choose(page, await pair(a.png, b.png, way)); await page.waitForSelector('#open-error p')
            assert.match(await page.innerText('#open-error'), /(two different secrets|more than one code) in this picture\. Nothing was opened\.[\s\S]*Tap one of the pictures first/, name + ' ' + way); assert.ok(await page.isHidden('#ask'))
            await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
        }
        await choose(page, await pair(one.png, one.png, 'below')); await unlock(page, one.words, 'tulip-ladder-42')
        const both = await page.evaluate(async list => { const { drawCard } = await import('/assets/secret/card.mjs'), { KINDS } = await import('/assets/secret/kinds/index.mjs'), out = []; for (const kind of KINDS.slice(1)) { const c = document.createElement('canvas'); await drawCard(c, { title: 'x', address: 'x', until: 'x', locked: true, bytes: Uint8Array.from(list), kind }); out.push(c.toDataURL().split(',')[1]) } return out }, [...await seal({ text: 'both kinds', passphrase: PHRASE, endsAt: null })])
        await page.goto(base); await choose(page, await pair(...both.map(x => Buffer.from(x, 'base64')), 'beside')); await unlock(page, PHRASE, 'both kinds')
    })
    test('a strip that is newer, or that takes too long, gets its own message', { skip: AWAY && 'that page makes no strip' }, async () => {
        const { page, context } = await visitor(), { png } = await makePicture(page, { strip: true }), strip = await readFile(path.join(ASSETS, 'strip.mjs'), 'utf8')
        assert.ok(strip.includes('export const VERSION = 1;')); const later = await visitor(); await later.context.route('**/assets/secret/strip.mjs', r => r.fulfill({ contentType: 'text/javascript', body: strip.replace('export const VERSION = 1;', 'export const VERSION = 2;').replace('milliseconds: 2000', 'milliseconds: 600000') }))
        const made = await makePicture(later.page, { strip: true }); await page.click('#told'); await page.goto(base); await choose(page, made.png); await page.waitForSelector('#open-error p'); assert.match(await page.innerText('#open-error'), /newer version of our page[\s\S]*Load this page again/)
        const slow = await visitor(); await slow.context.route('**/assets/secret/strip.mjs', r => r.fulfill({ contentType: 'text/javascript', body: strip.replace('milliseconds: 2000', 'milliseconds: -1') }))
        await slow.page.goto(base); await choose(slow.page, png); await slow.page.waitForSelector('#open-error p'); assert.match(await slow.page.innerText('#open-error'), /took too long[\s\S]*screenshot of only the card/)
        assert.ok(context)
    })
    test('out of time is what it says, also when the QR reader sees corners or a QR code, or another size is damaged', async () => {
        // The drawing on a card follows the random bytes of the secret, and about 1 in 6 has marks that look like two corners
        // of a QR code. Here the corners are drawn on purpose, so the picture is the same at every run and on every machine.
        const m = modules('https://example.com/#menu'), foreign = []; for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.dark(r, c)) foreign.push([r, c])
        const { page } = await visitor(), slow = await visitor(), strip = await readFile(path.join(ASSETS, 'strip.mjs'), 'utf8')
        await slow.context.route('**/assets/secret/strip.mjs', r => r.fulfill({ contentType: 'text/javascript', body: strip.replace('milliseconds: 2000', 'milliseconds: -1') }))
        await page.goto(base); await slow.page.goto(base)
        /** A card with a hole in its strip, and on a white band: so many corners, or a QR code that is not ours. */
        const card = async ({ corners = 0, dots = [], size = 1 }) => Buffer.from(await page.evaluate(async ({ corners, dots, size }) => {
            const { drawCard } = await import('/assets/secret/card.mjs'), { KINDS } = await import('/assets/secret/kinds/index.mjs'), c = document.createElement('canvas'), k = c.getContext('2d')
            await drawCard(c, { title: 'x', address: 'x', until: 'x', locked: true, bytes: Uint8Array.from({ length: 150 }, (_, i) => (i * 73 + i * i * 17 + 43) & 255), kind: KINDS[1] })
            k.fillStyle = '#fff'; k.fillRect(0, 100, 1080, 440); k.fillRect(1080 * .3, 1350 * .62, 1080 * .4, 1350 * .35)
            for (let i = 0; i < corners; i++) for (const [colour, inset] of [['#000', 0], ['#fff', 10], ['#000', 20]]) { k.fillStyle = colour; k.fillRect(60 + i * 200 + inset, 200 + inset, 70 - 2 * inset, 70 - 2 * inset) }
            k.fillStyle = '#000'; for (const [r, q] of dots) k.fillRect(300 + q * 8, 150 + r * 8, 8, 8)
            const out = document.createElement('canvas'); out.width = 1080 * size; out.height = 1350 * size; out.getContext('2d').drawImage(c, 0, 0, out.width, out.height); return out.toDataURL().split(',')[1]
        }, { corners, dots, size }), 'base64')
        for (const [name, what, patiently] of [['two corners', { corners: 2 }, /could not read it/], ['five corners', { corners: 5 }, /more than one code/], ['a QR code that is not ours', { dots: foreign }, /could not read it/]]) {
            const png = await card(what)
            for (const [p, want] of [[page, patiently], [slow.page, /took too long[\s\S]*screenshot of only the card/]]) {
                await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await choose(p, png); await p.waitForSelector('#open-error p'); assert.match(await p.innerText('#open-error'), want, name)
            }
        }
        // The strip is looked for at two sizes. Which of the two runs out of time makes no difference.
        const large = (await card({ size: 2 })).toString('base64'), codes = await page.evaluate(async b64 => {
            const { default: kind } = await import('/assets/secret/kinds/strip.mjs'), { LIMITS } = await import('/assets/secret/strip.mjs'), { loadPicture } = await import('/assets/secret/picture.mjs')
            const picture = await loadPicture(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), out = []
            for (const turns of [[600000, 600000], [-1, 600000], [600000, -1]]) {
                Object.defineProperty(LIMITS, 'milliseconds', { configurable: true, get: () => turns.shift() })
                try { out.push((await kind.read(picture)).length) } catch (e) { out.push(e.code) }
                out.push(turns.length)
            }
            return out
        }, large)
        assert.deepEqual(codes, ['EDAMAGED', 0, 'ESLOW', 0, 'ESLOW', 0])
    })
})
describe('the page: what it says, refuses and forgets, and old links', { concurrency: 6, skip: skip('pages') }, () => {
    test('an old block of text and an old link open: typed, or pasted anywhere on the page', async () => {
        const v = await visitor(), { page } = v, { link, words } = await makeLink(page), block = `A sealed secret for you.\n1. Go to ${base}\n\n${link.split('#')[1]}`
        for (const text of [block + ' .\n', link]) {
            await page.goto('about:blank'); await page.goto(base); await page.click('#have-one'); await page.fill('#pasted', text); await page.click('#paste-form button'); await unlock(page, words, 'tulip-ladder-42')
            await alone(async () => { await page.goto(base); await on(page, 'open'); await page.evaluate(t => navigator.clipboard.writeText(t), text); await page.keyboard.press('Control+V'); await on(page, 'ask') }); await unlock(page, words, 'tulip-ladder-42')
        }
        await alone(async () => { await page.goto(base); await on(page, 'open'); await page.evaluate(() => navigator.clipboard.writeText('This is just some text. Nothing else.')); await page.keyboard.press('Control+V'); await page.getByText('There was no picture in that.').waitFor() })
        await clean(v, words, link.split('#')[1])
    })
    test('a changed type, date or byte does not open', async () => {
        const { page } = await visitor(), { link, words } = await makeLink(page, { text: 'x'.repeat(50) }), n = fromText(link).length
        const changes = { date: b => { b[2] += 1 }, salt: b => { b[6] ^= 1 }, iv: b => { b[25] ^= 1 }, text: b => { b[40] ^= 1 }, tag: b => { b[n - 5] ^= 1 } }
        for (const [what, change] of Object.entries(changes)) {
            await page.goto('about:blank'); await openLink(page, forge(link, change), words)
            await page.waitForSelector('#ask-error:not([hidden])')
            assert.match(await page.innerText('#ask-error'), /did not open/, what); assert.equal(await page.textContent('#read-text'), '')
        }
        await page.goto('about:blank'); await openLink(page, forge(link, b => { b[0] = 0x11 }))      // now it claims to need no passphrase
        await page.waitForSelector('#ask-error:not([hidden])'); assert.equal(await page.textContent('#read-text'), '')
        for (const cut of [link.slice(0, -4), link.slice(0, 60), link.replace(/#s\../, '#s.F'), base + '#something']) {
            await page.goto('about:blank'); await page.goto(cut); await on(page, 'paste')
            assert.equal(await page.innerText('#paste-title'), 'This is not complete')
        }
    })
    test('a wrong passphrase gives the message, never a secret, and can be tried again', async () => {
        const v = await visitor(), { page } = v, { link, words } = await makeLink(page)
        await page.goto('about:blank'); await openLink(page, link, words.replace(/\w+$/, 'nothing'))
        await page.waitForSelector('#ask-error:not([hidden])')
        assert.match(await page.innerText('#ask-error'), /^It did not open\. Check each word, and the order, with the sender/)
        assert.equal(await page.textContent('#read-text'), ''); assert.ok(await page.isHidden('#read'))
        assert.equal(await page.innerText('#ask-button'), 'Try again'); assert.equal(await page.evaluate(() => document.activeElement.id), 'phrase')
        await page.fill('#phrase', `  ${words.replace(' ', '   ')} `); await page.click('#ask-button'); await on(page, 'read')
        await clean(v, 'nothing', words)
    })
    test('the end date is respected, with a moved clock, for 1, 7 and 30 days', async () => {
        const start = Date.UTC(2026, 11, 22, 14, 0)
        await Promise.all([[1, '1 day'], [7, '7 days'], [30, '30 days']].map(async ([n, days]) => {
            const { link, words } = await makeLink(null, { days: n, now: start }), a = await visitor({ at: start }); const made = await makePicture(a.page, { days }), at = await visitor({ at: start + n * DAY }); await at.page.goto(base); await choose(at.page, made.png); await on(at.page, 'ended')
            const early = await visitor({ at: start + n * DAY - 60000 }); await openLink(early.page, link, words); await on(early.page, 'read')
            const late = await visitor({ at: start + n * DAY }); await late.page.goto(link); await on(late.page, 'ended')
            assert.ok(await late.page.isHidden('#ask'))
            const t = await late.page.innerText('#ended')
            if (n === 7) assert.match(t, /Tuesday 29 December, 14:00, your time/)
            assert.match(t, /Ask the person who sent it for a new one/)
            const open = await visitor({ at: start }); await open.page.goto(link); await on(open.page, 'ask')      // the date passes while the page is open
            await open.page.clock.setFixedTime(start + n * DAY); await open.page.fill('#phrase', words); await open.page.click('#ask-button'); await on(open.page, 'ended')
        }))
    })
    for (const lang of ['', '?lang=pt']) for (const [width, height] of [[390, 664], [320, 568]]) test(`on a phone of ${width} by ${height}${lang && ', in Portuguese'}: after typing, the button to share is in sight, with who can read it above it; after sharing, nobody is asked to send it again (#1324)`, async () => {
        const v = await visitor({ viewport: { width, height }, hasTouch: true, isMobile: true }), { page } = v; await v.context.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window.gave = { files: d.files.length, text: d.text } } })
        await page.goto(home + 'secret/share/' + lang); await on(page, 'make'); if (lang) await page.waitForFunction(() => /^Partilhar/.test(document.querySelector('#share-picture').textContent), null, { timeout: WAIT })
        await page.fill('#secret', 'tulip-ladder-42'); await live(page); await page.evaluate(() => scrollTo(0, 0))
        const [warn, share, copied, kept] = await page.evaluate(() => ['lock-off', 'share-picture', 'copy-picture', 'save-picture'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, high: r.height, second: e.classList.contains('second') } }))
        assert.ok(warn.top > 0 && warn.bottom <= share.top && share.bottom <= height, JSON.stringify([warn, share, height])); assert.equal(share.second, false); for (const b of [copied, kept]) assert.ok(b.second && b.top >= share.bottom && b.width < share.width && b.high >= 44, JSON.stringify(b))
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing is wider than the screen'); await noFault(page, `the sender on a phone ${width}${lang}`, ['wcag2a', 'wcag2aa'])
        await page.tap('#share-picture'); await on(page, 'send'); assert.equal((await page.evaluate(() => window.gave)).files, 1)
        const then = await page.innerText('#send'), shared = lang ? JSON.parse(await readFile(path.join(ROOT, 'website/lang/pt/secret-page.json'), 'utf8'))['Picture shared'] : 'Picture shared'; assert.ok(then.startsWith(shared), then); assert.match(then.slice(shared.length), lang ? /^\s+Chegou\?/ : /^\s+Did it arrive\?/); assert.doesNotMatch(then, /Now send it|can read it|Agora envia|pode lê-l/)
        assert.ok((await page.title()).startsWith(`${shared},`), await page.title())
        await page.click('#back-open'); await on(page, 'make'); assert.equal(await page.inputValue('#secret'), 'tulip-ladder-42', 'and back, to share it again')
    })
    test('no passphrase to choose (#522 e): the picture with its key from the start, security\'s sentence with the last day before the picture goes, and it opens with nothing more', async () => {
        const a = await visitor(), b = await visitor(); await a.page.goto(base); await on(a.page, 'open'); await a.page.click(TO_MAKE); await on(a.page, 'make')
        assert.equal(await a.page.locator('[role=switch], label[for=lock]').count(), 0, 'no switch'); assert.ok(await a.page.isHidden('#words')); assert.equal(await a.page.isChecked('#lock'), false)
        const says = /^Anyone who gets this picture, or a backup of it, can read it\. So can the chat or e-mail service, unless it is end-to-end encrypted\. Send it only to the right person\.$/, ends = /^Our page opens it until \d+ \w+ \d{4}\. Other tools can read it after that too\.$/
        { const [warn, take] = await a.page.evaluate(() => ['#lock-off', '#ways'].map(q => document.querySelector(q).getBoundingClientRect())); assert.ok(warn.bottom <= take.top, 'who can read it stands before the buttons that take the picture') }
        assert.match(await a.page.innerText('#lock-off'), says); const seven = await a.page.innerText('#until'); assert.match(seven, ends); await more(a.page); await a.page.getByLabel('30 days', { exact: true }).check(); assert.match(await a.page.innerText('#until'), ends); assert.notEqual(await a.page.innerText('#until'), seven, 'the day follows the choice')
        await a.page.getByLabel('1 day', { exact: true }).check(); assert.match(await a.page.innerText('#until'), /^Our page opens it until .+, your time\. Other tools/, 'a day: the moment, and not a day that is over'); await a.page.getByLabel('7 days', { exact: true }).check()
        await a.page.fill('#secret', 'tulip-ladder-42'); const png = await save(a.page)
        assert.equal(await a.page.innerText('#send-title'), 'Now send it to them'); assert.ok(await a.page.isHidden('#send-arrived')); assert.doesNotMatch(await a.page.innerText('#send'), /can read it/, 'who can read it was said before the picture went, and not twice (#1324)'); assert.ok(await a.page.isHidden('#say')); assert.equal(await a.page.locator('#lock-it').count(), 0)
        await b.page.goto(base); await choose(b.page, png); await on(b.page, 'read')
        assert.equal(await b.page.textContent('#read-text'), 'tulip-ladder-42'); assert.equal(await b.page.innerText('#read-open'), 'Anyone else who has this picture can read it too. So can the chat or e-mail service that carried it, unless the chat is end-to-end encrypted, and so can whoever has its backups.'); assert.ok(await b.page.isVisible('#read-open')); assert.doesNotMatch(await body(b.page), /service that carrie[sd] (the picture|it) keeps it encrypted, and cannot read it|They cannot read it/, 'an open picture: nothing says the chat cannot read it (#950)'); assert.ok(await b.page.isVisible('#given'))
        await b.page.click('#hide'); assert.equal(await b.page.textContent('#read-text'), 'Hidden'); assert.ok(!(await body(b.page)).includes('tulip')); await b.page.click('#hide'); assert.equal(await b.page.textContent('#read-text'), 'tulip-ladder-42')
        await clean(b, 'tulip-ladder-42', 's.E')
    })
    test('Hide takes the drawing away too: a screenshot after Hide opens nothing, on this page and on /open/', { skip: AWAY && 'once is enough' }, async () => {
        const a = await visitor(); const { png } = await makePicture(a.page, { off: true })
        const nothing = async shot => { const c = await visitor(); await c.page.goto(base); await on(c.page, 'open'); await choose(c.page, shot); await c.page.waitForTimeout(2500); assert.ok(await c.page.isHidden('#read'), 'the screenshot opened the secret'); assert.ok(!(await body(c.page)).includes('tulip-ladder-42')); await c.context.close() }
        const b = await visitor({ viewport: { width: 1280, height: 800 } }); await b.page.goto(base); await choose(b.page, png); await on(b.page, 'read'); await b.page.click('#hide'); assert.equal(await b.page.textContent('#read-text'), 'Hidden')
        await nothing(await b.page.screenshot()); await b.page.click('#hide'); assert.ok(await b.page.isVisible('#given'), 'Show brings it back')
        const o = await visitor({ viewport: { width: 1280, height: 800 } }); await o.context.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('no room') } })          // no note can be left: /open/ shows it itself
        await o.page.goto(home + 'open/'); await o.page.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: png }); await o.page.waitForSelector('#reveal', { timeout: WAIT }); await o.page.click('#reveal'); assert.equal(await o.page.textContent('#secret-text'), 'Hidden')
        await nothing(await o.page.screenshot()); for (const v of [a, b, o]) await v.context.close()
    })
    test('a secret that holds HTML is shown as text, and gets no link', async () => {
        const v = await visitor(), { page } = v, text = '<img src=x onerror="document.title=1"><a href="https://example.com">Go to Google</a> https://example.com <script>1</script>'
        const { link, words } = await makeLink(page, { text, gmail: true })
        await page.goto('about:blank'); await openLink(page, link, words); await on(page, 'read')
        assert.equal(await page.textContent('#read-text'), text)
        assert.equal(await page.locator('#read-text *').count(), 0)
        assert.equal(await page.getAttribute('#read-next-link', 'href'), '/secret/share/'); assert.deepEqual(await page.locator('#read a:not(#read-next-link)').evaluateAll(a => a.map(x => [x.href, x.rel])), [['https://mail.google.com/', 'noopener noreferrer'], ['https://myaccount.google.com/', 'noopener noreferrer']])
        await clean(v, text)
    })
    test('the longest text works, one more is refused, also counted in bytes', async () => {
        const { page } = await visitor(), { png, words } = await makePicture(page, { text: 'y'.repeat(LIMIT), gmail: true })
        await page.goto('about:blank'); await page.goto(base); await choose(page, png); await unlock(page, words, 'y'.repeat(LIMIT))
        for (const [text, by] of [['y'.repeat(LIMIT + 1), 1], ['é'.repeat(121), 2]]) {
            await page.goto('about:blank'); await sender(page); await page.fill('#secret', text); await live(page, 'long'); await page.click('#save-picture')
            assert.match(await page.innerText('#secret-error'), new RegExp(`This is ${by} bytes? too long\\. Make it shorter until the count is 240 or less`))
            assert.equal(await page.inputValue('#message'), ''); assert.equal(await page.inputValue('#secret'), text, 'nothing was cut')
        }
    })
    test('the form, the count, the error and the guide use one unit, and the count says when it does not fit (issue 265)', async () => {
        const { page } = await visitor(); await sender(page); assert.match(await page.innerText('#limit'), /^Up to 240 bytes[\s\S]*A plain letter takes 1\. A letter like é, or an emoji, takes more\./)
        for (const [text, count, over] of [['a'.repeat(240), '240 of 240 bytes'], ['é'.repeat(120), '240 of 240 bytes'], ['界'.repeat(80), '240 of 240 bytes'], ['é'.repeat(121), '242 of 240 bytes: 2 too many', '2 bytes'], ['界'.repeat(81), '243 of 240 bytes: 3 too many', '3 bytes'], ['a'.repeat(241), '241 of 240 bytes: 1 too many', '1 byte']]) {
            await page.fill('#secret', text); assert.equal(await page.innerText('#count'), count); if (!over) continue
            await page.click('#save-picture'); assert.ok((await page.innerText('#secret-error')).startsWith(`This is ${over} too long. `))
        }
        const guide = await readFile(path.join(WWW, 'secret/index.md'), 'utf8'); assert.match(guide, /at most 240 bytes/); for (const t of [guide, await page.innerText('#make')]) assert.doesNotMatch(t, /240 letters|\d+ letters/)
    })
    test('the page for agents: a script that knows only its names sends a made-up password, and another one opens it (issue 267)', async () => {
        const guide = await readFile(path.join(WWW, 'use/agents/picture/index.md'), 'utf8'), names = [...new Set([...guide.matchAll(/`#([\w-]+)`/g)].map(m => m[1]))]
        assert.deepEqual(names.sort(), ['ask', 'ask-button', 'ask-error', 'card', 'file', 'hide', 'make', 'make-error', 'open', 'open-error', 'phrase', 'read', 'read-text', 'save-picture', 'secret', 'secret-error', 'send'], 'the names that we promise. Is one of them new or gone? Then the steps and this list change too')
        const juno = await visitor(), a = juno.page, password = 'Harbour-Blue-42'; await a.goto(home + 'secret/share/')
        for (const n of names) assert.equal(await a.locator('#' + n).count(), 1, `#${n} is on /secret/ once`)
        await on(a, 'make'); assert.equal(await a.isChecked('#lock'), false, 'no words (#522 e)'); await a.fill('#secret', 'x'.repeat(241)); await a.click('#save-picture'); await on(a, 'secret-error')
        await a.fill('#secret', password); const png = await save(a); await on(a, 'send'); await clean(juno, password)
        const old = await visitor(); await sender(old.page); await old.page.fill('#secret', password); const words = await old.page.inputValue('#words'); const oldPng = await save(old.page); await on(old.page, 'say'); await clean(old, password, words)          // a picture as the pages before #522 e made it
        const reader = (await visitor()).page; await reader.goto(base); await on(reader, 'open'); await reader.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: png }); await on(reader, 'read'); assert.equal(await reader.textContent('#read-text'), password)
        const quill = await visitor(), b = quill.page; await b.goto(base); await on(b, 'open'); await b.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') }); await b.waitForSelector('#open-error p')
        await b.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: oldPng }); await on(b, 'ask'); await b.fill('#phrase', 'other words'); await b.click('#ask-button'); await on(b, 'ask-error')
        await b.fill('#phrase', words); await b.click('#ask-button'); await on(b, 'read'); assert.equal(await b.textContent('#read-text'), password); await b.click('#hide'); assert.ok(!(await b.innerText('body')).includes(password)); await clean(quill, password, words)
        const { png: bare } = await makePicture((await visitor()).page, { off: true, text: password }), c = (await visitor()).page; await c.goto(base); await choose(c, bare); await on(c, 'read'); assert.equal(await c.textContent('#read-text'), password)
        for (const f of ['use/agents/index.md', 'secret/index.md', 'for/ai-agents/index.md']) assert.ok((await readFile(path.join(WWW, f), 'utf8')).includes('/use/agents/picture/'), f + ' leads to it')
        assert.match(await readFile(path.join(WWW, 'for/ai-agents/index.md'), 'utf8'), /Can it pass a password or an API key\?\s*Yes, inside a picture\. We have a page with the steps/)
    })
    test('newer versions and other types are refused with what to do', async () => {
        const { page } = await visitor(), b = await seal({ text: 'x', passphrase: PHRASE, endsAt: null }), link = base + '#' + toText(b)
        for (const [change, say] of [[b => { b[0] = 0x22 }, /another version of Send/], [b => { b[0] = 0x19 }, /another version of Send/], [b => { b[4] = 1 }, /how often it opens/]]) {
            await page.goto('about:blank'); await page.goto(forge(link, change)); await on(page, 'unknown'); assert.match(await page.innerText('#unknown'), say)
        }
    })
    test('a secret for one person is not opened here: the page says so, and leads to /open/. A text and a link from before wait for a press, and a picture goes on at once (tests/test_pictures.mjs)', async () => {
        const v = await visitor(), { page } = v
        for (const way of ['pasted', 'link']) {
            await page.goto('about:blank'); await page.goto(way === 'link' ? base + '#' + FOR_ONE : base)
            if (way === 'pasted') { await page.click('#have-one'); await page.fill('#pasted', `For you: ${FOR_ONE}`); await page.click('#paste-form button') }
            await on(page, 'person'); assert.match(await page.innerText('#person'), /only with that person's key[\s\S]*Nothing was opened/)
            assert.equal(await page.getAttribute('#person-link', 'href'), '/open/'); assert.match(await page.innerText('#person-next'), way === 'link' ? /goes along, still encrypted, inside your browser/ : /Paste the text once more there/); assert.ok(!page.url().includes('#'))
        }
        assert.deepEqual(v.kept, []); assert.deepEqual(v.faults, [])
        await page.click('#person-link'); await page.waitForSelector('#no-key', { timeout: WAIT }); assert.equal(page.url(), home + 'open/'); assert.equal(await page.evaluate(() => sessionStorage.length), 0, 'the note is gone at once')
    })
    test('the two doors: each has an address of its own, opens with no load, and the old address with #share goes on', { skip: AWAY && 'only on /secret/' }, async () => {
        const v = await visitor(), { page } = v, now = () => page.locator('#doors [aria-current=page]').getAttribute('href')
        await page.goto(base); await on(page, 'open'); assert.equal(await now(), '/secret/'); assert.ok(await page.isHidden('#to-make')); const [a, b] = await page.$$eval('#doors a', x => x.map(e => e.getBoundingClientRect().toJSON())); assert.equal(a.width, b.width); assert.equal(a.y, b.y); assert.ok(a.height >= 44)
        await page.waitForLoadState('networkidle')          // the reader of QR codes comes a moment after the page, on purpose
        const loads = v.sent.length; await page.click(TO_MAKE); await on(page, 'make'); assert.equal(page.url(), home + 'secret/share/'); assert.equal(await now(), '/secret/share/'); assert.equal(v.sent.length, loads, 'nothing is loaded'); await page.reload(); await on(page, 'make'); assert.ok(await page.isHidden('#have-picture'))
        await oldLock(page); await page.fill('#secret', 'made up'); await page.click('#save-picture'); await on(page, 'say'); assert.ok(await page.isHidden('#doors'), 'no way to lose the words by accident'); await page.goto('about:blank'); await page.goto(home + 'secret/share/'); await on(page, 'make'); await page.click(TO_OPEN); await on(page, 'open'); assert.equal(page.url(), base)
        await page.goto('about:blank'); await page.goto(base + '#share'); await on(page, 'make'); assert.equal(page.url(), home + 'secret/share/'); await page.goto('about:blank'); await page.goto(home + 'secret/share/#s.AAAA'); await on(page, 'paste'); assert.ok(!page.url().includes('#')); assert.deepEqual(v.kept, []); assert.deepEqual(v.faults, [])
    })
    test('leaving the page clears it, and coming back shows nothing', async () => {
        const { page } = await visitor(), { words } = await makePicture(page, { off: true }), { link } = await makeLink(page, { off: true })
        const gone = async (...hidden) => { await page.evaluate(() => dispatchEvent(new Event('pagehide'))); const t = await page.evaluate(() => document.documentElement.outerHTML) + await body(page); for (const h of hidden) assert.ok(!t.includes(h)) }
        await gone('tulip-ladder-42', words, 'I sent you'); assert.equal(await page.getAttribute('#card', 'src'), null)
        await page.goto('about:blank'); await openLink(page, link); await on(page, 'read'); await gone('tulip-ladder-42')
        await sender(page); await page.fill('#secret', 'tulip-ladder-42'); await page.goto(home + 'assets/secret/secret.css'); await page.goBack(); await on(page, 'make')          // /secret/share/ has the form
        assert.equal(await page.inputValue('#secret'), '')
    })
    test('a second link in the same tab replaces the first', async () => {
        const { page } = await visitor(), one = await makeLink(page, { off: true }), two = await makeLink(page, { text: 'second-one', off: true })
        await page.goto('about:blank'); await openLink(page, one.link); await on(page, 'read')
        await page.goto(two.link); await page.waitForFunction(() => document.getElementById('read-text').textContent === 'second-one'); assert.ok(!(await body(page)).includes('tulip')); assert.equal(page.url(), base)
        assert.equal(await page.textContent('#read-text'), 'second-one')
    })
    test('keyboard only, for both people, and the focus can be seen', async () => {
        const { page } = await visitor(), id = () => page.evaluate(() => document.activeElement.id)
        const tab = async to => { for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); if (await id() === to) { assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none'); return } } assert.fail('Tab does not reach ' + to) }
        await page.goto(base); await on(page, 'open'); await page.locator(TO_MAKE).focus(); await page.keyboard.press('Enter'); await on(page, 'make')
        await tab('secret'); await page.keyboard.type('kept-by-keys'); assert.equal(await page.locator('#lock:focus').count(), 0)
        await live(page); const back = async to => { for (let i = 0; i < 12; i++) { await page.keyboard.press('Shift+Tab'); if (await id() === to) return } assert.fail('no way back to ' + to) }
        if (!AWAY) { for (let i = 0; i < 12 && await page.evaluate(() => document.activeElement.name) !== 'artwork'; i++) await page.keyboard.press('Tab'); await page.keyboard.press('ArrowRight'); assert.ok(await page.getByRole('radio', { name: 'Monarch' }).isChecked()); assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement.parentElement).outlineStyle), 'none', 'the radio button cannot be seen, so its picture shows the focus') } await back('save-picture')
        const [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]), png = await readFile(await d.path())
        await on(page, 'send'); await tab('open-done'); await page.keyboard.press('Enter'); await on(page, 'done')
        await page.goto('about:blank'); await page.goto(base); await on(page, 'open'); await tab('choose'); const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]); await ch.setFiles({ name: 'x.png', mimeType: 'image/png', buffer: png }); await on(page, 'read')
        assert.equal(await page.textContent('#read-text'), 'kept-by-keys'); await tab('hide'); await page.keyboard.press('Enter'); assert.equal(await page.textContent('#read-text'), 'Hidden')
    })
    test('empty and weak answers get a clear message, and the same rule for own words as on /send/', async () => {
        const { page } = await visitor(); await sender(page); for (const b of ['#copy-picture', '#save-picture']) { await page.click(b); assert.match(await page.innerText('#secret-error'), /Type a secret first/); assert.ok(await page.isVisible('#make')) }
        await page.click('#made-up'); assert.match(await page.inputValue('#secret'), /^[a-z]+-[a-z]+-\d\d$/); assert.ok(await page.isHidden('#secret-error'))
        const ours = await page.inputValue('#words')
        await page.fill('#words', '1234'); assert.match(await page.innerText('#words-note'), /too easy to guess/)
        await live(page, 'easy'); await page.click('#save-picture'); assert.match(await page.innerText('#words-error'), /too easy to guess/); assert.ok(await page.isVisible('#make'), 'no picture with words that are too easy')
        await page.fill('#words', 'tulip tulip tulip tulip'); await live(page, 'easy')
        await page.fill('#words', ours); await live(page); assert.ok(await page.isHidden('#words-error'), 'ours always pass')
        await page.fill('#words', ' '); await live(page, 'words'); await page.click('#save-picture'); assert.match(await page.innerText('#words-error'), /switch it off/); assert.ok(await page.isVisible('#make'))
    })
    test('a third template needs only new data', async () => {
        const { context, page } = await visitor(), file = await readFile(path.join(ASSETS, 'templates.mjs'), 'utf8')
        await context.route('**/templates.mjs', r => r.fulfill({ contentType: 'text/javascript', body: file.replace(/\]\s*$/, "{ id: 'door', name: 'Door', title: 'A door code for you', field: 'The door code', hint: '', opened: 'Door code', steps: [['Close the door after you.']] }]") }))
        await sender(page); await more(page); await page.getByLabel('Door').check(); await page.fill('#secret', '2580'); const words = await page.inputValue('#words'); const png = await save(page)
        await page.goto('about:blank'); await page.goto(base); await choose(page, png); await unlock(page, words, '2580'); assert.match(await page.innerText('#read'), /Door code[\s\S]*Close the door/)
    })
    // ---------- what the first-time users found (issue 68, the test of 22 December) ----------
    test('1: the suggested words open with a capital, commas or hyphens; one try is enough to type', async () => {
        const v = await visitor(), { page } = v, { link, words } = await makeLink(page), W = words.split(' ')
        for (const typed of [words[0].toUpperCase() + words.slice(1), words.toUpperCase(), W.join(', '), W.join('-'), W.map(w => w[0].toUpperCase() + w.slice(1)).join(' - ') + '.']) {
            await page.goto('about:blank'); await openLink(page, link, typed); await on(page, 'read'); assert.equal(await page.textContent('#read-text'), 'tulip-ladder-42', typed)
        }
        await clean(v, words, W.join('-'), 'tulip-ladder-42')
    })
    test('1: a self-made passphrase opens as typed, and only so', async () => {
        const { page } = await visitor(), own = 'Blue-Kettle, 42 Ünder THE stairs!'
        await sender(page); await page.fill('#secret', 'made-up'); await page.fill('#words', own); const png = await save(page)
        assert.equal(await page.textContent('#say-words'), own); await page.click('#told')
        for (const wrong of [own.toLowerCase(), 'blue kettle 42 ünder the stairs', '-, !']) {
            await page.goto('about:blank'); await page.goto(base); await choose(page, png); await on(page, 'ask'); await page.fill('#phrase', wrong); await page.click('#ask-button'); await page.waitForSelector('#ask-error:not([hidden])')
            assert.match(await page.innerText('#ask-error'), /did not open/, wrong); assert.equal(await page.textContent('#read-text'), '')
        }
        await page.fill('#phrase', own); await page.click('#ask-button'); await on(page, 'read'); assert.equal(await page.textContent('#read-text'), 'made-up')
    })
    test('1: two wrong tries never show a secret, and the button shows that it works', async () => {
        const { page } = await visitor(), { link, words } = await makeLink(page); await page.goto(link); await on(page, 'ask')
        await page.evaluate(() => { window.saw = []; const b = document.getElementById('ask-button'); new MutationObserver(() => window.saw.push(`${b.textContent} ${b.disabled}`)).observe(b, { attributes: true, childList: true }) })
        for (const wrong of ['Maple, Otter', words.replace(/\w+$/, 'Nothing')]) {
            await page.fill('#phrase', wrong); await page.click('#ask-button'); await page.waitForFunction(() => document.getElementById('ask-button').textContent === 'Try again' && !document.getElementById('ask-button').disabled)
            assert.equal(await page.textContent('#read-text'), ''); assert.ok(await page.isHidden('#read')); assert.ok(await page.isVisible('#ask-error'))
        }
        assert.ok((await page.evaluate(() => window.saw)).includes('Opening true'))
    })
    test('2: the last screen says what may still be on the device', async () => {
        const { page } = await visitor(); await makePicture(page, { off: true }); await page.click('#open-done')
        assert.match(await page.innerText('#done'), /This page kept nothing\. The picture is the whole secret, and it stays in chats, photo libraries and their backups\. On a shared computer, delete the file, copy some other text/); assert.doesNotMatch(await page.innerText('#done'), /words/)
        await makePicture(page); await page.click('#told'); assert.match(await page.innerText('#done'), /the words are gone from it.*may still be on this device/)
    })
    for (const [width, height] of [[390, 844], [1280, 720]]) test(`3: after saving, the next step is in view without scrolling, ${width} x ${height}`, async () => {
        const { page } = await visitor({ viewport: { width, height } }); await makePicture(page); assert.match(await page.innerText('#say-status'), /^Picture saved\. Send it in any chat/)
        assert.equal(await page.evaluate(() => scrollY), 0)
        const b = await page.locator('#told').boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= height, JSON.stringify(b))
    })
    test('4: a reload warns first while the words are only here, and not before or after', async () => {
        const { page } = await visitor(), asked = []; let answer = 'dismiss', heard; const dialog = async () => { const next = new Promise(ok => { heard = ok }); await page.evaluate(() => { location.reload() }); await next }
        page.on('dialog', d => { asked.push(d.type()); return d[answer]().then(() => heard?.()) })
        await sender(page); await page.click('#made-up'); await page.reload(); assert.deepEqual(asked, [])
        const { words } = await makePicture(page); assert.match(await page.innerText('#say'), /Keep this tab open/)
        await dialog(); assert.deepEqual(asked, ['beforeunload'])
        assert.equal(await page.textContent('#say-words'), words, 'staying keeps the words')
        await dialog(); assert.equal(asked.length, 2)
        await page.click('#told'); await page.reload(); await on(page, 'make'); assert.equal(asked.length, 2); await sender(page)
        assert.match(await page.innerText('#make'), /They do not open an earlier picture/)
        await makePicture(page); answer = 'accept'; await page.reload(); await on(page, 'make'); assert.equal(asked.length, 3)
    })
    test('a copy that failed is said beside the button and what is marked can be copied; the word about it goes with Hide; a wrong word is not called wrong any more when it changes', async () => {
        const { page, context } = await visitor(), far = async (a, b) => { const [p, q] = [await page.locator(a).boundingBox(), await page.locator(b).boundingBox()]; return Math.max(0, q.y - p.y - p.height) }
        const refuse = () => page.evaluate(() => { navigator.clipboard.writeText = navigator.clipboard.write = async () => { throw new Error('no') } }); await sender(page); await page.fill('#secret', 'tulip-ladder-42'); const words = await page.inputValue('#words'); await live(page); await refuse()
        await page.click('#message-box summary'); await page.click('#copy-message'); assert.equal(await page.innerText('#message-status'), 'Not copied. Press Ctrl + C now.'); assert.ok(await far('#copy-message', '#message-status') < 20)
        assert.equal(await page.evaluate(() => { const t = document.activeElement; return t.id + (t.selectionEnd - t.selectionStart === t.value.length) }), 'messagetrue')
        await page.click('#block-box summary'); await page.click('#copy-block'); await page.getByText('Not copied. Press Ctrl + C now.').nth(1).waitFor(); assert.ok(await page.isVisible('#make'), 'nobody has it, so the page does not go on')
        await page.click('#copy-picture'); await page.getByText('Not copied. Save the picture, and send it from your chat.').waitFor(); assert.ok(await page.isVisible('#make')); const png = await save(page)
        await page.click('#told'); await page.goto(base); await refuse(); await choose(page, png); await on(page, 'ask'); await page.fill('#phrase', 'wrong'); await page.click('#ask-button'); await page.waitForSelector('#ask-error:not([hidden])')
        await page.type('#phrase', 'x'); assert.ok(await page.isHidden('#ask-error')); assert.equal(await page.getAttribute('#phrase', 'aria-invalid'), null)
        await page.fill('#phrase', words); await page.click('#ask-button'); await on(page, 'read'); await page.click('#copy-secret'); assert.equal(await page.innerText('#read-status'), 'Not copied. Press Ctrl + C now.'); assert.ok(await far('#copy-secret', '#read-status') < 20)
        assert.equal(await page.evaluate(() => String(getSelection())), 'tulip-ladder-42'); await page.click('#hide'); assert.equal(await page.innerText('#read-status'), ''); assert.match(await page.innerText('.sealed'), /A picture that you save stays on your device until you remove it/)
        await context.close()
    })
    test('the text version of the page says there are no words to give, and gives two pictures as their own way (#522 e)', async () => {
        const text = await readFile(path.join(WWW, 'secret/index.md'), 'utf8'), part = title => text.split(`## ${title}\n`)[1].split('\n## ')[0], one = part('Make the picture'), two = part('Two pictures, for two different chats')
        assert.match(text, /There are no words to give/); assert.match(one, /Anyone who gets this picture, or a backup of it, can read it/); assert.doesNotMatch(one, /six words|Next: the passphrase|switch/i)
        assert.match(two, /Send it in two halves/); assert.match(two, /one alone opens nothing/)
    })
    test('5, 7, 8 and 9: the reason, who is asking, the badge and the end date', async () => {
        const at = Date.UTC(2026, 11, 22, 14, 0), { page } = await visitor({ at }), { png, words } = await makePicture(page)
        assert.match(await page.innerText('#say'), /Anyone who sees both can read your secret/); assert.match(await page.innerText('#say'), /on a number that you already had\.[\s\S]*Do not put the words in the chat with the picture/); await page.click('#told')
        await page.goto('about:blank'); await page.goto(base); await choose(page, png); await on(page, 'ask'); assert.match(await page.innerText('#ask'), /You need no account[\s\S]*Call the person[\s\S]*Our page opens this picture until/)
        assert.equal(await page.innerText('#phrase-help'), 'Call the sender for the words.')
        await page.fill('#phrase', words); await page.click('#ask-button'); await on(page, 'read'); assert.match(await page.innerText('#read-until'), /Our page opens this picture until 28 December 2026, for anyone who also has the passphrase/)
        await page.clock.setFixedTime(at + 8 * DAY); await page.goto('about:blank'); await page.goto(base); await choose(page, png); await on(page, 'ended'); assert.equal(await page.innerText('#ended h1'), 'This secret is past its end date')
    })
    test('6: a cut link says whom to ask, a second try says it is still cut, the whole one opens', async () => {
        const { page } = await visitor(), { link } = await makeLink(page, { off: true }), cut = link.slice(0, -9), message = () => page.innerText('#paste-damaged')
        await page.goto('about:blank'); await page.goto(cut); await on(page, 'paste'); assert.match(await page.innerText('#paste'), /A part of it was lost[\s\S]*You did nothing wrong\. Go back to the message[\s\S]*ask the person who sent it/)
        await page.fill('#pasted', cut); await page.click('#paste-form button'); assert.match(await message(), /^This is still not the whole of it/)
        await page.click('#to-open'); await page.click('#have-one'); assert.ok(await page.isHidden('#paste-damaged')); await page.fill('#pasted', cut); await page.click('#paste-form button'); assert.match(await message(), /^A part of it was lost/)
        await page.fill('#pasted', link); await page.click('#paste-form button'); await on(page, 'read')
    })
    test('inside another page it shows nothing but a message', async () => {
        const { context, page } = await visitor(); await context.route('**/frame.html', r => r.fulfill({ contentType: 'text/html', body: '<iframe src="/secret/"></iframe>' }))
        await page.goto(new URL('/frame.html', base).href); const f = page.frameLocator('iframe'); await f.locator('#framed h1').waitFor(); assert.ok(await f.locator('#make').isHidden()); assert.ok(await f.locator('#open').isHidden())
    })
})
describe('Back: each step is an entry, and what a sender made is still there (issue 373)', { concurrency: 3, skip: skip('back') }, () => {
    const TEXT = 'tulip-ladder-42', MINUTE = 60000, step = page => page.evaluate(() => document.querySelector('.sealed').dataset.step)
    /** A browser that keeps a page for Back, as people have it: Playwright switches that off, and the small Chromium without a window cannot do it. */
    let keeps
    before(async () => { const how = { channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'], args: NOWHERE }; keeps = await chromium.launch(how).catch(() => chromium.launch({ ...how, channel: undefined, executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })) })
    after(() => keeps?.close())
    const back = page => page.evaluate(() => { history.back() }), forward = page => page.evaluate(() => { history.forward() })
    /** To another page of the site and back. ms: how long, by the clock of the page that waits. */
    async function visit(page, ms = 0) {
        const was = page.url()
        await page.evaluate(ms => { window.same = true; window.later = ms }, ms)
        await page.evaluate(() => { document.activeElement?.blur(); location.href = '/learn/' }); await page.waitForURL('**/learn/'); await page.waitForLoadState('load')          // who presses a link has left the field: with the cursor in one, some builds of Chromium do not keep a page, also one with no code at all
        await page.goBack({ waitUntil: 'commit' }); await page.waitForURL(was, { waitUntil: 'commit' }); const [same, why] = await page.evaluate(() => [!!window.same, JSON.stringify(performance.getEntriesByType('navigation')[0]?.notRestoredReasons ?? null)]); assert.ok(same, `the browser kept the page: nothing on it prevents that. It says: ${why}`)
        await page.waitForTimeout(50)
    }
    const guest = async (options = {}) => { const v = await visitor({ from: keeps, ...options }); await v.context.addInitScript(() => { const now = Date.now; addEventListener('pageshow', e => { if (e.persisted) Date.now = () => now() + window.later }) }); v.page.on('dialog', d => d.accept().catch(() => {})); return v }
    /** Nothing in any storage, in the address or in the state of the history but the name of the step. */
    async function bare(v, ...hidden) {
        const at = await v.page.evaluate(() => ({ href: location.href, state: JSON.stringify(history.state) })); assert.match(at.state, /^\{"step":"[a-z]+"\}$/); assert.match(at.href, /^http:\/\/localhost:\d+\/[\w/-]*$/)
        await clean(v, ...hidden)
    }
    const all = async page => await page.evaluate(() => document.documentElement.outerHTML) + await body(page)

    test('back and forward through the steps of a sender, each with what was there', async () => {
        const v = await guest(), { page } = v, { words, png } = await makePicture(page), at = page.url(); await on(page, 'say'); await bare(v, TEXT, words); assert.ok(!(await all(page)).includes(TEXT), 'the secret is on the page only in its step')
        await back(page); await on(page, 'make'); assert.equal(await page.evaluate(() => document.activeElement.tagName), AWAY ? 'H2' : 'H1', 'the focus goes along'); assert.equal(await page.inputValue('#secret'), TEXT); assert.equal(await page.inputValue('#words'), words); assert.match(await page.innerText('#words-help'), /They open both/); await live(page); assert.equal(await page.inputValue('#message').then(m => m.includes(PAGE)), true); assert.deepEqual(await save(page), png, 'the same picture as long as nothing changes')
        await back(page); await on(page, 'make'); await forward(page); await on(page, 'say'); assert.equal(await page.textContent('#say-words'), words); assert.ok(!(await all(page)).includes(TEXT))
        await page.click('#back-link'); await on(page, 'make'); await page.click('#to-say'); await on(page, 'say'); await bare(v, TEXT, words); assert.equal(page.url(), at)
        await back(page); await on(page, 'make'); await page.fill('#secret', 'another one'); await forward(page); await on(page, 'say'); assert.equal(await page.textContent('#say-words'), words, 'the words of the picture that was taken')
        await back(page); await on(page, 'make'); assert.equal(await page.inputValue('#secret'), 'another one'); const next = await save(page); assert.notDeepEqual(next, png)
        const b = await visitor(); await b.page.goto(base); await choose(b.page, next); await unlock(b.page, words, 'another one')
    })
    test('back from the first step leaves the page, and a reload starts clean', async () => {
        const v = await guest(), { page } = v; await page.goto(home + 'learn/'); await page.evaluate(() => { location.href = '/secret/share/' }); await on(page, 'make'); await page.fill('#secret', TEXT); await page.click('#save-picture'); await on(page, 'send')
        await page.reload(); await on(page, 'make'); assert.equal(await page.inputValue('#secret'), ''); await back(page); await page.waitForTimeout(100); await on(page, 'make'); assert.equal(await page.inputValue('#secret'), ''); await page.goBack({ waitUntil: 'commit' }); await page.waitForURL('**/learn/', { waitUntil: 'commit' })
    })
    for (const name of ['make', 'say', 'send']) test(`to another page and back, from the step ${name}: it is as it was, and for nine minutes`, async () => {
        const v = await guest(), { page } = v; await page.goto(home + 'secret/share/'); await on(page, 'make'); await page.fill('#secret', TEXT); await oldLock(page, name !== 'send'); const words = await page.inputValue('#words'); let png
        if (name === 'send') await oldLock(page, false); if (name === 'make') await live(page); else { png = await save(page); await on(page, name) }
        await visit(page, 9 * MINUTE); await on(page, name)
        if (name === 'say') assert.equal(await page.textContent('#say-words'), words)
        if (name !== 'make') { await back(page); await on(page, 'make') }
        assert.equal(await page.inputValue('#secret'), TEXT); assert.equal(await page.inputValue('#words'), words); await live(page); assert.equal(await page.evaluate(() => document.getElementById('card').naturalWidth), 1200)
        const again = await save(page); if (png) assert.deepEqual(again, png); if (name !== 'send') assert.equal(await page.textContent('#say-words'), words); else assert.ok(await page.isHidden('#say'))
        await bare(v, TEXT, words)
    })
    test('ten minutes later it is gone, before anything is shown, and the page says so', async () => {
        const v = await guest(), { page } = v, { words } = await makePicture(page); await on(page, 'say'); await visit(page, 10 * MINUTE)
        await on(page, 'make'); assert.match(await page.innerText('#notice'), /more than ten minutes/); assert.equal(await page.inputValue('#secret'), ''); assert.notEqual(await page.inputValue('#words'), words); const t = await all(page); assert.ok(!t.includes(TEXT) && !t.includes(words)); assert.match(await page.getAttribute('#card', 'alt').then(async a => { await live(page, 'example'); return page.getAttribute('#card', 'alt') }), /^An example/)
        await back(page); await page.waitForTimeout(100); assert.ok(!(await all(page)).includes(words)); await bare(v, TEXT, words)
    })
    test('the ten minutes also run when a sender goes on to open a picture on the same page', { skip: AWAY && 'the doors are on /secret/' }, async () => {
        const { page } = await visitor(); await page.clock.install(); await page.goto(home + 'secret/share/'); await on(page, 'make'); await page.fill('#secret', TEXT)
        await page.click(TO_OPEN); await on(page, 'open'); await page.clock.runFor(9 * MINUTE); await back(page); await on(page, 'make'); assert.equal(await page.inputValue('#secret'), TEXT)
        await page.clock.runFor(20 * MINUTE); assert.equal(await page.inputValue('#secret'), TEXT, 'no limit while they are at it'); await page.click(TO_OPEN); await page.clock.runFor(10 * MINUTE + 1); await back(page); await on(page, 'make'); assert.equal(await page.inputValue('#secret'), '')
    })
    test('while another page is shown, nothing is left on this one; when the browser does not keep it, nothing is left at all', async () => {
        const { page } = await visitor(), { words } = await makePicture(page), hide = persisted => page.evaluate(p => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: p })), persisted), show = () => page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
        await on(page, 'say'); await hide(true); assert.ok(!(await all(page)).includes(words)); await show(); assert.equal(await page.textContent('#say-words'), words)
        await hide(false); await show(); await on(page, 'make'); assert.ok(!(await all(page)).includes(words)); assert.equal(await page.inputValue('#secret'), '')
    })
    for (const off of [false, true]) test(`the last button lets go of it all, ${off ? 'without' : 'with'} a passphrase, and so does a new secret`, async () => {
        const v = await guest(), { page } = v, { words } = await makePicture(page, { off }), gone = async () => { const t = await all(page); assert.ok(!t.includes(TEXT) && !t.includes(words)) }
        await page.click(off ? '#open-done' : '#told'); await on(page, 'done'); await gone(); await visit(page); await on(page, 'done')
        await back(page); await page.waitForTimeout(100); await on(page, 'make'); assert.equal(await page.inputValue('#secret'), ''); await gone(); await forward(page); await page.waitForTimeout(100); await gone(); assert.ok(await page.isHidden('#send'))
        await makePicture((v.page), { off }); await page.click(off ? '#open-done' : '#told'); await page.click('#again'); await on(page, 'make'); await back(page); await page.waitForTimeout(100); await gone(); await clean(v, TEXT, words)
    })
    test('what somebody received goes when they leave the page, and the opened text when they go back a step', async () => {
        const a = await visitor(), { png, words } = await makePicture(a.page), v = await guest(), { page } = v; await page.goto(base); await choose(page, png); await unlock(page, words, TEXT); await bare(v, TEXT, words)
        await back(page); await on(page, 'ask'); assert.ok(!(await all(page)).includes(TEXT)); assert.equal(await page.inputValue('#phrase'), ''); await forward(page); await page.waitForTimeout(100); assert.equal(await step(page), 'ask', 'the words are asked for again'); await unlock(page, words, TEXT)
        await visit(page); await on(page, AWAY ? 'make' : 'open'); assert.ok(!(await all(page)).includes(TEXT));
        await page.goto(base); await choose(page, png); await on(page, 'ask'); await back(page); await on(page, 'open'); await forward(page); await on(page, 'ask'); await visit(page); await on(page, AWAY ? 'make' : 'open'); assert.ok(await page.isHidden('#ask')); await clean(v, TEXT, words)
    })
    test('a sender who opens a picture on the same page finds their own one again', { skip: AWAY && 'the doors are on /secret/' }, async () => {
        const v = await guest(), { page } = v, { png, words } = await makePicture(page); await back(page); await on(page, 'make'); await page.click(TO_OPEN); await on(page, 'open'); assert.equal(page.url(), base); await choose(page, png); await unlock(page, words, TEXT)
        for (const s of ['ask', 'open', 'make']) { await back(page); await on(page, s) } assert.equal(page.url(), home + 'secret/share/'); assert.equal(await page.inputValue('#secret'), TEXT)
    })
    test('"Try it" opens the other page in a new tab, and the picture stays here', async () => {
        const v = await guest(), { page } = v, { png, words } = await makePicture(page), [tab] = await (async () => { await page.click('#back-link'); await on(page, 'make'); await page.click('#message-box summary') })().then(() => Promise.all([v.context.waitForEvent('page'), page.click('#try-it')])); await on(tab, 'open'); assert.equal(tab.url(), home + 'secret/'); assert.equal(await tab.evaluate(() => window.opener), null)
        await choose(tab, png); await unlock(tab, words, TEXT); assert.equal(await step(page), 'make'); assert.deepEqual(await save(page), png); assert.equal(await page.textContent('#say-words'), words)
    })
    test('the link to the page for a keyboard changes no step, and loses nothing', async () => {
        const { page } = await guest(), { words } = await makePicture(page); await page.focus('.sg-skip'); await page.keyboard.press('Enter'); await page.waitForTimeout(100); assert.equal(await step(page), 'say'); assert.ok(!page.url().includes('#')); assert.equal(await page.textContent('#say-words'), words)
    })
    test('who got a picture reads once where a code of ours leads, in both steps', async () => {
        const { page } = await visitor(), { png } = await makePicture(page); assert.ok(await page.isHidden('#unsure')); await page.goto('about:blank'); await page.goto(base); await page.click('#unsure summary')
        assert.match(await page.innerText('#unsure'), /The code on our pictures only ever leads to send\.sgit\.ai\/open\/ or send\.sgit\.ai\/secret\/\. If a code leads anywhere else, the picture is not from us: type nothing there\./); await choose(page, png); await on(page, 'ask'); assert.ok(await page.isVisible('#unsure')); assert.equal((await page.content()).split('only ever leads to').length, 2)
    })
    test('the picture is beside or below the text box, the box and the main button are near it, and typing moves nothing', { skip: AWAY && 'that page has a title above it' }, async () => {
        for (const [width, height] of [[390, 844], [390, 664], [320, 640], [1280, 720]]) {
            const { page } = await visitor({ viewport: { width, height } }); await page.goto(home + 'secret/share/'); await on(page, 'make'); await live(page, 'example'); const box = async at => page.locator(at).boundingBox()
            const text = await box('#secret'), art = await box('#card'), button = await box('#copy-picture'), at = JSON.stringify([width, height, text, art, button]); assert.ok(text.y + text.height < height, at); assert.ok(width > 900 ? art.x + art.width < text.x && art.y + art.height < height : text.y + text.height < button.y && button.y + button.height < art.y, at); assert.ok(button.y + button.height < height, at)
            const places = () => page.evaluate(() => JSON.stringify([scrollY, ...['secret', 'card', 'copy-picture'].map(id => document.getElementById(id).getBoundingClientRect().toJSON())])), was = await places()
            await page.focus('#secret'); for (const c of 'tulip-ladder-42') { await page.keyboard.type(c); assert.equal(await places(), was) } await live(page); assert.equal(await places(), was)
        }
    })
})
describe('live: what stands on the page is the message (issue 406)', { concurrency: 2, skip: skip('live') }, () => {
    const TEXT = 'tulip-ladder-42', put = (page, text) => page.fill('#secret', text), src = page => page.getAttribute('#card', 'src')
    /** Another browser reads what stands on the page, with our own reader. */
    const opens = async (reader, png, words, text) => { await reader.goto('about:blank'); await reader.goto(base); await choose(reader, png); await unlock(reader, words, text) }
    test('every time the page says ready, the picture on it opens in another browser to what stands in the box, with no press of ours', async () => {
        const v = await visitor(), { page } = v, b = await visitor(); await sender(page); const words = await page.inputValue('#words'), seen = new Set()
        for (const text of ['a', TEXT, 'é🙂 two\nlines ', 'y'.repeat(LIMIT), 'short']) { await put(page, text); const png = await standing(page); seen.add(await src(page)); await opens(b.page, png, words, text) }
        await page.click('#made-up'); await opens(b.page, await standing(page), words, await page.inputValue('#secret')); await page.click('#other-words'); await page.waitForSelector('#card[data-state=making]'); const other = await page.inputValue('#words'); assert.notEqual(other, words); await opens(b.page, await standing(page), other, await page.inputValue('#secret'))
        await page.fill('#words', 'My own Words, 42 of them'); await page.waitForSelector('#card[data-state=making]'); await opens(b.page, await standing(page), 'My own Words, 42 of them', await page.inputValue('#secret'))
        assert.equal(seen.size, 5); await clean(v, TEXT, words)
    })
    test('from the first key on, nothing on the page can be taken that holds the older text: the image is empty, what lies over it cannot be read, and both take no finger', async () => {
        const { page } = await visitor(), b = await visitor(); await sender(page); await oldLock(page, false); await put(page, 'the older text'); await live(page); const old = await src(page)
        const now = () => page.evaluate(async old => { const i = document.getElementById('card'), all = [...document.querySelectorAll('#hero img, #hero canvas')], pictures = all.filter(x => x.tagName === 'CANVAS').map(c => c.toDataURL().split(',')[1]), drag = new DragEvent('dragstart', { dataTransfer: new DataTransfer(), bubbles: true, cancelable: true }); i.dispatchEvent(drag); return { state: i.dataset.state, src: i.getAttribute('src'), alt: i.alt, shown: all.length, pictures, touch: all.map(x => getComputedStyle(x).pointerEvents), drag: drag.defaultPrevented, gone: await new Promise(ok => { const x = new Image(); x.onload = () => ok(false); x.onerror = () => ok(true); x.src = old }) } }, old)
        for (const change of [() => page.type('#secret', 'x'), () => oldLock(page), () => page.fill('#secret', 'y'.repeat(LIMIT + 1))]) {
            await put(page, 'the older text'); await live(page); await change(); const n = await now(); assert.equal(n.state, 'making'); assert.deepEqual([n.src, n.alt, n.shown, n.drag, n.gone], [null, '', 2, true, true]); assert.deepEqual(n.touch, ['none', 'none'])
            await b.page.goto('about:blank'); await b.page.goto(base); await choose(b.page, Buffer.from(n.pictures[0], 'base64')); await b.page.waitForSelector('#open-error p')
        }
        await live(page, 'long'); assert.equal(await page.locator('.live-cover').count(), 0); await put(page, 'new'); await live(page); assert.equal(await page.locator('.live-cover').count(), 0)
        await page.evaluate(() => { CanvasRenderingContext2D.prototype.fillText = () => { throw new Error('no') } }); await put(page, ''); await live(page, 'example'); assert.equal(await src(page), null, 'the example could not be drawn, and the older picture is still gone')
    })
    test('while one types the picture stands still, and its copy goes at once when the secret is taken away: the box emptied, a new start, the page left (issue 666)', async () => {
        const { page } = await visitor(); await sender(page); await oldLock(page, false); const still = page.locator('.live-cover.still'), count = () => page.evaluate(() => document.querySelectorAll('.live-cover').length)
        const typed = async () => { await put(page, TEXT); await live(page); await page.type('#secret', 'x'); assert.equal(await still.count(), 1); assert.equal(await still.evaluate(c => getComputedStyle(c).opacity), '1') }
        await typed(); await page.evaluate(() => { const i = document.getElementById('card'); window.made = 0; new MutationObserver(() => { if (i.src) window.made++ }).observe(i, { attributeFilter: ['src'] }) })
        for (const c of 'abcdef') { await page.keyboard.type(c); await page.waitForTimeout(450) } assert.equal(await page.evaluate(() => window.made), 0, 'none while one types'); await live(page); assert.equal(await page.evaluate(() => window.made), 1)
        await typed(); await page.fill('#secret', ''); assert.equal(await count(), 0, 'the box is empty'); await live(page, 'example')
        await typed(); await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.left = document.querySelectorAll('.live-cover').length; dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })) }); assert.equal(await page.evaluate(() => window.left), 0, 'kept for Back: the copy is gone before the page is seen again'); await live(page)
        await typed(); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }))); assert.equal(await count(), 0, 'the page is left')
    })
    test('a QR code and a plain code can be read without corner marks, so the copy over them has the code painted over (issue 666)', async () => {
        const { page } = await visitor(), b = await visitor(); await sender(page); await oldLock(page, false)
        const kinds = await page.evaluate(() => [...document.querySelectorAll('input[name=kind]')].map(i => i.value)); assert.ok(kinds.length > 1, 'there are other kinds')
        for (const kind of kinds) {
            await page.evaluate(k => { const i = document.querySelector(`input[name=kind][value="${k}"]`); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })) }, kind); await put(page, TEXT); await live(page); await page.type('#secret', 'x')
            const [name, width, png] = await page.evaluate(() => { const c = document.querySelector('.live-cover'); return [c.className, c.width, c.toDataURL().split(',')[1]] }); assert.deepEqual([name, width], kind === 'drawn' ? ['live-cover still', 800] : ['live-cover', 150], kind)
            await b.page.goto('about:blank'); await b.page.goto(base); await choose(b.page, Buffer.from(png, 'base64')); await b.page.waitForSelector('#open-error p')
        }
    })
    test('the switch for the passphrase gives another picture at once: one that needs the words, or one that does not, and the line on it says which', async () => {
        const v = await visitor(), { page } = v, b = await visitor(); await v.context.addInitScript(() => { const f = CanvasRenderingContext2D.prototype.fillText; window.said = []; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.said.push(t); return f.call(this, t, ...a) } })
        await sender(page); await page.waitForFunction(() => /It asks for the words/.test(document.getElementById('card').alt), null, { timeout: WAIT }); await live(page, 'example'); await oldLock(page, false); await page.waitForFunction(() => /Whoever has this can read it/.test(document.getElementById('card').alt)); await live(page, 'example'); await oldLock(page)
        await put(page, TEXT); const words = await page.inputValue('#words'), seen = new Set([await standing(page).then(x => x.toString('base64'))])
        for (const off of [true, false]) {
            await page.evaluate(() => { window.said = [] }); await oldLock(page, !off); assert.equal(await page.getAttribute('#card', 'data-state'), 'making'); const png = await standing(page); seen.add(png.toString('base64')); const said = (await page.evaluate(() => window.said)).join(' ')
            assert.match(said, off ? /Whoever has this can read it/ : /It asks for the words/); assert.match(await page.getAttribute('#card', 'alt'), off ? /Whoever has this can read it/ : /It asks for the words/)
            await b.page.goto('about:blank'); await b.page.goto(base); await choose(b.page, png); await on(b.page, off ? OPEN_STEP : 'ask'); assert.equal(await b.page.isVisible('#phrase'), !off); await unlock(b.page, off ? null : words, TEXT)
        }
        assert.equal(seen.size, 3)
    })
    test('the other choices are in it as well, at once: the template, the days, the drawing, its colours, the kind and the QR code', { skip: AWAY && 'that page has decided' }, async () => {
        const { page } = await visitor(), b = await visitor(); await sender(page); await put(page, TEXT); await oldLock(page, false); await more(page); let was = await standing(page); const change = async f => { await f(); assert.equal(await page.getAttribute('#card', 'data-state'), 'making'); const png = await standing(page); assert.notDeepEqual(png, was); was = png; await opens(b.page, png, null, TEXT) }
        await change(() => page.getByLabel('Monarch', { exact: true }).check()); assert.match(await page.getAttribute('#card', 'alt'), /butterfly/); await change(() => page.locator('#art-picker [name=mood]').nth(1).check()); await change(() => page.check('#with-address input')); assert.match(await page.getAttribute('#card', 'alt'), /The QR code holds only that address/)
        await change(() => page.getByLabel('30 days').check()); const until = await b.page.innerText('#read-until'); await change(() => page.getByLabel('1 day', { exact: true }).check()); assert.notEqual(await b.page.innerText('#read-until'), until); await change(() => page.getByLabel('Gmail').check()); assert.match(await b.page.innerText('#read'), /Gmail password/)
        for (const kind of ['QR code', 'Plain colour code', 'Drawing']) await change(() => page.getByLabel(kind, { exact: true }).check())
    })
    test('fast typing and Copy at once: the clipboard has the last text and never an older one', async () => {
        const { page } = await visitor(), b = await visitor(); await sender(page); const words = await page.inputValue('#words')
        await alone(async () => {
            await put(page, 'an older text'); await live(page); await page.focus('#secret'); await page.keyboard.press('End'); await page.keyboard.type(' and the last of it'); assert.notEqual(await page.getAttribute('#card', 'data-state'), 'ready'); await page.click('#copy-picture'); await on(page, 'say'); await opens(b.page, await clipboard(page), words, 'an older text and the last of it')
            // and a key in the middle of the making, after the press
            await page.click('#back-link'); await on(page, 'make'); await put(page, 'one'); await page.evaluate(() => { document.getElementById('copy-picture').click(); const t = document.getElementById('secret'); setTimeout(() => { t.value = 'two'; t.dispatchEvent(new InputEvent('input', { bubbles: true })) }, 40) }); await on(page, 'say'); await opens(b.page, await clipboard(page), words, 'two')
        })
        await page.click('#back-link'); await on(page, 'make'); await put(page, 'three'); await opens(b.page, await save(page), words, 'three')
    })
    test('an empty box: the picture says Example, no button and no drag gives it, and our reader finds no secret in it, for each kind and drawing', async () => {
        const v = await visitor(), { page } = v, b = await visitor(); await v.context.addInitScript(() => { const f = CanvasRenderingContext2D.prototype.fillText; window.said = []; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.said.push(t); return f.call(this, t, ...a) } })
        await sender(page); await live(page, 'example'); assert.ok((await page.evaluate(() => window.said)).includes('Example')); assert.match(await page.getAttribute('#card', 'alt'), /^An example, with no message in it/); assert.match(await page.innerText('#card-says'), /^An example/)
        const shot = () => page.evaluate(() => { const i = document.getElementById('card'), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL().split(',')[1] }).then(x => Buffer.from(x, 'base64'))
        const none = async () => { await b.page.goto('about:blank'); await b.page.goto(base); await choose(b.page, await shot()); await b.page.waitForSelector('#open-error p'); assert.match(await b.page.innerText('#open-error'), /(no secret in this picture that we can find|could not read it)[\s\S]*Nothing was opened/) }          // the second: marks of the drawing can look like two corners of a QR code
        await none(); let files = 0; page.on('download', () => { files++ }); await page.evaluate(() => { window.wrote = 0; navigator.clipboard.write = async () => { window.wrote++ } })
        for (const id of ['#copy-picture', '#save-picture']) { await page.click(id); assert.match(await page.innerText('#secret-error'), /Type a secret first/) } await page.waitForTimeout(300); assert.equal(files + await page.evaluate(() => window.wrote), 0); assert.ok(await page.isVisible('#make'))
        assert.ok(await page.evaluate(() => { const e = new DragEvent('dragstart', { dataTransfer: new DataTransfer(), bubbles: true, cancelable: true }); document.getElementById('card').dispatchEvent(e); return e.defaultPrevented }))
        await put(page, TEXT); await live(page); await put(page, ''); await live(page, 'example'); await none(); await put(page, 'y'.repeat(LIMIT + 1)); await live(page, 'long'); await none(); await put(page, '')
        if (!AWAY) { await more(page); for (const kind of ['QR code', 'Plain colour code', 'Drawing']) { const was = await src(page); await page.getByLabel(kind, { exact: true }).check(); await page.waitForFunction(w => document.getElementById('card').getAttribute('src') !== w, was); await live(page, 'example'); await none() }
            for (let i = 1; i < DRAWINGS.length; i++) { const was = await src(page); await page.locator('#art-picker [name=artwork]').nth(i).check(); await page.waitForFunction(w => document.getElementById('card').getAttribute('src') !== w, was); await live(page, 'example'); await none() } }
    })
    test('two pictures of the same text, words and choices differ in every random part: the salt and the IV', async () => {
        const { page } = await visitor(), texts = new Set(), salts = new Set(), ivs = new Set(); await sender(page); await put(page, TEXT); await page.click('#block-box summary')
        for (let i = 0; i < 3; i++) { await put(page, 'x'); await page.waitForSelector('#card[data-state=making]'); await put(page, TEXT); await page.waitForFunction(() => document.getElementById('card').dataset.state === 'ready' && document.getElementById('block').value); const t = await page.inputValue('#block'), b = fromText(t); texts.add(t); salts.add(Buffer.from(b.subarray(5, 21)).toString('hex')); ivs.add(Buffer.from(b.subarray(21, 33)).toString('hex')) }
        assert.deepEqual([texts.size, salts.size, ivs.size], [3, 3, 3])
    })
    test('older than ten minutes: it is made again before it is taken, so its end date is right, and a younger one is not', async () => {
        const at = Date.UTC(2026, 11, 22, 14, 0), { page } = await visitor({ at }); await sender(page); await put(page, TEXT); await live(page); const first = await src(page), until = () => page.textContent('#send-until')
        assert.match(await until(), /until 28 December 2026\.$/);          // the day that the picture names, not a second one (Issues__Send #749)
        await page.clock.setFixedTime(at + 9 * 60000); const same = await save(page); await page.click('#back-link'); assert.equal(await src(page), first); await page.clock.setFixedTime(at + 3 * 3600000)
        const later = await save(page); assert.notDeepEqual(later, same); await page.click('#back-link'); await on(page, 'make'); assert.notEqual(await src(page), first); assert.match(await until(), /until 28 December 2026\.$/)
    })
    test('a draft is only on the page: nothing is sent or kept while somebody types, and the word for the count is left once, by the last button', async () => {
        const v = await visitor(), { page } = v; await sender(page); await page.waitForLoadState('networkidle'); v.sent.length = 0; const words = await page.inputValue('#words'); for (const t of ['tulip', TEXT, 'tulip-ladder-43']) { await put(page, t); await live(page) } assert.deepEqual(v.sent.filter(s => !/jsQR/.test(s)), []); assert.deepEqual(v.kept, [])
        await save(page); await page.click('#back-link'); await save(page); assert.deepEqual(v.kept, []); await page.click('#told'); assert.deepEqual(v.kept, []); await page.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, x) { if (k === 'send.secret.done') name = (name || '') + x + ' '; return s.call(this, k, x) } }); await page.click('#next-made'); await page.waitForURL('**/secret/done/'); assert.equal(await page.evaluate(() => name), 'made '); for (const s of v.sent) assert.ok(!leaks(s, 'tulip-ladder-43') && !leaks(s, words))
    })
    test('the picture is an image of the page: the menu of the right button on it is there when it is ready and not while it is made, and then the words are one press away', async () => {
        const { page } = await visitor(); await sender(page); await put(page, TEXT); const menu = () => page.evaluate(() => !document.getElementById('card').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))); assert.equal(await menu(), true, 'no old picture'); await live(page); assert.ok(await page.isHidden('#to-say')); assert.equal(await menu(), false); assert.ok(await page.isVisible('#to-say'))
        assert.deepEqual(await page.evaluate(() => { const i = document.getElementById('card'); return [i.tagName, i.naturalWidth, i.naturalHeight, i.src.slice(0, 5), i.draggable] }), ['IMG', 1200, 1500, 'blob:', true]); const words = await page.inputValue('#words'); await page.click('#to-say'); assert.equal(await page.textContent('#say-words'), words)
    })
    test('typing 200 letters fast on a processor four times slower: no key waits long for the page', async () => {
        const { page, context } = await visitor(); await sender(page); await live(page, 'example'); await page.waitForLoadState('networkidle'); const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
        await page.evaluate(() => { window.long = []; window.late = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.long.push(Math.round(e.duration)) }).observe({ type: 'longtask' }); document.getElementById('secret').addEventListener('input', e => window.late.push(performance.now() - e.timeStamp)) })
        await page.focus('#secret'); for (let i = 0; i < 200; i++) { await page.keyboard.type('abcdefghij'[i % 10]); if (i % 40 === 39) await page.waitForTimeout(500 + i) }                 // with pauses that start a making, so that keys come in the middle of one
        await live(page); const { long, late } = await page.evaluate(() => ({ long: window.long, late: window.late })), most = Math.max(...late), sorted = [...late].sort((a, b) => a - b); console.log(`typing, four times slower: ${late.length} keys, the page answers after ${Math.round(sorted[100])} ms in the middle, ${Math.round(sorted[189])} for 95 of 100, ${Math.round(most)} at most; longest task ${Math.max(0, ...long)} ms`)
        assert.equal(late.length, 200); assert.ok(sorted[189] < 100, `${sorted[189]}`)                 // the numbers of this test are for a person to read. Its limit is wide, because a busy machine is slower
        assert.equal((await page.inputValue('#secret')).length, 200); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    })
    test('with no network it is made again after each change, as with one', async () => {
        const v = await visitor(), { page } = v, b = await visitor(); await sender(page); await page.waitForFunction(() => self.jsQR); await v.context.setOffline(true); v.sent.length = 0; const words = await page.inputValue('#words'); for (const text of ['one', 'two']) { await put(page, text); await opens(b.page, await standing(page), words, text) } assert.deepEqual(v.sent, []); assert.deepEqual(v.faults, [])
    })
})
describe('given: a picture from another window, and what one sees then (issue 406)', { concurrency: 3, skip: skip('given') }, () => {
    const TEXT = 'tulip-ladder-42', OWN = 'application/x-send-encrypted'
    /** What Chromium really takes along when a person drags the picture on this page: pressed and moved with the mouse, and held before it leaves the page. */
    async function drag(v) {
        const cdp = await v.context.newCDPSession(v.page); await cdp.send('Input.setInterceptDrags', { enabled: true }); const got = new Promise(ok => cdp.once('Input.dragIntercepted', e => ok(e.data)))
        await v.page.locator('#card').scrollIntoViewIfNeeded(); const b = await v.page.locator('#card').boundingBox(), mouse = (type, d) => cdp.send('Input.dispatchMouseEvent', { type, x: b.x + 60 + d, y: b.y + 60 + d, button: 'left', buttons: 1, clickCount: 1 }).catch(() => {})
        await mouse('mousePressed', 0); for (let i = 1; i < 6; i++) mouse('mouseMoved', 12 * i); const data = await got; await cdp.send('Input.setInterceptDrags', { enabled: false }); return data
    }
    /** And lets it go on another page, as the browser does. over: what to look at while it is above the page. */
    async function letGo(v, data, over = async () => {}) { const cdp = await v.context.newCDPSession(v.page), at = { x: 200, y: 300, data: { dragOperationsMask: 1, ...data } }; for (const type of ['dragEnter', 'dragOver']) await cdp.send('Input.dispatchDragEvent', { type, ...at }); await over(); await cdp.send('Input.dispatchDragEvent', { type: 'drop', ...at }) }
    const item = (mimeType, data) => ({ mimeType, data }), html = x => ({ items: [item('text/html', x)] }), shows = (page, what) => page.waitForFunction(t => document.getElementById('read-text').textContent === t, what, { timeout: WAIT })
    /** On the page that opens. */
    const reader = async (options = {}) => { const v = await visitor({ viewport: { width: 1280, height: 800 }, ...options }); await v.page.goto(base); await on(v.page, 'open'); return v }
    async function ready(off = true, text = TEXT) { const v = await visitor(); await sender(v.page); if (off) await oldLock(v.page, false); await v.page.fill('#secret', text); const words = await v.page.inputValue('#words'); await live(v.page); return { v, words } }

    test('dragged with the mouse from one window to another: the whole page takes it, the secret is there with no press, the picture beside it, and the examples are gone', async () => {
        const { v: a } = await ready(), b = await reader(); await a.page.evaluate(() => document.getElementById('card').addEventListener('dragstart', e => { window.dragged = { types: [...e.dataTransfer.types], files: [...e.dataTransfer.files].map(f => [f.type, f.size > 5000]) } }))
        const data = await drag(a), kinds = data.items.map(i => i.mimeType); assert.ok(kinds.includes('text/html') && kinds.includes(OWN) && !kinds.includes('text/plain'), kinds.join()); assert.deepEqual((await a.page.evaluate(() => window.dragged)).files, [['image/png', true]], 'and the picture itself, as a file'); assert.match(data.items.find(i => i.mimeType === 'downloadurl').data, /^image\/png:send-picture\.png:blob:/); assert.match(data.items.find(i => i.mimeType === OWN).data, /^s\.[\w-]+$/)
        await letGo(b, data, async () => { await b.page.waitForSelector('body.dropping'); assert.match(await b.page.evaluate(() => getComputedStyle(document.body, '::after').content), /Drop the picture here/) })
        await on(b.page, 'read'); await shows(b.page, TEXT); assert.ok(await b.page.isVisible('#given')); assert.equal(await b.page.locator('.h-hand:visible').count(), 0); assert.equal(await b.page.locator('body.dropping').count(), 0)
        if (!AWAY) { const p = await b.page.locator('#given').boundingBox(), t = await b.page.locator('#read-text').boundingBox(); assert.ok(p.x + p.width < t.x && p.height > 500 && p.y >= 0 && p.y + p.height <= 800 && t.y + t.height < 800, JSON.stringify([p, t])) }
        assert.match(await b.page.innerText('#read'), /Anyone else who has this picture can read it too\. So can the chat or e-mail service that carried it, unless the chat is end-to-end encrypted, and so can whoever has its backups\. Not sure who it is from\?/); await b.page.click('#hide'); assert.ok(!(await body(b.page)).includes('tulip')); assert.equal(await b.page.textContent('#read-text'), 'Hidden'); await b.page.click('#hide'); assert.equal(await b.page.textContent('#read-text'), TEXT)
        await clean(b, TEXT); await b.page.evaluate(() => dispatchEvent(new Event('pagehide'))); assert.equal(await b.page.evaluate(() => document.getElementById('given').width), 0)
    })
    test('each part of what is dragged is enough by itself: the file, the picture in the HTML, its address in this browser, and the encrypted text', async () => {
        const { v: a, words } = await ready(false), data = await drag(a), only = t => ({ items: data.items.filter(i => i.mimeType === t) }), png = await standing(a.page)
        for (const [name, give] of [['HTML', b => letGo(b, only('text/html'))], ['encrypted text', b => letGo(b, only(OWN))], ['file', b => drop(b.page, { data: png })],
            ['an address in this browser', async b => letGo(b, html(`<p>Hello</p><img alt="x" src='${await b.page.evaluate(b64 => URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/png' })), png.toString('base64'))}'>`))]]) {
            const b = await reader(); await give(b); await unlock(b.page, words, TEXT); assert.equal(await b.page.isVisible('#given'), name !== 'encrypted text', name); await clean(b, TEXT, words); await b.context.close()
        }
        const other = await ready(true, 'the file comes first'), file = await standing(other.v.page), b = await reader(); await b.page.evaluate(([b64, items]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x.png', { type: 'image/png' })); for (const i of items) d.setData(i.mimeType, i.data); document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) }, [file.toString('base64'), data.items]); await shows(b.page, 'the file comes first')
        // the first two in one: HTML before the text
        const c = await reader(), mixed = await drag(other.v); await letGo(c, { items: [...only(OWN).items, ...mixed.items.filter(i => i.mimeType === 'text/html')] }); await shows(c.page, 'the file comes first')
    })
    test('pasted: a file, and the picture in the HTML, also with the box for text in the middle', async () => {
        const { v: a } = await ready(), data = await drag(a), paste = (page, at, x) => page.evaluate(([at, x]) => { const d = new DataTransfer(); d.setData('text/html', x); document.querySelector(at).dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }, [at, x]), x = data.items.find(i => i.mimeType === 'text/html').data
        const b = await reader(); await paste(b.page, 'body', x); await shows(b.page, TEXT); const c = await reader(); await c.page.click('#have-one'); await paste(c.page, '#pasted', x); await shows(c.page, TEXT); await clean(c, TEXT)
    })
    test('HTML from a stranger never becomes a part of the page, and the address of a server in it is never asked for', async () => {
        const { v: a } = await ready(), data = await drag(a), good = /src="([^"]+)/.exec(data.items.find(i => i.mimeType === 'text/html').data)[1], b = await reader(), { page } = b, asked = []; await b.context.route('**/evil/**', r => { asked.push(r.request().url()); return r.abort() }); const count = () => page.evaluate(() => document.querySelectorAll('*').length), was = await count(); b.sent.length = 0
        for (const x of [`<img src="${home}evil/a.png">`, `<img src="https://example.com/evil/a.png" srcset="${home}evil/b.png 2x">`, `<img src="//example.com/evil/a.png">`, '<img src="blob:https://example.com/2f1c0b7e-0000-4000-8000-000000000000">', '<img src="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=">', '<img src="data:text/html;base64,PGI+">', `<a href="${good}">x</a>`, `<style>@import url(${home}evil/c.css)</style><iframe src="${home}evil/d"></iframe><script>window.bad = 1</script><img src=x onerror="window.bad = 1">`]) {
            await page.evaluate(() => { document.getElementById('open-error').replaceChildren() }); await letGo(b, html(x)); await page.waitForSelector('#open-error p'); assert.match(await page.innerText('#open-error'), /(no picture in that|the address of the picture, and not the picture itself)\.? ?[\s\S]*Nothing was opened/); assert.ok(await page.isHidden('#given'))
        }
        await page.evaluate(() => { document.getElementById('open-error').replaceChildren() }); assert.equal(await count(), was); assert.deepEqual(asked, []); assert.deepEqual(b.sent.filter(s => !/jsQR|blob:/.test(s)), [])
        await letGo(b, html(`<script>window.bad = 1</script><b id="stranger">x</b><img src="${home}evil/a.png" onerror="window.bad = 1"><img onload="window.bad = 1" src="${good}">`)); await shows(page, TEXT); assert.equal(await page.evaluate(() => window.bad ?? null), null); assert.equal(await page.locator('#stranger').count(), 0); assert.deepEqual(asked, [])
    })
    test('the two examples of the site itself, dragged from another window of it: the address alone is enough, and an address of another place is still not asked', async () => {
        const at = new URL(base).origin
        for (const name of ['saturn', 'monarch']) {          // for whoever has them since v0.2.46: they ask for nothing (#522 e)
            const b = await reader(), { page } = b; await letGo(b, { items: [...html(`<meta charset='utf-8'><img class="h-hand__a" src="${at}/assets/home/${name}.webp" alt="" width="720">`).items, item('text/uri-list', `${at}/assets/home/${name}.webp`)] })
            await on(page, 'read'); assert.match(await page.textContent('#read-text'), /The door code is 4071/, name)
        }
        const b = await reader(), asked = []; b.page.on('request', r => { if (/evil|other/.test(r.url())) asked.push(r.url()) })
        for (const src of ['https://evil.example/assets/home/saturn.webp', `${at}/other/saturn.webp`, `${at}/assets/../other/saturn.webp`, `${at}/assets/home/saturn.webp?other`]) { await b.page.evaluate(() => { document.getElementById('open-error').replaceChildren() }); await letGo(b, html(`<img src="${src}">`)); await b.page.waitForSelector('#open-error p') }
        assert.deepEqual(asked, [])
    })
    test('HTML of some megabytes that is made to be slow is answered at once, and a picture after it is still found', async () => {
        const v = await visitor(); await v.page.goto(base); const times = await v.page.evaluate(async () => { const { given } = await import('/assets/secret/given.mjs'), out = {}, n = 4e6, png = '<img alt="x" src="data:image/png;base64,AAAA">'
            for (const [name, x] of Object.entries({ 'many img': '<img '.repeat(n / 5), 'img and no end': '<img' + ' a'.repeat(n / 2), 'many src': '<img ' + ' src='.repeat(n / 5), 'src and spaces': '<img ' + ('src' + ' '.repeat(50)).repeat(n / 53), 'spaces': '<img' + ' '.repeat(n), 'data and no end': ('<img src="data:image/png;base64,' + 'A'.repeat(2000) + '!').repeat(n / 2033), 'one long data': '<img src="data:image/png;base64,' + 'A'.repeat(n) + '!' })) { const d = new DataTransfer(); d.setData('text/html', x + png); const t = performance.now(), got = given(d); out[name] = [Math.round(performance.now() - t), got.images.length] }
            return out })
        console.log('hostile HTML of 4 MB, ms and pictures: ' + JSON.stringify(times)); for (const [name, [ms, found]] of Object.entries(times)) { assert.ok(ms < 3000, `${name}: ${ms} ms`); assert.equal(found, 1, name) }
    })
    test('with a passphrase: the picture and the field for the words, with the focus in it, and then the secret beside the picture. A picture that is not ours stands there too, with what is wrong', async () => {
        const { v: a, words } = await ready(false), png = await standing(a.page), b = await reader(), { page } = b; await drop(page, { data: png }); await on(page, 'ask'); assert.ok(await page.isVisible('#given')); assert.equal(await page.evaluate(() => document.activeElement.id), 'phrase'); assert.equal(await page.locator('.h-hand:visible').count(), 0)
        await page.keyboard.type(words); await page.keyboard.press('Enter'); await on(page, 'read'); assert.equal(await page.textContent('#read-text'), TEXT); assert.ok(await page.isVisible('#given'))
        await drop(page, { data: await change(page, png, { also: 'hole' }) }); await page.waitForSelector('#open-error p'); assert.ok(await page.isVisible('#given')); assert.equal(await page.textContent('#read-text'), ''); await drop(page, { data: Buffer.from('x'), name: 'a.txt', type: 'text/plain' }); await page.getByText('This file is not a picture.').waitFor(); assert.ok(await page.isHidden('#given')); if (!AWAY) assert.ok(await page.locator('.h-hand').isVisible(), 'the examples are back')
    })
    test('after a drop in another window the page of the sender goes on to the words; a drag that nobody took changes nothing, and the page does not take its own picture', async () => {
        const { v, words } = await ready(false), { page } = v, end = effect => page.evaluate(effect => { const d = new DataTransfer(), c = document.getElementById('card'); c.dispatchEvent(new DragEvent('dragstart', { dataTransfer: d, bubbles: true, cancelable: true })); const over = new DragEvent('dragover', { dataTransfer: d, bubbles: true, cancelable: true }); document.body.dispatchEvent(over); const e = new DragEvent('dragend', { bubbles: true }); Object.defineProperty(e, 'dataTransfer', { value: { dropEffect: effect } }); c.dispatchEvent(e); return over.defaultPrevented || document.body.classList.contains('dropping') }, effect)
        assert.equal(await end('none'), false); assert.ok(await page.isVisible('#make')); await end('copy'); await on(page, 'say'); assert.equal(await page.textContent('#say-words'), words); assert.match(await page.innerText('#say-status'), /You dragged the picture out of this page/); assert.deepEqual(v.faults, [])
    })
})
for (const colorScheme of ['light', 'dark']) describe(`every screen, ${colorScheme}`, { concurrency: 3, skip: skip('screens-' + colorScheme) }, () => {
    for (const width of [390, 820, 1280])
        test(`every screen, ${colorScheme}, ${width} px: no sideways scroll, axe clean`, async () => {
            const { page } = await visitor({ colorScheme, viewport: { width, height: 844 } })
            const look = name => lookAt(page, `${colorScheme}-${width}-${name}`)
            const fresh = async to => { await page.goto('about:blank'); await page.goto(to) }
            await page.goto(base); await on(page, 'open'); await look('0-open'); await drop(page, { data: Buffer.from('x'), type: 'text/plain' }); await page.waitForSelector('#open-error p'); await look('0-problem'); await page.click(TO_MAKE); await on(page, 'make'); await look('1-make')
            await look('A-off'); await oldLock(page); await page.click('#save-picture'); await page.fill('#words', '1234'); await more(page); await look('make-errors')          // the sentence of #522 e, then the old words and their errors
            const { png, words } = await makePicture(page, { text: 'W'.repeat(LIMIT), gmail: true }), { link } = await makeLink(page); if (process.env.SHOTS) await writeFile(path.join(process.env.SHOTS, 'card-gmail.png'), png); await look('3-say'); await drop(page, { data: png }); await look('2-notice'); await page.click('#back-link'); await live(page); for (const d of ['#message-box', '#block-box']) await page.click(d + ' summary'); await look('2-ready'); await page.click('#to-say'); await page.click('#told'); await look('done')
            await fresh(base); await choose(page, png); await on(page, 'ask'); await look('4-ask'); await page.fill('#phrase', 'x'); await page.click('#ask-button'); await page.waitForSelector('#ask-error:not([hidden])'); await look('W1-wrong')
            await page.fill('#phrase', words); await page.click('#ask-button'); await on(page, 'read'); await look('5-read')
            const off = await makePicture(page, { off: true, qr: true }); if (process.env.SHOTS) await writeFile(path.join(process.env.SHOTS, 'card-open.png'), off.png); await look('B-send'); await page.click('#open-done'); await look('B-done'); await fresh(base); await choose(page, off.png); await on(page, 'read'); await look('C-read')
            await fresh(forge(link, b => { b[1] = 1 })); await on(page, 'ended'); await look('W2-ended')
            await fresh(link.slice(0, -5)); await on(page, 'paste'); await look('W3-damaged')
            await fresh(forge(link, b => { b[0] = 0x22 })); await on(page, 'unknown'); await look('W4-unknown'); await fresh(base + '#' + FOR_ONE); await on(page, 'person'); await look('W5-person')
            await fresh(base); await page.click('#have-one'); await look('paste')
        })
})

describe('/send/: a file is there at once, and one picture is looked at beside that', { concurrency: 4, skip: skip('send') }, () => {
    const said = page => page.innerText('#picture')
    /** With an access key, made up: without one the button stays off, whatever file is there (issue 293). */
    const withKey = () => ({ cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [{ name: 'send.sgit.ai.keyring.v1', value: JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value: 'made-up', endpoint: 'https://send.sgraph.ai' }] }) }] }] })
    const start = async options => { const v = await visitor({ storageState: withKey(), ...options }); await v.page.goto(home + 'send/'); await v.page.waitForFunction(() => document.querySelector('#vault-pick').options.length > 0, null, { timeout: WAIT }); return v }
    const listed = page => page.locator('#picked:not(.hidden) li').allInnerTexts()
    const answered = page => page.waitForSelector('#picture button:not(#it-is-mine)', { timeout: WAIT })          // that one stands there while a slow machine still looks
    /** Nothing but plain GETs for files, and the picture is in none of them and in no storage. */
    const quiet = async (v, png) => {
        for (const s of v.sent) assert.match(s, /^(GET\n|(?:blob:)?http:\/\/localhost:\d+\/[\w./-]*$|https:\/\/api\.send\.sgit\.ai\/v[\d.]+\/(send|vendor)\/[\w./-]*$)/)
        for (const s of v.sent) assert.ok(!leaks(s, png.toString('base64').slice(200, 240)) && !s.includes('s.E'))
        assert.deepEqual([...v.hosts].sort(), pin.served ? [new URL(base).origin] : [new URL(base).origin, pin.host]); assert.deepEqual(v.kept, []); assert.deepEqual(v.faults, [])
    }
    /** The page has looked: the same look, started later, is over too. */
    const looked = page => page.evaluate(async () => { const { glance } = await import('/assets/app/picture.js'); await glance(document.querySelector('#file').files[0] ?? new File([], 'x')); await new Promise(ok => setTimeout(ok, 100)) })
    const LINE = 'Did somebody send you this picture? Open it', silent = async (page, name, bytes = 0) => { assert.equal(await said(page), LINE, name); assert.equal(await page.locator('#picture button').count(), 0, name); assert.equal((await listed(page)).length, 1, name); assert.equal(await page.isEnabled('#go'), bytes <= 4 * 1024 * 1024 - 4096, `${name}, ${bytes} bytes: only its size may stop it`) }
    for (const [kind, k] of Object.entries(KINDS)) test(`${kind}: ours, dropped, pasted or chosen, is recognised beside the file, goes on to /secret/ in a note, and opens there at once (#385)`, async () => {
        const a = await visitor(), { png, words } = await makePicture(a.page, k)
        const ways = { drop: page => dropAt(page, '#drop', { data: png }), choose: page => choose(page, png), paste: page => alone(async () => { await putOnClipboard(page, png); await page.keyboard.press('Control+V'); await answered(page) }) }
        for (const [way, give] of Object.entries(ways)) {
            const v = await start(), { page } = v; await give(page); await answered(page)
            assert.match(await said(page), /This is one of our pictures[\s\S]*opens on its own page/, way); assert.equal((await listed(page)).length, 1)
            await page.click('#picture button'); await page.waitForURL(base); assert.doesNotMatch(await page.innerText('main'), /once more/)      // handed over in a note: nobody gives it twice (#385)
            assert.deepEqual(v.kept.splice(0), ['storage'], 'only the note, with what is encrypted'); await page.waitForFunction(() => sessionStorage.length === 0, null, { timeout: 10000 })          // and it is gone, when the code of that page has it
            await unlock(page, words, 'tulip-ladder-42'); await quiet(v, png)
        }
        const { page } = await start(); await choose(page, await change(page, png, jpeg(.6, { w: 800 })), 'chat.jpg', 'image/jpeg'); await answered(page); await page.getByRole('button', { name: 'Send it as a file' }).click(); assert.equal(await said(page), ''); assert.ok(await page.isEnabled('#go')); assert.match((await listed(page)).join(), /chat\.jpg/)
        await choose(page, await change(page, png, chat), 'screen.png'); await answered(page)          // and in a screenshot of a phone
    })
    test('an ordinary picture goes straight on: fourteen kinds, with a name, a size and no question', async () => {
        const v = await start(), { page } = v, a = await visitor(), { png } = await makePicture(a.page), foreign = modules('https://example.com/#menu'), dots = []; for (let r = 0; r < foreign.size; r++) for (let c = 0; c < foreign.size; c++) if (foreign.dark(r, c)) dots.push([r, c])
        const made = await page.evaluate(async dots => {
            let seed = 7; const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 | 0, (seed >>> 0) / 2 ** 32), W = 1800, H = 1200
            const corner = (k, x, y, u) => { for (const [colour, i] of [['#111', 0], ['#eee', 1], ['#111', 2]]) { k.fillStyle = colour; k.fillRect(x + i * u, y + i * u, (7 - 2 * i) * u, (7 - 2 * i) * u) } }
            const noise = (k, w, h) => { const d = k.createImageData(w, h); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : rnd() * 256; k.putImageData(d, 0, 0) }
            const kinds = {
                noise: k => noise(k, W, H),
                'soft noise, like a lawn': k => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; noise(c.getContext('2d'), 300, 200); k.drawImage(c, 0, 0, W, H) },
                'gradient, like a sky': k => { const g = k.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#124'); g.addColorStop(.6, '#fb7'); g.addColorStop(1, '#fff'); k.fillStyle = g; k.fillRect(0, 0, W, H) },
                'round shapes': k => { for (let i = 0; i < 1500; i++) { k.fillStyle = `hsl(${rnd() * 360} 50% ${rnd() * 100}%)`; k.beginPath(); k.arc(rnd() * W, rnd() * H, 4 + rnd() * 60, 0, 7); k.fill() } },
                'square shapes': k => { for (let i = 0; i < 1500; i++) { k.fillStyle = `hsl(${rnd() * 360} 50% ${rnd() * 100}%)`; k.fillRect(rnd() * W, rnd() * H, 4 + rnd() * 90, 4 + rnd() * 90) } },
                'a page of text': k => { k.fillStyle = '#111'; k.font = '22px serif'; for (let y = 40; y < H; y += 30) k.fillText('The quick brown fox jumps over 13 lazy dogs, OCR 8 B0 @ § # &. '.repeat(4), 40, y) },
                'windows of a house': k => { k.fillStyle = '#b86'; k.fillRect(0, 0, W, H); for (let x = 40; x < W; x += 130) for (let y = 40; y < H; y += 160) { k.fillStyle = '#eee'; k.fillRect(x, y, 80, 110); k.fillStyle = '#223'; k.fillRect(x + 10, y + 10, 60, 90) } },
                'a chess board': k => { k.fillStyle = '#111'; for (let x = 0; x < W / 100; x++) for (let y = 0; y < H / 100; y++) if (x + y & 1) k.fillRect(x * 100, y * 100, 100, 100) },
                'a fence': k => { k.fillStyle = '#222'; for (let x = 0; x < W; x += 36) k.fillRect(x, 0, x % 108 ? 12 : 24, H) },
                'two squares like the corners of a code': k => { corner(k, 200, 200, 12); corner(k, 900, 200, 12) },
                'three of them, and nothing between': k => { corner(k, 200, 200, 12); corner(k, 700, 200, 12); corner(k, 200, 700, 12) },
                'a wall of such tiles': k => { for (let x = 20; x < W - 90; x += 110) for (let y = 20; y < H - 90; y += 110) corner(k, x, y, 11) },
                "somebody else's QR code": k => { k.fillStyle = '#000'; for (const [r, c] of dots) k.fillRect(500 + c * 14, 200 + r * 14, 14, 14) },
            }, out = []
            for (const [name, draw] of Object.entries(kinds)) for (const type of ['image/jpeg', 'image/png'].slice(0, name === 'noise' ? 1 : 2)) { const c = document.createElement('canvas'); c.width = W; c.height = H; const k = c.getContext('2d'); k.fillStyle = '#eee'; k.fillRect(0, 0, W, H); draw(k); out.push([name, type, c.toDataURL(type, .85).split(',')[1]]) }
            return out
        }, dots)
        assert.equal(new Set(made.map(m => m[0])).size, 13); made.push(['our own card, damaged', 'image/png', (await change(a.page, png, { also: 'hole' })).toString('base64')])
        for (const [name, type, b64] of made) {
            const bytes = Buffer.from(b64, 'base64'); await choose(page, bytes, 'holiday', type); assert.match(await said(page), /^(Looking at the picture first: is it one that somebody sent you\?|Did somebody send you this picture\? Open it)$/, name + ' at once'); assert.equal((await listed(page)).length, 1, name + ' at once'); await looked(page); await page.waitForSelector('#send-form:not([data-looking])', { timeout: WAIT }); await silent(page, `${name}, ${type}`, bytes.length); assert.match((await listed(page)).join(), /holiday [\d.]+ (KB|MB)/)
        }
        await quiet(v, png)
    })
    test('the picture of a public key and of a private key: the question as before, and a private key is taken out again', async () => {
        const v = await start(), { page } = v, key = which => readFile(path.join(WWW, `test-agents/crumb/${which}-key.png`))
        await choose(page, await key('private')); await answered(page); assert.match(await said(page), /PRIVATE key. We did not keep it/); assert.deepEqual(await listed(page), []); assert.ok(await page.isDisabled('#go')); assert.equal(await page.evaluate(() => document.querySelector('#file').files.length), 0)
        await choose(page, await key('public')); await answered(page); assert.match(await said(page), /picture of a public key/); assert.equal((await listed(page)).length, 1)
        await page.getByRole('button', { name: 'Encrypt something for them' }).click(); assert.deepEqual(await listed(page), []); assert.ok(await page.isChecked('input[name=who][value=person]')); assert.deepEqual(v.faults, [])
    })
    test('"Encrypt something for them": there is a place for the words, a line says for whom, and what comes out opens with that key alone (#543)', async () => {
        const v = await start(), { page } = v, key = which => readFile(path.join(WWW, `test-agents/crumb/${which}-key.png`)); const forThem = async () => { await choose(page, await key('public')); await answered(page); await page.getByRole('button', { name: 'Encrypt something for them' }).click(); await page.waitForSelector('#to-notice:not(.hidden)') }
        await forThem(); await page.fill('#start-text', 'x'); await page.click('#start-again'); assert.ok(await page.isChecked('input[name=who][value=person]') && await page.isVisible('#to-notice'), 'a new start is still for them, and says so'); await page.click('#more summary'); await page.check('input[name=who][value=open]'); await page.waitForSelector('#to-notice', { state: 'hidden' })
        await forThem(); assert.match(await page.innerText('#to-notice'), /^For Crumb, a test agent\. Type a secret or choose a file\. Everybody can read it: made-up content only\.$/); assert.ok(await page.isVisible('#start-text')); assert.equal(await page.evaluate(() => document.activeElement.id), 'start-text')
        await page.fill('#start-text', '9 loaves for Thursday'); await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT }); const [d] = await Promise.all([page.waitForEvent('download'), page.click('#live-save')]), text = await readFile(path.join(WWW, 'test-agents/crumb/private-key.txt'), 'utf8')
        const opened = await page.evaluate(async ([b64, pem]) => { const load = p => import(p), { loadPicture } = await load('/assets/secret/picture.mjs'), { readPicture } = await load('/assets/secret/kinds/index.mjs'), { open } = await load('/assets/secret/api.mjs'), { loadApi } = await load('/assets/app/api.js'), send = await loadApi(), bytes = await readPicture(await loadPicture(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]))); return (await open(bytes, { privateKey: (await send.keys.importPrivateKey(pem)).privateKey })).text }, [(await readFile(await d.path())).toString('base64'), text])
        assert.equal(opened, '9 loaves for Thursday'); assert.deepEqual(v.faults, [])
    })
    test('pressing the button while it looks: a private key does not go out, and a look that hangs does not hold the file back', async () => {
        for (const [name, hang, want] of [['private', false, /PRIVATE key/], ['public', true, /access key|EAUTH|server/]]) {
            const v = await start(), { page } = v; let let_go; const held = new Promise(ok => { let_go = ok }); await v.context.route('**/assets/secret/kinds/index.mjs', async r => { await held; return r.fallback() }); await v.context.route('https://send.sgraph.ai/**', r => r.abort())      // nothing goes to the real server
            await choose(page, await readFile(path.join(WWW, `test-agents/crumb/${name}-key.png`))); assert.ok(await page.isEnabled('#go')); const before = v.sent.length; if (!hang) await page.evaluate(() => { const f = window.setTimeout; window.setTimeout = (g, ms, ...a) => f(g, ms === 3000 ? 6e5 : ms, ...a) })      // a busy machine is slower
            assert.ok(!await page.isVisible('#go'), 'nothing to send while it looks (#839)'); await page.click('#it-is-mine'); await page.click('#go'); if (!hang) await page.locator('#progress', { hasText: 'Looking at the picture first' }).waitFor(); assert.ok(!v.sent.slice(before).some(s => /POST|PUT/.test(s)))
            if (!hang) let_go()
            if (hang) { await page.waitForFunction(() => document.querySelector('#progress').className.includes('error'), null, { timeout: WAIT }); assert.match(await page.innerText('#progress'), want); let_go() } else { await answered(page); assert.match(await said(page), want); assert.deepEqual(await listed(page), []); assert.equal(await page.innerText('#progress'), '') }
            await v.context.close()
        }
    })
    test('a photo of 20 MB: its name is there at once, and only small copies are looked at', async () => {
        const v = await start(), { page } = v
        const r = await page.evaluate(async () => {
            const c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = 6000; c.height = 4000; n.width = n.height = 1000; const k = n.getContext('2d'), d = k.createImageData(1000, 1000); let x = 1; for (let i = 0; i < d.data.length; i++) { x = Math.imul(x, 1664525) + 1013904223 | 0; d.data[i] = i % 4 === 3 ? 255 : x >>> 24 } k.putImageData(d, 0, 0)
            const q = c.getContext('2d'); for (let i = 0; i < 24; i++) q.drawImage(n, i % 6 * 1000, Math.floor(i / 6) * 1000); const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)); c.width = 0
            const looks = [], kept = []; const f = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function (...a) { const i = f.apply(this, a); looks.push(Math.max(i.width, i.height)); return i }
            const g = window.createImageBitmap; window.createImageBitmap = async (...a) => { const m = await g(...a); kept.push(Math.max(m.width, m.height)); return m }; const whole = Blob.prototype.arrayBuffer; let read = 0; Blob.prototype.arrayBuffer = function () { read = Math.max(read, this.size); return whole.call(this) }
            const t = new DataTransfer(), i = document.querySelector('#file'); t.items.add(new File([b], 'beach.jpg', { type: 'image/jpeg' })); i.files = t.files; i.dispatchEvent(new Event('change', { bubbles: true })); const atOnce = document.querySelector('#picked').innerText
            const { glance } = await import('/assets/app/picture.js'); await glance(i.files[0]); return { size: b.size, atOnce, looks, kept, read }
        })
        assert.ok(r.size > 15e6, String(r.size)); assert.match(r.atOnce, /beach\.jpg [\d.]+ MB/); assert.ok(r.looks.length && r.looks.every(n => n <= 1600), r.looks.join()); assert.ok(r.kept.every(n => n <= 1600), r.kept.join()); assert.ok(r.read <= 256 * 1024, 'the photo is not read whole: ' + r.read)
        assert.match(await page.innerText('#many-note'), /^This file is [\d.]+ MB\. A file has to be under 4 MB, also in a vault\. What you can do$/); assert.ok(await page.isDisabled('#go')); await page.locator('#more').evaluate(d => { d.open = true }); await choice(page, 'input[name=where][value=vault]'); assert.ok(await page.isDisabled('#go'), 'a vault does not take it either (issue 277)'); await choice(page, 'input[name=where][value=transfer]')
        await choice(page, 'input[name=who][value=passphrase]'); assert.match(await page.innerText('#many-note'), /^This file is [\d.]+ MB\. A file has to be under 4 MB/); assert.ok(await page.isDisabled('#go')); await choice(page, 'input[name=who][value=open]'); assert.ok(await page.isDisabled('#go'))
        await choose(page, Buffer.from('x'), 'small.txt', 'text/plain'); assert.ok(await page.isHidden('#many-note')); assert.ok(await page.isChecked('input[name=where][value=transfer]'))
    })
    test('cut, or of a kind we cannot read: it is a file to send like any other', async () => {
        const a = await visitor(), { png } = await makePicture(a.page), { page } = await start()
        for (const [data, more] of [[png.subarray(0, 900), {}], [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), { name: 'a.svg', type: 'image/svg+xml' }]]) { await dropAt(page, '#drop', { data, ...more }); await looked(page); await silent(page, more.name ?? 'cut') }
    })
    test('every other file, and several at once, are listed at once as before, and a slow look at a picture does not come back', async () => {
        const v = await start(), { page } = v, text = { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') }, image = { name: 'b.png', mimeType: 'image/png', buffer: Buffer.from('b') }
        await page.setInputFiles('#file', text); assert.equal((await listed(page)).length, 1); assert.equal(await said(page), '')
        await page.setInputFiles('#file', [text, image]); await page.waitForFunction(() => /files\.zip 2 files, 2 B/.test(document.querySelector('#picked').innerText)); assert.equal((await listed(page)).length, 1); assert.deepEqual(await page.locator('#several li .mono').allTextContents(), ['a.txt', 'b.png']); assert.equal(await said(page), '')
        let let_go; const held = new Promise(ok => { let_go = ok }); await v.context.route('**/assets/secret/picture.mjs', async r => { await held; return r.fallback() })
        await page.setInputFiles('#file', image); assert.match((await listed(page)).join(), /b\.png/); await page.setInputFiles('#file', text)
        const done = page.waitForResponse('**/kinds/qr.mjs').catch(() => {}); let_go(); await done; await page.evaluate(() => import('/assets/secret/kinds/index.mjs')); await page.evaluate(() => new Promise(ok => setTimeout(ok, 50)))
        assert.equal(await said(page), ''); assert.match((await listed(page)).join(), /a\.txt/)
    })
    test('Share a secret goes to the first step, and a link from before with a passphrase that is opened on /open/ goes on to /secret/, and opens there', async () => {
        const v = await start(), { page } = v; await page.getByRole('main').getByRole('link', { name: 'Share a secret' }).click(); await on(page, 'make'); assert.equal(page.url(), home + 'secret/share/')
        const { link, words } = await makeLink(page); await page.goto(home + 'open/' + link.slice(link.indexOf('#'))); await page.waitForURL('**/secret/'); await on(page, 'ask'); await page.fill('#phrase', words); await page.click('#ask-button'); await on(page, 'read'); assert.equal(await page.textContent('#read-text'), 'tulip-ladder-42')
    })
    test('when the code of /secret/ does not load, it says so', async () => {
        const { context, page } = await visitor(); await context.route('**/send/send-secret.js', r => r.abort()); await page.goto(base); await on(page, 'broken'); assert.ok(await page.isHidden('#open'))
    })
    test('/secret/ stores nothing and offers no theme, but follows the one that was chosen', async () => {
        const { page } = await start({ colorScheme: 'dark' }); assert.equal(await page.locator('[data-theme-pick]').count(), 2); await page.evaluate(() => localStorage.setItem('sgit.send.ui.theme', 'day'))
        await page.goto(base); await on(page, 'open'); assert.equal(await page.getAttribute('html', 'data-theme'), 'day'); assert.equal(await page.locator('[data-theme-pick]').count(), 0)
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 820, 1280]) test(`/send/, ${colorScheme}, ${width} px: no sideways scroll, axe clean`, async () => {
        const a = await visitor(), { png } = await makePicture(a.page), { page } = await start({ colorScheme, viewport: { width, height: 844 } })
        const look = name => lookAt(page, `${colorScheme}-${width}-${name}`)
        await look('send'); await choose(page, png); await answered(page); await look('send-ours')
    })
})
