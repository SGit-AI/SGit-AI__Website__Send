/* test_photo.mjs: the hidden data of a photo comes off before it is encrypted (Issues__Send #450, assets/secret/photo-data.mjs). The photos are made up by
 * tests/photos/make.py, with made-up phones and a place in the open sea, and what is left is read by Pillow, a program that is not ours (tests/photos/check.py).
 *   node --test tests/test_photo.mjs   (python3 with Pillow; SEND_API as for the other tests)   PART=module, pages, tool, open or heic (heic needs pillow-heif) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WAIT, origin, start, end, visitor, toSend, look as axe } from './browser.mjs'
import { strip, look, kindOf } from '../website/assets/secret/photo-data.mjs'
import { details } from '../website/assets/secret/photo-read.mjs'
import { edit } from '../website/assets/secret/photo-edit.mjs'
import { heic, technicalOnly, AUX_KEEP } from '../website/assets/secret/photo-heic.mjs'
import { parts } from './stop.mjs'

const { skip } = parts('module', 'pages', 'tool', 'open', 'heic')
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
        for (const name of ['xmp-place.jpg', 'xmp-place.png', 'xmp-place-packed.png', 'camera.jpg']) assert.ok((await cleaned(await photo(name))).found.includes('place'), `${name}: a place outside Exif is called a place`); assert.ok((await cleaned(await photo('unknown.png'))).found.every(f => f !== 'place'))
        const a = await cleaned(await photo('android.jpg')); assert.ok(a.removed.includes('XMP')); assert.ok(!Buffer.from(a.bytes).includes('made-up-0001'))
    })
    test('odd files and other kinds are not changed, and say why: no end, a length past the end, a second SOI, an unknown marker, colours stored as RGB; GIF, TIFF, HEIC, movies, text', async () => {
        for (const [name, why] of [['cut.jpg', 'no end'], ['long.png', 'damaged'], ['second-soi.jpg', 'a second SOI'], ['unknown-marker.jpg', 'an unknown marker'], ['long-adobe.jpg', 'colours stored another way'], ['critical.png', 'an unknown critical chunk'], ['anim.gif', 'not this kind'], ['photo.tiff', 'not this kind'], ['heic.heic', 'no meta'], ['movie.mov', 'not this kind']]) {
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
    test('data that is not in Exif is read too: names of people, a place in XMP, a place in words (XMP and IPTC)', async () => {
        const read = async name => details(new Blob([await photo(name)]))
        assert.deepEqual((await read('people.jpg')).people, ['Another Invented', 'Made Up Person']); const p = await read('xmp-place.jpg'); assert.deepEqual([p.place.lat, p.place.lon, p.place.within], [0.5, -0.5, 1]); assert.equal(p.where, '1 Invented Street, Madeupton'); assert.equal((await read('camera.jpg')).where, 'MadeUpX')
        for (const name of ['people.jpg', 'xmp-place.jpg', 'other-data.jpg']) { const r = await cleaned(await photo(name)), d = await details(new Blob([r.bytes])); assert.deepEqual([d.place, d.where, d.people, d.xmp], [null, '', [], ''], name); assert.ok((await check(name, r.bytes)).sameDots[0], name) }
    })
    test('packed text in a PNG (zTXt, and an iTXt that is packed) is unpacked, at most 64 KB of it: a place in packed XMP is a place, and the reader reads it', async () => {
        const name = 'xmp-place-packed.png', r = await cleaned(await photo(name), 'image/png'); assert.deepEqual([r.found, r.removed], [['place', 'text'], ['iTXt', 'zTXt']]); assert.deepEqual(await look(new Blob([r.bytes])), []); assert.ok((await check(name, r.bytes)).sameDots[0])
        const d = await details(new Blob([await photo(name)])); assert.deepEqual([d.place?.lat, d.place?.lon, d.where], [0.5, -0.5, 'Madeupton']); assert.deepEqual(d.notes, [{ name: 'Comment', value: 'made-up packed words' }])
        const { unpack } = await import('../website/assets/secret/photo-data.mjs'), { deflateSync } = await import('node:zlib'), bomb = deflateSync(Buffer.alloc(50 * 1024 * 1024))
        assert.equal((await unpack(bomb)).length, 65536, 'a packed bomb gives 64 KB, no more'); assert.equal((await unpack(new Uint8Array([1, 2, 3]))).length, 0, 'damaged: nothing')
        const Real = globalThis.DecompressionStream; let biggest = 0          // the packed bytes go in 8 KB at a time (security round 81)
        globalThis.DecompressionStream = class extends Real { constructor(f) { super(f); const w = this.writable.getWriter(), real = w.write.bind(w); w.write = c => { biggest = Math.max(biggest, c.length); return real(c) }; w.releaseLock = () => {}; Object.defineProperty(this, 'writable', { value: { getWriter: () => w } }) } }
        try { assert.equal((await unpack(bomb)).length, 65536) } finally { globalThis.DecompressionStream = Real }
        assert.ok(biggest > 0 && biggest <= 8192, `${biggest}`)
    })
    test('8,000 mangled photos: the reader never throws and never runs away', async () => {
        let seed = 451; const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
        for (const name of ['iphone.jpg', 'camera.jpg', 'xmp-place.jpg', 'photo.png', 'xmp-place-packed.png', 'photo.webp', 'heic-place.heic', 'movie-place.mov']) {
            const good = await photo(name)
            for (let i = 0; i < 1000; i++) {
                const b = random() < 0.3 ? good.slice(0, Math.floor(random() * good.length)) : good.slice(); if (b.length === good.length) for (let k = 0; k < 1 + random() * 8; k++) b[Math.floor(random() * b.length)] = random() * 256
                const at = Date.now(), d = await details(new Blob([b])); assert.ok(Array.isArray(d.rows) && d.rows.length <= 410, name); assert.ok(Date.now() - at < 2000); assert.ok(d.rows.every(r => typeof r.value === 'string' && r.value.length <= 301), 'every value is short text')
            }
        }
    })
})

describe('one kind at a time, and changes (#451, second slice)', { skip: skip('module') }, () => {
    const pillow = async (bytes, name) => { const f = path.join(folder, `edit-${Math.random().toString(36).slice(2)}-${name}`); await writeFile(f, bytes); return JSON.parse(execFileSync('python3', ['-c', 'import sys,json\nfrom PIL import Image\nim=Image.open(sys.argv[1]); e=im.getexif(); x=e.get_ifd(0x8769)\nprint(json.dumps({"gps": len(e.get_ifd(0x8825)), "make": e.get(0x010F), "time": x.get(0x9003), "unique": x.get(0xA420), "maker": bool(x.get(0x927C)), "orientation": e.get(0x0112, 1), "dots": im.convert("RGBA").tobytes().hex()}))', f]).toString()) }
    for (const name of ['iphone.jpg', 'photo.png', 'photo.webp']) test(`${name}: each kind goes alone, the others stay, what cannot move goes, and every dot and which way is up stay (Pillow)`, async () => {
        const original = await photo(name), before = await pillow(original, name)
        for (const [drop, want] of [[['place'], { gps: 0, make: 'MadeUpPhone', time: '2026:12:24 10:11:12' }], [['time'], { gps: before.gps, make: 'MadeUpPhone', time: null }], [['phone'], { make: null, time: '2026:12:24 10:11:12' }], [['numbers'], { unique: null, time: '2026:12:24 10:11:12' }]]) {
            const r = await edit(new Blob([original]), { drop }); assert.equal(r.unchanged, undefined, `${name} ${drop}`); const after = await pillow(new Uint8Array(await r.blob.arrayBuffer()), name)
            for (const [k, v] of Object.entries(want)) assert.deepEqual(after[k], v, `${name}, without ${drop}: ${k}`)
            assert.equal(after.maker, false, 'the phone\'s own notes cannot move, and go'); assert.equal(after.dots, before.dots, 'every dot'); assert.equal(after.orientation, before.orientation, 'which way is up')
        }
    })
    test('odd photos and other kinds are not changed; 2,000 mangled photos never throw', async () => {
        for (const name of ['cut.jpg', 'second-soi.jpg', 'heic.heic', 'movie.mov']) { const b = new Blob([await photo(name)]), r = await edit(b, { drop: ['place'] }); assert.ok(r.unchanged, name); assert.equal(r.blob, b) }
        await assert.doesNotReject(edit(new Blob([await photo('android.jpg')]), { set: { time: 'not a time' } }).then(r => assert.equal(r.unchanged, 'a time that does not read')))
        let seed = 452; const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
        for (const name of ['iphone.jpg', 'photo.png', 'photo.webp', 'android.jpg']) { const good = await photo(name); for (let i = 0; i < 500; i++) { const b = good.slice(); for (let k = 0; k < 1 + random() * 8; k++) b[Math.floor(random() * b.length)] = random() * 256; const r = await edit(new Blob([b]), { drop: ['place'], set: { author: 'x' } }); assert.ok(r.unchanged || r.blob instanceof Blob) } }
    })
    test('the reader stops at its limits: a JPEG of 30,000 tiny blocks keeps the tab busy for no longer than that (security round 75)', async () => {
        const block = Uint8Array.of(0xff, 0xfe, 0, 3, 0x41), many = new Uint8Array(2 + 30000 * 5 + 2); many.set([0xff, 0xd8]); for (let i = 0; i < 30000; i++) many.set(block, 2 + i * 5); many.set([0xff, 0xd9], many.length - 2)
        const at = Date.now(), d = await details(new Blob([many])); assert.match(d.why, /does not read as it should/); assert.ok(Date.now() - at < 21000)
    })
})

describe('the pages: a photo goes without its hidden data, unless the person says otherwise', { skip: skip('pages') }, () => {
    before(start); after(end)
    const choose = async (page, files) => { await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', files) }
    /** Makes the picture of the file, opens it in another browser with nothing more (the open picture, #522 e), and gives the bytes that come out. */
    async function through(page, name) {
        await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go')
        await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]), png = await readFile(await d.path())
        const o = await visitor(); await o.page.goto(origin + '/open/'); await o.page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png })
        await o.page.waitForSelector('#got', { timeout: WAIT })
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
        await choose(page, { name: 'odd.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('second-soi.jpg')) }); await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^We could not read this photo safely, so its hidden data was not taken off\. It goes as it is/); await page.waitForSelector('#send-form:not([data-looking])', { state: 'attached', timeout: WAIT }); assert.ok(await page.isVisible('#go'), 'before the press: the person decides')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('another photo in the place of the first: while the page looks at it nothing is offered, and the form does not fall together', async () => {
        const v = await visitor(), { page } = v, one = async (name, first) => ({ name, mimeType: 'image/jpeg', buffer: Buffer.from(await photo(first)) }), still = () => page.waitForSelector('#send-form:not([data-looking]) #go', { timeout: WAIT }); await choose(page, await one('one.jpg', 'android.jpg')); await still(); await page.waitForSelector('#photo-data', { timeout: WAIT }); await page.waitForTimeout(300)
        await page.evaluate(() => { const form = document.querySelector('#send-form'), go = document.querySelector('#go'); window.seen = []; const look = () => { seen.push({ looking: form.dataset.looking ?? '', high: form.offsetHeight, offered: go.checkVisibility({ visibilityProperty: true }) }); window.looks = requestAnimationFrame(look) }; look() })
        await page.setInputFiles('#file', await one('two.jpg', 'android.jpg')); await page.waitForFunction(() => seen.some(x => x.looking) && !seen.at(-1).looking, null, { timeout: WAIT }); await page.waitForTimeout(200); const seen = await page.evaluate(() => { cancelAnimationFrame(window.looks); return window.seen }), looking = seen.filter(x => x.looking), before = seen[0].high
        assert.ok(looking.length && looking.every(x => !x.offered && x.looking === 'again'), 'nothing is offered while it looks'); assert.ok(seen.at(-1).offered); assert.ok(Math.min(...seen.map(x => x.high)) > before * .8, `only the small look at the photo is drawn anew, and not the whole form: from ${before} down to ${Math.min(...seen.map(x => x.high))}`); assert.deepEqual(v.faults, []); await v.context.close()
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
    test('a photo left on the way to Send, when the tab was closed, is swept by the home page after it works, and not before', async () => {
        const v = await visitor(), a = v.page; await a.goto(origin + '/tools/photo-data/'); await a.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT })
        await a.evaluate(async () => { const m = await import('/assets/app/photo-in.js'); await m.put(new File(['made-up photo'], 'IMG_0001.jpg', { type: 'image/jpeg' })) }); await a.close()          // the tab is closed on the way
        const has = page => page.evaluate(async () => (await indexedDB.databases()).some(d => d.name === 'send.sgit.ai.photo-in'))
        const b = await v.context.newPage(); await b.goto(origin + '/404.html'); assert.equal(await has(b), true, 'it was left behind')
        await b.goto(origin + '/'); await b.keyboard.press('Shift'); await b.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.endsWith('/assets/app/photo-in.js')), null, { timeout: WAIT }); await b.waitForTimeout(700); assert.equal(await has(b), true, 'one that is on its way right now, in another tab, is left alone')
        await b.goto(origin + '/404.html'); await b.evaluate(async () => { const db = await new Promise(ok => { const r = indexedDB.open('send.sgit.ai.photo-in', 1); r.onsuccess = () => ok(r.result) }), t = db.transaction('photo', 'readwrite'), s = t.objectStore('photo'), r = s.get('one'); r.onsuccess = () => s.put({ ...r.result, at: Date.now() - 120000 }, 'one'); await new Promise(ok => { t.oncomplete = ok }); db.close() })          // two minutes later
        await b.goto(origin + '/'); await b.waitForFunction(async () => !(await indexedDB.databases()).some(d => d.name === 'send.sgit.ai.photo-in'), null, { timeout: WAIT, polling: 200 })
        await v.context.close()
    })
    const ours = r => /^GET (http:\/\/localhost:\d+\/(?:r\/[0-9a-f]{10}\/)?assets\/[\w./-]+|https:\/\/api\.send\.sgit\.ai\/v\d+\.\d+\.\d+\/[\w./-]+|blob:\S+) /.test(r)          // only our own code comes, and nothing goes
    const open = async (options = {}) => { const v = await visitor({ acceptDownloads: true, ...options }); await v.page.goto(origin + '/tools/photo-data/'); await v.page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); await v.page.waitForLoadState('networkidle'); return v }
    const give = async (page, ...names) => page.setInputFiles('#photos', await Promise.all(names.map(async ([name, file, mimeType = 'image/jpeg']) => ({ name, mimeType, buffer: Buffer.from(await photo(file)) }))))
    test('one photo: the place as numbers and how near, no map loaded, the time, the phone, its own numbers, everything; one press saves a clean copy that Pillow finds clean, with every dot the same', async () => {
        const v = await open(), { page } = v, before = v.sent.length
        await give(page, ['IMG_0001.jpg', 'iphone.jpg']); await page.waitForSelector('.t-photo', { timeout: WAIT })
        const text = await page.innerText('.t-photo .t-says-list')
        assert.match(text, /The place: 0\.50000, -0\.50000, to within about 31 metres, 13 metres high\./); assert.match(text, /When: 24 December 2026, 10:11\n/); assert.match(text, /The phone or camera: MadeUpPhone MU Phone 15/); assert.match(text, /Numbers of its own: This photo 0123456789abcdef/)
        assert.match(await page.innerText('.t-map'), /Show it on a map/); await page.click('.t-map summary'); assert.match(await page.innerText('.t-map'), /OpenStreetMap gets to know this place/)
        await page.click('.t-everything summary'); assert.match(await page.innerText('.t-table'), /GPSLatitude[^]*0, 30, 0/)
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.getByRole('button', { name: 'Save this cleaned photo' }).click()]); const got = await readFile(await d.path())
        assert.equal(d.suggestedFilename(), 'IMG_0001.jpg'); await page.waitForFunction(() => /^Saved, as a copy with nothing of this left in it/.test(document.querySelector('.t-photo [role=status]').textContent), null, { timeout: WAIT })
        const c = await check('iphone.jpg', got); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots[0])
        assert.deepEqual(v.sent.slice(before).filter(r => !ours(r)), [], 'nothing left the page: no map, no address, no photo'); assert.ok(!v.sent.some(r => /openstreetmap|^(POST|PUT)/i.test(r)))
        v.refuses = /\/icon/; assert.equal(await page.evaluate(() => fetch('/icon').then(() => 'sent', () => 'refused')), 'refused', 'the policy refuses every connection')
        await axe(page, 'photo-data-one'); assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('several photos, at 320 px: each card, and the batch button saves one zip in which Pillow finds every photo clean', async () => {
        const v = await open({ viewport: { width: 320, height: 700 } }), { page } = v
        await give(page, ['a.jpg', 'android.jpg'], ['b.png', 'photo.png', 'image/png'], ['c.webp', 'photo.webp', 'image/webp']); await page.waitForFunction(() => document.querySelectorAll('.t-photo').length === 3, null, { timeout: WAIT })
        await page.waitForSelector('#clean-all', { timeout: WAIT })
        assert.equal(await page.innerText('#clean-all'), 'Save all 3 cleaned photos as a ZIP');  await axe(page, 'photo-data-several-320')
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#clean-all')]); const zipped = path.join(folder, 'tool.zip'); await writeFile(zipped, await readFile(await d.path()))
        assert.equal(d.suggestedFilename(), 'photos-without-their-data.zip')
        for (const [inside, original] of [['a.jpg', 'android.jpg'], ['b.png', 'photo.png'], ['c.webp', 'photo.webp']]) {
            const out = path.join(folder, `from-tool-${inside}`); execFileSync('python3', ['-c', 'import sys,zipfile; open(sys.argv[3],"wb").write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]))', zipped, inside, out])
            const c = await check(original, await readFile(out)); assert.deepEqual(c.left, NOTHING, inside); assert.ok(c.sameDots.every(Boolean), inside)
        }
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('one kind at a time: only the place goes, and Pillow finds the time and the phone still there; the size is in KB', async () => {
        const v = await open(), { page } = v; await give(page, ['IMG_0001.jpg', 'iphone.jpg']); await page.waitForSelector('.t-photo', { timeout: WAIT })
        assert.match(await page.innerText('.t-photo-head .t-note'), /^\d+ KB$/)
        await page.click('.t-kinds summary'); await page.check('.t-kinds input[value=place]'); assert.match(await page.innerText('.t-kinds'), /The XMP, notes and comments go too/)
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.getByRole('button', { name: 'Remove these and save' }).click()]); const got = await readFile(await d.path())
        await page.waitForFunction(() => /^Saved\. The copy says now: when, the phone or camera/.test(document.querySelector('.t-photo [role=status]').textContent), null, { timeout: WAIT })
        const c = await check('iphone.jpg', got); assert.equal(c.left.gps, 0, 'the place is gone'); assert.equal(c.left.make, 'MadeUpPhone', 'the phone stays'); assert.equal(c.left.time, '2026:12:24 10:11:12', 'the time stays'); assert.ok(c.sameDots[0]); assert.deepEqual(c.orientation, [6, 6])
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('change: a time, an author, rights and a typed place go into the copy, and Pillow reads them; the page says that such data proves nothing', async () => {
        const v = await open(), { page } = v; await give(page, ['PXL_0001.jpg', 'android.jpg']); await page.waitForSelector('.t-photo', { timeout: WAIT })
        await page.click('.t-change summary'); assert.match(await page.innerText('.t-change'), /Anybody can change this data, so it proves nothing about a photo/); await axe(page, 'photo-data-change')
        await page.fill('.t-change input[type=datetime-local]', '2026-06-01T09:30'); await page.getByLabel('Author').fill('A Made-Up Name'); await page.getByLabel('Rights').fill('Made up, 2026'); await page.getByLabel('A place, as two numbers').fill('-12.5, 45.25')
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.getByRole('button', { name: 'Save with these changes' }).click()]); const got = path.join(folder, 'changed.jpg'); await writeFile(got, await readFile(await d.path()))
        const said = JSON.parse(execFileSync('python3', ['-c', 'import sys,json\nfrom PIL import Image\ne=Image.open(sys.argv[1]).getexif(); g=e.get_ifd(0x8825)\nprint(json.dumps({"artist": e.get(0x013B), "rights": e.get(0x8298), "time": e.get_ifd(0x8769).get(0x9003), "lat": [float(x) for x in g.get(2, [])], "ns": g.get(1), "lon": [float(x) for x in g.get(4, [])], "ew": g.get(3)}))', got]).toString())
        assert.deepEqual(said, { artist: 'A Made-Up Name', rights: 'Made up, 2026', time: '2026:06:01 09:30:00', lat: [12, 30, 0], ns: 'S', lon: [45, 15, 0], ew: 'E' })
        await page.getByLabel('A place, as two numbers').fill('north of here'); await page.getByRole('button', { name: 'Save with these changes' }).click(); assert.match(await page.innerText('.t-photo [role=status]'), /Write the place as two numbers/)
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('"Send it": the clean copy goes on to the box that sends, with one press, and nothing is left behind in this browser', async () => {
        const v = await open(), { page } = v; await give(page, ['IMG_0003.jpg', 'iphone.jpg']); await page.waitForSelector('.t-photo', { timeout: WAIT })
        await page.getByRole('button', { name: 'Send it, without this' }).click(); await page.waitForURL(origin + '/', { timeout: WAIT })
        await page.waitForFunction(() => /IMG_0003\.jpg/.test(document.querySelector('#picked')?.textContent ?? ''), null, { timeout: WAIT })
        const left = await page.evaluate(async () => ({ note: sessionStorage.getItem('send.sgit.ai.pass-on'), dbs: (await indexedDB.databases()).map(d => d.name) })); assert.equal(left.note, null); assert.ok(!left.dbs.includes('send.sgit.ai.photo-in'), JSON.stringify(left.dbs))
        assert.equal(await page.locator('#photo-data').count(), 0, 'it is clean already: the box has nothing to say')
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('what the person kept on purpose is not taken off by Send: "Send this copy", and the box says that the place is still in it', async () => {
        const v = await open(), { page } = v; await give(page, ['IMG_0004.jpg', 'iphone.jpg']); await page.waitForSelector('.t-photo', { timeout: WAIT }); await page.click('.t-kinds summary'); await page.check('.t-kinds input[value=time]')
        await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.getByRole('button', { name: 'Remove these and save' }).click()]); await page.getByRole('button', { name: 'Send this copy' }).click(); await page.waitForURL(origin + '/', { timeout: WAIT })
        await page.waitForSelector('#photo-data summary', { timeout: WAIT }); assert.equal(await page.innerText('#photo-data summary'), 'This photo says where it was taken'); await page.click('#photo-data summary'); assert.equal(await page.innerText('#photo-as-is'), 'Take it off again')
        assert.equal(await page.getAttribute('#file', 'data-kept'), null, 'said once'); await page.setInputFiles('#file', { name: 'IMG_0006.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('iphone.jpg')) }); await page.waitForFunction(() => document.querySelector('#photo-data summary')?.textContent === 'Place, time and phone removed', null, { timeout: WAIT }); await v.context.close()
    })
    test('a photo that is left behind on the way, because the tab was closed, can be read by nobody: it is encrypted, and the key was in that tab', async () => {
        const v = await open(), { page } = v, photo1 = Buffer.from(await photo('iphone.jpg')).toString('base64')
        assert.ok(await page.evaluate(async b => (await import('/assets/app/photo-in.js')).put(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'IMG_0005.jpg', { type: 'image/jpeg' })), photo1)); await page.close()
        const later = await v.context.newPage(); await later.goto(origin + '/tools/'); const left = await later.evaluate(async () => { const db = await new Promise(ok => { const r = indexedDB.open('send.sgit.ai.photo-in', 1); r.onsuccess = () => ok(r.result) }), one = await new Promise(ok => { const r = db.transaction('photo').objectStore('photo').get('one'); r.onsuccess = () => ok(r.result) }); db.close(); return { fields: Object.keys(one).sort(), text: await one.locked.text(), note: sessionStorage.length } })
        assert.deepEqual(left.fields, ['at', 'iv', 'locked']); assert.equal(left.note, 0); assert.ok(left.text.length > 1000 && !/MadeUpPhone|JFIF|Exif|IMG_0005/.test(left.text)); await v.context.close()
    })
    test('a photo that says something outside Exif never gets "Nothing in it": the names, the place, or that there is something else, and the button', async () => {
        const v = await open(), { page } = v
        await give(page, ['a.jpg', 'people.jpg'], ['b.jpg', 'xmp-place.jpg'], ['c.jpg', 'other-data.jpg'], ['d.jpg', 'plain.jpg']); await page.waitForFunction(() => document.querySelectorAll('.t-photo').length === 4, null, { timeout: WAIT })
        const cards = await page.$$eval('.t-photo', cs => cs.map(c => c.innerText)); assert.match(cards[0], /People in it: Another Invented, Made Up Person/); assert.match(cards[1], /The place: 0\.50000, -0\.50000[^]*The place, in words: 1 Invented Street, Madeupton/); assert.match(cards[2], /Something else: there is other data in it/); assert.match(cards[3], /Nothing in it says/)
        assert.deepEqual(await page.$$eval('.t-photo', cs => cs.map(c => [...c.querySelectorAll('button')].filter(b => b.textContent === 'Save this cleaned photo').length)), [1, 1, 1, 0]); await axe(page, 'photo-data-other')
        for (const [i, name] of ['people.jpg', 'xmp-place.jpg', 'other-data.jpg'].entries()) {
            const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.locator('.t-photo').nth(i).getByRole('button', { name: 'Save this cleaned photo' }).click()]), c = await check(name, await readFile(await d.path())); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots[0]) }
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    for (const pt of [false, true]) for (const width of [390, 1920]) {
        test(`ZIP first and last, only the copies that go in it (#810), ${pt ? 'pt' : 'en'} at ${width}`, async () => {
            const v = await open({ viewport: { width, height: width === 390 ? 844 : 1080 } }), { page } = v
            try {
                if (pt) await page.goto(origin + '/pt/tools/photo-data/?lang=pt')
                await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT })
                const downloads = []
                page.on('download', d => downloads.push(d))
                const a = ['a.webp', 'photo.webp', 'image/webp'], b = ['b.png', 'photo.png', 'image/png'], c = ['c.jpg', 'android.jpg']
                const words = pt ? JSON.parse(await readFile(path.join(ROOT, 'website/lang/pt/tools-photo-says.json'), 'utf8')) : {}, said = en => { if (pt) assert.ok(words[en], `"${en}" is not in the list`); return words[en] ?? en }          // no word of a translation stands in a test
                const label = n => said('Save all {} cleaned photos as a ZIP').replace('{}', n)
                const buttons = async n => {
                    await page.waitForFunction(text => ['clean-all', 'clean-end'].every(id => {
                        const b = document.getElementById(id)
                        return b.offsetWidth && b.innerText === text
                    }), label(n), { timeout: WAIT })
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                }
                const save = async (id, names) => {
                    const [d] = await Promise.all([page.waitForEvent('download'), page.press(id, 'Enter')])
                    const entries = execFileSync('python3', ['-c', 'import sys,json,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps(z.namelist()))', await d.path()])
                    assert.deepEqual(JSON.parse(entries), names)
                }
                await give(page, a, b, c); await buttons(3)
                await page.focus('#choose'); await page.keyboard.press('Tab')
                assert.equal(await page.evaluate(() => document.activeElement.id), 'clean-all')
                assert.ok(await page.evaluate(() => document.querySelector('#list').nextElementSibling.contains(document.getElementById('clean-end'))))
                await save('#clean-all', ['a.webp', 'b.png', 'c.jpg'])
                await give(page, a, ['cut.jpg', 'cut.jpg'], c, ['movie.mov', 'movie-place.mov', 'video/quicktime'], ['._extra.jpg', 'android.jpg'])
                await buttons(2); await save('#clean-end', ['a.webp', 'c.jpg'])
                await give(page, c)
                await page.getByRole('button', { name: said('Save this cleaned photo') }).waitFor()
                assert.equal(await page.locator('#clean-all:visible, #clean-end:visible').count(), 0)
                assert.equal(downloads.length, 2)
            } finally { await v.context.close() }
        })
    }
    test('51 photos: 50 are shown, and beside the button stands that one is left out, also after saving; a smaller choice takes the words away (#455)', async () => {
        const v = await open({ viewport: { width: 320, height: 568 } }), { page } = v, b = Buffer.from(await photo('photo.png')), some = n => Array.from({ length: n }, (_, i) => ({ name: `made-up-${i + 1}.png`, mimeType: 'image/png', buffer: b }))
        await page.setInputFiles('#photos', some(51)); await page.waitForFunction(() => document.querySelectorAll('.t-photo').length === 50 && !document.querySelector('#all-row').hidden, null, { timeout: WAIT }); assert.equal(await page.innerText('#all-says'), 'The first 50 of 51 photos. Choose the others after these.')
        await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#clean-all')]); await page.waitForFunction(() => /Saved 50 photos/.test(document.querySelector('#says').textContent), null, { timeout: WAIT }); assert.match(await page.innerText('#all-says'), /50 of 51/)
        await page.setInputFiles('#photos', some(2)); await page.waitForFunction(() => document.querySelectorAll('.t-photo').length === 2 && !document.querySelector('#all-row').hidden, null, { timeout: WAIT }); assert.equal(await page.textContent('#all-says'), ''); await v.context.close()
    })
    test('HEIC and movies: whether a place is in them, and that they are not cleaned; a photo with nothing in it says so; a damaged one is not changed', async () => {
        const v = await open(), { page } = v
        await give(page, ['IMG_0002.heic', 'heic-place.heic', 'image/heic'], ['MOV_0001.mov', 'movie-place.mov', 'video/quicktime'], ['drawing.jpg', 'plain.jpg'], ['cut.jpg', 'cut.jpg']); await page.waitForFunction(() => document.querySelectorAll('.t-photo').length === 4, null, { timeout: WAIT })
        const cards = await page.$$eval('.t-photo', cs => cs.map(c => c.innerText))
        assert.match(cards[0], /The place: 0\.50000, -0\.50000/); assert.doesNotMatch(cards[0], /not cleaned yet/); assert.match(cards[1], /The place: 0\.50000, -0\.50000[^]*This kind can be read here, but not cleaned yet/); assert.match(cards[2], /Nothing in it says where, when or who/)
        assert.equal(await page.locator('.t-photo').nth(1).getByRole('button', { name: 'Save this cleaned photo' }).count(), 0, 'no button for a kind that is not cleaned')
        await page.locator('.t-photo').nth(0).getByRole('button', { name: 'Save this cleaned photo' }).click(); await page.waitForFunction(() => /could not read this photo safely[^]*Nothing of it was saved/.test(document.querySelectorAll('.t-photo')[0].querySelector('[role=status]').textContent), null, { timeout: WAIT })          // a HEIC is cleaned now: this made-up one is not a real HEIC, so it is not changed, and says why
        await page.locator('.t-photo').nth(3).getByRole('button', { name: 'Save this cleaned photo' }).click(); await page.waitForFunction(() => /not changed/.test(document.querySelectorAll('.t-photo')[3].querySelector('[role=status]').textContent), null, { timeout: WAIT })
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
})


describe('who opens a photo that says where it was taken sees one quiet line, on /open/, on the home page and in a zip (#450, v0.1.65)', { skip: skip('open') }, () => {
    before(start); after(end)
    /** Sends a file as a picture for whoever has it, as it is when asIs, and gives the picture. */
    async function send(file, asIs) {
        const v = await visitor(), { page } = v; await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', file)
        if (asIs) { await page.click('#photo-data summary', { timeout: WAIT }); await page.click('#photo-as-is') }
        await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go')
        await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]), png = await readFile(await d.path()); await v.context.close()
        return { picture: { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png } }
    }
    /** Opens what was sent on /open/ or in the box of the home page. */
    async function open(at, { picture }) {
        const v = await visitor({ acceptDownloads: true }), { page } = v; await page.goto(origin + at)
        if (at === '/') { await page.waitForSelector('#vault-pick option', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#send-form #file', picture) } else await page.setInputFiles('#open-picture', picture)
        await page.waitForSelector('#save-file', { timeout: WAIT }); return v
    }
    const saved = async (page, at) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click(at)]); return { name: d.suggestedFilename(), bytes: await readFile(await d.path()) } }
    test('/open/ and the home page: the line, what is in it, and "Save it without this" gives a copy that Pillow finds clean, with every dot the same; "Save the file" still gives it as it came', { timeout: 200000 }, async () => {
        const original = await photo('iphone.jpg'), sent = await send({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(original) }, true)
        for (const at of ['/open/', '/']) {
            const v = await open(at, sent), { page } = v; await page.waitForSelector('#photo-said', { timeout: WAIT })
            assert.match(await page.innerText('#photo-said p'), /^This photo says where it was taken\. Think before you pass it on\.$/, at); assert.ok(await page.isHidden('#photo-said ul'), 'one line, and the rest behind it')
            await page.click('#photo-said summary'); const list = await page.innerText('#photo-said ul'); assert.match(list, /The place: -?\d+\.\d{5}, -?\d+\.\d{5}, to within about [\d,]+ metres/); assert.match(list, /When: \d+ \w+ \d{4}, \d\d:\d\d/); assert.match(list, /The phone or camera: /)
            assert.equal(await page.locator('#save-without').evaluate(b => b.parentElement === document.querySelector('#save-file').parentElement), true, 'beside "Save the file"')
            const clean = await saved(page, '#save-without'); assert.equal(clean.name, 'IMG_0001.jpg'); const c = await check('iphone.jpg', clean.bytes); assert.deepEqual(c.left, NOTHING); assert.ok(c.sameDots.every(Boolean)); assert.deepEqual(c.orientation, [6, 6])
            assert.match(await page.innerText('#photo-said ~ * [role=status], #save-without ~ [role=status]'), /Saved as IMG_0001\.jpg, without it/)
            const as = await saved(page, '#save-file'); assert.equal(Buffer.compare(as.bytes, Buffer.from(original)), 0, 'as it came, byte for byte')
            assert.ok(await page.evaluate(() => document.querySelector('#photo-said-css') && getComputedStyle(document.querySelector('#photo-said')).borderLeftStyle === 'solid'), 'its look came late, with it')
            await axe(page, `photo-said-${at.length}`); assert.deepEqual(v.faults, [], at); await v.context.close()
        }
    })
    test('a place or names outside Exif: the line says so too', { timeout: 200000 }, async () => {
        for (const [name, line, inside] of [['xmp-place.png', /^This photo says where it was taken\./, /The place: 0\.50000, -0\.50000, to within about a metre/], ['xmp-place-packed.png', /^This photo says where it was taken\./, /The place, in words: Madeupton/], ['camera.jpg', /^This photo says where it was taken\./, /The place, in words: MadeUpX/], ['people.jpg', /^This photo names the people in it\./, /People in it: Another Invented, Made Up Person/]]) {
            const v = await open('/open/', await send({ name, mimeType: name.endsWith('png') ? 'image/png' : 'image/jpeg', buffer: Buffer.from(await photo(name)) }, true)), { page } = v
            await page.waitForSelector('#photo-said', { timeout: WAIT }); assert.match(await page.innerText('#photo-said p'), line, name); await page.click('#photo-said summary'); assert.match(await page.innerText('#photo-said ul'), inside, name); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('never a word about a photo that holds nothing: one cleaned as it went, and a drawing that held nothing', { timeout: 200000 }, async () => {
        for (const [name, asIs] of [['android.jpg', false], ['plain.jpg', false]]) {
            const v = await open('/open/', await send({ name: `x-${name}`, mimeType: 'image/jpeg', buffer: Buffer.from(await photo(name)) }, asIs)), { page } = v
            await page.waitForLoadState('networkidle'); await page.waitForTimeout(500); assert.equal(await page.locator('#photo-said').count(), 0, name); assert.equal(await page.locator('#save-without').count(), 0); await v.context.close()
        }
    })
    test('a photo in a zip that was given: the line under it when it is opened from the list, and "Save it without this" beside its save', { timeout: 200000 }, async () => {
        const zipped = path.join(folder, 'trip.zip'); execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],"w"); z.write(sys.argv[2],"IMG_0001.jpg"); [z.writestr(f"notes-{i}.txt","made-up notes") for i in range(3)]; z.close()', zipped, path.join(folder, 'iphone.jpg')])
        const v = await open('/open/', await send({ name: 'trip.zip', mimeType: 'application/zip', buffer: await readFile(zipped) })), { page } = v
        await page.locator('#zip-files button', { hasText: 'IMG_0001.jpg' }).click({ timeout: WAIT }); await page.waitForSelector('#zip-stage #photo-said', { timeout: WAIT })
        assert.match(await page.innerText('#photo-said p'), /^This photo says where it was taken\./); const clean = await saved(page, '#save-without'); assert.deepEqual((await check('iphone.jpg', clean.bytes)).left, NOTHING)
        assert.equal(await page.locator('#save-without').evaluate(b => b.parentElement.contains(document.querySelector('#zip-save'))), true); assert.deepEqual(v.faults, []); await v.context.close()
    })
})

describe('HEIC: the place comes off in place, at the same length, and anything odd stays as it is (#450, security round 80); not connected to a page yet', { skip: skip('heic') }, () => {
    const made = path.join(folder, 'heic'); let cases = {}
    before(() => { execFileSync('python3', [path.join(ROOT, 'tests/photos/heif.py'), 'make', made]); cases = JSON.parse(execFileSync('cat', [path.join(made, 'heic-cases.json')]).toString()) })
    const file = name => readFile(path.join(made, name)).then(b => new Uint8Array(b))
    const heifCheck = async (name, bytes) => { const to = path.join(made, `clean-${name}`); await writeFile(to, bytes); return JSON.parse(execFileSync('python3', [path.join(ROOT, 'tests/photos/heif.py'), 'check', path.join(made, name), to]).toString()) }
    const SAY = { odd: /^We could not read this photo safely/, cannot: /^This photo holds data that we cannot read, so it goes as it is\.$/, kind: /^This kind of photo cannot be cleaned here yet/ }
    test('every shape that is valid: Exif and XMP written over, pillow-heif opens it with every picture the same, no place, every Exif item empty, not one byte changed outside them; cleaning again changes nothing', async () => {
        const names = Object.keys(cases).filter(n => ['clean', 'same'].includes(cases[n].want)); assert.ok(names.length >= 20)
        for (const name of names) {
            const c = cases[name], before = await file(name), r = await heic(new Blob([before])); assert.equal(r.unchanged, undefined, `${name}: ${r.unchanged}`)
            const after = new Uint8Array(await r.blob.arrayBuffer()), k = await heifCheck(name, after)
            assert.ok(k.opens && k.samePictures, `${name}: pillow-heif opens it, every picture the same`); assert.deepEqual([k.exifLeft, k.xmpLeft, k.outside, k.pictureBytes], [{ gps: 0, make: null, time: null }, false, [], []], name)
            assert.ok(k.exifItems.every(x => x === 0), `${name}: every Exif item has no tags`); assert.equal(after.length, before.length - (c.cut ?? 0), `${name}: the same length`)
            if (c.want === 'same') { assert.deepEqual([r.removed, Buffer.compare(Buffer.from(after), Buffer.from(before)), r.notes.length > 0], [[], 0, !!c.preview], name); continue }
            assert.doesNotMatch(Buffer.from(after).toString('latin1'), /MadeUpPhone|MU Phone|Madeupton/, `${name}: not one word of the made-up data is left anywhere in the file`)
            if (c.zeroed) assert.ok(r.removed.includes('what no item points to'), name)
            assert.ok(r.found.includes('place') || c.zeroed || c.nothing, name); assert.deepEqual(r.notes, c.preview ? ['A small preview stays in it. It can show the picture before it was cropped.'] : [], name)
            const again = await heic(new Blob([after])); assert.deepEqual([again.unchanged, again.removed], [undefined, []], `${name}: cleaning again changes nothing`)
        }
    })
    test('every hostile or odd file stays as it is, byte for byte, with why and the sentence for the person', async () => {
        const names = Object.keys(cases).filter(n => cases[n].want === 'unchanged'); assert.ok(names.length >= 25)
        for (const name of names) {
            const c = cases[name], b = new Blob([await file(name)]), r = await heic(b); assert.equal(r.blob, b, name); assert.ok(r.unchanged?.includes(c.why), `${name}: ${r.unchanged} (wanted ${c.why})`); assert.match(r.say, SAY[c.say], name)
        }
    })
    const MADE_UP = { 'http://ns.example.invalid/made-up-aux/1.0/': { version: 'Version', names: { '1.0': ['Headroom', 'Gamma'] } } }          // a made-up technical namespace: the real list waits for real files
    test('the XMP of an auxiliary picture: with the keep-list EMPTY, as shipped, the photo stays as it is; given a made-up keep-list, it stays byte for byte, the photo is clean, and the auxiliary picture\'s own Exif is written over', async () => {
        assert.deepEqual(AUX_KEEP, {}); const name = 'heic-aux-technical.heic', c = cases[name], before = await file(name)
        const strict = await heic(new Blob([before])); assert.ok(strict.unchanged?.includes('auxiliary'), strict.unchanged); assert.match(strict.say, SAY.cannot)
        const r = await heic(new Blob([before]), { auxKeep: MADE_UP }); assert.equal(r.unchanged, undefined, r.unchanged); const after = new Uint8Array(await r.blob.arrayBuffer())
        const k = await heifCheck(name, after); assert.ok(k.opens && k.samePictures); assert.deepEqual(k.exifItems, [0, 0], 'the Exif of the main picture and of the auxiliary one'); assert.equal(k.xmpLeft, false)
        assert.ok(Buffer.from(after).includes(Buffer.from(c.auxXmp)), 'the XMP of the auxiliary picture stays byte for byte'); assert.equal(after.length, before.length)
    })
    test('the keep-list check reads tokens, and anything else is "unchanged" (security round 80, terms 1 to 7)', () => {
        const xmp = (desc = 'rdf:about="" xmlns:mua="http://ns.example.invalid/made-up-aux/1.0/" mua:Version="1.0"', inside = '<mua:Headroom>2.5</mua:Headroom>', head = '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>', tail = '<?xpacket end="w"?>') =>
            new TextEncoder().encode(`${head}<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description ${desc}>${inside}</rdf:Description></rdf:RDF></x:xmpmeta>${tail}`)
        const NS = 'xmlns:mua="http://ns.example.invalid/made-up-aux/1.0/"'
        assert.equal(technicalOnly(xmp(), MADE_UP), true, 'only names on the list'); assert.equal(technicalOnly(xmp()), false, 'the shipped list is empty'); assert.equal(technicalOnly(xmp(undefined, '<mua:Gamma>1</mua:Gamma>\n  <mua:Headroom>2.5</mua:Headroom>', '', ''), MADE_UP), true, 'no xpacket, whitespace')
        for (const [why, bytes] of [
            ['one extra xmp:CreatorTool', xmp(undefined, '<mua:Headroom>2.5</mua:Headroom><xmp:CreatorTool xmlns:xmp="http://ns.adobe.com/xap/1.0/">1.0</xmp:CreatorTool>')],
            ['a namespace that is not on the list', xmp(`rdf:about="" ${NS} mua:Version="1.0" xmlns:exif="http://ns.adobe.com/exif/1.0/"`)],
            ['rdf:about set', xmp(`rdf:about="made-up" ${NS} mua:Version="1.0"`)],
            ['an entity', new TextEncoder().encode(`<!DOCTYPE x [<!ENTITY e "made up">]>${new TextDecoder().decode(xmp())}`)], ['an entity used', xmp(undefined, '<mua:Headroom>&e;</mua:Headroom>')],
            ['a character reference', xmp(undefined, '<mua:Headroom>&#50;</mua:Headroom>')], ['a comment', xmp(undefined, '<!-- made up --><mua:Headroom>2.5</mua:Headroom>')],
            ['CDATA', xmp(undefined, '<mua:Headroom><![CDATA[2.5]]></mua:Headroom>')], ['another processing instruction', xmp(undefined, '<?madeup x?><mua:Headroom>2.5</mua:Headroom>')],
            ['an unknown version', xmp(`rdf:about="" ${NS} mua:Version="9.9"`)], ['no version', xmp(`rdf:about="" ${NS}`)], ['a name not on the list', xmp(undefined, '<mua:City>2</mua:City>')],
            ['words as a value', xmp(undefined, '<mua:Headroom>Madeupton</mua:Headroom>')], ['a value too long', xmp(undefined, `<mua:Headroom>${'1'.repeat(33)}</mua:Headroom>`)],
            ['a list in a value', xmp(undefined, '<mua:Headroom><rdf:Seq><rdf:li>1</rdf:li></rdf:Seq></mua:Headroom>')], ['a default namespace', xmp(`rdf:about="" ${NS} mua:Version="1.0" xmlns="http://ns.example.invalid/other/"`)],
            ['a second Description deeper', xmp(undefined, '<rdf:Description rdf:about=""/>')], ['the same name twice', xmp(undefined, '<mua:Headroom>2.5</mua:Headroom><mua:Headroom>3</mua:Headroom>')],
            ['invalid UTF-8', Uint8Array.from([...xmp().subarray(0, 60), 0xc3, 0x28, ...xmp().subarray(60)])], ['more than 64 KB', new Uint8Array(65537).fill(0x20)], ['something that does not read', new TextEncoder().encode('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF')],
        ]) assert.equal(technicalOnly(bytes, MADE_UP), false, why)
    })
    test('3,000 mangled HEIC photos: never throws, never runs away, and whatever it gives back is proven or the original', async () => {
        let seed = 450; const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
        for (const name of ['heic-simple.heic', 'heic-grid.heic', 'heic-thumb-exif.heic']) {
            const good = await file(name)
            for (let i = 0; i < 1000; i++) {
                const b = random() < 0.3 ? good.slice(0, Math.floor(random() * good.length)) : good.slice(); if (b.length === good.length) for (let k = 0; k < 1 + random() * 8; k++) b[Math.floor(random() * b.length)] = random() * 256
                const at = Date.now(), blob = new Blob([b]), r = await heic(blob); assert.ok(Date.now() - at < 2000, name)
                if (r.unchanged) assert.equal(r.blob, blob); else assert.ok(r.blob.size <= b.length)
            }
        }
    })
    test('it reads at most 256 KB at once, also from a large photo', async () => {
        const big = new Uint8Array(await (await file('heic-simple.heic')).slice()), pad = new Uint8Array(3 * 1024 * 1024); let most = 0
        const free = new Uint8Array(8 + pad.length); new DataView(free.buffer).setUint32(0, free.length); free.set([0x66, 0x72, 0x65, 0x65], 4)
        const read = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = function () { most = Math.max(most, this.size); return read.call(this) }          // every read is a slice made into bytes
        try { const r = await heic(new Blob([big, free])); assert.equal(r.unchanged, undefined, r.unchanged) } finally { Blob.prototype.arrayBuffer = read }
        assert.ok(most > 0 && most <= 256 * 1024, `${most}`)
    })
})

describe('HEIC on the pages: Send, a zip, the photo tool and "Save it without this" on Open use photo-heic.mjs, loaded only for a HEIC (#450)', { skip: skip('heic') }, () => {
    const made = path.join(folder, 'heic-pages'); const file = async name => Buffer.from(await readFile(path.join(made, name)))
    before(async () => { execFileSync('python3', [path.join(ROOT, 'tests/photos/heif.py'), 'make', made]); await start() }); after(end)
    const heifCheck = async (name, bytes) => { const to = path.join(made, `got-${name}`); await writeFile(to, bytes); return JSON.parse(execFileSync('python3', [path.join(ROOT, 'tests/photos/heif.py'), 'check', path.join(made, name), to]).toString()) }
    const loaded = v => v.sent.some(r => /photo-heic\.mjs/.test(r))
    const choose = async (page, files) => { await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', files) }
    test('Send: a HEIC says what came off, the words of a JPEG; a preview that stays is said; an odd one keeps the line of before, with why; a JPEG never loads photo-heic.mjs', async () => {
        const v = await visitor(), { page } = v
        await choose(page, { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('android.jpg')) }); await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.equal(loaded(v), false, 'a JPEG does not load it')
        await choose(page, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') }); await page.waitForFunction(() => /removed/.test(document.querySelector('#photo-data summary')?.textContent ?? ''), null, { timeout: WAIT })
        assert.equal(await page.innerText('#photo-data summary'), 'Place, time and phone removed'); assert.ok(loaded(v), 'loaded for the HEIC'); await page.click('#photo-data summary'); assert.match(await page.innerText('#photo-data'), /The picture itself is the same, to the last dot/)
        await page.click('#photo-as-is'); assert.equal(await page.innerText('#photo-data summary'), 'This photo says where it was taken')
        await choose(page, { name: 'IMG_0002.HEIC', mimeType: 'image/heic', buffer: await file('heic-thumb.heic') }); await page.waitForFunction(() => /small preview stays/.test(document.querySelector('#photo-data')?.textContent ?? ''), null, { timeout: WAIT })
        await choose(page, { name: 'IMG_0003.HEIC', mimeType: 'image/heic', buffer: await file('heic-bad-uuid.heic') }); await page.waitForFunction(() => /holds data that we cannot read/.test(document.querySelector('#photo-data')?.textContent ?? ''), null, { timeout: WAIT })
        assert.match(await page.innerText('#photo-data'), /^A photo of this kind can hold the place where it was taken\. We cannot take it off this kind, so it goes as it is\.\s+This photo holds data that we cannot read, so it goes as it is\.$/)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('Send: what arrives is the cleaned HEIC that the module makes, and pillow-heif finds no place in it and every picture the same', async () => {
        const v = await visitor(), { page } = v; await choose(page, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-grid.heic') }); await page.waitForSelector('#photo-data summary', { timeout: WAIT })
        await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go')
        await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]), png = await readFile(await d.path())
        const o = await visitor({ acceptDownloads: true }); await o.page.goto(origin + '/open/'); await o.page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png })
        
        const [s] = await Promise.all([o.page.waitForEvent('download', { timeout: WAIT }), o.page.click('#save-file', { timeout: WAIT })]), got = await readFile(await s.path())
        assert.equal(Buffer.compare(got, Buffer.from(await (await heic(new Blob([await file('heic-grid.heic')]))).blob.arrayBuffer())), 0, 'the cleaned one, as the module makes it')
        const k = await heifCheck('heic-grid.heic', got); assert.ok(k.opens && k.samePictures); assert.deepEqual([k.exifLeft, k.outside, k.pictureBytes], [{ gps: 0, make: null, time: null }, [], []])
        assert.deepEqual([v.faults, o.faults], [[], []]); await o.context.close(); await v.context.close()
    })
    test('Open: a HEIC sent as it is gets the line, and "Save it without this" gives the cleaned one that pillow-heif finds clean', async () => {
        const v = await visitor(), { page } = v; await choose(page, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') })
        await page.click('#photo-data summary', { timeout: WAIT }); await page.click('#photo-as-is'); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go')
        await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]), png = await readFile(await d.path()); await v.context.close()
        const o = await visitor({ acceptDownloads: true }); await o.page.goto(origin + '/open/'); await o.page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png })
        await o.page.waitForSelector('#photo-said', { timeout: WAIT })
        assert.match(await o.page.innerText('#photo-said p'), /^This photo says where it was taken\./)
        const [s] = await Promise.all([o.page.waitForEvent('download', { timeout: WAIT }), o.page.click('#save-without')]), got = await readFile(await s.path()); assert.equal(s.suggestedFilename(), 'IMG_0001.HEIC')
        const k = await heifCheck('heic-simple.heic', got); assert.ok(k.opens && k.samePictures); assert.deepEqual([k.exifLeft, k.xmpLeft, k.outside], [{ gps: 0, make: null, time: null }, false, []]); assert.deepEqual(o.faults, []); await o.context.close()
    })
    test('the small preview is said whenever it stays (round 86): with nothing else to take off, with nothing that says anything, and in a zip, counted', async () => {
        const v = await visitor(), { page } = v, PREVIEW = 'A small preview stays in it. It can show the picture before it was cropped.'
        for (const name of ['heic-thumb-only.heic', 'heic-thumb-plain-exif.heic']) {
            await choose(page, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file(name) }); await page.waitForFunction(() => /small preview stays/.test(document.querySelector('#photo-data')?.textContent ?? ''), null, { timeout: WAIT })
            assert.equal(await page.innerText('#photo-data'), PREVIEW, name); assert.equal(await page.locator('#photo-data summary').count(), 0, `${name}: nothing to choose, only the sentence`)
        }
        await choose(page, [{ name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-thumb.heic') }, { name: 'IMG_0002.HEIC', mimeType: 'image/heic', buffer: await file('heic-thumb-only.heic') }, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up notes') }])
        await page.waitForFunction(() => /small preview stays/.test(document.querySelector('#photo-data')?.textContent ?? ''), null, { timeout: WAIT })
        assert.match(await page.innerText('#photo-data'), /^Place, time and phone removed from one photo in it\. To send a photo as it is, choose it alone\.\s+A small preview stays in 2 photos in it\. It can show the picture before it was cropped\.$/)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a zip of several files: the HEIC in it is cleaned too, and the line counts it', async () => {
        const v = await visitor(), { page } = v; await choose(page, [{ name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') }, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up notes') }])
        await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^Place, time and phone removed from one photo in it\./); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the photo tool: "Save this cleaned photo" gives the cleaned HEIC, with no "one kind at a time" for it; an odd one says why and saves nothing', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v; await page.goto(origin + '/tools/photo-data/'); await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT })
        await page.setInputFiles('#photos', { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-thumb.heic') }); await page.waitForSelector('.t-photo', { timeout: WAIT })
        assert.equal(await page.locator('.t-photo .t-kinds, .t-photo .t-change').count(), 0, 'only written over: no kind at a time')
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.getByRole('button', { name: 'Save this cleaned photo' }).click()]), got = await readFile(await d.path())
        assert.deepEqual((await heifCheck('heic-thumb.heic', got)).exifLeft, { gps: 0, make: null, time: null }); await page.waitForFunction(() => /small preview stays/.test(document.querySelector('.t-photo [role=status]')?.textContent ?? ''), null, { timeout: WAIT })
        await page.setInputFiles('#photos', { name: 'odd.HEIC', mimeType: 'image/heic', buffer: await file('heic-bad-udes.heic') }); await page.waitForSelector('.t-photo', { timeout: WAIT })
        const button = page.getByRole('button', { name: 'Save this cleaned photo' }); if (await button.count()) { await button.click(); await page.waitForFunction(() => /cannot read, so it goes as it is\. Nothing of it was saved/.test(document.querySelector('.t-photo [role=status]')?.textContent ?? ''), null, { timeout: WAIT }) }
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
})

describe('HEIC as a JPEG where the browser can show it (#461): the decode is replaced here, because our tests have no Safari', { skip: skip('heic') }, () => {
    const made = path.join(folder, 'heic-jpeg'); const file = async name => Buffer.from(await readFile(path.join(made, name)))
    before(async () => { execFileSync('python3', [path.join(ROOT, 'tests/photos/heif.py'), 'make', made]); await start() }); after(end)
    /** Stands in for Safari: a HEIC is "drawn" as a canvas of the size the photo says, or as the test asks (how: 'ok', 'none', 'wrong', 'empty'). A JPEG goes to the real decoder. */
    const pretend = (page, how = 'ok') => page.evaluate(async how => {
        const m = await import('/assets/secret/heic-jpeg.mjs'); m.use.on = true          // switched on for the test; on the site it waits for a real iPhone
        m.use.decode = async blob => {
            if (String.fromCharCode(...new Uint8Array(await blob.slice(4, 8).arrayBuffer())) !== 'ftyp') return m.browserDecode(blob)
            if (how === 'none') return null
            const s = await m.shownSize(blob), w = s.width + (how === 'wrong' ? 1 : 0), c = new OffscreenCanvas(w, s.height), g = c.getContext('2d')
            if (how !== 'empty') { g.fillStyle = '#3a7bd5'; g.fillRect(0, 0, w, s.height); g.fillStyle = '#f5c542'; g.fillRect(0, 0, w / 2, s.height / 3) }
            return { width: w, height: s.height, source: c }
        }
    }, how)
    const choose = async (page, files, how) => { await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await pretend(page, how); await page.setInputFiles('#file', files) }
    async function through(page) {
        await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go')
        await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT })
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#give-save')]), png = await readFile(await d.path())
        const o = await visitor({ acceptDownloads: true }); await o.page.goto(origin + '/open/'); await o.page.setInputFiles('#open-picture', { name: 'a-file-for-you.png', mimeType: 'image/png', buffer: png })
        
        const [s] = await Promise.all([o.page.waitForEvent('download', { timeout: WAIT }), o.page.click('#save-file', { timeout: WAIT })]); const got = { name: s.suggestedFilename(), bytes: await readFile(await s.path()) }; await o.context.close(); return got
    }
    const pillow = async bytes => { const to = path.join(made, `got-${Math.random().toString(36).slice(2)}.jpg`); await writeFile(to, bytes); return JSON.parse(execFileSync('python3', ['-c', 'import sys,json; from PIL import Image; i=Image.open(sys.argv[1]); print(json.dumps({"format": i.format, "size": i.size, "exif": len(i.info.get("exif", b"")), "xmp": bool(i.info.get("xmp")), "keys": sorted(k for k in i.info if k not in ("jfif", "jfif_version", "jfif_unit", "jfif_density", "dpi", "progressive", "progression", "icc_profile"))}))', to]).toString()) }
    test('Send: one line, "Made into a JPEG, without place, time and phone"; behind it what does not come along and the sizes; what arrives is a JPEG of the same size, with no Exif and no XMP (Pillow)', async () => {
        const v = await visitor(), { page } = v; await choose(page, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-depth.heic') })
        await page.waitForFunction(() => /JPEG/.test(document.querySelector('#photo-data summary')?.textContent ?? ''), null, { timeout: WAIT }); assert.equal(await page.innerText('#photo-data summary'), 'Made into a JPEG, without place, time and phone')
        await page.click('#photo-data summary'); const inside = await page.innerText('#photo-data'); assert.match(inside, /A little quality, because a JPEG is compressed again/); assert.match(inside, /The depth, which some apps use to blur the background/); assert.match(inside, /HEIC [\d.]+ KB, JPEG [\d.]+ KB, both 64 by 48 dots\./)
        const got = await through(page); assert.equal(got.name, 'IMG_0001.jpg'); const p = await pillow(got.bytes); assert.deepEqual([p.format, p.size, p.exif, p.xmp, p.keys], ['JPEG', [64, 48], 0, false, []])
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('sent through our server: What you sent names the JPEG, IMG_0001.jpg', async () => {
        const v = await visitor({ token: true }), { page } = v; await toSend(page); await pretend(page); await page.setInputFiles('#file', { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') })
        await page.waitForFunction(() => /JPEG/.test(document.querySelector('#photo-data summary')?.textContent ?? ''), null, { timeout: WAIT }); await page.click('#go'); await page.waitForSelector('#sent-note', { timeout: WAIT })
        await page.goto(origin + '/sent/'); await page.waitForFunction(() => /IMG_0001/.test(document.querySelector('#sent')?.innerText ?? ''), null, { timeout: WAIT }); const list = await page.innerText('#sent')
        assert.match(list, /IMG_0001\.jpg/); assert.doesNotMatch(list, /\.HEIC/i); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('"Send it as it is" sends the HEIC byte for byte; a turned photo is made at its shown size', async () => {
        const v = await visitor(), { page } = v, original = await file('heic-simple.heic'); await choose(page, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: original })
        await page.click('#photo-data summary', { timeout: WAIT }); await page.click('#photo-as-is'); assert.equal(await page.innerText('#photo-data summary'), 'This photo goes as a HEIC, as it is')
        const got = await through(page); assert.equal(got.name, 'IMG_0001.HEIC'); assert.equal(Buffer.compare(got.bytes, original), 0, 'byte for byte')
        await choose(page, { name: 'IMG_0002.HEIC', mimeType: 'image/heic', buffer: await file('heic-turned.heic') }); await page.click('#photo-data summary', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /both 48 by 64 dots/)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('anything not as it should be takes the way of v0.1.69, never a smaller photo without a word: no decoder, a drawing of another size, an empty canvas, see-through parts, a mirror, a half turn, 48 megapixels', async () => {
        const v = await visitor(), { page } = v
        for (const [how, name] of [['none', 'heic-simple.heic'], ['wrong', 'heic-simple.heic'], ['empty', 'heic-simple.heic'], ['ok', 'heic-alpha.heic'], ['ok', 'heic-mirror.heic'], ['ok', 'heic-half.heic'], ['ok', 'heic-huge.heic']]) {
            await choose(page, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file(name) }, how); await page.waitForFunction(() => /removed/.test(document.querySelector('#photo-data summary')?.textContent ?? ''), null, { timeout: WAIT }).catch(async () => assert.fail(`${how} ${name}: ${await page.locator('#photo-data').innerText().catch(() => 'no line')} ${v.faults}`))
            assert.equal(await page.innerText('#photo-data summary'), 'Place, time and phone removed', `${how} ${name}: cleaned in place`)
        }
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the photo tool: "Save this cleaned photo" gives a JPEG of the same size with nothing in it, and says so', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v; await page.goto(origin + '/tools/photo-data/'); await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); await pretend(page)
        await page.setInputFiles('#photos', { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') }); await page.waitForSelector('.t-photo', { timeout: WAIT })
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.getByRole('button', { name: 'Save this cleaned photo' }).click()]); assert.equal(d.suggestedFilename(), 'IMG_0001.jpg')
        const p = await pillow(await readFile(await d.path())); assert.deepEqual([p.format, p.size, p.exif, p.xmp], ['JPEG', [64, 48], 0, false])
        await page.waitForFunction(() => /Made into a JPEG/.test(document.querySelector('.t-photo [role=status]')?.textContent ?? ''), null, { timeout: WAIT }); assert.doesNotMatch(await page.innerText('.t-photo [role=status]'), /Not one dot/, 'a JPEG is drawn again: that is not said'); assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('as shipped it is switched off: without the switch, a HEIC is cleaned in place, as in v0.1.69, even where a decoder answers', async () => {
        const v = await visitor(), { page } = v; await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await pretend(page); await page.evaluate(async () => { (await import('/assets/secret/heic-jpeg.mjs')).use.on = false })
        await page.setInputFiles('#file', { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') }); await page.waitForFunction(() => /removed/.test(document.querySelector('#photo-data summary')?.textContent ?? ''), null, { timeout: WAIT })
        assert.equal(await page.innerText('#photo-data summary'), 'Place, time and phone removed'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('/tools/heic-test/ measures it, also what Send skips (upside down, mirrored), says it in plain words, copies the results without the name, sends nothing, and is not listed', async () => {
        const v = await visitor({ permissions: ['clipboard-read', 'clipboard-write'] }), { page } = v, before = v.sent.length
        await page.goto(origin + '/tools/heic-test/'); await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); await page.waitForLoadState('networkidle')
        assert.equal(await page.locator('meta[name=robots][content=noindex]').count(), 1); const tools = await (await fetch(origin + '/tools/')).text(); assert.doesNotMatch(tools, /heic-test/, 'not in the list of tools')
        const tried = async (name, how, ...want) => {
            await pretend(page, how); await page.evaluate(async () => { (await import('/assets/secret/heic-jpeg.mjs')).use.on = false }); await page.setInputFiles('#photo', { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file(name) })
            await page.waitForFunction(w => { const t = document.querySelector('#results:not([hidden]) #lines')?.innerText ?? ''; return new RegExp(w).test(t) }, want[0].source, { timeout: WAIT })
            const lines = await page.innerText('#lines'); for (const w of want) assert.match(lines, w, `${name} ${how}`); return lines
        }
        await tried('heic-simple.heic', 'ok', /Drawn by this browser\s+yes, with the test, 64 by 48 dots: the size of the photo/, /On the canvas\s+(Display P3|srgb), drawn/, /The JPEG\s+[\d.]+ KB, 64 by 48 dots, colour profile: \w+/, /What Send would do, switched on\s+send a JPEG/, /What Send does today\s+cleans it in place: making a JPEG is switched off/, /Time\s+decoding \d+ ms, drawing \d+ ms, writing the JPEG \d+ ms/)
        assert.equal(await page.locator('#pictures img[alt^="The JPEG"]').count(), 1, 'the JPEG is shown, to see if it is upright')
        await tried('heic-half.heic', 'ok', /turned upside down/, /Our limits\s+which way is up cannot be checked here/, /Drawn by this browser\s+yes/, /What Send would do, switched on\s+clean it in place, because which way is up/)
        await tried('heic-mirror.heic', 'ok', /not turned, mirrored/, /Drawn by this browser\s+yes/)
        await tried('heic-simple.heic', 'none', /Drawn by this browser\s+no/, /clean it in place, because this browser cannot show a HEIC/)
        await page.click('#copy'); await page.waitForFunction(() => /Copied/.test(document.querySelector('#copied').textContent), null, { timeout: WAIT })
        const copied = await page.evaluate(() => navigator.clipboard.readText()); assert.match(copied, /^The photo: HEIC, /); assert.doesNotMatch(copied, /IMG_0001|Madeupton|MadeUp|0\.5/, 'no name, no place')
        assert.deepEqual(v.sent.slice(before).filter(r => !/^GET (http:\/\/localhost:\d+\/((?:r\/[0-9a-f]{10}\/)?assets\/[\w./-]+|tools\/heic-test\/|favicon[\w.]*)|blob:\S+) /.test(r)), [], 'only our own page and its code; nothing of the photo goes out')
        await axe(page, 'heic-test'); assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('a zip of several files: each HEIC in it goes as a JPEG, renamed, and the line counts them; a.jpg beside a.heic gets a number', async () => {
        const v = await visitor(), { page } = v; await choose(page, [{ name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') }, { name: 'IMG_0002.heic', mimeType: 'image/heic', buffer: await file('heic-grid.heic') }, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up notes') }])
        await page.waitForSelector('#photo-data', { timeout: WAIT }); assert.match(await page.innerText('#photo-data'), /^2 HEIC photos in it made into JPEGs, without place, time and phone\./)
        const got = await through(page), zipped = path.join(made, 'got.zip'); await writeFile(zipped, got.bytes)
        const names = JSON.parse(execFileSync('python3', ['-c', 'import sys,json,zipfile; print(json.dumps(sorted(zipfile.ZipFile(sys.argv[1]).namelist())))', zipped]).toString()); assert.deepEqual(names.filter(n => !n.endsWith('/')).map(n => n.split('/').pop()), ['IMG_0001.jpg', 'IMG_0002.jpg', 'notes.txt'])
        await choose(page, [{ name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await file('heic-simple.heic') }, { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await photo('plain.jpg')) }, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up notes') }])
        await page.waitForSelector('#photo-data', { timeout: WAIT }); const again = await through(page); await writeFile(zipped, again.bytes)
        const both = JSON.parse(execFileSync('python3', ['-c', 'import sys,json,zipfile; print(json.dumps(sorted(zipfile.ZipFile(sys.argv[1]).namelist())))', zipped]).toString()); assert.deepEqual(both.filter(n => !n.endsWith('/')).map(n => n.split('/').pop()), ['IMG_0001 (2).jpg', 'IMG_0001.jpg', 'notes.txt'], 'a.jpg beside a.heic: the new one gets a number')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
})

describe('a HEIC that somebody sent, shown on /open/ where the browser can draw it (#467, step 5); Safari was not tried: the drawing is tested with a decoder put in its place', { skip: skip('heic') }, () => {
    const made = path.join(folder, 'heic-show'); const file = async name => Buffer.from(await readFile(path.join(made, name)))
    before(async () => { execFileSync('python3', [path.join(ROOT, 'tests/photos/heif.py'), 'make', made]); await start() }); after(end)
    const linkTo = async (bytes, filename) => { const { send, api } = await import('./browser.mjs'), { payload, keyString } = await send.lockFile({ bytes, filename }), { transferId } = await new send.SendTransfers({ endpoint: api.base, accessToken: api.token }).store({ payload, fileSizeBytes: bytes.length }); return `${origin}/open/#${transferId}/${keyString}` }
    /** Stands in for Safari's decoder: a canvas of the size that the photo says. */
    const pretend = page => page.evaluate(async () => { const m = await import('/assets/secret/heic-jpeg.mjs'); m.use.decode = async blob => { const s = await m.shownSize(blob); if (!s) return null; const c = new OffscreenCanvas(s.width, s.height), g = c.getContext('2d'); g.fillStyle = '#3a7bd5'; g.fillRect(0, 0, s.width, s.height); return { width: s.width, height: s.height, source: c } } })
    test('in a browser that cannot draw HEIC (Chromium): one honest sentence, Save gives it as it came, and the line about the place stands under it', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v, bytes = await file('heic-simple.heic'); await page.goto(await linkTo(bytes, 'IMG_0001.HEIC')); await page.click('#get', { timeout: WAIT })
        await page.waitForSelector('#heic-cannot', { timeout: WAIT }); assert.equal(await page.innerText('#heic-cannot'), 'This browser cannot show a HEIC photo. Save it and open it on your phone or computer, or open this page in Safari.'); assert.match(await page.innerText('#got'), /HEIC picture, which this browser cannot show/)
        await page.waitForSelector('#photo-said', { timeout: WAIT }); assert.match(await page.innerText('#photo-said p'), /^This photo says where it was taken\./)
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save-file')]); assert.equal(Buffer.compare(await readFile(await d.path()), bytes), 0, 'as it came'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('where the browser can draw it: the photo as a picture, larger with a press like any picture, the line about the place under it; Save gives the HEIC as it came', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v, bytes = await file('heic-turned.heic'); await page.goto(await linkTo(bytes, 'IMG_0002.HEIC')); await pretend(page); await page.click('#get', { timeout: WAIT })
        await page.waitForSelector('img.file-picture', { timeout: WAIT }); assert.deepEqual(await page.$eval('img.file-picture', i => [i.naturalWidth, i.naturalHeight, i.alt, i.src.startsWith('blob:')]), [48, 64, 'The picture IMG_0002.HEIC', true]); assert.match(await page.innerText('#got'), /HEIC picture/); assert.equal(await page.locator('#heic-cannot').count(), 0)
        await page.waitForSelector('#photo-said', { timeout: WAIT }); const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save-file')]); assert.equal(Buffer.compare(await readFile(await d.path()), bytes), 0)
        await axe(page, 'heic-shown'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a HEIC that claims too many dots is refused before any decode (security round 105): ispe 60,000 by 60,000, a grid of 256 by 256 tiles, a small ispe with a large grid; an SPS in hvcC that says more than ispe, or none; in the view and in the gallery', async () => {
        const v = await visitor({ acceptDownloads: true }), { page } = v
        await v.context.addInitScript(() => { window.heicUrls = 0; const make = URL.createObjectURL; URL.createObjectURL = b => { if (b?.type === 'image/heic') window.heicUrls++; return make.call(URL, b) } })
        const counting = () => page.evaluate(async () => { const m = await import('/assets/secret/heic-jpeg.mjs'); window.decoded = 0; window.heicUrls = 0; m.use.decode = async () => { window.decoded++; return null } })          // a link that differs only after # opens in the same page: counted from here
        const HOSTILE = ['heic-claims-huge.heic', 'heic-grid-many.heic', 'heic-grid-large.heic', 'heic-grid-odd.heic', 'heic-iloc-slow.heic', 'heic-sps-larger.heic', 'heic-sps-second.heic', 'heic-no-hvcc.heic', 'heic-grid-sps.heic']          // grid-odd and iloc-slow: round 109; the last four: the SPS (sps-second: round 113)
        for (const name of HOSTILE) {
            const bytes = await file(name); await page.goto(await linkTo(bytes, 'IMG_0001.HEIC')); await counting(); await page.click('#get', { timeout: WAIT })
            await page.waitForSelector('#heic-cannot', { timeout: WAIT }); assert.equal(await page.innerText('#heic-cannot'), name === 'heic-claims-huge.heic' ? 'This HEIC photo is too large to show here. Save it and open it on your phone or computer.' : 'We cannot tell how large this HEIC photo is, so it is not shown here. Save it and open it on your phone or computer.', name)
            assert.deepEqual(await page.evaluate(() => [window.decoded, window.heicUrls]), [0, 0], `${name}: no decoder was asked, and no address of it was made for an img`)
            const ms = await page.evaluate(async b64 => { const { shownSize } = await import('/assets/secret/heic-jpeg.mjs'), file = new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]), t = performance.now(); await shownSize(file); return performance.now() - t }, bytes.toString('base64')); assert.ok(ms < 500, `${name}: ${Math.round(ms)} ms`)
            const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save-file')]); assert.equal(Buffer.compare(await readFile(await d.path()), bytes), 0, `${name}: Save gives it as it came`)
        }
        const zipped = path.join(made, 'large.zip'); execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],"w"); [z.write(f, f.split("/")[-1]) for f in sys.argv[2:]]; z.close()', zipped, ...HOSTILE.map(n => path.join(made, n))])
        await page.goto(await linkTo(await readFile(zipped), 'large.zip')); await page.evaluate(() => { window.heicUrls = 0 }); await page.click('#get', { timeout: WAIT }); await page.click('#zip-other', { timeout: WAIT }); await page.waitForTimeout(1200)
        assert.deepEqual(await page.locator('.zip-card .zip-sign').allInnerTexts(), HOSTILE.map(() => 'HEIC')); assert.equal(await page.evaluate(() => window.heicUrls), 0, 'the gallery never hands such a file to an img'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('in a zip: the card of a HEIC keeps its sign where the browser cannot draw it, and a press shows the sentence; a name that lies does not make a HEIC of a text', async () => {
        const v = await visitor(), { page } = v; await page.goto(await linkTo(Buffer.from(await (async () => { const { execFileSync: run } = await import('node:child_process'); const z = path.join(made, 'two.zip'); run('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],"w"); z.write(sys.argv[2],"trip/IMG_0001.HEIC"); z.writestr("trip/fake.heic","made-up words"); z.close()', z, path.join(made, 'heic-simple.heic')]); return readFile(z) })()), 'trip.zip')); await page.click('#get', { timeout: WAIT })
        await page.click('#zip-other', { timeout: WAIT }); await page.waitForTimeout(800); assert.deepEqual(await page.locator('.zip-card .zip-sign').allInnerTexts(), ['HEIC', 'HEIC'])
        await page.locator('.zip-card', { hasText: 'IMG_0001.HEIC' }).click(); await page.waitForSelector('#zip-stage #heic-cannot', { timeout: WAIT }); await page.keyboard.press('Escape')
        await page.locator('.zip-card', { hasText: 'fake.heic' }).click(); await page.waitForSelector('#zip-stage #file-text', { timeout: WAIT }); assert.equal(await page.locator('#zip-stage #heic-cannot').count(), 0, 'known by its first bytes, never by its name'); assert.deepEqual(v.faults, []); await v.context.close()
    })
})
