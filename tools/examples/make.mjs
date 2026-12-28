/* make.mjs: makes every example of /examples/ again, from files.mjs, with the page of Send itself (Issues__Send #493).
 *
 *   python3 tools/build.py && SEND_API=<checkout> OUT=<a clone of the public vault send-examples> node tools/examples/make.mjs [id ...]
 *
 * The files are drawn and written by code. Then Chromium opens /send/ of this checkout, gives it each file, chooses "In a picture" and a design, and saves the picture that it makes; the messages come
 * from /secret/share/. So an example is what a person would get. Each one is encrypted with new random numbers, so every picture is another one each time. It needs ffmpeg, Playwright and Pillow.
 * It writes <id>.png into OUT, because each is 2.6 MB and not for this repository; a small look at what is inside, website/assets/examples/<id>.webp, and the picture itself, small, send-example-<id>.webp:
 * given.mjs knows that name, and so the small one, dragged or saved, still opens the whole one. A picture with a message is whole in the site, as <id>.webp. Then website/data/examples.json, for the page; and
 * website/assets/app/example-list.js, for /open/?example=<id>. Nothing here reaches a server: push the vault afterwards, and then ask tools/examples/check.mjs. LOOKS=yes opens the pictures that OUT has. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import * as M from '../../tests/browser.mjs'
import { DRAWINGS } from '../../website/assets/secret/drawn/index.mjs'
import { EXAMPLES, MESSAGES, SCENES, tune } from './files.mjs'
import { writeZip } from '../../website/assets/app/zip.js'

if (!process.env.OUT) throw new Error('OUT=<a clone of the public vault>')
const OUT = path.resolve(process.env.OUT), LOOK = path.join(M.ROOT, 'website/assets/examples'), old = process.env.LOOKS === 'yes', DATA = path.join(M.ROOT, 'website/data/examples.json'), only = process.argv.slice(2), box = await mkdtemp(path.join(tmpdir(), 'examples-')), at = f => path.join(box, f)
await mkdir(LOOK, { recursive: true }); await M.start()
const paper = await M.browser.newPage({ viewport: { width: 1600, height: 1067 } }), jpg = {}
const small = async (from, to) => execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\ni = Image.open(sys.argv[1]).convert("RGB"); w, h = i.size; k = min(w / 4, h / 3); a = (w - 4 * k) / 2; i = i.crop((int(a), 0 if h > w else int((h - 3 * k) / 2), int(w - a), int(3 * k) if h > w else int((h + 3 * k) / 2))).resize((640, 480)); i.save(sys.argv[2], quality=74, method=6)', from, to])
for (const [n, s] of Object.entries(SCENES)) { await paper.setContent('<body style="margin:0">' + s.svg()); jpg[n] = await paper.screenshot({ type: 'jpeg', quality: 84 }); await writeFile(at(n + '.jpg'), jpg[n]) }
/** Eight seconds of the harbour: the boats move on the water, the light on it too, and the gulls fly. */
async function film() {
    const FPS = 24, N = 8 * FPS; await paper.setViewportSize({ width: 1280, height: 854 }); await paper.setContent('<body style="margin:0;overflow:hidden">' + SCENES.harbour.svg().replace('width="1600" height="1067"', 'width="1280" height="854"'))
    await paper.evaluate(() => { const g = [...document.querySelectorAll('svg > g[transform]')].slice(3); window.boats = g.map(e => [e, ...e.getAttribute('transform').match(/-?[\d.]+/g).map(Number)]); window.light = [...document.querySelectorAll('rect[opacity]')].map((e, i) => [e, +e.getAttribute('x'), i]); window.birds = [...document.querySelectorAll('path[stroke-linecap]')] })
    for (let f = 0; f < N; f++) { const t = f / FPS; await paper.evaluate(t => { boats.forEach(([e, x, y, s], i) => e.setAttribute('transform', `translate(${x + (i === 2 ? -26 : i === 1 ? 9 : 0) * t} ${y + Math.sin(t * 1.5 + i * 2) * 4}) rotate(${Math.sin(t * 1.2 + i) * 1.2}) scale(${s})`)); light.forEach(([e, x, i]) => e.setAttribute('x', x + Math.sin(t * 1.6 + i) * 9)); birds.forEach((e, i) => e.setAttribute('transform', `translate(${t * (20 + i * 5)} ${Math.sin(t * 2 + i) * 9})`)) }, t); await paper.screenshot({ path: at(`f${String(f).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 92 }) }
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', at('f%03d.jpg'), '-i', at('tune.wav'), '-t', '8', '-c:v', 'libx264', '-crf', '27', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', at('film.mp4')]); await paper.setViewportSize({ width: 1600, height: 1067 }); return readFile(at('film.mp4'))
}
await writeFile(at('tune.wav'), tune()); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', at('tune.wav'), '-b:a', '64k', at('tune.mp3')])
const zips = new Map(), zip = files => { const key = Symbol(); zips.set(key, files); return key }
const all = EXAMPLES({ jpg, zip, mp3: await readFile(at('tune.mp3')), mp4: !only.length || only.includes('film') ? await film() : Buffer.alloc(0) })
for (const e of all) if (typeof e.bytes === 'symbol') { const made = await writeZip(zips.get(e.bytes).map(([name, b]) => ({ name, path: name, bytes: new Uint8Array(b), file: new File([b], name), size: b.length }))); e.bytes = Buffer.from(made instanceof Uint8Array ? made : await (made.blob ?? made).arrayBuffer()) }

const { key, examples: list, messages: said = [], closed = [] } = JSON.parse(await readFile(DATA, 'utf8')), done = Object.fromEntries([...list, ...said].map(e => [e.id, e])), skips = e => only.length && !only.includes(e.id)
/** Smaller, as WebP. */
const webp = (from, to, width, quality) => execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\ni = Image.open(sys.argv[1]).convert("RGB"); w = int(sys.argv[3]); i.resize((w, round(i.height * w / i.width)), Image.LANCZOS).save(sys.argv[2], quality=int(sys.argv[4]), method=6)', from, to, String(width), String(quality)])
for (const e of all) {
    if (skips(e)) continue
    let png
    if (old) png = await readFile(path.join(OUT, e.id + '.png'))
    else {
        const v = await M.visitor(), { page } = v; await M.toSend(page); await page.setInputFiles('#file', { name: e.name, mimeType: e.type, buffer: e.bytes }); await page.check('input[name=via][value=picture]'); await M.choice(page, 'input[name=who][value=open]')
        await page.click('#go'); await page.waitForSelector('#give-save', { timeout: 120000 }); await page.click('#designs summary')
        if (jpg[e.art]) await page.setInputFiles('#design-photo', { name: 'art.jpg', mimeType: 'image/jpeg', buffer: jpg[e.art] }); else await page.click(`[data-design=${e.art}]`)
        await page.waitForFunction(() => /^Now with this design/.test(document.querySelector('#design-says').textContent), null, { timeout: 120000 }); png = (await M.saved(page, () => page.click('#give-save'))).body
        await writeFile(path.join(OUT, e.id + '.png'), png); await v.context.close()
    }
    await writeFile(at('whole.png'), png); webp(at('whole.png'), path.join(LOOK, `send-example-${e.id}.webp`), 420, 76)
    // opened again, in a new browser, as somebody would: what is seen there is the small look
    const w = await M.visitor({ viewport: { width: 900, height: 1400 }, deviceScaleFactor: 2 }), p = w.page
    await M.toOpen(p); await p.setInputFiles('#open-picture', M.picture(png)); await p.waitForSelector('#save-file', { timeout: 120000 }); await p.waitForTimeout(1200); const top = await p.locator('#open-box > *').first().boundingBox()
    await p.screenshot({ path: at('look.png'), clip: { x: top.x - 6, y: top.y - 6, width: top.width + 12, height: Math.round((top.width + 12) * .75) } }); await small(at('look.png'), path.join(LOOK, e.id + '.webp'))
    const got = await M.saved(p, () => p.click('#save-file')); if (!old && !got.body.equals(e.bytes) || got.name !== e.name) throw new Error(`${e.id}: another file came out`)
    await w.context.close()
    done[e.id] = { id: e.id, title: e.title, says: e.says, file: e.name, bytes: e.bytes.length, picture: png.length, sha256: createHash('sha256').update(png).digest('hex') }; console.log(e.id, e.bytes.length, '->', png.length)
}
for (const e of MESSAGES) {
    if (skips(e)) continue
    const v = await M.visitor(), { page } = v; await M.go(page, '/secret/share/'); await page.waitForSelector('#make'); await page.fill('#secret', e.secret); if (await page.isChecked('#lock')) await page.locator('#lock').evaluate(x => x.click())
    const n = DRAWINGS.findIndex(d => d.id === e.id); await page.evaluate(n => { const d = document.querySelector('input[name=days][value="30"]'); d.value = '0'; d.click(); document.querySelector(`input[name=artwork][value="${n}"]`).click() }, n)          // an example has no end: the page does not offer that, and the format has it
    await page.waitForFunction(() => /no end date/.test(document.querySelector('#card').alt), null, { timeout: 30000 }); await page.waitForTimeout(1500)
    await writeFile(at('card.png'), Buffer.from((await page.evaluate(() => { const i = document.querySelector('#card'), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/png') })).split(',')[1], 'base64')); await v.context.close()
    const to = path.join(LOOK, e.id + '.webp'); webp(at('card.png'), to, 720, 62); const file = await readFile(to)
    const w = await M.visitor(), p = w.page; await M.go(p, '/secret/'); await p.waitForSelector('#open'); await p.setInputFiles('#file', { name: e.id + '.webp', mimeType: 'image/webp', buffer: file }); await p.waitForSelector('#read:not([hidden])', { timeout: 60000 }); if (await p.evaluate(() => document.querySelector('#read-text').textContent) !== e.secret) throw new Error(`${e.id}: another text came out`)
    await w.context.close(); done[e.id] = { id: e.id, title: e.title, says: e.says, drawing: DRAWINGS[n].name, picture: file.length }; console.log(e.id, '->', file.length)
}
const of = a => a.map(e => done[e.id]).filter(Boolean), now = of(all)
await writeFile(DATA, JSON.stringify({ note: 'Made by tools/examples/make.mjs. Do not edit: change tools/examples/files.mjs.', key, examples: now, messages: of(MESSAGES), closed }, null, 1) + '\n')
await writeFile(path.join(M.ROOT, 'website/assets/app/example-list.js'), `/* example-list.js: made by tools/examples/make.mjs. Do not edit. The public vault with the examples, and the SHA-256 of each picture. */\nexport const KEY = '${key}'\nexport const SUMS = {\n${now.map(e => `    ${e.id}: '${e.sha256}',`).join('\n')}\n}\n/** With a message: whole in the site, as assets/examples/<id>.webp. */\nexport const MESSAGES = ${JSON.stringify(MESSAGES.map(e => e.id)).replaceAll('"', "'").replaceAll(',', ', ')}\n/** Three that do not open, made by tools/examples/closed.mjs (#722). */\nexport const CLOSED = ${JSON.stringify(closed.map(e => e.id)).replaceAll('"', "'").replaceAll(',', ', ')}\n`)
await M.end(); await rm(box, { recursive: true, force: true })
