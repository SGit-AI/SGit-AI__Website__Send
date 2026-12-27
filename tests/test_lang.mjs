/* test_lang.mjs: /open/ and /secret/ in another language (Issues__Send #554): who opens a card with a phone in Portuguese sees no English word on the way, what the sender wrote is never touched,
 * nobody else loads a byte of it, and a sentence that changes in English is found here.
 *
 *   node --test tests/test_lang.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, origin, start, end, visitor, go, look, saved, choice, toSend } from './browser.mjs'
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import { MESSAGES } from '../tools/examples/files.mjs'

/** "Swap keys with somebody" asks for a name first, the first time (#574 A1): the made-up name, or this one. */
const named = async (page, name) => { await page.waitForSelector('#swap-make, #swap-picture img, #swap-inside', { timeout: WAIT }); if (await page.isVisible('#swap-make')) { if (name) await page.fill('#swap-first-name', name); await page.click('#swap-make') } }

const LANG = path.join(ROOT, 'website/lang/pt'), OTHER = ['settings.json', 'card.json', 'terms.json'], FILES = (await readdir(LANG)).filter(f => !OTHER.includes(f)), WORDS = Object.assign({}, ...await Promise.all(FILES.map(async f => JSON.parse(await readFile(path.join(LANG, f), 'utf8')))))
/** What the list has for an English sentence, with these in its places. So no test holds a word of a translation. */
const pt = (en, ...x) => { assert.ok(WORDS[en], en); return WORDS[en].replace(/\{[\d!]?\}/g, () => x.shift()) }
before(start); after(end)
const PT = { locale: 'pt-PT', viewport: { width: 390, height: 844 } }, card = MESSAGES.find(m => m.id === 'alpine'), example = async id => ({ name: 'imagem.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, `website/assets/examples/${id}.webp`)) })
/** What may stand there in any language: names, addresses, code, numbers. */
const ANY = /^(send\.|sgit\.ai|\/open\/ ou send\.|https?:\/\/\S+|[\w.-]+\.(sgit|sgraph)\.ai|CC BY 4\.0|RiskMandate|llms\.txt|SGit|Send|beta|English|Site|Menu|sgit clone.*|sgit\.send\.ui\.theme|#\S+|v[\d.]+|[\d.,:%·\s()/=+-]*|\?|…|☰|▾|‹|›|[\d.]+ (B|KB|MB))$/
const forms = Object.values(WORDS).filter(w => /\{[\d!]?\}/.test(w)).map(w => Object.assign(new RegExp('^' + w.split(/\{[\d!]?\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), { theirs: [...w.matchAll(/\{([\d!]?)\}/g)].map(m => m[1] === '!') })), known = new Set(Object.values(WORDS)), ENGLISH = /\b(the|this|you|your|is|are|it|and|with|not|we|that|of|to)\b/i
/** The texts that one can see now and that are not in the list of Portuguese. theirs: what the sender wrote. */
async function english(page, ...theirs) {
    await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); await page.waitForTimeout(150)
    const seen = await page.evaluate(() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const t = n.data.replace(/\s+/g, ' ').trim(), e = n.parentElement; if (t && !/^(SCRIPT|STYLE|NOSCRIPT|CODE)$/.test(e.tagName) && e.checkVisibility()) out.push(t) } for (const e of document.querySelectorAll('[aria-label], [placeholder], [alt], [title]')) if (e.checkVisibility() && !e.closest('[translate=no]')) for (const a of ['aria-label', 'placeholder', 'alt', 'title']) if (e.hasAttribute(a)) out.push(e.getAttribute(a)); return [document.title, ...out] })
    return [...new Set(seen)].filter(t => !known.has(t) && !ANY.test(t) && !theirs.includes(t) && !forms.some(f => { const m = f.exec(t); return m && m.slice(1).every((x, i) => f.theirs[i] || theirs.includes(x) || known.has(x) || !ENGLISH.test(x)) }))          // '{}, {}.' says nothing about two sentences in English: that hid the line in the foot
}

/** A file in a picture, made on the page that sends, with its key in it. */
async function pictureOf(name, mimeType, buffer) { const v = await visitor(), a = v.page; await toSend(a); await a.setInputFiles('#file', { name, mimeType, buffer }); await a.check('input[name=via][value=picture]'); await choice(a, 'input[name=who][value=open]'); await a.click('#go'); await a.waitForSelector('#give-save', { timeout: WAIT }); const { body } = await saved(a, () => a.click('#give-save')); await v.context.close(); return { name: 'imagem.png', mimeType: 'image/png', buffer: body } }
test('a card, on a phone in Portuguese: from the first screen to the message there is no English word, and the message is as it was written', async () => {
    for (const at of ['/open/', '/secret/']) {
        const v = await visitor(PT), { page } = v; await go(page, at); assert.deepEqual(await english(page), [], at); for (const d of await page.locator('details:visible > summary').all()) await d.click(); assert.deepEqual(await english(page), [], at + ' with everything open')
        await page.setInputFiles(at === '/open/' ? '#open-picture' : '#file', await example('alpine')); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT })
        assert.equal(await page.textContent('#read-text'), card.secret); assert.deepEqual(await english(page, card.secret), [], at + ' when it is open'); assert.equal(await page.innerText('#read h1'), pt('It is open'))
        await page.click('#hide'); assert.deepEqual(await english(page), [], 'hidden'); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('a picture that is not ours, and one that asks for words: said in Portuguese', async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('nada') }); await page.waitForFunction(w => document.querySelector('#progress').textContent.startsWith(w), pt('There is no message from Send in this file. Choose the picture, or the encrypted .txt file, that you got.'), { timeout: WAIT }); assert.deepEqual(await english(page), [])
    const other = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 400; c.getContext('2d').fillRect(90, 90, 99, 99); return c.toDataURL().split(',')[1] }), 'base64'); await page.setInputFiles('#open-picture', { name: 'gato.png', mimeType: 'image/png', buffer: other }); await page.waitForFunction(w => document.querySelector('#progress').textContent.startsWith(w), pt('This is not one of our pictures: we found no secret in it. Is it the right one? Open it large in your chat, save it, and choose the saved one. If that does not help, ask for it again, as a file or as text.'), { timeout: WAIT }); assert.deepEqual(await english(page), [])
    await go(page, '/secret/'); await page.setInputFiles('#file', { name: 'monarch.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, 'website/assets/home/monarch.webp')) }); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), []); await v.context.close()
})
test('in the browser of another app, and what this page sent: in Portuguese too (#430)', async () => {
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', app = 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Mobile Safari/537.36'
    const picture = await pictureOf('Trip.txt', 'text/plain', Buffer.from('nada'))
    for (const userAgent of [safari + ' Instagram 350.0', safari, app]) {
        const v = await visitor({ ...PT, userAgent }), { page } = v; await go(page, '/open/'); await english(page); await page.locator('#inside-app summary').click(); assert.deepEqual(await english(page), [], userAgent); if (process.env.SHOTS && userAgent.includes('Instagram')) await look(page, 'pt-inside')
        await page.locator('#inside-app button').click(); await page.waitForTimeout(300); assert.deepEqual(await english(page), [], 'the address')
        await page.setInputFiles('#open-picture', picture); await page.waitForSelector('#save-file', { timeout: WAIT }); await page.click('#save-file'); await page.waitForSelector('#inside-save', { timeout: WAIT }); assert.deepEqual(await english(page, 'Trip.txt', 'nada'), [], 'after Save'); await page.locator('#inside-save > p:last-child button').click(); await v.context.close()
    }
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.locator('.sg-obs-panel-btn').click(); await page.waitForTimeout(300); const data = await page.locator('[role=dialog] pre').allTextContents(); assert.deepEqual(await english(page, ...data.map(x => x.replace(/\s+/g, ' ').trim())), []); await v.context.close()
})
test('a file in a picture: its card is in Portuguese, and its name and its words are the sender\'s, also when they are words of ours', async () => {
    const words = 'Open it\nSend\nKeys\n', picture = await pictureOf('Copy.txt', 'text/plain', Buffer.from(words))
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', picture); await page.waitForSelector('#save-file', { timeout: WAIT }); assert.deepEqual(await english(page, 'Copy.txt', words.replace(/\s+/g, ' ').trim()), [])
    assert.equal(await page.textContent('#file-text'), words); assert.equal(await page.innerText('#got strong'), 'Copy.txt'); assert.equal(await page.innerText('#link-title'), pt('Here it is')); const got = await saved(page, () => page.click('#save-file')); assert.equal(got.name, 'Copy.txt'); assert.equal(got.body.toString(), words); await v.context.close()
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
    await saved(page, () => page.click('#save-picture')); await page.waitForSelector('#say:not([hidden])', { timeout: WAIT }); assert.equal((await page.innerText('#say-words')).trim(), words); assert.deepEqual(await english(page, words), [], 'the words to say'); await page.locator('#say button', { hasText: pt('I have told them') }).click(); await page.waitForTimeout(400); assert.deepEqual(await english(page), [], 'the end'); assert.deepEqual(v.faults, []); await v.context.close()
})
/** What a page says when one half of a pair is there: the sentence up to its number. */
const HALVES = Object.keys(WORDS).filter(en => /\(pair \{\}\)$/.test(en)).map(en => WORDS[en].split('{}')[0])
test('a secret in two pictures: made, given one after the other on /open/ and on /secret/, and opened, with no English word (#522)', async () => {
    const v = await visitor(PT), { page } = v, names = ['Gmail', 'Saturn', 'Monarch', 'Alpine', 'Liftoff', 'Blossom', 'Double helix', 'Balloon', 'Daylight', 'Aurora']; await go(page, '/secret/share/'); await page.fill('#secret', 'Done'); await page.waitForSelector('#card[data-state=ready]', { state: 'attached', timeout: WAIT })
    await page.click('#to-pair'); await page.waitForFunction(() => document.querySelector('#pair-key')?.src && !document.querySelector('#save-key').disabled, null, { timeout: WAIT }); assert.deepEqual(await english(page, ...names), [], 'the two pictures')
    const data = await saved(page, () => page.click('#save-part')); assert.deepEqual(await english(page), [], 'the data is saved'); const key = await saved(page, () => page.click('#save-key')); assert.deepEqual(await english(page), [], 'the key is saved'); await page.click('#pair-done'); await page.waitForSelector('#done:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), [], 'the end')
    for (const [at, input, first, then] of [['/open/', '#open-picture', key, data], ['/secret/', '#file', data, key]]) {
        const w = await visitor(PT), p = w.page, give = x => p.setInputFiles(input, { name: 'x.png', mimeType: 'image/png', buffer: x.body }); await go(p, at); await english(p); await give(first); await p.waitForFunction(ways => ways.some(w => document.body.innerText.includes(w)), HALVES, { timeout: WAIT }); assert.deepEqual(await english(p), [], at + ' with one half')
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
    const v = await visitor(PT), { page } = v, theirs = ['Done']; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 'cartao.png', mimeType: 'image/png', buffer: body }); await page.waitForSelector('#swap-answer', { timeout: WAIT }); assert.equal(await page.innerText('#swap-title'), pt('Calls themselves {}, not compared yet', 'Done')); const hex = await page.textContent('.swap-one-card .mono'); await page.click('.swap-one-card summary'); assert.deepEqual(await english(page, ...theirs, hex), [])
    await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT }); const { body: answer } = await saved(page, () => page.click('#save-answer')); for (const d of await page.locator('#swap-place details:visible > summary').all()) await d.click(); assert.deepEqual(await english(page, ...theirs, hex), [], 'the answer'); await page.click('#swap-same'); await page.waitForSelector('#swap-compared', { timeout: WAIT }); assert.deepEqual(await english(page, ...theirs, hex), [], 'compared')
    await go(a.page, '/'); await a.page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await a.page.setInputFiles('#file', { name: 'answer.png', mimeType: 'image/png', buffer: answer }); await a.page.click('#swap-keep', { timeout: WAIT }); await a.page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }); await a.page.fill('#start-text', 'Open it'); await a.page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT })
    const secret = await saved(a.page, () => a.page.click('#live-save')); await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 's.png', mimeType: 'image/png', buffer: secret.body }); await page.waitForSelector('#signed-by', { timeout: WAIT }); await page.click('#signed-by summary'); assert.ok((await page.innerText('#signed-by')).startsWith(pt('From {}, compared.', 'Done'))); assert.deepEqual(await english(page, ...theirs, 'Open it'), [], 'a signed message'); assert.deepEqual(v.faults, []); await a.context.close(); await v.context.close()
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
const tool = (...args) => execFileSync('python3', ['tools/lang.py', ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString()
test('the list: no sentence of the pages is without Portuguese, and every English sentence in it is still on the site', () => {
    assert.deepEqual(JSON.parse(tool('missing', 'pt')), {}, 'new in English: python3 tools/lang.py missing pt > new.json'); assert.deepEqual(JSON.parse(tool('unused', 'pt')), {}, 'changed in English, or gone: python3 tools/lang.py unused pt')
})
test('no word of a translation stands in code, in a page or in a test, and each page loads only its own words', async () => {
    const card = JSON.parse(await readFile(path.join(LANG, 'card.json'), 'utf8')), long = [...Object.entries(WORDS).filter(([en, to]) => en !== to).map(([, to]) => to), card.title, card.line, ...Object.values(card.words), ...card.occasions.map(o => o.text), ...Object.values(card.says).flat()].map(x => x.split(/\{[\d!]?\}/).sort((a, b) => b.length - a.length)[0].trim()).filter(x => x.length > 12 && /[ãçõáéêíóúà]| /.test(x))
    for (const d of ['website/assets', 'website/pages', 'website/parts', 'tools', 'tests']) for (const f of await readdir(path.join(ROOT, d), { recursive: true })) if (/\.(m?js|html|md|py|json)$/.test(f)) { const t = await readFile(path.join(ROOT, d, f), 'utf8'); assert.deepEqual(long.filter(x => t.includes(x)), [], `${d}/${f}`) }
    for (const [at, own, not] of [['/open/', 'open-swap', 'secret-share'], ['/secret/', 'secret-wrong', 'open-swap']]) {
        const v = await visitor(PT), { page } = v; await go(page, at); await english(page); const asked = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => n.includes('/lang/') && !n.endsWith('/say.mjs'))); assert.equal(asked.length, 1, at); assert.match(asked[0], new RegExp(`/lang/pt/${at.replaceAll('/', '')}\\.mjs$`))
        const text = await page.evaluate(async a => (await fetch(a).catch(() => null))?.text(), asked[0]) ?? '', first = async f => Object.values(JSON.parse(await readFile(path.join(LANG, f + '.json'), 'utf8')))[5]; if (text) { assert.ok(text.includes(await first(own)), at); assert.ok(!text.includes(await first(not)), at) }
        await v.context.close()
    }
})
test('the tool for a translator: a new sentence is found, with its file, and put there, sorted; a changed one is named; and what is wrong stops the build', async () => {
    const at = await mkdtemp(path.join(os.tmpdir(), 'lang-'))
    try {
        for (const d of ['tools', 'website']) await cp(path.join(ROOT, d), path.join(at, d), { recursive: true, filter: f => !/static|__pycache__|\.webp$|\.png$|\.jpg$/.test(f) })
        for (const d of Object.keys(JSON.parse(await readFile(path.join(ROOT, 'website/lang/pages.json'), 'utf8')).pages).map(x => x.slice(1, -1))) await cp(path.join(ROOT, 'www', d, 'index.html'), path.join(at, 'www', d, 'index.html')); const run = (...args) => { try { return { ok: true, out: execFileSync('python3', ['tools/lang.py', ...args], { cwd: at, stdio: ['ignore', 'pipe', 'ignore'] }).toString() } } catch (e) { return { ok: false, out: e.stdout.toString() } } }
        const page = path.join(at, 'www/open/index.html'), en = 'A made-up sentence, for {}.', html = await readFile(page, 'utf8'); await writeFile(page, html.replace('</h1>', '</h1><p>A made-up sentence.</p><p translate="no">Not this one.</p><img alt="A made-up picture">'))
        const found = JSON.parse(run('missing', 'pt').out), [file] = Object.keys(found); assert.match(file, /^open-/); assert.deepEqual(Object.keys(found[file]), ['A made-up sentence.', 'A made-up picture'])
        const put = async x => { await writeFile(path.join(at, 'new.json'), JSON.stringify(x)); return run('add', 'pt', 'new.json') }, one = await put({ [file]: { 'A made-up sentence.': 'Um dois', 'A made-up picture': '' } }); assert.ok(one.ok, one.out); assert.match(one.out, /1 added, 1 with no answer yet/)
        const words = JSON.parse(await readFile(path.join(at, `website/lang/pt/${file}.json`), 'utf8')); assert.equal(words['A made-up sentence.'], 'Um dois'); assert.deepEqual(Object.keys(words), Object.keys(words).sort()); assert.deepEqual(JSON.parse(run('missing', 'pt').out), { [file]: { 'A made-up picture': '' } })
        await writeFile(page, html); assert.deepEqual(JSON.parse(run('unused', 'pt').out), { [file]: ['A made-up sentence.'] }); run('unused', 'pt', '--remove'); assert.deepEqual(JSON.parse(run('unused', 'pt').out), {})
        for (const [x, want] of [[{ [file]: { [en]: 'Um dois' } }, /same places/], [{ [file]: { [en]: '<b>{}</b>' } }, /has a </], [{ [file]: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`Sentence ${i} is here, and it is made up`, 'Um dois'])) }, /is the most: cut it in two/], [{ other: { 'A made-up word': 'Um' } }, /no page in pages\.json names it/], [{ [file]: { '{} and {} and {} and {}': '{} e {} e {} e {}' } }, /more than three places/], [{ [file]: { 'Nobody says this one': 'Um' } }, /stands nowhere on the site/]]) { const did = await put(x); assert.ok(!did.ok); assert.match(did.out, want) }
    } finally { await rm(at, { recursive: true, force: true }) }
})
const PAGES = JSON.parse(await readFile(path.join(ROOT, 'website/lang/pages.json'), 'utf8')), WHOLE = PAGES.whole.map(at => '/pt' + at)
test('a page with an address of its own: whole without JavaScript too, its links stay in the language, and a search engine finds both', async () => {
    for (const at of WHOLE) {
        const w = await visitor({ javaScriptEnabled: false }); await w.page.goto(origin + at); const html = await w.page.content(), first = await readFile(path.join(ROOT, 'www', at.slice(3), 'index.html'), 'utf8')
        assert.match(html, /<html[^>]* lang="pt-PT"/); assert.match(html, new RegExp(`rel="canonical" href="[^"]*${at}"`)); for (const [t, me] of [[html, at], [first, at.slice(3)]]) { assert.match(t, new RegExp(`rel="canonical" href="[^"]*\\.ai${me}"`)); for (const [c, to] of [['en', at.slice(3)], ['pt', at]]) assert.match(t, new RegExp(`hreflang="${c}" href="[^"]*\\.ai${to}"`)) }
        assert.deepEqual(await english(w.page), [], at + ' without JavaScript'); assert.ok(await w.page.locator('main a').count() > 0); for (const a of await w.page.locator('a').evaluateAll(l => l.map(x => x.getAttribute('href')))) { const to = a.split(/[?#]/)[0]; assert.ok(!PAGES.whole.includes(to) || /lang=en/.test(a), a); if (to in PAGES.pages && !PAGES.whole.includes(to)) assert.match(a, /[?&]lang=pt/) } await w.context.close()
        const v = await visitor({ ...PT, locale: 'en-GB' }), { page } = v; await go(page, at); await page.waitForLoadState('networkidle'); assert.deepEqual(await english(page), [], at + ' in a browser in English'); assert.equal(new URL(page.url()).pathname, at); for (const width of [1160, 1280, 1440]) { await page.setViewportSize({ width, height: 800 }); assert.ok((await page.locator('nav.site').boundingBox()).height < 80, `${at}: the bar at the top is one line, at ${width}`) } assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('who has a browser in Portuguese is led to the Portuguese page, everybody else stays, and a choice is kept', async () => {
    const at = PAGES.whole[0], v = await visitor(PT), { page } = v, where = () => page.evaluate(() => location.pathname); await go(page, at + '?via=x#made-up'); await page.waitForURL('**/pt' + at + '?via=x#made-up', { timeout: WAIT })          // with the part after the #: on other pages it holds a key
    await page.locator('footer [data-other]').click(); await page.waitForLoadState('networkidle'); assert.equal(await where(), at); await go(page, at); await page.waitForLoadState('networkidle'); assert.equal(await where(), at, 'English was chosen'); await page.locator('footer [data-other]').click(); await page.waitForURL('**/pt' + at + '**', { timeout: WAIT }); await go(page, at); await page.waitForURL('**/pt' + at, { timeout: WAIT })
    for (const locale of ['en-GB', 'fr-FR']) { const w = await visitor({ locale }); await go(w.page, at); await w.page.waitForLoadState('networkidle'); assert.equal(new URL(w.page.url()).pathname, at); assert.ok(!w.sent.some(s => s.includes('/lang/pt/'))); await w.context.close() } await v.context.close()
})
test('from the Portuguese examples to the message: "open it here", saved, and what the page says when a file does not come', async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/pt/examples/'); await page.locator('#x-alpine .h-btn').click(); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page, card.secret), [])
    await v.context.route(/amazonaws|sgraph/, r => r.abort()); await go(page, '/pt/examples/'); await page.waitForLoadState('networkidle'); await page.locator('#x-notes button').click(); await page.waitForFunction(w => document.querySelector('#x-notes .m-says').textContent.startsWith(w), pt('It did not come: {}. Press again.', '\u0000').split('\u0000')[0], { timeout: WAIT }); await v.context.close()
})
for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) for (const colorScheme of ['light', 'dark']) test(`it looks right in Portuguese: ${name}, ${colorScheme}`, async () => {
    const v = await visitor({ ...PT, viewport, colorScheme }), { page } = v; for (const at of ['open', ...WHOLE.map(x => x.slice(1, -1)), 'secret']) { await go(page, `/${at}/`); await english(page); await page.evaluate(async () => { for (const i of document.images) if (i.src && i.checkVisibility()) { i.loading = 'eager'; await i.decode().catch(() => {}) } }); await look(page, `pt-${at.replaceAll('/', '-')}-${name}-${colorScheme}`) }
    await page.setInputFiles('#file', await example('alpine')); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); await page.waitForTimeout(300); await look(page, `pt-read-${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close()
})
