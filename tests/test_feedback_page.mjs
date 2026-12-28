/* test_feedback_page.mjs: feedback on a device, from the picture to the lane (Issues__Send #228), in Chromium with a made-up lane and made-up keys.
 * The picture that the tool makes is opened on /secret/, which hands it to /feedback/; one press sets it up and starts an account of this browser;
 * the button stands on the other pages and leads back with their path; a message goes to the lane, and the reader opens it with its private key.
 * No real vault, no real token: the lane is a route in the browser, at the one address that the policy of /feedback/ allows.
 *
 *   SEND_API=<checkout> node --test tests/test_feedback_page.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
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
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: picture })
        await page.waitForURL(M.origin + '/feedback/', { timeout: WAIT }); await page.waitForSelector('#fb-yes', { timeout: WAIT })
        assert.equal(await page.innerText('#fb-key'), bundle.fingerprint); assert.match(await page.innerText('#feedback'), /Made-up Reader/); assert.match(await page.innerText('#feedback'), /starts an identity of this browser/)
        assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.accts')), null, 'nothing kept before the press')
        await page.click('#fb-yes'); await page.waitForSelector('#fb-text', { timeout: WAIT }); const device = await page.innerText('#fb-device')
        assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('send.sgit.ai.accts'))).length, 1, 'one account, started by the same press')
        await go(page, '/send/'); await page.waitForSelector('#fb-button', { timeout: WAIT }); assert.equal(await page.getAttribute('#fb-button', 'href'), '/feedback/?on=%2Fsend%2F')
        await page.click('#fb-button'); await page.waitForSelector('#fb-text', { timeout: WAIT }); await page.fill('#fb-text', 'The made-up drop on /send/ was slow.'); await page.click('#fb-send')
        await page.waitForFunction(() => /Sent\. Thank you/.test(document.querySelector('#fb-says')?.textContent), null, { timeout: WAIT })
        assert.equal(posted.length, 1); assert.equal(posted[0].append_token, TOKEN); assert.ok(!JSON.stringify(posted).includes('made-up drop'), 'nothing readable on the way')
        const e = await E.open({ send: M.send, payload: posted[0].payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map() }).catch(x => x)
        assert.equal(e.code, 'unknown', 'a device that is not pinned yet is kept apart'); assert.equal(e.signer, device, 'the page showed the key that signs')
        const key = await crypto.subtle.importKey('spki', e.card, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']), got = await E.open({ send: M.send, payload: posted[0].payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map([[device, key]]) })
        assert.equal(got.record.text, 'The made-up drop on /send/ was slow.'); assert.equal(got.record.on, '/send/'); assert.equal(got.record.w, 390)
        await page.fill('#fb-text', 'A second made-up note.'); await page.click('#fb-send');
        await page.waitForFunction(() => /Sent\. Thank you/.test(document.querySelector('#fb-says')?.textContent), null, { timeout: WAIT }); assert.equal(posted.length, 2)
        assert.equal((await E.open({ send: M.send, payload: posted[1].payload, privateKey: reader.privateKey, me: reader.publicKey, signers: new Map([[device, key]]) })).card, null, 'the key goes with the first message only')
        assert.deepEqual(v.faults, [])
    })
    test('without the picture, /feedback/ says what it needs, and no page shows the button', async () => {
        const v = await visitor(), { page } = v; await go(page, '/feedback/'); await page.waitForFunction(() => /needs the picture/.test(document.querySelector('#feedback')?.textContent), null, { timeout: WAIT })
        await go(page, '/'); await page.waitForLoadState('networkidle'); assert.equal(await page.locator('#fb-button').count(), 0)
    })
})
