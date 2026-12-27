/* test_openlock.mjs: to get a secret, a person gives the picture of their public key, and never a link (issue 299, step 2).
 * No page holds an address with a public key in it; the picture is given to the page by choosing, dropping or pasting it; "send
 * something to this person" goes from page to page as a note that is read once; and a link from before still opens.
 *
 *   node --test tests/test_openlock.mjs
 *
 * AXE=/path/to/axe-core adds the accessibility check. SHOTS=/some/folder keeps pictures. See browser.mjs. */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, says, picture, saved, look, go, give, openText, lockedText, send, origin } from './browser.mjs'

const ONE = '/use-cases/for-one-person/', ASK = '/use-cases/ask-for-a-secret/', NOTE = 'send.sgit.ai.for'
before(start, { timeout: WAIT }); after(end)

/** Every address on the page, and all its words, also those in fields. */
const all = page => page.evaluate(() => [location.href, document.body.innerText, ...[...document.querySelectorAll('[href], [src], [data-link]')].flatMap(x => [x.getAttribute('href'), x.getAttribute('src'), x.dataset.link]), ...[...document.querySelectorAll('input, textarea')].map(x => x.value)].filter(Boolean))
const noAddress = async (page, name) => { for (const x of await all(page)) assert.ok(!/#to\./.test(x), `${name} holds an address with a key: ${x.slice(0, 80)}`) }
/** A person who makes a key on `at`: the page, the public key as text, and the saved picture of the open lock. */
async function person(at = '/keys/') {
    const v = await visitor(), { page } = v; await go(page, at); await page.click('#make-key'); await page.click('#backup-offer summary', { timeout: WAIT }); await page.waitForSelector('#save-backup', { timeout: WAIT }); await page.waitForSelector('#save-public-picture', { timeout: WAIT })          // the key and its picture at once; the backup is only offered (605); await saved(page, () => page.click('#save-backup')); await page.waitForSelector('#save-public-picture', { timeout: WAIT })
    return { ...v, key: (await page.textContent('#receive-key')).trim(), lock: await saved(page, () => page.click('#save-public-picture')) }
}

test('no page that gives a public key holds an address with the key in it, and the picture is there without a press', async () => {
    for (const at of ['/keys/', ASK]) {
        const a = await person(at); assert.match(a.key, /^to\./); assert.equal(a.lock.body.subarray(1, 4).toString(), 'PNG'); await noAddress(a.page, at)
        assert.ok(!(await all(a.page)).some(x => /^https?:.*to\.[\w-]{40}/.test(x)), at); await look(a.page, 'openlock' + at.replaceAll('/', '-')); assert.deepEqual(a.faults, []); await a.context.close()
    }
    const t = await visitor(); await go(t.page, '/test-agents/'); await noAddress(t.page, '/test-agents/'); await t.context.close()
})
test('the picture of a public key is chosen, dropped or pasted, and each time only its owner can open the secret', async () => {
    const a = await person(), file = { buffer: a.lock.body, mimeType: 'image/png' }
    for (const [way, how] of Object.entries({ choose: p => p.setInputFiles('#their-picture', picture(a.lock.body)), drop: p => give(p, 'drop', file, '#their-picture-button'), paste: p => give(p, 'paste', file) })) {
        const b = await visitor(), { page } = b; await go(page, ONE); await page.waitForLoadState('networkidle'); await how(page)
        await page.waitForSelector('#their-print', { timeout: WAIT }); await page.fill('#secret-text', 'tulip-' + way); const text = await lockedText(page); await noAddress(page, way)
        assert.ok(!b.sent.some(x => x.includes(a.key.slice(3, 60))), 'the public key does not leave the browser either'); assert.deepEqual(b.faults, [])
        await openText(a.page, text); await says(a.page, '#secret-text', new RegExp('tulip-' + way)); await b.context.close()
    }
    await a.context.close()
})
test('"send something to this key" goes to the next page as a note: read once, gone after it, and never in the address', async () => {
    const v = await visitor(), { page } = v; await go(page, '/test-agents/'); const b = page.locator('[data-send-to]').first(), key = (await page.textContent('#' + await b.getAttribute('data-send-to'))).trim()
    await b.click(); await page.waitForURL('**/send/'); await page.waitForSelector('#their-print', { timeout: WAIT }); assert.equal(page.url(), origin + '/send/')
    assert.equal(await page.evaluate(n => sessionStorage.getItem(n), NOTE), null, 'the note is gone'); await noAddress(page, '/send/')
    await page.reload(); await page.waitForLoadState('networkidle'); assert.equal(await page.locator('#their-print').count(), 0, 'nobody is chosen after a new visit')
    assert.ok(!v.sent.some(x => x.includes(key.slice(3, 60)))); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a note that is older than a minute, from the future or of the old kind chooses nobody, and is gone', async () => {
    const v = await visitor(), { page } = v, pair = await send.keys.makeKeyPair(), key = await send.keys.publicKeyText(pair.publicKey)
    for (const note of [JSON.stringify({ key, at: Date.now() - 2 * 60 * 1000 }), JSON.stringify({ key, at: Date.now() + 60 * 60 * 1000 }), key, '{"key":1}', 'not json']) {
        await go(page, '/test-agents/'); await page.evaluate(([n, x]) => sessionStorage.setItem(n, x), [NOTE, note])
        await go(page, '/send/'); await page.waitForLoadState('networkidle')
        assert.equal(await page.locator('#their-print').count(), 0, `nobody is chosen with ${note.slice(0, 40)}`); assert.equal(await page.evaluate(n => sessionStorage.getItem(n), NOTE), null, 'the note is gone')
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})
test('a link to receive from before still opens, on /send/ and on the page for one person', async () => {
    const pair = await send.keys.makeKeyPair(), key = await send.keys.publicKeyText(pair.publicKey), print = await send.keys.fingerprint(pair.publicKey)
    for (const at of ['/send/', ONE]) { const v = await visitor(); await go(v.page, `${at}#${key}`); await says(v.page, '#their-key-says', new RegExp(print)); assert.deepEqual(v.faults, []); await v.context.close() }
})
test('a picture that is chosen before the code of the page is there is looked at too', async () => {
    const a = await person(), b = await visitor(), { page } = b; let let_go; const wait = new Promise(ok => { let_go = ok })
    await page.route('**/assets/app/send.js', async route => { await wait; await route.fallback() })
    await page.goto(origin + ONE, { waitUntil: 'commit' }); await page.waitForSelector('#their-picture', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#their-picture', picture(a.lock.body)); let_go()
    await page.waitForSelector('#their-print', { timeout: WAIT }); assert.deepEqual(b.faults, [])
})
