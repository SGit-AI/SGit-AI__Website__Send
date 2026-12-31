/* test_see_inside.mjs: /tools/see-inside/, "See what is inside a picture" (Issues__Send #977). The viewer is the one of images.tool.sovereignweb.site
 * v0.2.0, copied: every file is held to its files.json, and that to the hash it was published with. The page reaches no address of any kind; its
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
import { start, end, visitor, go, picture, agentFile, noFault, origin, ROOT, WAIT } from './browser.mjs'
import { pt } from './lang.mjs'

const V = path.join(ROOT, 'website/assets/vendor/see-inside/v0.2.0'), FILES = 'ef1f67e57746ed236b4103d1db77f29b857a03f7c8f17be8bf198ac34a16aa3c'
const sha = b => createHash('sha256').update(b).digest('hex')
let photos
before(async () => { await start(); photos = await mkdtemp(path.join(os.tmpdir(), 'photos-')); execFileSync('python3', [path.join(ROOT, 'tests/photos/make.py'), photos]) }, { timeout: WAIT }); after(end)

test('the viewer is v0.2.0 byte for byte: files.json has its published hash, and every file the hash in it; so has the example, kept as a module', async () => {
    const list = await readFile(path.join(V, 'files.json')); assert.equal(sha(list), FILES)
    const { version, sha256 } = JSON.parse(list); assert.equal(version, 'v0.2.0')
    for (const f of ['viewer.mjs', 'viewer.css', 'see-inside.mjs', 'markdown.mjs', 'words.mjs', 'README.md']) assert.equal(sha(await readFile(path.join(V, f))), sha256[f], f)
    const { bytes } = await import(path.join(ROOT, 'website/assets/tools/see-inside-example.mjs')); assert.equal(sha(bytes), sha256['example.png'], 'the example')
    const { readdir } = await import('node:fs/promises'), built = (await readdir(path.join(ROOT, 'www/r'))).map(r => path.join(ROOT, 'www/r', r, 'assets/vendor/see-inside/v0.2.0'))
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

test('in Portuguese, at 390 px: the viewer in its own Portuguese, what Send adds from our lists, and nothing wider than the screen', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/pt/tools/see-inside/'); await page.waitForSelector('#see .si-start', { timeout: WAIT })
    assert.equal(await page.innerText('h1'), pt('See what is inside a picture')); await page.waitForFunction(t => document.querySelector('#see').innerText.includes(t), pt('A picture with a plan'), { timeout: WAIT })
    assert.ok((await page.innerText('#see .si-line')).includes(pt('To put a file inside a picture yourself, use Send:')))
    await page.click('.si-examples button'); await page.waitForSelector('.si-list', { timeout: WAIT })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no wider than the screen')
    assert.deepEqual(v.faults, []); await v.context.close()
})
