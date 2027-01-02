/* test_try_example.mjs: "No file at hand?" in the box that sends (Issues__Send #605). Each of the three made-up files goes in and is shown as an example; each is sent whole in a picture, and
 * /open/ gives the same bytes back; a file of the person's own takes its place; in Portuguese all of it is Portuguese; nothing of it loads before the press, and no other host is asked.
 *
 *   node --test tests/test_try_example.mjs          See browser.mjs for what it needs. SHOTS=/some/folder keeps pictures */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { WAIT, end, go, look, noFault, openAndSave, origin, picture, pin, saved, says, start, toOpen, toSend, visitor } from './browser.mjs'
import { english, pt } from './lang.mjs'

before(start); after(end)
const NOTE = 'This is an example, and not a file of yours. Everything in it is made up.', NAMES = { card: 'example-card.jpg', photo: 'example-photo.jpg', text: 'example-text.md' }, PHONE = { width: 390, height: 844 }
const press = (page, id) => page.click(`#examples [data-try=${id}]`)
/** The example is in the box, and its look with it. */
const there = async (page, id) => { await page.waitForSelector('#send-form[data-stage=file] #look', { timeout: WAIT }); assert.equal(await page.innerText('#picked .mono, #picked .name-full'), NAMES[id]) }
/** What the box is given, as its bytes: the page makes the same file each time. */
const made = async (page, id) => Buffer.from(await page.evaluate(async id => { const { example } = await import('/assets/app/try-example.js'), b = new Uint8Array(await (await example(id)).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s) }, id), 'base64')
/** Every request went to this machine, or to the pinned release of the API, which this machine answers too. */
const near = v => assert.deepEqual(v.sent.map(x => x.split(' ')[1]).filter(u => ![origin, new URL(pin.host).origin].includes(new URL(u).origin) && !/^(blob|data):/.test(u)), [], 'no other host')
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }) }

for (const at of ['/send/', '/']) for (const id of Object.keys(NAMES)) test(`${at}: the example "${id}" goes in, and is shown as one`, async () => {
    const v = await visitor({ server: false }), { page } = v; await go(page, at); await page.waitForLoadState('networkidle'); assert.ok(!v.sent.some(x => /try-example/.test(x)), 'nothing of it before the press')
    await press(page, id); await there(page, id); await says(page, '#example-note', /This is an example/); assert.equal(await page.innerText('#example-note'), NOTE); assert.equal(await page.evaluate(() => document.activeElement.id), 'example-note')
    if (id !== 'text') assert.ok(await page.evaluate(() => document.querySelector('#look img')?.naturalWidth > 500), 'it is seen'); else assert.match(await page.innerText('#look'), /A picnic by the lake/)
    assert.equal(await page.isVisible('#examples'), false); await page.waitForTimeout(1500); assert.equal(await page.innerText('#picture'), '', 'nobody is asked who sent our own picture'); assert.equal(await page.getAttribute('#send-form', 'data-stage'), 'file')
    assert.ok((await made(page, id)).length < 60 * 1024, 'it is small'); near(v); assert.deepEqual(v.faults, []); await v.context.close()
})

for (const id of Object.keys(NAMES)) test(`the example "${id}" is sent whole in a picture, and /open/ gives the same bytes back`, async () => {
    const v = await visitor({ server: false }), { page } = v; await toSend(page); await press(page, id); await there(page, id); const bytes = await made(page, id)
    assert.ok(await page.isChecked('input[name=via][value=picture]'), 'an example asks for no account'); assert.ok(await page.isHidden('#google-door') && await page.isHidden('#google-shared'), 'and says nothing of Google'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT }); assert.match(await page.innerText('#result'), /Anyone who has this picture can open the file, for ever\./, 'its key is in it: there are no words to say (#522 e)'); assert.equal(await page.locator('#result .words').count(), 0)
    const png = await saved(page, () => page.click('#give-save')); await toOpen(page)          // the picture as it is saved opens at once, and nothing is asked
    const got = await openAndSave(page, () => page.setInputFiles('#open-picture', picture(png.body, png.name))); assert.equal(await page.locator('#unlock input').count(), 0); assert.equal(got.name, NAMES[id]); assert.ok(bytes.length > 100 && Buffer.compare(got.body, bytes) === 0, 'the same bytes'); near(v); assert.deepEqual(v.faults, []); await v.context.close()
})

test('a file of the person takes the place of the example, an example that comes late does not take the place of a file, and "Start again" brings the three back', async () => {
    const v = await visitor({ server: false }), { page } = v, own = picture(Buffer.from('my own words'), 'mine.txt', 'text/plain'); await toSend(page); await press(page, 'card'); await there(page, 'card')
    await page.setInputFiles('#file', own); await says(page, '#picked', /mine\.txt/); assert.ok(await page.isChecked('input[name=via][value=picture]')); await page.waitForSelector('#google-next', { timeout: 15000 })          // and it goes as it would without the example: a picture first, with Google offered, which an example does not do
    assert.equal(await page.isVisible('#example-note'), false); assert.doesNotMatch(await page.innerText('#picked'), /example/)
    await page.click('#start-again'); assert.ok(await page.isVisible('#examples')); await press(page, 'text'); await there(page, 'text'); assert.ok(await page.isVisible('#example-note'))
    await page.click('#start-again'); assert.equal(await page.isVisible('#example-note'), false)
    let free; const gate = new Promise(ok => { free = ok }); await page.route('**/examples/photo.webp', async r => { await gate; await r.continue() })
    await press(page, 'photo'); await page.setInputFiles('#file', own); await says(page, '#picked', /mine\.txt/); free(); await page.waitForTimeout(800); assert.match(await page.innerText('#picked'), /mine\.txt/); assert.equal(await page.isVisible('#example-note'), false)
    assert.equal(await page.textContent('#paste-says'), ''); assert.deepEqual(v.faults, []); await v.context.close()
})

test('an example that does not come is said, and the box still works', async () => {
    const v = await visitor({ server: false, lost: true }), { page } = v; await toSend(page); await page.route('**/examples/photo.webp', r => r.abort()); await press(page, 'photo'); await says(page, '#paste-says', /The example did not come/)
    await press(page, 'text'); await there(page, 'text'); assert.deepEqual(v.faults, []); await v.context.close()
})

test('with the keyboard, and with a press before the code of the page is there', async () => {
    const v = await visitor({ server: false }), { page } = v; await toSend(page); await page.focus('#start-text'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.dataset.try), 'card')
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await there(page, 'text')
    let free; const gate = new Promise(ok => { free = ok }); await page.route('**/app/send.js', async r => { await gate; await r.continue() })
    for (const at of ['/send/', '/']) { await page.goto('about:blank'); await page.goto(origin + at, { waitUntil: 'commit' }); await page.waitForSelector('#examples'); await press(page, 'text'); free(); await there(page, 'text') }
    assert.deepEqual(v.faults, []); await v.context.close()
})

for (const at of ['/send/', '/']) test(`/pt${at}: it is in Portuguese, the text and the card too`, async () => {
    const v = await visitor({ server: false, locale: 'pt-PT', ...at === '/send/' && { viewport: PHONE } }), { page } = v; await go(page, '/pt' + at); await page.waitForLoadState('networkidle')
    assert.deepEqual((await page.locator('#examples button').allInnerTexts()), ['Birthday card', 'Photo', 'Short text'].map(x => pt(x))); assert.equal(await page.innerText('#examples-says'), pt('No file at hand? Try an example:'))
    await press(page, 'text'); await there(page, 'text'); assert.equal(await page.innerText('#example-note'), pt(NOTE)); const words = String(await made(page, 'text')); assert.ok(words.startsWith(`# ${pt('A picnic by the lake')}\n\n${pt('We meet on Saturday at noon, by the old boat house.')}\n\n- ${pt('Bread and cheese')}\n`), words); assert.ok(words.endsWith(pt('This is an example. Everything in it is made up.') + '\n'))
    assert.deepEqual(await english(page, NAMES.text, ...(await page.locator('.mono, [translate=no]').allTextContents()).map(t => t.replace(/\s+/g, ' ').trim())), []); await page.click('#start-again'); await press(page, 'card'); await there(page, 'card'); if (at === '/send/') await shot(page, 'pt-send-card-390'); near(v); assert.deepEqual(v.faults, []); await v.context.close()
})

for (const [size, viewport] of [['320', { width: 320, height: 640 }], ['390', PHONE], ['1280', { width: 1280, height: 900 }]]) test(`it looks right at ${size} px, light and dark`, async () => {
    for (const colorScheme of ['light', 'dark']) for (const lang of ['', '/pt']) for (const at of ['/send/', '/']) {
        const v = await visitor({ server: false, viewport, colorScheme, ...lang && { locale: 'pt-PT' } }), { page } = v, name = `example${lang.replace('/', '-')}${at === '/' ? '-home' : '-send'}-${size}-${colorScheme}`; await go(page, lang + at); await page.waitForLoadState('networkidle')
        if (at === '/' && viewport.width < 900) { assert.equal(await page.isVisible('#examples'), false, 'no room on the home page of a phone'); await v.context.close(); continue }
        for (const b of await page.locator('#examples button').all()) { const r = await b.boundingBox(); assert.ok(r.height >= 44 && r.width >= 44, `${name}: ${JSON.stringify(r)}`) }
        await shot(page, name); await look(page, name + '-whole'); await press(page, 'card'); await there(page, 'card'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' scrolls sideways'); await shot(page, name + '-chosen'); await noFault(page, name + ' chosen'); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
