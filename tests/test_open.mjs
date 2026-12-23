#!/usr/bin/env node
/* test_open.mjs: /open/ asks the server once for one link, a slow answer for an earlier link says nothing any more, and an opened
 * secret goes away. By cl-2.send.conductor, for issue 314, and fitted to v0.1.26: a secret comes as a picture or as text there.
 *   node --test tests/test_open.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, says, send, api, origin, go, toOpen, openText, WAIT } from './browser.mjs'

let first, second, vault
const asked = (v, what) => v.sent.filter(r => r.startsWith('GET ') && r.includes(what)).length
/** A link, pasted into the box of the page. */
const paste = async (page, link) => { await page.fill('#manual', link); await page.click('#open-it') }
const heading = page => page.locator('#open-box h2').first()

before(async () => {
    await start()
    const box = new send.SendTransfers({ endpoint: api.base, accessToken: api.token })
    const link = r => `${origin}/open/#${r.transferId}/${r.keyString}`
    first = link(await box.send({ bytes: new Uint8Array(20).fill(1), filename: 'first.txt' })); second = link(await box.send({ bytes: new Uint8Array(20).fill(2), filename: 'second.txt' }))
    const v = await visitor()                              // a vault with one file, made with the same code as the page
    await toOpen(v.page)
    vault = await v.page.evaluate(async ([endpoint, accessToken]) => {
        const { loadApi } = await import('/assets/app/api.js'), { vault } = await loadApi()
        await vault.ready()
        const { vault: made, readKey } = await vault.createVault(vault.client({ endpoint, accessToken }), { name: 'Slow vault' })
        await vault.writeFiles(made, [{ folder: '/', name: 'in-the-vault.txt', data: 'made up' }]); await vault.publish(made)
        return readKey
    }, [api.base, api.token])
    await v.context.close()
})
after(end)

test('a link that is pasted is asked for once', async () => {
    const v = await visitor(); await toOpen(v.page)
    await paste(v.page, first); await v.page.waitForSelector('#get', { timeout: WAIT })
    await v.page.waitForTimeout(500)
    assert.equal(asked(v, '/api/transfers/info/'), 1)
    await paste(v.page, first); await v.page.waitForTimeout(500)                 // the same link again: asked for once more
    assert.equal(asked(v, '/api/transfers/info/'), 2); assert.equal(await v.page.locator('#get').count(), 1)
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a vault that is slow does not take the place of the link after it', async () => {
    const v = await visitor(); let slow = true, let_go; const gate = new Promise(ok => { let_go = ok })
    await v.context.route(`${api.base}/api/vault/**`, async r => { if (slow) await gate; await r.continue().catch(() => {}) })
    await toOpen(v.page)
    const wanted = v.page.waitForRequest(r => r.url().includes('/api/vault/'), { timeout: WAIT })
    await paste(v.page, vault); await wanted
    await paste(v.page, second); await v.page.waitForSelector('#get', { timeout: WAIT })
    slow = false; let_go(); await v.page.waitForTimeout(2500)
    assert.match(await heading(v.page).innerText(), /encrypted file/); assert.equal(await v.page.locator('#files').count(), 0)
    assert.equal(await v.page.locator('#progress').innerText(), '')
    await paste(v.page, vault); await v.page.waitForSelector('#files', { timeout: WAIT })       // and by itself it opens
    assert.match(await v.page.locator('#files').innerText(), /in-the-vault\.txt/)
    await v.context.close()
})

test('a download that is slow says nothing about the link after it', async () => {
    const v = await visitor(); let let_go; const gate = new Promise(ok => { let_go = ok })
    await v.context.route(`${api.base}/api/transfers/download/**`, async r => { await gate; await r.continue().catch(() => {}) })
    await v.page.goto(first); await v.page.waitForSelector('#get', { timeout: WAIT })
    const asks = v.page.waitForRequest(r => r.url().includes('/download/'), { timeout: WAIT }); await v.page.click('#get'); await asks
    await paste(v.page, second); await v.page.waitForFunction(id => document.querySelector('#open-box dd')?.textContent === id, second.split('#')[1].split('/')[0], { timeout: WAIT })
    const file = v.page.waitForEvent('download', { timeout: WAIT }); let_go()
    assert.equal((await file).suggestedFilename(), 'first.txt')                 // the file that was asked for still arrives
    await v.page.waitForTimeout(300); assert.equal(await v.page.locator('#progress').innerText(), '')
    await v.context.close()
})

test('a secret that is open goes away with the next thing that is opened, and when the page is left', async () => {
    const v = await visitor(), { page } = v, words = 'the made-up words', pair = await send.keys.makeKeyPair(); await go(page, '/404.html')
    await page.evaluate(async ([pem, fingerprint, publicText]) => {                 // a browser that has my key, as /keys/ keeps it
        const { myKeys } = await import('/assets/app/keystore.js'), der = Uint8Array.from(atob(pem.replace(/-----.*?-----|\s/g, '')), c => c.charCodeAt(0))
        await myKeys.put({ fingerprint, publicText, created: new Date().toISOString(), backup: true, privateKey: await crypto.subtle.importKey('pkcs8', der, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']) })
    }, [await send.keys.privateKeyPem(pair.privateKey), await send.keys.fingerprint(pair.publicKey), await send.keys.publicKeyText(pair.publicKey)])
    const sealed = async text => send.secret.toText(await send.secret.seal({ text, opens: 'person', to: pair.publicKey, endsAt: null })), one = await sealed(words), two = await sealed('other made-up words')
    const open = async () => {
        await openText(page, one); await page.click('#reveal', { timeout: WAIT }); assert.equal(await page.locator('#secret-text').innerText(), words); assert.equal(await page.innerText('#reveal'), 'Hide')
        await page.click('#reveal'); assert.equal(await page.locator('#secret-text').innerText(), 'Hidden'); await page.click('#reveal'); await page.evaluate(() => { window.kept = document.querySelector('#secret-text') })
    }
    const gone = async after => assert.equal(await page.evaluate(() => window.kept.textContent), '', after)
    await open(); await paste(page, first); await page.waitForSelector('#get', { timeout: WAIT }); await gone('a link')
    await open(); await paste(page, two); await page.waitForFunction(() => { const now = document.querySelector('#secret-text'); return now && now !== window.kept }, null, { timeout: WAIT }); await gone('another secret, as text')
    await open(); await page.setInputFiles('#open-picture', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await says(page, '#progress', /not a picture/); await gone('a file')
    await open(); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide'))); await gone('leaving'); assert.match(await page.innerText('#open-box'), /^Closed\. This page kept nothing/)
    await page.fill('#manual', ''); await page.click('#open-it'); assert.match(await page.innerText('#open-box'), /^Closed/); assert.deepEqual(v.faults, [])
    await v.context.close()
})
