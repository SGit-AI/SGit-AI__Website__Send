/* test_lang.mjs: /open/ and /secret/ in another language (Issues__Send #554): who opens a card with a phone in Portuguese sees no English word on the way, what the sender wrote is never touched,
 * nobody else loads a byte of it, and a sentence that changes in English is found here.
 *
 *   node --test tests/test_lang.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, go, look, saved, choice, toSend } from './browser.mjs'
import { WORDS } from '../website/assets/lang/pt.mjs'
import { MESSAGES } from '../tools/examples/files.mjs'

/** "Swap keys with somebody" asks for a name first, the first time (#574 A1): the made-up name, or this one. */
const named = async (page, name) => { await page.waitForSelector('#swap-make, #swap-picture img, #swap-inside', { timeout: WAIT }); if (await page.isVisible('#swap-make')) { if (name) await page.fill('#swap-first-name', name); await page.click('#swap-make') } }

before(start); after(end)
const PT = { locale: 'pt-PT', viewport: { width: 390, height: 844 } }, card = MESSAGES.find(m => m.id === 'alpine'), example = async id => ({ name: 'imagem.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, `website/assets/examples/${id}.webp`)) })
/** What may stand there in any language: names, addresses, code, numbers. */
const ANY = /^(send\.|sgit\.ai|\/open\/ ou send\.|https?:\/\/\S+|[\w.-]+\.(sgit|sgraph)\.ai|CC BY 4\.0|RiskMandate|llms\.txt|SGit|Send|beta|English|Site|Menu|sgit clone.*|sgit\.send\.ui\.theme|#\S+|v[\d.]+|[\d.,:%·\s()/=+-]*|\?|…|☰|‹|›|[\d.]+ (B|KB|MB))$/
const forms = Object.values(WORDS).filter(w => /\{[\d!]?\}/.test(w)).map(w => new RegExp('^' + w.split(/\{[\d!]?\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?') + '$')), known = new Set(Object.values(WORDS))
/** The texts that one can see now and that are not in the list of Portuguese. theirs: what the sender wrote. */
async function english(page, ...theirs) {
    await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); await page.waitForTimeout(150)
    const seen = await page.evaluate(() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const t = n.data.replace(/\s+/g, ' ').trim(), e = n.parentElement; if (t && !/^(SCRIPT|STYLE|NOSCRIPT|CODE)$/.test(e.tagName) && e.checkVisibility()) out.push(t) } for (const e of document.querySelectorAll('[aria-label], [placeholder]')) if (e.checkVisibility()) for (const a of ['aria-label', 'placeholder']) if (e.hasAttribute(a)) out.push(e.getAttribute(a)); return [document.title, ...out] })
    return [...new Set(seen)].filter(t => !known.has(t) && !ANY.test(t) && !theirs.includes(t) && !forms.some(f => f.test(t)))
}

/** A file in a picture, made on the page that sends, with its key in it. */
async function pictureOf(name, mimeType, buffer) { const v = await visitor(), a = v.page; await toSend(a); await a.setInputFiles('#file', { name, mimeType, buffer }); await a.check('input[name=via][value=picture]'); await choice(a, 'input[name=who][value=open]'); await a.click('#go'); await a.waitForSelector('#give-save', { timeout: WAIT }); const { body } = await saved(a, () => a.click('#give-save')); await v.context.close(); return { name: 'imagem.png', mimeType: 'image/png', buffer: body } }
test('a card, on a phone in Portuguese: from the first screen to the message there is no English word, and the message is as it was written', async () => {
    for (const at of ['/open/', '/secret/']) {
        const v = await visitor(PT), { page } = v; await go(page, at); assert.deepEqual(await english(page), [], at); for (const d of await page.locator('details:visible > summary').all()) await d.click(); assert.deepEqual(await english(page), [], at + ' with everything open')
        await page.setInputFiles(at === '/open/' ? '#open-picture' : '#file', await example('alpine')); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT })
        assert.equal(await page.textContent('#read-text'), card.secret); assert.deepEqual(await english(page, card.secret), [], at + ' when it is open'); assert.equal(await page.innerText('#read h1'), 'Está aberto')
        await page.click('#hide'); assert.deepEqual(await english(page), [], 'hidden'); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('a picture that is not ours, and one that asks for words: said in Portuguese', async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('nada') }); await page.waitForFunction(() => /^Não há nenhuma mensagem/.test(document.querySelector('#progress').textContent), null, { timeout: WAIT }); assert.deepEqual(await english(page), [])
    const other = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 400; c.getContext('2d').fillRect(90, 90, 99, 99); return c.toDataURL().split(',')[1] }), 'base64'); await page.setInputFiles('#open-picture', { name: 'gato.png', mimeType: 'image/png', buffer: other }); await page.waitForFunction(() => /^Esta não é uma das nossas/.test(document.querySelector('#progress').textContent), null, { timeout: WAIT }); assert.deepEqual(await english(page), [])
    await go(page, '/secret/'); await page.setInputFiles('#file', { name: 'monarch.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, 'website/assets/home/monarch.webp')) }); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), []); await v.context.close()
})
test('a file in a picture: its card is in Portuguese, and its name and its words are the sender\'s, also when they are words of ours', async () => {
    const words = 'Open it\nSend\nKeys\n', picture = await pictureOf('Copy.txt', 'text/plain', Buffer.from(words))
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', picture); await page.waitForSelector('#save-file', { timeout: WAIT }); assert.deepEqual(await english(page, 'Copy.txt', words.replace(/\s+/g, ' ').trim()), [])
    assert.equal(await page.textContent('#file-text'), words); assert.equal(await page.innerText('#got strong'), 'Copy.txt'); assert.equal(await page.innerText('#link-title'), 'Aqui está'); const got = await saved(page, () => page.click('#save-file')); assert.equal(got.name, 'Copy.txt'); assert.equal(got.body.toString(), words); await v.context.close()
})
test('a zip: our words are in Portuguese, and the names of its files and folders stay as they are, also when they are words of ours', async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page)
    const zip = Buffer.from(await page.evaluate(async () => { const { writeZip } = await import('/assets/app/zip.js'), made = await writeZip([['Keys/Copy', 'Back'], ['Send/Open.txt', 'Save it\n'], ['Done', 'words']].map(([path, x]) => ({ path, file: new File([x], path.split('/').pop()) }))), b = new Uint8Array(await new Response(made.blob ?? made).arrayBuffer()); return btoa(String.fromCharCode(...b)) }), 'base64')
    await page.setInputFiles('#open-picture', await pictureOf('Trip.zip', 'application/zip', zip)); await page.waitForSelector('#zip-files', { state: 'attached', timeout: WAIT }); const theirs = ['Trip.zip', 'Keys', 'Send', 'Copy', 'Open.txt', 'Done', 'Back', 'Save it', 'words', 'Keys/Copy', 'Send/Open.txt', 'TXT', 'txt']
    const names = () => page.locator('#zip strong').allTextContents(); assert.deepEqual((await names()).sort(), ['Copy', 'Done', 'Keys', 'Open.txt', 'Send']); assert.deepEqual(await english(page, ...theirs), [])
    await page.click('#zip-other'); await page.waitForSelector('#zip-pictures:not([hidden]) .zip-tile', { timeout: WAIT }); assert.deepEqual((await page.locator('.zip-card-name').allTextContents()).sort(), ['Copy', 'Done', 'Open.txt']); assert.deepEqual(await english(page, ...theirs), [], 'the gallery')
    await page.locator('.zip-tile', { hasText: 'Open.txt' }).click(); await page.waitForSelector('#zip-one:not([hidden]) #zip-save', { timeout: WAIT }); assert.equal(await page.innerText('#zip-name'), 'Send/Open.txt'); assert.deepEqual(await english(page, ...theirs), [], 'one file of it'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('who sends a secret, by the way through /secret/: every screen is in Portuguese, and the secret and the words are not touched', async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/secret/'); await english(page); await page.click('#doors a[href="/secret/share/"]'); await page.waitForSelector('#secret', { state: 'visible', timeout: WAIT }); const names = ['Gmail', 'Saturn', 'Monarch', 'Alpine', 'Liftoff', 'Blossom', 'Double helix', 'Balloon', 'Daylight', 'Aurora']
    await page.fill('#secret', 'Done'); await page.waitForSelector('#card[data-state=ready]', { state: 'attached', timeout: WAIT }); assert.deepEqual(await english(page, ...names), []); await page.click('#more-choices summary'); assert.deepEqual(await english(page, ...names), [], 'more choices'); const words = await page.inputValue('#words')
    await saved(page, () => page.click('#save-picture')); await page.waitForSelector('#say:not([hidden])', { timeout: WAIT }); assert.equal((await page.innerText('#say-words')).trim(), words); assert.deepEqual(await english(page, words), [], 'the words to say'); await page.locator('#say button', { hasText: 'Já disse' }).click(); await page.waitForTimeout(400); assert.deepEqual(await english(page), [], 'the end'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a secret in two pictures: made, given one after the other on /open/ and on /secret/, and opened, with no English word (#522)', async () => {
    const v = await visitor(PT), { page } = v, names = ['Gmail', 'Saturn', 'Monarch', 'Alpine', 'Liftoff', 'Blossom', 'Double helix', 'Balloon', 'Daylight', 'Aurora']; await go(page, '/secret/share/'); await page.fill('#secret', 'Done'); await page.waitForSelector('#card[data-state=ready]', { state: 'attached', timeout: WAIT })
    await page.click('#to-pair'); await page.waitForFunction(() => document.querySelector('#pair-key')?.src && !document.querySelector('#save-key').disabled, null, { timeout: WAIT }); assert.deepEqual(await english(page, ...names), [], 'the two pictures')
    const data = await saved(page, () => page.click('#save-part')); assert.deepEqual(await english(page), [], 'the data is saved'); const key = await saved(page, () => page.click('#save-key')); assert.deepEqual(await english(page), [], 'the key is saved'); await page.click('#pair-done'); await page.waitForSelector('#done:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), [], 'the end')
    for (const [at, input, first, then] of [['/open/', '#open-picture', key, data], ['/secret/', '#file', data, key]]) {
        const w = await visitor(PT), p = w.page, give = x => p.setInputFiles(input, { name: 'x.png', mimeType: 'image/png', buffer: x.body }); await go(p, at); await english(p); await give(first); await p.waitForFunction(() => /\(par \w{4}\)/.test(document.body.innerText), null, { timeout: WAIT }); assert.deepEqual(await english(p), [], at + ' with one half')
        await give(then); await p.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await p.textContent('#read-text'), 'Done'); assert.deepEqual(await english(p, 'Done'), [], at + ' when it is open'); assert.deepEqual(w.faults, []); await w.context.close()
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})
test('a text that is made to keep the patterns busy costs nothing, in a secret and anywhere else on the page (security, round 181)', async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/secret/'); await english(page)
    const took = await page.evaluate(async () => { const out = []; for (const text of [', '.repeat(8000), ', '.repeat(290), 'a, '.repeat(190) + '1 KB']) for (const at of ['#read-text', 'main']) { const p = document.createElement('p'), t = performance.now(); p.textContent = text; document.querySelector(at).append(p); await new Promise(ok => setTimeout(ok, 0)); out.push(performance.now() - t); p.title = text; await new Promise(ok => setTimeout(ok, 0)); out.push(performance.now() - t); p.remove() } return Math.max(...out) })
    assert.ok(took < 1500, `${Math.round(took)} ms`); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a key card on /open/: read, answered and compared in Portuguese, and the name on it is not touched, also when it is a word of ours', async () => {
    const a = await visitor(); await go(a.page, '/'); await a.page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await a.page.click('#swap-keys'); await named(a.page); await a.page.waitForSelector('#swap-picture img', { timeout: WAIT }); await a.page.fill('#swap-name', 'Done'); await a.page.waitForSelector('#swap-picture img[alt*="It says: Done."]', { timeout: WAIT }); const { body } = await saved(a.page, () => a.page.click('#save-card'))
    const v = await visitor(PT), { page } = v, theirs = ['Done']; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 'cartao.png', mimeType: 'image/png', buffer: body }); await page.waitForSelector('#swap-answer', { timeout: WAIT }); assert.equal(await page.innerText('#swap-title'), 'Diz chamar-se Done, ainda por comparar'); const hex = await page.textContent('.swap-one-card .mono'); await page.click('.swap-one-card summary'); assert.deepEqual(await english(page, ...theirs, hex), [])
    await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT }); const { body: answer } = await saved(page, () => page.click('#save-answer')); for (const d of await page.locator('#swap-place details:visible > summary').all()) await d.click(); assert.deepEqual(await english(page, ...theirs, hex), [], 'the answer'); await page.click('#swap-same'); await page.waitForSelector('#swap-compared', { timeout: WAIT }); assert.deepEqual(await english(page, ...theirs, hex), [], 'compared')
    await go(a.page, '/'); await a.page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await a.page.setInputFiles('#file', { name: 'answer.png', mimeType: 'image/png', buffer: answer }); await a.page.click('#swap-keep', { timeout: WAIT }); await a.page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }); await a.page.fill('#start-text', 'Open it'); await a.page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT })
    const secret = await saved(a.page, () => a.page.click('#live-save')); await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 's.png', mimeType: 'image/png', buffer: secret.body }); await page.waitForSelector('#signed-by', { timeout: WAIT }); await page.click('#signed-by summary'); assert.match(await page.innerText('#signed-by'), /^De Done, comparado\./); assert.deepEqual(await english(page, ...theirs, 'Open it'), [], 'a signed message'); assert.deepEqual(v.faults, []); await a.context.close(); await v.context.close()
})
test('everybody else: the pages are in English and load nothing of it. The link changes it, the choice stays, and /secret/ stores nothing', async () => {
    for (const locale of ['en-GB', 'fr-FR', 'es-ES']) { const v = await visitor({ locale }); for (const at of ['/open/', '/secret/', '/secret/share/']) { await go(v.page, at); await v.page.waitForLoadState('networkidle'); assert.equal(await v.page.evaluate(() => document.documentElement.lang), 'en-GB'); assert.equal(await v.page.locator('[data-lang]').innerText(), 'Português') } assert.ok(!v.sent.some(s => /\/lang\//.test(s))); await v.context.close() }
    const v = await visitor(), { page } = v, lang = () => page.evaluate(() => document.documentElement.lang), kept = () => page.evaluate(() => localStorage['send.sgit.ai.lang'])
    await go(page, '/secret/'); await page.click('[data-lang]'); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); assert.equal(await kept(), undefined, '/secret/ stores nothing')
    await go(page, '/open/'); assert.equal(await lang(), 'en-GB'); await page.click('[data-lang]'); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); assert.equal(await kept(), 'pt')
    for (const at of ['/secret/', '/secret/share/', '/open/']) { await go(page, at); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }) }
    await page.click('[data-lang]'); await page.waitForLoadState('networkidle'); assert.equal(await lang(), 'en-GB'); assert.equal(await kept(), 'en'); await v.context.close()
    const w = await visitor(PT); await go(w.page, '/open/'); await english(w.page); await w.page.click('[data-lang]'); await w.page.waitForLoadState('networkidle'); assert.equal(await w.page.evaluate(() => document.documentElement.lang), 'en-GB', 'a phone in Portuguese can have English too'); await w.context.close()
})
test('the list: every English sentence in it is still on the site, and each line has the same places for what changes', async () => {
    const files = []; for (const d of ['website/pages/open', 'website/pages/secret', 'website/parts', 'website/assets/app', 'website/assets/secret', 'website/assets/secret/kinds', 'website/assets/obs', 'www/open', 'www/secret', 'tools', 'website']) for (const f of await readdir(path.join(ROOT, d))) if (/\.(html|m?js|py|json)$/.test(f)) files.push(await readFile(path.join(ROOT, d, f), 'utf8'))
    const plain = s => s.replace(/\\(['"`])/g, '$1').replace(/&#8230;/g, '…').replace(/&amp;/g, '&').replace(/<wbr>/g, '').replace(/\s+/g, ' '), all = plain(files.join('\n')), gone = []
    /** A sentence that the code puts together ("This ${what} is encrypted"): most of its runs of three words are there. The names of kinds of files are made of two words. */
    const put = x => { const w = x.split(' '), runs = w.slice(2).map((_, i) => w.slice(i, i + 3).join(' ')); return /^\w+ (picture|movie|sound|table)$/.test(x) || runs.length > 0 && runs.filter(r => all.includes(r)).length / runs.length > .6 }
    const MADE = /^\{\}, encrypted\. It can be opened|^This secret ended on|Our page opens this link for anyone|Our page opens these two pictures|^Plain, |^\d [A-Z]|^\{\}, (QR|plain)/          // made of many small pieces in open.js and secret.mjs
    for (const [en, to] of Object.entries(WORDS)) { for (const x of en.split('{}').map(x => plain(x).trim()).filter(x => /[A-Za-z]{3}/.test(x))) if (!all.includes(x) && !put(x) && !MADE.test(en)) gone.push(en); assert.equal((to.match(/\{[\d!]?\}/g) ?? []).length, en.split('{}').length - 1, en); assert.ok(!/<|—/.test(to), to) }
    assert.deepEqual([...new Set(gone)], [], 'changed in English: change it in website/assets/lang/ too')
})
for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) for (const colorScheme of ['light', 'dark']) test(`it looks right in Portuguese: ${name}, ${colorScheme}`, async () => {
    const v = await visitor({ ...PT, viewport, colorScheme }), { page } = v; for (const at of ['open', 'secret']) { await go(page, `/${at}/`); await english(page); await look(page, `pt-${at}-${name}-${colorScheme}`) }
    await page.setInputFiles('#file', await example('alpine')); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); await page.waitForTimeout(300); await look(page, `pt-read-${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close()
})
