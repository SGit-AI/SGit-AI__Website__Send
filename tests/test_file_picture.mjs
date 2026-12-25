/* test_file_picture.mjs: a file inside a lossless picture (Issues__Send #280, step 1: the module, no page yet). Every file here is
 * made up. Files of 1, 5 and 20 MB come back byte for byte with their name; the picture still opens after the browser has copied
 * it as the clipboard does; a changed dot, a JPEG, a smaller copy and a cut file are each refused with their sentence; a wrong key
 * is refused; and a hostile picture that claims to be huge, or unpacks to more than it says, takes no more memory than its limit.
 *
 *   node --test tests/test_file_picture.mjs
 *
 * The encryption is the pinned release of the SG/Send API (SEND_API=<checkout>, as in test_lock.mjs). The browser part needs
 * Playwright and Chromium. It prints SKIP when the release or Playwright is missing. CI treats a skip as a failure. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'
import { waves, photo, LOOKS, CARDS, DESIGNS } from '../website/assets/secret/file-picture-art.mjs'
import { makePicture, makePixels, sizeFor, cardHeight, toPng, readPicture, openPicture, pixelsOf, PictureError, SAY, LIMITS } from '../website/assets/secret/file-picture.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
const stop = why => { console.log('SKIP: ' + why); process.exit(0) }
if (!existsSync(path.join(RELEASE, 'send/send-api.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
const send = await import(path.join(RELEASE, 'send/send-api.js'))
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))

const MB = 1024 * 1024, PHRASE = 'Maple otter lemon ridge cobalt wind'
const fileOf = (size, seed = 7) => { const b = new Uint8Array(size); let x = seed; for (let i = 0; i < size; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24 } return b }
const ripples = (w, h) => (y, out) => { for (let x = 0; x < w; x++) { const v = 200 + 40 * Math.sin(x / 90 + Math.sin(y / 140) * 2), o = x * 3; out[o] = v; out[o + 1] = v + 8; out[o + 2] = 250 } }
const rowsOf = (paint, w, h) => { const out = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) paint(y, out.subarray(y * w * 3, (y + 1) * w * 3)); return out }
const card = (width, height) => ({ width, height, rgb: new Uint8Array(width * height * 3).fill(245) })
async function lock(bytes, filename, how = { opens: 'open' }) {
    const { payload, keyString } = await send.lockFile({ bytes, filename })
    return { payload, keyPart: how.opens === 'open' ? keyString : await send.secret.sealKey({ keyString, opens: how.opens, passphrase: how.passphrase }) }
}
const refused = async (promise, code) => { await assert.rejects(promise, e => { assert.ok(e instanceof PictureError, String(e)); assert.equal(e.code, code, e.message); assert.equal(e.message, SAY[{ 'not-png': 'notPng', 'wrong-key': 'wrongKey', 'too-big': 'tooBig' }[code] ?? code]); return true }) }
const filenameOf = got => got.filename ?? got.name

describe('a file comes back byte for byte, with its name', () => {
    for (const size of [1, 5, 20]) test(`${size} MB, whoever has the picture`, async () => {
        const bytes = fileOf(size * MB, size), t0 = Date.now()
        const locked = await lock(bytes, `plan-${size}.bin`), at = sizeFor(locked.keyPart.length + locked.payload.length)
        const png = await makePicture({ ...locked, card: card(at.width, at.top), art: ripples })
        assert.equal(at.width % 2, 0); assert.ok(at.height >= at.width * 4 / 3 - 1 && at.height <= at.width * 1.5 && at.width * at.height <= LIMITS.pixels, `${at.width} x ${at.height}`)
        const made = Date.now() - t0, got = await openPicture(send, png)
        assert.equal(filenameOf(got), `plan-${size}.bin`); assert.equal(Buffer.compare(Buffer.from(got.bytes), Buffer.from(bytes)), 0)
        console.log(`# ${size} MB: picture ${at.width} x ${at.height}, ${(png.length / MB).toFixed(2)} MB, made in ${made} ms, opened in ${Date.now() - t0 - made} ms`)
    })
    test('a passphrase opens it; a wrong passphrase is refused', async () => {
        const png = await makePicture({ ...(await lock(fileOf(3000), 'note.txt', { opens: 'passphrase', passphrase: PHRASE })) })
        assert.equal(filenameOf(await openPicture(send, png, { passphrase: PHRASE })), 'note.txt')
        await refused(openPicture(send, png, { passphrase: 'not the words' }), 'wrong-key')
    })
    test('the name is not in the picture in the clear, and 0, 1 and 2 drawing bits all read', async () => {
        for (const draw of [0, 1, 2]) {
            const png = await makePicture({ ...(await lock(fileOf(70000), 'secret-plan-name.txt')), draw, art: ripples }), r = await readPicture(png)
            assert.equal(r.draw, draw); assert.ok(!Buffer.from(r.payload).includes('secret-plan-name'))
        }
    })
    test('a file over 20 MB is refused before a picture is made', async () => { await refused(makePixels({ payload: new Uint8Array(LIMITS.file + 70000) }), 'too-big') })
})

describe('the drawing: three looks of waves and a photo; the reader never needs it', () => {
    test('each look is its own, the same each time, and reads back', async () => {
        const seen = new Set()
        for (const look of Object.keys(LOOKS)) {
            const a = rowsOf(waves(look)(300, 200), 300, 200), b = rowsOf(waves(look)(300, 200), 300, 200); assert.deepEqual(a, b); seen.add(Buffer.from(a).toString('base64'))
            const png = await makePicture({ keyPart: 'k', payload: fileOf(20000), width: 300, art: waves(look), minRows: 200 }); assert.equal((await readPicture(png)).payload.length, 20000)
        }
        assert.equal(seen.size, 3)
    })
    test('every design in the list: a name, a card that there is, the same each time, unlike every other, and it reads back; the swift is the first (#463)', async () => {
        const seen = new Set(); assert.match(DESIGNS[0].id, /^swift-/); assert.equal(new Set(DESIGNS.map(d => d.name)).size, DESIGNS.length)
        for (const d of DESIGNS) {
            assert.ok(CARDS[d.look], d.id); const at = [300, 200], a = rowsOf(d.art()(...at), ...at); assert.deepEqual(a, rowsOf(d.art()(...at), ...at)); seen.add(Buffer.from(a).toString('base64'))
            const payload = fileOf(20000), got = await readPicture(await makePicture({ keyPart: 'k', payload, width: 300, art: d.art(), minRows: 200 })); assert.deepEqual(Buffer.from(got.payload), Buffer.from(payload), d.id)
            for (const [w, rows] of [[40, 30], [1000, 60], [1500, 1700], [2828, 3400]]) { const paint = d.art()(w, rows), one = new Uint8Array(w * 3); for (const y of [0, rows >> 1, rows - 1]) paint(y, one) }          // any size: nothing throws
        }
        assert.equal(seen.size, DESIGNS.length)
    })
    test('a photo fills the drawing, cut in the middle', () => {
        const rgba = new Uint8Array(4 * 4 * 4); for (let i = 0; i < 16; i++) rgba.set(i % 4 < 2 ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4)      // left half red, right half blue
        const out = rowsOf(photo({ width: 4, height: 4, rgba })(100, 50), 100, 50); assert.deepEqual([...out.subarray(0, 3)], [255, 0, 0]); assert.deepEqual([...out.subarray(297, 300)], [0, 0, 255])
    })
})

describe('the size grows with the file, and where the file ends cannot be seen', () => {
    test('even width, 3:4 to 2:3, within 12 million dots, from 1 KB to the largest file', () => {
        for (const n of [1000, MB, 5 * MB, 20 * MB, LIMITS.file + 65536 + 4096]) {
            const s = sizeFor(n); assert.equal(s.width % 2, 0); assert.ok(s.width * s.height <= LIMITS.pixels); assert.ok(s.height <= s.width * 1.5 && s.height >= Math.ceil(s.width * 4 / 3), `${n}: ${s.width} x ${s.height}`)
            assert.equal(s.top, cardHeight(s.width)); assert.ok(s.rows * s.width * 18 / 8 >= n)
        }
    })
    test('the low bits past the file are random, as in the file', async () => {
        const p = await makePixels({ keyPart: 'k', payload: new Uint8Array(1000), width: 300, minRows: 200, art: ripples }); let ones = 0, all = 0
        for (let o = 300 * 3 * 100; o < 300 * 3 * 199; o++) for (let b = 0; b < 6; b++) { ones += (p.rgb[o] >> b) & 1; all++ }
        assert.ok(Math.abs(ones / all - 0.5) < 0.01, String(ones / all))
    })
})

describe('a picture that changed on its way is refused, whole', () => {
    let png, pixels
    before(async () => { pixels = await makePixels({ ...(await lock(fileOf(200000), 'a.bin')), width: 600, art: ripples }); png = await toPng(pixels) })
    test('one changed dot', async () => { const p = { ...pixels, rgb: pixels.rgb.slice() }; p.rgb[600 * 3 * 5 + 40] ^= 1; await refused(readPicture(await toPng(p)), 'changed') })
    test('a cut file', async () => { await refused(readPicture(png.subarray(0, png.length - 2000)), 'cut'); await refused(readPicture(png.subarray(0, png.length - 6)), 'cut') })
    test('a JPEG', async () => { await refused(readPicture(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...new Uint8Array(100)])), 'jpeg') })
    test('not a picture at all', async () => { await refused(readPicture(new TextEncoder().encode('hello, this is text and not a picture at all')), 'not-png') })
})

describe('a hostile picture takes no more memory than its limit', () => {
    const chunk = (type, data) => { const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer); v.setUint32(0, data.length); out.set(new TextEncoder().encode(type), 4); out.set(data, 8); return out }
    const png = (w, h, idat) => { const ih = new Uint8Array(13), v = new DataView(ih.buffer); v.setUint32(0, w); v.setUint32(4, h); ih.set([8, 2, 0, 0, 0], 8); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))]) }
    const deflate = async bytes => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
    test('a header that claims 100000 × 100000 dots is refused before anything is unpacked', async () => { await refused(pixelsOf(png(100000, 100000, new Uint8Array(10))), 'large') })
    test('a small picture that unpacks to 200 MB stops at its own size', async () => {
        const bomb = await deflate(new Uint8Array(200 * MB)), before = process.memoryUsage().arrayBuffers
        assert.ok(bomb.length < 300000); await refused(pixelsOf(png(64, 64, bomb)), 'changed')
        assert.ok(process.memoryUsage().arrayBuffers - before < 64 * MB, 'no more than a little over the picture was unpacked')
    })
    test('more than 12 million dots is refused before anything is unpacked: a hostile RGBA picture stays near 85 MB', async () => {
        await refused(pixelsOf(png(4000, 3001, new Uint8Array(10))), 'large'); await refused(pixelsOf(png(4096, 16384, new Uint8Array(10))), 'large')
    })
    test('narrower than 32 dots or lower than 2 rows is refused up front', async () => { await refused(pixelsOf(png(31, 100, new Uint8Array(10))), 'smaller'); await refused(pixelsOf(png(100, 1, new Uint8Array(10))), 'smaller') })
    test('a length that runs past the end is a cut file', async () => { const p = png(64, 64, new Uint8Array(10)); new DataView(p.buffer, p.byteOffset).setUint32(33, 1e9); await refused(pixelsOf(p), 'cut') })
})

describe('in the browser: after the clipboard, a smaller copy and a JPEG', () => {
    let browser, page, server, png
    before(async () => {
        png = await makePicture({ ...(await lock(fileOf(300000), 'clip.bin')), width: 800, card: card(800, 200), art: ripples })
        server = http.createServer(async (q, r) => {
            if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><title>t</title>') }
            if (q.url === '/p.png') { r.writeHead(200, { 'content-type': 'image/png' }); return r.end(png) }
            const file = path.join(ROOT, 'website', path.normalize(q.url.split('?')[0]))      // the modules of the site, as the page loads them
            if (!file.startsWith(path.join(ROOT, 'website/assets/'))) { r.writeHead(404); return r.end() }
            r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(await readFile(file))
        }).listen(0); await new Promise(ok => server.once('listening', ok))
        browser = await chromium.launch(); const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] })
        page = await context.newPage(); await page.goto(`http://localhost:${server.address().port}/`)
    })
    after(async () => { await browser?.close(); server?.close() })
    /** The picture copied by the browser at `scale`, as `type`: what a paste, a chat that makes it smaller, or a JPEG gives. */
    const copy = (how) => page.evaluate(async ({ scale, type, clip }) => {
        const m = await import('/assets/secret/file-picture.mjs'), img = new Image(); img.src = '/p.png'; await img.decode()
        const c = new OffscreenCanvas(Math.round(img.width * scale), Math.round(img.height * scale)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        let blob = await c.convertToBlob({ type })
        if (clip) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); const [item] = await navigator.clipboard.read(); blob = await item.getType('image/png') }
        try { const r = await m.readPicture(new Uint8Array(await blob.arrayBuffer())); return { ok: true, length: r.payload.length, keyPart: r.keyPart } } catch (e) { return { ok: false, code: e.code, message: e.message } }
    }, { scale: 1, type: 'image/png', clip: false, ...how })
    test('after the clipboard it still opens', async () => { const r = await copy({ clip: true }); assert.ok(r.ok, r.message); assert.equal(r.keyPart, (await readPicture(png)).keyPart) })
    test('a smaller copy is refused with its sentence', async () => { const r = await copy({ scale: 0.75 }); assert.equal(r.code, 'smaller'); assert.equal(r.message, SAY.smaller) })
    test('on the page, in slices: the card and the waves at the size for the file, and it opens; no task holds the page long', async () => {
        const r = await page.evaluate(async () => {
            const m = await import('/assets/secret/file-picture.mjs'), { pictureCard } = await import('/assets/secret/file-picture-card.mjs'), { waves } = await import('/assets/secret/file-picture-art.mjs')
            const payload = crypto.getRandomValues(new Uint8Array(60000)), keyPart = 'k'.repeat(43), size = m.sizeFor(43 + payload.length)
            let longest = 0; const ob = new PerformanceObserver(l => l.getEntries().forEach(e => longest = Math.max(longest, e.duration))); ob.observe({ type: 'longtask' })
            const png = await m.makePicture({ keyPart, payload, card: pictureCard({ width: size.width, look: 'night', size: '59 KB' }), art: waves('night') })
            ob.disconnect(); const got = await m.readPicture(png), { width, height } = await m.pixelsOf(png)
            return { same: got.payload.every((b, i) => b === payload[i]) && got.payload.length === payload.length, keyPart: got.keyPart, width, height, longest }
        })
        assert.ok(r.same); assert.equal(r.keyPart, 'k'.repeat(43)); assert.equal(r.width, 1000); assert.ok(r.height >= 1333 && r.height <= 1500, String(r.height))
        assert.ok(r.longest < 150, `the longest task was ${r.longest} ms`)
    })
    test('a JPEG is refused with its sentence', async () => { const r = await copy({ type: 'image/jpeg' }); assert.equal(r.code, 'jpeg'); assert.equal(r.message, SAY.jpeg) })
})
