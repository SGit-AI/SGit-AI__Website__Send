#!/usr/bin/env node
/* test_viewers.mjs: what /open/ shows of a file that somebody sent, beyond a picture and a text (issue 399): movies, sound, zips and the pictures in them.
 * Every file is made here, by the browser, by hand or by Python. PART chooses one: media, back, zip, bomb, gallery, writer, markdown, table, svg, looks.
 *   PART=media node --test tests/test_viewers.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { crc32, deflateRawSync } from 'node:zlib'
import { start, end, visitor, says, send, api, origin, go, look, saved, noteBlobs, held, WAIT } from './browser.mjs'
import { parts } from './stop.mjs'

const { run: part } = parts('media', 'back', 'zip', 'bomb', 'gallery', 'writer', 'markdown', 'table', 'svg', 'looks')
/** The files of a zip are there again. Escape and the button go back as the browser does, and that takes a moment (some 10 ms); from then on the focus stands where it was. */
const filesAgain = page => page.waitForSelector('#zip-list:not([hidden])', { timeout: WAIT })

before(start); after(end)

/** A file on the server, as a link. */
async function link(bytes, filename, more = {}) {
    const { payload, keyString } = await send.lockFile({ bytes, filename }), { transferId } = await new send.SendTransfers({ endpoint: api.base, accessToken: api.token }).store({ payload, fileSizeBytes: bytes.length, ...more })
    return `${origin}/open/#${transferId}/${keyString}`
}
/** Opens a file as a person does, and waits until the page shows it. */
async function open(page, bytes, name, more) { await go(page, await link(bytes, name, more)); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#save-file', { timeout: WAIT }) }

// ---------- small files, made here ----------
const latin = text => Buffer.from(text, 'latin1'), brand = (bytes, name) => { const b = Buffer.from(bytes); b.write(name, 8, 'latin1'); return b }
function wav(seconds = 1) {
    const n = 8000 * seconds, b = Buffer.alloc(44 + n, 128); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40)
    for (let i = 0; i < n; i++) b[44 + i] = 128 + 60 * Math.sin(i / 3)
    return b
}
/** Silence in MP3: a frame of 128 kbit/s and 44.1 kHz has 417 bytes. */
const mp3 = Buffer.concat(Array.from({ length: 40 }, () => Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0]), Buffer.alloc(413)])))
/** Silence in Opus, in OGG: three pages with their check. */
function ogg() {
    const page = (n, flags, at, packets) => {
        const b = Buffer.concat([Buffer.alloc(27), Buffer.from(packets.map(p => p.length)), ...packets]); b.write('OggS', 0); b[5] = flags; b.writeUInt32LE(at, 6); b.writeUInt32LE(7, 14); b.writeUInt32LE(n, 18); b[26] = packets.length
        let c = 0; for (const x of b) { c = (c ^ x << 24) >>> 0; for (let i = 0; i < 8; i++) c = (c & 0x80000000 ? c << 1 ^ 0x04c11db7 : c << 1) >>> 0 }
        b.writeUInt32LE(c, 22); return b
    }
    const head = Buffer.from([...latin('OpusHead'), 1, 1, 0, 0, 0x80, 0xbb, 0, 0, 0, 0, 0]), tags = Buffer.concat([latin('OpusTags'), Buffer.from([4, 0, 0, 0]), latin('test'), Buffer.alloc(4)])
    return Buffer.concat([page(0, 2, 0, [head]), page(1, 0, 0, [tags]), page(2, 4, 48000, Array(50).fill(Buffer.from([0xf8, 0xff, 0xfe])))])
}
/** A movie of a second or two, drawn and recorded by the browser, with a tone. */
async function record(page, type, { picture = true, ms = 900 } = {}) {
    await go(page, '/404.html')
    const b64 = await page.evaluate(async ([type, picture, ms]) => {
        const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'), tone = new AudioContext(), to = tone.createMediaStreamDestination(), o = tone.createOscillator(); o.connect(to); o.start()
        const draw = t => { x.fillStyle = '#0a3350'; x.fillRect(0, 0, 640, 360); x.fillStyle = '#f4c95d'; x.beginPath(); x.arc(480, 110, 46, 0, 7); x.fill(); x.fillStyle = '#17806f'; x.beginPath(); x.moveTo(0, 360); for (let i = 0; i <= 640; i += 10) x.lineTo(i, 250 + 26 * Math.sin(i / 80 + t / 300)); x.lineTo(640, 360); x.fill() }
        const r = new MediaRecorder(new MediaStream([...picture ? c.captureStream(20).getTracks() : [], ...to.stream.getTracks()]), { mimeType: type }), parts = []; r.ondataavailable = e => parts.push(e.data)
        draw(0); const timer = setInterval(() => draw(performance.now()), 40); r.start(); await new Promise(ok => setTimeout(ok, ms)); r.stop(); await new Promise(ok => { r.onstop = ok }); clearInterval(timer); await tone.close()
        const bytes = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s)
    }, [type, picture, ms])
    return Buffer.from(b64, 'base64')
}
/** A zip, by hand, so that it can lie. Each: { name, data, and what it says that is not so }. */
function zip(files, { comment = '', count = files.length, tail } = {}) {
    const parts = [], list = []; let at = 0
    for (const { name, data = '', deflate = false, raw, flags = 0x800, method = deflate ? 8 : 0, crc, size, inside, from } of files) {
        const plain = Buffer.from(data), packed = raw ?? (deflate ? deflateRawSync(plain) : plain), title = Buffer.from(name), here = Buffer.from(inside ?? name), h = Buffer.alloc(30), c = Buffer.alloc(46), check = crc ?? crc32(plain), full = size ?? plain.length
        h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(flags, 6); h.writeUInt16LE(method, 8); h.writeUInt32LE(check, 14); h.writeUInt32LE(packed.length, 18); h.writeUInt32LE(full, 22); h.writeUInt16LE(here.length, 26)
        c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 6); c.writeUInt16LE(flags, 8); c.writeUInt16LE(method, 10); c.writeUInt32LE(check, 16); c.writeUInt32LE(packed.length, 20); c.writeUInt32LE(full, 24); c.writeUInt16LE(title.length, 28); c.writeUInt32LE(from ?? at, 42)
        parts.push(h, here, packed); list.push(c, title); at += 30 + here.length + packed.length
    }
    const dir = Buffer.concat(list), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16); end.writeUInt16LE(comment.length, 20); tail?.(end)
    return Buffer.concat([...parts, dir, end, Buffer.from(comment)])
}
const python = (code, input, ...args) => execFileSync('python3', ['-I', '-c', code, ...args], { input, maxBuffer: 1 << 28 })
const GIF = Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64')
/** What the list says: the name and what stands beside it. */
const listed = page => page.locator('.zip-files button').evaluateAll(all => all.map(b => [b.querySelector('strong').textContent, b.querySelector('.muted').textContent]))
const press = async (page, name) => { await page.locator('.zip-files button').filter({ has: page.locator('strong', { hasText: new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`) }) }).click(); await page.waitForSelector('#zip-one:not([hidden])', { timeout: WAIT }) }
const VIDEO = ['video/webm;codecs=vp8,opus', 'video/mp4;codecs=vp9,opus']
const EVIL = '<script>window.ran = 1</script><img src=x onerror="window.ran = 1"><b>bold</b>'

if (part('media')) {
    test('a movie and a sound are in the player of the browser, known by their first bytes, and nothing plays by itself', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, noted = await noteBlobs(v), webm = await record(page, VIDEO[0]), mp4 = await record(page, VIDEO[1]), m4a = brand(await record(page, 'audio/mp4;codecs=opus', { picture: false }), 'M4A ')
        for (const [bytes, name, tag, kind, type] of [[webm, 'clip.webm', 'video', 'WebM movie', 'video/webm'], [mp4, 'clip.mp4', 'video', 'MP4 movie', 'video/mp4'], [brand(mp4, 'qt  '), 'IMG 0001.MOV', 'video', 'MOV movie', 'video/quicktime'], [webm, 'no ending', 'video', 'WebM movie', 'video/webm'],
            [m4a, 'memo.m4a', 'audio', 'M4A sound', 'audio/mp4'], [mp3, 'song.mp3', 'audio', 'MP3 sound', 'audio/mpeg'], [wav(), 'bell.wav', 'audio', 'WAV sound', 'audio/wav'], [ogg(), 'talk.ogg', 'audio', 'OGG sound', 'audio/ogg']]) {
            await open(page, bytes, name); const at = `#open-box ${tag}`; await page.waitForSelector(at, { timeout: 5000 }).catch(() => assert.fail(`${name}: no player`))
            const is = await page.$eval(at, x => ({ src: x.src, controls: x.controls, auto: x.autoplay, paused: x.paused, preload: x.preload, inline: x.hasAttribute('playsinline'), label: x.getAttribute('aria-label'), long: x.duration > 0, wide: x.videoWidth }))
            assert.match(is.src, /^blob:/); assert.deepEqual([is.controls, is.auto, is.paused, is.preload, is.inline, is.long], [true, false, true, 'metadata', tag === 'video', true], name); assert.equal(is.label, `The ${tag === 'video' ? 'movie' : 'sound'} ${name}`); if (tag === 'video') assert.equal(is.wide, 640)
            assert.match(await page.innerText('#got'), new RegExp(`\\s${kind}, `)); assert.equal(await page.locator('#lies').count(), 0, name)
            await page.$eval(at, x => { x.muted = true; return x.play() }); await page.waitForFunction(at => document.querySelector(at).currentTime > 0, at, { timeout: 5000 })          // and it plays when the person wants it
            assert.ok((await saved(page, () => page.click('#save-file'))).body.equals(bytes))
            assert.deepEqual(await held(page, [is.src]), ['there'], name); const gone = page.evaluate(([at, url]) => { window.kept = document.querySelector(at); location.hash = '#aaaaaaaaaaaa'; return url }, [at, is.src]); await gone; await page.waitForSelector('#key', { state: 'attached' })
            assert.deepEqual([...await page.evaluate(() => [window.kept.paused, window.kept.hasAttribute('src')]), ...await held(page, [is.src])], [true, false, 'gone'], 'it stops, and its address is given back'); v.faults.length = 0
        }
        await v.context.close()
    })
    test('a sound in the box of a movie is only heard; what the browser cannot play is a name with Save', async () => {
        const v = await visitor(), { page } = v, only = await record(page, 'audio/webm;codecs=opus', { picture: false })
        await open(page, only, 'talk.webm'); assert.equal(await page.locator('#open-box audio').count(), 1); assert.equal(await page.locator('#open-box video').count(), 0); assert.match(await page.innerText('#open-box'), /only hear this one here[^]*WebM, only the sound, /)
        for (const [bytes, name, kind] of [[latin('\0\0\0\x18ftypisom\0\0\0\0isommp42 and then nothing'), 'broken.mp4', 'MP4 movie'], [latin('\x1a\x45\xdf\xa3\x01\0\0\0\0\0\0\x1f\x42\x82\x84webm\0'), 'broken.webm', 'WebM movie'], [latin('RIFF\x04\0\0\0WAVE'), 'broken.wav', 'WAV sound'], [latin('ID3\x03\0\0\0\0\0\0'), 'broken.mp3', 'MP3 sound'], [latin('OggS\0\x02'), 'broken.ogg', 'OGG sound']]) {
            await open(page, bytes, name); assert.equal(await page.locator('#open-box :is(audio, video)').count(), 0, name); assert.match(await page.innerText('#got'), new RegExp(`${kind}, which your browser cannot play, ${bytes.length} B`)); assert.match(await page.innerText('#open-box'), /only when you know who sent it/); assert.ok(await page.isVisible('#save-file'))
        }
        // it breaks later, in the player: the page says so there
        await open(page, wav(), 'bell.wav'); await page.focus('#open-box audio'); await page.$eval('#open-box audio', x => x.dispatchEvent(new Event('error'))); assert.match(await page.innerText('.file-player [role=alert]'), /cannot play this/); assert.ok(await page.isVisible('#save-file'))
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a movie that lies: HTML with the name of a movie is only characters, and a picture stays a picture', async () => {
        const v = await visitor(), { page } = v
        for (const [name, said] of [['clip.mp4', 'a movie'], ['clip.MOV', 'a movie'], ['song.mp3', 'a sound']]) {
            await open(page, latin(EVIL), name); assert.equal(await page.$eval('#file-text', x => x.textContent), EVIL); assert.equal(await page.locator('#open-box :is(audio, video, img, script)').count(), 0); assert.equal(await page.evaluate(() => window.ran), undefined); assert.match(await page.innerText('#lies'), new RegExp(`\\.${name.split('.')[1].toLowerCase()}, but it is not ${said}\\.`))
            await open(page, GIF, name); assert.equal(await page.locator('img.file-picture').count(), 1); assert.match(await page.innerText('#lies'), new RegExp(`not ${said}`))
        }
        await open(page, wav(), 'boat.jpg'); assert.equal(await page.locator('#open-box audio').count(), 1); assert.match(await page.innerText('#lies'), /not a picture/)
        // a text that begins like a movie or a sound stays a text
        for (const words of ['abcdftypisom is a word', 'ID3 is a tag', 'RIFFabcdWAVE', 'OggS']) { await open(page, latin(words), 'note.txt'); assert.equal(await page.innerText('#file-text'), words) }
        await open(page, latin('\0\0\0\x18ftypheic\0\0\0\0'), 'IMG 1.jpg'); assert.match(await page.innerText('#got'), /HEIC picture/); assert.equal(await page.locator('#lies').count(), 0)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the player loads only when there is something to play', async () => {
        const v = await visitor(), { page } = v, loaded = () => v.sent.filter(r => /\/assets\/app\/player\.js/.test(r)).length
        await open(page, latin('words'), 'note.txt'); assert.equal(loaded(), 0); await open(page, wav(), 'bell.wav'); assert.equal(loaded(), 1); await v.context.close()
    })
}

if (part('back')) {
    test('as people really do it: Back of a phone comes to the list, also with a link that opens once; the shadows of a Mac are no pictures; old names of a Windows', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, two = [{ name: 'Beach/one.gif', data: GIF }, { name: 'Beach/two.gif', data: GIF }, { name: 'Beach/._one.gif', data: 'made-up' }, { name: 'Beach/._two.gif', data: 'made-up' }]
        await page.goto(origin + '/404.html'); const to = await link(zip(two), 'Beach.zip', { maxDownloads: 1 }); await page.goto(to); await page.click('#get', { timeout: WAIT })
        await page.waitForFunction(() => document.querySelectorAll('.zip-tile img').length === 2, null, { timeout: WAIT }); assert.equal(await page.locator('.zip-tile').count(), 2); assert.match(await page.innerText('#zip-helpers'), /^2 files that a program added/)
        const large = () => page.waitForSelector('#zip-one:not([hidden]) #zip-stage img', { timeout: WAIT }), small = () => page.waitForSelector('#zip-list:not([hidden])', { timeout: WAIT }), tile = n => page.locator('.zip-tile').nth(n)
        await tile(0).click(); await large(); await page.click('#zip-next'); await says(page, '#zip-place', /2 of 2/); await page.goBack(); await small(); assert.equal(page.url(), to); assert.ok(await tile(1).evaluate(b => b === document.activeElement))
        await tile(0).click(); await large(); await page.click('#zip-back'); await small(); await tile(1).click(); await large(); await page.keyboard.press('Escape'); await small()
        await page.goForward(); await small(); await tile(0).click(); await large(); await page.goBack(); await small()             // no step is left behind, and none is there twice
        await page.goBack(); await page.waitForURL('**/404.html')
        await open(page, zip([{ name: Buffer.from([0x53, 0xc6, 0x6f, 0x20, 0x4a, 0x6f, 0xc6, 0x6f, 0x2e, 0x74, 0x78, 0x74]), data: 'made-up', flags: 0 }]), 'old.zip'); assert.deepEqual((await listed(page)).map(([n]) => n), ['São João.txt'])
        assert.deepEqual(v.faults.filter(f => !/404/.test(f)), []); await v.context.close()
    })
}
if (part('zip')) {
    test('a zip is a list with its folders; a press shows one file as if it had come alone, and there is a way back; Save all saves the zip', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, noted = await noteBlobs(v), long = 'made-up words\n'.repeat(4000)
        const bytes = zip([{ name: 'read me.txt', data: 'Hello Maren' }, { name: 'Plans/', data: '' }, { name: 'Plans/list.txt', data: long, deflate: true }, { name: 'Plans/Boat/bell.wav', data: wav(), deflate: true }, { name: 'Plans/Boat/dot.gif', data: GIF }, { name: 'page.html', data: EVIL }, { name: 'inner.zip', data: zip([{ name: 'x.txt', data: 'x' }]) }, { name: 'letter.docx', data: 'PK\x03\x04' }, { name: 'none.txt' }], { comment: 'made up' })
        await open(page, bytes, 'plans.zip'); assert.match(await page.innerText('#got'), /plans\.zip\s+ZIP file with 8 files, /); assert.equal(await page.innerText('#save-file'), 'Save all'); assert.equal(await page.evaluate(() => document.activeElement.id), 'link-title')
        assert.deepEqual(await listed(page), [['inner.zip', `${zip([{ name: 'x.txt', data: 'x' }]).length} B`], ['letter.docx', '4 B'], ['none.txt', '0 B'], ['page.html', `${EVIL.length} B`], ['read me.txt', '11 B'], ['list.txt', '54.7 KB'], ['bell.wav', '7.9 KB'], ['dot.gif', '43 B']])
        assert.deepEqual(await page.locator('.zip summary').allInnerTexts(), ['Plans 3 files', 'Boat 2 files'])
        const show = async name => { await press(page, name); assert.equal(await page.evaluate(() => document.activeElement.id), 'zip-name', name); assert.ok(await page.isHidden('#zip-list')); assert.ok(await page.isHidden('#save-file')); return page.innerText('#zip-stage') }
        const back = async (name, how = () => page.click('#zip-back')) => { await how(); await filesAgain(page); assert.ok(await page.isVisible('#save-file')); assert.equal(await page.evaluate(() => document.activeElement.querySelector('strong').textContent), name); assert.equal(await page.locator('#zip-stage > *').count(), 0) }
        assert.match(await show('read me.txt'), /Hello Maren[^]*The sender wrote this text[^]*Text, 11 B/); await back('read me.txt'); assert.match(await show('list.txt'), /made-up words[^]*only the beginning/); assert.equal(await page.innerText('#zip-name'), 'Plans/list.txt')
        const got = await saved(page, () => page.click('#zip-save')); assert.equal(got.name, 'list.txt'); assert.equal(got.body.toString(), long); await says(page, '#zip-says', /^Saved as list\.txt/); await back('list.txt', () => page.keyboard.press('Escape'))
        await show('bell.wav'); assert.equal(await page.locator('#zip-stage audio').count(), 1); const sound = await page.$eval('#zip-stage audio', x => { window.kept = x; return x.src }); assert.deepEqual(await held(page, [sound]), ['there']); await back('bell.wav'); assert.deepEqual([await page.evaluate(() => window.kept.paused), ...await held(page, [sound])], [true, 'gone'])
        v.faults.length = 0; await show('dot.gif'); assert.equal(await page.locator('#zip-stage img.file-picture').count(), 1); await back('dot.gif')
        await show('page.html'); assert.equal(await page.$eval('#file-text', x => x.textContent), EVIL); assert.equal(await page.evaluate(() => window.ran), undefined); await back('page.html')
        assert.match(await show('inner.zip'), /ZIP file, [^]*We do not show this kind here/); assert.equal(await page.locator('.zip').count(), 1); assert.equal(await page.locator('.zip-files').count(), 3, 'a zip in a zip is no second list'); await back('inner.zip')
        assert.match(await show('letter.docx'), /Word document/); await back('letter.docx'); assert.match(await show('none.txt'), /Empty file/); await back('none.txt')
        const all = await saved(page, () => page.click('#save-file')); assert.equal(all.name, 'plans.zip'); assert.ok(all.body.equals(bytes)); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a zip from Python, also with old names, and one with thousands of files', async () => {
        const v = await visitor(), { page } = v, made = python(`import io, sys, zipfile
b = io.BytesIO()
with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('Übersicht/straße.txt', 'hello ' * 500)
    z.writestr('日本/海.txt', 'sea', zipfile.ZIP_STORED)
    z.writestr('bz.txt', 'other way', zipfile.ZIP_BZIP2)
sys.stdout.buffer.write(b.getvalue())`)
        await open(page, made, 'python.zip'); assert.deepEqual((await listed(page)).map(x => x[0]).sort(), ['bz.txt', 'straße.txt', '海.txt'].sort()); await press(page, 'straße.txt'); assert.equal(await page.innerText('#zip-name'), 'Übersicht/straße.txt'); assert.match(await page.innerText('#file-text'), /^hello hello/); await page.click('#zip-back')
        await press(page, 'bz.txt'); assert.match(await page.innerText('#zip-why'), /packed in a way that this page does not open/); assert.equal(await page.locator('#zip-save').count(), 0)
        await open(page, zip([{ name: latin('M\x81nchen.txt'), data: 'old', flags: 0 }, { name: 'é.txt', data: 'new', flags: 0 }]), 'old.zip'); assert.deepEqual((await listed(page)).map(x => x[0]), ['é.txt', 'München.txt'])
        await open(page, zip(Array.from({ length: 2300 }, (_, i) => ({ name: `Day ${i % 50}/${i}.txt`, data: String(i) }))), 'many.zip'); assert.match(await page.innerText('#got'), /ZIP file with 2,300 files/); assert.equal((await listed(page)).length, 2000); assert.match(await page.innerText('#zip-list'), /And 300 more\. Save all/); assert.equal(await page.locator('.zip details[open]').count(), 1); assert.deepEqual((await page.locator('.zip summary strong').allInnerTexts()).slice(0, 3), ['Day 0', 'Day 1', 'Day 2'])
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the previews that the original Send adds, and what a Mac or Windows leaves behind, are counted and not listed', async () => {
        const v = await visitor(), { page } = v, added = folder => [{ name: `${folder}/_manifest.json`, data: '{"version":1}' }, { name: `${folder}/thumbnails/file-001.thumb.jpg`, data: GIF }]
        for (const folder of ['_gallery.1d6b94eb07927c1d', '__gallery__1d6b94eb']) { await open(page, zip([{ name: 'Beach/one.txt', data: '1' }, { name: 'Beach/two.gif', data: GIF }, ...added(folder), { name: '__MACOSX/Beach/._one.txt', data: 'x' }, { name: 'Beach/.DS_Store', data: 'x' }]), 'beach.zip')
            assert.match(await page.innerText('#got'), /ZIP file with 2 files/); assert.equal(await page.innerText('#zip-how'), 'Press a file to see it, or save them all.'); assert.equal(await tiles(page).count(), 2); await page.click('#zip-other'); assert.deepEqual((await listed(page)).map(x => x[0]), ['one.txt', 'two.gif']); assert.equal(await page.innerText('#zip-helpers'), '4 files that a program added by itself are not shown. Save all has them.') }
        // a folder that only looks like it, and a zip with nothing else, are listed
        await open(page, zip([{ name: '_gallery.my best/a.txt', data: 'a' }, { name: 'my_gallery.1d6b/b.txt', data: 'b' }]), 'other.zip'); assert.deepEqual((await listed(page)).map(x => x[0]), ['a.txt', 'b.txt']); assert.equal(await page.locator('#zip-helpers').count(), 0)
        await open(page, zip(added('_gallery.1d6b94eb07927c1d')), 'only.zip'); assert.match(await page.innerText('#got'), /with 2 files/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the list is a tree of folders (#467, step 3): a folder inside the one that holds it, with the files below it counted; a made-up deep path stays shallow; a link from one Markdown file to another opens it', async () => {
        const v = await visitor(), { page } = v
        await open(page, zip([{ name: 'top.txt', data: 't' }, { name: 'Trip/README.md', data: '# Trip\n\nSee [day two](Day%202/c.txt) and [the notes](Day%201/notes/b.md).' }, { name: 'Trip/Day 1/a.txt', data: 'a' }, { name: 'Trip/Day 1/notes/b.md', data: '## Notes\n\nBack to [the start](../../README.md).' }, { name: 'Trip/Day 2/c.txt', data: 'c' }]), 'trip.zip')
        const tree = await page.evaluate(() => { const walk = el => [...el.children].flatMap(c => c.tagName === 'DETAILS' ? [{ [c.querySelector(':scope > summary').innerText]: walk(c) }] : c.tagName === 'UL' ? [...c.querySelectorAll(':scope > li strong')].map(s => s.textContent) : []); return walk(document.querySelector('#zip-files')) })
        assert.deepEqual(tree, ['top.txt', { 'Trip 4 files': ['README.md', { 'Day 1 2 files': ['a.txt', { 'notes 1 file': ['b.md'] }] }, { 'Day 2 1 file': ['c.txt'] }] }])
        await press(page, 'README.md'); await page.waitForSelector('#file-markdown .md-inside', { timeout: WAIT }); await page.locator('#file-markdown .md-inside').first().click(); await page.waitForFunction(() => document.querySelector('#zip-name')?.textContent === 'Trip/Day 2/c.txt', null, { timeout: WAIT })
        await page.keyboard.press('Escape'); await press(page, 'b.md'); await page.waitForSelector('#file-markdown h3', { timeout: WAIT }); assert.match(await page.innerText('#file-markdown'), /Back to the start/); assert.equal(await page.locator('#file-markdown .md-inside').count(), 0, '"../../README.md" climbs: it stays text, as markdown.js says')
        await open(page, zip([{ name: 'a/'.repeat(300) + 'deep.txt', data: 'd' }, { name: 'b.txt', data: 'b' }]), 'deep.zip'); assert.ok(await page.evaluate(() => { let most = 0; for (const d of document.querySelectorAll('#zip-files details')) { let n = 0; for (let e = d; e; e = e.parentElement?.closest('details')) n++; most = Math.max(most, n) } return most }) <= 7, 'at most seven folders deep')
        await look(page, 'zip-tree'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('names that go up, turn round or are there twice', async () => {
        const v = await visitor(), { page } = v, deep = 'a/'.repeat(300) + 'deep.txt', wide = 'w'.repeat(5000) + '.txt'
        await open(page, zip(['../../etc/passwd', '/root/x.txt', '..\\..\\windows\\y.txt', 'photo\u202egpj.exe', 'same.txt', 'same.txt', 'SAME.txt', 'same (2).txt', '..', '\u0007', deep, wide].map((name, i) => ({ name, data: `file ${i}` }))), 'names.zip')
        const names = (await listed(page)).map(x => x[0]); for (const name of ['passwd', 'x.txt', 'y.txt', 'photogpj.exe', 'same.txt', 'same (2).txt', 'SAME (3).txt', 'same (2) (2).txt', 'file without a name', 'file without a name (2)', 'deep.txt']) assert.ok(names.includes(name), `${name}: ${names}`)
        assert.ok(names.every(n => [...n].length <= 200 && !/[\p{Cc}\u202a-\u202e/\\]/u.test(n))); assert.deepEqual((await page.locator('.zip summary strong').allInnerTexts()).map(x => x.length).sort((a, b) => a - b), [1, 1, 1, 1, 1, 1, 3, 4, 7, 53], 'a tree: six levels of the deep path, then the rest of it as one folder')
        await press(page, 'same (2).txt'); assert.equal(await page.innerText('#file-text'), 'file 5'); assert.equal((await saved(page, () => page.click('#zip-save'))).name, 'same (2).txt'); await page.click('#zip-back'); await press(page, 'passwd'); assert.match((await saved(page, () => page.click('#zip-save'))).name, /^passwd(\.txt)?$/)          // Chromium adds the ending of a text by itself
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a damaged check, an encrypted file, a second name, a wrong size or place: said, and not shown', async () => {
        const v = await visitor(), { page } = v, text = 'made-up words', bad = [['crc.txt', { crc: 1 }], ['short.txt', { size: 5 }], ['long.txt', { size: 500 }], ['deflated.txt', { deflate: true, size: 5 }], ['junk.txt', { method: 8, raw: latin('\xff\xff\xff\xff'), size: 13 }], ['two.txt', { inside: 'one.txt' }], ['far.txt', { from: 4_000_000 }], ['here.txt', { from: 3 }]]
        await open(page, zip([...bad.map(([name, set]) => ({ name, data: text, ...set })), { name: 'password.txt', data: text, flags: 0x801 }, { name: 'aes.txt', data: text, method: 99, flags: 0x801 }, { name: 'huge.txt', data: text, deflate: true, size: 500 * 1024 * 1024 }, { name: 'good.txt', data: text, deflate: true }]), 'bad.zip')
        assert.deepEqual((await listed(page)).filter(x => /[a-z]{5}/.test(x[1])), [['aes.txt', 'encrypted'], ['huge.txt', 'too large to open here'], ['password.txt', 'encrypted']])
        for (const [name, why] of [...bad.map(([name]) => [name, /It is damaged, or the zip does not tell the truth/]), ['password.txt', /encrypted with a password of its own/], ['aes.txt', /encrypted/], ['huge.txt', /larger than 100 MB/]]) { await press(page, name); assert.match(await page.innerText('#zip-why'), why, name); assert.equal(await page.locator('#zip-stage > *').count(), 1); assert.equal(await page.evaluate(() => document.activeElement.id), 'zip-name'); await page.click('#zip-back') }
        await press(page, 'good.txt'); assert.equal(await page.innerText('#file-text'), text)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a zip that is none, a broken one, zip64, a part of one; the reader loads only for a zip', async () => {
        const v = await visitor(), { page } = v, one = [{ name: 'a.txt', data: 'a' }], loaded = () => v.sent.filter(r => /\/assets\/app\/zip(-look)?\.js/.test(r)).length
        await open(page, GIF, 'photos.zip'); assert.equal(await page.locator('img.file-picture').count(), 1); assert.match(await page.innerText('#lies'), /ends in \.zip, but it is not a zip/); await open(page, latin(EVIL), 'photos.zip'); assert.equal(await page.$eval('#file-text', x => x.textContent), EVIL); assert.equal(await page.locator('#lies').count(), 1)
        for (const name of ['report.docx', 'book.epub', 'game.jar']) { await open(page, zip(one), name); assert.equal(await page.locator('.zip').count(), 0); assert.match(await page.innerText('#got'), /Word document|E-book|Java program/); assert.equal(await page.innerText('#save-file'), 'Save the file') }
        assert.equal(loaded(), 0)
        for (const [bytes, kind] of [[latin('PK\x03\x04 and nothing more'), 'ZIP file, damaged'], [zip(one).subarray(0, -5), 'ZIP file, damaged'], [zip(one, { count: 9 }), 'ZIP file, damaged'], [zip(one, { tail: e => e.writeUInt32LE(9e6, 16) }), 'ZIP file, damaged'], [zip(one, { tail: e => e.writeUInt32LE(0xffffffff, 16) }), 'ZIP file, too large to open here'], [zip(one, { tail: e => e.writeUInt16LE(3, 4) }), 'ZIP file, only one part of it'], [zip([]), 'ZIP file with nothing in it']]) {
            await open(page, bytes, 'x.zip'); assert.equal(await page.locator('.zip').count(), 0); assert.ok((await page.innerText('#got')).includes(kind + ','), kind); assert.ok(await page.isVisible('#save-file')) }
        await open(page, zip(one), 'boat.jpg'); assert.deepEqual(await listed(page), [['a.txt', '1 B']]); assert.match(await page.innerText('#lies'), /not a picture/); assert.equal(loaded() > 0, true)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
}

if (part('bomb')) test('a small zip that opens to very much is cut off, and does not fill the memory', async () => {
    const MB = 1024 * 1024, zeros = deflateRawSync(Buffer.alloc(400 * MB), { level: 9 }), v = await visitor(), { page } = v; assert.ok(zeros.length < 0.5 * MB, 'a few hundred KB')
    // one says that it is small, one that it is as large as may be, and one tells the truth
    const bytes = zip([{ name: 'small.txt', raw: zeros, method: 8, size: 10 }, { name: 'most.txt', raw: zeros, method: 8, size: 100 * MB }, { name: 'true.txt', raw: zeros, method: 8, size: 400 * MB }]); await open(page, bytes, 'bomb.zip')
    // what the browser gave out in all, counted where it comes out
    await page.evaluate(() => { window.out = 0; const read = ReadableStreamDefaultReader.prototype.read; ReadableStreamDefaultReader.prototype.read = async function () { const r = await read.call(this); window.out += r.value?.length ?? 0; return r } })
    for (const [name, most, why] of [['small.txt', 9 * MB, /does not tell the truth/], ['most.txt', 109 * MB, /does not tell the truth/], ['true.txt', 0, /larger than 100 MB/]]) {
        await page.evaluate(() => { window.out = 0 }); await press(page, name); assert.match(await page.innerText('#zip-why'), why); const out = await page.evaluate(() => window.out); assert.ok(out <= most, `${name}: ${out} bytes came out`); await page.click('#zip-back')
    }
    const pieces = await page.evaluate(async b64 => {          // and the largest piece that comes at once: that is what stands in the memory beside the buffer
        const { readZip, unpack } = await import('/assets/app/zip.js'), bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), [small] = readZip(bytes).files, sizes = [], native = DecompressionStream
        window.DecompressionStream = class { constructor(k) { const d = new native(k); this.writable = d.writable; this.readable = d.readable.pipeThrough(new TransformStream({ transform(x, to) { sizes.push(x.length); to.enqueue(x) } }, undefined, { highWaterMark: 0 })) } }
        const code = await unpack(bytes, small).catch(e => e.code); window.DecompressionStream = native; return { code, largest: Math.max(...sizes), sum: sizes.reduce((a, b) => a + b, 0) }
    }, bytes.toString('base64'))
    assert.equal(pieces.code, 'damaged'); assert.ok(pieces.sum < 20 * MB, `${pieces.sum} bytes were made before it stopped`)
    assert.ok(await page.isVisible('#save-file')); assert.deepEqual(v.faults, []); await v.context.close()
})

/** Made-up photos: a sea, a sun and a boat, each in other colours. */
async function photos(page, n, type = 'image/jpeg', wide = 1200, high = 800) {
    await go(page, '/404.html'); const all = await page.evaluate(([n, type, W, H]) => Array.from({ length: n }, (_, i) => {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), hue = (200 + i * 47) % 360, sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, `hsl(${hue} 60% 38%)`); sky.addColorStop(1, `hsl(${(hue + 50) % 360} 80% 78%)`); x.fillStyle = sky; x.fillRect(0, 0, W, H)
        x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(W * (.25 + .5 * (i % 3) / 2), H * .32, H * .09, 0, 7); x.fill()
        for (let k = 0; k < 3; k++) { x.fillStyle = `hsl(${hue} 55% ${34 - k * 8}%)`; x.beginPath(); x.moveTo(0, H); for (let p = 0; p <= W; p += 10) x.lineTo(p, H * (.62 + k * .12) + H * .03 * Math.sin(p / (W * .08) + i + k * 2)); x.lineTo(W, H); x.fill() }
        const b = W * (.3 + .08 * (i % 6)), w = H * .74; x.fillStyle = '#5b2f1c'; x.beginPath(); x.moveTo(b - W * .09, w); x.lineTo(b + W * .09, w); x.lineTo(b + W * .06, w + H * .06); x.lineTo(b - W * .06, w + H * .06); x.fill(); x.fillStyle = '#fff8ec'; x.beginPath(); x.moveTo(b, w - H * .01); x.lineTo(b, w - H * .3); x.lineTo(b + W * .08, w - H * .01); x.fill()
        return c.toDataURL(type, .85).split(',')[1] }), [n, type, wide, high]); return all.map(b => Buffer.from(b, 'base64'))
}
const tiles = page => page.locator('.zip-tile')
if (part('gallery')) {
    test('arrow keys read a wide table and do not change the file, at its edges too; from the heading they go to the next card (#470)', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, cells = [Array.from({ length: 24 }, (_, i) => `Station${i + 1}`), Array.from({ length: 24 }, () => 'Low')], rows = by => cells.map(r => r.join(by)).join('\n')
        await open(page, zip([{ name: 'a.csv', data: rows(',') }, { name: 'b.tsv', data: rows('\t') }, { name: 'c.md', data: `| ${cells[0].join(' | ')} |\n|${'---|'.repeat(24)}\n| ${cells[1].join(' | ')} |\n` }, { name: 'd.txt', data: 'words' }]), 'tide.zip')
        const name = () => page.innerText('#zip-name'), left = () => page.$eval('#zip-stage .md-table-wrap', e => e.scrollLeft); if (await page.isHidden('#zip-pictures')) await page.click('#zip-other')
        for (const file of ['a.csv', 'b.tsv', 'c.md']) {
            await page.click(`.zip-tile[aria-label="${file}"]`); await page.waitForSelector('#zip-stage .md-table-wrap', { timeout: WAIT }); await page.focus('#zip-stage .md-table-wrap')
            await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight'); await page.waitForFunction(() => document.querySelector('#zip-stage .md-table-wrap').scrollLeft > 20, null, { timeout: WAIT }); assert.equal(await name(), file)
            await page.$eval('#zip-stage .md-table-wrap', e => { e.scrollLeft = 1e6 }); const end = await left(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); assert.equal(await name(), file, 'at the right edge'); assert.equal(await left(), end)
            await page.focus('#zip-name'); await page.keyboard.press('ArrowRight'); await page.waitForFunction(was => document.querySelector('#zip-name').textContent !== was, file, { timeout: WAIT }); await page.click('#zip-back'); await page.waitForSelector('#zip-list:not([hidden])', { timeout: WAIT })
        }
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('two files with the same name show the folder that tells them apart, to the eye and in the name of the card; a name of its own stays short (#471)', async () => {
        const v = await visitor({ viewport: { width: 320, height: 800 } }), { page } = v, deep = 'made-up-folder-with-a-long-name/'.repeat(5)
        await open(page, zip([['Tides.csv', 'top'], ['East/Tides.csv', 'east'], ['West/Tides.csv', 'west'], ['North/May/Plan.txt', 'n'], ['South/May/Plan.txt', 's'], ['May/Plan.txt', 'm'], [`${deep}x/One.txt`, '1'], [`${deep}y/One.txt`, '2'], ['East/Alone.txt', 'a']].map(([name, data]) => ({ name, data }))), 'tides.zip')
        if (await page.isHidden('#zip-pictures')) await page.click('#zip-other')
        await tiles(page).first().waitFor({ timeout: WAIT })
        const cards = await tiles(page).evaluateAll(all => all.map(b => [b.querySelector('.zip-card-name').textContent, b.querySelector('.zip-card-place')?.textContent ?? null, b.getAttribute('aria-label')])), of = n => cards.filter(c => c[0] === n).map(c => c[1]).sort()
        assert.deepEqual(of('Tides.csv'), ['East', 'Not in a folder', 'West']); assert.deepEqual(of('Plan.txt'), ['May', 'North / May', 'South / May']); assert.deepEqual(of('One.txt'), ['x', 'y']); assert.deepEqual(of('Alone.txt'), [null])
        assert.equal(new Set(cards.map(c => c[2])).size, cards.length, 'every card has a name of its own'); assert.ok(cards.some(c => c[2] === 'Tides.csv, East')); assert.ok(cards.some(c => c[2] === 'Alone.txt'))
        assert.deepEqual(await page.evaluate(async () => { const { gallery } = await import('/assets/app/gallery.js'), g = gallery(['a', 'b'].map(x => ({ name: 'n.txt', folder: `${x}${'/long'.repeat(300)}`, size: 1 })), async () => new Uint8Array(1), () => {}), all = g.buttons.map(b => b.querySelector('.zip-card-place').textContent); g.close(); return [all.map(x => x.length), all[0] === all[1]] }), [[80, 80], false], 'a very long folder is cut in the middle')
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll')
        await page.click('.zip-tile[aria-label="Tides.csv, West"]'); await page.waitForSelector('#zip-one:not([hidden])', { timeout: WAIT }); assert.equal(await page.innerText('#zip-name'), 'West/Tides.csv'); await page.click('#zip-back'); await page.waitForSelector('#zip-list:not([hidden])', { timeout: WAIT }); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Tides.csv, West')
        const ms = await page.evaluate(async () => { const { placesOf } = await import('/assets/app/gallery.js'), files = Array.from({ length: 2000 }, (_, i) => ({ name: 'a.txt', folder: `${'x/'.repeat(500)}${i}/${'y/'.repeat(500)}z` })), t = performance.now(), n = placesOf(files).size; return n === 2000 ? performance.now() - t : -1 }); assert.ok(ms >= 0 && ms < 2000, `${ms} ms`)
        await look(page, 'gallery-same-names'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the gallery comes first when half of the files are pictures: a card for every file; one press opens it, and buttons, arrow keys and a finger go on through all of them', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 }, hasTouch: true }), { page } = v, noted = await noteBlobs(v), all = await photos(page, 5), bytes = zip([...all.map((data, i) => ({ name: `Beach/${[10, 2, 1, 3, 4][i]}.jpg`, data })), { name: 'read me.txt', data: 'words' }, { name: 'Beach/liar.png', data: EVIL }, { name: 'Beach/broken.jpg', data: all[0], crc: 1 }]); await open(page, bytes, 'beach.zip')
        assert.deepEqual(await tiles(page).evaluateAll(all => all.map(b => b.getAttribute('aria-label'))), ['read me.txt', '1.jpg', '2.jpg', '3.jpg', '4.jpg', '10.jpg', 'broken.jpg', 'liar.png']); assert.ok(await page.isHidden('#zip-files')); assert.equal(await page.innerText('#zip-other'), 'See the list')
        await page.waitForFunction(() => document.querySelectorAll('.zip-tile img').length === 5 && document.querySelector('.zip-words')?.textContent === 'words', null, { timeout: WAIT }); assert.equal(await page.locator('.zip-card:not(.zip-card--picture):not(.zip-card--words) .zip-sign').allInnerTexts().then(x => x.join()), 'JPG,PNG', 'a damaged one and a liar keep their sign'); assert.equal(await page.evaluate(() => window.ran), undefined)
        assert.ok(await page.$$eval('.zip-tile img', all => all.every(i => i.src.startsWith('blob:') && i.naturalWidth === 320 && i.naturalHeight === 320)))
        const large = async n => { await page.waitForFunction(n => document.querySelector('#zip-name').textContent === `Beach/${n}`, n, { timeout: WAIT }); return page.$eval('#zip-stage img.file-picture', i => [i.naturalWidth, i.alt]) }, focus = () => page.evaluate(() => document.activeElement.id)
        await tiles(page).nth(2).focus(); await page.keyboard.press('Enter'); assert.deepEqual(await large('2.jpg'), [1200, 'The picture 2.jpg']); assert.equal(await focus(), 'zip-name'); assert.equal(await page.textContent('#zip-place'), '2.jpg, file 3 of 8')
        const first = await page.$eval('#zip-stage img', i => i.src); assert.deepEqual(await held(page, [first]), ['there']); await page.keyboard.press('ArrowRight'); await large('3.jpg'); assert.deepEqual(await held(page, [first]), ['gone']); await page.keyboard.press('ArrowLeft'); await large('2.jpg'); await page.focus('#zip-next'); await page.keyboard.press('Enter'); await large('3.jpg'); assert.equal(await focus(), 'zip-next'); await page.click('#zip-before'); await large('2.jpg')
        await page.click('#zip-next'); await page.click('#zip-next'); await page.click('#zip-next'); await large('10.jpg')          // faster than the pictures come: none is counted twice or left out
        const swipe = (dx, dy = 0) => page.evaluate(([dx, dy]) => { const at = document.querySelector('#zip-stage img, #zip-stage pre'), to = (type, x, y) => { const t = new Touch({ identifier: 1, target: at, clientX: x, clientY: y }); at.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t] })) }; to('touchstart', 200, 300); to('touchend', 200 + dx, 300 + dy) }, [dx, dy])
        await swipe(90); await large('4.jpg'); await swipe(-90); await large('10.jpg'); await swipe(-20); await swipe(-60, 90); await page.waitForTimeout(300); await large('10.jpg')
        assert.ok((await saved(page, () => page.click('#zip-save'))).body.equals(all[0])); await page.keyboard.press('ArrowRight'); await page.waitForSelector('#zip-why', { timeout: WAIT }); assert.match(await page.innerText('#zip-why'), /damaged/); await page.keyboard.press('ArrowRight'); await page.waitForSelector('#file-text', { timeout: WAIT }); assert.match(await page.innerText('#zip-lies'), /not a picture/); await page.click('#zip-next'); await page.waitForFunction(() => document.querySelector('#zip-name').textContent === 'read me.txt', null, { timeout: WAIT }); await page.click('#zip-next'); await large('1.jpg')
        await page.keyboard.press('Escape'); await filesAgain(page); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), '1.jpg'); assert.equal(await page.innerText('#save-file'), 'Save all'); assert.ok((await saved(page, () => page.click('#save-file'))).body.equals(bytes))
        await page.focus('#zip-other'); await page.keyboard.press('Enter'); assert.ok(await page.isVisible('#zip-files')); assert.equal((await listed(page)).length, 8); assert.equal(await focus(), 'zip-other'); await press(page, '1.jpg'); assert.ok(await page.isHidden('.zip-around')); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200); await large('1.jpg'); assert.equal(await page.getAttribute('#zip-back', 'aria-label'), 'Back to the list')
        const small = await page.$$eval('.zip-tile img', all => all.map(i => i.src)); assert.deepEqual(await held(page, small), Array(5).fill('there')); v.faults.length = 0; await page.evaluate(() => { location.hash = '#aaaaaaaaaaaa' }); await page.waitForSelector('#key', { state: 'attached' }); assert.deepEqual(await held(page, small), Array(5).fill('gone'))
        await v.context.close()
    })
    test('with fewer pictures the list comes first, and nothing is unpacked for a card until somebody asks for the gallery', async () => {
        const v = await visitor(), { page } = v, [one] = await photos(page, 1), loaded = () => v.sent.filter(r => /\/gallery\.js/.test(r)).length
        await open(page, zip([{ name: 'a.txt', data: 'a' }, { name: 'b.txt', data: 'b' }]), 'texts.zip'); assert.equal(await page.innerText('#zip-other'), 'See the gallery'); assert.equal(loaded(), 0); await open(page, zip([{ name: 'a.txt', data: 'a' }, { name: 'b.txt', data: 'b' }, { name: 'c.jpg', data: one }]), 'mixed.zip')
        assert.ok(await page.isVisible('#zip-files')); assert.equal(await page.innerText('#zip-other'), 'See the gallery'); assert.equal(loaded(), 0); await page.click('#zip-other'); await page.waitForSelector('.zip-tile img', { timeout: WAIT }); assert.equal(loaded(), 1); assert.deepEqual(await page.locator('.zip-words').allInnerTexts(), ['a', 'b']); await tiles(page).nth(2).click(); await page.waitForSelector('#zip-stage img'); assert.equal(await page.textContent('#zip-place'), 'c.jpg, file 3 of 3')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a card for every kind (#467): a small picture, the first words of a text or a Markdown file, a sign with the ending for the rest; a trap keeps its sign and is never unpacked; no mark turns a name round', async () => {
        const v = await visitor({ viewport: { width: 820, height: 1000 } }), { page } = v, [one] = await photos(page, 1)
        await open(page, zip([{ name: 'Trip/a.jpg', data: one }, { name: 'Trip/notes.md', data: '# Made-up trip\n\n- **Walk** to the *made-up* hill\n> and back' }, { name: 'Trip/plan.txt', data: 'Day one: rest.' }, { name: 'Trip/b.jpg', data: one }, { name: 'Trip/report.pdf', data: '%PDF-1.4 made up' },
            { name: 'Trip/film.mov', data: 'made up' }, { name: 'Trip/locked.txt', data: 'secret words', flags: 0x801 }, { name: 'Trip/binary.txt', data: Buffer.from([0, 1, 2, 3, 0xff, 0xfe]) }, { name: 'Trip/invoice\u202Efdp.exe', data: 'MZ' }, { name: 'Trip/c.jpg', data: one }]), 'trip.zip')
        await page.click('#zip-other'); await page.waitForFunction(() => document.querySelectorAll('.zip-card img').length === 3 && document.querySelectorAll('.zip-words').length === 2, null, { timeout: WAIT }); await page.waitForTimeout(300)
        const cards = await page.$$eval('.zip-card', all => all.map(c => [c.getAttribute('aria-label'), c.querySelector('img') ? 'picture' : c.querySelector('.zip-words')?.textContent ?? c.querySelector('.zip-sign').textContent, c.querySelector('.zip-card-size').textContent]))
        const of = name => cards.find(c => c[0] === name)
        assert.equal(of('notes.md')[1], 'Made-up trip Walk to the made-up hill and back'); assert.equal(of('plan.txt')[1], 'Day one: rest.'); assert.equal(of('a.jpg')[1], 'picture')
        assert.deepEqual([of('report.pdf')[1], of('film.mov')[1], of('binary.txt')[1]], ['PDF', 'MOV', 'TXT'], 'a sign: the bytes of a text that is not one give no words'); assert.deepEqual(of('locked.txt').slice(1), ['TXT', 'encrypted'], 'a trap: its sign, and why')
        assert.ok(of('invoicefdp.exe'), 'the mark that turns text round is gone'); assert.equal(await page.locator('.zip-card').evaluateAll(all => all.some(c => /[\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/.test(c.textContent + c.getAttribute('aria-label')))), false)
        assert.match(of('a.jpg')[2], /KB$/); assert.equal(await page.evaluate(() => document.title.includes('\u202E')), false); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a README.md at the top is offered first, "Read this first", and does not open by itself; the choice of list or gallery stays on the page and nowhere else', async () => {
        const v = await visitor(), { page } = v, [one] = await photos(page, 1)
        await open(page, zip([{ name: 'Trip/README.md', data: '# Read me\n\nMade up.' }, { name: 'Trip/a.jpg', data: one }, { name: 'Trip/b.jpg', data: one }, { name: 'Trip/c.jpg', data: one }]), 'trip.zip')
        assert.ok(await page.isHidden('#zip-one'), 'nothing opens by itself'); assert.equal(await page.innerText('#zip-readme'), 'Read this first: README.md'); await page.click('#zip-readme'); await page.waitForSelector('#file-markdown h2', { timeout: WAIT }); assert.equal(await page.innerText('#file-markdown h2'), 'Read me')
        await page.keyboard.press('Escape'); await filesAgain(page); assert.equal(await page.evaluate(() => document.activeElement.id), 'zip-readme')
        assert.ok(await page.isVisible('#zip-pictures')); await page.click('#zip-other'); assert.ok(await page.isVisible('#zip-files')); await press(page, 'a.jpg'); await page.keyboard.press('Escape'); await filesAgain(page); assert.ok(await page.isVisible('#zip-files'), 'the list stays chosen')
        assert.deepEqual(await page.evaluate(() => [Object.keys(localStorage).filter(k => /zip|gallery|list/i.test(k)), Object.keys(sessionStorage).filter(k => /zip|gallery|list/i.test(k))]), [[], []], 'remembered only on the page')
        await open(page, zip([{ name: 'deep/down/README.md', data: '# no' }, { name: 'a.txt', data: 'a' }]), 'not-top.zip'); assert.equal(await page.locator('#zip-readme').count(), 0, 'only at the top'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    for (const width of [320, 390, 820, 1180]) test(`the gallery at ${width} px: no sideways scroll, the keyboard goes from card to card and opens one, axe clean`, async () => {
        const v = await visitor({ viewport: { width, height: 900 } }), { page } = v, [one] = await photos(page, 1)
        await open(page, zip([{ name: 'Trip/README.md', data: '# Read me' }, { name: 'Trip/a.jpg', data: one }, { name: 'Trip/b.jpg', data: one }, { name: 'Trip/' + 'a-very-long-name-'.repeat(8) + '.txt', data: 'words '.repeat(80) }, { name: 'Trip/report.pdf', data: '%PDF-1.4 made up' }]), 'trip.zip')
        await page.click('#zip-other'); await page.waitForFunction(() => document.querySelectorAll('.zip-card img').length === 2 && document.querySelectorAll('.zip-words').length === 2, null, { timeout: WAIT })
        await look(page, `gallery-${width}`); await page.locator('.zip-card').first().focus(); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'a.jpg')
        await page.keyboard.press('Enter'); await page.waitForSelector('#zip-stage img', { timeout: WAIT }); await look(page, `gallery-one-${width}`); await page.keyboard.press('Escape'); await filesAgain(page); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'a.jpg'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('of many pictures only those near the screen are made, one after another; a very large one is not', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, few = await photos(page, 4, 'image/jpeg', 300, 200), huge = Buffer.alloc(33); Buffer.from('\x89PNG\r\n\x1a\n\0\0\0\rIHDR', 'latin1').copy(huge); huge.writeUInt32BE(30000, 16); huge.writeUInt32BE(30000, 20); huge[24] = 8; huge[25] = 2; huge.writeUInt32BE(crc32(huge.subarray(12, 29)), 29)
        await v.context.addInitScript(() => { window.most = 0; const native = URL.createObjectURL, back = URL.revokeObjectURL, mine = new Set(); URL.createObjectURL = b => { const u = native.call(URL, b); if (b.type === 'image/jpeg') { mine.add(u); window.most = Math.max(window.most, mine.size) } return u }; URL.revokeObjectURL = u => { mine.delete(u); back.call(URL, u) } })
        await open(page, zip([{ name: '000.png', data: huge }, ...Array.from({ length: 400 }, (_, i) => ({ name: `${i + 1}.jpg`, data: few[i % 4] }))]), 'many.zip'); await page.waitForFunction(() => document.querySelectorAll('.zip-tile img').length > 5, null, { timeout: WAIT }); await page.waitForTimeout(1000)
        const made = await page.locator('.zip-tile img').count(); assert.ok(made < 80, `${made} were made`); assert.equal(await tiles(page).first().locator('img').count(), 0, 'a very large one keeps its sign'); assert.equal(await page.evaluate(() => window.most), 1, 'one large picture at a time')
        await tiles(page).nth(390).scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelectorAll('.zip-tile')[390].querySelector('img'), null, { timeout: WAIT }); assert.ok(await page.locator('.zip-tile img').count() < 200)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
}

/** Writes a zip with our own code, in the browser. files: { path: a string or base64 of bytes }. */
const write = (page, files) => page.evaluate(async files => {
    const { writeZip } = await import('/assets/app/zip.js'), told = [], list = files.map(([path, b64, when]) => ({ path, file: new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x', { lastModified: when ?? Date.UTC(2026, 6, 4, 10, 20, 30) }) }))
    const blob = await writeZip(list, { progress: (done, all) => told.push([done, all]) }), bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return { told, type: blob.type, b64: btoa(s) }
}, files.map(([path, data, when]) => [path, Buffer.from(data).toString('base64'), when]))
if (part('writer')) {
    test('a zip that we write is read by Python and by us, byte for byte', async () => {
        const v = await visitor(), { page } = v, [photo] = await photos(page, 1), long = 'made-up words\n'.repeat(20_000), noise = crypto.getRandomValues(new Uint8Array(5000))
        const files = [['Beach/one.jpg', photo], ['Beach/straße 海 🙂.txt', long], ['read me.txt', 'Hello'], ['noise.bin', noise], ['empty.txt', ''], ['same.txt', '1'], ['same.txt', '2'], ['../up.txt', 'up'], ['photo\u202egpj.exe', 'MZ'], ['.DS_Store', 'names'], ['old.txt', 'old', 0]], want = ['Beach/one.jpg', 'Beach/straße 海 🙂.txt', 'read me.txt', 'noise.bin', 'empty.txt', 'same.txt', 'same (2).txt', 'up.txt', 'photogpj.exe', 'old.txt']
        const made = await write(page, files), bytes = Buffer.from(made.b64, 'base64'), all = files.filter(([p]) => p !== '.DS_Store'), total = all.reduce((n, [, d]) => n + Buffer.from(d).length, 0)
        assert.equal(made.type, 'application/zip'); assert.deepEqual([made.told[0], made.told.at(-1)], [[0, total], [total, total]]); assert.ok(made.told.every(([n], i) => !i || n >= made.told[i - 1][0]))
        const seen = JSON.parse(python(`import base64, io, json, sys, zipfile
z = zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
print(json.dumps({'bad': z.testzip(), 'files': [[i.filename, i.compress_type, i.date_time, base64.b64encode(z.read(i)).decode()] for i in z.infolist()]}))`, bytes).toString())
        assert.equal(seen.bad, null); assert.deepEqual(seen.files.map(f => f[0]), want); seen.files.forEach((f, i) => assert.ok(Buffer.from(f[3], 'base64').equals(Buffer.from(all[i][1])), f[0]))
        assert.deepEqual(seen.files.slice(0, 5).map(f => f[1]), [0, 8, 0, 0, 0], 'a photo, noise and what does not get smaller are stored'); assert.deepEqual(seen.files[0][2], [2026, 7, 4, 11, 20, 30]); assert.deepEqual(seen.files.at(-1)[2], [1980, 1, 1, 0, 0, 0]); assert.ok(bytes.length < photo.length + 10_000)
        const ours = await page.evaluate(async b64 => { const { readZip, unpack } = await import('/assets/app/zip.js'), bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), out = []; for (const f of readZip(bytes).files) out.push([f.path, btoa(Array.from(await unpack(bytes, f), c => String.fromCharCode(c)).join(''))]); return out }, made.b64)
        assert.deepEqual(ours.map(x => x[0]), want); ours.forEach(([p, b], i) => assert.ok(Buffer.from(b, 'base64').equals(Buffer.from(all[i][1])), p))
        await open(page, bytes, 'ours.zip'); assert.match(await page.innerText('#got'), /ZIP file with 10 files/); await press(page, 'straße 海 🙂.txt'); assert.match(await page.innerText('#file-text'), /^made-up words/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the writer has the limits of the reader, can be stopped, and does without packing in an old browser', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html'); const got = await page.evaluate(async () => {
            const { writeZip, readZip, MOST_FILES, MOST_UNPACKED, MOST_ZIP } = await import('/assets/app/zip.js'), one = new File(['x'], 'x'), why = (list, more) => writeZip(list, more).then(() => 'made', e => [e.name === 'ZipError' ? e.code : e.name, e.path ?? ''].join(' ').trim()), read = async b => readZip(new Uint8Array(await b.arrayBuffer())).files
            const pretend = size => ({ size, lastModified: 0, stream: () => new Blob(['x']).stream() }), stop = new AbortController(), out = { limits: [MOST_FILES, MOST_UNPACKED / 1048576, MOST_ZIP] }
            out.all = (await read(await writeZip(Array.from({ length: MOST_FILES }, (_, i) => ({ path: `${i}.txt`, file: one }))))).length
            out.many = await why(Array.from({ length: MOST_FILES + 1 }, (_, i) => ({ path: `${i}.txt`, file: one }))); out.large = await why([{ path: 'a/movie.mp4', file: pretend(MOST_UNPACKED + 1) }]); out.whole = await why(Array.from({ length: 21 }, (_, i) => ({ path: `${i}.mp4`, file: pretend(MOST_UNPACKED) }))); out.changed = await why([{ path: 'a.txt', file: pretend(5) }])
            out.stopped = await why([{ path: 'a.txt', file: new File(['x'.repeat(5e6)], 'x') }, { path: 'b.txt', file: one }], { signal: stop.signal, progress: n => { if (n) stop.abort() } }); out.none = (await read(await writeZip([]))).length
            const native = CompressionStream; delete window.CompressionStream; out.old = (await read(await writeZip([{ path: 'a.txt', file: new File(['x'.repeat(5000)], 'x') }]))).map(f => [f.method, f.size]); window.CompressionStream = native; return out
        }); assert.deepEqual(got, { limits: [2000, 100, 2 ** 31 - 1], all: 2000, many: 'many', large: 'large a/movie.mp4', whole: 'whole', changed: 'changed a.txt', stopped: 'AbortError', none: 0, old: [[0, 5000]] }); assert.deepEqual(v.faults, []); await v.context.close()
    })
}

if (part('markdown')) {
    /** The module itself, in the page: page(text, options) as the outerHTML, with what was asked of it. The made-up PNG is a GIF of one dot. */
    const render = (page, text, options = {}) => page.evaluate(async ([text, o]) => {
        const m = await import('/assets/app/markdown.js'), asked = [], opened = []
        const gif = Uint8Array.from(atob('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='), c => c.charCodeAt(0)), svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
        const t = performance.now(), node = await m.page(text, { path: o.name ?? 'notes/README.md', picture: o.zip ? async p => { asked.push(p); return p.endsWith('.svg') ? svg : p.endsWith('/dot.gif') ? gif : null } : null, open: o.zip ? p => opened.push(p) : null })
        if (node) { document.body.append(node); for (const a of node.querySelectorAll('button.md-inside')) a.click(); node.remove() }
        return { html: node?.outerHTML ?? null, text: node?.textContent ?? null, asked, opened, ms: performance.now() - t, tags: node ? [...new Set([...node.querySelectorAll('*')].map(e => e.tagName.toLowerCase()))].sort() : [] }
    }, [text, options])
    test('the card of a Markdown file has its words and not its marks; one made to be slow is made at once (#467)', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const got = await page.evaluate(async () => {
            const { gallery } = await import('/assets/app/gallery.js'), enc = t => new TextEncoder().encode(t), texts = { 'a.md': '# Trip\n\nA **short** *plan*, see [the budget](budget.md) and ![x](p.png)`code`.\n- one', 'a.txt': 'two ** stars [a](b)', 'slow.md': '['.repeat(4096), 'slow2.md': '![a]('.repeat(900) }
            const files = Object.keys(texts).map(name => ({ name, path: name, size: 9 })), g = gallery(files, async f => enc(texts[f.name]), () => {}); document.body.prepend(g.node); const t = performance.now()
            while (document.querySelectorAll('.zip-words').length < 4 && performance.now() - t < 5000) await new Promise(ok => setTimeout(ok, 20)); const ms = performance.now() - t, out = [...document.querySelectorAll('.zip-words')].map(e => e.textContent); g.close(); g.node.remove(); return { out, ms }
        })
        assert.equal(got.out[0], 'Trip A short plan, see the budget and code. one'); assert.equal(got.out[1], 'two ** stars [a](b)', 'a text stays as it is'); assert.ok(got.ms < 1500, `${got.ms} ms`)
    })
    test('Markdown as a page: headings h2 to h4 with our own ids, lists, a table, code, quotes and rules, every element made by us; HTML in the file stays text', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const r = await render(page, ['# Title {#evil}', '## Part', '#### Deep', '', 'Some **bold**, *italic*, `code <b>` and ~~old~~.', '', '- one', '- two', '  - inside', '', '3. three', '4. four', '', '> a quote', '> with **more**', '', '---', '', '```', '<script>alert(1)</script>', '```', '', '| Name | Size |', '|:-----|-----:|', '| a | 1 |', '| b \\| c | 2 |', '', '- [ ] not done', '- [x] done', '', '<img src=x onerror=alert(1)> <iframe src="https://example.com"></iframe>'].join('\n'))
        assert.deepEqual(r.tags, ['blockquote', 'code', 'del', 'em', 'h2', 'h3', 'h4', 'hr', 'li', 'ol', 'p', 'pre', 'span', 'strong', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul', 'div'].sort().filter((x, i, a) => a.indexOf(x) === i).filter(x => x !== 'div' || r.html.includes('<div class="md-table-wrap"')).sort())
        assert.match(r.html, /<h2 id="md-1">Title \{#evil\}<\/h2><h3 id="md-2">Part<\/h3><h4 id="md-3">Deep<\/h4>/, 'never our h1; ids are ours')
        assert.match(r.html, /<ol start="3"><li>three<\/li><li>four<\/li><\/ol>/); assert.match(r.html, /<td>b \| c<\/td>/); assert.match(r.html, /class="md-right"/)
        assert.match(r.text, /<script>alert\(1\)<\/script>/); assert.match(r.text, /<img src=x onerror=alert\(1\)> <iframe/); assert.doesNotMatch(r.html, /<(script|img|iframe|input|button|form)\b/, 'no element of the file: they are text, and a task is a mark, not a field')
    })
    test('links: only https: and mailto:, with the host after the words in its ASCII form; a look-alike shows; anything else is text; a relative link opens that file of the zip, never a climb out of it', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const r = await render(page, ['[ok](https://example.org/a)', '[mail](mailto:someone@example.org)', '[paypal.com](https://xn--pypal-4ve.com/login)', '[bank](https://bаnk.example/)', '[plain](http://example.org)', '[js](javascript:alert(1))', '[data](data:text/html,x)', '[next](other.md)', '[up](../secret.md)', '[root](/etc/passwd)', '[deep](docs/a%20b.md#part)', '<https://example.net/x>'].join('\n\n'), { zip: true })
        const html = r.html
        assert.match(html, /<a href="https:\/\/example\.org\/a" rel="noopener noreferrer nofollow" target="_blank" class="md-link">ok<\/a><bdi class="md-host" dir="ltr"> \(example\.org\)<\/bdi>/)
        assert.match(html, /href="mailto:someone@example\.org"[^>]*>mail<\/a><bdi class="md-host" dir="ltr"> \(someone@example\.org\)<\/bdi>/)
        assert.match(html, />paypal\.com<\/a><bdi class="md-host" dir="ltr"> \(it goes to https:\/\/xn--pypal-4ve\.com\/login\)<\/bdi>/, 'words that look like another address: the real one is shown')
        const tricks = await page.evaluate(async () => { const { page: make } = await import('/assets/app/markdown.js'), one = async t => (await make(t)).querySelector('.md-host').textContent; return [await one('[bank.example.com.evil.test](https://evil.test/)'), await one('[evil.test](https://evil.test/a)'), await one('[www.evil.test](https://evil.test/a)'), await one('[https://good.test/evil.test](https://evil.test/)')] })
        assert.deepEqual(tricks, [' (it goes to https://evil.test/)', ' (evil.test)', ' (evil.test)', ' (it goes to https://evil.test/)'], 'the same host, and not only a part of it')
        const many = await page.evaluate(async () => { const { page: make } = await import('/assets/app/markdown.js'); let asked = 0; const el = await make(Array.from({ length: 300 }, (_, i) => `![p](${i}.png)`).join('\n\n'), { path: 'a.md', picture: async p => { asked++; if (p === '3.png') throw new Error('made up'); return null } }); return [asked, el.querySelectorAll('.md-picture-missing').length] })
        const round = await page.evaluate(async () => { const { page: make } = await import('/assets/app/markdown.js'), hosts = async t => [...(await make(t)).querySelectorAll('.md-host')].map(e => e.textContent), el = await make('[look \u202ehere](https://moc.example/) \u2067x'); let asked = 0; const same = await make('![a](p.png)\n\n'.repeat(80), { path: 'a.md', picture: async () => { asked++; return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) } }); return { turned: /[\u202a-\u202e\u2066-\u2069]/.test(el.textContent), mail: await hosts('[m](mailto:a@b.example?cc=c@d.example)'), ours: await hosts(`[o](${location.origin.replace('http:', 'https:')}/open/#abc)`), asked, shown: same.querySelectorAll('.md-picture').length, sources: new Set([...same.querySelectorAll('.md-picture')].map(i => i.src)).size } })
        assert.equal(round.turned, false, 'no sign that turns the letters round'); assert.deepEqual(round.mail, [' (a@b.example?cc=c@d.example)']); assert.match(round.ours[0], /^ \(a link to Send: localhost:\d+\/open\/#abc\)$/); assert.deepEqual([round.asked, round.shown, round.sources], [1, 80, 1], 'a picture that is named 80 times is unpacked once')
        assert.deepEqual(many, [100, 300], 'at most 100 pictures are looked for, and one that fails stays its words')
        assert.match(html, />bank<\/a><bdi class="md-host" dir="ltr"> \(xn--bnk-[a-z0-9]+\.example\)<\/bdi>/, 'a look-alike letter shows as ASCII')
        for (const dead of ['plain', 'js', 'data', 'up', 'root']) assert.match(html, new RegExp(`<span class="md-dead"[^>]*>${dead}</span>`), dead)
        assert.doesNotMatch(html, /javascript:|data:text|http:\/\/example/, 'no such address is kept anywhere')
        assert.deepEqual(r.opened, ['notes/other.md', 'notes/docs/a b.md'], 'relative links open files of the same zip, from the folder of the file')
        assert.match(html, /href="https:\/\/example\.net\/x"/)
        const alone = await render(page, '[next](other.md)'); assert.match(alone.html, /<span class="md-dead"[^>]*>next<\/span>/, 'without a zip: text')
    })
    test('pictures only from the same zip, by the exact path and their first bytes: never from the web, never SVG, never a climb out', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const r = await render(page, ['![dot](img/dot.gif)', '![web](https://example.org/track.gif)', '![svg](img/x.svg)', '![up](../dot.gif)', '![root](/dot.gif)', '![none](img/none.gif)'].join('\n\n'), { zip: true })
        assert.equal((r.html.match(/<img /g) ?? []).length, 1); assert.match(r.html, /<img src="blob:[^"]+" alt="dot" class="md-picture">/)
        assert.deepEqual(r.asked, ['notes/img/dot.gif', 'notes/img/x.svg', 'notes/img/none.gif'], 'nothing from the web and nothing outside the zip is even asked for')
        for (const p of ['web', 'svg', 'up', 'root', 'none']) assert.match(r.text, new RegExp(`\\[picture: ${p}\\]`), p)
    })
    test('limits: 1 MB, the number of elements, the rows of a table; patterns made to be slow stay fast', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        assert.equal((await render(page, 'x'.repeat(1024 * 1024 + 1))).html, null, 'above 1 MB: shown as characters')
        assert.equal((await render(page, Array.from({ length: 30000 }, (_, i) => `- ${i}`).join('\n'))).html, null, 'too many elements: as characters')
        const t = await render(page, ['| a | b |', '|---|---|', ...Array.from({ length: 900 }, (_, i) => `| ${i} | x |`)].join('\n')); assert.equal((t.html.match(/<tr>/g) ?? []).length, 501); assert.match(t.text, /The table goes on/)
        for (const slow of ['*'.repeat(19000), '[' .repeat(19000), '`'.repeat(19000), '*a '.repeat(6000), '[a](' .repeat(4000), '> '.repeat(5000) + 'x', Array.from({ length: 4000 }, () => '  ').join('- ') + 'x', '_'.repeat(9000) + 'a' + '_'.repeat(9000), 'a|b\n|-' + ' '.repeat(1_000_000) + 'x']) {
            const r = await render(page, slow); assert.ok(r.ms < 1500, `${slow.slice(0, 12)}…: ${Math.round(r.ms)} ms`)
        }
    })
    test('on /open/: a README.md in a zip opens as a page with its picture and a link to another file of the zip, with the line that the sender wrote it; Save gives the file as it is', async () => {
        const v = await visitor(), { page } = v, readme = '# Made-up trip\n\nSee ![the dot](pics/dot.gif) and [the plan](plan.md).\n\n<script>alert(1)</script>\n', plan = '## The plan\n\n1. Walk\n2. Rest\n'
        await open(page, zip([{ name: 'trip/README.md', data: readme }, { name: 'trip/plan.md', data: plan }, { name: 'trip/pics/dot.gif', data: GIF }]), 'trip.zip')
        await press(page, 'README.md'); await page.waitForSelector('#file-markdown', { timeout: WAIT }); assert.equal(await page.innerText('#file-markdown h2'), 'Made-up trip')
        await page.waitForSelector('#file-markdown img.md-picture', { timeout: WAIT }); assert.match(await page.innerText('#zip-one'), /The sender wrote this page, not Send\./); assert.match(await page.innerText('#zip-kind'), /^Markdown page/)
        assert.equal(await page.locator('#file-markdown script').count(), 0); await page.click('#file-markdown button.md-inside'); await page.waitForFunction(() => document.querySelector('#zip-name')?.textContent === 'trip/plan.md', null, { timeout: WAIT })
        assert.equal(await page.innerText('#file-markdown h3'), 'The plan'); assert.equal(await page.locator('#file-markdown ol li').count(), 2)
        const got = await saved(page, () => page.click('#zip-save')); assert.equal(got.body.toString(), plan, 'Save gives the file as it is')
        await look(page, 'markdown-in-zip'); assert.deepEqual(v.faults, [])
    })
}
if (part('table')) {
    /** csv.js in the page: the table as rows of cell texts, which cells stand right, the kind, the line below, and the time it took. */
    const table = (page, text) => page.evaluate(async text => {
        const m = await import('/assets/app/csv.js'), t = performance.now(), node = await m.page(text), ms = performance.now() - t
        if (!node) return { node: null, ms }
        return { ms, kind: node.kind, type: node.type, head: [...node.querySelectorAll('thead th')].map(c => c.textContent), rows: [...node.querySelectorAll('tbody tr')].map(r => [...r.cells].map(c => c.textContent)),
            right: [...node.querySelectorAll('thead th')].map(c => c.classList.contains('md-right')), more: node.querySelector('#table-more')?.textContent ?? '', formulas: node.querySelector('#table-formulas')?.textContent ?? '', lone: [...node.querySelectorAll('td, th')].some(c => /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(c.textContent)), tags: [...new Set([...node.querySelectorAll('*')].map(e => e.tagName.toLowerCase()))].sort() }
    }, text)
    test('a CSV or TSV as a table: the separator found from the first lines, quotes, "" and a line break inside quotes, numbers to the right, the head; every cell is text, = + - @ never worked out', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const comma = await table(page, 'Name,Amount,Note\n"Made, Up",12,"says ""hi""\nover two lines"\nOther,1.5,=SUM(A1:A2)\n@cmd,-3,+1+1\n')
        assert.deepEqual(comma.head, ['Name', 'Amount', 'Note']); assert.deepEqual(comma.rows, [['Made, Up', '12', 'says "hi"\nover two lines'], ['Other', '1.5', '=SUM(A1:A2)'], ['@cmd', '-3', '+1+1']]); assert.deepEqual(comma.right, [false, true, false]); assert.match(comma.kind, /^CSV table, 3 rows$/); assert.equal(comma.type, 'text/csv')
        assert.deepEqual(comma.tags, ['button', 'div', 'p', 'pre', 'table', 'tbody', 'td', 'th', 'thead', 'tr'], 'only our own elements: a cell is text')
        const semi = await table(page, 'Ort;Betrag\r\nMadeupton;1,50\r\nElsewhere;12,00\r\n'); assert.deepEqual([semi.head, semi.rows, semi.right], [['Ort', 'Betrag'], [['Madeupton', '1,50'], ['Elsewhere', '12,00']], [false, true]])
        const tab = await table(page, 'a\tb\n1\t2\n'); assert.deepEqual([tab.head, tab.rows], [['a', 'b'], [['1', '2']]]); assert.match(tab.kind, /^TSV table/); assert.equal(tab.type, 'text/tab-separated-values')
        const html = await table(page, 'a,b\n<img src=x onerror=alert(1)>,<script>alert(1)</script>\n'); assert.deepEqual(html.rows, [['<img src=x onerror=alert(1)>', '<script>alert(1)</script>']]); assert.ok(!html.tags.includes('img') && !html.tags.includes('script'))
        const turned = await table(page, 'name,x\nreport\u202Efdp.exe,1\n'); assert.deepEqual(turned.rows, [['reportfdp.exe', '1']], 'no mark turns a cell round')
    })
    test('a cell that a spreadsheet app may run as a formula gets one quiet line under the table (security round 99); a negative number or a phone number does not', async () => {
        const { page } = await visitor(), LINE = 'Some cells begin with = or a sign like it. A spreadsheet app may run them as formulas: open the file there only if you trust the sender.'; await go(page, '/open/')
        for (const cell of ['=SUM(A1:A2)', '@cmd', '+1+1', '-2+3', ' =HYPERLINK("https://example.org")', '+cmd|']) assert.equal((await table(page, `name,x\nmade up,${JSON.stringify(cell)}\n`)).formulas, LINE, cell)
        for (const cell of ['-3', '-1.5', '+44 20 7946 0000', '+1 (555) 010-0000', '12', 'plain words']) assert.equal((await table(page, `name,x\nmade up,${JSON.stringify(cell)}\n`)).formulas, '', cell)
        assert.equal((await table(page, '=head,x\na,1\n')).formulas, LINE, 'the head counts too')
        assert.equal((await table(page, `${'a,b\n'.repeat(700)}=late,1\n`)).formulas, LINE, 'in a row that is not shown (security round 101): Save gives it too')
        assert.equal((await table(page, `${'a,'.repeat(60)}@far\n`)).formulas, LINE, 'in a column that is not shown')
    })
    test('a long cell is cut without splitting a pair of UTF-16 units', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const r = await table(page, `a\n${'x'.repeat(9999)}\u{1F600}y\n`); assert.equal(r.lone, false); assert.equal(r.rows[0][0], `${'x'.repeat(9999)}…`)
    })
    test('limits: 500 rows and 50 columns with a line when there is more; 1 MB; patterns made to be slow stay fast', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const long = await table(page, ['n', ...Array.from({ length: 700 }, (_, i) => String(i))].join('\n')); assert.equal(long.rows.length, 500); assert.equal(long.more, 'The table goes on: 200 more rows. Save the file to see all of it.'); assert.match(long.kind, /^CSV table, 500\+ rows$/)
        const wide = await table(page, `${Array.from({ length: 70 }, (_, i) => `c${i}`).join(',')}\n${Array.from({ length: 70 }, (_, i) => i).join(',')}\n`); assert.equal(wide.head.length, 50); assert.match(wide.more, /more than 50 columns/)
        assert.equal((await table(page, 'a,b\n' + 'x'.repeat(1024 * 1024))).node, null, 'above 1 MB: the characters')
        for (const slow of ['"'.repeat(900000), '"a'.repeat(400000), ','.repeat(900000), '\n'.repeat(900000), ('1,' + '2'.repeat(39) + '\n').repeat(20000), '"x""'.repeat(200000), '-1,'.repeat(300000), ' '.repeat(1000000)]) { const r = await table(page, slow); assert.ok(r.ms < 2000, `${JSON.stringify(slow.slice(0, 6))}…: ${Math.round(r.ms)} ms`) }
    })
    test('on /open/: a CSV alone and in a zip opens as a table, with "See it as text" beside it; Save gives the file as it came', async () => {
        const v = await visitor(), { page } = v, csv = 'Day,Distance\nMonday,12\nTuesday,7.5\n'
        await open(page, Buffer.from(csv), 'walks.csv'); await page.waitForSelector('#file-table table', { timeout: WAIT }); assert.match(await page.innerText('#got'), /CSV table, 2 rows/); assert.match(await page.innerText('#file-table-frame'), /The sender wrote this table, not Send\. Nothing in it is worked out\./)
        await page.click('#table-as-text'); assert.ok(await page.isVisible('#file-text')); assert.ok(await page.isHidden('#file-table')); assert.equal(await page.innerText('#table-as-text'), 'See it as a table'); await page.click('#table-as-text'); assert.ok(await page.isVisible('#file-table'))
        assert.equal((await saved(page, () => page.click('#save-file'))).body.toString(), csv); await look(page, 'csv-alone')
        await open(page, zip([{ name: 'trip/walks.csv', data: csv }, { name: 'trip/notes.txt', data: 'made up' }]), 'trip.zip'); await press(page, 'walks.csv'); await page.waitForSelector('#zip-stage #file-table table', { timeout: WAIT }); assert.deepEqual(await page.locator('#file-table tbody td.md-right').allInnerTexts(), ['12', '7.5'])
        assert.equal((await saved(page, () => page.click('#zip-save'))).body.toString(), csv); assert.deepEqual(v.faults, []); await v.context.close()
    })
}
if (part('svg')) {
    const DOT = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCCiiivaPMP/9k='          // a made-up JPEG of one dot
    const svg = (inside, head = 'width="120" height="80"') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${head}>${inside}</svg>`
    /** svg.js in the page: what checked() says, and whether page() draws it, with the time it took until the drawing is done: a browser only notes a drawing down, until somebody asks for a dot. */
    const tried = (page, text) => page.evaluate(async text => { const m = await import('/assets/app/svg.js'), t = performance.now(), why = m.checked(text).why ?? '', node = await m.page(text); node?.querySelector('canvas').getContext('2d').getImageData(0, 0, 1, 1); return { why, drawn: !!node, kind: node?.kind ?? null, canvas: node ? [node.querySelector('canvas').width, node.querySelector('canvas').height] : null, ms: performance.now() - t } }, text)
    test('an SVG that holds to the rules is drawn on a canvas at its size, at most 2048 on the longer side and 1:50, smaller when it has many shapes; it says what it is', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const good = await tried(page, `<?xml version="1.0"?>\n<!-- made up -->\n${svg(`<defs><g id="leaf"><circle r="10"/></g><linearGradient id="sky"><stop offset="0" stop-color="#3a7bd5"/></linearGradient></defs><use href="#leaf" x="20" y="20"/><rect width="10" height="10" fill="url(#sky)"/><text x="5" y="70">Made-up <tspan>words</tspan></text><style>rect { stroke: #000 }</style>`)}`)
        assert.deepEqual([good.why, good.drawn, good.kind, good.canvas], ['', true, 'SVG drawing', [120, 80]])
        assert.deepEqual((await tried(page, svg('<rect width="1" height="1"/>', 'viewBox="0 0 8000 2000"'))).canvas, [2048, 512]); assert.deepEqual((await tried(page, svg('<rect width="1" height="1"/>', 'width="10" height="20"'))).canvas, [10, 20])
        const full = (n, more = '') => svg(`<rect width="4096" height="4096" ${more}/>`.repeat(n), 'width="4096" height="4096"'), many = await tried(page, full(9000)); assert.deepEqual((await tried(page, full(1000))).canvas, [2048, 2048]); assert.deepEqual([many.drawn, many.canvas], [true, [836, 836]], 'many shapes: a smaller canvas (security round 114)')
        for (const more of ['', 'opacity="0.5"', 'stroke="#000" stroke-width="9000"']) { const r = await tried(page, full(9000, more)); assert.ok(r.ms < 12000, `${more}: ${Math.round(r.ms)} ms`) }
        const used = await tried(page, svg(`<defs><g id="g">${'<rect width="4096" height="4096"/>'.repeat(90)}</g></defs>${'<use href="#g"/>'.repeat(100)}`, 'width="4096" height="4096"')); assert.ok(used.drawn && used.canvas[0] < 900, `what a use draws counts too: ${used.canvas}`)
    })
    test('every rule refuses its hostile file, before anything is drawn, and the SVG stays text: and each is quick', async () => {
        const { page } = await visitor(), uses = (n, k) => { let s = '<g id="u0"><rect width="1" height="1"/></g>'; for (let i = 1; i <= n; i++) s += `<g id="u${i}">${Array.from({ length: k }, () => `<use href="#u${i - 1}"/>`).join('')}</g>`; return s }; await go(page, '/open/')
        for (const [why, text] of [
            ['a use that holds a use', svg(uses(10, 10))],
            [/^(an element (filter|feTurbulence)|a filter)$/, svg('<filter id="f"><feTurbulence baseFrequency="0.9"/><feGaussianBlur stdDeviation="1000000"/></filter><rect width="9" height="9" filter="url(#f)"/>')],
            ['a style that is refused', svg('<rect width="9" height="9" style="filter: blur(1000000px)"/>')],
            ['a DOCTYPE or an ENTITY', `<!DOCTYPE svg [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;"><!ENTITY c "&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;">]>${svg('<text>&c;</text>')}`],
            ['a processing instruction', `<?xml version="1.0"?><?xml-stylesheet href="https://example.org/s.css"?>${svg('<rect width="1" height="1"/>')}`],
            ['an element mask', svg('<mask id="m"><rect width="9" height="9" mask="url(#m)"/></mask><rect width="9" height="9" mask="url(#m)"/>')], ['a reference to itself', svg('<g id="g"><rect width="1" height="1"/><use href="#g"/></g>')], ['an element clipPath', svg('<clipPath id="c"><rect width="9" height="9" clip-path="url(#c)"/></clipPath>')],
            ['an element script', svg('<script>window.ran = 1</script>')], ['an element foreignObject', svg('<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">made up</div></foreignObject>')],
            ['an attribute onload', svg('<rect width="1" height="1" onload="window.ran = 1"/>')],
            ['an element image', svg('<image href="https://example.org/track.png" width="1" height="1"/>')], ['an element a', svg('<a xlink:href="https://example.org/"><rect width="1" height="1"/></a>')], ['an element image', svg(`<image href="${DOT}" width="1" height="1"/>`)],
            ['an address that is not inside the file', svg('<rect width="1" height="1" fill="url(https://example.org/p)"/>')], ['an address that is not inside the file', svg('<use href="data:image/svg+xml;base64,PHN2Zy8+"/>')],
            ['a style that is refused', svg('<style>@import url(https://example.org/x.css); rect { fill: red }</style>')], ['a style that is refused', svg('<style>@font-face { src: url(https://example.org/f.woff) }</style>')],
            ['over 256 attributes on an element', svg(`<rect ${Array.from({ length: 80000 }, (_, i) => `a${i}="1"`).join(' ')}/>`)],
            [/^(an element clipPath|a clip-path)$/, svg(`<defs><clipPath id="c">${'<rect width="1" height="1"/>'.repeat(1000)}</clipPath></defs>${'<rect width="9" height="9" clip-path="url(#c)"/>'.repeat(1000)}`)],          // round 111: a clip of 1,000 shapes on 1,000 shapes
            ['a clip-path', svg(`<defs><g id="c">${'<rect width="1" height="1"/>'.repeat(1000)}</g></defs>${'<rect width="9" height="9" clip-path="url(#c)"/>'.repeat(1000)}`)], ['a style that is refused', svg(`<style>*{clip-path:url(#c)}</style><g id="c">${'<rect width="1" height="1"/>'.repeat(1000)}</g>${'<rect width="9" height="9"/>'.repeat(1000)}`)],
            ['a style that is refused', svg('<rect width="9" height="9" style="CLIP-PATH: circle(4px)"/>')],
            ['over 256 stops in a gradient', svg(`<defs><linearGradient id="g">${'<stop offset="0.5" stop-color="#3a7bd5"/>'.repeat(4990)}</linearGradient></defs>${'<rect width="9" height="9" fill="url(#g)"/>'.repeat(5000)}`)],          // round 113
            ['over 256 stops in a gradient', svg(`<defs><linearGradient id="a">${'<stop offset="0.5"/>'.repeat(257)}</linearGradient><radialGradient id="b" href="#a"/></defs><rect width="9" height="9" style="fill: url(#b)"/>`)],
            ['the uses draw over 10,000 elements', svg(`<defs><linearGradient id="g">${'<stop offset="0.5"/>'.repeat(200)}</linearGradient></defs>${'<rect width="9" height="9" fill="url(#g)"/>'.repeat(60)}`)],
            ['the uses draw over 10,000 elements', svg(`<style>rect { fill: url(#g) }</style><defs><linearGradient id="g">${'<stop offset="0.5"/>'.repeat(200)}</linearGradient></defs>${'<rect width="9" height="9"/>'.repeat(60)}`)],
            ['opacity nested over 8 deep', svg('<g opacity="0.9">'.repeat(62) + '<rect width="9" height="9"/>' + '</g>'.repeat(62))], ['opacity nested over 8 deep', svg('<g style="opacity: 0.9">'.repeat(9) + '<rect width="9" height="9"/>' + '</g>'.repeat(9))],
            ['opacity nested over 8 deep', svg('<defs><g id="t">' + '<g opacity="0.9">'.repeat(32) + '<rect width="9" height="9"/>' + '</g>'.repeat(32) + '</g></defs>' + '<g opacity="0.9">'.repeat(32) + '<use href="#t"/>' + '</g>'.repeat(32))],          // 64 nested opacities, through a use (62 is the most that nesting itself allows)
            ['opacity nested over 8 deep', svg('<style>g { opacity: 0.9 }</style>' + '<g>'.repeat(12) + '<rect width="9" height="9"/>' + '</g>'.repeat(12))],
            ['the uses draw over 10,000 elements', svg(`<defs><g id="big">${'<rect width="1" height="1"/>'.repeat(4990)}</g></defs>${'<use href="#big"/>'.repeat(5000)}`)],
            ['an element set', svg('<rect id="r" width="1" height="1"/><use href="#r"><set attributeName="href" to="https://example.org/"/></use>')], ['an element animate', svg('<rect width="1" height="1"><animate attributeName="href" values="#a;https://example.org/"/></rect>')],
            ['an element marker', svg(`<marker id="m"><circle r="9"/></marker><polyline marker-mid="url(#m)" points="${Array.from({ length: 1000 }, (_, i) => `${i},${i % 7}`).join(' ')}"/>`)],
            ['a style that is refused', svg('<rect width="9" height="9" style="filt\\65r: blur(400px)"/>')], ['an address that is not inside the file', svg('<rect width="1" height="1" fill="URL(https://example.org/p)"/>')],
            ['a style that is refused', svg('<style>@\\69mport url(https://example.org/x.css);</style>')], ['a style that is refused', svg('<style>rect { fill: image-set("https://example.org/a.png" 1x) }</style>')],
            ['an element mask', svg('<mask id="m"><rect width="9" height="9"/></mask>')], ['an element pattern', svg('<pattern id="p"><rect width="1" height="1"/></pattern>')],
            ['an attribute over 64 KB', svg(`<rect width="1" height="1" class="${'x'.repeat(70000)}"/>`)], ['nesting over 64', svg('<g>'.repeat(70) + '</g>'.repeat(70))],
            ['over 10,000 elements', svg('<rect/>'.repeat(10001))], ['it does not read as an SVG', svg('<rect') ], ['it does not read as an SVG', '<html xmlns="http://www.w3.org/1999/xhtml"><svg/></html>'],
        ]) { const r = await tried(page, text); if (why instanceof RegExp) assert.match(r.why, why); else assert.equal(r.why, why, text.slice(0, 80)); assert.equal(r.drawn, false); assert.ok(r.ms < 1500, `${why}: ${Math.round(r.ms)} ms`) }
        for (const head of ['width="1000000000" height="10"', 'width="0" height="10"', 'width="-1" height="10"', 'viewBox="0 0 1 100000"', 'viewBox="0 0 0 0"', 'width="10em" height="10"', 'viewBox="nonsense"']) { const r = await tried(page, svg('<rect width="1" height="1"/>', head)); assert.equal(r.drawn, false, head) }
        const many = await tried(page, svg('<rect width="1" height="1"/>'.repeat(9999))); assert.equal(many.why, ''); assert.ok(many.ms < 4000, `10,000 plain elements: ${Math.round(many.ms)} ms`)
        assert.equal(await page.evaluate(() => window.ran), undefined)
    })
    test('round 113: attributes and CSS by an allow-list; what is not on it is left out and the drawing is drawn, quickly (dash patterns, pathLength, plain selectors only)', async () => {
        const { page } = await visitor(); await go(page, '/open/')
        const long = 'M0 0' + ' L120 80 L0 80 L120 0'.repeat(1000), kept = text => page.evaluate(text => import('/assets/app/svg.js').then(m => { const c = m.checked(text), out = []; const walk = e => { out.push([e.name, e.attrs.map(([n, v]) => `${n}=${v.slice(0, 40)}`).join(' '), e.children.filter(x => typeof x === 'string').join('')]); e.children.forEach(x => typeof x !== 'string' && walk(x)) }; if (c.root) walk(c.root); return out }), text)
        for (const text of [
            svg(Array.from({ length: 10 }, () => `<path d="${long}" stroke="#3a7bd5" stroke-dasharray="0.01"/>`).join('')),
            svg(`<path d="${long}" stroke="#3a7bd5" pathLength="100000" stroke-dasharray="1" stroke-dashoffset="3"/>`),
            svg(`<path d="${long}" style="stroke: #3a7bd5; stroke-dasharray: 0.01; stroke-width: 2"/>`),
            svg(`<style>path { stroke-dasharray: 0.01; stroke: #3a7bd5 } path:has(+ path) { fill: red } [d] { fill: red }</style>${Array.from({ length: 10 }, () => `<path d="${long}"/>`).join('')}`),
        ]) {
            const r = await tried(page, text), all = JSON.stringify(await kept(text)); assert.equal(r.why, ''); assert.equal(r.drawn, true); assert.ok(r.ms < 1500, `${Math.round(r.ms)} ms`)
            assert.doesNotMatch(all, /dash|pathLength|:has|\[d\]|fill: red/i, all.slice(0, 200)); assert.match(all, /stroke/)
        }
        assert.equal((await tried(page, svg('<g opacity="0.9">'.repeat(8) + '<rect width="9" height="9"/>' + '</g>'.repeat(8)))).drawn, true, 'opacity 8 deep is drawn')
        assert.deepEqual((await kept(svg('<rect width="9" height="9" version="1" data-x="1" fill="#3a7bd5"/>')))[1], ['rect', 'width=9 height=9 fill=#3a7bd5', ''])
    })
    test('on /open/: the drawing on a canvas with the line that the sender made it, "See it as text", Save as it came; no request leaves, no address of the SVG is left; UTF-16 and svgz stay files; in the gallery an SVG keeps its sign', async () => {
        const v = await visitor(), { page } = v, text = svg('<circle id="c" cx="60" cy="40" r="30" fill="#3a7bd5"/><text x="5" y="75">made up</text>')
        await v.context.addInitScript(() => { const make = URL.createObjectURL, free = URL.revokeObjectURL; window.svgs = []; window.freed = new Set(); URL.createObjectURL = b => { const u = make.call(URL, b); if (b?.type === 'image/svg+xml') window.svgs.push(u); return u }; URL.revokeObjectURL = u => { window.freed.add(u); free.call(URL, u) } })
        await open(page, Buffer.from(text), 'drawing.svg'); await page.waitForSelector('#file-svg canvas', { timeout: WAIT }); assert.match(await page.innerText('#got'), /SVG drawing/); assert.match(await page.innerText('#file-svg-frame'), /A drawing that the sender made, not Send\. Links in it do not work here\./)
        assert.equal(await page.locator('#file-svg-frame svg, #file-svg-frame img, #file-svg-frame a, object, embed, iframe').count(), 0, 'never a document, an img or a link: only a canvas')
        assert.deepEqual(await page.evaluate(() => [window.svgs.length, window.svgs.every(u => window.freed.has(u))]), [1, true], 'one address of the SVG, and it is let go')
        await page.waitForFunction(() => { const r = s => document.querySelector(s).getBoundingClientRect(), b = r('#svg-as-text'); return b.top - r('#file-svg-frame .md-from').bottom >= 8 && r('#file-svg').top - b.bottom >= 8 }, null, { timeout: 5000 })          // room above and below the button (#467)
        await page.click('#svg-as-text'); assert.ok(await page.isVisible('#file-text')); assert.equal((await saved(page, () => page.click('#save-file'))).body.toString(), text)
        assert.deepEqual(v.sent.filter(r => !/^\w+ (http:\/\/localhost:\d+\/|https:\/\/api\.send\.sgit\.ai\/|blob:|data:)/.test(r) && !r.includes(api.base)).map(r => r.slice(0, 80)), [], 'only our own page, code and server'); assert.ok(!v.sent.some(r => /example\.org/.test(r)), 'nothing of the drawing leaves the page')
        await look(page, 'svg-drawing')
        const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]), svgz = (await import('node:zlib')).gzipSync(Buffer.from(text))
        for (const [bytes, name] of [[utf16, 'wide.svg'], [svgz, 'packed.svgz']]) { await open(page, bytes, name); assert.equal(await page.locator('#file-svg').count(), 0, name) }
        const bad = svg('<script>window.ran = 1</script><rect width="1" height="1"/>'); await open(page, Buffer.from(bad), 'bad.svg'); await page.waitForSelector('#file-text', { timeout: WAIT }); assert.equal(await page.locator('#file-svg').count(), 0); assert.equal(await page.evaluate(() => window.ran), undefined, 'refused: its code shown as text')
        await open(page, zip([{ name: 'a.svg', data: text }, { name: 'b.svg', data: text }, { name: 'c.png', data: GIF }]), 'drawings.zip'); await page.click('#zip-other').catch(() => {}); await page.waitForTimeout(500); assert.deepEqual(await page.locator('.zip-card', { hasText: '.svg' }).locator('.zip-sign').allInnerTexts(), ['SVG', 'SVG'], 'in the gallery only on a press')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
}
if (part('looks')) for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 1280]) test(`a movie, a sound, the list, one file of it, the gallery and a large picture, ${colorScheme}, ${width} px, normal and double text: no sideways scroll, axe clean`, async () => {
    const v = await visitor({ colorScheme, viewport: { width, height: width === 1280 ? 800 : 844 } }), { page } = v, movie = await record(page, VIDEO[0], { ms: 400 }), all = await photos(page, 7), at = `viewers-${colorScheme}-${width}`
    const list = zip([{ name: 'Read me first.txt', data: 'Hello Maren,\nhere is all of it for Saturday.' }, { name: 'Plans/A rather long name of a plan for the harbour, version 2.docx', data: 'PK\x03\x04' }, { name: 'Plans/budget.csv', data: 'boat;12\n' }, { name: 'Plans/Sound/bell.wav', data: wav() }, { name: 'Plans/Sound/secret.txt', data: 'x', flags: 0x801 }, { name: 'Plans/boat.jpg', data: all[0] }]), beach = zip([...all.map((data, i) => ({ name: `Beach/IMG_${i + 1}.jpg`, data })), { name: 'x'.repeat(90) + '.jpg', data: 'no picture' }])
    const seen = async () => { await page.evaluate(async () => { for (const c of document.querySelectorAll('.zip-card')) { c.scrollIntoView({ block: 'center' }); await new Promise(ok => setTimeout(ok, 150)) } }); return page.waitForFunction(() => document.querySelectorAll('.zip-tile img').length === 7 && document.querySelectorAll('.zip-card:not(.zip-card--picture) .zip-sign').length === 1, null, { timeout: WAIT }) }          // the cards are made as they come into view, so each is brought there once; the one that is not a picture keeps its sign
    for (const size of [100, 200]) {
        const large = () => page.evaluate(s => { document.documentElement.style.fontSize = s + '%' }, size), is = kind => look(page, `${at}-${size}-${kind}`)
        await open(page, movie, 'harbour.webm'); await large(); await is('movie'); await open(page, wav(), 'bell.wav'); await large(); await is('sound')
        await open(page, list, 'plans.zip'); await large(); await is('list'); await press(page, 'Read me first.txt'); await is('text'); await page.click('#zip-back'); await press(page, 'bell.wav'); await is('bell'); await page.click('#zip-back'); await press(page, 'secret.txt'); await is('encrypted')
        await open(page, beach, 'beach.zip'); await large(); await seen(); await is('gallery'); await tiles(page).nth(2).click(); await page.waitForSelector('#zip-stage img'); await is('large'); await page.click('#zip-before'); await page.click('#zip-before'); await page.waitForSelector('#file-text'); await is('liar')
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})
