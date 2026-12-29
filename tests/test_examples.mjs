/* test_examples.mjs: /examples/, files and messages in pictures, to open, to drag and to download, and /open/?example=<name> (Issues__Send #493). The whole pictures of the files are in a
 * public vault. Here there is a vault of this test on the server in memory: with a picture that Send makes now, and a small one for the others. The messages are the real ones, from the site.
 * tools/examples/check.mjs asks the real vault, every day.
 *
 *   node --test tests/test_examples.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, origin, start, end, api, send, visitor, go, toSend, choice, look, says, saved } from './browser.mjs'

import { MESSAGES, CLOSED } from '../tools/examples/files.mjs'

const { examples, messages, closed } = JSON.parse(await readFile(path.join(ROOT, 'website/data/examples.json'), 'utf8')), NOTES = Buffer.from('# Six days\n\nBring a **warm** jacket.\n')
const files = Object.fromEntries(examples.map(e => [e.id, Buffer.from('made up: ' + e.id)])), sum = b => createHash('sha256').update(b).digest('hex'); let key
async function inPicture() {
    const { context, page } = await visitor(); await toSend(page); await page.setInputFiles('#file', { name: 'notes.md', mimeType: 'text/markdown', buffer: NOTES }); await page.check('input[name=via][value=picture]'); await choice(page, 'input[name=who][value=open]')
    await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT }); const { body } = await saved(page, () => page.click('#give-save')); await context.close(); return body
}
before(async () => {
    await start(); files.notes = await inPicture()
    const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')).release, lib = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin, 'tests/_lib.mjs')
    ;(await import(lib)).loadVaultLibrary(); await send.vault.ready()
    const made = await send.vault.createVault(send.vault.client({ endpoint: api.base, accessToken: api.token }), { name: 'made up' }); key = made.readKey
    for (const [id, b] of Object.entries(files)) await send.vault.writeFile(made.vault, '/', id + '.png', new Uint8Array(b))
    await send.vault.publish(made.vault)
})
after(end)
/** A visitor whose /open/ knows the vault of this test. wrong: the name of an example whose picture is not the one on the list. */
async function one({ wrong, ...options } = {}) {
    const v = await visitor(options), sums = Object.fromEntries(Object.entries(files).map(([id, b]) => [id, id === wrong ? '0'.repeat(64) : sum(b)]))
    await v.context.route('**/assets/app/example-list.js', r => r.fulfill({ contentType: 'text/javascript', body: `export const KEY = ${JSON.stringify(key)}, SUMS = ${JSON.stringify(sums)}, MESSAGES = ${JSON.stringify(messages.map(m => m.id))}, CLOSED = ${JSON.stringify(closed.map(m => m.id))}` })); v.sums = sums; return v
}
const list = async v => { await go(v.page, '/examples/'); await v.page.waitForLoadState('networkidle'); await v.page.evaluate(([k, s]) => Object.assign(document.querySelector('#media').dataset, { key: k, sums: s }), [key, JSON.stringify(Object.fromEntries(Object.entries(v.sums).map(([id, s]) => [`/${id}.png`, s])))]) }

/** What a browser gives along when a picture is dragged from another window of the site: its address, and no file. */
const drop = (page, src, at = 'body') => page.evaluate(async ([src, at]) => { const d = new DataTransfer(), to = document.querySelector(at); d.setData('text/uri-list', src); d.setData('text/html', `<img src="${src}" alt="x">`); for (const k of ['dragenter', 'dragover', 'drop']) { to.dispatchEvent(new DragEvent(k, { bubbles: true, cancelable: true, dataTransfer: d })); if (k !== 'drop') await new Promise(ok => setTimeout(ok, 300)) } }, [new URL(src, page.url()).href, at])
const read = async (page, want) => { await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await page.evaluate(() => document.querySelector('#read-text').textContent), want) }

test('every example is there once, with what is inside it and its ways, and nothing is asked of a server before a press', async () => {
    const v = await one(), { page } = v; await list(v)
    assert.deepEqual(await page.locator('.m-one').evaluateAll(a => a.map(x => x.id)), [...examples, ...messages, ...closed].map(e => 'x-' + e.id)); assert.deepEqual(messages.map(m => m.id), MESSAGES.map(m => m.id))
    for (const e of [...examples, ...messages]) { const at = page.locator('#x-' + e.id); assert.ok((await at.innerText()).includes(e.file ?? e.says), e.id); for (const a of ['.h-btn', '.x-art']) assert.equal(await at.locator(a).getAttribute('href'), `/open/?example=${e.id}`) }
    assert.deepEqual(v.sent.filter(s => s.includes(api.base)), []); assert.deepEqual(v.faults, [])
    for (const [title, href] of [['Use cases', '/use-cases/'], ['Examples', '/examples/']]) assert.equal(await page.locator(`nav.site .sub a[href="${href}"]`).textContent(), title)
    await v.context.close()
})
test('what is dragged from the page is the picture, and not the link around it', async () => {
    const v = await one(), { page } = v; await list(v)
    await page.evaluate(() => { const t = document.createElement('div'); t.id = 'here'; document.body.append(t); Object.assign(t.style, { position: 'fixed', right: 0, top: '80px', width: '200px', height: '200px', zIndex: 999 }); t.ondragover = e => e.preventDefault(); t.ondrop = e => { e.preventDefault(); window.got = e.dataTransfer.getData('text/html') } })
    for (const [id, file] of [['photo', 'send-example-photo'], ['monarch', 'monarch']]) { await page.locator(`#x-${id} .x-art img`).scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await page.dragAndDrop(`#x-${id} .x-art img`, '#here'); assert.ok((await page.evaluate(() => window.got)).includes(`/assets/examples/${file}.webp"`), id) }
    await v.context.close()
})
for (const [url, locale, width] of [['/examples/#messages', 'en-GB', 390], ['/pt/examples/#messages', 'pt-PT', 1280]]) {
    test('one Back from an example when the reader frame is ready first, ' + locale, async () => {
        const { page, context } = await one({ locale, viewport: { width, height: 844 } })
        let release
        const hold = new Promise(resolve => { release = resolve })
        try {
            await go(page, url)
            await page.waitForLoadState('networkidle')
            const listURL = page.url()
            await page.route('**/assets/examples/blossom.webp', async route => {
                if (new URL(page.url()).pathname === '/open/') await hold
                await route.continue()
            })
            await Promise.all([
                page.locator('#x-blossom .x-art').press('Enter'),
                page.waitForSelector('html[data-ready="pictures"]', { timeout: WAIT }).then(() => release())
            ])
            const read = page.frameLocator('#secret-frame').locator('#read-text')
            await read.waitFor({ state: 'visible', timeout: WAIT })
            assert.equal(await read.textContent(), MESSAGES.find(m => m.id === 'blossom').secret)
            await page.evaluate(() => history.back())
            await page.waitForURL(listURL, { timeout: WAIT })
            assert.equal(page.url(), listURL)
        } finally { release(); await context.close() }
    })
}
for (const m of MESSAGES) test(`a message, ${m.id}: pressed, dragged and saved, it is read`, async () => {
    const v = await one(), { page } = v; await list(v)
    const listURL = page.url()
    await page.locator(`#x-${m.id} .x-art`).click(); await read(page, m.secret)
    await page.goBack({ timeout: WAIT })
    assert.equal(page.url(), listURL, 'one Back returns to Examples')
    for (const at of ['/open/', '/secret/']) { await go(page, at); await page.waitForLoadState('networkidle'); await drop(page, `/assets/examples/${m.id}.webp`); await read(page, m.secret) }
    await list(v); const got = await saved(page, () => page.locator(`#x-${m.id} .m-get`).click()); assert.equal(got.name, `send-${m.id}.webp`)
    await go(page, '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', { name: got.name, mimeType: 'image/webp', buffer: got.body }); await read(page, m.secret)
    await page.goBack({ timeout: WAIT })
    assert.equal(new URL(page.url()).pathname, '/open/', 'Back keeps Open when the visitor chose a picture there')
    assert.deepEqual(v.sent.filter(s => s.includes(api.base)), [], 'no server has a part in it'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('three that do not open: each says why, and what to do, on a phone and on a computer (#722)', async () => {
    assert.deepEqual(closed.map(c => c.id), CLOSED.map(c => c.id))
    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) { const v = await one({ viewport }), { page } = v
        for (const c of CLOSED) { await list(v); await page.locator(`#x-${c.id}`).getByRole('link', { name: /^Try to open it/ }).click(); await page.waitForFunction(() => /not in this browser|ended on|very small/.test(document.querySelector('#open-box').innerText + document.querySelector('#progress').innerText), null, { timeout: WAIT })
            const said = [await page.innerText('#progress'), ...await page.locator('#open-box p').allInnerTexts()]; assert.ok(said.some(t => c.why.test(t)), `${c.id}: ${said.join(' | ')}`); assert.equal(await page.locator('#secret-text, #save-file').count(), 0, 'nothing is opened'); assert.equal(new URL(page.url()).pathname, '/open/') }
        assert.deepEqual(v.sent.filter(s => s.includes(api.base)), [], 'no server has a part in it'); assert.deepEqual(v.faults, []); await v.context.close() }
})
test('the small picture of a file opens the whole one: dragged to Open, to the page for secrets and to the home page, and also when it was saved', async () => {
    const v = await one(), { page } = v, there = async () => { await page.waitForSelector('#save-file', { timeout: WAIT }); assert.match(await page.locator('#got').innerText(), /notes\.md/) }
    for (const at of ['/open/', '/secret/', '/']) { await go(page, at); await page.waitForLoadState('networkidle'); await drop(page, '/assets/examples/send-example-notes.webp'); await there() }
    const small = { name: 'send-example-notes (1).webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, 'website/assets/examples/send-example-notes.webp')) }
    for (const [at, box] of [['/open/', '#open-picture'], ['/secret/', '#file']]) { await go(page, at); await page.waitForLoadState('networkidle'); await page.setInputFiles(box, small); await there() }
    for (const e of examples) { await go(page, '/open/'); await page.waitForLoadState('networkidle'); const come = page.waitForEvent('framenavigated', { predicate: f => f.url().endsWith(`/open/?example=${e.id}`), timeout: WAIT }); await drop(page, `/assets/examples/send-example-${e.id}.webp`); await come }          // it has come, and is not only asked for: until then it stops the next one
    await v.context.close()
})
test('"Open it here" opens it as if it had been chosen: the file is shown and saved, and the address is clean', async () => {
    const v = await one(), { page } = v; await list(v); await page.locator('#x-notes').getByRole('link', { name: /^Open it here/ }).click(); await page.waitForSelector('#save-file', { timeout: WAIT })
    await page.getByRole('heading', { name: 'Six days' }).waitFor({ timeout: WAIT }); const got = await saved(page, () => page.click('#save-file')); assert.equal(got.name, 'notes.md'); assert.deepEqual(got.body, NOTES)
    assert.equal(await page.locator('.o-panel a[href="/send/"]:visible').count(), 1, 'one way to send after opening a file')
    assert.equal(new URL(page.url()).search, ''); assert.deepEqual(v.sent.filter(s => /^(POST|PUT|DELETE)/.test(s) && s.includes(api.base)), []); assert.deepEqual(v.faults, []); await v.context.close()
})
test('"Download" saves the same picture', async () => {
    const v = await one(), { page } = v; await list(v); const got = await saved(page, () => page.locator('#x-notes').getByRole('button').click()); assert.equal(got.name, 'send-notes.png'); assert.deepEqual(got.body, files.notes); await says(page, '#x-notes .m-says', /Saved as/); await v.context.close()
})
test('a picture that is not the one on our list is not opened and not saved; an unknown name says so; and a server that does not answer too', async () => {
    const v = await one({ wrong: 'notes' }), { page } = v; let saves = 0; page.on('download', () => saves++)
    await go(page, '/open/?example=notes'); await says(page, '#progress', /did not come/); assert.equal(await page.locator('#save-file').count(), 0)
    await list(v); await page.locator('#x-notes').getByRole('button').click(); await says(page, '#x-notes .m-says', /not the one on our list/); assert.equal(saves, 0)
    for (const name of ['nothing', '__proto__', 'constructor', '%3Cb%3E']) { await go(page, '/open/?example=' + name); await says(page, '#progress', /no example with that name/) }
    await v.context.route(`${api.base}/**`, r => r.abort()); await go(page, '/open/?example=notes'); await says(page, '#progress', /did not come/); await v.context.close()
})
test('somebody who chose a picture of their own while an example comes gets their own', async () => {
    const v = await one(), { page } = v; let go1; const wait = new Promise(ok => { go1 = ok }); await v.context.route(`${api.base}/**`, async r => { await wait; await r.continue() })
    await go(page, '/open/?example=notes'); await says(page, '#progress', /Getting the example/); await page.setInputFiles('#open-picture', { name: 'mine.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, 'website/assets/examples/saturn.webp')) }); await read(page, MESSAGES[0].secret)
    go1(); await page.waitForTimeout(2500); assert.equal(new URL(page.url()).pathname, '/secret/'); await v.context.close()
})
test('the check of the list stops what does not fit', () => {
    const wrong = change => execFileSync('python3', ['-c', `import sys; sys.path.insert(0, 'tools'); import examples_page as x\nd = x.load()\n${change}\nprint('\\n'.join(x.problems(d)))`], { cwd: ROOT }).toString().trim()
    assert.equal(wrong('pass'), ''); for (const [change, want] of [["d['key'] = 'other'", /another vault/], ["d['examples'][0]['sha256'] = '0' * 64", /same pictures/], ["d['examples'].append(d['examples'][0])", /twice/], ["d['examples'][0]['id'] = 'new'", /no words for people/], ["d['examples'].pop()", /no example uses it/], ["d['messages'].pop()", /same messages/]]) assert.match(wrong(change), want, change)
})
for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) for (const colorScheme of ['light', 'dark']) test(`it looks right: ${name}, ${colorScheme}`, async () => {
    const v = await visitor({ viewport, colorScheme }); await go(v.page, '/examples/'); await v.page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode() } }); await look(v.page, `examples-${name}-${colorScheme}`)
    if (name === 'computer') assert.ok((await v.page.locator('nav.site').boundingBox()).height < 80, 'the bar at the top is one line'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('the small picture of a file, saved from the page and chosen, dropped or given early on /secret/: it opens the whole one, as on /open/', async () => {
    const small = await readFile(path.join(ROOT, 'website/assets/examples/send-example-contract.webp')), picture = { name: 'send-example-contract.webp', mimeType: 'image/webp', buffer: small }
    for (const early of [false, true]) { const v = await visitor(), { page } = v; if (early) await page.goto(origin + '/secret/', { waitUntil: 'commit' }); else { await go(page, '/secret/'); await page.waitForLoadState('networkidle') } await page.waitForSelector('#file', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#file', picture); await page.waitForURL('**/open/?example=contract', { timeout: WAIT }); await v.context.close() }
})

for (const [url, locale] of [['/examples/', 'en-GB'], ['/pt/examples/', 'pt-PT']]) {
    test('examples: three shortcuts on the first phone screen, ' + locale, async () => {
        const { page, context } = await visitor({ locale, viewport: { width: 320, height: 640 } })
        try {
            for (const id of ['files', 'messages', 'closed']) {
                await go(page, url)
                await page.evaluate(() => document.fonts.ready)
                const jump = page.locator(`.x-top a[href="#${id}"]`)
                assert.equal(await jump.count(), 1, id)
                const box = await jump.boundingBox()
                assert.ok(box.y >= 0 && box.y + box.height <= 640 && box.x >= 0 && box.x + box.width <= 320, id)
                await jump.click()
                await page.waitForFunction(id => {
                    const h = document.querySelector('#' + id + ' h2'), b = h.getBoundingClientRect()
                    return b.top >= 0 && b.bottom <= innerHeight && h.contains(document.elementFromPoint(b.left + 5, b.top + 5))
                }, id, { timeout: 4000 })
            }
        } finally { await context.close() }
    })
}
