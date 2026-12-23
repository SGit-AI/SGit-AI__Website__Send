/* test_problems.mjs: /learn/problems/, "When something goes wrong" (issue 291). Each problem is made for real, and the words
 * that a person sees have to stand on that page. When a message of the site changes, this test says that the page has to follow.
 * Also the empty box on /open/ and the order of Settings (issue 292). Every secret here is made up.
 *
 *   node --test tests/test_problems.mjs
 *
 * See browser.mjs for what it needs. It prints SKIP when something is missing, and CI treats a skip as a failure. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { WWW, WAIT, start, end, visitor, says, picture, saved, look, go, toSend, send, api, origin } from './browser.mjs'

const BYTES = new TextEncoder().encode('a made-up plan'), PHRASE = 'maple otter lemon ridge cobalt wind', small = { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from(BYTES) }
let html, store
before(async () => {
    await start(); html = await readFile(path.join(WWW, 'learn/problems/index.html'), 'utf8')
    const server = new send.SendTransfers({ endpoint: api.base, accessToken: api.token })
    store = async (more = {}) => { const { payload, keyString } = await send.lockFile({ bytes: BYTES, filename: 'plan.txt' }), { transferId } = await server.store({ payload, fileSizeBytes: BYTES.length, ...more }); return { id: transferId, key: keyString, link: `${origin}/open/#${transferId}/${keyString}` } }
}, { timeout: WAIT })
after(end)
const plain = t => t.replace(/\s+/g, ' ')
/** These words are on the screen at `at`, and on the page about problems, under that heading. With a link, it leads there. */
async function told(page, at, words, id, link = true) {
    await page.waitForFunction(([at, w]) => document.querySelector(at)?.innerText.replace(/\s+/g, ' ').includes(w), [at, words], { timeout: WAIT / 2 }).catch(async () => assert.fail(`${id}: "${words}" is not in "${await page.locator(at).first().innerText().catch(() => 'nothing')}"`))
    const part = html.slice(html.indexOf(`<h3 id="${id}">`)).split(/<h[23] id=/)[1]; assert.ok(part, id)
    assert.ok(plain(part.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#x27;/g, "'")).includes(words), `the page does not have, under #${id}: ${words}`)
    if (link) { const a = page.locator(`${at} a[href="/learn/problems/#${id}"]`); assert.equal(await a.count(), 1, `${id}: a link from the message`); assert.equal(await a.getAttribute('target'), '_blank') }
}
const offline = v => v.context.route(api.base + '/**', r => r.abort('internetdisconnected'))
const setKey = async (page, key) => { await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); await page.fill('#token', key); await page.click('#settings-form [type=submit]'); await says(page, '#progress', /Saved/) }

describe('when something goes wrong', { concurrency: 3 }, () => {
    test('Open with an empty box: the answer that is open stays, and the page says what to paste (issue 292)', async () => {
        const v = await visitor(), { page } = v, { link } = await store(), press = () => page.click('#manual-form [type=submit]')
        await go(page, link); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#save-again'); const answer = await page.innerText('#open-box'), at = page.url()
        for (const [typed, want] of [['', 'Paste a link or locked text first.'], ['   ', 'Paste a link or locked text first.'], ['https://send.sgit.ai/open/#', 'This link has nothing after the #. Paste the whole link.'], ['https://send.sgit.ai/', 'This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.'], ['send.sgit.ai', 'This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.']]) {
            await page.fill('#manual', typed); await press(); assert.equal(await page.innerText('#manual-says'), want); assert.equal(await page.getAttribute('#manual', 'aria-invalid'), 'true'); assert.equal(await page.evaluate(() => document.activeElement.id), 'manual')
            assert.equal(await page.innerText('#open-box'), answer, `"${typed}" keeps the answer`); assert.equal(page.url(), at); assert.match(await page.innerText('#progress'), /Decrypted/)
        }
        await told(page, '#manual-says', 'This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.', 'full-link', false)
        await page.fill('#manual', (await store()).link); assert.equal(await page.innerText('#manual-says'), '', 'typing takes the words away'); assert.equal(await page.getAttribute('#manual', 'aria-invalid'), null)
        await press(); await page.waitForFunction(old => document.querySelector('#get') && document.querySelector('#open-box').innerText !== old, answer, { timeout: WAIT }); assert.equal(await page.locator('#save-again').count(), 0); assert.deepEqual(v.faults, [])
    })
    test('a piece of a link, a missing key and a wrong one', async () => {
        const { page } = await visitor(), a = await store()
        await go(page, a.link.slice(0, -8)); await told(page, '#open-box', 'This page does not know that link. It may be damaged or incomplete. Copy the whole link again, or ask the sender for it.', 'full-link')
        const sealed = await send.secret.sealKey({ keyString: a.key, opens: 'passphrase', passphrase: PHRASE }); await go(page, `${origin}/open/#${a.id}/${sealed.slice(0, -6)}`); await told(page, '#progress', 'The key in this link is damaged or incomplete, so nothing was opened.', 'full-link')
        const secret = send.secret.toText(await send.secret.seal({ text: 'x', opens: 'passphrase', passphrase: PHRASE, endsAt: null })); await go(page, `/secret/#${secret.slice(0, -6)}`); await told(page, '#paste', 'This is not complete', 'full-link', false)
        await go(page, `/open/#${secret.slice(0, -6)}`); await told(page, '#progress', 'This secret is damaged or incomplete. Copy all of it again, or ask the sender for a new one.', 'full-link')
        await go(page, `/open/#${a.id}`); await told(page, '#open-box', 'The key, which travelled separately', 'key', false)
        await page.click('#get'); await told(page, '#progress', 'EKEY: this link carries no key; paste the key that travelled separately', 'key')
        await page.fill('#key', 'A'.repeat(43)); await page.click('#get'); await told(page, '#progress', 'EDECRYPT: the key does not open this file', 'key'); assert.equal(a.key.length, 43)
    })
    test('a link that ended, was used up or was stopped, and a secret past its date', async () => {
        const { page } = await visitor(), gone = 'EGONE: this transfer has expired or its downloads are spent', none = 'ENOTFOUND: no such transfer; it may have been deleted'
        const ended = await store({ expiresAt: Date.now() - 1000 }), once = await store({ maxDownloads: 1 })
        await go(page, ended.link); await page.click('#get', { timeout: WAIT }); await told(page, '#progress', gone, 'ended')
        await go(page, once.link); await page.click('#get', { timeout: WAIT }); await says(page, '#progress', /Decrypted/); await go(page, once.link); await page.click('#get', { timeout: WAIT }); await told(page, '#progress', gone, 'ended')
        await go(page, `/open/#aaaaaaaaaaaa/${once.key}`); await told(page, '#progress', none, 'ended')
        await go(page, '/secret/#' + send.secret.toText(await send.secret.seal({ text: 'x', opens: 'open', endsAt: new Date(1e12), now: 1e12 - 1 }))); await told(page, '#ended', 'This secret is past its end date', 'ended', false)
    })
    test('a wrong passphrase, on both pages; and capitals and commas do not matter for words that we made', async () => {
        const { page } = await visitor(), a = await store({ maxDownloads: 1 }), said = 'It did not open. Check each word, and the order, with the sender.'
        await go(page, `/open/#${a.id}/${await send.secret.sealKey({ keyString: a.key, opens: 'passphrase', passphrase: PHRASE })}`); await page.fill('#unlock-phrase', 'maple otter', { timeout: WAIT }); await page.click('#unlock button'); await told(page, '#unlock-says', said, 'passphrase')
        await page.fill('#unlock-phrase', 'Maple, otter, lemon ridge cobalt wind'); await page.click('#unlock button'); await says(page, '#progress', /Decrypted/)
        await go(page, '/secret/#' + send.secret.toText(await send.secret.seal({ text: 'hello', opens: 'passphrase', passphrase: PHRASE, endsAt: null }))); await page.fill('#phrase', 'maple otter', { timeout: WAIT }); await page.click('#ask-button'); await told(page, '#ask-error', said, 'passphrase', false)
        await page.fill('#phrase', 'Maple, otter, lemon ridge cobalt wind'); await page.click('#ask-button'); await says(page, '#read-text', /hello/)
    })
    test('a picture: a preview that is too small, and one that was cut, on both pages', async () => {
        const a = await visitor(), { page } = a; await go(page, '/secret/#share'); await page.waitForSelector('#art-picker:not([hidden])', { timeout: WAIT }); await page.fill('#secret', 'tulip-ladder-42'); await page.click('#make-button'); await page.waitForSelector('#send:not([hidden])', { timeout: WAIT })
        const whole = (await saved(page, () => page.click('#save-picture'))).body, b = await visitor(), p = b.page
        const change = async (longest, keep) => picture(Buffer.from(await p.evaluate(async ([b64, longest, keep]) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), k = longest / Math.max(i.width, i.height), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k * keep); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, i.width * k, i.height * k); return c.toDataURL('image/jpeg', .7).split(',')[1] }, [whole.toString('base64'), longest, keep]), 'base64'), 'x.jpg', 'image/jpeg')
        await go(p, '/open/'); const preview = await change(100, 1), cut = await change(1000, .7), none = 'This is not one of our pictures: we found no secret in it.', maybe = 'There may be a code in this picture, but we could not read it.'
        // What is left of a cut code differs from picture to picture: sometimes a piece is seen, sometimes nothing.
        const which = async (at, other) => (await says(p, at, /we could not read it|we found no secret|There is no secret/)).includes(maybe) ? maybe : other
        for (const f of [preview, cut]) { await go(p, '/open/'); await p.waitForLoadState('networkidle'); await p.setInputFiles('#open-picture', f); await told(p, '#progress', await which('#progress', none), 'picture'); assert.match(await p.innerText('#progress'), /Open it large in your chat, save it/) }
        for (const [f, want] of [[preview, 'This picture is very small, so we could not read it.'], [cut, 'There is no secret in this picture that we can find.']]) { await go(p, '/secret/'); await p.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await p.setInputFiles('#file', f); await told(p, '#open-error', await which('#open-error', want), 'picture') }
    })
    test('no connection: opening, downloading, sending one file and several, and the code itself', async () => {
        const a = await visitor({ token: true }), { page } = a, { link } = await store(), net = 'ENETWORK: the server could not be reached; check the endpoint in Settings'
        await go(page, link); await page.waitForSelector('#get', { timeout: WAIT }); await offline(a); await page.click('#get'); await told(page, '#progress', net, 'connection'); await go(page, link); await told(page, '#progress', net, 'connection')
        await toSend(page); await page.setInputFiles('#file', small); await page.click('#go'); await told(page, '#progress', net, 'connection'); assert.ok(await page.isHidden('#result'))
        await page.setInputFiles('#file', [small, { ...small, name: 'two.txt' }]); await page.click('#go'); await told(page, '#progress', 'Failed to fetch', 'connection')
        const b = await visitor(); await b.context.route('https://api.send.sgit.ai/**', r => r.abort()); await go(b.page, '/open/'); await told(b.page, 'main', 'The code that this page runs did not load from api.send.sgit.ai.', 'connection', false); await go(b.page, '/secret/'); await told(b.page, '#broken', 'This page did not load', 'connection', false)
        const c = await visitor(); await setKey(c.page, 'made up é'); await toSend(c.page); await c.page.setInputFiles('#file', small); await c.page.click('#go'); await told(c.page, '#progress', net, 'connection')
    })
    test('an access key that is missing or wrong, and a file that is too large', async () => {
        const { page } = await visitor(), wrong = 'EAUTH: the access key is missing or wrong; set one in Settings'
        await toSend(page); await told(page, '#token-notice', 'To send a file through our server you need an access key', 'access-key', false); await page.setInputFiles('#file', small); await page.click('#go'); await told(page, '#progress', wrong, 'access-key')
        await setKey(page, 'not-the-right-one'); await toSend(page); await page.setInputFiles('#file', small); await page.click('#go'); await told(page, '#progress', wrong, 'access-key')
        await page.setInputFiles('#file', { ...small, buffer: Buffer.alloc(5e6) }); await told(page, '#many-note', 'This file is 4.77 MB. A file has to be under 4 MB, also in a vault.', 'too-large'); assert.ok(await page.isDisabled('#go'))
        await page.check('input[name=what][value=secret]'); await page.fill('#secret-text', 'w'.repeat(1501)); await told(page, '#secret-says', 'This is too long for a picture. Make it shorter, or send it as a file.', 'too-long', false)
    })
    test('a lost link is in Keys and in Vaults; one that is stopped says so; without the access key it cannot be stopped', async () => {
        const v = await visitor({ token: true }), { page } = v; await toSend(page); await page.setInputFiles('#file', small); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) .link a', { timeout: WAIT }); const link = await page.getAttribute('#result .link a', 'href')
        await go(page, '/keys/'); await told(page, '#keys', 'Transfers sent', 'lost-link', false); const [tab] = await Promise.all([v.context.waitForEvent('page'), page.locator('#keys a', { hasText: 'Open' }).click()]); await tab.waitForSelector('#get', { timeout: WAIT }); assert.equal(tab.url(), link); await told(tab, '#open-box', 'Downloads so far', 'wrong-person', false)
        await page.locator('#keys li', { hasText: 'plan.txt' }).getByRole('button', { name: 'Copy' }).click(); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link.split('#')[1])
        const b = await visitor(), file = await saved(page, () => page.click('#export')); await go(b.page, '/keys/'); await told(b.page, '#kept', 'This browser keeps no keys for you yet.', 'cleared', false); await b.page.setInputFiles('#import', { name: file.name, mimeType: 'application/json', buffer: file.body }); await says(b.page, '#keys', /plan\.txt/)
        await b.page.locator('#keys li', { hasText: 'test' }).locator('[data-remove]').click(); await b.page.click('[data-revoke]'); await told(b.page, '#progress', 'Revoking needs the access key', 'wrong-person', false)
        await page.click('[data-revoke]'); await told(page, '#progress', 'the server deleted it', 'wrong-person', false); await go(tab, link); await told(tab, '#progress', 'ENOTFOUND: no such transfer; it may have been deleted', 'ended')
        await toSend(page); await page.setInputFiles('#file', [small, { ...small, name: 'two.txt' }]); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) .link a', { timeout: WAIT }); const shared = await page.getAttribute('#result .link a', 'href')
        await go(page, '/vaults/'); await page.locator('#vault-list li', { hasNotText: '(read)' }).getByRole('button', { name: 'Open' }).click(); await page.waitForSelector('#vault-box .link a', { timeout: WAIT }); await page.locator('#vault-box').getByRole('button', { name: 'Copy link' }).click(); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), shared)
    })
    test('a message for me in a browser without my key', async () => {
        const { page } = await visitor(), a = await store(), { publicKey } = await send.keys.makeKeyPair(); await go(page, `/open/#${a.id}/${await send.secret.sealKey({ keyString: a.key, opens: 'person', to: publicKey })}`)
        await told(page, '#no-key', 'This file is locked for one person, and their key is not in this browser.', 'other-key'); await told(page, '#unlock', 'Bring my key back', 'other-key', false)
    })
    test('Settings starts with the access key, and what is wrong is said beside the button that was pressed (issue 292)', async () => {
        const { page } = await visitor({ viewport: { width: 390, height: 844 } }); await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); const y = async s => (await page.locator(s).first().boundingBox()).y
        assert.ok(await y('#token') < await y('#server') && await y('#settings-form [type=submit]') < await y('#server') && await y('#server') < await y('#endpoint') && await y('#endpoint') < await y('#api-base')); assert.ok(await y('#settings-form [type=submit]') < 844, 'on the first screen of a phone')
        await page.selectOption('#endpoint', 'https://send.sgraph.ai'); assert.equal(await page.innerText('#token-host'), 'send.sgraph.ai'); await page.selectOption('#endpoint', 'custom'); await page.fill('#custom', 'https://my-server.example'); assert.equal(await page.innerText('#token-host'), 'my-server.example')
        await page.fill('#custom', 'http://my-server.example'); await page.click('#server-part [type=submit]'); await says(page, '#server-progress', /has to start with https/); assert.equal(await page.innerText('#progress'), '')
        await page.fill('#custom', api.base); await page.click('#server-part [type=submit]'); await says(page, '#progress', /^Saved/); assert.ok(await page.evaluate(() => { const r = document.querySelector('#progress').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }), 'the answer is on the screen')
    })
    test('the page: a place for each problem, a list of them at the top, and the ways to it', async () => {
        const { page } = await visitor(), ids = ['full-link', 'picture', 'passphrase', 'ended', 'key', 'other-key', 'access-key', 'too-large', 'too-long', 'lost-link', 'wrong-person', 'connection', 'cleared']; await go(page, '/learn/problems/')
        assert.deepEqual(await page.locator('main h3').evaluateAll(all => all.map(x => x.id)), ids); assert.deepEqual(await page.locator('main ul').evaluateAll(all => all.slice(0, 3).flatMap(u => [...u.querySelectorAll('a')].map(a => a.getAttribute('href')))), ids.map(i => '#' + i))
        for (const p of ['/open/', '/learn/']) { await go(page, p); assert.equal(await page.locator('main a[href="/learn/problems/"]').count(), 1, p) }
        assert.equal(await page.locator('footer').getByRole('link', { name: 'When something goes wrong' }).getAttribute('href'), '/learn/problems/')
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`the page, an error with its link and Settings, ${colorScheme}, ${width} px: no sideways scroll, and the accessibility check`, async () => {
        const { page } = await visitor({ colorScheme, viewport: { width, height: 844 } }), shot = n => look(page, `problems-${colorScheme}-${width}-${n}`)
        for (const size of [100, 200]) {
            const large = () => page.evaluate(s => { document.documentElement.style.fontSize = s + '%' }, size)
            await go(page, '/learn/problems/'); await large(); await shot(`page-${size}`); await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); await large(); await shot(`settings-${size}`)
            await go(page, '/open/#aaaaaaaaaaaa/' + 'A'.repeat(43)); await says(page, '#progress', /ENOTFOUND/); await large(); await page.fill('#manual', ''); await page.click('#manual-form [type=submit]'); await shot(`open-${size}`)
        }
    })
})
