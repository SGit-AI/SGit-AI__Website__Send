/* test_lang_home.mjs: /pt/, the home page in Portuguese, all the way (Issues__Send #581): a secret, a file and a photo, each way that they go, a person's key, a swap, and what is ready to send to a friend.
 * No English word is on any screen, and what somebody typed is not touched.
 *
 *   node --test tests/test_lang_home.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ROOT, WAIT, choice, end, go, look, start, visitor } from './browser.mjs'
import { english, pt } from './lang.mjs'

let photos
before(async () => { await start(); photos = await mkdtemp(path.join(os.tmpdir(), 'photos-')); execFileSync('python3', [path.join(ROOT, 'tests/photos/make.py'), photos]) })
after(async () => { await end(); await rm(photos, { recursive: true, force: true }) })
const PT = { locale: 'pt-PT', viewport: { width: 390, height: 844 } }, DRAWINGS = ['Saturn', 'Monarch', 'Alpine', 'Liftoff', 'Blossom', 'Double helix', 'Balloon', 'Daylight', 'Aurora', 'Gmail', 'zip', 'files.zip', 'send.sgit.ai/open/']
const home = async (options = {}) => { const v = await visitor({ ...PT, ...options }); await go(v.page, '/pt/'); await v.page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); return v }
/** The six words, the short names of a file and the like stand in a tag of their own: they are not ours to change. */
const none = async (page, where, ...theirs) => assert.deepEqual(await english(page, ...DRAWINGS, ...theirs, ...await page.locator('.mono, [translate=no], .name-short span, #give-words, #hand-words').allTextContents()), [], where)
const unfold = async page => { for (const d of await page.locator('#send-form details:not([open]):visible > summary, #result details:not([open]):visible > summary').all()) await d.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(400) }
const areas = page => page.locator('textarea').evaluateAll(l => l.map(x => x.value))

test('a secret: typed, each choice of who can open it, the picture, and the message for a friend', async () => {
    const v = await home(), { page } = v, mine = 'Open it'; await none(page, 'the first screen'); await page.fill('#start-text', mine); await page.waitForSelector('#live-card[src]', { timeout: WAIT }); await page.waitForTimeout(1200); await none(page, 'typed', mine); await unfold(page); await none(page, 'more choices', mine)
    for (const who of ['passphrase', 'person']) { await choice(page, `input[name=who][value=${who}]`); await page.waitForTimeout(700); await none(page, who, mine) } await page.click('#go'); await page.waitForTimeout(400); await none(page, 'nobody chosen', mine)
    await choice(page, 'input[name=who][value=open]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); await page.waitForTimeout(1200); await none(page, 'the picture', mine); await unfold(page); await none(page, 'the picture, all of it', mine)
    const ready = await areas(page); assert.ok(ready.some(x => x.startsWith(pt('I sent you a secret as a picture. Save the picture, then open it here: {}', '')) && x.endsWith(pt('Please do not pass the picture on.'))), 'the message for the friend'); assert.deepEqual(v.faults, []); await v.context.close()
})
for (const [what, name] of [['a file', 'Copy.txt'], ['a photo', 'IMG_20261225_101112.jpg']]) for (const token of [false, true]) test(`${what}, ${token ? 'through Send, with a passphrase' : 'in a picture'}`, async () => {
    const v = await home({ token }), { page } = v, buffer = what === 'a file' ? Buffer.from('Save it') : await readFile(path.join(photos, 'iphone.jpg')), mine = [name, 'Save it', 'photo.jpg']
    await page.setInputFiles('#send-form #file', { name, mimeType: what === 'a file' ? 'text/plain' : 'image/jpeg', buffer }); await page.waitForFunction(() => document.querySelector('#picked')?.textContent, null, { timeout: WAIT }); await page.waitForTimeout(1500); await none(page, 'chosen', ...mine); await unfold(page); await none(page, 'more choices', ...mine)
    if (what === 'a photo') { assert.ok(await page.locator('#photo-as-is').isVisible()); await page.click('#photo-as-is'); await none(page, 'as it is', ...mine); await page.click('#photo-as-is'); await page.click('#photo-name'); await none(page, 'with another name', ...mine) }
    for (const via of token ? ['google', 'picture', 'transfer'] : ['google', 'picture']) { await choice(page, `input[name=via][value=${via}]`); await page.waitForTimeout(300); await none(page, 'by ' + via, ...mine) }
    if (token) await choice(page, 'input[name=who][value=passphrase]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); await page.waitForTimeout(2000); const words = await page.locator('#result b, #result strong').allTextContents(); await none(page, 'it is ready', ...mine, ...words); await unfold(page); await none(page, 'it is ready, all of it', ...mine, ...words)
    assert.deepEqual(v.faults, []); await v.context.close()
})
test('a key of somebody, several files, and a swap', async () => {
    const v = await home(), { page } = v; await page.fill('#start-text', 'x1'); await page.waitForTimeout(600); await unfold(page); await choice(page, 'input[name=who][value=person]'); assert.ok((await areas(page)).some(x => x.includes('/keys/') && !/Please open/.test(x)), 'what one asks a friend for'); await none(page, 'a person', 'x1'); await v.context.close()
    const w = await home(), files = [1, 2, 3].map(n => ({ name: `a${n}.txt`, mimeType: 'text/plain', buffer: Buffer.from('x' + n) })); await w.page.setInputFiles('#send-form #file', files); await w.page.waitForFunction(() => /zip/.test(document.querySelector('#picked')?.textContent), null, { timeout: WAIT }); await w.page.waitForTimeout(800); await none(w.page, 'three files', ...files.map(f => f.name)); await w.context.close()
    const big = await home(); await big.page.setInputFiles('#send-form #file', { name: 'a4.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(22e6) }); await choice(big.page, 'input[name=via][value=picture]'); await big.page.waitForSelector('#many-note:not(.hidden)', { timeout: WAIT }); await none(big.page, 'too large', 'a4.bin', 'bin'); await big.context.close()
    for (const once of [false, true]) { const s = await home(), p = s.page; await p.click('#swap-keys'); await p.waitForSelector('#swap-make', { timeout: WAIT }); if (once) await p.check('#swap-once'); await none(p, 'a name'); await p.fill('#swap-first-name', 'Done'); await p.click('#swap-make'); await p.waitForSelector('#swap-picture img', { timeout: WAIT }); await p.waitForTimeout(600); await none(p, 'the card', 'Done'); assert.equal(await p.locator('#swap-once-until').count(), once ? 1 : 0); assert.deepEqual(s.faults, []); await s.context.close() }          // to keep, and for one exchange (#574 A3)
})
for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) for (const colorScheme of ['light', 'dark']) test(`it looks right: ${name}, ${colorScheme}`, async () => {
    const v = await home({ viewport, colorScheme }), { page } = v; await page.evaluate(async () => { for (const i of document.images) if (i.src && i.checkVisibility()) { i.loading = 'eager'; await i.decode().catch(() => {}) } }); await look(page, `pt-home-${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close()
})
