/* test_see_inside.mjs: /tools/see-inside/, "See what is inside a picture" (Issues__Send #977). The viewer is the one of images.tool.sovereignweb.site
 * v0.2.1, copied: every file is held to its files.json, and that to the hash it was published with. The page reaches no address of any kind; its
 * example shows the three files behind it; a picture of Send says so, and "Open it" takes it to /open/; a photo goes to the photo tool. In English
 * and Portuguese, at 1280 and 390 px. Every picture here is made up: the example of the viewer, a test agent's public key, a photo of tests/photos.
 *
 *   node --test tests/test_see_inside.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { deflateSync, crc32 } from 'node:zlib'
import { start, end, visitor, go, saved, picture, agentFile, noFault, origin, ROOT, WAIT } from './browser.mjs'
import { pt } from './lang.mjs'

const V = path.join(ROOT, 'website/assets/vendor/see-inside/v0.2.1'), FILES = '820aa8a5f3e62c8ebcd66feb4b52eb340005aa841392eb222c00b3b9a6610488'
const sha = b => createHash('sha256').update(b).digest('hex')
/** A picture of 40 by 30 dots with nothing in it. */
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]) }, HEAD = Buffer.alloc(13); HEAD.writeUInt32BE(40); HEAD.writeUInt32BE(30, 4); HEAD.set([8, 2], 8)
const PLAIN = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', HEAD), chunk('IDAT', deflateSync(Buffer.alloc(121 * 30, 90))), chunk('IEND', Buffer.alloc(0))])
let photos
before(async () => { await start(); photos = await mkdtemp(path.join(os.tmpdir(), 'photos-')); execFileSync('python3', [path.join(ROOT, 'tests/photos/make.py'), photos]) }, { timeout: WAIT }); after(end)

test('the viewer is v0.2.1 byte for byte: files.json has its published hash, and every file the hash in it; so has the example, kept as a module', async () => {
    const list = await readFile(path.join(V, 'files.json')); assert.equal(sha(list), FILES)
    const { version, sha256 } = JSON.parse(list); assert.equal(version, 'v0.2.1')
    for (const f of ['viewer.mjs', 'viewer.css', 'see-inside.mjs', 'markdown.mjs', 'words.mjs', 'README.md']) assert.equal(sha(await readFile(path.join(V, f))), sha256[f], f)
    const { bytes } = await import(path.join(ROOT, 'website/assets/tools/see-inside-example.mjs')); assert.equal(sha(bytes), sha256['example.png'], 'the example')
    const { readdir } = await import('node:fs/promises'), built = (await readdir(path.join(ROOT, 'www/r'))).map(r => path.join(ROOT, 'www/r', r, 'assets/vendor/see-inside/v0.2.1'))
    for (const at of built) if (await readFile(path.join(at, 'files.json')).then(() => true, () => false)) for (const f of ['viewer.mjs', 'viewer.css', 'see-inside.mjs', 'markdown.mjs', 'words.mjs']) assert.equal(sha(await readFile(path.join(at, f)).catch(() => Buffer.from(''))), sha256[f], `the build serves ${f} as it was published`)
})

test('the page: no address outside this site, not even our own server; the example shows its three files; it is under Tools', async () => {
    const v = await visitor(), { page } = v; await go(page, '/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT })
    assert.equal(await page.innerText('h1'), 'See what is inside a picture')
    const policy = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content'); assert.doesNotMatch(policy, /connect-src/); assert.match(policy, /default-src 'none'/); assert.match(policy, /trusted-types 'none'/)
    await page.click('.si-examples button'); await page.waitForSelector('.si-list', { timeout: WAIT })
    const list = await page.innerText('.si-list'); for (const f of ['PLAN.md', 'places.csv', 'small.png']) assert.ok(list.includes(f), f)
    assert.deepEqual(v.sent.filter(s => !s.split(' ')[1].startsWith(origin) && !/\/count\//.test(s)), [], 'nothing to any other address')
    await noFault(page, 'see inside, the example', ['wcag2a', 'wcag2aa']); assert.deepEqual(v.faults, []); await v.context.close()
    const w = await visitor(); await go(w.page, '/tools/'); assert.equal(await w.page.locator('a[href="/tools/see-inside/"]').count() > 0, true, 'on the page of the tools'); await w.context.close()
})

test('a picture of Send says so, and "Open it" takes it to /open/, which reads it there; the photo of a camera goes to the photo tool with the photo', async () => {
    const v = await visitor(), { page } = v; await go(page, '/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT })
    await page.setInputFiles('#see input[type=file]', picture(await agentFile('lamp/public-key.png'), 'lamp.png')); await page.waitForSelector('#see-ours', { timeout: WAIT })
    assert.match(await page.innerText('#see-ours'), /^This is a picture of Send\./); await page.click('#see-open'); await page.waitForURL('**/open/**', { timeout: WAIT })
    await page.waitForFunction(() => /public key/i.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: WAIT })
    await go(page, '/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT })
    await page.setInputFiles('#see input[type=file]', picture(await readFile(path.join(photos, 'android.jpg')), 'android.jpg', 'image/jpeg')); await page.waitForSelector('#see .si-list', { timeout: WAIT })
    assert.equal(await page.locator('#see-ours').count(), 0, 'a photo is no picture of Send')
    await page.getByRole('button', { name: 'See what it says, or take it out' }).first().click(); await page.waitForURL('**/tools/photo-data/', { timeout: WAIT })
    await page.waitForFunction(() => /MadeUp/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: WAIT })
    await go(page, '/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT })          // a PNG keeps its kind in its name on the way (cl-1.send.tools)
    await page.setInputFiles('#see input[type=file]', picture(await readFile(path.join(photos, 'photo.png')), 'photo.png', 'image/png')); await page.waitForSelector('#see .si-list', { timeout: WAIT })
    await page.getByRole('button', { name: 'See what it says, or take it out' }).first().click(); await page.waitForURL('**/tools/photo-data/', { timeout: WAIT })
    await page.waitForFunction(() => /photo\.png/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: WAIT })
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a file in a picture, made by the box that sends: it is said to be of Send, not that nothing is in it, and "Open it" opens the file; the next picture has the words of the viewer again; and in Portuguese', async () => {
    const v = await visitor({ server: false }), { page } = v; await go(page, '/'); await page.setInputFiles('#file', { name: 'note-for-maren.txt', mimeType: 'text/plain', buffer: Buffer.from('A made-up note') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #give-save', { timeout: WAIT })
    const png = (await saved(page, () => page.click('#give-save'))).body, cut = Buffer.from(png); cut[Math.floor(cut.length / 2)] ^= 255
    const see = async (name, buffer) => { await page.setInputFiles('#see input[type=file]', picture(buffer, name)); await page.waitForFunction(n => document.querySelector('#see .si-panel') && document.querySelector('#see').innerText.includes(n), name, { timeout: WAIT }); return page.innerText('#see .si-panel') }
    for (const [at, say, words, plain] of [['/tools/see-inside/', t => t, /^0\s+things found/], ['/pt/tools/see-inside/', pt, /^0\s/]].map(([a, s, p]) => [a, s, ['files or notes in the open', 'But something encrypted is in its drawing.', 'This is a picture of Send.'], p])) {
        await go(page, at); await page.waitForSelector('#see .si-start', { timeout: WAIT }); const text = await see('a-file-for-you.png', png); for (const w of words) assert.ok(text.includes(say(w)), `${at}: ${w}`)
        await page.click('#see .si-stage .si-button'); await page.waitForSelector('#see .si-start', { timeout: WAIT }).catch(() => {}); const none = await see('empty.png', PLAIN); assert.match(none, plain); for (const w of words) assert.ok(!none.includes(say(w)), `${at}, a picture that is not ours: ${w}`)
    }
    assert.ok((await see('changed.png', cut)).includes(pt('This is a picture of Send.')), 'one that was changed on its way is ours too'); await go(page, '/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT }); await see('a-file-for-you.png', png)
    await page.click('#see-open'); await page.waitForURL('**/open/**', { timeout: WAIT }); await page.waitForFunction(() => document.querySelector('main').innerText.includes('note-for-maren.txt'), null, { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
})

test('in Portuguese, at 390 px: the viewer in its own Portuguese, what Send adds from our lists, and nothing wider than the screen', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/pt/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT })
    assert.equal(await page.innerText('h1'), pt('See what is inside a picture')); await page.waitForFunction(t => document.querySelector('#see').innerText.includes(t), pt('A picture with a plan'), { timeout: WAIT })
    assert.ok((await page.innerText('#see .si-line')).includes(pt('To put a file inside a picture yourself, use Send:')))
    await page.click('.si-examples button'); await page.waitForSelector('.si-list', { timeout: WAIT })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no wider than the screen')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a photo whose only note is of a program (XMP) has the way to the photo tool too, and its name goes along: with no hidden sign, and with the ending of what it is (#1086)', async () => {
    const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" dc:source="MadeUp"/></rdf:RDF></x:xmpmeta>'
    const at = PLAIN.length - 12, noted = Buffer.concat([PLAIN.subarray(0, at), chunk('iTXt', Buffer.from('XML:com.adobe.xmp\0\0\0\0\0' + xmp)), PLAIN.subarray(at)])
    for (const [name, want] of [['At the lake.png', 'At the lake.png'], ['A <b>lake</b>\u202Egnp.jpg', 'A <b>lake<b>gnp.png']]) {
        const v = await visitor(), { page } = v; await go(page, '/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT })
        await page.setInputFiles('#see input[type=file]', picture(noted, name)); await page.waitForSelector('#see .si-list', { timeout: WAIT })
        await page.getByRole('button', { name: 'See what it says, or take it out' }).first().click(); await page.waitForURL('**/tools/photo-data/', { timeout: WAIT })
        await page.waitForFunction(w => (document.querySelector('main')?.innerText ?? '').includes(w), want, { timeout: WAIT })
        assert.equal(await page.locator('main b', { hasText: /^lake/ }).count(), 0, 'a name is text, and never a part of the page'); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
