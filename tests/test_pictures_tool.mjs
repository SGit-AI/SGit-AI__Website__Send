/* test_pictures_tool.mjs: the pages of the picture tool (Issues__Send #821): /tools/smaller-photo/, /tools/cover-part-of-a-picture/ and /tools/crop-a-photo/, in Chromium, with the made-up
 * pictures of tests/picture-tool/make.py. What a page saves is read again by Pillow. The engine alone is in test_picture_tool.mjs.
 *   node --test tests/test_pictures_tool.mjs   PART=save, hand or look; AXE and SHOTS as in browser.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, go, saved, look } from './browser.mjs'
import { parts } from './stop.mjs'

const { skip } = parts('save', 'hand', 'look'), PY = path.join(ROOT, 'tests/picture-tool'), folder = await mkdtemp(path.join(tmpdir(), 'send-pictures-')); execFileSync('python3', [path.join(PY, 'make.py'), folder])
const SMALL = '/tools/smaller-photo/', COVER = '/tools/cover-part-of-a-picture/', CROP = '/tools/crop-a-photo/', f = name => path.join(folder, name); let count = 0
before(start); after(end)
async function tool(at, files, options) {
    const v = await visitor(options), { page } = v; await go(page, at); await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); await page.waitForLoadState('networkidle'); v.sent.length = 0
    if (files) { await page.setInputFiles('#file', [files].flat().map(f)); await page.waitForSelector('#edit:not([hidden]), #several:not([hidden])', { timeout: WAIT }) } return v
}
const ready = page => page.waitForFunction(() => !document.querySelector('#save').disabled && !document.querySelector('#new').hidden, null, { timeout: WAIT })
/** What Pillow says about a file that the page saved. */
async function read(file, part = []) { const to = path.join(folder, `saved-${++count}`); await writeFile(to, file.body); return { ...JSON.parse(execFileSync('python3', [path.join(PY, 'check.py'), to, ...part.map(String)]).toString()), name: file.name } }
const save = async (page, part) => { await ready(page); return read(await saved(page, () => page.click('#save')), part) }
const quiet = v => { assert.deepEqual(v.sent.filter(s => !/^GET (blob:|http:\/\/127\.0\.0\.1:\d+\/((r\/[0-9a-f]{10}\/)?assets)\/)/.test(s)), [], 'a request'); assert.deepEqual(v.faults, []) }
/** Where a part stands, as shares of the picture. */
const place = (page, which) => page.evaluate(w => { const s = document.querySelector('.t-stage').getBoundingClientRect(), r = document.querySelector(`[data-part="${w}"]`).getBoundingClientRect(); return [(r.x - s.x) / s.width, (r.y - s.y) / s.height, r.width / s.width, r.height / s.height].map(n => +n.toFixed(3)) }, which)
async function pull(page, x0, y0, x1, y1) { await page.locator('.t-stage').scrollIntoViewIfNeeded(); const b = await page.locator('.t-stage').boundingBox(), at = (x, y) => [b.x + b.width * x, b.y + b.height * y]; await page.mouse.move(...at(x0, y0)); await page.mouse.down(); await page.mouse.move(...at((x0 + x1) / 2, (y0 + y1) / 2)); await page.mouse.move(...at(x1, y1)); await page.mouse.up() }

describe('what is saved', { concurrency: 3, skip: skip('save') }, () => {
    test('smaller: under 1 MB at once, under 500 KB, and a size of one\'s own; the page says both sizes, and nothing hidden is left', async () => {
        const v = await tool(SMALL, 'photo.jpg'), { page } = v; let r = await save(page); assert.equal(r.name, 'photo-smaller.jpg'); assert.ok(r.bytes <= 1e6 && r.bytes > 3e5, String(r.bytes)); assert.deepEqual([r.exif, r.xmp], [0, false]); assert.match(await page.innerText('#now'), /^Before: 1\.\d+ MB, 1,600 × 1,000 dots\. Now: 0\.\d+ MB, /)
        await page.check('input[value="500000"]'); r = await save(page); assert.ok(r.bytes <= 5e5, String(r.bytes)); await page.check('input[value=own]'); await page.fill('#own-size', '60'); r = await save(page); assert.ok(r.bytes <= 6e4, String(r.bytes)); assert.ok(r.size[0] < 1600); assert.match(await page.innerText('#now'), /fewer dots, so it is less sharp/)
        await page.selectOption('#kind', 'image/webp'); r = await save(page); assert.deepEqual([r.format, r.name], ['WEBP', 'photo-smaller.webp']); quiet(v); await v.context.close()
    })
    test('a picture that is small enough stays as it is, and a phone photo of 30 million dots goes on after a warning and a press', async () => {
        const v = await tool(SMALL, 'side.jpg'), { page } = v; assert.match(await page.innerText('#now'), /smaller than that already/); assert.ok(await page.isDisabled('#save')); await page.setInputFiles('#file', f('phone.jpg')); await page.waitForSelector('#ask button', { timeout: WAIT }); await page.waitForFunction(() => /very large\. On a phone this page may close/.test(document.querySelector('#says').innerText), null, { timeout: WAIT }); assert.ok(await page.isHidden('#edit'), 'not opened')
        await page.setInputFiles('#file', f('side.jpg')); await page.waitForSelector('#edit:not([hidden])', { timeout: WAIT }); assert.ok(await page.isHidden('#ask'), 'another picture: the question is gone')
        await page.setInputFiles('#file', f('phone.jpg')); await page.click('#ask button'); await page.waitForSelector('#edit:not([hidden])', { timeout: WAIT }); assert.equal(await page.textContent('#opened'), 'phone.jpg'); assert.ok(await page.isHidden('#ask')); const r = await save(page); assert.ok(r.bytes <= 1e6); quiet(v); await v.context.close()
    })
    test('several photos: each to the size, one ZIP, and a file that is no picture is named', async () => {
        const { page, context } = await tool(SMALL, ['photo.jpg', 'phone.jpg', 'side.jpg', 'still.gif', 'cut.jpg', 'drawing.svg']); await page.waitForSelector('#more:not([hidden])', { timeout: WAIT }); assert.match(await page.innerText('#several'), /phone\.jpg\s+Very large, so it waits\./); await page.waitForFunction(() => /Save the others first/.test(document.querySelector('#several').innerText), null, { timeout: WAIT }); assert.ok(await page.isEnabled('#several > .h-btns .btn')); await page.click('#more button'); await page.waitForFunction(() => document.querySelector('#more').hidden && !document.querySelector('#several .btn').disabled, null, { timeout: WAIT }); assert.match(await page.innerText('#several'), /drawing\.svg\s+This file is none of these/); assert.match(await page.innerText('#several'), /side\.jpg\s+\d+ KB, small already\. Only its hidden data came off\./); assert.match(await page.innerText('#several'), /cut\.jpg\s+It does not read as it should.*It is not in the ZIP\./); const z = await saved(page, () => page.click('#several .btn')); await writeFile(f('all.zip'), z.body)
        const got = JSON.parse(execFileSync('python3', ['-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps({i.filename:i.file_size for i in z.infolist()}))', f('all.zip')]).toString()); assert.ok(JSON.parse(execFileSync('python3', ['-c', 'import zipfile,sys,json,io;from PIL import Image,ExifTags;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps([[k for k in Image.open(io.BytesIO(z.read(n))).getexif() if k!=274] for n in z.namelist()]))', f('all.zip')]).toString()).every(x => !x.length), 'no hidden data but which way is up'); assert.deepEqual(Object.keys(got), ['photo.jpg', 'phone.jpg', 'side.jpg', 'still.png']); assert.ok(Object.values(got).every(n => n <= 1e6)); await context.close()
    })
    for (const turn of [0, 1]) test(`cover: what is under it is gone in the file, with the mouse${turn ? ', on a picture that was turned first' : ''}`, async () => {
        const v = await tool(COVER, 'photo.jpg'), { page } = v; assert.match(await page.innerText('#now'), /Nothing is covered yet/); assert.ok(await page.isDisabled('#save'))
        if (turn) { await page.click('[data-to=crop]'); await page.click('text=Turn right'); await page.click('[data-to=cover]') }          // turned, x is 1 - y of before, and y is x
        await pull(page, ...(turn ? [0.49, 0.37, 0.62, 0.64] : [0.37, 0.38, 0.64, 0.51])); const r = await save(page); assert.deepEqual(r.size, turn ? [1000, 1600] : [1600, 1000]); assert.equal(r.pink, 0); assert.equal(r.name, 'photo-covered.jpg'); assert.match(await page.innerText('#now'), /what is under the cover is gone\. Your original still has it\./); quiet(v); await v.context.close()
    })
    test('crop: the part that was pulled, a square, and turned; a crop leaves the covers at their places', async () => {
        const v = await tool(CROP, 'photo.jpg'), { page } = v; await pull(page, 0.25, 0.2, 0.75, 0.8); let r = await save(page); assert.ok(Math.abs(r.size[0] - 800) < 12 && Math.abs(r.size[1] - 600) < 12, r.size.join()); assert.ok(r.pink > 20000); await page.click('text=Turn left'); r = await save(page); assert.ok(r.size[1] > r.size[0])
        await page.click('text=All of it again'); assert.ok(await page.isDisabled('#save')); await page.click('text=A square'); assert.deepEqual((await save(page)).size, [1000, 1000]); await page.click('[data-to=cover]'); await pull(page, 0.37, 0.38, 0.64, 0.51); r = await save(page); assert.deepEqual([r.size, r.pink], [[1000, 1000], 0]); quiet(v); await v.context.close()
    })
})
describe('nothing of the old picture', { skip: skip('save') }, () => {
    test('a photo with a small preview, a second picture and a ZIP inside: covered and saved from the page, only the new picture is in the file', async () => {
        const v = await tool(COVER, 'preview.jpg'), { page } = v; await pull(page, 0.37, 0.38, 0.64, 0.51); const r = await save(page); assert.deepEqual([r.preview, r.pictures, r.zip, r.exif, r.pink], [false, 1, false, 0, 0]); quiet(v); await v.context.close()
    })
})
describe('by hand', { concurrency: 3, skip: skip('hand') }, () => {
    test('with the keyboard alone: a cover is made, moved, made larger and taken away, and each step is said', async () => {
        const { page, context } = await tool(COVER, 'photo.jpg'); await page.focus('#another-cover'); await page.keyboard.press('Enter'); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Cover 1'); const was = await place(page, 0)
        for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'Shift+ArrowRight', 'Shift+ArrowDown']) await page.keyboard.press(k); const now = await place(page, 0); assert.deepEqual(now.map((n, i) => n > was[i]), [true, true, true, true]); await page.waitForFunction(() => /dots, .* from the left and .* from the top/.test(document.querySelector('#part-says').textContent))
        for (let i = 0; i < 120; i++) await page.keyboard.press('ArrowRight'); const edge = await place(page, 0); assert.ok(edge[0] + edge[2] <= 1.001 && edge[0] + edge[2] > 0.99, 'it stays on the picture'); await page.keyboard.press('Delete'); assert.equal(await page.locator('.t-part--cover').count(), 0); assert.equal(await page.evaluate(() => document.activeElement.id), 'another-cover'); assert.ok(await page.isDisabled('#save')); await context.close()
    })
    test('a cover is moved, and pulled larger at its corner; the old result cannot be saved while the new one is made', async () => {
        const { page, context } = await tool(COVER, 'photo.jpg'); await pull(page, 0.1, 0.1, 0.3, 0.3); await ready(page); await pull(page, 0.2, 0.2, 0.5, 0.5); assert.deepEqual((await place(page, 0)).map(n => +n.toFixed(1)), [0.4, 0.4, 0.2, 0.2]); assert.ok(await page.isHidden('#new'), 'the old one is gone at once'); await pull(page, 0.6, 0.6, 0.9, 0.8); assert.deepEqual((await place(page, 0)).map(n => +n.toFixed(1)), [0.4, 0.4, 0.5, 0.4]); assert.equal(await page.locator('.t-part--cover').count(), 1); await context.close()
    })
    test('dropped and pasted; a new picture takes the place of the old one; what does not open is said', async () => {
        const { page, context } = await tool(COVER), give = (kind, name, type, body) => page.evaluate(([kind, name, type, b]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], name, { type })); document.dispatchEvent(kind === 'drop' ? new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }) : new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }, [kind, name, type, body])
        const { readFile } = await import('node:fs/promises'), b64 = async n => (await readFile(f(n))).toString('base64'); await give('drop', 'a.gif', 'image/gif', await b64('still.gif')); await page.waitForFunction(() => document.querySelector('#opened')?.textContent === 'a.gif'); await give('paste', 'b.png', 'image/png', await b64('clear.png')); await page.waitForFunction(() => document.querySelector('#opened').textContent === 'b.png')
        for (const [n, w] of [['moves.gif', /This picture moves/], ['cut.jpg', /does not read as it should/], ['many.png', /more than 50 million dots/]]) { await give('drop', n, '', await b64(n)); await page.waitForFunction(t => new RegExp(t).test(document.querySelector('#says').textContent), w.source, { timeout: WAIT }); assert.ok(await page.isHidden('#edit')) } await context.close()
    })
    test('"Send it" takes the new picture to the box that sends, and nothing of the original', async () => {
        const v = await tool(COVER, 'photo.jpg'), { page } = v; await pull(page, 0.37, 0.38, 0.64, 0.51); await ready(page); await page.click('#send'); await page.waitForURL(u => u.pathname === '/', { timeout: WAIT }); await page.waitForFunction(() => /photo-covered\.jpg/.test(document.body.innerText), null, { timeout: WAIT }); assert.ok(!v.sent.some(r => /^(POST|PUT)/.test(r))); await v.context.close()
    })
})
describe('look', { concurrency: 2, skip: skip('look') }, () => {
    for (const [lang, colorScheme] of [['', 'light'], ['/pt', 'dark']]) test(`no page is wider than the screen, also with double text, and the accessibility check finds nothing; ${lang || 'English'}, ${colorScheme}`, async () => {
        for (const at of [SMALL, COVER, CROP]) {
            const v = await tool(lang + at, 'photo.jpg', { colorScheme }), { page } = v; if (at === COVER) await page.click('#another-cover'); if (at === CROP) await page.locator('#controls .h-btns .btn').nth(2).click()
            for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 844 }); for (const size of ['200%', '']) { await page.evaluate(s => { document.documentElement.style.fontSize = s }, size); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at} ${width} ${size}`) } if (width !== 320) await look(page, `picture-${at.split('/')[2]}-${width}-${colorScheme}${lang.replace('/', '-')}`) }
            if (lang) { await ready(page); const left = (await page.innerText('main')).match(/\b(the|picture|cover|dots|with|size)\b/gi); assert.equal(left, null, `${at}: ${left}`) } await v.context.close()
        }
    })
})
