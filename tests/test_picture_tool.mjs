/* test_picture_tool.mjs: the engine of the picture tools (Issues__Send #821, assets/tools/picture.mjs), in Chromium and with no page. The pictures are made up by
 * tests/picture-tool/make.py, and what comes out is read again by Pillow (tests/picture-tool/check.py).
 *   node --test tests/test_picture_tool.mjs   (python3 with Pillow; SEND_API as for the other tests) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, start, end, visitor, go } from './browser.mjs'
import { emptyPage } from './code.mjs'

const PY = path.join(ROOT, 'tests/picture-tool'), folder = await mkdtemp(path.join(tmpdir(), 'send-821-')); execFileSync('python3', [path.join(PY, 'make.py'), folder])
const near = (got, want, by = 12) => assert.ok(got.every((n, i) => Math.abs(n - want[i]) <= by), `${got} is not near ${want}`)
let v, count = 0
/** Runs a job of the engine in the browser. { code } when it does not go on, else what Pillow says about the new file. */
async function job(name, how, edit = {}, options = {}, part = []) {
    const b64 = (await readFile(path.join(folder, name))).toString('base64')
    const got = await v.page.evaluate(async ([b64, how, edit, options]) => {
        const m = await import('/assets/tools/picture.mjs')
        try {
            const pic = await m.open(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]), undefined, true), r = await m[how](pic, edit, options); pic.close()
            const u = new Uint8Array(await r.blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { out: btoa(s), type: r.blob.type }
        } catch (e) { return { code: e.code ?? String(e) } }
    }, [b64, how, edit, options])
    if (got.code) return got
    const to = path.join(folder, `out-${++count}`); await writeFile(to, Buffer.from(got.out, 'base64'))
    return JSON.parse(execFileSync('python3', [path.join(PY, 'check.py'), to, ...part.map(String)]).toString())
}
const SECRET = { x: 608, y: 400, width: 400, height: 96 }

describe('the engine of the picture tools (#821)', () => {
    before(async () => { await start(); v = await visitor(); await emptyPage(v.context); await go(v.page, '/404.html') })
    after(async () => { await v?.context.close(); await end() })

    test('a photo that is written again has the same size and nothing hidden: no Exif, no place, no XMP, no small picture', async () => {
        const r = await job('photo.jpg', 'make'); assert.deepEqual([r.format, r.size, r.exif, r.xmp], ['JPEG', [1600, 1000], 0, false]); assert.ok(!r.segments.includes('e1') && !r.segments.includes('ed') && !r.segments.includes('fe'), r.segments.join())
    })
    test('a photo that lies on its side comes out upright', async () => { const r = await job('side.jpg', 'make'); assert.deepEqual(r.size, [200, 300]); near(r.corners[1], [254, 0, 0, 255]); near(r.corners[0], [0, 0, 254, 255]) })
    test('crop, and each quarter turn: the size, and which corner is where', async () => {
        const crop = { x: 100, y: 0, width: 100, height: 200 }          // of the upright one: red above, blue below
        for (const [turn, size, red, blue] of [[0, [100, 200], [0, 1], [2, 3]], [1, [200, 100], [1, 3], [0, 2]], [2, [100, 200], [2, 3], [0, 1]], [3, [200, 100], [0, 2], [1, 3]]]) {
            const r = await job('side.jpg', 'make', { crop, turn }, { type: 'image/png' }); assert.deepEqual(r.size, size, `turn ${turn}`)
            for (const i of red) near(r.corners[i], [254, 0, 0, 255]); for (const i of blue) near(r.corners[i], [0, 0, 254, 255])
        }
    })
    test('cover: every dot of the part has the one colour, and nothing of what was there is left, also at half dots, turned, cropped and made smaller', async () => {
        assert.ok((await job('photo.jpg', 'make')).pink > 30000, 'without a cover it can be seen')
        for (const type of ['image/jpeg', 'image/png', 'image/webp']) { const r = await job('photo.jpg', 'make', { covers: [SECRET] }, { type }, [608, 400, 400, 96]); assert.equal(r.pink, 0, type); for (const [, most] of r.part) assert.ok(most <= (type === 'image/png' ? 0 : 40), `${type} ${most}`) }
        const half = { x: 608.6, y: 400.6, width: 398.8, height: 94.8 }; assert.equal((await job('photo.jpg', 'make', { covers: [half] }, { type: 'image/png' })).pink, 0, 'rounded outward')
        for (const turn of [0, 1, 2, 3]) for (const [width, height] of [[1200, 700], [377, 233], [101, 67]]) {
            const [w, h] = turn % 2 ? [height, width] : [width, height], r = await job('photo.jpg', 'make', { crop: { x: 300, y: 200, width: 1200, height: 700 }, turn, width: w, height: h, covers: [SECRET] }, { type: 'image/png' }); assert.equal(r.pink, 0, `${turn} ${width}`); assert.deepEqual(r.size, [w, h])
        }
    })
    test('cover: no other picture is left in the file: not the small preview in the Exif, not the second picture behind the end, and not a ZIP', async () => {
        const was = JSON.parse(execFileSync('python3', [path.join(PY, 'check.py'), path.join(folder, 'preview.jpg')]).toString()); assert.deepEqual([was.preview, was.pictures, was.zip], [true, 4, true], 'the old file has all three')
        for (const [type, pictures] of [['image/jpeg', 1], ['image/png', 0], ['image/webp', 0]]) for (const how of ['make', 'smaller']) { const r = await job('preview.jpg', how, { covers: [SECRET] }, how === 'make' ? { type } : { type, most: 300000 }); assert.deepEqual([r.preview, r.pictures, r.zip, r.exif, r.pink], [false, pictures, false, 0, 0], `${how} ${type}`) }
    })
    test('words are drawn, and stand on top of a cover', async () => {
        const r = await job('photo.jpg', 'make', { covers: [SECRET], words: [{ text: 'made up', x: 620, y: 410, size: 60, colour: '#ffffff', bold: true }] }, { type: 'image/png' }, [608, 400, 400, 96]); assert.deepEqual(r.part, [[0, 255], [0, 255], [0, 255]])
    })
    test('another format: see-through stays in PNG and WebP, and becomes white in a JPEG; a GIF that stands still becomes a PNG', async () => {
        assert.equal((await job('clear.png', 'make')).corners[0][3], 0); assert.equal((await job('clear.png', 'make', {}, { type: 'image/webp' })).corners[0][3], 0); near((await job('clear.png', 'make', {}, { type: 'image/jpeg' })).corners[0], [255, 255, 255, 255], 2)
        assert.equal((await job('still.gif', 'make')).format, 'PNG'); assert.equal((await job('photo.webp', 'make')).format, 'WEBP')
    })
    test('smaller is always smaller, and a size that was asked for is kept', async () => {
        const was = (await readFile(path.join(folder, 'photo.jpg'))).length, r = await job('photo.jpg', 'smaller'); assert.ok(r.bytes < was); assert.deepEqual(r.size, [1600, 1000], 'nobody asked for fewer dots')
        for (const most of [200000, 40000]) { const s = await job('photo.jpg', 'smaller', {}, { most }); assert.ok(s.bytes <= most, `${s.bytes} of ${most}`); assert.ok(Math.abs(s.size[0] / s.size[1] - 1.6) < 0.03, s.size.join()) }
        assert.equal((await job('photo.jpg', 'smaller', { covers: [SECRET] }, { most: 100000 })).pink, 0, 'covered, also when it lost dots')
        assert.equal((await job('photo.jpg', 'smaller', {}, { most: 50 })).code, 'most')
        const lines = (await readFile(path.join(folder, 'lines.png'))).length; assert.ok((await job('lines.png', 'make', { width: 800, height: 500 })).bytes > lines, 'half as wide, and more bytes'); assert.equal((await job('lines.png', 'smaller', { width: 800, height: 500 })).code, 'not-smaller')
    })
    test('a photo with more dots than a canvas may have comes out with as many as fit, in the same shape, and a cover is still at its place', async () => {
        const r = await job('phone.jpg', 'make'), [w, h] = r.size; assert.ok(w * h <= 16777216 && w * h > 16.7e6, r.size.join()); assert.ok(Math.abs(w / h - 4 / 3) < 0.001)
        const c = await job('phone.jpg', 'make', { covers: [{ x: 3200, y: 2400, width: 3200, height: 2400 }] }, { type: 'image/png' }, [Math.ceil(w / 2), Math.ceil(h / 2), Math.floor(w / 2) - 1, Math.floor(h / 2) - 1]); assert.deepEqual(c.part, [[0, 0], [0, 0], [0, 0]])
        assert.deepEqual((await job('phone.jpg', 'make', { crop: { x: 0, y: 0, width: 4000, height: 4000 } })).size, [4000, 4000], 'a part that fits keeps every dot')
    })
    test('what does not go on says why with a code, and never gets a canvas: moving pictures, SVG, a cut file, too many dots, numbers that are none', async () => {
        for (const n of ['moves.gif', 'moves.png', 'moves.webp']) assert.equal((await job(n, 'make')).code, 'moves', n)
        assert.equal((await job('drawing.svg', 'make')).code, 'kind'); assert.equal((await job('cut.jpg', 'make')).code, 'damaged'); for (const n of ['huge.png', 'long.png', 'many.png']) assert.equal((await job(n, 'make')).code, 'dots', n)
        const bad = await v.page.evaluate(async () => {
            const m = await import('/assets/tools/picture.mjs'), pic = { width: 100, height: 80 }, out = [], real = document.createElement; document.createElement = () => { throw new Error('a canvas') }
            const c = { x: 0, y: 0, width: 10, height: 10 }
            for (const e of [{ crop: { ...c, x: -1 } }, { crop: { ...c, width: 101 } }, { crop: { ...c, height: 0 } }, { crop: { ...c, x: 0.5 } }, { crop: { ...c, y: NaN } }, { turn: 4 }, { turn: 0.5 }, { width: 50 }, { width: NaN, height: 5 }, { width: -5, height: 5 }, { width: 101, height: 80 }, { width: 1e9, height: 1e9 },
                { covers: [{ ...c, width: 0 }] }, { covers: [{ ...c, x: Infinity }] }, { covers: [{ ...c, colour: 'rgba(0,0,0,.5)' }] }, { words: [{ text: 'a', x: 0, y: 0, size: NaN }] }, { words: [{ text: 'a', x: 0, y: 0, size: 5, colour: 'url(x)' }] }]) out.push(await m.make({ ...pic, kind: 'png' }, e).then(() => 'made', x => x.code ?? x.message))
            document.createElement = real; return out
        }); assert.deepEqual([...new Set(bad)], ['edit'])
    })
    test('too many bytes are not read; a decoder that hangs is stopped, one that gives another size is refused, and no error has a word of the file', async () => {
        const b64 = (await readFile(path.join(folder, 'still.gif'))).toString('base64')
        const got = await v.page.evaluate(async b64 => {
            const m = await import('/assets/tools/picture.mjs'), file = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'a stranger.gif'), code = p => p.then(() => 'opened', e => `${e.code}${/stranger/.test(e.message) ? ' with its name' : ''}`), out = []; let closed = 0
            out.push(await code(m.open({ size: m.LIMITS.bytes + 1, arrayBuffer() { throw new Error('read') } })))
            m.LIMITS.wait = 50; let give; out.push(await code(m.open(file, () => new Promise(ok => { give = ok })))); give({ close: () => closed++ }); await new Promise(ok => setTimeout(ok, 20))
            out.push(await code(m.open(file, async () => ({ width: 41, height: 30, close: () => closed++ }))), await code(m.open(file, () => Promise.reject(new Error('a stranger'))))); return [...out, closed]
        }, b64); assert.deepEqual(got, ['large', 'slow', 'damaged', 'damaged', 2])
    })
    test('a very large picture that the browser does not open: it says that it is large, and not that it is damaged', async () => {
        const got = await v.page.evaluate(async () => {
            const m = await import('/assets/tools/picture.mjs'), gif = (w, h) => new File([Uint8Array.from([71, 73, 70, 56, 57, 97, w & 255, w >> 8, h & 255, h >> 8, 0, 0, 0, 44, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 2, 1, 0, 0, 59])], 'a.gif')
            const code = (w, h) => m.open(gif(w, h), () => Promise.reject(new Error('no memory')), true).then(() => 'opened', e => e.code); return [await code(8000, 6000), await code(4096, 4096), await code(8000, 6300)]
        }); assert.deepEqual(got, ['room', 'damaged', 'dots'])
    })
    test('up to 25 million dots a picture opens at once; above it the decoder is not even called before the person said yes; above 50 million never', async () => {
        const got = await v.page.evaluate(async () => {
            const m = await import('/assets/tools/picture.mjs'), gif = (w, h) => new File([Uint8Array.from([71, 73, 70, 56, 57, 97, w & 255, w >> 8, h & 255, h >> 8, 0, 0, 0, 44, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 2, 1, 0, 0, 59])], 'a.gif'); let called = 0
            const go = async (w, h, yes) => { called = 0; const code = await m.open(gif(w, h), async () => { called++; return { width: w, height: h, close() {} } }, yes).then(() => 'opened', e => e.code); return `${code} ${called}` }
            return [await go(5000, 5000), await go(5001, 5000), await go(5001, 5000, true), await go(10000, 5000, true), await go(10001, 5000, true)]
        }); assert.deepEqual(got, ['opened 1', 'ask 0', 'opened 1', 'opened 1', 'dots 0'])
    })
    test('a browser that has no room for the canvas, or cannot write the type, says so and saves nothing', async () => {
        const got = await v.page.evaluate(async () => {
            const m = await import('/assets/tools/picture.mjs'), c = document.createElement('canvas'); c.width = c.height = 20; const pic = { kind: 'png', width: 20, height: 20, bytes: 1e6, source: c }, P = CanvasRenderingContext2D.prototype, H = HTMLCanvasElement.prototype, fill = P.fillRect, blob = H.toBlob, code = p => p.then(() => 'made', e => e.code)
            P.fillRect = () => {}; const empty = await code(m.make(pic)); P.fillRect = fill; H.toBlob = function (ok) { blob.call(this, ok, 'image/png') }; const other = await code(m.make(pic, {}, { type: 'image/webp' })); H.toBlob = blob; return [empty, other, await code(m.make(pic))]
        }); assert.deepEqual(got, ['canvas', 'format', 'made'])
    })
})
