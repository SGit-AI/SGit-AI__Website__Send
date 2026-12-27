/* test_media.mjs: /admin/media/, the films, carousels, pictures and logos to see, approve and download (Issues__Send #501). The page is tested with a vault of its own on the server in
 * memory, which has a small made-up file for each one in the list. tools/media-files.mjs --check looks at the real vault, every day.
 *
 *   node --test tests/test_media.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, start, end, api, send, visitor, go, look, says, saved } from './browser.mjs'

const json = async f => JSON.parse(await readFile(path.join(ROOT, 'website/data', f), 'utf8')), media = await json('media.json'), { files } = await json('media-files.json')
const DOT = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'), body = f => /\.(png|jpg|webp)$/.test(f) ? DOT : Buffer.from(`made up: ${f}`)
let key
before(async () => {
    await start()
    const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')).release, lib = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin, 'tests/_lib.mjs')
    ;(await import(lib)).loadVaultLibrary(); await send.vault.ready()
    const made = await send.vault.createVault(send.vault.client({ endpoint: api.base, accessToken: api.token }), { name: 'made up' }); key = made.readKey
    for (const f of Object.keys(files)) { const at = f.lastIndexOf('/'); await send.vault.writeFile(made.vault, '/' + f.slice(0, at), f.slice(at + 1), new Uint8Array(body(f))) }
    await send.vault.publish(made.vault)
})
after(end)
/** The page, with the vault of this test, and the sums of its made-up files. */
const sums = Object.fromEntries(Object.keys(files).map(f => [f, createHash('sha256').update(body(f)).digest('hex')]))
async function open({ wrong = [], ...options } = {}) {
    const v = await visitor(options), own = { ...sums, ...Object.fromEntries(wrong.map(f => [f, '0'.repeat(64)])) }; await go(v.page, '/admin/media/'); await v.page.waitForSelector('#kinds:not([hidden])')
    await v.page.evaluate(([k, s]) => Object.assign(document.querySelector('#media').dataset, { key: k, sums: s }), [key, JSON.stringify(own)]); return v
}

test('what waits for Dinis comes first, every piece is on the page once, and nothing is asked of a server before a press', async () => {
    const v = await open(), { page } = v
    assert.deepEqual(await page.locator('.m-part h2').allInnerTexts(), ['Waiting for you', 'The brand', 'Approved', 'Posted', 'Old, do not use'])
    for (const i of media.items) assert.equal(await page.locator(`${i.brand ? '#brand' : '#' + i.state} #m-${i.id}`).count(), 1, i.id)
    assert.equal(await page.locator('.m-one').count(), media.items.length); assert.deepEqual(v.sent.filter(s => s.includes(api.base)), []); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a film plays, a carousel is seen large, and each is downloaded with its own name, once from the vault', async () => {
    const v = await open(), { page } = v, reads = () => v.sent.filter(s => s.startsWith('GET ' + api.base)).length
    const film = page.locator('#m-372-words'); await film.getByRole('button', { name: 'Play, tall' }).click(); await film.locator('video[src^="blob:"]').waitFor({ timeout: WAIT }); assert.equal(await film.locator('.m-see img').count(), 0)
    assert.equal(await film.locator('video').getAttribute('aria-label'), 'The picture in the chat, the words on a call')
    const before = reads(); await film.getByText('Download', { exact: true }).click(); const got = await saved(page, () => film.getByRole('button', { name: /^Tall/ }).click())
    assert.equal(got.name, 'send-words-tall.mp4'); assert.deepEqual(got.body, body('372-how-send-works/words/tall.mp4')); assert.equal(reads(), before, 'what was seen is not asked for again')
    const c = page.locator('#m-188'); await c.getByRole('button', { name: 'See all 7, large' }).click(); await c.locator('.m-strip img').nth(6).waitFor({ timeout: WAIT, state: 'attached' }); assert.equal(await c.locator('.m-strip img').count(), 7); await says(page, '#m-188 .m-says', /Slide sideways/)
    const card = await saved(page, () => page.locator('#m-cards li').filter({ hasText: 'Monarch' }).getByRole('button').click()); assert.equal(card.name, 'send-monarch.png'); assert.deepEqual(card.body, DOT); await v.context.close()
})
test('Yes and "Change this" copy one line with the name and the version, and send nothing', async () => {
    const v = await open(), { page } = v, one = page.locator('#m-189'), clip = () => page.evaluate(() => navigator.clipboard.readText())
    await one.getByRole('button', { name: 'Yes, use it' }).click(); await says(page, '#m-189 .m-says', /paste it in your session/); assert.equal(await clip(), 'What we cannot see (189, version 26 December): yes, use it.')
    await one.getByRole('button', { name: 'Change this' }).click(); await page.waitForTimeout(200); assert.equal(await clip(), 'What we cannot see (189, version 26 December): please change this: ')
    await one.getByText('Text for the post').click(); await one.getByRole('button', { name: 'Copy the text' }).click(); await page.waitForTimeout(200); assert.equal(await clip(), media.items.find(i => i.id === '189').text)
    await page.locator('.m-colours button').first().click(); await page.waitForTimeout(200); assert.equal(await clip(), media.colours[0].hex)
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')) }); await page.locator('#m-190').getByRole('button', { name: 'Yes, use it' }).click(); await says(page, '#m-190 .m-says', /Copy this line.*Four ways to use Send \(190/)
    assert.deepEqual(v.sent.filter(s => s.includes(api.base)), []); await v.context.close()
})
test('only one kind, and all of them again; and a file that does not come says so, and can be asked for again', async () => {
    const v = await open(), { page } = v
    await page.locator('#kinds').getByRole('button', { name: 'Carousels' }).click(); assert.deepEqual(await page.locator('.m-one:visible').evaluateAll(a => [...new Set(a.map(x => x.dataset.kind))]), ['carousel']); assert.equal(await page.locator('#old').isVisible(), false)
    await page.locator('#kinds').getByRole('button', { name: 'All' }).click(); assert.equal(await page.locator('.m-one:visible').count(), media.items.length)
    await v.context.route(`${api.base}/**`, r => r.abort()); const b = page.locator('#m-372-mine').getByRole('button', { name: 'Play, wide' }); await b.click(); await says(page, '#m-372-mine .m-says', /It did not come/)
    await v.context.unroute(`${api.base}/**`); await b.click(); await page.locator('#m-372-mine video').waitFor({ timeout: WAIT }); await v.context.close()
})
test('the links to the parts go with what is shown: for every kind the number is right and the place is there, with the keyboard too, and All brings back what was there (#527)', async () => {
    const v = await open(), { page } = v, state = () => page.evaluate(() => [...document.querySelectorAll('.m-jump li')].map(li => { const a = li.querySelector('a'), part = document.querySelector(a.getAttribute('href')); return { to: part.id, link: li.checkVisibility(), part: part.checkVisibility(), says: Number(a.querySelector('b').textContent), are: [...part.querySelectorAll('.m-one')].filter(x => x.checkVisibility()).length } }))
    const was = await state(), names = await page.locator('#kinds button').allInnerTexts(); assert.ok(was.every(x => x.link && x.part && x.says === x.are), JSON.stringify(was)); assert.ok(names.length > 2)
    for (const name of names.slice(1)) {
        await page.locator('#kinds').getByRole('button', { name, exact: true }).click(); const now = await state()
        for (const x of now) { assert.equal(x.link, x.part, `${name}: ${x.to}`); assert.equal(x.part, x.are > 0, `${name}: ${x.to}`); if (x.link) assert.equal(x.says, x.are, `${name}: ${x.to}`) }
        const link = page.locator('.m-jump a:visible').last(), to = await link.getAttribute('href'); await link.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150); assert.ok(await page.locator(to).evaluate(e => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.top < innerHeight && r.bottom > 0 }), `${name}: ${to}`)
    }
    const chosen = page.locator('#kinds [aria-pressed=true]'); await chosen.hover(); await page.waitForTimeout(300); const colour = () => chosen.evaluate(b => getComputedStyle(b).backgroundColor), under = await colour(); await page.mouse.move(2, 2); await page.waitForTimeout(300); assert.equal(under, await colour(), 'the chosen one is still dark under the mouse, so its light words are readable')
    await page.locator('#kinds').getByRole('button', { name: names[0], exact: true }).click(); assert.deepEqual(await state(), was); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a file in the vault that is not the one on our list is not shown and not saved', async () => {
    const v = await open({ wrong: ['372-how-send-works/words/tall.mp4'] }), film = v.page.locator('#m-372-words'); let saves = 0; v.page.on('download', () => saves++)
    await film.getByRole('button', { name: 'Play, tall' }).click(); await says(v.page, '#m-372-words .m-says', /not the one on our list/); assert.equal(await film.locator('video').count(), 0)
    await film.getByText('Download', { exact: true }).click(); await film.getByRole('button', { name: /^Tall/ }).click(); await says(v.page, '#m-372-words .m-says', /not the one on our list/); assert.equal(saves, 0)
    await film.getByRole('button', { name: 'Play, wide' }).click(); await film.locator('video').waitFor({ timeout: WAIT }); await v.context.close()
})
test('the check of the list stops what is not complete', () => {
    const wrong = change => execFileSync('python3', ['-c', `import sys, json; sys.path.insert(0, 'tools'); import media\nd, f = media.load(); i = next(x for x in d['items'] if x['id'] == '188')\n${change}\nprint('\\n'.join(media.problems(d, f)))`], { cwd: ROOT }).toString().trim()
    assert.equal(wrong('pass'), '')
    for (const [change, want] of [["i['get'][0]['file'] = 'nowhere.pdf'", /nowhere\.pdf is not in the vault/], ["del i['licence']", /no licence/], ["i['text'] = 'Look at this.'", /made with AI, and the text for the post does not say so/], ["del i['ai']", /ai is true or false/], ["i['issue'] = '1\"><b>'", /the issue is a number/], ["i['used'] = [{'href': 'javascript:1', 'title': 'x'}]", /a link begins with/], ["i['used'] = [{'href': '//example.org', 'title': 'x'}]", /a link begins with/], ["i['preview'] = 'none.webp'", /no small picture/], ["del i['alt']", /no words for people who cannot see/], ["i['state'] = 'posted'", /does not say where/], ["i['state'] = 'old'", /does not say why/], ["i['state'] = 'approved'; i['out'] = 'x'", /out of date/], ["i['id'] = '189'", /there twice/]]) assert.match(wrong(change), want, change)
})
for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) for (const colorScheme of ['light', 'dark']) test(`it looks right: ${name}, ${colorScheme}`, async () => {
    const v = await open({ viewport, colorScheme }); await v.page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode() } }); await look(v.page, `media-${name}-${colorScheme}`)
    await v.page.locator('#m-187').getByRole('button', { name: 'See all 6, large' }).click(); await v.page.locator('#m-187 .m-strip').waitFor({ timeout: WAIT }); await look(v.page, `media-${name}-${colorScheme}-strip`); assert.deepEqual(v.faults, []); await v.context.close()
})
