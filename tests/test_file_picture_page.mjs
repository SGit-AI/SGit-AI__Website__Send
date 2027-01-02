/* test_file_picture_page.mjs: a file in a picture, with no server, in the box that sends (Issues__Send #280, step 3). Every file here is made up.
 * The home page offers "In a picture" beside Google Drive; the picture is made with a bar and Cancel, then saved; it opens again on the
 * home page and on /open/, with the six words; a changed picture is refused with its sentence; a file over 20 MB is told; nothing of
 * it loads before a file is chosen; and it holds at 320 px, with large text, dark, and with the accessibility check (AXE=).
 *
 *   node --test tests/test_file_picture_page.mjs
 *
 * See browser.mjs for SEND_API and AXE. SHOTS=/some/folder keeps pictures at 390 and 1280 px.
 * When something it needs is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { start, end, visitor as someone, noFault, saved, origin, ROOT, WWW, WAIT } from './browser.mjs'

const SHOTS = process.env.SHOTS
const MB = 1048576, NAME = 'plan-for-maren.bin'
const bytesOf = (n, seed = 3) => { const b = Buffer.alloc(n); let x = seed; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24 } return b }

before(start); after(end)

/** A browser of its own. The pages have their own server here: a file in a picture needs none. */
const visitor = options => someone({ server: false, ...options })
const shot = async (page, name) => { if (!SHOTS || !name) return; mkdirSync(SHOTS, { recursive: true }); const at = page.locator('#start, #open-box').first(); await (await at.count() ? at.screenshot({ path: path.join(SHOTS, `${name}.png`) }) : page.screenshot({ path: path.join(SHOTS, `${name}.png`) })) }          // the box only
const checkAxe = (page, where) => noFault(page, where, ['wcag2a', 'wcag2aa'])
/** On the home page: the file in the box, and the card "In a picture". */
async function choosePicture(page, buffer, name = NAME) {
    await page.goto(origin + '/'); await page.setInputFiles('#file', { name, mimeType: 'application/octet-stream', buffer })
    await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); assert.equal(await page.innerText('#via-box legend'), 'How to send it'); assert.ok(await page.isVisible('#via-box legend')); await page.check('input[name=via][value=picture]')
}
/** Makes the picture, and gives { png, words }: the saved picture, and the six words that open it. */
async function makeIt(v, buffer, prefix = '') {
    const { page } = v
    await choosePicture(page, buffer)
    assert.equal(await page.innerText('#go'), 'Make the picture')
    assert.equal(await page.locator('input[name=who][value=open]').isChecked(), true, 'the open picture by default (#522 e)'); assert.equal(await page.locator('input[name=who][value=passphrase]').count(), 0, 'no passphrase to choose')
    await shot(page, `${prefix}cards`)
    await page.click('#go')
    await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
    assert.equal(await page.locator('#result .words').count(), 0, 'no words to tell'); const words = null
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
    if (words) { await page.waitForSelector('#open-card:not(.hidden) #unlock input', { timeout: WAIT }); await page.fill('#unlock input', words); await page.keyboard.press('Enter') }
    await page.waitForSelector('#open-card #got', { timeout: WAIT })
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save-file')])
    return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) }
}

describe('a file in a picture, in the box that sends', () => {
    let made, v
    before(async () => { v = await visitor(); made = await makeIt(v, bytesOf(MB), SHOTS ? '1280-' : '') })
    after(async () => v?.context.close())
    test('a second file with no connection: what makes the picture is in the page already, so it is made all the same', async () => {
        const v = await visitor(), { page } = v; await makeIt(v, bytesOf(3000)); await page.click('#again'); await v.context.setOffline(true)
        await page.setInputFiles('#file', { name: 'second-' + NAME, mimeType: 'application/octet-stream', buffer: bytesOf(4000, 5) }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.click('label:has(input[name=via][value=picture])'); assert.equal(await page.innerText('#go'), 'Make the picture')
        await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT }); await v.context.setOffline(false)
    })
    test('nothing of it loads before a file is chosen', async () => {
        const w = await visitor(); await w.page.goto(origin + '/'); await w.page.waitForLoadState('networkidle'); await w.page.waitForTimeout(1500)
        assert.deepEqual(w.sent.filter(u => /picture-file|file-picture/.test(u)), []); await w.context.close()
    })
    test('the cards: In a picture and Google Drive; the access key is a small line, Send is no card without one', async () => {
        const w = await visitor(); await choosePicture(w.page, bytesOf(1000))
        assert.ok(await w.page.locator('#via-google').isVisible()); assert.ok(await w.page.locator('#have-key').isVisible()); assert.equal(await w.page.locator('#via-transfer').isVisible(), false)
        await checkAxe(w.page, 'the cards'); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('it opens again on the home page, at once, byte for byte with its name', async () => {
        const w = await visitor(), got = await openAtHome(w, made.png, made.words)
        assert.equal(got.name, NAME); assert.equal(Buffer.compare(got.bytes, bytesOf(MB)), 0); await shot(w.page, '1280-opened'); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('it opens on /open/ too', async () => {
        const w = await visitor(), { page } = w
        await page.goto(origin + '/open/'); await page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: made.png })
        await page.waitForSelector('#got', { timeout: WAIT }); assert.match(await page.innerText('#got'), new RegExp(NAME.replace('.', '\\.'))); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('a page that is open already opens it with no connection (Issues__Send #749)', async () => {
        const w = await visitor(), { page } = w, missed = []; page.on('requestfailed', r => missed.push(r.url().replace(origin, '')))
        await page.goto(origin + '/open/'); await page.waitForSelector('html[data-ready=pictures]', { timeout: WAIT }); await w.context.setOffline(true)
        await page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: made.png })
        await page.waitForSelector('#got', { timeout: WAIT }); assert.match(await page.innerText('#got'), new RegExp(NAME.replace('.', '\\.')))
        assert.deepEqual(missed, [], 'nothing was missing'); await w.context.setOffline(false); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('given to /secret/, it is told for what it is, and sent to /open/ (Issues__Send #749)', async () => {
        const w = await visitor(), { page } = w
        await page.goto(origin + '/secret/'); await page.setInputFiles('#file', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: made.png })
        await page.waitForSelector('#open-error .err', { timeout: WAIT }); const said = await page.innerText('#open-error')
        assert.match(said, /This is a file in a picture\. A file opens on the page Open what you got/); assert.doesNotMatch(said, /more than one code/); assert.equal(await page.getAttribute('#to-open', 'href'), '/open/')
        assert.deepEqual(w.faults, []); await w.context.close()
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
        for (const name of (await readdir(path.join(ROOT, 'tests/old-pictures')))) { const b = await readFile(path.join(ROOT, 'tests/old-pictures', name)); assert.equal(await page.evaluate(async b64 => (await import('/assets/app/picture-file-look.js')).lost(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x')), b.toString('base64')), '', name) }
        const photo = Buffer.from(await page.evaluate(async b64 => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), c = document.createElement('canvas'), k = 1600 / i.height; c.width = i.width * k; c.height = 1600; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72).split(',')[1] }, made.png.toString('base64')), 'base64'), given = { name: 'IMG-0001.jpg', mimeType: 'image/jpeg', buffer: photo }
        await page.goto(origin + '/'); await page.setInputFiles('#file', given); await page.waitForFunction(t => document.querySelector('#picture').textContent.includes(t), seen.LOST, { timeout: WAIT }); assert.ok(await page.isHidden('#go'), 'no "Sign in with Google and send"'); await checkAxe(page, 'lost')
        await page.getByRole('button', { name: 'Send it as a file anyway' }).click(); assert.ok(await page.isVisible('#go')); assert.match(await page.innerText('#picked'), /IMG-0001/)
        await page.goto(origin + '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', given); await page.waitForFunction(t => document.querySelector('#progress').textContent.includes(t), seen.LOST, { timeout: WAIT }); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('the page after holds the accessibility check', async () => { await checkAxe(v.page, 'after'); assert.deepEqual(v.faults, []) })
})

describe('sizes, Cancel and looks', () => {
    test('looking ahead in a picture leaves the first step to do (#839)', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', reducedMotion: 'reduce' }), { page } = v
        await choosePicture(page, Buffer.from('made up'))
        await page.click('#go')
        await page.waitForSelector('#file-picture', { timeout: WAIT })
        const heading = await page.innerText('#result h2')
        await page.locator('#step-3 .step-title').press('Enter')
        assert.ok(await page.isVisible('#step-3 .step-in'))
        assert.equal(await page.innerText('#result h2'), heading)
        assert.equal(await page.getAttribute('#step-1', 'aria-current'), 'step')
        assert.deepEqual(await page.locator('.give-steps .step-title i').allTextContents(), ['1', '2', '3'])
        assert.ok(!await page.isVisible('#their-turn'))
        await page.click('#step-1 .step-title')
        assert.ok(await page.isVisible('#give-save'))
        await v.context.close()
    })
    test('the picture without an account says what is inside too (#935): the kind, the name that the sender chose, the day and the size; each comes off, a title goes on, and nothing can be saved while it is drawn again; a name that nobody chose is not on it; for one person less; and it opens', async () => {
        const alt = page => page.getAttribute('#file-picture', 'alt'), on = page => page.$$eval('#says-picture .chip', all => all.filter(b => !b.hidden).map(b => [b.id.slice(5), b.getAttribute('aria-pressed')]).join(' ')), DAY = '\\w+day,? \\d{1,2} \\w+ 20\\d\\d'
        const next = async (page, act) => { const was = await page.getAttribute('#file-picture', 'src'); await page.evaluate(() => { const save = document.querySelector('#give-save'), picture = document.querySelector('#file-picture'); globalThis.shutWith = null; new MutationObserver((_, o) => { if (save.disabled) { globalThis.shutWith = picture.getAttribute('src'); o.disconnect() } }).observe(save, { attributes: true, attributeFilter: ['disabled'] }) }); await act(); await page.waitForFunction(() => globalThis.shutWith, null, { timeout: WAIT }); assert.equal(await page.evaluate(() => globalThis.shutWith), was, 'the picture of before is not given any more: Save is shut while it still stands there');          // the page notes it itself: a small picture is drawn again sooner than a test can ask
        await page.waitForFunction(was => document.querySelector('#file-picture').getAttribute('src') !== was && !document.querySelector('#give-save').disabled, was, { timeout: WAIT }); return alt(page) }
        const v = await visitor(), { page } = v, pdf = Buffer.from('%PDF-1.7 made up, and long enough to be a page'); await page.goto(origin + '/404.html'); await page.evaluate(async () => { (await import('/assets/app/accounts.mjs')).start('never', { name: 'Ana Tulip' }) })
        await choosePicture(page, pdf, 'plan-secret-name.pdf'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT })
        const first = await alt(page); assert.match(first, new RegExp(`A document for you from Ana Tulip\\. ${DAY}, PDF, \\d+ bytes\\. Anyone who has this picture can open the file, for ever\\.`)); assert.doesNotMatch(first, /plan-secret/); assert.equal(await on(page), 'name,true day,true time,false size,true')
        assert.match(await page.innerText('#says-picture'), /Everybody who sees the picture can read it\./); assert.equal(await page.innerText('#says-fold summary'), 'Change the words on it: your name is there', 'also when it is folded, on a phone'); assert.doesNotMatch(await next(page, () => page.click('#says-name')), /Ana/); assert.equal(await page.innerText('#says-fold summary'), 'Change the words on it'); assert.match(await next(page, () => page.fill('#says-title', 'For the flat')), new RegExp(`SGit Send\\. For the flat\\. A document for you, ${DAY}, PDF`)); assert.doesNotMatch(await next(page, () => page.click('#says-day')), / 20\d\d/); assert.match(await next(page, () => page.click('#says-size')), /For the flat\. A document for you\. Anyone/)
        const [d] = await Promise.all([page.waitForEvent('download'), page.click('#give-save')]), other = await visitor(), got = await openAtHome(other, await readFile(await d.path())); assert.equal(got.name, 'plan-secret-name.pdf'); assert.ok(got.bytes.equals(pdf)); assert.deepEqual([...v.faults, ...other.faults], []); await v.context.close(); await other.context.close()
        for (const name of ['You', 'Steady Kestrel']) {          // one that says nothing to somebody else, and one that was made up and never chosen
            const w = await visitor(), q = w.page; await q.goto(origin + '/404.html'); await q.evaluate(async name => { (await import('/assets/app/accounts.mjs')).start('never', { name, unnamed: name !== 'You' }) }, name); await choosePicture(q, Buffer.from('made up'), 'words.txt'); await q.click('#go'); await q.waitForSelector('#file-picture', { timeout: WAIT })
            assert.match(await alt(q), /A file for you\. \w+day/); assert.equal(await on(q), 'day,true time,false size,true', `${name}: no button for it`); assert.deepEqual(w.faults, [])
            await q.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.rename(A.current().id, 'Rui') }); await choosePicture(q, Buffer.from('made up'), 'words.txt'); await q.click('#go'); await q.waitForSelector('#file-picture', { timeout: WAIT }); assert.match(await alt(q), /A file for you from Rui\./, 'chosen now'); await w.context.close()
        }
        const o = await visitor(), one = await o.page.goto(origin + '/404.html').then(() => o.page.evaluate(async () => { const { pictureAlt } = await import('/assets/secret/file-picture-card.mjs'), A = await import('/assets/app/accounts.mjs'); A.start('never', { name: 'Ana Tulip' }); await (await import('/assets/app/api.js')).loadApi(); const { pictureSays } = await import('/assets/app/says-picture.js'), p = await pictureSays({ file: new File(['made up'], 'plan.pdf'), size: '5 MB', drive: false, until: '', seed: '', plain: true, changed() {} }); return pictureAlt({ size: '5 MB', opens: 'person', says: p.lines({ opens: 'person' }) }) }))
        assert.match(one, new RegExp(`SGit Send\\. A file for one person\\. ${DAY}\\. It is encrypted for one person\\.`)); assert.doesNotMatch(one, /Ana|5 MB|PDF|document/); await o.context.close()
    })
    test('the open picture is the first choice for a file, and says before the picture is made what it means, also after a way and back (#522 e, security)', async () => {
        const w = await visitor({ viewport: { width: 390, height: 844 } }), { page } = w; await choosePicture(page, Buffer.from('made up')); const goes = () => page.innerText('#goes'), says = /Anyone who has this picture can open the file, for ever\. It cannot be ended or taken back\. Send it only where the right person alone will see it\./
        assert.equal(await page.inputValue('input[name=who]:checked'), 'open'); assert.match(await goes(), says); assert.ok(await page.isVisible('#goes')); assert.equal(await page.locator('input[name=who][value=passphrase]').count(), 0)
        await page.check('input[name=via][value=google]'); await page.check('input[name=via][value=picture]')
        assert.equal(await page.inputValue('input[name=who]:checked'), 'open'); assert.match(await goes(), says)
        await page.evaluate(() => { document.querySelector('#more').open = true }); await page.check('input[name=who][value=pair]'); assert.equal(await goes(), 'It is encrypted here, in this browser. Then you send the picture yourself.', 'it says who sends it (#749)'); assert.ok(await page.isVisible('#goes')); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('"Two pictures, for two different chats" has a line of its own below the warning, on a computer and on a phone, and one press chooses the two (#1164)', async () => {
        for (const width of [1280, 390]) {
            const w = await visitor({ viewport: { width, height: 844 } }), { page } = w; await choosePicture(page, Buffer.from('made up')); await page.waitForSelector('#choose-pair', { timeout: WAIT })
            const at = await page.evaluate(() => { const goes = document.getElementById('goes'), words = document.createRange(); words.selectNode(goes.firstChild); const b = document.getElementById('choose-pair').getBoundingClientRect(); return { words: [...words.getClientRects()].at(-1).bottom, top: b.top, left: b.left - goes.getBoundingClientRect().left } })
            assert.ok(at.top >= at.words && Math.abs(at.left) < 1, `${width}: ${JSON.stringify(at)}`)
            await page.click('#choose-pair'); assert.equal(await page.inputValue('input[name=who]:checked'), 'pair'); assert.equal(await page.locator('#choose-pair').count(), 0); assert.deepEqual(w.faults, []); await w.context.close()
        }
    })
    test('beside the warning, one press chooses two pictures for two different chats, with the mouse and with the keyboard, in both languages; it goes when they are chosen, and comes back with one picture (#1164)', async () => {
        for (const [lang, width, press] of [['', 390, 'click'], ['', 1280, 'key'], ['/pt', 320, 'click']]) {
            const w = await visitor({ viewport: { width, height: 844 } }), { page } = w, at = `${lang || 'en'} ${width}`, chosen = () => page.inputValue('input[name=who]:checked'), button = page.locator('#choose-pair')
            await page.goto(origin + lang + '/'); await page.waitForSelector('#file', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#file', { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]')
            await button.waitFor({ timeout: WAIT }); assert.equal(await chosen(), 'open', at); assert.equal(await button.count(), 1, at); if (!lang) assert.equal(await button.innerText(), 'Two pictures, for two different chats'); else await page.waitForFunction(() => !/Two pictures/.test(document.querySelector('#choose-pair').innerText), null, { timeout: WAIT })
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll: ' + at)
            if (press === 'key') { await button.focus(); await page.keyboard.press('Enter') } else await button.click()
            assert.equal(await chosen(), 'pair', at); assert.equal(await button.count(), 0, at); assert.equal(await page.evaluate(() => document.activeElement.value), 'pair', 'the focus is on what was chosen, and in sight'); assert.ok(await page.isVisible('input[name=who][value=pair]'), at)
            await page.check('input[name=who][value=open]'); await button.waitFor({ timeout: WAIT }); await button.click(); await page.click('#go'); await page.waitForSelector('#pair-key img', { state: 'attached', timeout: WAIT }); assert.equal(await page.locator('#save-pair-key').count(), 1, 'two pictures were made: ' + at)
            assert.deepEqual(w.faults, []); await w.context.close()
        }
    })
    for (const [lang, two, turn] of [['', /Now send the key picture in another chat/, /Now it is their turn/], ['/pt', /imagem da chave/, /vez/]]) test(`on a phone${lang && ', in Portuguese'}: sharing the first of two pictures leads to the second, a cancelled share stays, and one picture alone is done (#881)`, async () => {
        const w = await visitor({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } }), { page } = w; await w.context.addInitScript(() => { navigator.canShare = () => true; navigator.share = async () => { if (window.stop1) throw new DOMException('x', 'AbortError') } })
        const make = async who => { await page.goto(origin + lang + '/send/'); await page.waitForSelector('#file', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#file', { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]')
            if (who) { await page.evaluate(() => { document.querySelector('#more').open = true }); await page.check(`input[name=who][value=${who}]`) } await page.click('#go'); await page.waitForSelector('#give-share', { state: 'attached', timeout: WAIT }); await page.evaluate(() => { document.querySelector('#other-ways').open = true }) }
        const head = () => page.innerText('#result h2'), share = () => page.click('#give-share')
        await make('pair'); const first = await head(); await page.evaluate(() => { window.stop1 = true }); await share(); await page.waitForFunction(() => document.querySelector('#give-says').textContent, null, { timeout: WAIT }); assert.equal(await head(), first, 'a cancelled share stays')
        await page.evaluate(() => { window.stop1 = false }); await share(); await page.waitForFunction(was => document.querySelector('#result h2').innerText !== was, first, { timeout: WAIT }); assert.match(await head(), two); assert.ok(await page.isVisible('#save-pair-key'), 'the second picture is in sight')
        await make(''); const one = await head(); await share(); await page.waitForFunction(was => document.querySelector('#result h2').innerText !== was, one, { timeout: WAIT }); assert.match(await head(), turn); assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('two pictures (#522 b): the big picture holds the data half, the key picture the key half; the bare key is nowhere; the two open the file', async () => {
        const w = await visitor(), { page } = w, bytes = bytesOf(5000, 11), pair = 'input[name=who][value=pair]'
        await w.context.addInitScript(() => { const s = globalThis.crypto?.subtle; if (!s) return; const out = s.exportKey.bind(s); globalThis.keysMade = []; s.exportKey = async (f, k) => { const r = await out(f, k); if (f === 'raw' && r.byteLength === 32) keysMade.push(btoa(String.fromCharCode(...new Uint8Array(r))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')); return r } })
        await choosePicture(page, bytes); await page.evaluate(() => { document.querySelector('#more').open = true }); assert.ok(await page.isVisible(pair), 'offered for a file in a picture'); await page.check(pair)
        await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); await page.waitForSelector('#pair-key img', { timeout: WAIT })
        assert.match(await page.innerText('#pair-who'), /never send them together/); assert.equal(await page.locator('#anyone').count(), 0); assert.equal(await page.locator('#result .words').count(), 0, 'no words to tell')
        const keys = await page.evaluate(() => globalThis.keysMade), seen = await page.evaluate(() => document.documentElement.outerHTML + [...document.querySelectorAll('input, textarea')].map(i => i.value).join(' '))
        assert.ok(keys.length > 0); for (const k of keys) assert.ok(!seen.includes(k), 'the file key is nowhere on the page (security)')
        const big = await saved(page, () => page.click('#give-save')), key = await saved(page, () => page.click('#save-pair-key')); assert.match(key.name, /^send-key-[a-z0-9]{4}\.png$/)
        const got = await page.evaluate(async ([a, b]) => {
            const raw = x => Uint8Array.from(atob(x), c => c.charCodeAt(0)), [{ readPicture }, P, { loadPicture }, K, { loadApi }] = await Promise.all(['/assets/secret/file-picture.mjs', '/assets/secret/pair.mjs', '/assets/secret/picture.mjs', '/assets/secret/kinds/index.mjs', '/assets/app/api.js'].map(f => import(f)))
            const send = await loadApi(), inside = await readPicture(raw(a)), part = P.which(send.secret.fromText(inside.keyPart)), pic = await loadPicture(new File([raw(b)], 'k.png', { type: 'image/png' })), half = P.which(await K.readPicture(pic))
            const { sealed } = P.rejoin(part, half), opened = await send.secret.open(sealed), name = P.checked(opened, part.mark), file = await send.openFile(inside.payload, opened.text)
            return { part: part.kind, inner: part.inner, half: half.kind, name, long: opened.text.length, key: opened.text, file: btoa(String.fromCharCode(...file.bytes)), filename: file.filename }
        }, [big.body.toString('base64'), key.body.toString('base64')])
        assert.deepEqual([got.part, got.inner, got.half, got.name, got.long, got.filename], ['part', '', 'key', 'key', 43, NAME]); assert.ok(Buffer.from(got.file, 'base64').equals(bytes), 'byte for byte')
        const wrong = await page.evaluate(async () => {          // the key picture of another pair with the same four letters: they do not belong together, not "damaged" (cl-1.send.dev-ops)
            const [P, { keyOf }, { loadApi }] = await Promise.all(['/assets/secret/pair.mjs', '/assets/app/picture-file-look.js', '/assets/app/api.js'].map(f => import(f))), send = await loadApi()
            const two = await Promise.all([1, 2].map(async () => P.split(await send.secret.seal({ text: 'k'.repeat(43), template: 'key-abcd', opens: 'open', endsAt: null }), 'abcd', '')))
            try { await keyOf(send, P.rejoin(P.which(two[0].part), P.which(two[1].key))); return 'opened' } catch (e) { return e.message }
        })
        assert.equal(wrong, (await page.evaluate(async () => (await import('/assets/secret/pair.mjs')).SAY.other)))
        const png = x => ({ name: x.name, mimeType: 'image/png', buffer: x.body })
        for (const [first, second, says] of [[big, key, /one half of a pair: the picture with the data/], [key, big, /key picture of a pair\. It opens nothing alone/]]) {          // /open/ in both orders (#522 c)
            const o = await visitor(), q = o.page; await q.goto(origin + '/open/'); await q.setInputFiles('#open-picture', png(first))
            await q.waitForSelector('#pair-next', { timeout: WAIT }); assert.match(await q.innerText('body'), says, 'one alone opens nothing, and says what is missing')
            await q.setInputFiles('#open-picture', png(second)); await q.waitForSelector('#got', { timeout: WAIT }); assert.match(await q.innerText('#got'), new RegExp(NAME.replace('.', '\\.')))
            const [d] = await Promise.all([q.waitForEvent('download'), q.click('#save-file')]); assert.ok((await readFile(await d.path())).equals(bytes), 'it opens on /open/, byte for byte')
            assert.ok(!(await q.content()).includes(got.key ?? '-'), 'the key is not on the page'); assert.deepEqual(o.faults, []); await o.context.close()
        }
        const home = await visitor(), hq = home.page; await hq.goto(origin + '/'); await hq.setInputFiles('#file', png(big)); await hq.waitForFunction(() => /one half of a pair[^]*Open both at send\.sgit\.ai\/open\//.test(document.body.innerText), null, { timeout: WAIT })          // the home box says to open both on /open/
        await home.context.close()
        assert.deepEqual(w.faults, []); await w.context.close()
    })
    test('a small picture that claims a huge size is not decoded to see if it was one of ours (security, round 55)', async () => {
        const w = await visitor(), { page } = w; await page.goto(origin + '/404.html')
        assert.deepEqual(await page.evaluate(async () => {
            const { lost } = await import('/assets/app/picture-file-look.js'), real = window.createImageBitmap; let decoded = 0; window.createImageBitmap = (...a) => { decoded++; return real(...a) }
            const png = (width, height) => { const b = new Uint8Array(64), v = new DataView(b.buffer); b.set([137, 80, 78, 71, 13, 10, 26, 10]); v.setUint32(8, 13); b.set([73, 72, 68, 82], 12); v.setUint32(16, width); v.setUint32(20, height); return new File([b], 'x.png', { type: 'image/png' }) }
            const said = [await lost(png(60000, 84000)), await lost(png(4000, 400)), await lost(new File(['not a picture'], 'x.png', { type: 'image/png' })), decoded]; await lost(png(1000, 1400)); return [...said, decoded]
        }), ['', '', '', 0, 1]); assert.deepEqual(w.faults, []); await w.context.close()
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
    await page.goto(origin + '/'); await page.setInputFiles('#file', { name: 'made-up.jpg', mimeType: 'image/jpeg', buffer: photo }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const [d] = await Promise.all([page.waitForEvent('download'), page.click('#give-save')]), png = await readFile(await d.path())
    for (const viewport of [{ width: 1180, height: 820 }, { width: 320, height: 640 }]) {
        const w = await visitor({ viewport }), q = w.page; await q.goto(origin + '/'); await q.setInputFiles('#file', { name: 'p.png', mimeType: 'image/png', buffer: png }); await q.waitForSelector('#save-file', { timeout: WAIT }); await q.waitForFunction(() => document.querySelector('.file-picture')?.complete && getComputedStyle(document.querySelector('#open-says')).position === 'absolute', null, { timeout: WAIT })
        const seen = await q.evaluate(() => { const big = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 }, box = document.querySelector('#start').getBoundingClientRect(); return { titles: [...document.querySelectorAll('.h-hero h1, .h-hero h2, .stage-title, #open-title')].filter(big).map(e => e.id), names: [...document.querySelectorAll('.h-hero p')].filter(e => big(e) && e.textContent.includes('made-up.jpg')).length, left: box.left, right: innerWidth - box.right, save: document.querySelector('#save-file').getBoundingClientRect().bottom, wide: document.documentElement.scrollWidth <= innerWidth } })
        assert.deepEqual(seen.titles, ['open-title']); assert.equal(seen.names, 1); assert.ok(Math.abs(seen.left - seen.right) < 20, JSON.stringify(seen)); assert.ok(seen.save <= viewport.height, JSON.stringify(seen)); assert.ok(seen.wide); await checkAxe(q, 'open in the box'); assert.deepEqual(w.faults, []); await w.context.close()
    }
})
test('a wide table that opens in the box of the home page scrolls in itself, and the box keeps its margins on a phone (#467)', async () => {
    const v = await visitor(), { page } = v, wide = Array.from({ length: 5 }, (_, r) => Array.from({ length: 12 }, (_, k) => `made-up-${'long'.repeat(5)}-${r}-${k}`).join(',')).join('\n'); await choosePicture(page, Buffer.from(wide), 'wide.csv'); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const [d] = await Promise.all([page.waitForEvent('download'), page.click('#give-save')]), png = await readFile(await d.path())
    for (const width of [320, 390]) {
        const w = await visitor({ viewport: { width, height: 800 } }), q = w.page; await q.goto(origin + '/'); await q.setInputFiles('#file', { name: 'p.png', mimeType: 'image/png', buffer: png }); await q.waitForSelector('#file-table', { timeout: WAIT }); await q.waitForFunction(() => getComputedStyle(document.querySelector('#file-table')).overflowX === 'auto', null, { timeout: WAIT })
        const at = await q.evaluate(() => { const b = document.querySelector('#start').getBoundingClientRect(), t = document.querySelector('#file-table'); return { left: b.left, right: innerWidth - b.right, page: document.documentElement.scrollWidth, scrolls: t.scrollWidth > t.clientWidth } }); assert.ok(Math.abs(at.left - at.right) < 2 && at.page <= width && at.scrolls, JSON.stringify(at)); assert.deepEqual(w.faults, []); await w.context.close()
    }
    await v.context.close()
})
describe('several designs (#463)', () => {
    const sha = b => createHash('sha256').update(b).digest('hex'), take = async page => { if (!await page.isVisible('#give-save')) await page.click('#step-1 .step-title'); return (await saved(page, () => page.click('#give-save'))).body }
    for (const width of [320, 1280]) test(`${width} px: the swift is what one gets; another design with the keyboard, and an own photo: the same file and nothing of the photo but its dots`, async () => {
        const v = await visitor({ viewport: { width, height: 800 } }), { page } = v, file = bytesOf(200000); await choosePicture(page, file); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const pictures = [await take(page)]
        await page.click('#designs > summary'); const all = page.locator('.design'); assert.equal(await all.count(), 7); assert.equal(await page.getAttribute('[data-design="swift-paper"]', 'aria-pressed'), 'true')
        await page.focus('[data-design="swift-night"]'); await page.keyboard.press('Enter'); await page.waitForFunction(() => /Now with this design: The swift, at night/.test(document.querySelector('#design-says').textContent), null, { timeout: WAIT }); assert.equal(await page.evaluate(() => document.activeElement.dataset.design), 'swift-night'); assert.deepEqual(await page.$$eval('.design[aria-pressed=true]', x => x.map(b => b.dataset.design)), ['swift-night']); pictures.push(await take(page)); await checkAxe(page, 'designs'); await shot(page, `designs-${width}`)
        const jpeg = Buffer.from(await page.evaluate(async () => { const c = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 }), x = c.getContext('2d'); x.fillStyle = 'teal'; x.fillRect(0, 0, 3000, 2000); x.fillStyle = 'orange'; x.fillRect(800, 400, 900, 900); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64'), hidden = Buffer.from('MADE-UP-PLACE 0.5 -0.5'), withNote = Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xfe, 0, hidden.length + 2]), hidden, jpeg.subarray(2)])
        await page.setInputFiles('#design-photo', { name: 'mine.jpg', mimeType: 'image/jpeg', buffer: withNote }); await page.waitForFunction(() => /Your own photo/.test(document.querySelector('#design-says').textContent), null, { timeout: WAIT }); pictures.push(await take(page)); assert.ok(!pictures[2].includes('MADE-UP-PLACE')); await shot(page, `designs-own-${width}`)
        await page.setInputFiles('#design-photo', { name: 'no.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') }); await page.waitForFunction(() => /did not work, so the picture is as it was/.test(document.querySelector('#design-says').textContent), null, { timeout: WAIT }); assert.equal(sha(await take(page)), sha(pictures[2])); assert.equal(await page.getAttribute('[data-design="photo"]', 'aria-pressed'), 'true')
        assert.equal(new Set(pictures.map(sha)).size, 3); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); const w = await visitor()
        for (const p of pictures) { await w.page.goto(origin + '/open/'); await w.page.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: p }); await w.page.waitForSelector('#save-file', { timeout: WAIT }); const [d] = await Promise.all([w.page.waitForEvent('download'), w.page.click('#save-file')]); assert.equal(sha(await readFile(await d.path())), sha(file)) }
        assert.deepEqual([...v.faults, ...w.faults], []); await v.context.close(); await w.context.close()
    })
})
test('a photo that is opened on the home page looks as on /open/: its styles come with it, and no bare button of the browser stands behind it', async () => {
    const a = await visitor({ viewport: { width: 390, height: 844 } }), { page } = a; await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
    const photo = Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 900 }); c.getContext('2d').fillRect(0, 0, 600, 900); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64')
    await page.setInputFiles('#file', { name: 'made-up.jpg', mimeType: 'image/jpeg', buffer: photo }); await page.waitForSelector('#look', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT })
    const { body } = await saved(page, () => page.click('#give-save')); assert.equal(await page.locator('#result .words').count(), 0); await a.context.close()
    const b = await visitor({ viewport: { width: 390, height: 844 } }), p = b.page; await p.goto(origin + '/'); await p.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await p.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: body })
    await p.waitForSelector('#open-card .file-larger img', { timeout: WAIT })
    assert.deepEqual(await p.$eval('#open-card .file-larger', x => { const s = getComputedStyle(x), i = getComputedStyle(x.firstChild); return [s.backgroundColor, s.borderTopWidth, s.paddingTop, i.borderTopLeftRadius] }), ['rgba(0, 0, 0, 0)', '0px', '0px', '14px']); assert.deepEqual(b.faults, []); await b.context.close()
})

test('the steps for agents on /use/agents/ hold: a file goes into a picture and comes out, by the names that the page gives', async () => {
    const guide = await readFile(path.join(WWW, 'use/agents/index.md'), 'utf8'); for (const n of ['#vault-pick', '#file', 'input[name=via][value=picture]', '#go', '#give-save', '#open-picture', '#unlock-phrase', '#save-file']) assert.ok(guide.includes('`' + n + '`'), n)
    const a = await visitor(), { page } = a, data = Buffer.from('made up, by an agent'), down = async (p, at) => { await p.waitForSelector(at, { timeout: WAIT }); return saved(p, () => p.click(at)) }
    await page.goto(origin + '/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0, null, { timeout: WAIT }); await page.setInputFiles('#file', { name: 'result.bin', mimeType: 'application/octet-stream', buffer: data }); await page.check('input[name=via][value=picture]')
    assert.equal(await page.inputValue('input[name=who]:checked'), 'open'); await page.click('#go'); const picture = await down(page, '#give-save'); await a.context.close()
    const b = await visitor(), p = b.page; await p.goto(origin + '/open/'); await p.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: picture.body }); 
    const got = await down(p, '#save-file'); assert.equal(got.name, 'result.bin'); assert.ok(got.body.equals(data)); await b.context.close()
})

describe('the way of a file to a friend, on a phone (#1324)', () => {
    const EN = { one: 'Only for one person?', now: 'Now give them the picture', fold: 'Change the words on it', where: 'Look for the picture in your downloads. Its name begins with {}.', first: 'I sent you a file in a picture. Save the picture, then open it here: {}', last: 'Please do not pass the picture on.' }
    /** The same words in Portuguese, as its own files have them. */
    const inPortuguese = async () => { const all = {}; for (const f of ['send-after', 'shared']) Object.assign(all, JSON.parse(await readFile(path.join(ROOT, `website/lang/pt/${f}.json`), 'utf8'))); return Object.fromEntries(Object.entries(EN).map(([k, v]) => { assert.ok(all[v], v); return [k, all[v]] })) }
    const put = (text, x) => text.replace(/\{!?\}/, x)
    for (const [lang, home] of [['en', '/'], ['pt', '/pt/']]) test(`${lang}: one person is offered beside "for ever"; what changes the picture stands before Save, folded; after Save it says where to look, and gives a message with the address`, async () => {
        const W = lang === 'en' ? EN : await inPortuguese()
        const v = await visitor({ viewport: { width: 390, height: 664 }, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] }), { page } = v, top = s => page.$eval(s, e => e.getBoundingClientRect().top)
        await page.goto(origin + home); await page.setInputFiles('#file', { name: NAME, mimeType: 'application/octet-stream', buffer: bytesOf(20000) }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]')
        assert.equal(await page.innerText('#goes #choose-person'), W.one); await page.click('#choose-person'); assert.ok(await page.isChecked('input[name=who][value=person]')); assert.ok(await page.isVisible('input[name=who][value=person]')); assert.equal(await page.locator('#choose-person').count(), 0)
        await page.check('input[name=who][value=open]'); await shot(page, `way-${lang}-1`); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
        assert.equal(await page.innerText('#result h2'), W.now); assert.equal(await page.innerText('#says-fold summary'), W.fold); assert.equal(await page.$eval('#says-fold', e => e.open), false); assert.ok(await top('#says-fold') < await top('#give-save'), 'before Save, never after it'); assert.ok(await page.isHidden('#where-it-is'), 'nothing was saved yet'); await shot(page, `way-${lang}-2`)
        await page.click('#says-fold summary'); assert.ok(await page.isVisible('#says-title')); assert.ok(await top('#says-title') < await top('#give-save'))
        await Promise.all([page.waitForEvent('download'), page.click('#give-save')]); await page.waitForSelector('#step-2.now', { timeout: WAIT }); await page.waitForFunction(w => document.querySelector('#where-it-is')?.innerText === w, put(W.where, 'a-file-for-you'), { timeout: WAIT })
        const message = `${put(W.first, `${origin}/open/`)}\n${W.last}`; assert.equal(await page.innerText('#file-message .friend-says'), message); await page.click('#copy-file-message'); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), message); await shot(page, `way-${lang}-3`)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing is wider than the phone'); await checkAxe(page, `way ${lang}`); await v.context.close()
    })
})
