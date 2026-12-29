/* test_feedback_page.mjs: feedback on a device, from the picture to the lane (Issues__Send #228), in Chromium with a made-up lane and made-up keys.
 * The picture that the tool makes is opened on /secret/, which hands it to /feedback/; one press sets it up and starts an account of this browser;
 * the button stands on the other pages and leads back with their path; a message goes to the lane, and the reader opens it with its private key.
 * No real vault, no real token: the lane is a route in the browser, at the one address that the policy of /feedback/ allows.
 *
 *   SEND_API=<checkout> node --test tests/test_feedback_page.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import * as M from './browser.mjs'
const { visitor, go, WAIT } = M
before(M.start); after(M.end)

const E = await import(path.join(M.ROOT, 'website/assets/feedback/envelope.mjs')), T = await import(path.join(M.ROOT, 'tools/feedback.mjs')), U = await import(path.join(M.ROOT, 'website/assets/feedback/setup.mjs'))
const LANE = 'https://dev.send.sgraph.ai/api/vault/append/write/lryfuxhaazw6', TOKEN = 'made-up-append-token-0123456789abcdef'
const RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
const pem = async key => `-----BEGIN PUBLIC KEY-----\n${Buffer.from(await crypto.subtle.exportKey('spki', key)).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`
const fp = async key => 'sha256:' + Buffer.from(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', key))).subarray(0, 8).toString('hex')

describe('feedback on a device: the picture, the page, the button and the lane', () => {
    let reader, picture, bundle
    before(async () => {
        reader = await crypto.subtle.generateKey(RSA, true, ['encrypt', 'decrypt']); const sign = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
        bundle = { label: 'Made-up Reader', encrypt: await pem(reader.publicKey), sign: await pem(sign.publicKey), fingerprint: await fp(reader.publicKey), signing_fingerprint: await fp(sign.publicKey) }
        picture = await T.drawSetup(U.text({ endpoint: 'https://dev.send.sgraph.ai', vault: 'lryfuxhaazw6', token: TOKEN, bundle }), M.WWW)
    })
    test('the picture opens on /secret/, /feedback/ asks first, one press sets it up in a new account, the button leads back, and the message reaches the reader signed', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, posted = []
        await v.context.route(LANE, async r => { posted.push(JSON.parse(r.request().postData())); await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: picture }); await page.click('#to-feedback', { timeout: WAIT })
        await page.waitForURL(M.origin + '/feedback/', { timeout: WAIT }); await page.waitForSelector('#fb-yes', { timeout: WAIT })
        assert.match(await page.innerText('#fb-to'), /^What you write goes to whoever made this picture\. They call themselves Made-up Reader\. We cannot check that\. It is encrypted for their key alone: sha256:/); assert.doesNotMatch(await page.innerText('#feedback'), /team of Send|compare/i, 'never as us, and nobody is asked to compare (issue 653)'); await page.click('#feedback summary'); assert.equal(await page.innerText('#fb-key'), bundle.fingerprint); assert.match(await page.innerText('#feedback'), /starts a persona of this browser/)
        assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.accts')), null, 'nothing kept before the press')
        await page.click('#fb-yes'); await page.waitForSelector('#fb-text', { timeout: WAIT }); const device = await page.textContent('#fb-device')
        assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('send.sgit.ai.accts'))).length, 1, 'one account, started by the same press'); assert.match(JSON.parse(await page.evaluate(() => localStorage.getItem('send.sgit.ai.accts')))[0].name, /^[A-Z][a-z]+ [A-Z][a-z]+$/, 'with a made-up name, as every persona')
        await go(page, '/send/'); await page.waitForSelector('#fb-button', { timeout: WAIT }); assert.equal(await page.getAttribute('#fb-button', 'href'), '/feedback/?on=%2Fsend%2F')
        await page.goto(M.origin + await page.getAttribute('#fb-button', 'href')); await page.waitForSelector('#fb-text', { timeout: WAIT }); await page.fill('#fb-text', 'The made-up drop on /send/ was slow.'); await page.click('#fb-send')
        await page.waitForSelector('[data-state=server]', { timeout: WAIT })
        assert.equal(posted.length, 1); assert.equal(posted[0].append_token, TOKEN); assert.ok(!JSON.stringify(posted).includes('made-up drop'), 'nothing readable on the way')
        const e = await E.open({ send: M.send, payload: posted[0].payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map() }).catch(x => x)
        assert.equal(e.code, 'unknown', 'a device that is not pinned yet is kept apart'); assert.equal(e.signer, device, 'the page showed the key that signs')
        const key = await crypto.subtle.importKey('spki', e.card, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']), got = await E.open({ send: M.send, payload: posted[0].payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map([[device, key]]) })
        assert.equal(got.record.text, 'The made-up drop on /send/ was slow.'); assert.equal(got.record.on, '/send/'); assert.equal(got.record.w, 390)
        await page.fill('#fb-text', 'A second made-up note.'); await page.click('#fb-send');
        await page.waitForFunction(() => document.querySelectorAll('[data-state=server]').length === 2, null, { timeout: WAIT }); assert.equal(posted.length, 2)
        assert.equal((await E.open({ send: M.send, payload: posted[1].payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map([[device, key]]) })).card, null, 'the key goes with the first message only')
        assert.deepEqual(v.faults, [])
    })
    test('a picture that sets feedback up: /secret/ goes on only with a press and never shows its text; a kept set-up is changed only on a yes, with No first', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: picture }); await page.waitForSelector('#to-feedback', { timeout: WAIT }); await page.waitForTimeout(800)
        assert.equal(new URL(page.url()).pathname, '/secret/', 'no change of page without a press'); assert.ok(!(await page.innerText('body')).includes(TOKEN), 'the text of the picture is not shown'); assert.match(await page.innerText('#read'), /whoever made this picture/); assert.ok(await page.isHidden('#copy-secret'))
        await page.click('#to-feedback'); await page.waitForSelector('#fb-yes', { timeout: WAIT }); await page.click('#fb-yes'); await page.waitForSelector('#fb-text', { timeout: WAIT })
        const r2 = await crypto.subtle.generateKey(RSA, true, ['encrypt', 'decrypt']), other = { ...bundle, label: 'Another Made-up', encrypt: await pem(r2.publicKey), fingerprint: await fp(r2.publicKey) }
        const second = await T.drawSetup(U.text({ endpoint: 'https://dev.send.sgraph.ai', vault: 'lryfuxhaazw6', token: TOKEN, bundle: other }), M.WWW)
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: second }); await page.click('#to-feedback', { timeout: WAIT }); await page.waitForSelector('#fb-no', { timeout: WAIT })
        assert.match(await page.innerText('#feedback h2'), /^Change it to Another Made-up\?$/); assert.match(await page.innerText('#fb-was'), /Made-up Reader/); assert.deepEqual(await page.$$eval('#feedback .row-actions button', b => b.map(x => x.id)), ['fb-no', 'fb-yes'], 'No first')
        await page.click('#fb-no'); assert.match(await page.innerText('#feedback'), /Nothing was changed/); await go(page, '/feedback/'); await page.waitForSelector('#fb-text', { timeout: WAIT }); assert.match(await page.innerText('#feedback header'), /Made-up Reader/, 'the kept one stays'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('pictures are pasted and dropped, what was sent stays in this browser and is encrypted there, and what could not be sent stays in the box (issue 653)', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, posted = []; let down = 0
        await v.context.route(LANE, async r => { if (down && posted.length >= down) return r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, body: '{}' }); posted.push(JSON.parse(r.request().postData())); await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: picture }); await page.click('#to-feedback', { timeout: WAIT }); await page.waitForSelector('#fb-yes', { timeout: WAIT }); await page.click('#fb-yes'); await page.waitForSelector('#fb-text', { timeout: WAIT })
        const give = kind => page.evaluate(async kind => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(0, 0, 30, 30); const f = new File([await new Promise(ok => c.toBlob(ok, 'image/png'))], 'shot.png', { type: 'image/png' }), d = new DataTransfer(); d.items.add(f); const more = { bubbles: true, cancelable: true }
            document.querySelector('#fb-text').dispatchEvent(kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: d, ...more }) : new DragEvent('drop', { dataTransfer: d, ...more })) }, kind)
        const shown = n => page.waitForFunction(n => { const l = [...document.querySelectorAll('#fb-pictures img')]; return l.length === n && l.every(i => i.complete && i.naturalWidth > 0) }, n, { timeout: WAIT }), all = () => page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))
        const WORDS = 'Made-up marmalade words'
        await page.fill('#fb-text', WORDS); await give('paste'); await shown(1); await give('drop'); await shown(2); await page.click('[aria-label="Remove picture 2"]'); await shown(1); await give('paste'); await shown(2)
        await page.waitForTimeout(700); assert.ok(!(await all()).includes('marmalade'), 'not in the storage as text, also while one writes'); await page.reload(); await page.waitForFunction(w => document.querySelector('#fb-text')?.value === w, WORDS, { timeout: WAIT }); await give('paste'); await shown(1); await give('paste'); await shown(2)
        const state = (words, is) => page.waitForFunction(([w, s]) => [...document.querySelectorAll('.fb-message')].find(m => m.querySelector('.fb-words').textContent === w)?.dataset.state === s, [words, is], { timeout: WAIT }), at = words => page.locator('.fb-message', { hasText: words })
        down = 1; await page.click('#fb-send'); await state(WORDS, 'failed'); assert.equal(posted.length, 1); assert.equal(await page.inputValue('#fb-text'), '', 'it stands in the conversation, and the box is free'); assert.match(await at(WORDS).innerText(), /Not sent\. It is still here[\s\S]*\(503\)[\s\S]*The words are there, and not all of the pictures/); assert.equal(await at(WORDS).locator('img').count(), 2)
        await at(WORDS).locator('button:text("Details")').click(); assert.equal(await at(WORDS).locator('.fb-steps .failed').count(), 1); assert.doesNotMatch(await at(WORDS).innerText(), /ECDSA/); await at(WORDS).locator('button:text("Everything")').click(); assert.match(await at(WORDS).innerText(), /ECDSA P-256[\s\S]*RSA-OAEP/); assert.equal(await page.evaluate(() => document.activeElement.closest('.fb-message') !== null), true, 'the keyboard stays with the message')
        down = 0; await at(WORDS).locator('button:text("Send again")').click(); await state(WORDS, 'server'); assert.equal(posted.length, 2, 'the words went once, and the second picture after them'); assert.match(await at(WORDS).innerText(), /Not known yet whether it was read/)
        await page.waitForTimeout(300); assert.ok(!(await all()).includes('marmalade')); await page.reload(); await page.waitForSelector('.fb-words', { timeout: WAIT }); await state(WORDS, 'server'); assert.equal(await at(WORDS).locator('img').count(), 2, 'small copies are kept'); await page.waitForFunction(() => [...document.querySelectorAll('.fb-thumbs img')].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => assert.fail('and the policy of the page lets them be seen')); assert.equal(await page.inputValue('#fb-text'), ''); await M.look(page, 'feedback-390')
        // the page is closed while something is not sent: it is still there, and says so; its pictures were only in that page, and that is said too
        down = 2; await page.fill('#fb-text', 'A second one'); await give('paste'); await shown(1); await page.keyboard.press('Control+Enter'); await state('A second one', 'failed'); await page.reload(); await page.waitForSelector('.fb-words', { timeout: WAIT }); await state('A second one', 'failed'); down = 0; await at('A second one').locator('button:text("Send again")').click(); await state('A second one', 'server'); await at('A second one').locator('button:text("Details")').click(); assert.match(await at('A second one').innerText(), /Not all of the pictures went along/)
        assert.deepEqual(await page.locator('.fb-words').allInnerTexts(), [WORDS, 'A second one'], 'the newest is the last'); await at('A second one').locator('button:text("Forget it here")').click(); await page.waitForFunction(() => document.querySelectorAll('.fb-message').length === 1); await page.waitForTimeout(300); await page.reload(); await page.waitForSelector('.fb-words', { timeout: WAIT }); assert.deepEqual(await page.locator('.fb-words').allInnerTexts(), [WORDS])
        for (const width of [320, 1280]) { await page.setViewportSize({ width, height: 844 }); await page.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}, double text`) }
    })
    test('a photo goes without its place, time and phone, and the way back stays on this site (issue 653)', async () => {
        const v = await visitor(), { page } = v, posted = []; await v.context.route(LANE, async r => { posted.push(JSON.parse(r.request().postData())); await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: picture }); await page.click('#to-feedback', { timeout: WAIT }); await page.waitForSelector('#fb-yes', { timeout: WAIT }); await page.click('#fb-yes'); await page.waitForSelector('#fb-text', { timeout: WAIT })
        const plain = Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(0, 0, 30, 30); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64')
        // a whole Exif block with one field, the maker of the phone; and one that is damaged
        const maker = Buffer.from('MADE-UP-PHONE\0'), tiff = Buffer.concat([Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x0f, 1, 2, 0, maker.length, 0, 0, 0, 26, 0, 0, 0, 0, 0, 0, 0]), maker])
        for (const [n, body] of [tiff, Buffer.from('MADE-UP-PHONE, and nothing that fits')].entries()) {
            const exif = Buffer.concat([Buffer.from('Exif\0\0'), body]), photo = Buffer.concat([plain.subarray(0, 2), Buffer.from([0xff, 0xe1, (exif.length + 2) >> 8, (exif.length + 2) & 255]), exif, plain.subarray(2)]); assert.ok(photo.includes('MADE-UP-PHONE'))
            await page.setInputFiles('#fb-picture', { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: photo }); await page.waitForSelector('#fb-pictures img', { timeout: WAIT }); await page.fill('#fb-text', `Photo ${n}`); await page.click('#fb-send'); for (let i = 0; i < 100 && posted.length <= n; i++) await page.waitForTimeout(100); await page.waitForSelector('#fb-pictures img', { state: 'detached', timeout: WAIT })
        }
        const wants = payload => E.open({ send: M.send, payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map() }).catch(x => x), first = await wants(posted[0].payload), key = await crypto.subtle.importKey('spki', first.card, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify'])
        for (const p of posted) { const { record } = await E.open({ send: M.send, payload: p.payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map([[first.signer, key]]) }), sent = Buffer.from(record.image.data, 'base64'); assert.equal(sent.readUInt16BE(0), 0xffd8); assert.ok(!sent.includes('MADE-UP')) }
        for (const [at, is] of [['//elsewhere.example/x', '/'], ['https://elsewhere.example/', '/'], ['/keys/', '/keys/']]) { await go(page, '/feedback/?on=' + encodeURIComponent(at)); await page.waitForSelector('#fb-back', { timeout: WAIT }); assert.equal(await page.getAttribute('#fb-back', 'href'), is) }
    })
    test('the drawer: Messages beside the page, which stays; the page itself may reach nothing new, a closed page has the link alone, and no other site can frame it (issue 654)', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 800 } }), { page } = v, posted = []; await v.context.route(LANE, async r => { posted.push(JSON.parse(r.request().postData())); await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: picture }); await page.click('#to-feedback', { timeout: WAIT }); await page.waitForSelector('#fb-yes', { timeout: WAIT }); await page.click('#fb-yes'); await page.waitForSelector('#fb-text', { timeout: WAIT })
        const inside = page.frameLocator('#fb-pane iframe'), box = inside.locator('#fb-text'), wide = () => page.evaluate(() => document.querySelector('main').getBoundingClientRect().right)
        await go(page, '/send/'); await page.waitForSelector('#fb-button', { timeout: WAIT }); assert.equal(await page.locator('iframe').count(), 0, 'nothing of it is loaded before the press'); const before = await wide()
        await page.focus('#fb-button'); await page.keyboard.press('Enter'); await box.waitFor({ timeout: WAIT }); await page.waitForSelector('#fb-pane iframe:not(.fb-waits)', { timeout: WAIT }); assert.equal(new URL(page.url()).pathname, '/send/'); assert.ok(await wide() <= 1280 - 430 && before > 850, 'the page makes room'); assert.equal(await inside.locator('.sg-header').isVisible(), false); assert.equal(await inside.locator('#fb-back').count(), 0)
        await page.waitForFunction(() => document.activeElement === document.querySelector('#fb-pane iframe')); await page.keyboard.type('From the drawer, made up'); await page.keyboard.press('Control+Enter'); await inside.locator('[data-state=server]').waitFor({ timeout: WAIT }); assert.equal(posted.length, 1); assert.match(await inside.locator('.fb-on').first().innerText(), /About \/send\//); await M.look(page, 'drawer-1280')
        await box.fill('Not sent yet'); await page.keyboard.press('Escape'); await page.waitForSelector('#fb-pane', { state: 'hidden' }); assert.equal(await page.evaluate(() => document.activeElement.id), 'fb-button'); assert.equal(await wide(), before); await page.click('#fb-button'); assert.equal(await box.inputValue(), 'Not sent yet', 'it was only put away')
        for (const width of [390, 320]) { await page.setViewportSize({ width, height: 700 }); const b = await page.locator('#fb-pane').boundingBox(); assert.deepEqual([b.x, b.width], [0, width]); assert.ok(await inside.locator('#fb-send').isVisible()); if (width === 320) await inside.locator('html').evaluate(e => { e.style.fontSize = '200%' }); assert.ok(await inside.locator('html').evaluate(e => e.scrollWidth <= innerWidth), `${width}`) }
        await page.click('.fb-x'); await page.waitForSelector('#fb-pane', { state: 'hidden' })
        for (const at of ['/secret/', '/contacts/']) { await go(page, at); await page.waitForSelector('#fb-button', { timeout: WAIT }); assert.equal(await page.getAttribute('#fb-button', 'aria-expanded'), null); assert.equal(await page.getAttribute('#fb-button', 'href'), '/feedback/?on=' + encodeURIComponent(at)) }
        // another site puts it in a frame, in the browser where it is set up: a server of its own, at another address
        const other = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(`<iframe src="${M.origin}/feedback/?in=drawer"></iframe>`) }).listen(0, '127.0.0.1'); await new Promise(ok => other.on('listening', ok))
        try { const bad = await v.context.newPage(), stopped = new Promise(ok => bad.on('pageerror', e => ok(e.message))); await bad.goto(`http://127.0.0.1:${other.address().port}/`); assert.equal(await stopped, 'Messages opens only on this site.'); assert.equal(await bad.frames()[1].evaluate(() => document.body.childElementCount), 0, 'it shows nothing there') } finally { other.close() }
    })
    test('without the picture, /feedback/ says what it needs, and no page shows the button', async () => {
        const v = await visitor(), { page } = v; await go(page, '/feedback/'); await page.waitForFunction(() => /needs the picture/.test(document.querySelector('#feedback')?.textContent), null, { timeout: WAIT })
        await go(page, '/'); await page.waitForLoadState('networkidle'); assert.equal(await page.locator('#fb-button').count(), 0)
    })
})
