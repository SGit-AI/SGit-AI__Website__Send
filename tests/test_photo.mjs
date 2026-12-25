/* test_photo.mjs: the hidden data of a photo comes off before it is encrypted (Issues__Send #450, assets/secret/photo-data.mjs). The photos are made up by
 * tests/photos/make.py, with made-up phones and a place in the open sea, and what is left is read by Pillow, a program that is not ours (tests/photos/check.py).
 *   node --test tests/test_photo.mjs   (python3 with Pillow; SEND_API as for the other tests)   PART=module or PART=pages */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WAIT, origin, start, end, visitor, look as axe } from './browser.mjs'
import { strip, look, kindOf } from '../website/assets/secret/photo-data.mjs'
import { details } from '../website/assets/secret/photo-read.mjs'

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
const NOTHING = { gps: 0, make: null, model: null, software: null, time: null, unique: null, serial: null, maker: false, xmp: false, comment: false, text: [] }

/** The blocks of a file, each as its bytes in hex, in their order: JPEG segments (a scan with its data as one), PNG chunks, WebP chunks. For "an ordered subset". */
function blocks(b) {
    const B = Buffer.from(b), list = []
    if (B[0] === 0xff && B[1] === 0xd8) {
        let at = 2
        while (at + 4 <= B.length) {
            if (B[at + 1] === 0xd9) { list.push('ffd9'); break }
            const len = B.readUInt16BE(at + 2); let end = at + 2 + len
            if (B[at + 1] === 0xda) { while (end + 1 < B.length && !(B[end] === 0xff && B[end + 1] !== 0 && !(B[end + 1] >= 0xd0 && B[end + 1] <= 0xd7))) end++ }
            list.push(B.subarray(at, end).toString('hex')); at = end
        }
    } else if (B.subarray(1, 4).toString() === 'PNG') { for (let at = 8; at + 12 <= B.length;) { const len = B.readUInt32BE(at); list.push(B.subarray(at, at + 12 + len).toString('hex')); at += 12 + len } }
    else for (let at = 12; at + 8 <= B.length;) { const len = B.readUInt32LE(at + 4), step = 8 + len + (len & 1); list.push(B.subarray(at, at + step).toString('hex')); at += step }
    return list
}
/** Every block of the result is a block of the original, in the same order, but for the one new minimal Exif and the flags of VP8X. */
function orderedSubset(before, after) {
    const old = blocks(before); let from = 0
    for (const x of blocks(after)) {
        if (/^ffe10022457869660000/.test(x) || /^ffe000104a46494600.{14}0000$/.test(x) || /^0000001a65584966/.test(x) || /^455849461a000000/.test(x) || /^56503858/.test(x)) continue          // the new Exif in JPEG, PNG and WebP; VP8X
        const at = old.indexOf(x, from); if (at < 0) return false; from = at + 1
    }
    return true
}

describe('the module: a keep-list, and what stays (security round 71)', { skip: skip('module') }, () => {
    for (const [name, frames, orientation, colours] of [['iphone.jpg', [2, 1], 6, true], ['android.jpg', [1, 1], 1, false], ['camera.jpg', [1, 1], 3, true], ['preview.jpg', [1, 1], 1, false], ['adobe-rgb.jpg', [1, 1], 1, false], ['unread-exif.jpg', [1, 1], 1, false], ['owner.jpg', [1, 1], 1, false], ['photo.png', [1, 1], 8, true], ['anim.png', [3, 3], 1, false], ['photo.webp', [1, 1], 6, true], ['anim.webp', [3, 3], 1, false], ['jfif-preview.jpg', [1, 1], 1, false], ['jfxx.jpg', [1, 1], 1, false], ['unknown.jpg', [1, 1], 1, false], ['unknown.png', [1, 1], 1, false], ['unknown.webp', [1, 1], 1, false], ['makernote.jpg', [1, 1], 1, false]]) test(`${name}: nothing of its data is left, every dot is the same, which way is up and the colours stay, and its blocks are an ordered subset (read by Pillow)`, async () => {
        const before = await photo(name), r = await cleaned(before); assert.equal(r.unchanged, undefined, r.unchanged); assert.ok(r.removed.length)
        const c = await check(name, r.bytes)
        assert.deepEqual(c.left, NOTHING); for (const f of c.framesLeft) assert.deepEqual(f, { gps: 0, make: null, when: null })
        assert.deepEqual(c.frames, frames, frames[1] < frames[0] ? 'the second picture for bright screens goes' : 'every frame stays'); assert.ok(c.sameDots.every(Boolean), 'not one dot of what is shown changed'); assert.deepEqual(c.orientation, [orientation, orientation]); if (colours) assert.ok(c.sameColours, 'the colour profile stays')
        assert.ok(orderedSubset(before, r.bytes), 'an ordered subset of the blocks of the original'); assert.deepEqual(await look(new Blob([r.bytes])), []); assert.deepEqual((await cleaned(r.bytes)).removed, [], 'cleaning it again changes nothing')
    })
    test('what it held is named, in this order: the place, the GPS of XMP, the preview, the second picture, a trailer', async () => {
        assert.deepEqual((await cleaned(await photo('iphone.jpg'))).found, ['place', 'time', 'phone', 'numbers', 'picture', 'text'])
        assert.deepEqual((await cleaned(await photo('preview.jpg'))).found, ['phone', 'preview'])
        const i = await cleaned(await photo('iphone.jpg')); assert.ok(i.removed.includes('MPF') && i.removed.includes('what lies behind the picture')); assert.ok(!Buffer.from(i.bytes).includes('MADEUP-APP-TRAILER'))
        assert.deepEqual((await cleaned(await photo('owner.jpg'))).found, ['text']); const u = await cleaned(await photo('unread-exif.jpg')); assert.ok(u.removed.includes('Exif') && !Buffer.from(u.bytes).includes('MADE-UP-HIDDEN'), 'what nobody can read goes too (security round 73)')
        assert.deepEqual((await cleaned(await photo('makernote.jpg'))).found, ['numbers'], "the phone's own numbers (MakerNote) are named")
        for (const [name, gone, what] of [['jfif-preview.jpg', 'the preview in JFIF', 'preview'], ['jfxx.jpg', 'APP0', 'preview'], ['unknown.jpg', 'APP4', 'text'], ['unknown.png', 'prVt', 'text'], ['unknown.png', 'caBX', 'text'], ['unknown.webp', 'ABCD', 'text']]) { const r = await cleaned(await photo(name)); assert.ok(r.removed.includes(gone), `${name}: ${gone} goes, ${JSON.stringify(r.removed)}`); assert.ok(r.found.includes(what), name) }
        assert.ok(Buffer.from((await cleaned(await photo('jfif-preview.jpg'))).bytes).includes(Buffer.from('JFIF\0')), 'plain JFIF stays, without its preview')
        const a = await cleaned(await photo('android.jpg')); assert.ok(a.removed.includes('XMP')); assert.ok(!Buffer.from(a.bytes).includes('made-up-0001'))
    })
    test('odd files and other kinds are not changed, and say why: no end, a length past the end, a second SOI, an unknown marker, colours stored as RGB; GIF, TIFF, HEIC, movies, text', async () => {
        for (const [name, why] of [['cut.jpg', 'no end'], ['long.png', 'damaged'], ['second-soi.jpg', 'a second SOI'], ['unknown-marker.jpg', 'an unknown marker'], ['long-adobe.jpg', 'colours stored another way'], ['critical.png', 'an unknown critical chunk'], ['anim.gif', 'not this kind'], ['photo.tiff', 'not this kind'], ['heic.heic', 'not this kind'], ['movie.mov', 'not this kind']]) {
            const b = new Blob([await photo(name)]), x = await strip(b); assert.equal(x.unchanged, why, name); assert.equal(x.blob, b, name)
        }
        assert.equal((await strip(new Blob(['just text']))).unchanged, 'not a photo'); assert.equal(kindOf(await photo('anim.gif')), 'gif')
        const original = await photo('plain.jpg'), plain = await cleaned(original); assert.deepEqual([plain.found, plain.removed], [[], []], 'only a JFIF with no preview: nothing that says anything'); assert.equal(Buffer.compare(Buffer.from(plain.bytes), Buffer.from(original)), 0, 'so it stays byte for byte')
    })
    test('5,000 mangled photos: every one either comes out cleaned and an ordered subset, or unchanged; none throws or runs away; a large photo is never read whole', async () => {
        let seed = 450; const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
        for (const name of ['iphone.jpg', 'android.jpg', 'camera.jpg', 'photo.png', 'photo.webp']) {
            const good = await photo(name)
            for (let i = 0; i < 1000; i++) {
                const b = random() < 0.3 ? good.slice(0, Math.floor(random() * good.length)) : good.slice(); if (b.length === good.length) for (let k = 0; k < 1 + random() * 8; k++) b[Math.floor(random() * b.length)] = random() * 256
                const at = Date.now(), r = await strip(new Blob([b])); assert.ok(r.unchanged || Array.isArray(r.removed), name); assert.ok(Date.now() - at < 2000, 'quick'); assert.ok(r.blob.size <= b.length + 64, 'it never grows by more than the orientation')
                if (!r.unchanged && r.removed.length && i % 10 === 0) assert.ok(orderedSubset(b, new Uint8Array(await r.blob.arrayBuffer())), `${name}, ${i}`)
            }
        }
        const big = new Uint8Array(30 * 1024 * 1024), whole = await photo('android.jpg'), eoi = Buffer.from(whole).indexOf(Buffer.from([0xff, 0xd9])), head = whole.subarray(0, eoi); big.set(head); big.fill(0x11, head.length); big.set([0xff, 0xd9], big.length - 2)          // a long scan: read 256 KB at a time
        let most = 0; const blob = new Blob([big]), slice = blob.slice.bind(blob); blob.slice = (...a) => { const x = slice(...a), all = x.arrayBuffer.bind(x); x.arrayBuffer = () => { most = Math.max(most, x.size); return all() }; return x }
        const r = await strip(blob); assert.equal(r.unchanged, undefined); assert.ok(most <= 256 * 1024, `the most read at once: ${most}`); assert.ok(r.found.includes('place'))
    })
})

describe('the reader of the tool: what a photo says, from made-up photos, and hostile ones do no harm (#451)', { skip: skip('module') }, () => {
    test('each kind: the place in degrees and how near, the time, the phone and the numbers; HEIC and movies: the place; text stays text', async () => {
        for (const [name, phone] of [['iphone.jpg', 'MadeUpPhone'], ['photo.png', 'MadeUpPhone'], ['photo.webp', 'MadeUpPhone'], ['heic-place.heic', 'MadeUpPhone'], ['movie-place.mov', '']]) {
            const d = await details(new Blob([await photo(name)])); assert.deepEqual([d.place.lat, d.place.lon], [0.5, -0.5], name); assert.ok(d.place.within >= 1, name); assert.equal(d.phone.make ?? '', phone, name)
        }
        const i = await details(new Blob([await photo('iphone.jpg')])); assert.equal(i.time, '2026:12:24 10:11:12'); assert.ok(i.numbers.some(([w, n]) => w === 'This photo' && n === '0123456789abcdef0123456789abcdef')); assert.ok(i.rows.some(r => r.group === 'GPS' && r.name === 'GPSLatitude'))
        const p = await details(new Blob([await photo('plain.jpg')])); assert.equal(p.place, null); assert.deepEqual(p.rows, [])
    })
    test('5,000 mangled photos: the reader never throws and never runs away', async () => {
        let seed = 451; const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
        for (const name of ['iphone.jpg', 'photo.png', 'photo.webp', 'heic-place.heic', 'movie-place.mov']) {
            const good = await photo(name)
            for (let i = 0; i < 1000; i++) {
                const b = random() < 0.3 ? good.slice(0, Math.floor(random() * good.length)) : good.slice(); if (b.length === good.length) for (let k = 0; k < 1 + random() * 8; k++) b[Math.floor(random() * b.length)] = random() * 256
                const at = Date.now(), d = await details(new Blob([b])); assert.ok(Array.isArray(d.rows) && d.rows.length <= 410, name); assert.ok(Date.now() - at < 2000); assert.ok(d.rows.every(r => typeof r.value === 'string' && r.value.length <= 301), 'every value is short text')
            }
        }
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
        await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.equal(await page.innerText('#photo-data summary'), 'Place, time and phone removed'); assert.ok(await page.isHidden('#photo-as-is'), 'one line, and the rest behind it')
        await page.click('#photo-data summary'); assert.match(await page.innerText('#photo-data ul'), /The place where it was taken/)
        const got = await through(page, 'IMG_0001.jpg'); assert.equal(got.name, 'IMG_0001.jpg'); assert.equal(Buffer.compare(got.bytes, Buffer.from((await cleaned(original)).bytes)), 0, 'the cleaned photo, as the module makes it')
        const c = await check('iphone.jpg', got.bytes); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots.every(Boolean)); assert.deepEqual(c.orientation, [6, 6])
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('when the code for it does not load, nothing is silent: the line says that the data is still there; and without the code that looks at files, the photo does not go', async () => {
        for (const [file, says] of [['photo-data.mjs', '#photo-data'], ['send-look.js', '#progress']]) {
            const v = await visitor(), { page } = v; await v.context.route(u => u.href.includes(file), r => r.abort()); await choose(page, { name: 'IMG_0001', mimeType: file === 'send-look.js' ? 'application/octet-stream' : 'image/jpeg', buffer: Buffer.from(await photo('iphone.jpg')) }); if (file === 'send-look.js') { await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go') }
            await page.waitForFunction(s => /hidden data (was not taken off|is still in it)/.test(document.querySelector(s)?.textContent ?? ''), says, { timeout: WAIT }); assert.equal(await page.locator('#result:not(.hidden)').count(), 0); await v.context.close()
        }
    })
    test('"Send it as it is": one press, the line says what goes with it, and the original arrives byte for byte', async () => {
        const v = await visitor(), { page } = v, original = await photo('android.jpg'); await choose(page, { name: 'PXL_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(original) })
        await page.click('#photo-data summary', { timeout: WAIT }); await page.click('#photo-as-is'); assert.equal(await page.innerText('#photo-data summary'), 'This photo says where it was taken')
        const got = await through(page, 'PXL_0001.jpg'); assert.equal(Buffer.compare(got.bytes, Buffer.from(original)), 0, 'byte for byte'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a name that holds the date: "photo.jpg" is offered, not forced; a zip that was given is said to go as it was; an odd photo says so before the press on send', async () => {
        const v = await visitor(), { page } = v, original = await photo('android.jpg'); await choose(page, { name: 'IMG_20261225_101112.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(original) })
        await page.click('#photo-data summary', { timeout: WAIT }); assert.equal(await page.innerText('#photo-name'), 'Its name says when it was taken. Call it photo.jpg'); await page.click('#photo-name'); assert.equal(await page.innerText('#photo-name'), 'Keep the name IMG_20261225_101112.jpg')
        const got = await through(page, 'photo.jpg'); assert.equal(got.name, 'photo.jpg'); assert.equal(Buffer.compare(got.bytes, Buffer.from((await cleaned(original)).bytes)), 0, 'renamed, and cleaned')
        await choose(page, { name: 'holiday.zip', mimeType: 'application/zip', buffer: Buffer.from('PK\x03\x04made-up') }); await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^Photos inside a zip that you were given go as they were: we do not open it/)
        await choose(page, { name: 'odd.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('second-soi.jpg')) }); await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^We could not read this photo safely, so its hidden data was not taken off\. It goes as it is/); assert.ok(await page.isVisible('#go'), 'before the press: the person decides')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('no place goes out without a word (security round 73): a new kind of image, a zip inside a folder; a Word document is not called a zip', async () => {
        const v = await visitor(), { page } = v; await choose(page, { name: 'new.jxl', mimeType: 'image/jxl', buffer: Buffer.from(await photo('new-kind.jxl')) }); await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^A photo of this kind can hold the place where it was taken/)
        assert.deepEqual(await page.evaluate(async () => { const zip = new Uint8Array([80, 75, 3, 4, 0, 0]), items = ['trip/photos.zip', 'trip/plan.docx', 'trip/x.jxl', 'trip/notes.txt'].map((path, i) => ({ path, file: new File([i < 2 ? zip : 'made up'], path.split('/')[1], { type: i === 2 ? 'image/jxl' : '' }) })); await (await import('/assets/app/several.js')).cleanPhotos(items); return items.map(i => i.uncleaned !== undefined) }), [true, false, true, false])
        await choose(page, { name: 'plan.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK\x03\x04made-up') }); await page.waitForSelector('#look', { timeout: WAIT }); assert.equal(await page.locator('#photo-data').count(), 0); await v.context.close()
    })
    test('photos in a zip are cleaned too, and the line says how many; a HEIC photo is told that it goes as it is', async () => {
        const v = await visitor(), { page } = v; await choose(page, [{ name: 'IMG_0002.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('camera.jpg')) }, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up notes') }])
        await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^Place, time, phone, its own numbers and notes removed from one photo in it\. To send a photo as it is, choose it alone\./)
        const got = await through(page, 'files.zip'); const zipped = path.join(folder, 'got.zip'); await writeFile(zipped, got.bytes)
        const inside = execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); open(sys.argv[2],"wb").write(z.read([n for n in z.namelist() if n.endswith(".jpg")][0]))', zipped, path.join(folder, 'from-zip.jpg')])
        const c = await check('camera.jpg', await readFile(path.join(folder, 'from-zip.jpg'))); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots.every(Boolean)); assert.ok(inside !== undefined)
        await choose(page, { name: 'IMG_0003.heic', mimeType: 'image/heic', buffer: Buffer.from(await photo('heic.heic')) }); await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /can hold the place where it was taken\. We cannot take it off this kind, so it goes as it is\./)
        await choose(page, { name: 'drawing.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('plain.jpg')) }); await page.waitForSelector('#file-look .look', { timeout: WAIT }); assert.equal(await page.locator('#photo-data').count(), 0, 'nothing in it: no line')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
})

describe('the tool: /tools/photo-data/ shows what a photo says and removes it, and reaches no server (#451)', { skip: skip('tool') }, () => {
    before(start); after(end)
    const ours = r => /^GET (http:\/\/127\.0\.0\.1:\d+\/assets\/[\w./-]+|https:\/\/api\.send\.sgit\.ai\/v\d+\.\d+\.\d+\/[\w./-]+|blob:\S+) /.test(r)          // only our own code comes, and nothing goes
    const open = async (options = {}) => { const v = await visitor({ acceptDownloads: true, ...options }); await v.page.goto(origin + '/tools/photo-data/'); await v.page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); await v.page.waitForLoadState('networkidle'); return v }
    const give = async (page, ...names) => page.setInputFiles('#photos', await Promise.all(names.map(async ([name, file, mimeType = 'image/jpeg']) => ({ name, mimeType, buffer: Buffer.from(await photo(file)) }))))
    test('one photo: the place as numbers and how near, no map loaded, the time, the phone, its own numbers, everything; one press saves a clean copy that Pillow finds clean, with every dot the same', async () => {
        const v = await open(), { page } = v, before = v.sent.length
        await give(page, ['IMG_0001.jpg', 'iphone.jpg']); await page.waitForSelector('.t-photo', { timeout: WAIT })
        const text = await page.innerText('.t-photo .t-says-list')
        assert.match(text, /The place: 0\.50000, -0\.50000, to within about 31 metres, 13 metres high\./); assert.match(text, /When: 2026:12:24 10:11:12/); assert.match(text, /The phone or camera: MadeUpPhone MU Phone 15/); assert.match(text, /Numbers of its own: This photo 0123456789abcdef/)
        assert.match(await page.innerText('.t-map'), /Show it on a map/); await page.click('.t-map summary'); assert.match(await page.innerText('.t-map'), /OpenStreetMap gets to know this place/)
        await page.click('.t-everything summary'); assert.match(await page.innerText('.t-table'), /GPSLatitude[^]*0, 30, 0/)
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.getByRole('button', { name: 'Remove it all and save' }).click()]); const got = await readFile(await d.path())
        assert.equal(d.suggestedFilename(), 'IMG_0001.jpg'); await page.waitForFunction(() => /^Saved, as a copy with nothing of this left in it/.test(document.querySelector('.t-photo [role=status]').textContent), null, { timeout: WAIT })
        const c = await check('iphone.jpg', got); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots[0])
        assert.deepEqual(v.sent.slice(before).filter(r => !ours(r)), [], 'nothing left the page: no map, no address, no photo'); assert.ok(!v.sent.some(r => /openstreetmap|^(POST|PUT)/i.test(r)))
        assert.equal(await page.evaluate(() => fetch('/icon').then(() => 'sent', () => 'refused')), 'refused', 'the policy refuses every connection')
        await axe(page, 'photo-data-one'); assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('several photos, at 320 px: each card, and "Remove it from all" saves one zip in which Pillow finds every photo clean', async () => {
        const v = await open({ viewport: { width: 320, height: 700 } }), { page } = v
        await give(page, ['a.jpg', 'android.jpg'], ['b.png', 'photo.png', 'image/png'], ['c.webp', 'photo.webp', 'image/webp']); await page.waitForFunction(() => document.querySelectorAll('.t-photo').length === 3, null, { timeout: WAIT })
        assert.ok(await page.isVisible('#clean-all')); await axe(page, 'photo-data-several-320')
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#clean-all')]); const zipped = path.join(folder, 'tool.zip'); await writeFile(zipped, await readFile(await d.path()))
        assert.equal(d.suggestedFilename(), 'photos-without-their-data.zip')
        for (const [inside, original] of [['a.jpg', 'android.jpg'], ['b.png', 'photo.png'], ['c.webp', 'photo.webp']]) {
            const out = path.join(folder, `from-tool-${inside}`); execFileSync('python3', ['-c', 'import sys,zipfile; open(sys.argv[3],"wb").write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]))', zipped, inside, out])
            const c = await check(original, await readFile(out)); assert.deepEqual(c.left, NOTHING, inside); assert.ok(c.sameDots.every(Boolean), inside)
        }
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('HEIC and movies: whether a place is in them, and that they are not cleaned; a photo with nothing in it says so; a damaged one is not changed', async () => {
        const v = await open(), { page } = v
        await give(page, ['IMG_0002.heic', 'heic-place.heic', 'image/heic'], ['MOV_0001.mov', 'movie-place.mov', 'video/quicktime'], ['drawing.jpg', 'plain.jpg'], ['cut.jpg', 'cut.jpg']); await page.waitForFunction(() => document.querySelectorAll('.t-photo').length === 4, null, { timeout: WAIT })
        const cards = await page.$$eval('.t-photo', cs => cs.map(c => c.innerText))
        assert.match(cards[0], /The place: 0\.50000, -0\.50000[^]*This kind can be read here, but not cleaned yet/); assert.match(cards[1], /The place: 0\.50000, -0\.50000/); assert.match(cards[2], /Nothing in it says where, when or who/)
        assert.equal(await page.locator('.t-photo').nth(0).getByRole('button', { name: 'Remove it all and save' }).count(), 0, 'no button for a kind that is not cleaned')
        await page.locator('.t-photo').nth(3).getByRole('button', { name: 'Remove it all and save' }).click(); await page.waitForFunction(() => /not changed/.test(document.querySelectorAll('.t-photo')[3].querySelector('[role=status]').textContent), null, { timeout: WAIT })
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
})

