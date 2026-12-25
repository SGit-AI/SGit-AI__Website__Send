/* test_photo.mjs: the hidden data of a photo comes off before it is encrypted (Issues__Send #450, assets/secret/photo-data.mjs). The photos are made up by
 * tests/photos/make.py, with made-up phones and a place in the open sea, and what is left is read by Pillow, a program that is not ours (tests/photos/check.py).
 *   node --test tests/test_photo.mjs   (python3 with Pillow; SEND_API as for the other tests)   PART=module or PART=pages */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WAIT, origin, start, end, visitor } from './browser.mjs'
import { strip, look, kindOf } from '../website/assets/secret/photo-data.mjs'

const skip = part => !!process.env.PART && process.env.PART !== part
const folder = await mkdtemp(path.join(tmpdir(), 'send-450-'))
execFileSync('python3', [path.join(ROOT, 'tests/photos/make.py'), folder])
const photo = async name => new Uint8Array(await readFile(path.join(folder, name)))
/** The module works on a Blob, as the page gives it a File: it reads the blocks it needs, and gives the cleaned photo as a Blob made of slices. */
const cleaned = async (bytes, type = 'image/jpeg') => { const r = await strip(new Blob([bytes], { type })); return { ...r, bytes: new Uint8Array(await r.blob.arrayBuffer()) } }
/** What Pillow finds left in the cleaned one, and whether every dot of every picture is the same as in the original. */
async function check(name, cleaned) {
    const to = path.join(folder, `clean-${Math.random().toString(36).slice(2)}-${name}`); await writeFile(to, cleaned)
    return JSON.parse(execFileSync('python3', [path.join(ROOT, 'tests/photos/check.py'), path.join(folder, name), to]).toString())
}
const NOTHING = { gps: 0, make: null, model: null, software: null, time: null, unique: null, serial: null, xmp: false, comment: false, text: [] }

describe('the module: what comes off, and what stays', { skip: skip('module') }, () => {
    for (const [name, frames, orientation, colours] of [['iphone.jpg', 2, 6, true], ['android.jpg', 1, 1, false], ['camera.jpg', 1, 3, true], ['photo.png', 1, 8, true], ['photo.webp', 1, 6, true]]) test(`${name}: place, time, phone and numbers are gone, every dot is the same, and which way is up and the colours stay (read by Pillow)`, async () => {
        const r = await cleaned(await photo(name)); assert.equal(r.unchanged, undefined, r.unchanged); assert.deepEqual(r.found.slice(0, 3), ['place', 'time', 'phone'], 'what it held, in this order')
        const c = await check(name, r.bytes)
        assert.deepEqual(c.left, NOTHING); for (const f of c.framesLeft) assert.deepEqual(f, { gps: 0, make: null, when: null }, 'nor in the pictures behind it')
        assert.deepEqual(c.frames, [frames, frames], 'every picture is still there'); assert.ok(c.sameDots.every(Boolean), 'not one dot changed'); assert.deepEqual(c.orientation, [orientation, orientation]); if (colours) assert.ok(c.sameColours, 'the colour profile stays')
        assert.deepEqual(await look(new Blob([r.bytes])), [], 'nothing is found in it any more'); assert.deepEqual((await cleaned(r.bytes)).removed, [], 'cleaning it again changes nothing')
    })
    test('an iPhone photo: both pictures cleaned, MPF still finds the second one, and the data of an app behind them is cut off', async () => {
        const r = await cleaned(await photo('iphone.jpg')); assert.ok(r.removed.includes('Exif, picture 2')); assert.ok(r.removed.includes('what lies behind the pictures')); assert.ok(r.kept.includes('more pictures'))
        assert.ok(!Buffer.from(r.bytes).includes('MADEUP-APP-TRAILER')); assert.equal((await check('iphone.jpg', r.bytes)).format, 'MPO')
    })
    test('a photo with nothing in it stays byte for byte; HEIC and movies are only recognised; broken and hostile files are not changed and say why', async () => {
        const plain = await photo('plain.jpg'), r = await cleaned(plain); assert.deepEqual(r.removed, []); assert.equal(Buffer.compare(Buffer.from(r.bytes), Buffer.from(plain)), 0)
        assert.deepEqual([(await cleaned(await photo('heic.heic'))).unchanged, (await cleaned(await photo('movie.mov'))).unchanged, kindOf(await photo('heic.heic')), kindOf(await photo('movie.mov'))], ['not cleaned yet', 'not cleaned yet', 'heic', 'movie'])
        for (const name of ['cut.jpg', 'bad-mpf.jpg', 'long.png']) { const b = new Blob([await photo(name)]), x = await strip(b); assert.equal(x.unchanged, 'damaged', name); assert.equal(x.blob, b) }
        assert.equal((await strip(new Blob(['just text']))).unchanged, 'not a photo')
    })
    test('5,000 mangled photos: every one either comes out cleaned or unchanged, and none throws or runs away; a large photo is never read whole', async () => {
        let seed = 450; const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
        for (const name of ['iphone.jpg', 'android.jpg', 'camera.jpg', 'photo.png', 'photo.webp']) {
            const good = await photo(name)
            for (let i = 0; i < 1000; i++) {
                const b = random() < 0.3 ? good.slice(0, Math.floor(random() * good.length)) : good.slice(); if (b.length === good.length) for (let k = 0; k < 1 + random() * 8; k++) b[Math.floor(random() * b.length)] = random() * 256
                const at = Date.now(), r = await strip(new Blob([b])); assert.ok(r.unchanged || Array.isArray(r.removed), name); assert.ok(Date.now() - at < 1000, 'quick'); assert.ok(r.blob.size <= b.length + 64, 'it never grows by more than the orientation')
            }
        }
        const big = new Uint8Array(30 * 1024 * 1024), whole = await photo('android.jpg'), eoi = Buffer.from(whole).indexOf(Buffer.from([0xff, 0xd9])), head = whole.subarray(0, eoi); big.set(head); big.fill(0x11, head.length); big.set([0xff, 0xd9], big.length - 2)          // a long scan: the module reads it 256 KB at a time
        let most = 0; const blob = new Blob([big]), slice = blob.slice.bind(blob); blob.slice = (...a) => { const s = slice(...a), all = s.arrayBuffer.bind(s); s.arrayBuffer = () => { most = Math.max(most, s.size); return all() }; return s }          // what is read, not the slices that the cleaned photo is made of
        const r = await strip(blob); assert.equal(r.unchanged, undefined); assert.ok(most <= 256 * 1024, `the most read at once: ${most}`); assert.ok(r.found.includes('place'))
    })
})

describe('the pages: a photo goes without its hidden data, unless the person says otherwise', { skip: skip('pages') }, () => {
    before(start); after(end)
    const choose = async (page, files) => { await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', files) }
    /** Makes the picture of the file, opens it in another browser with its six words, and gives the bytes that come out. */
    async function through(page, name) {
        await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go')
        await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT }); const words = (await page.innerText('#result .words')).trim()
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]), png = await readFile(await d.path())
        const o = await visitor(); await o.page.goto(origin + '/open/'); await o.page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png })
        await o.page.waitForSelector('#unlock input', { timeout: WAIT }); await o.page.fill('#unlock input', words); await o.page.keyboard.press('Enter'); await o.page.waitForSelector('#got', { timeout: WAIT })
        const [s] = await Promise.all([o.page.waitForEvent('download', { timeout: WAIT }), o.page.click('#save-file')]); const out = { name: s.suggestedFilename(), bytes: await readFile(await s.path()) }; await o.context.close(); return out
    }
    test('by default: the line says what came off, "What was in it?" lists it, and what arrives has no place, the same dots, and the same orientation', async () => {
        const v = await visitor(), { page } = v, original = await photo('iphone.jpg'); await choose(page, { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(original) })
        await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.equal(await page.innerText('#photo-data p'), 'Place, time, phone and its own numbers removed from this photo.')
        await page.click('#photo-data summary'); assert.match(await page.innerText('#photo-data ul'), /The place where it was taken/)
        const got = await through(page, 'IMG_0001.jpg'); assert.equal(got.name, 'IMG_0001.jpg'); assert.equal(Buffer.compare(got.bytes, Buffer.from((await cleaned(original)).bytes)), 0, 'the cleaned photo, as the module makes it')
        const c = await check('iphone.jpg', got.bytes); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots.every(Boolean)); assert.deepEqual(c.orientation, [6, 6])
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('"Send it as it is": one press, the line says what goes with it, and the original arrives byte for byte', async () => {
        const v = await visitor(), { page } = v, original = await photo('android.jpg'); await choose(page, { name: 'PXL_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(original) })
        await page.waitForSelector('#photo-as-is', { timeout: WAIT }); await page.click('#photo-as-is'); assert.equal(await page.innerText('#photo-data p'), 'This photo says where it was taken.')
        const got = await through(page, 'PXL_0001.jpg'); assert.equal(Buffer.compare(got.bytes, Buffer.from(original)), 0, 'byte for byte'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('photos in a zip are cleaned too, and the line says how many; a HEIC photo is told that it goes as it is', async () => {
        const v = await visitor(), { page } = v; await choose(page, [{ name: 'IMG_0002.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('camera.jpg')) }, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up notes') }])
        await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^Place, time, phone, its own numbers and notes removed from one photo in it\. To send a photo as it is, choose it alone\./)
        const got = await through(page, 'files.zip'); const zipped = path.join(folder, 'got.zip'); await writeFile(zipped, got.bytes)
        const inside = execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); open(sys.argv[2],"wb").write(z.read([n for n in z.namelist() if n.endswith(".jpg")][0]))', zipped, path.join(folder, 'from-zip.jpg')])
        const c = await check('camera.jpg', await readFile(path.join(folder, 'from-zip.jpg'))); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots.every(Boolean)); assert.ok(inside !== undefined)
        await choose(page, { name: 'IMG_0003.heic', mimeType: 'image/heic', buffer: Buffer.from(await photo('heic.heic')) }); await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /can hold the place where it was taken\. We cannot take it off this kind yet/)
        await choose(page, { name: 'drawing.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('plain.jpg')) }); await page.waitForSelector('#file-look .look', { timeout: WAIT }); assert.equal(await page.locator('#photo-data').count(), 0, 'nothing in it: no line')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
})
