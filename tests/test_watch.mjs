/* test_watch.mjs: /use-cases/send-a-film/, /use-cases/send-pictures/, /use-cases/send-something-to-read/ and /use-cases/send-a-quote/ (Issues__Send #303, #611, #888). Each job from its page alone, up to what the friend sees. SHOTS and AXE as in browser.mjs.
 *
 *   node --test tests/test_watch.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, go, look, saved } from './browser.mjs'

before(start, { timeout: WAIT }); after(end)

/** A film of one second, made in the browser: moving squares, as WebM. */
const film = page => page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 180 }), x = c.getContext('2d'), r = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm;codecs=vp8' }), parts = []; r.ondataavailable = e => parts.push(e.data)
    const done = new Promise(ok => { r.onstop = ok }); r.start(); for (let i = 0; i < 20; i++) { x.fillStyle = '#134454'; x.fillRect(0, 0, 320, 180); x.fillStyle = '#5CD6C4'; x.fillRect(i * 14, 70, 40, 40); await new Promise(ok => setTimeout(ok, 50)) } r.stop(); await done
    return [...new Uint8Array(await new Blob(parts).arrayBuffer())]
}).then(b => Buffer.from(b))
const photos = (page, n) => page.evaluate(n => Promise.all(Array.from({ length: n }, (_, i) => new Promise(ok => { const c = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), x = c.getContext('2d'); x.fillStyle = `hsl(${i * 90} 50% 60%)`; x.fillRect(0, 0, 640, 480); x.fillStyle = '#fff'; x.font = '200px sans-serif'; x.fillText(String(i + 1), 250, 310); c.toBlob(async b => ok([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg', .8) }))), n).then(all => all.map((b, i) => ({ name: `harbour-${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(b) })))
const fits = async (page, what) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${what} is wider than the window`)

/** From the page to the picture that is saved: chosen, "In a picture", whoever has it can open it. */
async function send(page, files, name) {
    await page.setInputFiles('#file', files); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await look(page, `${name}-chosen`); await fits(page, name)
    assert.ok(await page.isChecked('input[name=who][value=open]'), 'nobody has to say words: whoever has the picture is the first choice here'); for (const own of ['#try', '.u-other', '#help']) assert.doesNotMatch(await page.innerText(own), /six words|on a call/i, own); assert.doesNotMatch(await page.innerText('body'), /One moment/, 'nothing waits any more'); await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT }); await look(page, `${name}-made`); return (await saved(page, () => page.click('#give-save'))).body
}
async function open(png) {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/open/'); await page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png }); return v
}

describe('something to watch', { concurrency: 2 }, () => {
    for (const width of [390, 1280]) {
        test(`${width} px: a film goes from its page into a picture, and plays on /open/`, async () => {
            const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await go(page, '/use-cases/send-a-film/'); await page.waitForSelector('#drop', { timeout: WAIT }); await look(page, `film-${width}`); await fits(page, 'film')
            assert.match(await page.innerText('.u-size'), /Up to 20 MB[^]*as a document[^]*Up to 100 MB[^]*Google Drive/); for (const s of ['#what-box', '#or-type', '#swap-line', '#examples']) assert.ok(await page.isHidden(s), s)
            const body = await film(page), png = await send(page, { name: 'evening.webm', mimeType: 'video/webm', buffer: body }, `film-${width}`); assert.deepEqual(v.faults, []); await v.context.close()
            const b = await open(png); await b.page.waitForSelector('video.file-video', { timeout: WAIT }); assert.ok(await b.page.evaluate(async () => { const x = document.querySelector('video'); x.muted = true; await x.play(); return x.videoWidth === 320 })); await look(b.page, `film-seen-${width}`); assert.deepEqual(b.faults, []); await b.context.close()
        })
        test(`${width} px: a Markdown file goes from its page into a picture, and is read as a page on /open/; a PDF can only be saved, as the page says`, async () => {
            const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await go(page, '/use-cases/send-something-to-read/'); await page.waitForSelector('#drop', { timeout: WAIT }); await look(page, `read-${width}`); await fits(page, 'something to read')
            assert.match(await page.innerText('.u-size'), /To read on our page:[^]*\.md[^]*\.txt[^]*Only to save:[^]*PDF/); const text = '# The tulip house\n\nThe key is **under the pot**.\n\n- Water the plants\n- Feed Biscuit\n\n| Day | Who |\n|---|---|\n| Monday | Mira |\n\n<b>not bold</b> ![a cat](https://stranger.example/cat.png)\n'
            const png = await send(page, { name: 'the-house.md', mimeType: 'text/markdown', buffer: Buffer.from(text) }, `read-${width}`); assert.deepEqual(v.faults, [])
            const b = await open(png), md = b.page.locator('#file-markdown'); await md.waitFor({ timeout: WAIT }); assert.match(await md.innerText(), /The tulip house[^]*Water the plants[^]*Monday[^]*Mira[^]*<b>not bold<\/b>/); assert.equal(await md.locator('strong').innerText(), 'under the pot'); assert.equal(await md.locator('li').count(), 2); assert.equal(await md.locator('table').count(), 1); assert.equal(await md.locator('img').count(), 0)
            assert.ok(!b.sent.some(r => r.includes('stranger.example')), 'nothing from the web'); await look(b.page, `read-seen-${width}`); await fits(b.page, 'the page to read'); assert.deepEqual(b.faults, []); await b.context.close()
            await go(page, '/use-cases/send-something-to-read/'); const pdf = await open(await send(page, { name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nmade up\n%%EOF') }, `read-pdf-${width}`)); await pdf.page.waitForFunction(() => /We do not show this kind here/.test(document.body.innerText), null, { timeout: WAIT }); assert.ok(await pdf.page.locator('#file-markdown, #file-text, embed, object, iframe').count() === 0); await pdf.context.close(); await v.context.close()
        })
        test(`${width} px: four photos go from their page into one picture, and open as a gallery`, async () => {
            const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await go(page, '/use-cases/send-pictures/'); await page.waitForSelector('#drop', { timeout: WAIT }); await look(page, `pictures-${width}`); await fits(page, 'pictures')
            const png = await send(page, await photos(page, 4), `pictures-${width}`); assert.deepEqual(v.faults, []); await v.context.close()
            const b = await open(png); await b.page.waitForSelector('#zip-pictures:not([hidden]) img', { timeout: WAIT }); await b.page.waitForFunction(() => document.querySelectorAll('#zip-pictures img').length === 4, null, { timeout: WAIT }); await look(b.page, `pictures-seen-${width}`); assert.deepEqual(b.faults, []); await b.context.close()
        })
        test(`${width} px: a price and two photos go from their page into one picture, and the customer sees all of them, the price first and its words; a PDF is only in the list`, async () => {
            const v = await visitor({ viewport: { width, height: 844 } }), { page } = v, seen = []; page.on('response', r => { if (/quote-opened/.test(r.url())) seen.push(r.status()) }); await go(page, '/use-cases/send-a-quote/'); await page.waitForSelector('#drop', { timeout: WAIT }); await look(page, `quote-${width}`); await fits(page, 'a quote')
            assert.ok(await page.evaluate(() => { const line = [...document.querySelectorAll('.u-size li')].find(e => /the chat service could too/.test(e.textContent)); return line && line.getBoundingClientRect().bottom <= document.querySelector('#drop').getBoundingClientRect().top }), 'who can open it stands before the box (security, #888)'); if (width === 390) assert.ok((await page.locator('.drop-btn').first().boundingBox()).y + 44 <= 780, 'and the button is still in the first screen of a phone'); assert.match(await page.innerText('.u-side'), /all at once[^]*Up to 20 MB[^]*as a document[^]*/); await page.setInputFiles('#file', await photos(page, 1)); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); assert.ok(await page.isChecked('input[name=via][value=picture]'), 'the page says no account, so the picture is chosen first here'); await go(page, '/use-cases/send-a-quote/'); await page.waitForSelector('#drop', { timeout: WAIT }); assert.match(await page.innerText('.u-does'), /no button for a yes[^]*not a signature/); await page.locator('.u-seen img').scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector('.u-seen img').naturalWidth > 0, null, { timeout: WAIT }); assert.ok(seen.every(x => x < 400)); assert.ok(await page.evaluate(() => { const i = document.querySelector('.u-seen img'); return Math.abs(i.naturalWidth / i.naturalHeight - i.getAttribute('width') / i.getAttribute('height')) < .01 }), 'the page keeps the right place for the picture')
            const png = await send(page, [...await photos(page, 2), { name: '1-price.txt', mimeType: 'text/plain', buffer: Buffer.from('A new kitchen: 7,200, and we begin in May') }, { name: 'terms.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nmade up\n%%EOF') }], `quote-${width}`); assert.deepEqual(v.faults, []); await v.context.close()
            const b = await open(png); await b.page.waitForFunction(() => /A new kitchen: 7,200[^]*harbour-1\.jpg[^]*harbour-2\.jpg[^]*terms\.pdf/.test(document.querySelector('#open-box').innerText), null, { timeout: WAIT }); await look(b.page, `quote-seen-${width}`); await fits(b.page, 'the quote, opened'); assert.deepEqual(b.faults, []); await b.context.close()
        })
    }
})
