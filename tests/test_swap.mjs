/* test_swap.mjs: swap keys with somebody, in three messages (Issues__Send #410). Two browsers side by side, both new: Ana's key as a picture,
 * Ben's answer with his key, and then a secret from Ana that opens for Ben as "From somebody who calls themselves Ana". Every name and
 * secret here is made up. Nobody types a name, writes words down or saves a backup on the way. The loop is timed. An answer that is given
 * to a third browser is refused with its sentence, and nothing of the swap loads before it is used.
 *
 *   node --test tests/test_swap.mjs
 *
 * Serves www/ with the pinned release of the SG/Send API (SEND_API=<checkout>), as test_lock.mjs. AXE=<axe-core> adds the accessibility
 * check, SHOTS=<folder> keeps pictures at 390 and 1280 px. It prints SKIP when something it needs is missing. CI treats a skip as a failure. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, mkdirSync } from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'
import { forThisMachine } from '../tools/serve.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www')
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
const stop = why => { console.log('SKIP: ' + why); process.exit(0) }
if (!existsSync(path.join(RELEASE, 'send/send-api.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
if (!existsSync(path.join(WWW, 'index.html'))) stop('www/ is not built; run python3 tools/build.py')
const { startServer } = await import(path.join(RELEASE, 'tests/server.mjs'))
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const WAIT = Number(process.env.WAIT) || 60000, SHOTS = process.env.SHOTS, axe = process.env.AXE && await readFile(path.join(process.env.AXE, 'axe.min.js'), 'utf8')
const SECRET = 'The made-up door code is 4071.'
let server, origin, browser, api

before(async () => {
    api = await startServer()
    server = http.createServer(async (q, r) => {
        const f = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
        try { if (!f.startsWith(WWW)) throw 0; const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'text/plain' }); r.end(f.endsWith('.html') ? forThisMachine(String(b)) : b) } catch { r.writeHead(404); r.end() }
    })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); origin = `http://127.0.0.1:${server.address().port}`
    browser = await chromium.launch().catch(() => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })).catch(() => stop('chromium is not available'))
})
after(async () => { await browser?.close(); server?.close(); await api?.close?.() })

async function visitor({ token = false, ...options } = {}) {
    const context = await browser.newContext({ locale: 'en-GB', timezoneId: 'Europe/London', viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...options })
    await context.addInitScript(([base, token]) => {          // our own API server, in memory; an access key only for who sends a file
        if (location.protocol !== 'http:' || localStorage.getItem('send.sgit.ai.endpoint')) return
        localStorage.setItem('send.sgit.ai.endpoint', base)
        if (token) localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value: token, endpoint: base }] }))
    }, [api.base, token && api.token])
    const v = { context, faults: [], sent: [] }
    context.on('request', r => v.sent.push(r.url()))
    context.on('page', p => { p.on('pageerror', e => v.faults.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) v.faults.push(m.text()) }); p.on('dialog', d => d.accept()) })
    await context.route(`${pin.host}/**`, async route => {
        const f = path.join(RELEASE, new URL(route.request().url()).pathname.replace(`/${pin.release}/`, ''))
        return f.startsWith(RELEASE) && existsSync(f) ? route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(f) }) : route.fulfill({ status: 404 })
    })
    v.page = await context.newPage()
    return v
}
const home = async page => { await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }          // the box that sends is there
const give = (page, name, buffer) => page.setInputFiles('#file', { name, mimeType: 'image/png', buffer })
const saved = async (page, selector) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click(selector)]); return readFile(await d.path()) }
const shot = async (page, name) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const at = page.locator('#start, #open-box').first(); await (await at.count() ? at : page).screenshot({ path: path.join(SHOTS, `${name}.png`) }) }
const checkAxe = async (page, where) => { if (!axe) return; const r = await page.evaluate(`${axe}; axe.run({ runOnly: ['wcag2a', 'wcag2aa'] })`); assert.deepEqual(r.violations.map(x => `${x.id}: ${x.nodes.map(n => n.target).join(' ')}`), [], where) }

describe('two browsers side by side: three messages, two drags', () => {
    let ana, ben, card, answer, secret, benName, benPair, took
    before(async () => { [ana, ben] = await Promise.all([visitor({ token: true }), visitor()]); await Promise.all([home(ana.page), home(ben.page)]) })
    after(async () => { await ana?.context.close(); await ben?.context.close() })
    test('nothing of it loads before it is used', () => { assert.deepEqual(ana.sent.filter(u => /swap|key-card|signed\.js/.test(u)), []) })
    test('1. Ana: her key as a picture at once, with a made-up name that she changes as she types', async () => {
        took = Date.now(); const { page } = ana
        await page.click('#swap-keys'); await page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.match(await page.inputValue('#swap-name'), /^[A-Z][a-z]+ [A-Z][a-z]+$/, 'a made-up name of two words, nobody typed one')
        assert.equal(await page.innerText('#stage-title'), 'Swap keys'); assert.equal(await page.innerText('.swap-steps .now'), '1 Your key'); assert.equal(await page.innerText('h1'), 'Swap keys with somebody', 'the title of the home page says it too')
        await page.fill('#swap-name', 'Ana Made-Up'); await page.waitForSelector('#swap-picture img[alt*="Ana Made-Up"]', { timeout: WAIT })
        await shot(page, '1280-1-card'); await checkAxe(page, 'the card')
        card = await saved(page, '#save-card')
    })
    test('2. Ben: her card dropped on his home page, "calls themselves", the text to compare, and one button', async () => {
        const { page } = ben
        await give(page, 'my-key-card.png', card); await page.waitForSelector('#swap-answer', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Calls themselves Ana Made-Up, not compared yet'); assert.equal(await page.locator('#swap-same').count(), 0, 'no button before both cards are known')
        await shot(page, '1280-2-their-card'); await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-kept'), 'Kept in your contacts.', 'one press answers and keeps them'); benPair = await page.innerText('.swap-compare'); assert.equal(await page.innerText('.swap-steps .now'), '2 Your answer'); assert.match(await page.innerText('.h-lead'), /^Answer with your key/)
        await page.click('#swap-same'); await page.waitForSelector('#swap-compared', { timeout: WAIT })          // they read the text to each other on a call
        assert.equal(await page.innerText('#swap-who'), 'Ana Made-Up, compared', 'the line above changes with it')
        assert.ok(await page.locator('#swap-save-backup').isVisible(), 'the backup comes after the first swap'); assert.match(await page.innerText('#swap-backup'), /only moment to save a backup: once this tab closes, this key can never be saved again/)
        await shot(page, '1280-3-answer'); await checkAxe(page, 'the answer')
        answer = await saved(page, '#save-answer')
        benName = (await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); return (await myKeys.list())[0].name }))
    })
    test('3. Ana: his answer dropped where she asked; one press keeps him and chooses him; the secret goes signed', async () => {
        const { page } = ana
        await home(page); await give(page, 'my-answer.png', answer); await page.waitForSelector('#swap-keep', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), `Calls themselves ${benName}, not compared yet`)
        assert.equal(await page.innerText('.swap-compare'), benPair, 'both screens show the same text to compare')
        await shot(page, '1280-4-their-answer'); await page.click('#swap-keep')
        await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT })
        await page.fill('#start-text', SECRET); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT })
        await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT })
        assert.match(await page.innerText('#to-notice'), new RegExp(`^For ${benName}\\.`)); assert.equal(await page.evaluate(() => document.querySelector('#more').open), false, 'More choices stays closed: the line above the box says for whom')
        secret = await saved(page, '#live-save')
    })
    test('Ben opens it: "From Ana Made-Up, compared" (he pressed "It is the same"), and the secret', async () => {
        const { page } = ben
        await home(page); await give(page, 'send-secret.png', secret)
        await page.waitForSelector('#signed-by', { timeout: WAIT })
        assert.match(await page.innerText('#signed-by'), /^From Ana Made-Up, compared\./, 'Ben compared, so the name comes from his contact')
        assert.match(await page.locator('#signed-by details').textContent(), /Your key opened it, in this browser/); assert.ok(!(await page.innerText('#open-box')).includes('We cannot say who the sender is'))
        assert.equal(await page.innerText('#secret-text'), SECRET)
        took = Date.now() - took; console.log(`# the loop took ${(took / 1000).toFixed(1)} s, with no name typed by Ben, no words written down and no backup saved`)
        await shot(page, '1280-5-opened'); await checkAxe(page, 'opened')
        assert.deepEqual(ana.faults, []); assert.deepEqual(ben.faults, [])
    })
    test('her card a second time: "You have them already", and one press writes to her', async () => {
        const { page } = ben
        await home(page); await give(page, 'my-key-card.png', card); await page.waitForSelector('#swap-have', { timeout: WAIT })
        assert.match(await page.innerText('#swap-have'), /^You have them already\. Ana Made-Up is in your contacts with this card/); assert.ok(await page.isVisible('#swap-answer'), 'answering once more stays possible')
        await page.click('#swap-write'); await page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }); assert.ok(await page.isChecked('input[name=who][value=person]')); assert.match(await page.innerText('#to-notice'), /^For Ana Made-Up\./)
        assert.deepEqual(ben.faults, [])
    })
    test('then a file: Ana sends it to Ben through Send, and it opens on /open/ as "From Ana Made-Up, compared", byte for byte', async () => {
        const bytes = Buffer.from('A made-up plan for Ben, signed by Ana.\n'.repeat(40)), { page } = ana
        await page.goto(origin + '/contacts/'); await page.click(`button[aria-label="Send to ${benName}"]`, { timeout: WAIT })
        await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT })
        await page.setInputFiles('#file', { name: 'plan-for-ben.txt', mimeType: 'text/plain', buffer: bytes })
        await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=transfer]'); await page.click('#go')
        await page.waitForSelector('#give-save', { timeout: WAIT }); await page.waitForFunction(() => /Ready/.test(document.querySelector('#file-card-says')?.textContent ?? ''), null, { timeout: WAIT })
        await page.check('input[name=hand][value=two]'); await page.waitForFunction(() => /the key/.test(document.querySelector('#file-card-says')?.textContent ?? ''), null, { timeout: WAIT })
        const keyPicture = await saved(page, '#give-save'), link = await page.innerText('#address-link'), b2 = ben.page, signedBoth = async () => { await b2.waitForSelector('#signed-by', { timeout: WAIT }); assert.match(await b2.innerText('#signed-by'), /^From Ana Made-Up, compared\./, 'a link and a picture are signed too') }
        await b2.goto(origin + '/open/'); await b2.setInputFiles('#open-picture', { name: 'send-key.png', mimeType: 'image/png', buffer: keyPicture }); await b2.waitForSelector('.o-half', { timeout: WAIT }); await b2.fill('#manual', link); await b2.click('#open-it'); await signedBoth()          // the picture first, then the link
        await b2.goto('about:blank'); await b2.goto(link); await b2.waitForSelector('#open-picture', { state: 'attached', timeout: WAIT }); await b2.setInputFiles('#open-picture', { name: 'send-key.png', mimeType: 'image/png', buffer: keyPicture }); await signedBoth()          // the link first, as a click in a chat opens it, then the picture
        await page.check('input[name=hand][value=one]'); await page.waitForFunction(() => /Ready. This picture opens/.test(document.querySelector('#file-card-says')?.textContent ?? ''), null, { timeout: WAIT })
        const picture = await saved(page, '#give-save')
        const b = ben.page; await b.goto(origin + '/open/'); await b.setInputFiles('#open-picture', { name: 'send-file.png', mimeType: 'image/png', buffer: picture })
        await b.waitForSelector('#signed-by', { timeout: WAIT }); assert.match(await b.innerText('#signed-by'), /^From Ana Made-Up, compared\./)
        const [d] = await Promise.all([b.waitForEvent('download', { timeout: WAIT }), b.click('#save-file')]); assert.equal(Buffer.compare(await readFile(await d.path()), bytes), 0)
        assert.deepEqual(ana.faults, []); assert.deepEqual(ben.faults, [])
    })
    test('a record that does not fit is refused: another file, another name (files with no record open as before: test_lock and test_open)', async () => {
        const record = await ana.page.evaluate(async name => {
            const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(), { contacts } = await import('/assets/app/keystore.js'), m = await import('/assets/app/signed.js')
            const ben = (await contacts.list()).find(c => c.name === name), stored = new TextEncoder().encode('the stored bytes')
            return Promise.all(['plan.txt', 'x'.repeat(300) + '.txt', 'ж'.repeat(200) + '.txt'].map(n => m.fileRecord(send, ben.fingerprint, { stored, name: n, kind: 'text/plain' })))
        }, benName)
        const states = await ben.page.evaluate(async record => {
            const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(), m = await import('/assets/app/signed.js'), e = s => new TextEncoder().encode(s)
            const [plan, long, other] = record
            return [(await m.checkFile(send, plan, { stored: e('the stored bytes'), name: 'plan.txt' })).state, (await m.checkFile(send, plan, { stored: e('other bytes'), name: 'plan.txt' })).state, (await m.checkFile(send, plan, { stored: e('the stored bytes'), name: 'other.txt' })).state,
                (await m.checkFile(send, long, { stored: e('the stored bytes'), name: 'x'.repeat(300) + '.txt' })).state, other ? (await m.checkFile(send, other, { stored: e('the stored bytes'), name: 'ж'.repeat(200) + '.txt' })).state : 'no record']
        }, record)
        assert.deepEqual(states, ['compared', 'bad', 'bad', 'compared', 'compared'], 'a long name, and 200 letters of another script (400 bytes), are signed and open, cut at 255 bytes of UTF-8')
    })
    test('when the person changes, the picture for the one before goes at once, before the lookup', async () => {
        const { page } = ana
        await page.goto(origin + '/contacts/'); await page.click(`button[aria-label="Send to ${benName}"]`, { timeout: WAIT })
        await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT })
        await page.fill('#start-text', 'A made-up second secret.'); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT })
        await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? '') && document.querySelector('#live-card')?.getAttribute('src'), null, { timeout: WAIT })
        const srcNow = await page.evaluate(() => { const r = document.querySelector('input[name=who][value=open]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); return document.querySelector('#live-card').getAttribute('src') })
        assert.equal(srcNow, null, 'nothing to copy for a moment: not the picture for Ben')
    })
    test('when it cannot be signed there is no picture, never one unsigned in its place, and the page says so (b85f855a)', async () => {
        const { page } = ana
        await page.goto(origin + '/contacts/'); await page.click(`button[aria-label="Send to ${benName}"]`, { timeout: WAIT })
        await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT })
        await page.evaluate(() => { const sign = crypto.subtle.sign.bind(crypto.subtle); crypto.subtle.sign = (algo, ...rest) => /ECDSA/i.test(algo?.name ?? algo) ? Promise.reject(new DOMException('made to fail', 'InvalidAccessError')) : sign(algo, ...rest) })          // the key that signs may not sign
        await page.fill('#start-text', 'A made-up secret that cannot be signed.'); await page.waitForFunction(() => /could not be signed, so no picture was made/.test(document.querySelector('main').innerText), null, { timeout: WAIT })
        await page.waitForTimeout(500); assert.equal(await page.locator('#live-card').getAttribute('src'), null, 'no picture at all, so nothing unsigned can be copied')
        assert.deepEqual(ana.faults, [])
    })
    test('compared belongs to a card: another card with the same key that encrypts never says compared, never takes its place unasked, as a card or as an answer', async () => {
        const mal = await visitor(); await home(mal.page)
        const benCard = await ben.page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list())[0].card)
        const before = await ben.page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).find(c => c.name === 'Ana Made-Up'))
        assert.ok(before.compared && before.comparedCard && before.card, 'Ben compared the card of Ana in the loop')
        const made = await mal.page.evaluate(async ([pngB64, benCard]) => {
            const b64 = bytes => { let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t) }
            const raw = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), enc = s => new TextEncoder().encode(s)
            const { inPicture } = await import('/assets/app/picture.js'), kc = await import('/assets/secret/key-card.mjs'), { makePicture } = await import('/assets/app/paper.js'), send = await (await import('/assets/app/api.js')).loadApi()
            const ana = await kc.readCard((await inPicture(new File([raw(pngB64)], 'c.png', { type: 'image/png' }))).card), signing = await kc.makeSigningKey()
            const mixed = await kc.makeCard({ encryptKey: ana.encryptKey, signing, name: ana.name }), mixedRead = await kc.readCard(mixed), ben = await kc.readCard(raw(benCard))
            const cardPng = await makePicture({ which: 'drawKeyCard', bytes: kc.toStrip(kc.CARD, mixed), name: ana.name, compare: '', filename: 'mixed.png' })
            const answer = await kc.makeAnswer({ send, mine: mixed, to: ben }), answerPng = await makePicture({ which: 'drawAnswer', bytes: kc.toStrip(kc.ANSWER, answer.bytes), answer: true, filename: 'answer.png' })
            const rec = await kc.signRecord({ send, signer: signing, from: mixedRead, to: ben, content: enc('\nmade-up text from the middle'), purpose: 'secret' })
            return { card: b64(new Uint8Array(await cardPng.file.arrayBuffer())), answer: b64(new Uint8Array(await answerPng.file.arrayBuffer())), sealed: `${b64(rec.bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}\n\nmade-up text from the middle`, encText: await send.keys.publicKeyText(ana.encryptKey), fp: ana.fingerprint }
        }, [card.toString('base64'), benCard])
        const { page } = ben, unchanged = async () => assert.deepEqual(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).find(c => c.name === 'Ana Made-Up')), before)
        // as a card
        await home(page); await give(page, 'mixed.png', Buffer.from(made.card, 'base64')); await page.waitForSelector('#swap-answer', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Calls themselves Ana Made-Up, not compared yet'); assert.match(await page.innerText('#swap-other-card'), /another signing key than the one that you have for Ana Made-Up/)
        await page.click('#swap-answer'); await page.waitForSelector('#swap-replace', { timeout: WAIT }); assert.equal(await page.locator('#swap-kept').count(), 0); await unchanged()
        // as an answer
        await home(page); await give(page, 'answer.png', Buffer.from(made.answer, 'base64')); await page.waitForSelector('#swap-keep', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Calls themselves Ana Made-Up, not compared yet'); assert.ok(await page.locator('#swap-other-card').isVisible())
        await page.click('#swap-keep'); await page.waitForSelector('#swap-replace', { timeout: WAIT }); await unchanged()
        // what the one in the middle signs never says "From Ana, compared"
        const state = await page.evaluate(async sealed => (await (await import('/assets/app/signed.js')).unwrap(await (await import('/assets/app/api.js')).loadApi(), sealed)).state, made.sealed)
        assert.notEqual(state, 'compared'); assert.equal(state, 'unknown')
        // against a contact who was compared with a version 1 key, with no card
        const dora = await visitor(); await home(dora.page)
        await dora.page.evaluate(async ([fp, text]) => (await import('/assets/app/keystore.js')).contacts.put({ fingerprint: fp, publicText: text, name: 'Ana Made-Up', from: 'a link', created: new Date().toISOString(), compared: new Date().toISOString() }), [made.fp, made.encText])
        await give(dora.page, 'mixed.png', Buffer.from(made.card, 'base64')); await dora.page.waitForSelector('#swap-answer', { timeout: WAIT })
        assert.equal(await dora.page.innerText('#swap-title'), 'Calls themselves Ana Made-Up, not compared yet'); assert.match(await dora.page.innerText('#swap-other-card'), /with no key that signs/)
        await dora.page.click('#swap-answer'); await dora.page.click('#swap-replace', { timeout: WAIT }); assert.equal(await dora.page.innerText('#swap-replaced'), 'Kept as Ana Made-Up, not compared yet.')
        await mal.context.close(); await dora.context.close()
    })
    test('your own card is told as your own, and nobody is kept; the number to compare is one number on every page of the two', async () => {
        const count = page => page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).length), before = await count(ana.page)
        await home(ana.page); await give(ana.page, 'my-key-card.png', card); await ana.page.waitForSelector('#swap-own', { timeout: WAIT })
        assert.match(await ana.page.innerText('#swap-own'), /^This is your own key\. Send this picture to the other person/); assert.equal(await ana.page.locator('#swap-answer').count(), 0); assert.equal(await count(ana.page), before)
        const number = async ({ page }, name) => { await page.goto(origin + '/contacts/'); return (await page.locator('.person', { hasText: name }).locator('.compare').first().innerText()).replace(/\s+/g, ' ') }, wanted = benPair.replace(/^To compare:/, '').trim().replace(/\s+/g, ' ')
        assert.match(wanted, /^(\d{5} ){7}\d{5}$/); assert.equal(await number(ana, benName), wanted); assert.equal(await number(ben, 'Ana Made-Up'), wanted)
        await ana.page.click(`button[aria-label="Send to ${benName}"]`); await ana.page.waitForFunction(w => document.querySelector('#their-key-says .compare')?.textContent === w, wanted, { timeout: WAIT })
        await home(ana.page); await give(ana.page, 'my-answer.png', answer); await ana.page.click('#swap-keep', { timeout: WAIT })
        await ana.page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }); assert.equal(await ana.page.innerText('#to-notice'), `For ${benName}. Type a secret or choose a file. Only they can open it.`)
        await ana.page.evaluate(() => { const r = document.querySelector('input[name=who][value=open]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) }); await ana.page.waitForSelector('#to-notice', { state: 'hidden', timeout: WAIT })          // the line goes with the person
    })
    test('the backup is offered with the card already, and stays when the name changes; a name that is too long says so; a key card given to another page is named', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await home(page); await page.click('#swap-keys'); await page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.equal(await page.innerText('h1'), 'Swap keys with somebody'); const at = await page.locator('#swap-picture ~ .swap-side .row-actions .btn').first().boundingBox(); assert.ok(at.y + at.height <= 844, `the first button is on the first screen: ${at.y + at.height}`)
        await page.fill('#swap-name', 'ж'.repeat(40)); await page.waitForFunction(() => /too long/.test(document.querySelector('#swap-says')?.textContent), null, { timeout: WAIT })
        await page.click('#swap-save-backup'); await page.waitForSelector('#swap-backup .words', { timeout: WAIT }); const words = await page.innerText('#swap-backup .words')
        await page.fill('#swap-name', 'Dora Made-Up'); await page.waitForSelector('#swap-picture img[alt*="Dora Made-Up"]', { timeout: WAIT }); assert.equal(await page.innerText('#swap-backup .words'), words)
        await page.click('#start-again'); assert.notEqual(await page.innerText('h1'), 'Swap keys with somebody')
        await page.goto(origin + '/contacts/'); await page.setInputFiles('#key-picture', { name: 'c.png', mimeType: 'image/png', buffer: card }); await page.waitForFunction(() => /This is a key card/.test(document.querySelector('main').innerText), null, { timeout: WAIT })
        await page.goto(origin + '/secret/'); await page.waitForLoadState('networkidle'); await page.locator('input[type=file]').first().setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: card }); await page.waitForFunction(() => /This is a key card/.test(document.querySelector('main').innerText), null, { timeout: WAIT })
        await page.goto(origin + '/open/'); await page.setInputFiles('#open-picture', { name: 'c.png', mimeType: 'image/png', buffer: card }); await page.waitForURL(origin + '/', { timeout: WAIT }); await page.waitForSelector('#swap-answer', { timeout: WAIT })          // /open/ passes a key card on to the home page by itself
        assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'the note was read once and removed')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('an answer given to a third browser is refused with its sentence', async () => {
        const carl = await visitor(); await home(carl.page); await carl.page.click('#swap-keys'); await carl.page.waitForSelector('#swap-picture img', { timeout: WAIT })
        await home(carl.page); await give(carl.page, 'my-answer.png', answer)
        await carl.page.waitForSelector('#swap-wrong', { timeout: WAIT }); assert.match(await carl.page.innerText('#swap-wrong'), /made for another key/); await carl.context.close()
    })
})

describe('at the size of a phone', () => {
    for (const [label, options] of [['390', { viewport: { width: 390, height: 844 } }], ['320 dark', { viewport: { width: 320, height: 800 }, colorScheme: 'dark' }]]) test(`${label}: the card fits`, async () => {
        const v = await visitor(options); await home(v.page); await v.page.click('#swap-keys'); await v.page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.ok(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing is wider than the screen')
        await shot(v.page, `${label.replace(' ', '-')}-card`); await checkAxe(v.page, label); assert.deepEqual(v.faults, []); await v.context.close()
    })
})
