/* test_lang.mjs: /open/ and /secret/ in another language (Issues__Send #554): who opens a card with a phone in Portuguese sees no English word on the way, what the sender wrote is never touched,
 * nobody else loads a byte of it, and a sentence that changes in English is found here.
 *
 *   node --test tests/test_lang.mjs          PART=way, picture, list or looks runs one part. See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, origin, start, end, visitor, go, look, saved, choice, toSend } from './browser.mjs'
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import { LANG, WORDS, english, pt } from './lang.mjs'
import { MESSAGES } from '../tools/examples/files.mjs'
import { parts } from './stop.mjs'

/** "Swap keys with somebody" asks for a name first, the first time (#574 A1): the made-up name, or this one. */
const named = async (page, name) => { await page.waitForSelector('#swap-make, #swap-picture img, #swap-inside', { timeout: WAIT }); if (await page.isVisible('#swap-make')) { if (name) await page.fill('#swap-first-name', name); else await page.click('#swap-first-name-made-up'); await page.click('#swap-make') } }

before(start); after(end)
const { skip } = parts('way', 'picture', 'list', 'looks')
const PT = { locale: 'pt-PT', viewport: { width: 390, height: 844 } }, card = MESSAGES.find(m => m.id === 'alpine'), example = async id => ({ name: 'imagem.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, `website/assets/examples/${id}.webp`)) })
/** A file in a picture, made on the page that sends, with its key in it. */
async function pictureOf(name, mimeType, buffer) { const v = await visitor(), a = v.page; await toSend(a); await a.setInputFiles('#file', { name, mimeType, buffer }); await a.check('input[name=via][value=picture]'); await choice(a, 'input[name=who][value=open]'); await a.click('#go'); await a.waitForSelector('#give-save', { timeout: WAIT }); const { body } = await saved(a, () => a.click('#give-save')); await v.context.close(); return { name: 'imagem.png', mimeType: 'image/png', buffer: body } }
test('a card, on a phone in Portuguese: from the first screen to the message there is no English word, and the message is as it was written', { skip: skip('way') }, async () => {
    for (const at of ['/open/', '/secret/']) {
        const v = await visitor(PT), { page } = v; await go(page, at); assert.deepEqual(await english(page), [], at); for (const d of await page.locator('details:visible > summary').all()) await d.click(); assert.deepEqual(await english(page), [], at + ' with everything open')
        await page.setInputFiles(at === '/open/' ? '#open-picture' : '#file', await example('alpine')); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT })
        assert.equal(await page.textContent('#read-text'), card.secret); assert.deepEqual(await english(page, card.secret), [], at + ' when it is open'); assert.equal(await page.innerText('#read h1'), pt('It is open'))
        await page.click('#hide'); assert.deepEqual(await english(page), [], 'hidden'); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('a picture that is not ours, and one that asks for words: said in Portuguese', { skip: skip('way') }, async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('nada') }); await page.waitForFunction(w => document.querySelector('#progress').textContent.startsWith(w), pt('There is no message from Send in this file. Choose the picture, or the encrypted .txt file, that you got.'), { timeout: WAIT }); assert.deepEqual(await english(page), [])
    for (const [size, said] of [[600, 'We found nothing from Send in this picture. A part of it may be missing, or it is not one of ours.'], [400, 'This picture is very small, so we could not read it.']]) {
        const other = Buffer.from(await page.evaluate(size => { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').fillRect(90, 90, 99, 99); return c.toDataURL().split(',')[1] }, size), 'base64'); await page.setInputFiles('#open-picture', { name: 'gato.png', mimeType: 'image/png', buffer: other })
        await page.waitForFunction(w => document.querySelector('#progress').textContent.startsWith(w), pt(said + ' Is it the right one? Open it large in your chat, save it, and choose the saved one. If that does not help, ask for it again, as a file or as text.'), { timeout: WAIT }); assert.deepEqual(await english(page), []) }
    await go(page, '/secret/'); await page.setInputFiles('#file', { name: 'monarch.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, 'tests/old-pictures/home-monarch-six-words.webp')) }); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), []); await v.context.close()
})
test('in the browser of another app, and what this page sent: in Portuguese too (#430)', { skip: skip('way') }, async () => {
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', app = 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Mobile Safari/537.36'
    const picture = await pictureOf('Trip.txt', 'text/plain', Buffer.from('nada'))
    for (const userAgent of [safari + ' Instagram 350.0', safari, app]) {
        const v = await visitor({ ...PT, userAgent }), { page } = v; await go(page, '/open/'); await english(page); await page.locator('#inside-app summary').click(); assert.deepEqual(await english(page), [], userAgent); if (process.env.SHOTS && userAgent.includes('Instagram')) await look(page, 'pt-inside')
        await page.locator('#inside-app button').click(); await page.waitForTimeout(300); assert.deepEqual(await english(page), [], 'the address')
        await page.setInputFiles('#open-picture', picture); await page.waitForSelector('#save-file', { timeout: WAIT }); await page.click('#save-file'); await page.waitForSelector('#inside-save', { timeout: WAIT }); assert.deepEqual(await english(page, 'Trip.txt', 'nada'), [], 'after Save'); await page.locator('#inside-save > p:last-child button').click(); await v.context.close()
    }
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.locator('.sg-obs-panel-btn').click(); await page.waitForTimeout(300); const data = await page.locator('[role=dialog] pre').allTextContents(); assert.deepEqual(await english(page, ...data.map(x => x.replace(/\s+/g, ' ').trim())), []); await v.context.close()
})
test('a file in a picture: its card is in Portuguese, and its name and its words are the sender\'s, also when they are words of ours', { skip: skip('way') }, async () => {
    const words = 'Open it\nSend\nKeys\n', picture = await pictureOf('Copy.txt', 'text/plain', Buffer.from(words))
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', picture); await page.waitForSelector('#save-file', { timeout: WAIT }); assert.deepEqual(await english(page, 'Copy.txt', words.replace(/\s+/g, ' ').trim()), [])
    assert.equal(await page.textContent('#file-text'), words); assert.equal(await page.innerText('#got strong'), 'Copy.txt'); assert.equal(await page.innerText('#link-title'), pt('Here it is')); const got = await saved(page, () => page.click('#save-file')); assert.equal(got.name, 'Copy.txt'); assert.equal(got.body.toString(), words); await v.context.close()
})
test('a zip: our words are in Portuguese, and the names of its files and folders stay as they are, also when they are words of ours', { skip: skip('way') }, async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/open/'); await english(page)
    const zip = Buffer.from(await page.evaluate(async () => { const { writeZip } = await import('/assets/app/zip.js'), made = await writeZip([['Keys/Copy', 'Back'], ['Send/Open.txt', 'Save it\n'], ['Done', 'words']].map(([path, x]) => ({ path, file: new File([x], path.split('/').pop()) }))), b = new Uint8Array(await new Response(made.blob ?? made).arrayBuffer()); return btoa(String.fromCharCode(...b)) }), 'base64')
    await page.setInputFiles('#open-picture', await pictureOf('Trip.zip', 'application/zip', zip)); await page.waitForSelector('#zip-files', { state: 'attached', timeout: WAIT }); const theirs = ['Trip.zip', 'Keys', 'Send', 'Copy', 'Open.txt', 'Done', 'Back', 'Save it', 'words', 'Keys/Copy', 'Send/Open.txt', 'TXT', 'txt']
    const names = () => page.locator('#zip strong').allTextContents(); assert.deepEqual((await names()).sort(), ['Copy', 'Done', 'Keys', 'Open.txt', 'Send']); assert.deepEqual(await english(page, ...theirs), [])
    await page.click('#zip-other'); await page.waitForSelector('#zip-pictures:not([hidden]) .zip-tile', { timeout: WAIT }); assert.deepEqual((await page.locator('.zip-card-name').allTextContents()).sort(), ['Copy', 'Done', 'Open.txt']); assert.deepEqual(await english(page, ...theirs), [], 'the gallery')
    await page.locator('.zip-tile', { hasText: 'Open.txt' }).click(); await page.waitForSelector('#zip-one:not([hidden]) #zip-save', { timeout: WAIT }); assert.equal(await page.innerText('#zip-name'), 'Send/Open.txt'); assert.deepEqual(await english(page, ...theirs), [], 'one file of it'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('who sends a secret, by the way through /secret/: every screen is in Portuguese, and the secret is not touched', { skip: skip('way') }, async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/secret/'); await english(page); await page.click('#doors a[href="/secret/share/"]'); await page.waitForSelector('#secret', { state: 'visible', timeout: WAIT }); const names = ['Gmail', 'Saturn', 'Monarch', 'Alpine', 'Liftoff', 'Blossom', 'Double helix', 'Balloon', 'Daylight', 'Aurora']
    await page.fill('#secret', 'Done'); await page.waitForSelector('#card[data-state=ready]', { state: 'attached', timeout: WAIT }); assert.deepEqual(await english(page, ...names), []); await page.click('#more-choices summary'); assert.deepEqual(await english(page, ...names), [], 'more choices'); assert.ok(await page.isVisible('#lock-off')); assert.deepEqual(await english(page, ...names), [], 'the sentence before the picture goes (#522 e)')
    await saved(page, () => page.click('#save-picture')); await page.waitForSelector('#send:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), [], 'no words to say'); await page.click('#open-done'); await page.waitForTimeout(400); assert.deepEqual(await english(page), [], 'the end'); assert.deepEqual(v.faults, []); await v.context.close()
})
/** What a page says when one half of a pair is there: the sentence up to its number. */
const HALVES = Object.keys(WORDS).filter(en => /\(pair \{\}\)$/.test(en)).map(en => WORDS[en].split('{}')[0])
test('a secret in two pictures: made, given one after the other on /open/ and on /secret/, and opened, with no English word (#522)', { skip: skip('way') }, async () => {
    const v = await visitor(PT), { page } = v, names = ['Gmail', 'Saturn', 'Monarch', 'Alpine', 'Liftoff', 'Blossom', 'Double helix', 'Balloon', 'Daylight', 'Aurora']; await go(page, '/secret/share/'); await page.fill('#secret', 'Done'); await page.waitForSelector('#card[data-state=ready]', { state: 'attached', timeout: WAIT })
    await page.click('#to-pair'); await page.waitForFunction(() => document.querySelector('#pair-key')?.src && !document.querySelector('#save-key').disabled, null, { timeout: WAIT }); assert.deepEqual(await english(page, ...names), [], 'the two pictures')
    const data = await saved(page, () => page.click('#save-part')); assert.deepEqual(await english(page), [], 'the data is saved'); const key = await saved(page, () => page.click('#save-key')); assert.deepEqual(await english(page), [], 'the key is saved'); await page.click('#pair-done'); await page.waitForSelector('#done:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), [], 'the end')
    for (const [at, input, first, then] of [['/open/', '#open-picture', key, data], ['/secret/', '#file', data, key]]) {
        const w = await visitor(PT), p = w.page, give = x => p.setInputFiles(input, { name: 'x.png', mimeType: 'image/png', buffer: x.body }); await go(p, at); await english(p); await give(first); await p.waitForFunction(ways => ways.some(w => document.body.innerText.includes(w)), HALVES, { timeout: WAIT }); assert.deepEqual(await english(p), [], at + ' with one half')
        await give(then); await p.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await p.textContent('#read-text'), 'Done'); assert.deepEqual(await english(p, 'Done'), [], at + ' when it is open'); assert.deepEqual(w.faults, []); await w.context.close()
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})
/** Every word that a page paints on a canvas from now on. */
const painted = page => page.context().addInitScript(() => { globalThis.painted = new Set(); const paint = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { painted.add(t); return paint.call(this, t, ...a) } })
const OWN = /^(0[01]|1[01]|Example|SGit|Send| |send\.sgit\.ai)$/, onIt = async page => (await page.evaluate(() => [...painted])).filter(t => t && !OWN.test(t))
test('the picture that somebody makes on a page in Portuguese has Portuguese words on it, and so has its text for who cannot see it (#581)', { skip: skip('picture') }, async () => {
    const v = await visitor(PT), { page } = v; await painted(page); await go(page, '/secret/share/'); await english(page)
    await page.waitForFunction(w => document.querySelector('#card').alt.includes(w), pt('Save this picture, then open it at send.sgit.ai/open/'), { timeout: WAIT }); await page.evaluate(() => painted.clear())          // the example too, also when it was made before the words came
    await page.fill('#secret', 'Done'); await page.waitForSelector('#card[data-state=ready]', { state: 'attached', timeout: WAIT })
    const words = await onIt(page), alt = await page.getAttribute('#card', 'alt'); assert.ok(words.includes(pt('Save this picture, then open it at send.sgit.ai/open/')), words.join(' | ')); assert.ok(alt.includes(pt('Save this picture, then open it at send.sgit.ai/open/')), alt)
    for (const t of words) assert.doesNotMatch(t, /\b(the|this|picture|opens|until|sender|you|with|message)\b/i, t); assert.doesNotMatch(alt, /\b(the|this|picture|opens|until|sender|with)\b/i)
    assert.deepEqual(v.faults, []); await v.context.close()
    /* what stands under an opened secret, with each way to open it, and with an end or without: a visitor met this one in English */
    const o = await visitor(PT); await go(o.page, '/secret/'); await english(o.page); const none = await o.page.evaluate(() => ['picture', 'link', 'text'].flatMap(n => ['', ' until 3 January 2027,'].flatMap(u => ['also has the passphrase', 'has it'].map(w => `Save it where you keep passwords. Our page opens this ${n}${u} for anyone who ${w}.`))).filter(t => !globalThis.sgWords(t))); assert.deepEqual(none, []); await o.context.close()
    /* all that the other cards can say, in the list of a page that sends */
    const w = await visitor(PT), p = w.page; await go(p, '/send/'); await english(p)
    const said = await p.evaluate(async () => {
        const [m, f, k, h, x, u, { own }, { DRAWINGS }, c] = await Promise.all(['message-card', 'file-card', 'file-picture-card', 'pair-card', 'key-card-paper', 'papers', 'drawn/engine', 'drawn/index', 'carry'].map(n => import(`/assets/secret/${n}.mjs`))), out = [], until = c.untilLine(Date.now() + 7 * 864e5)
        const texts = w => { for (const [k, t] of Object.entries(own(w))) if (typeof t === 'string' && t) out.push([k, t]); else if (Array.isArray(t)) t.forEach(x => out.push([k, x])) }
        for (const opens of ['person', 'passphrase', 'open']) { for (const line of [until, 'It has no end date', c.untilLine(Date.now() + 1000)]) { texts(m.cardWords({ opens, print: 'sha256:0123456789abcdef', until: line })); for (const place of ['google', 'send']) for (const part of [true, false]) texts(f.cardWords({ opens, print: 'sha256:0123456789abcdef', size: '5 MB', place, until: line, part })) }; out.push(['picture', k.pictureAlt({ size: '5 MB', opens })]) }
        DRAWINGS.forEach((d, drawing) => { texts({ says: d.says }); for (const kind of ['part', 'key', 'whole']) texts(h.halfWords({ kind, mark: 'abcd', drawing })) }); out.push(['card', x.cardAlt({ name: 'Q' })], ['answer', x.cardAlt({ answer: true })], ['public', u.cardAlt({ print: 'sha256:0123456789abcdef' })]); return out
    })
    assert.ok(said.length > 150, `${said.length}`); const left = [...new Set(said.filter(([k]) => !['picture', 'card', 'answer', 'public'].includes(k)).map(([, t]) => t).filter(t => /\b(the|this|that|it|its|opens|until|sender|you|with|message|key|file|words|person|encrypted|from|start)\b/i.test(t)))]
    const key = await p.evaluate(async () => { const { halfWords } = await import('/assets/secret/pair-card.mjs'), { DRAWINGS } = await import('/assets/secret/drawn/index.mjs'); return DRAWINGS.map((d, drawing) => halfWords({ kind: 'key', mark: 'abcd', drawing }).says[0]) }); for (const t of key) assert.match(t, / (is|are) the key\./, 'the half with the key says that it is the key')
    assert.deepEqual(left, []); for (const [k, t] of said) if (['picture', 'card', 'answer', 'public'].includes(k)) assert.match(t, /send\.sgit\.ai/)
    await w.context.close()
})
test('who reads Portuguese never sees the English page first, on /open/, /secret/ and /secret/share/; and when its words do not come, the page is there all the same (#749, item 8)', { skip: skip('picture') }, async () => {
    /* what a person could read, at each frame from the first one: the heading, when it can be seen */
    const watch = c => c.addInitScript(() => { globalThis.frames_ = []; const look = () => { const h = document.querySelector('h1'); if (h && getComputedStyle(document.body).opacity !== '0') { const t = h.textContent.trim(); if (frames_.at(-1) !== t) frames_.push(t) }; requestAnimationFrame(look) }; requestAnimationFrame(look) })
    for (const at of ['/open/', '/secret/', '/secret/share/']) for (const slow of [0, 400]) {
        const v = await visitor(PT), { page } = v; await watch(v.context); if (slow) await v.context.route('**/assets/lang/pt/*.mjs', async r => { await new Promise(ok => setTimeout(ok, slow)); await r.continue() })
        await go(page, at); await english(page); await page.waitForFunction(() => frames_.length); const seen = await page.evaluate(() => frames_); for (const t of seen) assert.ok(Object.values(WORDS).includes(t), `${at}, ${slow} ms: "${t}"`); assert.equal(await page.getAttribute('html', 'data-lang-waits'), null); assert.deepEqual(v.faults, []); await v.context.close()
        const e = await visitor(); await e.context.addInitScript(() => { globalThis.waited = false; new MutationObserver(() => { if (document.documentElement.hasAttribute('data-lang-waits')) waited = true }).observe(document, { subtree: true, attributes: true }) }); await go(e.page, at); assert.equal(await e.page.evaluate(() => waited || document.documentElement.hasAttribute('data-lang-waits')), false, 'in English nothing waits'); await e.context.close()
    }
    const v = await visitor(PT), { page } = v; await v.context.route('**/assets/lang/pt/*.mjs', r => r.abort()); await go(page, '/open/'); await page.waitForFunction(() => getComputedStyle(document.body).opacity === '1', null, { timeout: 4000 }); assert.equal(await page.innerText('h1'), 'Open what you got'); await v.context.close()
})
test('a page in English paints the same English words as before, and the card of the card creator keeps the title that a person wrote', { skip: skip('picture') }, async () => {
    const v = await visitor(), { page } = v; await painted(page); await go(page, '/secret/share/'); await page.fill('#secret', 'Done'); await page.waitForSelector('#card[data-state=ready]', { state: 'attached', timeout: WAIT }); assert.ok((await onIt(page)).includes('Save this picture, then open it at send.sgit.ai/open/')); await v.context.close()
    const w = await visitor(PT), p = w.page; await painted(p); await go(p, '/pt/tools/cards/'); await p.evaluate(() => { document.getElementById('card-options').open = true }); await p.fill('#title', 'Keys'); await p.waitForFunction(() => painted.has('Keys'), null, { timeout: WAIT }); assert.ok((await onIt(p)).includes('Keys')); await w.context.close()
})
test('a text that is made to keep the patterns busy costs nothing, in a secret and anywhere else on the page (security, round 181)', { skip: skip('way') }, async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/secret/'); await english(page)
    const took = await page.evaluate(async () => { const out = []; for (const text of [', '.repeat(8000), ', '.repeat(290), 'a, '.repeat(190) + '1 KB']) for (const at of ['#read-text', 'main']) { const p = document.createElement('p'), t = performance.now(); p.textContent = text; document.querySelector(at).append(p); await new Promise(ok => setTimeout(ok, 0)); out.push(performance.now() - t); p.title = text; await new Promise(ok => setTimeout(ok, 0)); out.push(performance.now() - t); p.remove() } return Math.max(...out) })
    assert.ok(took < 1500, `${Math.round(took)} ms`); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a key card on /open/: read, answered and compared in Portuguese, and the name on it is not touched, also when it is a word of ours', { skip: skip('way') }, async () => {
    const a = await visitor(); await go(a.page, '/'); await a.page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await a.page.click('#swap-keys'); await named(a.page); await a.page.waitForSelector('#swap-picture img', { timeout: WAIT }); await a.page.fill('#swap-name', 'Done'); await a.page.waitForSelector('#swap-picture img[alt*="It says: Done."]', { timeout: WAIT }); const { body } = await saved(a.page, () => a.page.click('#save-card'))
    const v = await visitor(PT), { page } = v, theirs = ['Done']; await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 'cartao.png', mimeType: 'image/png', buffer: body }); await page.waitForSelector('#swap-answer', { timeout: WAIT }); assert.equal(await page.innerText('#swap-title'), pt('Somebody who calls themselves {}', 'Done')); const hex = await page.textContent('.swap-one-card .mono'); await page.click('.swap-one-card summary'); assert.deepEqual(await english(page, ...theirs, hex), [])
    await page.click('#swap-answer'); assert.deepEqual(await english(page, ...theirs, hex), [], 'the field is empty: why, and the other way'); await page.fill('#swap-my-name', 'Rui'); await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT }); const { body: answer } = await saved(page, () => page.click('#save-answer')); for (const d of await page.locator('#swap-place details:visible > summary').all()) await d.click(); assert.deepEqual(await english(page, ...theirs, hex), [], 'the answer'); await page.click('#swap-same'); await page.waitForSelector('#swap-compared', { timeout: WAIT }); assert.deepEqual(await english(page, ...theirs, hex), [], 'compared')
    await go(a.page, '/'); await a.page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await a.page.setInputFiles('#file', { name: 'answer.png', mimeType: 'image/png', buffer: answer }); await a.page.click('#swap-keep', { timeout: WAIT }); await a.page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }); await a.page.fill('#start-text', 'Open it'); await a.page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT })
    const secret = await saved(a.page, () => a.page.click('#live-save')); await go(page, '/open/'); await english(page); await page.setInputFiles('#open-picture', { name: 's.png', mimeType: 'image/png', buffer: secret.body }); await page.waitForSelector('#signed-by', { timeout: WAIT }); await page.click('#signed-by summary'); assert.ok((await page.innerText('#signed-by')).startsWith(pt('From {}, compared.', 'Done'))); assert.deepEqual(await english(page, ...theirs, 'Open it'), [], 'a signed message'); assert.deepEqual(v.faults, []); await a.context.close(); await v.context.close()
})
test('a letter in Portuguese: somebody with no key answers a card, the letter is opened, the number stands in groups to read aloud, and it is compared, with no English word (#574)', { skip: skip('way') }, async () => {
    const theirs = ['Ana', 'Done', 'Open it'], a = await visitor(), n = await visitor(PT), { page } = n; await go(a.page, '/'); await a.page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await a.page.click('#swap-keys'); await named(a.page, 'Ana'); await a.page.waitForSelector('#swap-picture img', { timeout: WAIT }); const card = await saved(a.page, () => a.page.click('#save-card'))
    const made = page => page.locator('.mono, [translate=no], #swap-pair span').allTextContents(), none = async (page, where) => assert.deepEqual(await english(page, ...theirs, ...await made(page), ...(await page.locator('#swap-pair').allTextContents())), [], where)
    await go(page, '/open/'); await page.setInputFiles('#open-picture', { name: 'c.png', mimeType: 'image/png', buffer: card.body }); await page.getByRole('button', { name: pt('Write a letter to {}', 'Ana') }).click({ timeout: WAIT }); await page.waitForSelector('#letter-first-name', { timeout: WAIT }); await page.check('#letter-once'); await none(page, 'a first letter'); await page.fill('#letter-first-name', 'Done'); await page.fill('#letter-write', 'Open it')
    n.accept = false
    await page.locator('.sg-lang a[hreflang="en"]').click()
    assert.match(n.asked, /perdes o que escreveste/, 'language switch with a letter in progress (#1046)')
    assert.equal(await page.inputValue('#letter-write'), 'Open it')
    n.accept = true
    await page.check('#letter-names'); await page.click('#letter-make'); await page.waitForSelector('#letter-picture', { timeout: WAIT }); await none(page, 'it is ready'); const letter = await saved(page, () => page.click('#letter-save'))
    await a.page.evaluate(() => { localStorage['send.sgit.ai.lang'] = 'pt' }); await go(a.page, '/open/'); await a.page.setInputFiles('#open-picture', { name: 'l.png', mimeType: 'image/png', buffer: letter.body }); await a.page.click('#swap-number summary'); await a.page.waitForSelector('#swap-same', { timeout: WAIT }); await none(a.page, 'opened'); assert.match(await a.page.textContent('#swap-pair'), /^\d{5}( \d{5}){7}$/); const tops = await a.page.locator('#swap-pair span').evaluateAll(l => l.map(x => { const { left, right, top } = x.getBoundingClientRect(); return [left, right, Math.round(top)] })); for (let i = 1; i < tops.length; i++) assert.ok(tops[i][2] > tops[i - 1][2] || tops[i][0] - tops[i - 1][1] > 3, 'a gap between the groups')
    await a.page.click('#swap-same'); await a.page.waitForSelector('#swap-compared', { timeout: WAIT }); await none(a.page, 'compared'); assert.deepEqual([...a.faults, ...n.faults], []); await a.context.close(); await n.context.close()
})
test('everybody else: the pages are in English and load nothing of it. The link changes it, the choice stays, and /secret/ stores nothing', { skip: skip('way') }, async () => {
    for (const locale of ['en-GB', 'fr-FR', 'es-ES']) { const v = await visitor({ locale }); for (const at of ['/open/', '/secret/', '/secret/share/']) { await go(v.page, at); await v.page.waitForLoadState('networkidle'); assert.equal(await v.page.evaluate(() => document.documentElement.lang), 'en-GB'); assert.equal(await v.page.locator('[data-lang]').innerText(), 'Português') } assert.ok(!v.sent.some(s => /\/lang\//.test(s))); await v.context.close() }
    const v = await visitor(), { page } = v, lang = () => page.evaluate(() => document.documentElement.lang), kept = () => page.evaluate(() => localStorage['send.sgit.ai.lang'])
    await go(page, '/secret/'); await page.click('[data-lang]'); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); assert.equal(await kept(), undefined, '/secret/ stores nothing')
    await go(page, '/open/'); assert.equal(await lang(), 'en-GB'); await page.click('[data-lang]'); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); assert.equal(await kept(), 'pt')
    for (const at of ['/secret/', '/secret/share/', '/open/']) { await go(page, at); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }) }
    await page.click('[data-lang]'); await page.waitForLoadState('networkidle'); assert.equal(await lang(), 'en-GB'); assert.equal(await kept(), 'en'); await v.context.close()
    const w = await visitor(PT); await go(w.page, '/open/'); await english(w.page); await w.page.click('[data-lang]'); await w.page.waitForLoadState('networkidle'); assert.equal(await w.page.evaluate(() => document.documentElement.lang), 'en-GB', 'a phone in Portuguese can have English too'); await w.context.close()
})
const tool = (...args) => execFileSync('python3', ['tools/lang.py', ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString()
test('the list: no sentence of the pages is without Portuguese, and every English sentence in it is still on the site', { skip: skip('list') }, () => {
    assert.deepEqual(JSON.parse(tool('missing', 'pt')), {}, 'new in English: python3 tools/lang.py missing pt > new.json'); assert.deepEqual(JSON.parse(tool('unused', 'pt')), {}, 'changed in English, or gone: python3 tools/lang.py unused pt')
})
test('no word of a translation stands in code, in a page or in a test, and each page loads only its own words', { skip: skip('list') }, async () => {
    const card = JSON.parse(await readFile(path.join(LANG, 'card.json'), 'utf8')), asks = JSON.parse(await readFile(path.join(LANG, 'ask.json'), 'utf8')), long = [...Object.entries({ ...WORDS, ...asks }).filter(([en, to]) => en !== to).map(([, to]) => to), card.title, card.line, ...Object.values(card.words), ...card.occasions.map(o => o.text), ...Object.values(card.says).flat()].map(x => x.split(/\{[\d!]?\}/).sort((a, b) => b.length - a.length)[0].trim()).filter(x => x.length > 12 && /[ãçõáéêíóúà]| /.test(x))
    for (const d of ['website/assets', 'website/pages', 'website/parts', 'tools', 'tests']) for (const f of await readdir(path.join(ROOT, d), { recursive: true })) if (/\.(m?js|html|md|py|json)$/.test(f) && !(d === 'tools' && f.startsWith('frame')) && !f.includes('vendor/see-inside/')) {          // tools/frame/: frame-put.mjs runs in other sites of Send, with no lang/ of ours, so it carries its own few words (#941); vendor/see-inside/ is the viewer of another site, copied byte for byte, with its own words in both languages (#977)
        let t = await readFile(path.join(ROOT, d, f), 'utf8')
        if (`${d}/${f}` === 'website/pages/about/privacy/index.html') { const own = t.match(/<div lang="pt">[^]*?<\/div>/g); assert.equal(own?.length, 1); t = t.replace(own[0], '') }          // that page has no address in Portuguese, and the key that a browser makes by itself has to be told to everybody: one part of its own, whose buttons test_always.mjs holds against the lists
        assert.deepEqual(long.filter(x => t.includes(x)), [], `${d}/${f}`) }
    for (const [at, own, not] of [['/open/', 'open-swap', 'secret-share'], ['/secret/', 'secret-wrong', 'open-swap']]) {
        const v = await visitor(PT), { page } = v; await go(page, at); await english(page); const asked = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => n.includes('/lang/') && !n.endsWith('/say.mjs'))); assert.equal(asked.length, 1, at); assert.match(asked[0], new RegExp(`/lang/pt/${at.replaceAll('/', '')}\\.mjs$`))
        const got = await fetch(asked[0]), text = await got.text(), first = async f => Object.values(JSON.parse(await readFile(path.join(LANG, f + '.json'), 'utf8')))[5]; assert.equal(got.status, 200, at); assert.ok(text.includes(await first(own)), at); assert.ok(!text.includes(await first(not)), at)          // asked for by the test: the policy of /open/ and /secret/ lets the page itself not read it, and then this was left out
        await v.context.close()
    }
})
test('what a first visitor found in Portuguese does not come back (Issues__Send #291): the sentences that the code shows are in the list, and the words that were put right stay so', { skip: skip('list') }, () => {
    for (const en of ['Type or paste a password', 'a new vault']) assert.ok(WORDS[en] && WORDS[en] !== en, `"${en}" stands in English on /pt/send/ and on the use cases`)
    const all = Object.values(WORDS).join('\n')
    for (const fault of ['Como vai', 'Copia-a no chat', 'deram a deles', 'Junta-os aos']) assert.ok(!all.includes(fault), fault)
})
test('the tool for a translator: a new sentence is found, with its file, and put there, sorted; a changed one is named; and what is wrong stops the build', { skip: skip('list') }, async () => {
    const at = await mkdtemp(path.join(os.tmpdir(), 'lang-'))
    try {
        for (const d of ['tools', 'website']) await cp(path.join(ROOT, d), path.join(at, d), { recursive: true, filter: f => !/static\/(?!api(\/|$))|__pycache__|\.webp$|\.png$|\.jpg$/.test(f) })
        for (const d of Object.keys(JSON.parse(await readFile(path.join(ROOT, 'website/lang/pages.json'), 'utf8')).pages).map(x => x.slice(1, -1))) await cp(path.join(ROOT, 'www', d, 'index.html'), path.join(at, 'www', d, 'index.html')); const run = (...args) => { try { return { ok: true, out: execFileSync('python3', ['tools/lang.py', ...args], { cwd: at, stdio: ['ignore', 'pipe', 'ignore'] }).toString() } } catch (e) { return { ok: false, out: e.stdout.toString() } } }
        const page = path.join(at, 'www/open/index.html'), en = 'A made-up sentence, for {}.', html = await readFile(page, 'utf8'); await writeFile(page, html.replace('</h1>', '</h1><p>A made-up sentence.</p><p translate="no">Not this one.</p><img alt="A made-up picture">'))
        const found = JSON.parse(run('missing', 'pt').out), [file] = Object.keys(found); assert.match(file, /^open-/); assert.deepEqual(Object.keys(found[file]), ['A made-up sentence.', 'A made-up picture'])
        const put = async x => { await writeFile(path.join(at, 'new.json'), JSON.stringify(x)); return run('add', 'pt', 'new.json') }, one = await put({ [file]: { 'A made-up sentence.': 'Um dois', 'A made-up picture': '' } }); assert.ok(one.ok, one.out); assert.match(one.out, /1 added, 1 with no answer yet/)
        const words = JSON.parse(await readFile(path.join(at, `website/lang/pt/${file}.json`), 'utf8')); assert.equal(words['A made-up sentence.'], 'Um dois'); assert.deepEqual(Object.keys(words), Object.keys(words).sort()); assert.deepEqual(JSON.parse(run('missing', 'pt').out), { [file]: { 'A made-up picture': '' } })
        await writeFile(page, html); assert.deepEqual(JSON.parse(run('unused', 'pt').out), { [file]: ['A made-up sentence.'] }); run('unused', 'pt', '--remove'); assert.deepEqual(JSON.parse(run('unused', 'pt').out), {})
        for (const [x, want] of [[{ [file]: { [en]: 'Um dois' } }, /same places/], [{ [file]: { [en]: '<b>{}</b>' } }, /has a </], [{ [file]: { [en + ' ']: 'Um dois, {}. ' } }, /has a space at an end/], [{ [file]: { [en]: 'Um dois, {}. ' } }, /has a space at an end/], [{ [file]: { [en + '\n\nAnd one more.']: 'Um dois, {}.\n\nE mais.' } }, /or a new line/], [{ [file]: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`Sentence ${i} is here, and it is made up`, 'Um dois'])) }, /is the most: cut it in two/], [{ other: { 'A made-up word': 'Um' } }, /no page in pages\.json names it/], [{ [file]: { '{} and {} and {} and {}': '{} e {} e {} e {}' } }, /more than three places/], [{ [file]: { 'Nobody says this one': 'Um' } }, /stands nowhere on the site/], [{ 'contacts-says': { 'Remove {} from your contacts?': 'Um {} dois' } }, /is a question before something is deleted/], [{ [file]: { [en]: 'Um dois em outro.pt, {}.' } }, /names an address that its English does not have: outro\.pt/], [{ [file]: { 'It says "Copy the picture" there': 'Um dois' } }, /says what a page shows, "Copy the picture"/]]) { const did = await put(x); assert.ok(!did.ok); assert.match(did.out, want) }
    } finally { await rm(at, { recursive: true, force: true }) }
})
test('changing language keeps the section of a short answer (#581)', { skip: skip('list') }, async () => {
    const v = await visitor(), { page } = v
    const at = '/answers/send-an-api-key/'
    try {
        await page.setViewportSize({ width: 1280, height: 800 })
        await page.goto(origin + at + '?lang=en#the-steps')
        const foot = page.locator('footer a[data-other][hreflang]')
        assert.equal(await foot.getAttribute('href'), '/pt' + at + '?lang=pt#the-steps')
        await page.locator('.sg-lang a[hreflang="pt"]').click()
        await page.waitForURL(origin + '/pt' + at + '?lang=pt#the-steps')
        assert.equal(await page.locator('main h2:target').getAttribute('id'), 'the-steps')
        await page.locator('nav.sg-toc a[href="#it-is-out-already"]').first().click()
        await page.waitForFunction(() => document.querySelector('footer a[data-other]').hash === '#it-is-out-already')
        await foot.click()
        await page.waitForURL(origin + at + '?lang=en#it-is-out-already')
        assert.equal(await page.locator('main h2:target').getAttribute('id'), 'it-is-out-already')
        await page.goto(origin + at + '?lang=en#main')
        await page.waitForFunction(() => !document.querySelector('footer a[data-other]').hash)
        assert.equal(await foot.getAttribute('href'), '/pt' + at + '?lang=pt')
    } finally { await v.context.close() }
})
test('changing language asks before losing a draft on Send (#1046)', { skip: skip('list') }, async () => {
    const v = await visitor({ accept: false }), { page } = v
    try {
        await toSend(page)
        await page.fill('#start-text', 'A sample line')
        const other = page.locator('.sg-lang a[hreflang="pt"]')
        await other.click()
        assert.match(v.asked, /discard your draft/)
        assert.equal(await page.inputValue('#secret-text'), 'A sample line')
        v.accept = true
        await other.click()
        await page.waitForURL(origin + '/pt/send/?lang=pt')
        await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
        assert.equal(await page.inputValue('#secret-text'), '')
        v.accept = false
        await page.fill('#start-text', 'Uma frase')
        const foot = page.locator('footer a[data-other][hreflang="en"]')
        await foot.press('Enter')
        assert.match(v.asked, /perdes o que escreveste/)
        assert.equal(await page.inputValue('#secret-text'), 'Uma frase')
        await page.fill('#secret-text', '')
        v.asked = ''
        await foot.click()
        await page.waitForURL(origin + '/send/?lang=en')
        assert.equal(v.asked, '')
        await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('Made up.') }); await page.waitForSelector('#picked:not(.hidden) li', { timeout: WAIT })
        await page.locator('.sg-lang a[hreflang="pt"]').click(); assert.match(v.asked, /discard your draft/, 'a file that was chosen and not sent is asked for too')
        assert.deepEqual(v.faults, [])
    } finally { await v.context.close() }
})
test('changing language keeps the selected help question (#581)', { skip: skip('list') }, async () => {
    const v = await visitor(), { page } = v
    try {
        await page.setViewportSize({ width: 1280, height: 800 })
        await page.goto(origin + '/learn/problems/?lang=en#opened')
        const foot = page.locator('footer a[data-other][hreflang]')
        assert.equal(await foot.getAttribute('href'), '/pt/learn/problems/?lang=pt#opened')
        await page.locator('.sg-lang a[hreflang="pt"]').click()
        await page.waitForURL(origin + '/pt/learn/problems/?lang=pt#opened')
        assert.ok(await page.locator('main h3#opened').isVisible())
        await page.locator('main li a[href="#wrong-person"]').first().click()
        await page.waitForFunction(() => document.querySelector('footer a[data-other]').hash === '#wrong-person')
        await foot.click()
        await page.waitForURL(origin + '/learn/problems/?lang=en#wrong-person')
        assert.ok(await page.locator('main h3#wrong-person').isVisible())
        await page.goto(origin + '/learn/problems/?lang=en#unlisted-topic')
        await page.waitForFunction(() => !document.querySelector('footer a[data-other]').hash)
        assert.equal(await foot.getAttribute('href'), '/pt/learn/problems/?lang=pt')
        assert.equal(await page.locator('.sg-lang a[hreflang="pt"]').getAttribute('href'), '/pt/learn/problems/?lang=pt')
    } finally { await v.context.close() }
})
test('the file title fits the Portuguese brand cards (#820)', { skip: skip('list') }, async () => {
    const v = await visitor(PT), { page } = v
    const label = pt('A file for you')
    assert.notEqual(label, 'A file for you')
    try {
        for (const width of [390, 1280]) {
            await page.setViewportSize({ width, height: 844 })
            for (const [route, count] of [['/pt/for/', 1], ['/pt/for/msps/', 5]]) {
                await page.goto(origin + route)
                const titles = page.locator('main svg text').filter({ hasText: label })
                assert.equal(await titles.count(), count, route)
                const fits = () => titles.evaluateAll(nodes => nodes.every(node => {
                    const box = node.getBBox()
                    return box.width > 0 && box.x + box.width <= (node.closest('.g-bigcard') ? 308 : 146)
                }))
                assert.ok(await fits(), route)
                if (count === 1) continue
                const card = page.locator('.g-bigcard')
                assert.ok((await card.getAttribute('aria-label')).includes(label))
                await page.fill('#co', 'Blue Gull')
                for (const preset of ['ferncombe', 'send', 'marram']) {
                    await page.check('input[name=brand][value=' + preset + ']')
                    assert.equal(await card.locator('#b-name').textContent(), 'Blue Gull')
                    assert.equal(await titles.count(), count)
                    assert.ok(await fits(), preset)
                }
            }
        }
    } finally { await v.context.close() }
})
const PAGES = JSON.parse(await readFile(path.join(ROOT, 'website/lang/pages.json'), 'utf8')), WHOLE = PAGES.whole.map(at => '/pt' + at)
/** The bar at the top is one line at every width, with a name of a persona too, and one sees the start of the name. */
const oneLine = async (page, at, name) => { for (const width of [320, 390, 520, 559, 560, 600, 760, 1159, 1160, 1280, 1300, 1440]) {
    await page.setViewportSize({ width, height: 800 }); assert.ok((await page.locator('nav.site').boundingBox()).height < 80, `${at}: the bar at the top is one line, at ${width}${name ? ', with ' + name : ''}`)
    if (name && width < 560) assert.ok(await page.evaluate(() => { const a = document.querySelector('nav.site .sign'), b = a.getBoundingClientRect(); return a.dataset.letters && parseFloat(getComputedStyle(a, '::before').width) >= 28 && b.width >= 44 && b.right <= innerWidth }), `${at}: a phone shows the letters of ${name} at ${width}`)          // #665: the letters in the colour of the persona, and the name is read out
    else if (name) assert.ok(await page.evaluate(() => { const a = document.querySelector('nav.site .sign'), r = document.createRange(), t = a.querySelector('span').lastChild, b = a.getBoundingClientRect(); r.selectNodeContents(t); const n = r.getBoundingClientRect(); return n.width > 5 && n.left >= b.left - 1 && n.right <= b.right + 1 && n.top >= b.top - 1 && n.bottom <= b.bottom + 1 && b.right <= innerWidth }), `${at}: one sees the word beside the letters of ${name} at ${width}`)
} }
test('the made-up pictures with words on them are in Portuguese on the Portuguese pages: the same size, the same number, and what is locked in them too (#820)', { skip: skip('list') }, async () => {
    const PT_AT = path.join(ROOT, 'website/assets/pt'), made = (await readdir(PT_AT, { recursive: true })).filter(f => f.endsWith('.webp')).map(f => f.replaceAll('\\', '/')), size = b => b.subarray(12, 16).toString() === 'VP8X' ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
    for (const d of ['home', 'examples/home']) assert.deepEqual(made.filter(f => path.posix.dirname(f) === d).sort(), (await readdir(path.join(ROOT, 'website/assets', d))).map(f => `${d}/${f}`).sort(), d)
    for (const f of made) { const [en, to] = await Promise.all([path.join(ROOT, 'website/assets', f), path.join(PT_AT, f)].map(x => readFile(x))); assert.deepEqual(size(to), size(en), f); assert.ok(!to.equals(en), f) }
    const drawn = pt('A file for you'), left = []
    for (const at of WHOLE) { const text = await readFile(path.join(ROOT, 'www', at, 'index.html'), 'utf8'); if (/<text[^>]*>A file for you</.test(text)) left.push(at); for (const f of made) if (text.includes(`"/assets/${f}"`)) left.push(`${at} ${f}`) }
    assert.deepEqual(left, []); assert.ok((await readFile(path.join(ROOT, 'www/pt/use-cases/several-files/index.html'), 'utf8')).split(`>${drawn}</text>`).length === 4)
    const v = await visitor(PT), { page } = v, asked = []; page.on('request', r => asked.push(new URL(r.url()).pathname))
    try {
        await page.goto(origin + '/pt/'); const N = await page.locator('#x-small button').count(); assert.equal(N, 9)
        for (let i = 0; i < N; i++) { await page.evaluate(n => document.querySelectorAll('#x-small button')[n].click(), i); await page.click('#x-open'); await page.waitForFunction(() => document.querySelector('#x-page').complete && document.querySelector('#x-page').naturalWidth); assert.match(await page.getAttribute('#x-page', 'src'), /^\/assets\/pt\/examples\/home\//); await page.click('#x-open') }
        for (const img of await page.locator('.h-hand img, .h-fan img').all()) await img.evaluate(async i => { i.loading = 'eager'; await i.decode() })
        assert.match(await page.locator('#x-small button').first().evaluate(b => getComputedStyle(b, '::before').backgroundImage), /\/pt\/examples\/home\/small\.webp/); assert.deepEqual(asked.filter(a => /^\/assets\/(examples\/)?home\//.test(a)), [])
        for (const f of ['saturn', 'monarch']) { await go(page, '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', { name: f + '.webp', mimeType: 'image/webp', buffer: await readFile(path.join(PT_AT, 'home', f + '.webp')) }); await page.waitForFunction(() => /4071/.test(document.body.innerText), null, { timeout: WAIT }); assert.match(await page.innerText('body'), /Olá Maren,/, f) }
    } finally { await v.context.close() }
    const { wordsOn } = await import('../tools/picture-words.mjs'), say = await wordsOn('pt'); assert.throws(() => say.html('<p>These words are new</p>'), /has no "These words are new"/); assert.equal((await wordsOn('')).html('<p>x</p>'), '<p>x</p>')
})
test('Skills warns inside the Test agents link while its destination is English only (#581)', { skip: skip('list') }, async () => {
    const { english_only } = JSON.parse(await readFile(path.join(ROOT, 'website/lang/pt/settings.json'), 'utf8'))
    const v = await visitor({ javaScriptEnabled: false })
    try {
        await v.page.goto(origin + '/pt/')
        const agents = v.page.locator('nav.site a.sl[href="/pt/use/agents/"]')
        assert.equal(await agents.count(), 1)
        assert.equal(await agents.locator('.en-only').count(), 0)
        if (!('/test-agents/' in PAGES.pages)) {
            const link = v.page.locator('nav.site a.sl[href="/test-agents/"]')
            assert.equal(await link.count(), 1)
            assert.equal(await link.getAttribute('hreflang'), 'en')
            assert.equal(await link.locator('.en-only').textContent(), english_only)
        }
    } finally { await v.context.close() }
})
test('a page with an address of its own: whole without JavaScript too, its links stay in the language, and a search engine finds both', { skip: skip('list') }, async () => {
    for (const at of WHOLE) {
        const w = await visitor({ javaScriptEnabled: false }); await w.page.goto(origin + at); const html = await w.page.content(), first = await readFile(path.join(ROOT, 'www', at.slice(3), 'index.html'), 'utf8')
        assert.match(html, /<html[^>]* lang="pt-PT"/); assert.match(html, new RegExp(`rel="canonical" href="[^"]*${at}"`)); for (const [t, me] of [[html, at], [first, at.slice(3)]]) { assert.match(t, new RegExp(`rel="canonical" href="[^"]*\\.ai${me}"`)); for (const [c, to] of [['en', at.slice(3)], ['pt', at]]) assert.match(t, new RegExp(`hreflang="${c}" href="[^"]*\\.ai${to}"`)) }
        assert.deepEqual(await english(w.page), [], at + ' without JavaScript'); assert.ok(await w.page.locator('main a').count() > 0 || !/<main[^]*?<a [^]*?<\/main>/.test(first)); for (const a of await w.page.locator('a').evaluateAll(l => l.map(x => x.getAttribute('href')))) { const to = a.split(/[?#]/)[0]; assert.ok(!PAGES.whole.includes(to) || /lang=en/.test(a), a); if (to in PAGES.pages && !PAGES.whole.includes(to)) assert.match(a, /[?&]lang=pt/) } await w.context.close()
        const v = await visitor({ ...PT, locale: 'en-GB' }), { page } = v; await go(page, at); await page.waitForLoadState('networkidle'); assert.deepEqual(await english(page), [], at + ' in a browser in English'); assert.equal(new URL(page.url()).pathname, at); await oneLine(page, at); assert.deepEqual(v.faults, []); await v.context.close()
    }
    for (const at of ['/', '/pt/']) for (const name of [null, 'Golden Puffin', 'Maria Constança de Albuquerque Vasconcel']) {          // the English bar too, and with a name: up to 40 characters
        const e = await visitor(at === '/' ? { locale: 'en-GB' } : PT); if (name) await e.context.addInitScript(name => sessionStorage.setItem('send.sgit.ai.acct.tab', JSON.stringify({ id: 'made-up', name, ends: 'tab' })), name)
        await go(e.page, at); await oneLine(e.page, at, name); await e.context.close()
    }
})
test('a link that the code of a Portuguese page makes leads to the Portuguese page, also in a browser in English; the message that asks a friend for a key is in Portuguese, and its address follows the browser of the friend (Issues__Send #291, #988)', { skip: skip('way') }, async () => {
    const EN = { ...PT, locale: 'en-GB' }, ready = page => page.waitForFunction(() => document.documentElement.lang === 'pt-PT' && globalThis.sgWords, null, { timeout: WAIT }).then(() => page.waitForTimeout(400))
    const v = await visitor(EN), { page } = v; await go(page, '/pt/use-cases/for-one-person/'); await ready(page)
    await page.waitForFunction(() => document.querySelector('#ask-text')?.value, null, { timeout: WAIT }); const asks = await page.inputValue('#ask-text'); assert.ok(asks.includes(`${origin}/keys/`) && !asks.includes('/pt/keys/') && asks.startsWith('Por favor'), asks)
    for (const [locale, lands] of [['en-GB', '/keys/'], ['pt-PT', '/pt/keys/']]) { const f = await visitor({ locale }); await f.page.goto(`${origin}/keys/`); await f.page.waitForURL(u => new URL(u).pathname === lands, { timeout: WAIT }); await f.context.close() }          // the friend's own browser decides (#988)
    assert.equal(await page.getAttribute('#secret-text', 'placeholder'), pt('Type or paste a password'))
    await go(page, '/pt/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0, null, { timeout: WAIT }); await ready(page); assert.equal((await page.textContent('#vault-pick option[value=new]')).trim(), pt('a new vault'))
    await go(page, '/pt/keys/'); await ready(page); await page.click('#make-key'); await page.waitForSelector('#get-theirs a', { timeout: WAIT }); assert.equal(await page.getAttribute('#get-theirs a', 'href'), '/pt/contacts/')
    await go(page, '/open/?lang=pt'); await ready(page); assert.equal(await page.getAttribute('#next-back a', 'href'), '/pt/send/'); assert.equal(await page.locator('a[href="/send/"], a[href="/keys/"], a[href="/contacts/"], a[href="/settings/"]').count(), 0, 'every link of ours on /open/ in Portuguese')
    assert.deepEqual(v.faults, []); await v.context.close()
    const e = await visitor({ locale: 'en-GB' }); await go(e.page, '/keys/'); await e.page.click('#make-key'); await e.page.waitForSelector('#get-theirs a', { timeout: WAIT }); assert.equal(await e.page.getAttribute('#get-theirs a', 'href'), '/contacts/', 'in English it is as it was'); await e.context.close()
})
test('who has a browser in Portuguese is led to the Portuguese page, everybody else stays, and a choice is kept', { skip: skip('way') }, async () => {
    const at = PAGES.whole[0], v = await visitor(PT), { page } = v, where = () => page.evaluate(() => location.pathname); await go(page, at + '?via=x#made-up'); await page.waitForURL('**/pt' + at + '?via=x#made-up', { timeout: WAIT })          // with the part after the #: on other pages it holds a key
    await page.locator('footer [data-other]').click(); await page.waitForLoadState('networkidle'); assert.equal(await where(), at); await go(page, at); await page.waitForLoadState('networkidle'); assert.equal(await where(), at, 'English was chosen'); await page.locator('footer [data-other]').click(); await page.waitForURL('**/pt' + at + '**', { timeout: WAIT }); await go(page, at); await page.waitForURL('**/pt' + at, { timeout: WAIT })
    for (const locale of ['en-GB', 'fr-FR']) { const w = await visitor({ locale }); await go(w.page, at); await w.page.waitForLoadState('networkidle'); assert.equal(new URL(w.page.url()).pathname, at); assert.ok(!w.sent.some(s => s.includes('/lang/pt/'))); await w.context.close() } await v.context.close()
})
test('from the Portuguese examples to the message: "open it here", saved, and what the page says when a file does not come', { skip: skip('way') }, async () => {
    const v = await visitor(PT), { page } = v; await go(page, '/pt/examples/'); await page.locator('#x-alpine .h-btn').click(); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page, card.secret), [])
    await v.context.route(/amazonaws|sgraph/, r => r.abort()); await go(page, '/pt/examples/'); await page.waitForLoadState('networkidle'); await page.locator('#x-notes button').click(); await page.waitForFunction(w => document.querySelector('#x-notes .m-says').textContent.startsWith(w), pt('It did not come: {}. Press again.', '\u0000').split('\u0000')[0], { timeout: WAIT }); await v.context.close()
})
test('the tools in Portuguese: what they say while one uses them, and the sentence beside the picture (#522 e)', { skip: skip('way') }, async () => {
    const v = await visitor({ ...PT, clipboard: true }), { page } = v, none = async what => assert.deepEqual(await english(page), [], what)
    await go(page, '/pt/tools/password/'); await page.click('#as-picture', { timeout: WAIT }); await page.waitForSelector('#tool-card[data-state=ready]', { timeout: WAIT }); await none('a picture'); await saved(page, () => page.click('#save-tool-card'))
    for (let i = 0; i < 2; i++) await page.click('#another'); await none('a picture was taken'); await page.click('#tool-change'); await page.click('#as-file'); await page.click('.t-plain summary'); await none('a file'); await page.check('#tool-who input[value=person]'); await page.waitForFunction(() => document.querySelector('#tool-person-says').textContent, null, { timeout: WAIT }); await none('a file, for one person')
    await go(page, '/pt/tools/read-a-key/'); await page.fill('#one-text', 'made up', { timeout: WAIT }); await page.waitForSelector('#one-says .t-msg', { timeout: WAIT }); await none('not a key'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('the card maker and the photo tool in Portuguese: a card is in the language of its page, and what they say later is in the list', { skip: skip('way') }, async () => {
    const words = JSON.parse(await readFile(path.join(LANG, 'card.json'), 'utf8')), v = await visitor({ ...PT, locale: 'en-GB' }), { page } = v, none = async what => assert.deepEqual(await english(page, 'Keys.webp', ...words.occasions.map(o => o.name)), [], what); await go(page, '/pt/tools/cards/'); await page.waitForFunction(t => document.querySelector('#title')?.value === t, words.occasions[0].title, { timeout: WAIT }); await page.evaluate(() => { document.getElementById('card-options').open = true })
    for (const mode of [0, 1, 2]) { await page.locator('#modes input').nth(mode).check(); await page.waitForFunction(() => !document.querySelector('#save').disabled, null, { timeout: WAIT }); await none('a card, ' + mode) } await page.locator('#modes input').first().check(); await page.fill('#text', ''); await none('no message')
    await go(page, '/pt/tools/photo-data/'); await page.setInputFiles('#photos', { ...await example('alpine'), name: 'Keys.webp' }); await page.waitForSelector('.t-photo', { timeout: WAIT }); await none('a photo'); assert.equal(await page.innerText('.t-photo h2'), 'Keys.webp'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a persona in Portuguese: made, named with a word of ours that stays as it is, taken as a file, brought in again and deleted', { skip: skip('way') }, async () => {
    const v = await visitor(PT), { page } = v, none = async (what, ...theirs) => assert.deepEqual(await english(page, ...theirs), [], what), name = () => page.innerText('#mine'); await page.addInitScript(() => { window.confirm = q => { window.asked = q; return true } })
    await go(page, '/pt/login/'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#what-can-go-wrong summary'); await none('the ways in'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); await page.click('#stays summary'); await none('the area', await name())
    await page.click('#rename'); await page.fill('#identity-name', 'Keys'); await page.click('#save-name'); await page.waitForFunction(() => document.querySelector('#mine').textContent === 'Keys', null, { timeout: WAIT }); const { body } = await saved(page, () => page.click('#take-file'), '#take-file-status'); await none('taken', 'Keys'); await page.click('#sign-out'); await page.waitForSelector('#identities', { timeout: WAIT }); assert.equal(await page.innerText('#identities strong'), 'Keys'); await none('the list', 'Keys')
    await page.setInputFiles('#from-file-input', { name: 'a.txt', mimeType: 'text/plain', buffer: body }); await page.waitForSelector('#mine', { timeout: WAIT }); assert.equal(await page.evaluate(() => window.asked), pt('A key in this file is already in this browser, in the persona {}. Keep a second copy of it, in a new persona?', 'Keys')); await none('from its file', 'Keys')
    await page.click('#remove'); await page.waitForSelector('#end-now', { timeout: WAIT }); await none('deleting', 'Keys'); await page.click('#end-now'); await page.waitForSelector('#start', { timeout: WAIT }); await none('deleted', 'Keys'); await go(page, '/pt/login/drive/'); await none('Drive', 'Keys'); assert.deepEqual(v.faults, []); await v.context.close()
})
for (const lang of ['', '/pt']) test(`${lang || 'English'}: the page of Google Drive, opened directly in an English browser, leads back to the persona page in its own language (#637)`, { skip: skip('way') }, async () => {
    const v = await visitor({ locale: 'en-GB' }), { page } = v
    await go(page, `${lang}/login/drive/`); const back = page.locator('#drive-page a[href$="/login/"]'); await back.waitFor({ timeout: WAIT }); await back.focus(); await page.keyboard.press('Enter')
    await page.waitForURL(u => new URL(u).pathname === `${lang}/login/`, { timeout: WAIT }); await page.waitForSelector('#start', { timeout: WAIT }); assert.equal((await page.evaluate(() => document.documentElement.lang)).slice(0, 2), lang ? 'pt' : 'en'); assert.deepEqual(v.faults, []); await v.context.close()
})
for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) for (const colorScheme of ['light', 'dark']) test(`it looks right in Portuguese: ${name}, ${colorScheme}`, { skip: skip('looks') }, async () => {
    const v = await visitor({ ...PT, viewport, colorScheme }), { page } = v; for (const at of ['open', ...WHOLE.map(x => x.slice(1, -1)), 'secret']) { await go(page, `/${at}/`); await english(page); await page.evaluate(async () => { for (const i of document.images) if (i.src && i.checkVisibility()) { i.loading = 'eager'; await i.decode().catch(() => {}) } }); await look(page, `pt-${at.replaceAll('/', '-')}-${name}-${colorScheme}`) }
    await page.setInputFiles('#file', await example('alpine')); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); await page.waitForTimeout(300); await look(page, `pt-read-${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close()
})
