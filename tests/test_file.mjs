/* test_file.mjs: sending a file, from the moment it is chosen to the other side (issue 418): it is seen before, while and after it goes, a bar says the truth, Cancel leaves nothing behind,
 * and it is handed over as one picture, or as a link and a picture with the key. Against a pretend Google and the server in memory. Every file and name is made up.
 *   PART=look, going, ways, open, strangers or looks    AXE and SHOTS as in browser.mjs */
import test, { after, before, describe } from 'node:test'
import assert from 'node:assert/strict'
import { writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { start, end, visitor, says, send, api, origin, go, toSend, look, give, saved, picture, ready, takePicture, countSteps, choice, oldWords, WAIT, oldLock, stepsNow, onClipboard } from './browser.mjs'
import { pretend } from './pretend-google.mjs'
import { oldLink } from './old-link.mjs'
import { parts } from './stop.mjs'
import { pt } from './lang.mjs'

const { run: part } = parts('look', 'going', 'ways', 'open', 'strangers', 'looks'), cleanup = []
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
const photo = { name: 'harbour-at-dusk.jpg', mimeType: 'image/jpeg' }, latin = text => Buffer.from(text, 'latin1'); let PHOTO
before(async () => {
    await start(); const v = await visitor(); await go(v.page, '/404.html')          // a photo of a sunset that never was
    PHOTO = photo.buffer = Buffer.from(await v.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#27407a'); g.addColorStop(.6, '#f0a060'); g.addColorStop(.61, '#1d4a66'); g.addColorStop(1, '#0c2a40'); x.fillStyle = g; x.fillRect(0, 0, 1200, 900); x.fillStyle = '#ffd98c'; x.beginPath(); x.arc(800, 480, 70, 0, 7); x.fill(); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(255,255,255,${(i * 37 % 100) / 1000})`; x.fillRect(i * 7919 % 1200, i * 104729 % 900, 2, 2) } return c.toDataURL('image/jpeg', .9).split(',')[1] }), 'base64'); await v.context.close()
})
after(async () => { for (const f of cleanup) f(); await end() })

const google = o => pretend(o, { origin, cleanup })
async function person(g, options) {
    const v = await visitor(options); if (g) await v.context.addInitScript(s => { try { localStorage.setItem('send.sgit.ai.google-test', s) } catch { /* the page of the pretend Google */ } }, JSON.stringify(g.settings)); return v
}
const card = page => page.waitForSelector('#file-card[data-state=ready]', { state: 'attached', timeout: WAIT })          // on a phone only the step that is next stands open (#839)
/** A page with one file chosen, through Google and signed in, or through Send. */
async function chosen(v, file, { by = 'google' } = {}) {
    const { page } = v; await toSend(page)
    if (by === 'google') { const [p] = await Promise.all([page.waitForEvent('popup'), page.dispatchEvent('#google-sign-in', 'click')]); await p.click('#yes'); await page.waitForSelector('#signed-as:not(.hidden)') }
    await page.setInputFiles('#file', file); await page.waitForSelector('#go:enabled'); if (by === 'google') assert.ok(await page.isChecked('input[name=via][value=google]'))
}
async function sent(v, file, options) { await chosen(v, file, options); await v.page.click('#go'); await card(v.page) }
const take = async page => { if (!await page.isVisible('#give-save')) await page.locator('.give-steps li', { has: page.locator('#give-save') }).locator('.step-title').click(); return saved(page, () => page.click('#give-save')) }
const way = async (page, value) => { await page.check(`input[name=hand][value=${value}]`); await card(page) }
const address = page => page.textContent('#address-link')
const ring = page => page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.find(e => e.kind === 'send-transfer'))
/** What a chat does with a picture: 1,080 pixels, and JPEG. */
async function chat(png) {
    const { page } = await visitor(); await go(page, '/404.html')
    const b64 = await page.evaluate(async b64 => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), c = document.createElement('canvas'), k = 1080 / i.height; c.width = i.width * k; c.height = 1080; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72).split(',')[1] }, png.toString('base64'))
    await page.context().close(); return picture(Buffer.from(b64, 'base64'), 'IMG-0001.jpg', 'image/jpeg')
}
const opened = async (page, bytes, name) => { await page.waitForSelector('#save-file', { timeout: WAIT }); const d = await saved(page, () => page.click('#save-file')); assert.equal(d.name, name); assert.ok(d.body.equals(bytes), 'byte for byte') }
/** What the pictures of the page say about themselves, as somebody hears it. */
const alt = page => page.getAttribute('#file-card', 'alt')

if (part('look')) describe('after sending: three steps, and one of them is next (#839)', { concurrency: 1 }, () => {
    const now = page => page.$eval('.give-steps', e => [...e.children].map(l => l.className)), title = page => page.innerText('#result h2'), current = page => page.$$eval('.give-steps [aria-current=step]', l => l.map(e => e.id))
    test('on a computer: copy, send, they open it; the heading says what is left; a new choice starts again; below stand the file and where it is', async () => {
        const g = await google(), v = await person(g, { viewport: { width: 1280, height: 900 } }), { page } = v; await sent(v, photo)
        assert.deepEqual(await page.$$eval('.give-steps h3', e => e.map(x => x.innerText.replace(/^Step\s+\S\s*/, ''))), ['Copy the picture', 'Paste it in your chat with them', 'They open it']); assert.equal(await title(page), 'Now give them the picture'); assert.deepEqual(await now(page), ['now', '', '']); assert.deepEqual(await current(page), ['step-1'])
        assert.match(await page.innerText('#sent-name'), /^harbour-at-dusk\.jpg is encrypted, and in your Google Drive\. Nobody knows of it yet\.$/); assert.equal(await page.locator('#result .btn:visible', { hasText: /^Copy the picture$/ }).count(), 1, 'one button to copy it'); assert.ok(!await page.isVisible('#i-sent-it')); assert.ok(!await page.isVisible('main > h2'), 'nothing else of the page'); assert.equal(await page.$eval('main > .badge-line', e => getComputedStyle(e).display === 'none'), false, 'but the line of a new badge')
        await page.locator('#step-3 .step-title').press('Enter')
        assert.equal(await title(page), 'Now give them the picture')
        assert.deepEqual(await current(page), ['step-1'])
        assert.deepEqual(await now(page), ['', '', 'now'])
        assert.deepEqual(await page.locator('.give-steps .step-title i').allTextContents(), ['1', '2', '3'])
        assert.ok(!await page.isVisible('#their-turn'))
        await page.click('#give-copy'); await says(page, '#give-says', /Picture copied/); assert.equal(await title(page), 'Now paste it in your chat'); assert.deepEqual(await now(page), ['done', 'now', '']); assert.ok(await page.isVisible('#give-copy'), 'once more, if one wants'); assert.ok(await page.$eval('.step-chat img', i => i.naturalWidth > 0))
        await page.click('#i-sent-it'); assert.equal(await title(page), 'Done. Now it is their turn'); assert.deepEqual(await now(page), ['done', 'done', 'now']); assert.match(await page.innerText('#their-turn'), /does not learn when they open it/); assert.ok(!await page.isVisible('#give-intro')); assert.ok(await page.evaluate(() => document.activeElement === document.querySelector('#result h2')))
        await way(page, 'two'); assert.equal(await title(page), 'Now give them the link and the picture'); assert.deepEqual(await now(page), ['now', '', '']); assert.ok(await page.isVisible('#step-1 #address-link')); assert.ok(await page.isVisible('#step-2 #give-copy')); await page.click('#copy-link'); await page.waitForSelector('#step-2.now', { timeout: WAIT })
        assert.ok(await page.isHidden('#where-it-is')); const [kept] = await Promise.all([page.waitForEvent('download'), page.click('#give-save')]); await page.waitForSelector('#where-it-is:not(.hidden)', { timeout: WAIT }); assert.equal(await page.innerText('#where-it-is'), `Look for the picture in your downloads. Its name begins with ${kept.suggestedFilename().replace('.png', '')}.`, 'the name of the file that was saved (#1324)')
        assert.match(await page.innerText('#your-file'), /Your Google Drive, encrypted[\s\S]*See the encrypted file in my Google Drive[\s\S]*Take it back/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a link stays ready after cancelling Share or refusing Copy, then advances on success (#839)', async () => {
        const g = await google(), v = await person(g, PHONE), { page } = v
        await v.context.addInitScript(() => {
            Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('Cancelled', 'AbortError') } })
            if (navigator.clipboard) navigator.clipboard.writeText = async () => { throw new DOMException('Refused', 'NotAllowedError') }
        })
        await sent(v, photo)
        await way(page, 'two')
        for (const id of ['#share-link', '#copy-link']) {
            await page.click(id)
            await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 700))) // past the old 600 ms timer
            assert.deepEqual(await current(page), ['step-1'])
            assert.deepEqual(await now(page), ['now', '', ''])
            assert.equal(await title(page), 'Now give them the link and the picture')
            assert.ok(await page.isVisible(id))
        }
        await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: async () => {} }) })
        await page.click('#share-link')
        await page.waitForSelector('#step-2.now', { timeout: WAIT })
        assert.deepEqual(await current(page), ['step-2'])
        assert.equal(await title(page), 'Now send the picture in another chat')
        assert.deepEqual(v.faults, [])
        await v.context.close()
    })
    test('on a phone only the next step stands open, a press opens another; a film can be watched from this page; nothing of it is asked of a server', async () => {
        const g = await google(), v = await person(g, { viewport: { width: 390, height: 844 } }), { page } = v; await sent(v, { name: 'made-up.mp4', mimeType: 'video/mp4', buffer: randomBytes(4000) })
        assert.ok(await page.isVisible('#give-save')); assert.ok(!await page.isVisible('.step-chat')); await take(page); assert.equal(await title(page), 'Now send it in your chat'); assert.ok(!await page.isVisible('#give-save')); assert.ok(await page.isVisible('#i-sent-it'))
        await page.focus('#step-1 .step-title'); await page.keyboard.press('Enter'); assert.ok(await page.isVisible('#give-save')); let asked = 0; page.on('request', r => { if (!/^(blob|data):/.test(r.url())) asked++ }); await page.click('#play-it'); assert.match(await page.getAttribute('#your-file video', 'src'), /^blob:/); assert.equal(asked, 0); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await v.context.close()
    })
    test('while the page looks at a picture, nothing is offered to send; then it is, or the picture opens; one may go on at once', async () => {
        const v = await visitor({ token: true }), { page } = v; let free, held = new Promise(ok => { free = ok }); await toSend(page); await page.route('**/assets/app/picture-file-look.js', async r => { await held; await r.continue() })
        await page.setInputFiles('#file', photo); await page.waitForSelector('#looking-at', { timeout: WAIT }); for (const id of ['#go', '#via-box', '#more']) assert.ok(!await page.isVisible(id), id); await page.waitForSelector('#it-is-mine', { timeout: WAIT }); await page.click('#it-is-mine'); assert.ok(await page.isVisible('#go')); assert.ok(!await page.isVisible('#looking-at')); assert.match(await page.innerText('#picture'), /Did somebody send you this picture/)
        await page.click('#drop, #change-file').catch(() => {}); await page.setInputFiles('#file', photo); await page.waitForSelector('#looking-at', { timeout: WAIT }); free(); await page.waitForSelector('#go:enabled', { timeout: WAIT }); assert.ok(!await page.isVisible('#looking-at')); await v.context.close()
    })
})

test('two pictures for two chats (#522 step two): the file card holds the data half only, the key picture the key; nothing on the page holds both; the keyring keeps the data half; one alone opens nothing; the two open the file', async () => {
    const v = await person(null, { token: true }), { page } = v, bytes = randomBytes(3000)
    await v.context.addInitScript(() => { const s = globalThis.crypto?.subtle; if (!s) return; const out = s.exportKey.bind(s); globalThis.keysMade = []; s.exportKey = async (f, k) => { const r = await out(f, k); if (f === 'raw' && r.byteLength === 32) keysMade.push(btoa(String.fromCharCode(...new Uint8Array(r))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')); return r } })          // every key of 43 characters that the page makes, for the test below
    await toSend(page); await choice(page, 'input[name=who][value=pair]'); await page.setInputFiles('#file', { name: 'made-up.bin', mimeType: 'application/octet-stream', buffer: bytes }); await page.waitForSelector('#go:enabled'); await page.click('#go')
    await page.waitForSelector('#pair-part img', { timeout: WAIT }); await page.waitForSelector('#pair-key img', { timeout: WAIT })
    for (const hidden of ['#hand-ways', '#two-link', '#old-link', '#file-live']) assert.ok(!await page.isVisible(hidden), `${hidden} is not there in this way`)
    assert.match(await page.innerText('#pair-kept'), /does not keep the key picture/)
    await page.waitForFunction(() => /\/s\./.test(JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.find(e => e.kind === 'send-transfer')?.value ?? ''), null, { timeout: WAIT })
    const kept = (await ring(page)).value, half = Buffer.from(kept.split('/s.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64')
    assert.equal(half.subarray(0, 5).toString('latin1'), 'part.', 'the keyring keeps the data half, never the key half'); assert.match((await ring(page)).link, /#[A-Za-z0-9]{8,32}$/, 'the link is the address alone, with no key')
    const keys = await page.evaluate(() => globalThis.keysMade), seen = await page.evaluate(() => document.documentElement.outerHTML + [...document.querySelectorAll('input, textarea')].map(i => i.value).join(' ')), entry = await ring(page)
    assert.ok(keys.length > 0, 'the file key was seen being made'); for (const k of keys) { assert.ok(!seen.includes(k), 'the file key is nowhere on the page, in no attribute and no input (security)'); assert.ok(!entry.value.includes(k) && !(entry.link ?? '').includes(k), 'nor in the keyring') }
    const one = await saved(page, () => page.click('#save-pair-part')), two = await saved(page, () => page.click('#save-pair-key'))
    const other = await visitor(); await go(other.page, '/open/'); await other.page.setInputFiles('#open-picture', picture(one.body, one.name))
    await other.page.waitForSelector('#pair-next', { timeout: WAIT }); assert.match(await other.page.innerText('#open-box'), /one half|key picture|the picture with the/i, 'one alone opens nothing')
    await other.page.setInputFiles('#open-picture', picture(two.body, two.name)); await opened(other.page, bytes, 'made-up.bin')
    assert.deepEqual(v.faults, []); assert.deepEqual(other.faults, []); await other.context.close(); await v.context.close()
})

/** A short movie, made in the browser: green, with a white square that moves. And whether a picture of it is green, at a place where the square never is. */
const clipOf = async page => Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d'), r = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm;codecs=vp8' }), parts = []; r.ondataavailable = e => parts.push(e.data); let n = 0; const t = setInterval(() => { x.fillStyle = '#17806f'; x.fillRect(0, 0, 320, 180); x.fillStyle = '#fff'; x.fillRect(n++, 40, 40, 40) }, 40); r.start(); await new Promise(ok => setTimeout(ok, 800)); r.stop(); await new Promise(ok => { r.onstop = ok }); clearInterval(t); const b = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (const c of b) s += String.fromCharCode(c); return btoa(s) }), 'base64')
const green = c => [...c.getContext('2d').getImageData(300, 160, 1, 1).data].slice(0, 3).some(x => x > 20)
if (part('look')) {
    test('a photo is seen before it goes, while it goes and after it; and it is never on the picture that is handed over', async () => {
        const g = await google({ slow: 700 }), v = await person(g, PHONE), { page } = v; await chosen(v, photo)
        await page.waitForSelector('#send-form #look img', { timeout: WAIT }); assert.equal(await page.getAttribute('#look img', 'alt'), 'The picture harbour-at-dusk.jpg'); assert.ok(await page.$eval('#look img', i => i.naturalWidth > 300)); assert.match(await page.innerText('#picked'), /harbour-at-dusk\.jpg/)
        await page.click('#go'); await page.waitForSelector('#send-form[data-sending]'); assert.ok(await page.isVisible('#look img')); assert.match(await page.innerText('#look'), /harbour-at-dusk\.jpg/); assert.equal(await page.innerText('#stage-title'), 'Sending')
        for (const at of ['#go', '#more', '#via-box', '#picked', '#start-again', '#signed-as', '#goes', '#google-what']) assert.ok(await page.isHidden(at), at + ' is out of the way')
        assert.deepEqual(await page.$$eval('#send-form button, #send-form a, #send-form input', all => all.filter(x => x.checkVisibility()).map(x => x.id)), ['send-cancel'], 'one button, and it is Cancel')
        await card(page); assert.ok(await page.isVisible('#result #look img')); const says = await alt(page); assert.match(says, /A photo for you\. .* 20\d\d\. \d+ KB\. In Google Drive, encrypted\. Anyone with this picture can open it, at send\.sgit\.ai\./); assert.ok(!/harbour/.test(says))
        await page.click('#again'); assert.equal(await page.locator('#look').count(), 0, 'and it goes with the next one'); assert.deepEqual(v.faults, [])
    })
    test('a text as its first lines, a movie as its first image, a folder as its first pictures; and a sign with the kind for everything else, also for a photo that this browser cannot show', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html')
        const movie = await clipOf(page)
        await toSend(page); const one = async (name, buffer) => { await page.setInputFiles('#file', { name, mimeType: '', buffer }); await page.waitForFunction(n => document.querySelector('#look strong')?.textContent === n, name, { timeout: WAIT }) }
        await one('notes.txt', Buffer.from('First line, é\n' + '<b>second</b> line\n'.repeat(9000))); assert.match(await page.innerText('.look-text'), /^First line, é\n<b>second<\/b> line/); assert.ok((await page.innerText('.look-text')).length < 800)
        await one('long.txt', Buffer.from('é'.repeat(70000) + 'x')); assert.equal(await page.locator('.look-text').count(), 1, 'a text that is cut in the middle of a letter is still a text')
        await one('clip.webm', movie); assert.deepEqual(await page.$eval('#look canvas', c => [c.width, c.height, c.getAttribute('aria-label')]), [320, 180, 'The first image of the movie clip.webm']); assert.ok(await page.$eval('#look canvas', green), 'and not a black one'); assert.equal(await page.locator('video').count(), 0)
        for (const [name, bytes, kind] of [['IMG_0042.HEIC', latin('\0\0\0\x18ftypheic\0\0\0\0mif1heic'), 'HEIC picture'], ['plan.pdf', latin('%PDF-1.7 made up'), 'PDF document'], ['torn.jpg', latin('\xff\xd8\xff\xe0 not whole'), '.jpg file'], ['data.bin', randomBytes(900), '.bin file'], ['nothing.txt', Buffer.alloc(0), 'Empty file']]) { await one(name, bytes); const sign = await page.innerText('.look-sign'); assert.ok(sign.includes(kind) || name === 'torn.jpg', `${name}: ${sign}`); assert.ok(await page.isVisible('.look-end')) }
        await page.setInputFiles('#file', [photo, { ...photo, name: 'two.jpg' }, { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') }]); await page.waitForSelector('.look-tiles canvas', { timeout: WAIT }); assert.equal(await page.locator('.look-tiles canvas').count(), 2); assert.match(await page.textContent('#look figcaption'), /files\.zip 3 files/); assert.deepEqual(v.faults, []); assert.equal(v.sent.filter(s => /POST|PUT/.test(s)).length, 0, 'nothing is uploaded to look at it')
    })
    test('a movie in a browser that paints late: its first image all the same, and when it never paints the sign and no black picture', async () => {
        for (const late of [true, false]) {
            const v = await visitor(), { page } = v; await go(page, '/404.html'); const clip = await clipOf(page)
            await v.context.addInitScript(late => {          // what a busy browser does now and then: "seeked" comes, and there is nothing to draw until the image is painted
                const ready = new WeakSet(), draw = CanvasRenderingContext2D.prototype.drawImage, ask = HTMLVideoElement.prototype.requestVideoFrameCallback
                CanvasRenderingContext2D.prototype.drawImage = function (x, ...a) { if (!(x instanceof HTMLVideoElement) || ready.has(x)) return draw.call(this, x, ...a) }
                HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) { return ask.call(this, (now, about) => { if (late) setTimeout(() => { ready.add(this); f(now, about) }, 200) }) }
            }, late)
            await toSend(page); await page.setInputFiles('#file', { name: 'clip.webm', mimeType: 'video/webm', buffer: clip }); await page.waitForSelector(late ? '#look canvas' : '#look .look-sign', { timeout: WAIT })
            if (late) assert.ok(await page.$eval('#look canvas', green), 'its first image'); else { assert.match(await page.innerText('#look .look-sign'), /movie/); assert.equal(await page.locator('#look canvas').count(), 0) }
            assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('with the keyboard, Enter and Space: the area opens the choice of a file, "or a folder" the choice of a folder, and Paste asks once for what was copied, and says what to do when the browser refuses (#594)', async () => {
        for (const at of ['/', '/pt/', '/send/']) {
            const v = await visitor(), { page } = v; await v.context.addInitScript(() => { window.asks = 0; navigator.clipboard.read = async () => { window.asks++; throw new DOMException('no', 'NotAllowedError') } }); const opened = []; page.on('filechooser', c => opened.push(c.element().getAttribute('id')))
            await page.goto(origin + at); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.waitForSelector('#choose-folder:not(.waits)', { timeout: WAIT })
            for (const key of ['Enter', 'Space']) for (const [on, want, asks] of [['.drop', ['file'], 0], ['#choose-folder', ['folder'], 0], ['#paste-button', [], 1]]) {
                opened.length = 0; await page.evaluate(() => { window.asks = 0 }); await page.locator(on).first().focus(); await page.keyboard.press(key); await page.waitForTimeout(300)
                assert.deepEqual([(await Promise.all(opened)), await page.evaluate(() => window.asks)], [want, asks], `${at} ${key} on ${on}`)
                if (asks) { assert.match(await page.innerText('#paste-says'), /Ctrl/); assert.equal(await page.evaluate(() => document.activeElement.id), 'start-text') }
            }
            assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('"Paste" and "or a folder" are there before the code is, paler and in their place; a press before that goes on when it is', async () => {
        const v = await visitor(), { page } = v; let free; const held = new Promise(ok => { free = ok }); await v.context.route('**/assets/app/send.js', async r => { await held; return r.continue() }); await go(page, '/')
        const at = () => page.evaluate(() => ['.drop-btn', '#paste-button', '#choose-folder'].map(s => { const { x, y, width } = document.querySelector(s).getBoundingClientRect(); return [x, y + scrollY, width].map(Math.round) })), pale = () => page.$eval('#paste-button', b => getComputedStyle(b).visibility + ' ' + getComputedStyle(b).opacity)
        assert.equal(await pale(), 'visible 0.7'); const before = await at(); await page.evaluate(() => navigator.clipboard.writeText('a made-up secret')); await page.click('#paste-button', { force: true }); assert.equal(await page.inputValue('#start-text'), ''); free()
        await page.waitForFunction(() => document.querySelector('#secret-text').value === 'a made-up secret', null, { timeout: WAIT }); await page.click('#start-again'); assert.equal(await pale(), 'visible 1'); await page.waitForTimeout(200); assert.deepEqual(await at(), before); assert.deepEqual(v.faults, [])
    })
}
if (part('going')) {
    test('50 MB: the bar moves and says the truth, the page does not stand still while it encrypts, and it opens', { timeout: 200000 }, async () => {
        const buffer = Buffer.concat([Buffer.from('made up '), randomBytes(50 * 1048576)]), g = await google({ slow: 60, drops: 3 }), v = await person(g), { page } = v; await countSteps(v.context); const at = await mkdtemp(path.join(tmpdir(), 'send-')); cleanup.push(() => rm(at, { recursive: true, force: true })); await writeFile(path.join(at, 'large.bin'), buffer); await chosen(v, path.join(at, 'large.bin'))
        await page.evaluate(() => { window.seen = []; window.gaps = []; window.busy = []; new PerformanceObserver(l => window.busy.push(...l.getEntries().map(e => [performance.timeOrigin + e.startTime, performance.timeOrigin + e.startTime + e.duration]))).observe({ type: 'longtask' }); let last = performance.now(); const bar = document.querySelector('#send-bar'), look = () => { const now = performance.now(), text = bar.getAttribute('aria-valuetext'); if (document.querySelector('[data-sending]')) { if (now - last > 50) window.gaps.push([performance.timeOrigin + last, performance.timeOrigin + now]); if (window.seen.at(-1)?.[0] !== text) window.seen.push([text, bar.hasAttribute('value') ? bar.value : null]) } last = now; requestAnimationFrame(look) }; look() })
        // The browser hands over the encrypted 50 MB in one piece, and the page stands still for that. How long depends on the machine, so the limit is made of plain copies of 50 MB on an idle page beside it. In 66 good runs at GitHub with Chromium 153, on
        // machines where one copy took 22 to 111 ms, the longest moment was near 64 ms and 2.9 copies, and never above 0.8 of this limit. A page that stands still twice as long is above it in nearly all of them (Issues__Send #534)
        const { page: idle } = await person(null); await go(idle, '/404.html'); const copy = async () => (await idle.evaluate(() => { const from = new Uint8Array(50 * 1048576).fill(7); return [1, 2, 3].map(() => { const began = performance.now(), to = new Uint8Array(from.length + 12); to.set(from, 12); return performance.now() - began }) })).sort((a, b) => a - b)[1], first = await copy()
        // And a busy machine holds frames back by itself. So the idle page writes down when it had none either, and only the time in which it had some, and ours had none, counts as ours. Our code cannot
        // hold the idle page up: it is a process of its own, and does nothing. What is taken off is said, and the limit stays (run 52805162719: 459 ms, on a machine where a copy took 29 ms)
        await idle.evaluate(() => { window.gaps = []; let last = performance.now(); const look = () => { const now = performance.now(); if (now - last > 50) window.gaps.push([performance.timeOrigin + last, performance.timeOrigin + now]); last = now; requestAnimationFrame(look) }; look() })
        await page.click('#go'); await card(page); const still_ = await idle.evaluate(() => window.gaps), one = Math.max(first, await copy()), seen = await page.evaluate(() => window.seen), gaps = await page.evaluate(() => window.gaps), both = ([a, b]) => still_.reduce((n, [c, d]) => n + Math.max(0, Math.min(b, d) - Math.max(a, c)), 0), whole = Math.max(0, ...gaps.map(([a, b]) => b - a)), worst = Math.max(0, ...gaps.map(g => g[1] - g[0] - both(g))), [from, to] = gaps.find(g => g[1] - g[0] - both(g) === worst) ?? [0, 0], ran = (await page.evaluate(() => window.busy)).reduce((n, [c, d]) => n + Math.max(0, Math.min(to, d) - Math.max(from, c)), 0)
        assert.deepEqual(seen[0], ['Encrypting', null], 'no number while nothing can be counted'); const steps = seen.filter(([t]) => /^Sending, /.test(t)); assert.ok(steps.length > 8, `it moves: ${steps.length}`); for (const [text, value] of steps) { const [, n, all] = /^Sending, (\d+) of (\d+) MB$/.exec(text); assert.equal(all, '51'); assert.ok(Math.abs(value * 50.0001 - n) < 1.1, `${text} at ${value}`) }
        assert.ok(seen.some(([t]) => /^The connection was lost\. Carrying on from where it stopped\.$/.test(t))); const still = `the longest moment with no new frame was ${Math.round(worst)} ms, or ${(worst / one).toFixed(1)} copies of 50 MB; one takes ${Math.round(one)} ms on this machine now. With the time in which an idle page had none either: ${Math.round(whole)} ms. In that moment our page itself was busy for ${Math.round(ran)} ms`; console.log(`# ${still}`); const most = 120 + 4.5 * one; assert.ok(worst < most, `${still}. The most is ${Math.round(most)} ms`)
        assert.equal((await stepsNow(page, 5)).filter(([s]) => s === 'file.sent').length, 1)
        const b = await person(g); await go(b.page, '/'); await b.page.waitForLoadState('networkidle'); await b.page.setInputFiles('#got-file', picture((await take(page)).body)); await opened(b.page, buffer, 'large.bin'); assert.deepEqual([...v.faults.filter(f => !/ERR_/.test(f)), ...b.faults], [])
    })
    test('Cancel stops at each moment, nothing stays in the Drive, the file is still chosen, and it can go again', { timeout: 200000 }, async () => {
        const buffer = randomBytes(5 * 1048576), g = await google({ slow: 900 }), v = await person(g), { page } = v; await chosen(v, { name: 'plan.bin', mimeType: '', buffer }); const uploads = () => g.log.filter(r => r.method === 'POST' && r.url.startsWith('/upload')).length
        const stop = async (when, words = /^Stopped\. Nothing was (sent|saved in your Drive)\.$/) => { await page.click('#go'); await when(); await page.click('#send-cancel'); await page.waitForSelector('#send-form:not([data-sending])', { timeout: WAIT }); assert.match(await page.innerText('#progress'), words); assert.match(await page.innerText('#picked'), /plan\.bin/); await page.waitForSelector('#look'); assert.ok(await page.isEnabled('#go')); assert.ok(await page.isHidden('#result')) }
        const until = f => async () => { for (let i = 0; i < 400 && !f(); i++) await page.waitForTimeout(25); assert.ok(f()) }, put = n => until(() => [...g.sessions.values()].at(-1)?.kept >= n), arrived = n => until(() => g.log.filter(r => r.method === 'PUT').length >= n)
        // while it encrypts: the work of the browser takes longer here than it does
        await page.evaluate(() => { const real = SubtleCrypto.prototype.encrypt; window.fast = () => { SubtleCrypto.prototype.encrypt = real }; SubtleCrypto.prototype.encrypt = async function (...a) { await new Promise(ok => setTimeout(ok, 1500)); return real.apply(this, a) } })
        await stop(async () => { await page.waitForSelector('#send-form[data-sending]') }); assert.equal(uploads(), 0, 'nothing went to Google'); await page.evaluate(() => window.fast())
        await stop(put(2 * 1048576)); assert.equal(g.files.size, 0)
        // the last piece is with Google already, and its answer is not here yet
        const n = g.log.filter(r => r.method === 'PUT').length; await stop(arrived(n + 3)); await page.waitForTimeout(1200); assert.equal(g.files.size, 0, 'also when the last piece had arrived')
        // and here Google has the whole file, and only its answer is missing
        g.o.late = 3000; await stop(until(() => g.files.size === 1)); assert.equal(g.files.size, 0, 'also when the file was there'); g.o.late = 0
        // while it is shared
        g.o.slow = 0; let free; const held = new Promise(ok => { free = ok }); await v.context.route(/\/permissions\?fields=id$/, async r => { if (r.request().method() === 'POST') await held; return r.continue() })
        await stop(async () => { await until(() => g.files.size === 1)(); setTimeout(free, 700) }); assert.equal(g.files.size, 0); assert.ok(g.deleted >= 1); await v.context.unroute(/\/permissions\?fields=id$/)
        // Google does not let it be deleted: into the bin. And not even that: the name is said
        const again = async (o, words) => { Object.assign(g.o, o); let go; const wait = new Promise(ok => { go = ok }); await v.context.route(/\/permissions\?fields=id$/, async r => { if (r.request().method() === 'POST') await wait; return r.continue() }); const n = g.files.size; await stop(async () => { await until(() => g.files.size === n + 1)(); setTimeout(go, 700) }, words); await v.context.unroute(/\/permissions\?fields=id$/) }
        await again({ noDelete: true }, /in the bin of your Drive/); assert.ok([...g.files.values()].at(-1).trashed)
        await again({ noDelete: true, noBin: true }, /could not remove the encrypted file\. It is in your Drive, as "Send, encrypted file, /); assert.ok(![...g.files.values()].at(-1).permissions.some(p => p.type === 'anyone'))
        Object.assign(g.o, { noDelete: false, noBin: false }); g.files.clear(); await page.click('#go'); await card(page); assert.equal(g.files.size, 1); assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.length)), 1, 'nothing that was stopped is in the keyring'); assert.deepEqual(v.faults.filter(f => !/Failed to load resource/.test(f)), [])
    })
    for (const [lang, options, at] of [['English', {}, ''], ['Portuguese', { locale: 'pt-PT' }, '/pt']]) test(`${lang}: a server that does not answer after Cancel: the page says so, and nothing that it cannot know; then what happened (#528)`, async () => {
        const v = await visitor({ token: true, ...options }), { page } = v, say = t => lang === 'English' ? t : pt(t); let free, there; const held = new Promise(ok => { free = ok }), came = new Promise(ok => { there = ok })
        await chosen(v, { name: 'plan.bin', mimeType: '', buffer: randomBytes(1 * 1048576) }, { by: 'send', at }); await v.context.route('**/api/transfers/**', async r => { if (r.request().method() === 'OPTIONS') return r.continue(); there(); await held; return r.continue().catch(() => {}) })
        const title = () => page.textContent('#stage-title'), progress = t => page.waitForFunction(t => document.querySelector('#progress').textContent === t, t, { timeout: WAIT })
        await page.click('#go'); await came; await page.click('#send-cancel'); assert.equal(await title(), say('Cancellation requested')); await progress(say('Stopping')); assert.equal(await page.evaluate(() => document.activeElement.id), 'progress', 'whoever works with the keys stays at what is said'); assert.ok(await page.isDisabled('#send-cancel'))
        await progress(say('Cancellation is still unconfirmed. Check your connection and keep this tab open.')); assert.equal(await title(), say('Cancellation requested')); assert.ok(await page.isVisible('#send-form[data-sending]'), 'no result while nobody knows it')
        free(); await page.waitForSelector('#send-form:not([data-sending])', { timeout: WAIT }); await progress(say('Stopped. Nothing was sent.')); assert.equal(await title(), say('Send a file')); await v.context.close()
    })
    test('through Send: the bar, and Cancel takes back what the server had; a connection that breaks says so', async () => {
        const v = await visitor({ token: true }), { page } = v, file = { name: 'plan.bin', mimeType: '', buffer: randomBytes(3 * 1048576) }, n = api.transfers.size, left = () => [...api.transfers.values()].slice(n).filter(t => t.meta.status !== 'deleted' && t.payload).length; await chosen(v, file, { by: 'send' })
        for (const step of ['create', 'upload', 'complete']) {
            let free; const held = new Promise(ok => { free = ok }); let there; const came = new Promise(ok => { there = ok }); await v.context.route(`**/api/transfers/${step}**`, async r => { if (r.request().method() !== 'POST') return r.continue(); there(); await held; return r.continue().catch(() => {}) })
            await page.click('#go'); await came; if (step === 'upload') await says(page, '#progress', /^(Sending, [\d.]+ of 3\.0 MB|Almost there)$/); await page.click('#send-cancel'); setTimeout(free, 300); await page.waitForSelector('#send-form:not([data-sending])', { timeout: WAIT }); assert.equal(await page.innerText('#progress'), 'Stopped. Nothing was sent.', step); await v.context.unroute(`**/api/transfers/${step}**`); assert.equal(left(), 0, step); assert.match(await page.innerText('#picked'), /plan\.bin/)
        }
        await v.context.route('**/api/transfers/upload/**', r => r.abort()); await page.click('#go'); await says(page, '#progress', /No connection to the server\. The sending was not finished/); await v.context.unroute('**/api/transfers/upload/**')
        await page.click('#go'); await card(page); assert.match(await alt(page), /A file for you\..* 3 MB\. At Send, encrypted\. It works until \d/); assert.ok(!v.faults.some(f => /Policy|TypeError/.test(f)), String(v.faults))
    })
}
if (part('ways')) {
    test('how it is handed over is chosen after the sending, and nothing is sent again; no address has a key in it before somebody asks for the old link; the keyring follows', { timeout: 200000 }, async () => {
        const g = await google({}), v = await person(g), { page } = v; await countSteps(v.context); await sent(v, photo); const uploads = () => g.log.filter(r => ['POST', 'PUT'].includes(r.method)).length, n = uploads()
        const [f] = g.files.values(), where = `g.${f.id}`, bare = (await ring(page)).value.split('/')[1]; assert.match(bare, /^[\w-]{43}$/); assert.equal((await ring(page)).link, `${origin}/open/#${where}`)
        const nowhere = async () => { const all = await page.evaluate(() => [location.href, ...[...document.querySelectorAll('a')].map(a => a.href), document.querySelector('#result').textContent].join('\n')); assert.ok(!all.includes(bare), 'the key is on the page') }
        await nowhere(); const A = await take(page); assert.equal(A.name, 'send-file.png'); await way(page, 'two'); const B = await take(page), link = await address(page); assert.equal(B.name, 'send-key.png'); assert.equal(link, `${origin}/open/#${where}`); await nowhere(); assert.match(await alt(page), /The key to a file, \d+ KB\. It opens the file for whoever also has the link\. .* Click the link that you got\. Then drop this picture there\. The link has to start with https:\/\/send\.sgit\.ai\/\. /, 'with the slash: a link to send.sgit.ai.example.com is not ours (#722)')
        // each alone opens nothing: what is in the picture of way B, read as a stranger with our own code would
        const inside = await page.evaluate(async b64 => { const { inPicture } = await import('/assets/app/picture.js'), found = await inPicture(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x.png', { type: 'image/png' })); return { kind: found.kind, sealed: [...found.sealed] } }, B.body.toString('base64')); assert.equal(inside.kind, 'file')
        const text = (await send.secret.open(Uint8Array.from(inside.sealed))).text; assert.match(text, new RegExp(`^1\\nfor\\.[0-9a-f]{4}\\n${bare}$`)); assert.ok(!text.includes(f.id))
        const alone = await person(g); await go(alone.page, link); await alone.page.waitForSelector('#key-picture', { state: 'attached' }); assert.equal(await alone.page.innerText('#link-title'), 'Now drop the picture with the key here'); assert.ok(!alone.sent.some(s => s.includes(g.base)), 'Google gets no visit before a press'); await alone.page.click('#ask-state'); await says(alone.page, '#file-state', /^It is there, [\d.]+ KB, encrypted\.$/); assert.equal(await alone.page.locator('#save-file').count(), 0)
        // with a passphrase
        await oldWords(page); await card(page); const words = await page.inputValue('#phrase'); assert.equal(await page.innerText('#result .words'), words); await page.waitForFunction(() => /\/s\./.test(JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries[0].value), null, { timeout: WAIT })
        let e = await ring(page); assert.match(e.label, /harbour-at-dusk\.jpg \(with a passphrase\) \(in your Google Drive\)/); assert.ok(!JSON.stringify(e).includes(bare) && !JSON.stringify(e).includes(words)); assert.equal(await send.secret.openKey(e.value.split('/')[1], { passphrase: words }), bare); await nowhere()
        await page.fill('#phrase', 'cat'); await page.waitForSelector('#file-card[data-state=words]', { timeout: WAIT }); assert.equal(await page.innerText('#file-card-says'), 'Choose better words for the passphrase'); await page.click('#give-save'); await says(page, '#give-says', /Choose better words/)
        // for one person
        const pair = await send.keys.makeKeyPair(), print = await send.keys.fingerprint(pair.publicKey); await page.check('input[name=who][value=person]'); await page.fill('#their-key', await send.keys.publicKeyText(pair.publicKey)); await page.waitForSelector('#their-print', { timeout: WAIT }); await card(page); assert.match(await alt(page), new RegExp(`Only their key opens it\\. .*Encrypted for the key ${print}`)); await page.waitForFunction(p => JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries[0].label.includes(p), print, { timeout: WAIT }); e = await ring(page); assert.equal(await send.secret.openKey(e.value.split('/')[1], { privateKey: pair.privateKey }), bare)
        // and back, with the old link
        await page.check('input[name=who][value=open]'); await card(page); await page.waitForFunction(() => /\/[\w-]{43}$/.test(JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries[0].value), null, { timeout: WAIT }); await nowhere(); assert.equal(await oldLink(page), `${origin}/open/#${where}/${bare}`); assert.equal((await ring(page)).link, `${origin}/open/#${where}/${bare}`)
        assert.equal(uploads(), n, 'nothing was sent again'); assert.deepEqual((await stepsNow(page, 5)).filter(([s]) => s === 'file.sent'), [['file.sent']], 'one file, counted once'); assert.ok(!v.sent.some(s => s.includes(bare)))
        await page.click('.take-back > summary'); await page.click('#take-back'); await says(page, '#result', /does not open any more/); assert.ok(f.trashed); assert.ok(await page.isVisible('#send-form')); assert.ok(await page.isVisible('#send-form #look img')); assert.equal(await page.locator('#more #who-box').count(), 1, 'the box went back into the form'); assert.deepEqual([...v.faults, ...alone.faults], [])
    })
    test('who changes their mind after a picture is out is told that it still opens the file; and the browser asks before a sending, or a picture that nobody has, is lost', { timeout: 200000 }, async () => {
        const g = await google({ slow: 900 }), v = await person(g, { accept: false }), { page } = v; let asked = 0; page.on('dialog', d => { if (d.type() === 'beforeunload') asked++ }); const leave = async () => { const n = asked; await page.evaluate(() => { location.href = '/404.html' }); await page.waitForTimeout(600); return asked - n }, told = () => page.innerText('#gave-before')
        await chosen(v, { name: 'plan.bin', mimeType: '', buffer: randomBytes(5 * 1048576) }); await page.click('#go'); await page.waitForSelector('#send-form[data-sending]'); assert.equal(await leave(), 1, 'while it goes')
        await card(page); assert.equal(await leave(), 1, 'nobody has the picture yet'); assert.ok(!await page.isVisible('#gave-before'))
        await take(page); assert.ok(!await page.isVisible('#gave-before')); await oldWords(page); await card(page); assert.match(await told(), /can still open the file, with nothing else/)
        await page.check('input[name=who][value=open]'); await card(page); assert.ok(!await page.isVisible('#gave-before')); await way(page, 'two'); assert.match(await told(), /can still open the file, with nothing else/); await way(page, 'one')
        await page.goto(origin + '/404.html'); assert.equal(asked, 2, 'somebody has it: no question'); await v.context.close()
    })
    test('the link with everything in it counts as given when it stands there: who chooses a passphrase after it is told', { timeout: 200000 }, async () => {
        const v = await visitor({ token: true }), { page } = v; await toSend(page); await page.setInputFiles('#file', photo); await page.click('#go'); await card(page); const before = () => page.isVisible('#gave-before')
        await page.evaluate(() => { document.querySelector('#more-ways').open = true; document.querySelector('#old-link').open = true }); await page.waitForSelector('#old-link .mono, #old-link svg', { timeout: WAIT }); assert.ok(!await before(), 'it opens as the picture does')
        await page.evaluate(() => { document.querySelector('#old-link').open = false; document.querySelector('#who-more').open = true }); await oldWords(page); await card(page); assert.match(await page.innerText('#gave-before'), /a picture or a link before this one\. Whoever has it can still open the file, with nothing else/)
        await page.check('input[name=who][value=open]'); await card(page); assert.ok(!await before()); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('what was chosen before the sending is kept: an old passphrase; the next file starts again with no words; copied and dragged, and another drawing', async () => {
        const v = await visitor({ token: true }), { page } = v; await toSend(page); await page.setInputFiles('#file', photo); await oldWords(page); const words = await page.inputValue('#phrase'); await page.click('#go'); await card(page)
        assert.equal(await page.innerText('#result .words'), words); assert.match(await alt(page), /It asks for the words/); assert.match((await ring(page)).value, /\/s\./)
        await page.click('#give-copy'); await says(page, '#give-says', /Picture copied/); const size = (await onClipboard(page)).png.length; assert.ok(size > 20000)
        await page.evaluate(() => { document.querySelector('#more-ways').open = true; document.querySelector('#drawings').open = true }); await page.waitForSelector('.art-picker input[name=artwork]', { timeout: WAIT }); await page.check('.art-picker input[name=artwork][value="1"]'); await card(page); assert.match(await alt(page), /butterfly/i)
        await page.click('#again'); assert.equal(await page.locator('#more #who-box').count(), 1); await page.setInputFiles('#file', { ...photo, name: 'two.jpg' }); await page.click('#go'); await card(page); assert.equal(await page.locator('#result .words').count(), 0, 'the next file is for whoever has the picture again: no words (#522 e)'); assert.deepEqual(v.faults, [])
    })
}
if (part('open')) {
    test('on another device, after a chat made the picture smaller: one picture, on the home page, and it stands beside the file; no address has the key', { timeout: 200000 }, async () => {
        const g = await google({}), a = await person(g); await sent(a, photo); const A = await chat((await take(a.page)).body)
        for (const [at, options] of [['/', PHONE], ['/', {}], ['/open/', PHONE], ['/secret/', {}]]) {
            const b = await person(g, options), { page } = b; await go(page, at); await page.waitForLoadState('networkidle')
            if (at === '/') await page.setInputFiles('#got-file', A); else await give(page, 'drop', A, 'main')
            await page.waitForSelector('#open-box .file-picture', { timeout: WAIT }); assert.equal(new URL(page.url()).pathname + new URL(page.url()).hash, '/open/'); assert.ok(await page.isVisible('#given'), 'the picture is there too'); const [card, file] = await Promise.all(['#given', '#open-box .file-picture'].map(x => page.locator(x).boundingBox())); if (!options.isMobile) assert.ok(card.x + card.width < file.x + 5, 'beside it')
            await opened(page, PHOTO, photo.name); const kept = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, history.length])); assert.ok(!/pass-on/.test(kept)); assert.ok(!b.sent.some(s => /\/open\/#|key=[\w-]{43}/.test(s))); assert.deepEqual(b.faults, [], at); await b.context.close()
        }
        // into the box that sends, as somebody does who does not look: it opens as well
        const c = await person(g), { page } = c; await go(page, '/'); await page.waitForSelector('#vault-pick option', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#send-form #file', A); await opened(page, PHOTO, photo.name)
        const d = await person(g); await toSend(d.page); await d.page.setInputFiles('#file', A); await says(d.page, '#picture', /It opens a file that somebody sent you/); await d.page.getByRole('button', { name: 'Open it' }).click(); await opened(d.page, PHOTO, photo.name)
    })
    /** The home page, where send.js comes only when the page goes on to `to`: then it starts while the note for that page waits. The page there comes a moment later. */
    async function late(b, to) {
        let now, asked = 0; const { page } = b, held = new Promise(ok => { now = ok }), started = page.waitForResponse('**/app/send.js', { timeout: WAIT }); started.catch(() => {})
        await b.context.route('**/app/send.js', async r => { await held; return r.fallback() }); await b.context.route('**' + to, async r => { asked++; now(); await started; await new Promise(ok => setTimeout(ok, 700)); return r.fallback() })
        await page.goto(origin + '/', { waitUntil: 'commit' }); await page.waitForSelector('#choose:not([hidden])', { timeout: WAIT }); return () => asked
    }
    const noNote = async page => assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'read once')
    test('on a slow connection too: a part of the home page that starts only when the picture goes on does not take it away, for a file and for a secret; and after Back another picture opens', async () => {
        const g = await google({}), a = await person(g); await sent(a, photo); const A = await chat((await take(a.page)).body), one = await person(null); await go(one.page, '/secret/share/'); await one.page.waitForSelector('#art-picker:not([hidden])', { timeout: WAIT }); await one.page.fill('#secret', 'tulip-ladder-42'); await oldLock(one.page); const words = await one.page.inputValue('#words'); await ready(one.page); const S = picture((await takePicture(one.page)).body)
        const reads = async (page, w) => { await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); assert.ok(await page.isVisible('#given'), 'the picture is there too'); await noNote(page); await page.fill('#phrase', w); await page.click('#ask-button'); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await page.textContent('#read-text'), 'tulip-ladder-42') }
        const b = await person(g), asked = await late(b, '/open/'); await b.page.setInputFiles('#got-file', A); await opened(b.page, PHOTO, photo.name); assert.ok(asked()); assert.equal(new URL(b.page.url()).pathname, '/open/'); await noNote(b.page)
        await b.page.goBack(); await b.page.waitForSelector('#choose:not([hidden])', { timeout: WAIT }); await b.page.setInputFiles('#got-file', S); await b.page.waitForURL('**/secret/', { timeout: WAIT }); await reads(b.page, words); assert.deepEqual(b.faults, [])
        const c = await person(null), went = await late(c, '/secret/'); await c.page.setInputFiles('#got-file', S); await c.page.waitForURL('**/secret/', { timeout: WAIT }); await reads(c.page, words); assert.ok(went()); assert.deepEqual(c.faults, [])
    })
    test('with words and for one person, both ways, after a chat', { timeout: 250000 }, async () => {
        const b = await visitor(), owner = b.page; await go(owner, '/keys/'); await owner.click('#make-key', { timeout: WAIT }); await owner.waitForSelector('#file-offer', { timeout: WAIT });          // a first key starts the persona: its file is offered, not a backup (#843 c)
        await owner.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); const theirs = await owner.textContent('#receive-key')
        const a = await visitor({ token: true }), { page } = a; await sent(a, photo, { by: 'send' }); await page.evaluate(() => { document.querySelector('#who-more').open = true })
        await oldWords(page); await card(page); const words = await page.inputValue('#phrase'), A1 = await chat((await take(page)).body); await way(page, 'two'); const B1 = await chat((await take(page)).body), link = await address(page)
        await page.check('input[name=who][value=person]'); await page.fill('#their-key', theirs); await page.waitForSelector('#their-print', { timeout: WAIT }); await card(page); const B2 = await chat((await take(page)).body); await way(page, 'one'); const A2 = await chat((await take(page)).body)
        const w = await visitor(), stranger = w.page; await go(stranger, '/open/'); await stranger.waitForLoadState('networkidle'); await give(stranger, 'drop', A1, 'main'); await stranger.waitForSelector('#unlock-phrase', { timeout: WAIT }); await stranger.fill('#unlock-phrase', 'not these words at all'); await stranger.click('#unlock button'); await says(stranger, '#unlock-says', /did not open/); assert.ok(!w.sent.some(s => s.includes('/api/transfers')), 'nothing is asked for before the words are right'); await stranger.fill('#unlock-phrase', words); await stranger.click('#unlock button'); await opened(stranger, PHOTO, photo.name)
        await go(stranger, link); await stranger.waitForSelector('#ask-state'); assert.equal(await stranger.innerText('#file-state').catch(() => ''), ''); await stranger.click('#ask-state'); await says(stranger, '#file-state', /^[\d.]+ KB, encrypted\.$/); await give(stranger, 'paste', B1, 'main'); await stranger.waitForSelector('#unlock-phrase', { timeout: WAIT }); await stranger.fill('#unlock-phrase', words); await stranger.click('#unlock button'); await opened(stranger, PHOTO, photo.name)
        for (const P of [A2, B2]) { await go(stranger, P === B2 ? link : '/open/'); await stranger.waitForLoadState('networkidle'); await give(stranger, 'drop', P, 'main'); await stranger.waitForSelector('#no-key', { timeout: WAIT }); assert.equal(await stranger.locator('#save-file').count(), 0); await go(owner, P === B2 ? link : '/open/'); await owner.waitForLoadState('networkidle'); await give(owner, 'drop', P, 'main'); await opened(owner, PHOTO, photo.name) }
        assert.deepEqual([...a.faults, ...b.faults, ...w.faults], [])
    })
    test('a link and a picture: the wrong picture, the picture first and then the link, the key as text; and one that can be opened only once waits for a press', { timeout: 200000 }, async () => {
        const a = await visitor({ token: true }), { page } = a; await toSend(page); await page.setInputFiles('#file', photo); await page.evaluate(() => { document.querySelector('#more').open = true }); await page.selectOption('#downloads', '1'); await page.click('#go'); await card(page); const once = picture((await take(page)).body)
        await page.click('#again'); await page.selectOption('#downloads', '0'); await page.setInputFiles('#file', { name: 'two.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.click('#go'); await card(page); await way(page, 'two'); const B = picture((await take(page)).body), link = await address(page), key = (await ring(page)).value.split('/')[1]
        const w = await visitor(), p = w.page; await go(p, '/open/'); await p.waitForLoadState('networkidle'); await give(p, 'drop', once, 'main'); await p.waitForSelector('#get-row:not(.hidden) #get', { timeout: WAIT }); assert.equal(await p.locator('#save-file').count(), 0, 'opening uses it up, so it waits'); assert.ok(!w.sent.some(s => s.includes('/download/'))); await p.click('#get'); await opened(p, PHOTO, photo.name); assert.match(await p.innerText('#last-time'), /does not open again/)
        // the picture of another file, on the page of this link
        await sent(a, photo, { by: 'send' }); await way(page, 'two'); const other = picture((await take(page)).body); await go(p, link); await p.waitForSelector('#key-picture', { state: 'attached' }); await p.setInputFiles('#key-picture', other); await says(p, '#progress', /This picture is the key of another file/); assert.equal(await p.innerText('#link-title'), 'Now drop the picture with the key here'); assert.ok(!w.sent.some(s => s.includes('/download/') && s.includes(link.split('#')[1])))
        await p.setInputFiles('#key-picture', picture(PHOTO, 'photo.jpg', 'image/jpeg')); await says(p, '#progress', /We found nothing from Send in this picture/); await p.setInputFiles('#key-picture', B); await opened(p, Buffer.from('made up'), 'two.txt'); assert.equal(p.url(), link, 'the address has no key')
        await go(p, '/open/'); await p.waitForLoadState('networkidle'); await give(p, 'drop', B, 'main'); await says(p, '#open-box', /This is the key\. Now the link/); assert.equal(await p.locator('#save-file').count(), 0); await p.fill('#manual', link); await p.click('#open-it'); await opened(p, Buffer.from('made up'), 'two.txt')
        await go(p, link); await p.click('#key-as-text > summary'); await p.fill('#key', key); await p.click('#get'); await opened(p, Buffer.from('made up'), 'two.txt')
        // the sender's own list opens it too, with no key in the address
        await go(page, '/keys/'); await page.locator('#keys li', { hasText: 'two.txt' }).getByRole('button', { name: 'Open', exact: true }).click(); await page.waitForSelector('#get', { timeout: WAIT }); assert.ok(!page.url().includes('#')); assert.ok(await page.isVisible('#how-often')); await page.click('#get'); await opened(page, Buffer.from('made up'), 'two.txt'); assert.deepEqual([...a.faults, ...w.faults], [])
    })
}
if (part('strangers')) {
    /** A picture with anything in it that a stranger wants, drawn by our own code. */
    const forge = async (page, text, { template = 'file', mark = 'file.' } = {}) => {
        const sealed = await send.secret.seal({ text, template, opens: 'open', endsAt: null }); await go(page, '/404.html')
        return picture(Buffer.from(await page.evaluate(async ([bytes, mark]) => { const { drawCard } = await import('/assets/secret/drawn/engine.mjs'), { toPng } = await import('/assets/secret/drawn/png.mjs'), c = document.createElement('canvas'); drawCard(c, { bytes: Uint8Array.from([...[...mark].map(x => x.charCodeAt(0)), ...bytes]), words: { title: 'x', who: '', how: '', note: '', until: '' } }); const b = new Uint8Array(await (await toPng(c)).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s) }, [[...sealed], mark]), 'base64'))
    }
    test('what a stranger puts in such a picture: no server, no address, no page; and nothing is asked of anybody', { timeout: 200000 }, async () => {
        const K = 'k'.repeat(43), v = await visitor(), { page } = v, tries = [`1\nhttps://stranger.example/x\n${K}`, `1\ng.${'a'.repeat(30)}/../x\n${K}`, `1\ng.${'a'.repeat(30)}?x=1\n${K}`, `1\nabcdef123456\n${K}\nmore`, '1\nabcdef123456\nshort', `1\n<img src=x>\n${K}`, `one\nabcdef123456\n${K}`, `3\nabcdef123456\n${K}`, `3\nabcdef123456\n${K}\n${'r'.repeat(200)}\n${'c'.repeat(900)}`, '']
        for (const text of tries) { const P = await forge(page, text); v.sent.length = 0; await go(page, '/open/'); await page.waitForLoadState('networkidle'); await give(page, 'drop', P, 'main'); await says(page, '#progress', /not the key of a file that our pages make/); assert.ok(!v.sent.some(s => /stranger|googleapis|\/api\/transfers/.test(s.split(' ')[1])), text) }
        const newer = await forge(page, `4\nabcdef123456\n${K}`)          // version 2 is a signed key (issue 410), and 3 has a key card too (issue 963): a newer one is 4
        await go(page, '/open/'); await page.waitForLoadState('networkidle'); await give(page, 'drop', newer, 'main'); await says(page, '#progress', /newer version of our page/)
        // the same inside a plain secret, with no mark: it is refused, and not shown as a secret
        const plain = await forge(page, `1\nabcdef123456\n${K}`, { mark: '' }); await go(page, '/secret/'); await page.waitForLoadState('networkidle'); await give(page, 'drop', plain, 'main'); await says(page, '#unknown-why', /It holds the key of a file, but it did not come in one of our pictures/)
        for (const template of ['key', 'key-abcd', 'file-wx23']) { const bare = await forge(page, K, { template, mark: '' }); await go(page, '/secret/'); await page.waitForLoadState('networkidle'); await give(page, 'drop', bare, 'main'); await says(page, '#unknown-why', /It holds the key of a file, but it did not come in one of our pictures/); assert.ok(!(await page.content()).includes(K), `${template}: a key is never shown as a message (security, #522 b)`) }
        const secret = await forge(page, 'a made-up secret', { template: '' }); await go(page, '/open/'); await page.waitForLoadState('networkidle'); await give(page, 'drop', secret, 'main'); await says(page, '#progress', /not the key of a file that our pages make/); assert.deepEqual(v.faults, [])
    })
    test('every page that looks at a picture says the right thing about this one', { timeout: 200000 }, async () => {
        const v = await visitor(), { page } = v, P = await forge(page, `1\nabcdef123456\n${'k'.repeat(43)}`), at = async to => { await go(page, to); await page.waitForLoadState('networkidle') }
        await at('/settings/'); await page.setInputFiles('#access-file', P); await says(page, '#access', /It opens a file that somebody sent[\s\S]*Go to the page that opens it/)
        await at('/contacts/'); await page.setInputFiles('#key-picture', P); await page.waitForFunction(() => /the key of a file that somebody sent/.test(document.querySelector('main').innerText), null, { timeout: WAIT })
        await toSend(page); await choice(page, 'input[name=who][value=person]'); await page.setInputFiles('#their-picture', P); await says(page, '#their-key-says', /the key of a file that somebody sent, and not the public key/)
        await at('/tools/read-a-key/'); await page.setInputFiles('#one-file', P); await says(page, '#one-says', /the key of a file that somebody sent/); assert.deepEqual(v.faults, [])
    })
}
if (part('looks')) for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`the pages, ${colorScheme}, ${width} px: no sideways scroll, axe clean`, { timeout: 200000 }, async () => {
    const at = `${width}-${colorScheme}`, o = { colorScheme, viewport: { width, height: 844 } }, g = await google({ slow: 2500 }), a = await person(g, o), { page } = a; await chosen(a, photo); await page.waitForSelector('#look img'); await look(page, `file-1-chosen-${at}`)
    await page.click('#go'); await page.waitForSelector('#send-form[data-sending]'); await look(page, `file-2-sending-${at}`); await card(page); await look(page, `file-3-one-${at}`); await page.evaluate(() => { for (const d of ['#who-more', '#more-ways', '#old-link', '#result .take-back']) document.querySelector(d).open = true }); await page.waitForSelector('#old-link .qr'); await look(page, `file-4-more-${at}`)
    await way(page, 'two'); await look(page, `file-5-two-${at}`); const B = picture((await take(page)).body), b = await person(g, o); await go(b.page, await address(page)); await b.page.waitForSelector('#key-picture', { state: 'attached' }); await look(b.page, `file-6-asks-${at}`); await b.page.setInputFiles('#key-picture', B); await b.page.waitForSelector('#save-file', { timeout: WAIT }); await look(b.page, `file-7-opened-${at}`); assert.deepEqual([...a.faults, ...b.faults], [])
})
