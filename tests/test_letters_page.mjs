/* test_letters_page.mjs: /learn/letters/, how a card carries a message in its letters: pictures out of a vault, their words, the PDF in parts, and a real card (Issues__Send #571). Here there is a vault
 * of this test on the server in memory, with made-up files. The card at the end is the real one, from the site.
 *
 *   node --test tests/test_letters_page.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, origin, start, end, api, send, visitor, go, look, says, saved } from './browser.mjs'
import { english, pt } from './lang.mjs'

const data = JSON.parse(await readFile(path.join(ROOT, 'website/data/letters.json'), 'utf8')), { pages, pdf } = data, N = pages.length, picture = await readFile(path.join(ROOT, 'website/assets/letters/01.webp'))
const files = Object.fromEntries([...pages.map(p => [p.file, picture]), ...pdf.parts.map((p, n) => [p.file, randomBytes(n === pdf.parts.length - 1 ? 1000 : 60000)])]), sum = b => createHash('sha256').update(b).digest('hex'), split = f => ['/' + f.slice(0, f.lastIndexOf('/')), f.slice(f.lastIndexOf('/') + 1)]; let key
before(async () => {
    await start(); const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')).release, lib = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin, 'tests/_lib.mjs')
    ;(await import(lib)).loadVaultLibrary(); await send.vault.ready()
    const made = await send.vault.createVault(send.vault.client({ endpoint: api.base, accessToken: api.token }), { name: 'made up' }); key = made.readKey
    for (const [f, b] of Object.entries(files)) await send.vault.writeFile(made.vault, ...split(f), new Uint8Array(b))
    await send.vault.publish(made.vault)
})
after(end)
/** The page, with the vault of this test. wrong: a file that is not the one on the list. */
async function open({ wrong, ...options } = {}) {
    const v = await visitor(options); await go(v.page, '/learn/letters/'); await v.page.waitForSelector('#moves:not([hidden])', { timeout: WAIT })
    await v.page.evaluate(([k, s]) => Object.assign(document.querySelector('#letters').dataset, { key: k, sums: s }), [key, JSON.stringify(Object.fromEntries(Object.entries(files).map(([f, b]) => [f, f === wrong ? '0'.repeat(64) : sum(b)])))]); return v
}
const seen = page => page.evaluate(() => { const b = document.querySelector('#strip').getBoundingClientRect(); return [...document.querySelectorAll('.l-one')].findIndex(x => Math.abs(x.getBoundingClientRect().left - b.left) < 6) + 1 })
const at = async (page, n) => { await says(page, '#at', new RegExp(`^${n} of ${N}$`)); await page.waitForFunction(n => { const s = document.querySelector('#strip'); return Math.abs(s.scrollLeft - (n - 1) * s.clientWidth) < 3 }, n, { timeout: WAIT }); assert.equal(await seen(page), n) }
const shown = (page, n) => page.waitForFunction(n => document.querySelectorAll('.l-one')[n - 1].querySelector('img')?.naturalWidth > 0, n, { timeout: WAIT })

test('the words of every picture stand as text, the first two pictures are there, and no server is asked before somebody moves', async () => {
    const v = await open(), { page } = v; await page.waitForLoadState('networkidle')
    assert.deepEqual(await page.locator('.l-one').evaluateAll(a => a.map(x => [...x.querySelectorAll('.l-words > *')].map(y => y.textContent))), pages.map(p => [p.kicker, p.title, p.text]))
    await shown(page, 1); assert.equal(await page.locator('.l-pic img').count(), 2); assert.deepEqual(v.sent.filter(s => s.includes(api.base)), []); assert.deepEqual(v.faults, []); await v.context.close()
    const w = await visitor({ javaScriptEnabled: false }); await w.page.goto(origin + '/learn/letters/'); for (const p of pages) assert.ok(await w.page.getByRole('heading', { name: p.title, exact: true }).count(), p.title); assert.equal(await w.page.locator('#moves').isVisible(), false); await w.context.close()
})
for (const [name, options] of [['computer', { viewport: { width: 1280, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 } }], ['phone, less motion', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }]]) test(`with the button through all ${N} and back: ${name}`, async () => {
    const v = await open(options), { page } = v; assert.equal(await page.locator('#back').getAttribute('aria-disabled'), 'true')
    for (let n = 2; n <= N; n++) { await page.click('#next'); await at(page, n); await shown(page, n); assert.equal(await page.locator('.l-one').nth(n - 1).locator('img').getAttribute('alt'), pages[n - 1].alt) }
    assert.equal(await page.locator('#next').getAttribute('aria-disabled'), 'true'); await page.click('#next', { force: true }); await at(page, N); await page.click('#back'); await at(page, N - 1)
    if (options.reducedMotion) assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#strip')).scrollBehavior), 'auto'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('with the keyboard alone: into the pictures, on, back, to the end, and to the card', async () => {
    const v = await open(), { page } = v; for (let i = 0; i < 60 && await page.evaluate(() => document.activeElement?.id) !== 'strip'; i++) await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'strip'); await page.keyboard.press('ArrowRight'); await at(page, 2); await shown(page, 2); await page.keyboard.press('ArrowRight'); await at(page, 3); await page.keyboard.press('ArrowLeft'); await at(page, 2); await page.keyboard.press('End'); await at(page, N); await shown(page, N); await page.keyboard.press('Home'); await at(page, 1)
    for (let i = 0; i < 12 && await page.evaluate(() => document.activeElement?.textContent) !== 'Open this card'; i++) await page.keyboard.press('Tab')
    await page.keyboard.press('Enter'); await page.waitForURL('**/secret/', { timeout: WAIT }); await v.context.close()
})
test('a press counts also when the slide before it stands still on its way, as on a busy machine', async () => {
    const v = await open({ viewport: { width: 390, height: 844 } }), { page } = v
    const says = await page.evaluate(async () => {
        const strip = document.querySelector('#strip'), next = document.querySelector('#next'), at = document.querySelector('#at'), wait = ms => new Promise(r => setTimeout(r, ms)), seen = []
        for (let i = 0; i < 6; i++) {          // six presses, and each slide stands still for 300 ms at its first step: longer than the page waits until it calls a slide ended
            const moves = new Promise(r => strip.addEventListener('scroll', r, { once: true })); next.click(); await moves
            const until = performance.now() + 300; while (performance.now() < until); await wait(0); seen.push(at.textContent)
        }
        return seen
    })
    assert.deepEqual(says, [2, 3, 4, 5, 6, 7].map(n => `${n} of ${N}`)); await at(page, 7); await page.waitForTimeout(400); await at(page, 7)
    await page.hover('#strip'); await page.click('#back'); await page.hover('#strip'); await page.mouse.wheel(-3 * 390, 0)          // and a wheel in the middle of a slide goes where it wants: the number follows
    await page.waitForFunction(() => { const s = document.querySelector('#strip'), n = Math.round(s.scrollLeft / s.clientWidth) + 1; return n < 6 && document.querySelector('#at').textContent.startsWith(n + ' of ') }, null, { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
})
test('with a finger: a slide sideways moves one picture, and gets the next', async () => {
    const v = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), { page } = v; await page.evaluate(() => scrollTo(0, 200)); const cdp = await v.context.newCDPSession(page)
    for (const [type, x] of [['touchStart', 330], ...[300, 260, 220, 180, 140, 100, 60].map(x => ['touchMove', x]), ['touchEnd']]) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 400 }] : [] }); await page.waitForTimeout(16) }
    await at(page, 2); await shown(page, 2); await shown(page, 3); await v.context.close()
})
test('the PDF comes in parts and is saved whole, byte for byte; a part that is not on our list saves nothing', async () => {
    const v = await open(), { page } = v, got = await saved(page, () => page.click('#pdf')); assert.equal(got.name, pdf.name); assert.deepEqual(got.body, Buffer.concat(pdf.parts.map(p => files[p.file]))); await says(page, '#pdf-says', /Saved as/); await v.context.close()
    const w = await open({ wrong: pdf.parts[1].file }); let n = 0; w.page.on('download', () => n++); await w.page.click('#pdf'); await says(w.page, '#pdf-says', /not the one on our list/); assert.equal(n, 0); await w.context.close()
})
for (const [n, keys] of [[3, false], [17, false], [17, true]]) test(`picture ${n} does not come: its words stay, and "Try this picture again" gets it, ${keys ? 'with the keyboard' : 'with a press'} (#585)`, async () => {
    const p = pages[n - 1], v = await open({ wrong: p.file, reducedMotion: 'reduce' }), { page } = v, box = page.locator('.l-one').nth(n - 1), again = page.locator('#again'); assert.equal(await again.isVisible(), false)
    if (n === N) { await page.focus('#strip'); await page.keyboard.press('End') } else for (let i = 1; i < n; i++) await page.click('#next')
    const press = async () => { if (keys) { await again.focus(); await page.keyboard.press('Enter') } else await again.click() }, failed = async () => { await says(page, '#says', /not the one on our list/); await at(page, n); assert.ok(await again.isVisible()); assert.equal(await box.locator('img').count(), 0); assert.ok(await page.getByRole('heading', { name: p.title }).isVisible()); assert.equal(await page.locator('#next').getAttribute('aria-disabled'), String(n === N)) }
    await failed(); await press(); await failed()
    await page.evaluate(([f, s]) => { const b = document.querySelector('#letters'); b.dataset.sums = JSON.stringify({ ...JSON.parse(b.dataset.sums), [f]: s }) }, [p.file, sum(picture)])
    await page.evaluate(() => document.querySelector('#strip').dispatchEvent(new Event('scroll'))); await page.waitForTimeout(400); assert.ok(await again.isVisible(), 'a scroll that ends late does not take the button away under the finger')
    await press(); await shown(page, n); await at(page, n); await says(page, '#says', new RegExp(`^Picture ${n} is here`)); assert.equal(await again.isVisible(), false); if (keys) assert.equal(await page.evaluate(() => document.activeElement.id), 'strip')
    assert.equal(await box.locator('img').getAttribute('alt'), p.alt); await page.click('#back'); await at(page, n - 1); assert.equal(await page.locator('#says').textContent(), ''); await v.context.close()
})
test('in Portuguese: through all pictures, their descriptions, the PDF, and a picture that does not come (#581)', async () => {
    const v = await open({ locale: 'pt-PT', wrong: pages[N - 1].file, viewport: { width: 390, height: 844 } }), { page } = v, none = async where => assert.deepEqual(await english(page, pdf.name), [], where), step = n => page.waitForFunction(w => document.querySelector('#at').textContent === w, pt('{} of {}', n, N), { timeout: WAIT })
    assert.equal(new URL(page.url()).pathname, '/pt/learn/letters/'); await page.locator('.l-more summary').click(); await none('the page')
    for (let n = 2; n < N; n++) { await page.click('#next'); await step(n); await shown(page, n); assert.equal(await page.locator('.l-one').nth(n - 1).locator('img').getAttribute('alt'), pt(pages[n - 1].alt)); await none(`picture ${n}`) }
    await page.click('#next'); await page.waitForSelector('#again:not([hidden])', { timeout: WAIT }); await none('it did not come'); await saved(page, () => page.click('#pdf')); await says(page, '#pdf-says', new RegExp(pdf.name)); await none('the PDF'); assert.deepEqual(v.faults, []); await v.context.close()
})
for (const [name, locale, say] of [['in Portuguese', 'pt-PT', pt], ['in English', 'en-GB', x => x]]) test(`nobody answers, ${name}: a whole sentence for the picture, for "again" and for the PDF, with no words of the browser; and when the answer is back, all of it comes (#608)`, async () => {
    const v = await open({ locale, reducedMotion: 'reduce' }), { page } = v, away = `${api.base}/**`, picture = say('We got no answer, so the picture did not come. Its words are here.'), file = say('We got no answer, so it did not come. Look if your internet works, and press again.'), is = (sel, t) => page.waitForFunction(([s, t]) => document.querySelector(s).textContent === t, [sel, t], { timeout: WAIT })
    for (let n = 2; n < 4; n++) { await page.click('#next'); await shown(page, n) } await page.waitForLoadState('networkidle')          // the vault is open: on a server of its own, as here, the first press would say that Settings has another one
    await v.context.route(away, r => r.abort()); await page.focus('#strip'); await page.keyboard.press('End'); await is('#says', picture); await page.focus('#again'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await is('#says', picture)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'again'); assert.ok(await page.getByRole('heading', { name: say(pages[N - 1].title) }).isVisible()); assert.equal(await seen(page), N); await page.click('#pdf'); await is('#pdf-says', file)
    await v.context.unroute(away); await page.click('#again'); await shown(page, N); assert.equal(await page.locator('#again').isVisible(), false); const got = await saved(page, () => page.click('#pdf')); assert.equal(got.name, pdf.name); await v.context.close()
})
test('the card at the end is real: pressed, saved and chosen, it opens', async () => {
    const v = await open(), { page } = v, read = async () => { await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.match(await page.locator('#read-text').textContent(), /Every small square in these letters is a piece of this message/) }
    const got = await saved(page, () => page.getByRole('link', { name: 'Save it' }).click()); await page.locator('.l-card').click(); await read()
    await go(page, '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', { name: got.name, mimeType: 'image/webp', buffer: got.body }); await read(); assert.deepEqual(v.sent.filter(s => s.includes(api.base)), []); assert.deepEqual(v.faults, []); await v.context.close()
})
test('one finds the page from Open and from How it works, and a link to it shows its own picture', async () => {
    for (const f of ['open', 'learn']) assert.match(await readFile(path.join(ROOT, 'www', f, 'index.html'), 'utf8'), /<main[\s\S]*href="\/learn\/letters\/"/); assert.match(await readFile(path.join(ROOT, 'www/learn/letters/index.html'), 'utf8'), /og:image" content="[^"]*preview-letters\.jpg\?v=[0-9a-f]{16}"/)
})
test('the check of the list stops what does not fit', () => {
    const wrong = change => execFileSync('python3', ['-c', `import sys; sys.path.insert(0, 'tools'); import letters_page as x\nd = x.load()\n${change}\nprint('\\n'.join(x.problems(d)))`], { cwd: ROOT }).toString().trim()
    assert.equal(wrong('pass'), ''); for (const [change, want] of [["d['pages'][2]['text'] = ''", /picture 3 has no text/], ["d['pages'].pop(4)", /not in its place/], ["d['pdf']['parts'].pop()", /not as large/], ["d['key'] = 'sgit_private_vault_x'", /not a read key/], ["d['pages'][0]['sha256'] = ''", /no SHA-256/]]) assert.match(wrong(change), want, change)
})
for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) for (const colorScheme of ['light', 'dark']) test(`it looks right: ${name}, ${colorScheme}`, async () => {
    const v = await visitor({ viewport, colorScheme }); await go(v.page, '/learn/letters/'); await v.page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode() } }); await look(v.page, `letters-${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close()
})
