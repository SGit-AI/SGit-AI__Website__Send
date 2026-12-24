#!/usr/bin/env node
/* test_viewers.mjs: what /open/ shows of a file that somebody sent, beyond a picture and a text (issue 399): movies, sound, zips and the pictures in them.
 * Every file is made here, by the browser, by hand or by Python. PART chooses one: media, zip, bomb, gallery, writer, looks.
 *   PART=media node --test tests/test_viewers.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { start, end, visitor, send, api, origin, go, look, saved, WAIT } from './browser.mjs'

const PART = process.env.PART, part = name => !PART || PART === name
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
const VIDEO = ['video/webm;codecs=vp8,opus', 'video/mp4;codecs=vp9,opus']
const EVIL = '<script>window.ran = 1</script><img src=x onerror="window.ran = 1"><b>bold</b>'

if (part('media')) {
    test('a movie and a sound are in the player of the browser, known by their first bytes, and nothing plays by itself', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, webm = await record(page, VIDEO[0]), mp4 = await record(page, VIDEO[1]), m4a = brand(await record(page, 'audio/mp4;codecs=opus', { picture: false }), 'M4A ')
        for (const [bytes, name, tag, kind, type] of [[webm, 'clip.webm', 'video', 'WebM movie', 'video/webm'], [mp4, 'clip.mp4', 'video', 'MP4 movie', 'video/mp4'], [brand(mp4, 'qt  '), 'IMG 0001.MOV', 'video', 'MOV movie', 'video/quicktime'], [webm, 'no ending', 'video', 'WebM movie', 'video/webm'],
            [m4a, 'memo.m4a', 'audio', 'M4A sound', 'audio/mp4'], [mp3, 'song.mp3', 'audio', 'MP3 sound', 'audio/mpeg'], [wav(), 'bell.wav', 'audio', 'WAV sound', 'audio/wav'], [ogg(), 'talk.ogg', 'audio', 'OGG sound', 'audio/ogg']]) {
            await open(page, bytes, name); const at = `#open-box ${tag}`; await page.waitForSelector(at, { timeout: 5000 }).catch(() => assert.fail(`${name}: no player`))
            const is = await page.$eval(at, x => ({ src: x.src, controls: x.controls, auto: x.autoplay, paused: x.paused, preload: x.preload, inline: x.hasAttribute('playsinline'), label: x.getAttribute('aria-label'), long: x.duration > 0, wide: x.videoWidth }))
            assert.match(is.src, /^blob:/); assert.deepEqual([is.controls, is.auto, is.paused, is.preload, is.inline, is.long], [true, false, true, 'metadata', tag === 'video', true], name); assert.equal(is.label, `The ${tag === 'video' ? 'movie' : 'sound'} ${name}`); if (tag === 'video') assert.equal(is.wide, 640)
            assert.match(await page.innerText('#got'), new RegExp(`\\s${kind}, `)); assert.equal(await page.locator('#lies').count(), 0, name)
            await page.$eval(at, x => { x.muted = true; return x.play() }); await page.waitForFunction(at => document.querySelector(at).currentTime > 0, at, { timeout: 5000 })          // and it plays when the person wants it
            assert.ok((await saved(page, () => page.click('#save-file'))).body.equals(bytes))
            const gone = page.evaluate(([at, url]) => { window.kept = document.querySelector(at); location.hash = '#aaaaaaaaaaaa'; return url }, [at, is.src]); await gone; await page.waitForSelector('#key')
            assert.deepEqual(await page.evaluate(async url => [window.kept.paused, window.kept.hasAttribute('src'), await fetch(url).then(() => 'there', () => 'gone')], is.src), [true, false, 'gone'], 'it stops, and its address is given back'); v.faults.length = 0
        }
        await v.context.close()
    })
    test('a sound in the box of a movie is only heard; what the browser cannot play is a name with Save', async () => {
        const v = await visitor(), { page } = v, only = await record(page, 'audio/webm;codecs=opus', { picture: false })
        await open(page, only, 'talk.webm'); assert.equal(await page.locator('#open-box audio').count(), 1); assert.equal(await page.locator('#open-box video').count(), 0); assert.match(await page.innerText('#open-box'), /only hear this one here/)
        for (const [bytes, name, kind] of [[latin('\0\0\0\x18ftypisom\0\0\0\0isommp42 and then nothing'), 'broken.mp4', 'MP4 movie'], [latin('\x1a\x45\xdf\xa3\x01\0\0\0\0\0\0\x1f\x42\x82\x84webm\0'), 'broken.webm', 'WebM movie'], [latin('RIFF\x04\0\0\0WAVE'), 'broken.wav', 'WAV sound'], [latin('ID3\x03\0\0\0\0\0\0'), 'broken.mp3', 'MP3 sound'], [latin('OggS\0\x02'), 'broken.ogg', 'OGG sound']]) {
            await open(page, bytes, name); assert.equal(await page.locator('#open-box :is(audio, video)').count(), 0, name); assert.match(await page.innerText('#got'), new RegExp(`${kind}, which your browser cannot play, ${bytes.length} B`)); assert.match(await page.innerText('#open-box'), /only when you know who sent it/); assert.ok(await page.isVisible('#save-file'))
        }
        // it breaks later, in the player: the page says so there
        await open(page, wav(), 'bell.wav'); await page.focus('#open-box audio'); await page.$eval('#open-box audio', x => x.dispatchEvent(new Event('error'))); assert.match(await page.innerText('.file-player [role=alert]'), /cannot play this/); assert.ok(await page.isVisible('#save-file'))
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a movie that lies: HTML with the name of a movie is only characters, and a picture stays a picture', async () => {
        const v = await visitor(), { page } = v, gif = Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64')
        for (const [name, said] of [['clip.mp4', 'a movie'], ['clip.MOV', 'a movie'], ['song.mp3', 'a sound']]) {
            await open(page, latin(EVIL), name); assert.equal(await page.$eval('#file-text', x => x.textContent), EVIL); assert.equal(await page.locator('#open-box :is(audio, video, img, script)').count(), 0); assert.equal(await page.evaluate(() => window.ran), undefined); assert.match(await page.innerText('#lies'), new RegExp(`\\.${name.split('.')[1].toLowerCase()}, but it is not ${said}\\.`))
            await open(page, gif, name); assert.equal(await page.locator('img.file-picture').count(), 1); assert.match(await page.innerText('#lies'), new RegExp(`not ${said}`))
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
