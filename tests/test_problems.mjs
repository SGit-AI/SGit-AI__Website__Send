/* test_problems.mjs: /learn/problems/, "When something goes wrong" (issue 291). Each problem is made for real, and the words
 * that a person sees have to stand on that page. When a message of the site changes, this test says that the page has to follow.
 * Also the empty box on /open/ and the order of Settings (issue 292). Every secret here is made up.
 *
 *   node --test tests/test_problems.mjs
 *
 * See browser.mjs for what it needs. When something is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { WWW, WAIT, start, end, visitor, says, picture, saved, look, go, toSend, send, api, origin, asSecret, asFile, takePicture, intoVault } from './browser.mjs'
import { pt } from './lang.mjs'
import { oldLink } from './old-link.mjs'
/** Through Send: its card when there is a key, and else "More choices", where the place is chosen (Issues__Send #280: with no key, Send is no card). */
const viaSend = async page => { if (await page.isVisible('input[name=via][value=transfer]')) return page.check('input[name=via][value=transfer]'); if (!await page.evaluate(() => document.querySelector('#more').open)) await page.locator('#more > summary').press('Enter'); await page.check('input[name=where][value=transfer]') }

const BYTES = new TextEncoder().encode('a made-up plan'), PHRASE = 'maple otter lemon ridge cobalt wind', small = { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from(BYTES) }
const FREE = !!JSON.parse(await readFile(path.join(WWW, '../website/data/free.json'), 'utf8')).key      // the words differ while the site has a free access key, see test_free.mjs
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
const setKey = async (page, key, want = /^Saved/) => { await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); await other(page, key); await page.fill('#token', key); await page.click('#settings-form [type=submit]'); return says(page, '#progress', want) }
/** With a key there already the field comes after a press (Issues__Send #838): "Use another", or "Remove it" for none. */
const other = async (page, key = 'x') => { if (await page.isVisible('#access-now')) await page.click(key ? '#access-other' : '#access-remove') }
/** What was asked of the server since `from`. */
const asked = (v, from = 0) => v.sent.slice(from).filter(r => r.split(' ')[1].startsWith(api.base) && !r.startsWith('OPTIONS'))
const NO_FILE = 'The server does not have this file. The link has a mistake in it, or somebody stopped it. ENOTFOUND', GONE = 'This link has ended, or it was downloaded as often as it may be. EGONE', NET = 'The server could not be reached. Look if your internet works, and try again. ENETWORK'

describe('when something goes wrong', { concurrency: 3 }, () => {
    test('Open with an empty box: the answer that is open stays, and the page says what to paste (issue 292)', async () => {
        const v = await visitor(), { page } = v, { publicKey } = await send.keys.makeKeyPair(), press = () => page.click('#manual-form [type=submit]')
        await go(page, '/open/'); await page.waitForLoadState('networkidle'); await page.fill('#manual', await send.keys.publicKeyText(publicKey)); await press(); await says(page, '#open-box', /public key/); const answer = await page.innerText('#open-box'), at = page.url()
        for (const [typed, want] of [['', 'Paste a link or encrypted text first.'], ['   ', 'Paste a link or encrypted text first.'], ['https://send.sgit.ai/open/#', 'This link has nothing after the #. Paste the whole link.'], ['https://send.sgit.ai/', 'This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.'], ['send.sgit.ai', 'This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.']]) {
            await page.fill('#manual', typed); await press(); assert.equal(await page.innerText('#manual-says'), want); assert.equal(await page.getAttribute('#manual', 'aria-invalid'), 'true'); assert.equal(await page.evaluate(() => document.activeElement.id), 'manual')
            assert.equal(await page.innerText('#open-box'), answer, `"${typed}" keeps the answer`); assert.equal(page.url(), at)
        }
        await told(page, '#manual-says', 'This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.', 'full-link', false)
        await page.fill('#manual', (await store()).link); assert.equal(await page.innerText('#manual-says'), '', 'typing takes the words away'); assert.equal(await page.getAttribute('#manual', 'aria-invalid'), null)
        await press(); await page.waitForFunction(old => document.querySelector('#get') && document.querySelector('#open-box').innerText !== old, answer, { timeout: WAIT }); assert.deepEqual(v.faults, [])
    })
    test('photos that go as they are, "Paste picture" with no picture, and the list of what you sent: the words of the site are on this page (issues 448 and 450)', async () => {
        const v = await visitor({ token: true, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] }), { page } = v, box = kind => Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from('ftyp' + kind), Buffer.alloc(4), Buffer.from(kind), Buffer.alloc(40)])
        for (const [name, mimeType, buffer, words] of [['IMG_1.heic', 'image/heic', box('heic'), 'A photo of this kind can hold the place where it was taken. We cannot take it off this kind, so it goes as it is.'], ['IMG_2.heic', 'image/heic', Buffer.concat([box('heic').subarray(0, 20), Buffer.from([0, 0, 0, 24]), Buffer.from('uuid'), Buffer.alloc(16)]), 'This photo holds data that we cannot read, so it goes as it is.'], ['IMG_3.avif', 'image/avif', box('avif'), 'This kind of photo cannot be cleaned here yet, so it goes as it is.'],
            ['IMG_4.heic', 'image/heic', box('heic'), 'We could not read this photo safely, so its hidden data was not taken off. It goes as it is, with the place where it was taken if it holds one.'], ['film.mov', 'video/quicktime', box('qt  '), 'A movie can hold the place where it was filmed. We cannot take it off a movie, so it goes as it is.'],
            ['holiday.zip', 'application/zip', Buffer.from('PK\x03\x04made-up'), 'Photos inside a zip that you were given go as they were: we do not open it. To take their hidden data off, choose the photos themselves.'], ['odd.jpg', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xd8, 1, 2, 3]), 'We could not read this photo safely, so its hidden data was not taken off. It goes as it is, with the place where it was taken if it holds one.']]) {
            await go(page, '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', { name, mimeType, buffer }); await told(page, '#photo-data', words, 'photo', false)
        }
        await go(page, '/open/'); await page.route('**/clip.js*', r => r.abort()); await page.click('#paste-picture'); await says(page, '#progress', /^That did not load\. Press again\.$/); v.faults.length = 0; await page.unroute('**/clip.js*'); await go(page, '/open/')
        await page.evaluate(() => { navigator.clipboard.read = async () => [new ClipboardItem({ 'text/plain': new Blob(['made-up words'], { type: 'text/plain' }) })] }); await page.click('#paste-picture');          // its own: the tests beside this one share the real one
        await told(page, '#progress', 'There is no picture in what you copied. Take a screenshot of the picture, and choose the screenshot here. Or hold your finger on the picture and choose Copy, and press Paste once more.', 'paste', false)
        await page.evaluate(() => { navigator.clipboard.read = async () => [new ClipboardItem({ 'text/html': new Blob(['<img src="https://media.example/card.jpg">'], { type: 'text/html' }) })] }); await page.click('#paste-picture'); await told(page, '#progress', 'That was the address of the picture, and not the picture itself. Take a screenshot of it, or save it, and choose that here.', 'paste', false)
        await page.evaluate(() => { navigator.clipboard.read = () => Promise.reject(new DOMException('no', 'NotAllowedError')) }); await page.click('#paste-picture'); await told(page, '#progress', 'This browser did not let the page read what you copied. Take a screenshot of the picture, or save it, and choose that here.', 'paste', false)
        await toSend(page); await page.setInputFiles('#file', small); await page.click('#go'); await page.waitForSelector('#sent-note', { timeout: WAIT }); await go(page, '/sent/'); await told(page, '#sent', 'Share again', 'lost-link', false); await told(page, '#sent', 'Take it off this list', 'wrong-person', false); await told(page, '#ask-row', 'Check if they still work', 'wrong-person', false)
        await page.click('#ask-all'); await told(page, '#sent', 'Nobody opened it yet', 'wrong-person', false); await told(page, '#sent', 'Stop it for everybody', 'wrong-person', false); assert.deepEqual(v.faults, [])
    })
    test('a piece of a link, a missing key and a wrong one', async () => {
        const { page } = await visitor(), a = await store()
        await go(page, a.link.slice(0, -8)); await told(page, '#open-box', 'This page does not know that link. It may be damaged or incomplete. Copy the whole link again, or ask the sender for it.', 'full-link')
        const sealed = await send.secret.sealKey({ keyString: a.key, opens: 'passphrase', passphrase: PHRASE }); await go(page, `${origin}/open/#${a.id}/${sealed.slice(0, -6)}`); await told(page, '#progress', 'The key in this link is damaged or incomplete, so nothing was opened.', 'full-link')
        const secret = send.secret.toText(await send.secret.seal({ text: 'x', opens: 'passphrase', passphrase: PHRASE, endsAt: null })); await go(page, `/secret/#${secret.slice(0, -6)}`); await told(page, '#paste', 'This is not complete', 'full-link', false)
        await go(page, `/open/#${secret.slice(0, -6)}`); await told(page, '#progress', 'This secret is damaged or incomplete. Copy all of it again, or ask the sender for a new one.', 'full-link')
        await go(page, `/open/#${a.id}`); await page.click('#key-as-text > summary'); await told(page, '#open-box', 'The key, which travelled separately', 'key', false); await told(page, '#link-title', 'Now drop the picture with the key here', 'key', false); await page.click('#ask-state'); await says(page, '#file-state', /encrypted\./)
        await page.click('#get'); await told(page, '#progress', 'This link has no key in it. Paste the key that you got apart from it. EKEY', 'key')
        await page.fill('#key', 'A'.repeat(43)); await page.click('#get'); await told(page, '#progress', 'This key does not open the file. EDECRYPT', 'key'); assert.equal(a.key.length, 43)
    })
    test('a link that ended, was used up or was stopped, and a secret past its date', async () => {
        const v = await visitor(), { page } = v, ended = await store({ expiresAt: Date.now() - 1000 }), once = await store({ maxDownloads: 1 }), nothing = async () => assert.equal(await page.locator('#get, #key, #unlock').count(), 0, 'nothing to press and nothing to type')
        const press = async to => { await go(page, to); await page.click('#get', { timeout: WAIT }) }                // the server is asked after the press, and not before (issue 393)
        await press(ended.link); await told(page, '#progress', GONE, 'ended'); await nothing()
        await go(page, `/open/#${ended.id}/${await send.secret.sealKey({ keyString: ended.key, opens: 'passphrase', passphrase: PHRASE })}`); await page.fill('#unlock-phrase', PHRASE, { timeout: WAIT }); await page.click('#unlock button'); await told(page, '#progress', GONE, 'ended'); await nothing()
        await press(once.link); await says(page, '#progress', /It is open/); await says(page, '#last-time', /does not open again\. Save the file now/); await press(once.link); await told(page, '#progress', GONE, 'ended'); await nothing()
        assert.ok(!asked(v).slice(-1)[0].includes('/download/')); await press(`/open/#aaaaaaaaaaaa/${once.key}`); await told(page, '#progress', NO_FILE, 'ended')
        // The real server says itself if a link ended, so a wrong clock here changes nothing. And it keeps the name of one that was stopped.
        const good = await store({ expiresAt: Date.now() + 864e5 }); let more; await v.context.route(`${api.base}/api/transfers/info/**`, async r => { const a = await r.fetch(); return r.fulfill({ response: a, json: { ...await a.json(), ...more } }) })
        more = { is_expired: false, expires_at: 1 }; await press(good.link); await says(page, '#progress', /It is open/); assert.equal(await page.locator('#last-time').count(), 0)
        more = { is_expired: true }; await press(good.link); await told(page, '#progress', GONE, 'ended'); await nothing(); more = { status: 'exhausted' }; await press(good.link); await told(page, '#progress', GONE, 'ended')
        more = { status: 'deleted' }; await press(good.link); await told(page, '#progress', NO_FILE, 'ended'); await nothing()
        await go(page, '/secret/#' + send.secret.toText(await send.secret.seal({ text: 'x', opens: 'open', endsAt: new Date(1e12), now: 1e12 - 1 }))); await told(page, '#ended', 'This secret is past its end date', 'ended', false)
    })
    test('a wrong passphrase, on both pages; and capitals and commas do not matter for words that we made', async () => {
        const { page } = await visitor(), a = await store({ maxDownloads: 1 }), said = 'It did not open. Check each word, and the order, with the sender.'
        await go(page, `/open/#${a.id}/${await send.secret.sealKey({ keyString: a.key, opens: 'passphrase', passphrase: PHRASE })}`); await page.fill('#unlock-phrase', 'maple otter', { timeout: WAIT }); await page.click('#unlock button'); await told(page, '#unlock-says', said, 'passphrase')
        await page.fill('#unlock-phrase', 'Maple, otter, lemon ridge cobalt wind'); await page.click('#unlock button'); await says(page, '#progress', /It is open/)
        await go(page, '/secret/#' + send.secret.toText(await send.secret.seal({ text: 'hello', opens: 'passphrase', passphrase: PHRASE, endsAt: null }))); await page.fill('#phrase', 'maple otter', { timeout: WAIT }); await page.click('#ask-button'); await told(page, '#ask-error', said, 'passphrase', false)
        await page.fill('#phrase', 'Maple, otter, lemon ridge cobalt wind'); await page.click('#ask-button'); await says(page, '#read-text', /hello/)
    })
    test('a picture: a preview that is too small, and one that was cut, on both pages', async () => {
        const a = await visitor(), { page } = a; await go(page, '/secret/share/'); await page.waitForSelector('#art-picker:not([hidden])', { timeout: WAIT }); await page.fill('#secret', 'tulip-ladder-42'); const whole = (await takePicture(page)).body, b = await visitor(), p = b.page
        const change = async (longest, keep) => picture(Buffer.from(await p.evaluate(async ([b64, longest, keep]) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), k = longest / Math.max(i.width, i.height), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k * keep); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, i.width * k, i.height * k); return c.toDataURL('image/jpeg', .7).split(',')[1] }, [whole.toString('base64'), longest, keep]), 'base64'), 'x.jpg', 'image/jpeg')
        await go(p, '/open/'); const preview = await change(100, 1), cut = await change(1000, .7), none = 'We found nothing from Send in this picture. A part of it may be missing, or it is not one of ours.', tiny = 'This picture is very small, so we could not read it.', maybe = 'There may be a code in this picture, but we could not read it.'
        // What is left of a cut code differs from picture to picture: sometimes a piece is seen, sometimes nothing.
        const which = async (at, other) => (await says(p, at, /we could not read it|We found nothing from Send|There is no secret/)).includes(maybe) ? maybe : other
        for (const [f, want] of [[preview, tiny], [cut, none]]) { await go(p, '/open/'); await p.waitForLoadState('networkidle'); await p.setInputFiles('#open-picture', f); await told(p, '#progress', f === preview ? tiny : await which('#progress', want), 'picture'); assert.match(await p.innerText('#progress'), /Open it large in your chat, save it/) }
        for (const [f, want] of [[preview, 'This picture is very small, so we could not read it.'], [cut, 'There is no secret in this picture that we can find.']]) { await go(p, '/secret/'); await p.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await p.setInputFiles('#file', f); await told(p, '#open-error', await which('#open-error', want), 'picture') }
    })
    test('a file picture that came as a photo, and the two pictures of a pair: each says what it is, and the page has the words (#749)', async () => {
        const a = await visitor(), { page } = a, b = await visitor(), p = b.page, open = async f => { await go(p, '/open/'); await p.waitForLoadState('networkidle'); await p.setInputFiles('#open-picture', f) }
        await toSend(page); await page.setInputFiles('#file', small); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT }); const { body } = await saved(page, () => page.click('#give-save'))
        const photo = Buffer.from(await p.evaluate(async b64 => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }); c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/jpeg', .8).split(',')[1] }, body.toString('base64')), 'base64')
        await open(picture(photo, 'x.jpg', 'image/jpeg')); await told(p, '#progress', 'This looks like one of our file pictures, but it came as a photo, so the file in it is gone. Ask the sender to send the same picture once more, as a file or a document, not as a photo.', 'as-photo')
        const pair = async () => { await go(page, '/secret/share/'); await page.fill('#secret', 'tulip-ladder-42'); await page.click('#to-pair'); const out = {}; for (const h of ['part', 'key']) out[h] = picture((await saved(page, () => page.click(`#save-${h}`))).body); return out }, one = await pair(), two = await pair()
        await open(one.part); await told(p, 'main', 'This is one half of a pair: the picture with the data. It needs its key picture too.', 'halves', false); await p.setInputFiles('#open-picture', two.key); await told(p, 'main', 'These two pictures do not belong together: their marks are not the same.', 'halves', false)
        await open(one.key); await told(p, 'main', 'This is the key picture of a pair. It opens nothing alone: give the picture with the data too.', 'halves', false); await a.context.close(); await b.context.close()
    })
    test('no connection: opening, downloading, sending one file and several, and the code itself', async () => {
        const a = await visitor({ token: true }), { page } = a, { link } = await store(), net = NET, lost = 'No connection to the server. Nothing was sent. Try again. ENETWORK', half = 'No connection to the server. The sending was not finished, so there is no link. Try again. ENETWORK'
        await go(page, link); await page.waitForSelector('#get', { timeout: WAIT }); await offline(a); await page.click('#get'); await told(page, '#progress', net, 'connection'); await go(page, link); await page.click('#get', { timeout: WAIT }); await told(page, '#progress', net, 'connection')
        await toSend(page); await page.setInputFiles('#file', small); await page.click('#go'); await told(page, '#progress', lost, 'connection'); assert.ok(await page.isHidden('#result'))
        await page.setInputFiles('#file', [small, { ...small, name: 'two.txt' }]); await intoVault(page); await page.click('#go'); await told(page, '#progress', lost, 'connection'); assert.doesNotMatch(await page.innerText('main'), /failed to fetch/i)
        // The connection goes when the server took something already: then the page does not say that nothing was sent.
        const d = await visitor({ token: true }), p = d.page; await d.context.route(api.base + '/api/transfers/upload/**', r => r.abort('internetdisconnected')); await toSend(p); await p.setInputFiles('#file', small); await p.click('#go'); await told(p, '#progress', half, 'connection')
        let batches = 0; await d.context.route(api.base + '/api/vault/batch/**', r => batches++ ? r.abort('internetdisconnected') : r.fallback()); await p.setInputFiles('#file', [small, { ...small, name: 'two.txt' }]); await intoVault(p); await p.click('#go'); await told(p, '#progress', half, 'connection'); assert.ok(batches > 1)
        const b = await visitor(); for (const at of ['https://api.send.sgit.ai/**', '**/api/v0.1.3/**']) await b.context.route(at, r => r.abort()); await go(b.page, '/open/'); await told(b.page, 'main', 'The code that this page runs did not load.', 'connection', false); await go(b.page, '/secret/'); await told(b.page, '#broken', 'This page did not load', 'connection', false)
    })
    test('the first script of a page (boot.js): a page that is slow, and one that did not load well, each say so, with the words of this page', async () => {
        const s = await visitor(); await s.page.clock.install(); await s.context.route('**/assets/app/open.js', () => {}); await s.page.goto(origin + '/open/', { waitUntil: 'commit' }); await s.page.waitForSelector('h1', { state: 'attached', timeout: WAIT }); await s.page.clock.fastForward(10_500)
        await told(s.page, '#boot-say', 'This page is slow to load. Wait a little, or load it again.', 'connection', false)
        const b = await visitor(); await b.context.route('**/r/*/assets/app/ui.js', r => r.fulfill({ contentType: 'text/javascript', body: 'export const made_up_other_version = 1\n' })); await go(b.page, '/send/')
        await told(b.page, '#boot-say', 'This page did not load well, so nothing happens. Load it again.', 'connection', false)
    })
    test('an access key that is missing or wrong, and a file that is too large', async () => {
        const v = await visitor(), { page } = v, wrong = 'The access key is missing or wrong. Put the right one in Settings. EAUTH', off = async words => { assert.ok(await page.isDisabled('#go')); await told(page, '#goes', words, 'access-key', false); assert.equal(await page.getAttribute('#goes a', 'href'), '/settings/'); assert.equal(await page.getAttribute('#go', 'aria-describedby'), 'goes') }
        await toSend(page); await told(page, '#token-notice', FREE ? 'For a vault, or on another server, you need an access key of your own' : 'To send a file via the Send server, you need an access key', 'access-key', false) ; await off('To send a file via the Send server, you need an access key.'); await page.setInputFiles('#file', small); await viaSend(page); await off('To send a file via the Send server, you need an access key.')      // one sentence (#385)
        await asSecret(page); assert.ok(await page.isEnabled('#go')); assert.match(await page.innerText('#goes'), /^Anyone who gets this picture, or a backup of it, can read it\. So can the chat or e-mail service, unless it is end-to-end encrypted\. Send it only to the right person\.$/) ; await asFile(page); await page.setInputFiles('#file', small); await viaSend(page)      // a secret is for whoever has the picture unless chosen otherwise (#522 e); Start again clears the file (#385)
        // The key is put in, in another tab: the file is still here, and the button works.
        const other = await v.context.newPage(); await setKey(other, api.token); await other.close(); await page.waitForSelector('#go:enabled'); assert.match(await page.innerText('#picked'), /plan\.txt/)
        await setKey(page, 'not-the-right-one'); await toSend(page); await page.setInputFiles('#file', small); await page.click('#go'); await told(page, '#progress', wrong, 'access-key')
        await page.setInputFiles('#file', [small, { ...small, name: 'two.txt' }]); await page.waitForFunction(() => /files\.zip/.test(document.querySelector('#picked').textContent)); await page.click('#go'); await told(page, '#progress', wrong, 'access-key'); await page.evaluate(() => { document.querySelector('#more').open = true }); await page.check('input[name=where][value=vault]'); await page.click('#go'); await told(page, '#progress', wrong, 'access-key')                   // the vault library has words of its own for this
        await page.evaluate(base => { const k = 'send.sgit.ai.keyring.v1', d = JSON.parse(localStorage.getItem(k)); d.entries.find(e => e.endpoint === base).value = 'made up é'; localStorage.setItem(k, JSON.stringify(d)) }, api.base); await toSend(page); await page.setInputFiles('#file', small); await off('Your access key has a letter or a sign that cannot be right. Paste the whole key again.')      // kept by an older version
        await page.setInputFiles('#file', { ...small, buffer: Buffer.alloc(5e6) }); await told(page, '#many-note', 'This file is 4.77 MB. A file has to be under 4 MB, also in a vault.', 'too-large'); assert.ok(await page.isDisabled('#go'))
        await asSecret(page); await page.fill('#secret-text', 'w'.repeat(1501)); await told(page, '#secret-says', 'This is too long for a picture. Make it shorter, or send it as a file.', 'too-long', false)
    })
    test('a lost link is in Keys and in Vaults; one that is stopped says so; without the access key it cannot be stopped', async () => {
        const v = await visitor({ token: true, clipboard: true }), { page } = v; await toSend(page); await page.setInputFiles('#file', small); await page.click('#go'); const link = await oldLink(page)
        await go(page, '/keys/'); await told(page, '#keys', 'Transfers sent', 'lost-link', false); const [tab] = await Promise.all([v.context.waitForEvent('page'), page.locator('#keys a', { hasText: 'Open' }).click()]); await tab.click('#how-often', { timeout: WAIT }); assert.equal(tab.url(), link); await told(tab, '#progress', 'Downloads so far', 'wrong-person', false)
        const kept = page.locator('#keys li', { hasText: 'plan.txt' }), clip = () => page.evaluate(() => navigator.clipboard.readText()); await kept.getByRole('button', { name: 'Copy link' }).click(); assert.equal(await clip(), link); assert.equal(await kept.getByRole('button', { name: 'Copy key' }).count(), 0)
        const b = await visitor(), file = await saved(page, () => page.click('#export')); await go(b.page, '/keys/'); await told(b.page, '#kept', 'This browser keeps no keys for you yet.', 'cleared', false); await b.page.setInputFiles('#import', { name: file.name, mimeType: 'application/json', buffer: file.body }); await says(b.page, '#keys', /plan\.txt/)
        await b.page.locator('#keys li', { hasText: 'test' }).locator('[data-remove]').click(); await b.page.click('[data-revoke]'); await told(b.page, '#progress', 'Revoking needs the access key', 'wrong-person', false)
        await page.click('[data-revoke]'); await told(page, '#progress', 'the server deleted it', 'wrong-person', false); await go(tab, link); await tab.click('#get', { timeout: WAIT }); await told(tab, '#progress', NO_FILE, 'ended')
        const stopped = `stopped on ${new Date().toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'Europe/London' })}`; for (const again of [false, true]) { if (again) await go(page, '/keys/'); assert.match(await kept.innerText(), new RegExp(stopped)); assert.equal(await kept.locator('a, [data-revoke]').count(), 0); assert.equal(await kept.getByRole('button', { name: /Copy/ }).count(), 0) }
        await look(page, 'problems-stopped'); await toSend(page); await page.setInputFiles('#file', { ...small, name: 'apart.txt' }); await page.click('#go'); await page.waitForSelector('#address-link', { state: 'attached', timeout: WAIT }); const bare = await page.textContent('#address-link'), key = (await page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries[0].value)).split('/')[1]
        await go(page, '/keys/'); const two = page.locator('#keys li', { hasText: 'apart.txt' }); await two.getByRole('button', { name: 'Copy the address' }).click(); assert.equal(await clip(), bare); assert.ok(!bare.includes(key)); await two.getByRole('button', { name: 'Copy key' }).click(); assert.equal(await clip(), key)
        await toSend(page); await page.setInputFiles('#file', [small, { ...small, name: 'two.txt' }]); await intoVault(page); await page.click('#go'); const shared = await oldLink(page)
        await go(page, '/vaults/'); await page.locator('#vault-list').getByRole('button', { name: /^Open to read and write/ }).click(); await page.waitForSelector('#vault-box .link a', { state: 'attached', timeout: WAIT }); await page.locator('#vault-box').getByRole('button', { name: 'Copy link' }).click(); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), shared)
    })
    test('a message for me in a browser without my key', async () => {
        const { page } = await visitor(), a = await store(), { publicKey } = await send.keys.makeKeyPair(); await go(page, `/open/#${a.id}/${await send.secret.sealKey({ keyString: a.key, opens: 'person', to: publicKey })}`)
        await told(page, '#no-key', 'This file is encrypted for one person, and their key is not in this browser.', 'other-key'); await told(page, '#unlock', 'Bring my key back', 'other-key', false)
    })
    test('the QR guide sends a past sender to their files (#222)', async () => {
        for (const prefix of ['', 'pt/']) {
            const doc = await readFile(path.join(WWW, prefix, 'learn/qr-codes/index.html'), 'utf8')
            const part = doc.split('<h2 id="tokens">')[1].split('</ul>')[0]
            assert.ok(part.includes(prefix ? 'href="/open/?lang=pt"' : 'href="/open/"'))
            assert.ok(part.includes('href="/' + prefix + 'sent/"'))
            assert.ok(doc.includes('href="/storyboards/say-it-aloud/"'))
            const says = en => prefix ? pt(en) : en          // the Portuguese is read from the translation: no test holds it
            assert.ok(doc.includes(says('Why we stopped making spoken codes')))
            for (const words of ['Stop it for everybody', 'Take it off this list']) assert.ok(part.includes(says(words)), words)
        }
    })
    test('checking a download needs no detour through stopping a file (#222)', async () => {
        const pt = Object.assign({}, ...await Promise.all(['problems-both', 'problems-you'].map(async f => JSON.parse(await readFile(path.join(WWW, `../website/lang/pt/${f}.json`), 'utf8')))))
        for (const prefix of ['', '/pt']) {
            const doc = prefix ? await readFile(path.join(WWW, 'pt/learn/problems/index.html'), 'utf8') : html
            const section = doc.split('<h3 id="opened">')[1].split(/<h[23] /)[0]
            assert.ok(section.includes(`href="${prefix}/sent/"`))
            assert.ok(!section.includes('href="#wrong-person"'))
            const text = section.replace(/<[^>]+>/g, '').replaceAll('&quot;', '"').replaceAll('&#x27;', "'")          // no Portuguese stands in a test: it comes from the files of the translation
            for (const en of ['Press "Check if they still work". For a working link, "Nobody opened it yet" means zero downloads. A download cannot tell you who read the file.', 'If the link has ended, you may see no count. Ask the recipient to confirm they read the file.']) {
                const words = prefix ? pt[en] : en; assert.ok(words && text.includes(words), words ?? `no translation: ${en}`)
            }
        }
    })
    test('the questions of a new visitor (#951): "Not signed", my name on the card, a persona, from one browser to another: each step of the page is there, with its words, and the persona opens in the other browser what was encrypted for it', { timeout: 240000 }, async () => {
        const part = id => plain(html.slice(html.indexOf(`<h3 id="${id}">`)).split(/<h[23] id=/)[1].replace(/<[^>]+>/g, '').replaceAll('&quot;', '"').replaceAll('&#x27;', "'"))
        for (const id of ['not-signed', 'opened', 'my-name', 'persona', 'move']) assert.ok(html.includes(`href="#${id}"`) && html.includes(`<h3 id="${id}">`), id)
        const v = await visitor(), p = v.page; await go(p, '/keys/'); await p.click('#make-key', { timeout: WAIT }); await p.waitForSelector('#card-name', { timeout: WAIT }); await p.waitForSelector('#save-card', { timeout: WAIT })
        const says = async (page, at, id, words) => { await page.waitForSelector(at, { state: 'attached', timeout: WAIT }); assert.ok(plain(await page.locator(at).first().textContent()).includes(words), `${at}: ${words}`); assert.ok(part(id).includes(words), `the page, ${id}: ${words}`) }
        await says(p, '#swap-card-name', 'my-name', 'It says You.'); await says(p, '#card-name-go', 'my-name', 'Put my name on it'); await p.fill('#card-name', 'Maren'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /It says Maren/.test(document.querySelector('#swap-card-name')?.textContent ?? ''), null, { timeout: WAIT })
        const card = (await saved(p, () => p.click('#save-card'))).body; await go(p, '/login/'); await p.click('#rename', { timeout: WAIT }); await says(p, '#save-name', 'my-name', 'Save the name'); await says(p, '#take-file', 'move', 'Take it with you'); const file = await saved(p, () => p.click('#take-file'), '#take-file-status')
        const a = await visitor(), ana = a.page; await toSend(ana); await ana.setInputFiles('#file', small); await ana.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await ana.check('input[name=via][value=picture]'); await ana.evaluate(() => { document.querySelector('#more').open = true }); await ana.check('input[name=who][value=person]'); await ana.setInputFiles('#their-picture', picture(card)); await ana.waitForSelector('#their-print', { timeout: WAIT }); await ana.click('#go'); await ana.waitForSelector('#file-picture', { timeout: WAIT }); const png = (await saved(ana, () => ana.click('#give-save'))).body
        const w = await visitor(), q = w.page; await w.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } }); await go(q, '/login/'); await q.waitForFunction(() => /I have one already[\s\S]*From a file[\s\S]*From Google Drive/.test(document.querySelector('main').innerText), null, { timeout: WAIT }); for (const words of ['I have one already', 'From a file', 'From Google Drive']) { assert.ok(part('move').includes(words), words); assert.ok(part('cleared').includes(words), words) }
        await q.click('#preview-file'); await q.waitForSelector('#from-file-input', { state: 'attached', timeout: WAIT }); await q.setInputFiles('#from-file-input', { name: file.name, mimeType: 'application/json', buffer: file.body }); await q.waitForSelector('#mine', { timeout: WAIT })
        await go(q, '/open/'); await q.setInputFiles('#open-picture', picture(png)); await says(q, '#signed-by', 'not-signed', 'Encrypted for your key. It is not signed, so it does not prove who sent it.'); assert.equal(await q.locator('a[href="/learn/problems/#not-signed"]').count(), 1, 'Open leads to it'); await q.waitForSelector('#save-file', { timeout: WAIT }); assert.equal(String((await saved(q, () => q.click('#save-file'))).body), String(small.buffer), 'in the other browser')
        for (const x of [v, a, w]) { assert.deepEqual(x.faults, []); await x.context.close() }
    })
    test('Settings starts with the access key, and what is wrong is said beside the button that was pressed (issue 292)', async () => {
        const { page } = await visitor({ viewport: { width: 390, height: 844 } }); await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); const y = async s => (await page.locator(s).first().boundingBox()).y
        assert.ok(await y('#token') < await y('#server') && await y('#settings-form [type=submit]') < await y('#server') && await y('#server') < await y('#endpoint') && await y('#endpoint') < await y('#api-base')); assert.ok(await y('#settings-form [type=submit]') < 844, 'on the first screen of a phone')
        await page.selectOption('#endpoint', 'https://send.sgraph.ai'); assert.equal(await page.innerText('#token-host'), 'send.sgraph.ai'); await page.selectOption('#endpoint', 'custom'); await page.fill('#custom', 'https://my-server.example'); assert.equal(await page.innerText('#token-host'), 'my-server.example')
        await page.fill('#custom', 'http://my-server.example'); await page.click('#server-part [type=submit]'); await says(page, '#server-progress', /has to start with https/); assert.equal(await page.innerText('#progress'), '')
        await page.fill('#custom', api.base); await page.click('#server-part [type=submit]'); await says(page, '#progress', /^Saved/); assert.ok(await page.evaluate(() => { const r = document.querySelector('#progress').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }), 'the answer is on the screen')
    })
    test('the page: a place for each problem, a list of them at the top, and the ways to it', async () => {
        const { page } = await visitor(), ids = ['full-link', 'picture', 'as-photo', 'paste', 'halves', 'passphrase', 'ended', 'key', 'other-key', 'not-signed', 'access-key', ...FREE ? ['no-free'] : [], 'too-large', 'too-long', 'photo', 'google', 'lost-link', 'wrong-person', 'opened', 'connection', 'cleared', 'my-name', 'persona', 'move']; await go(page, '/learn/problems/')
        assert.deepEqual(await page.locator('main h3').evaluateAll(all => all.map(x => x.id)), ids); assert.deepEqual(await page.locator('main ul').evaluateAll(all => all.slice(0, 3).flatMap(u => [...u.querySelectorAll('a')].map(a => a.getAttribute('href')))), ids.flatMap(i => i === 'picture' ? ['#picture', '/learn/problems/letter/'] : ['#' + i]))          // letters have a page of their own (#576)
        for (const p of ['/open/', '/learn/']) { await go(page, p); assert.equal(await page.locator('main a[href="/learn/problems/"]').count(), 1, p) }
        assert.equal(await page.locator('footer').getByRole('link', { name: 'When something goes wrong' }).getAttribute('href'), '/learn/problems/')
    })
    test('Settings asks the server about the access key, after a press and never before; and the key is in no address and in no message (issue 293)', async () => {
        const v = await visitor(), { page } = v, checks = from => asked(v, from).filter(r => r.startsWith('POST ')), bad = 'not-the-right-one'
        assert.match(await setKey(page, api.token), /answers, and this access key works\./); await told(page, '#progress', 'this access key works', 'access-key', false)
        assert.equal(checks().length, 1); assert.ok(checks()[0].includes(api.token)); assert.ok(![...api.transfers.keys()].includes('access-key-check'), 'nothing was made')
        let from = v.sent.length; await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); await go(page, '/settings/#check'); await page.waitForSelector('#endpoint option', { state: 'attached' }); await page.waitForTimeout(300); assert.deepEqual(asked(v, from), [], 'a visit asks nothing, also with #check'); assert.equal(await page.innerText('#progress'), '')
        await setKey(page, bad, /^Saved, but/); await told(page, '#progress', 'does not accept this access key. Copy the whole key again. If it is right, it can have ended. EAUTH', 'access-key')
        const both = async () => assert.ok(!(await page.innerText('body')).includes(bad)); await both(); from = v.sent.length
        for (const typed of ['made up é', 'two words', 'a/b']) { await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); await other(page); await page.fill('#token', typed); await page.click('#settings-form [type=submit]'); await told(page, '#progress', 'This access key has a letter, a space or a sign that cannot be right.', 'access-key', false); assert.match(await page.innerText('#progress'), /Nothing was saved/); assert.ok(!(await page.innerText('body')).includes(typed)) }
        assert.deepEqual(asked(v, from), []); assert.ok((await page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1'))).includes(bad), 'the key from before stays')
        const unsure = 'so we do not know if it works. Try again later.'; await offline(v); await setKey(page, api.token); await told(page, '#progress', unsure, 'access-key', false); await v.context.unroute(api.base + '/**')
        for (const [status, body] of [[503, '{"detail":"Token validation service unavailable"}'], [404, '{"detail":"Not Found"}'], [403, '<html>no</html>'], [200, '{}']]) { await v.context.route(api.base + '/api/transfers/complete/**', r => r.fulfill({ status, body, headers: { 'access-control-allow-origin': '*' } })); await setKey(page, api.token); await told(page, '#progress', unsure, 'access-key', false); await v.context.unroute(api.base + '/api/transfers/complete/**') }
        assert.ok(v.sent.every(r => !r.split(' ')[1].includes(api.token) && !r.split(' ')[1].includes(bad)), 'in no address')
        assert.match(await setKey(page, ''), /You have no access key: you can open links, but not send files/); await offline(v); assert.match(await setKey(page, ''), /^Saved, but .* did not answer/)
    })
    test('a vault key whose vault is not there: plain words in sight, the code after them, small, and no words of the library (a usability round on /vaults/)', async () => {
        const v = await visitor(), { page } = v, made = ['0f'.repeat(32), 'nosuchvault1'].join(':')          // a made-up read key: the shape of one, for a vault that nobody made
        const words = 'We could not open this vault. The key may have a mistake in it, or the vault is not on this server. Ask the person who sent it to check the key and send it again.'
        await go(page, '/open/#' + made); await page.click('#get', { timeout: WAIT }); await told(page, '#progress', `${words} ENOVAULT`, 'key')
        assert.ok(await page.isVisible('#progress'), 'in sight'); assert.equal(await page.innerText('#progress small.code'), 'ENOVAULT'); assert.doesNotMatch(await page.innerText('main'), /HEAD ref|Vault not found/)
        const plain = await page.evaluate(async () => (await import('/assets/app/ui.js')).errorText(new Error('Vault not found: HEAD ref missing'))); assert.equal(plain, `${words} ENOVAULT`)
        await v.context.close()
    })
    test('/vaults/ with no access key says so before Create, in sight, and Create with no key still says the sentence before its code (a usability round on /vaults/)', async () => {
        const note = 'Making a vault needs an access key, and none is set in this browser. How to get one. You have one? Put it in Settings. Opening a link to read needs none.'
        const v = await visitor(), { page } = v; await go(page, '/vaults/'); await page.waitForSelector('#vault-list li')
        assert.ok(await page.isVisible('#token-notice'), 'in sight'); assert.equal(plain(await page.innerText('#token-notice')).trim(), note)
        assert.ok(await page.evaluate(() => { const n = document.querySelector('#token-notice'), c = document.querySelector('#create'); return n.closest('#create-form') === c.form && !!(n.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) }), 'in the form, before Create')
        assert.deepEqual(await page.locator('#token-notice a').evaluateAll(a => a.map(x => x.getAttribute('href'))), ['/use/pricing/#get-a-key', '/settings/']); assert.equal(await page.getAttribute('#create', 'aria-describedby'), 'token-notice')
        await page.fill('#new-name', 'Made up'); await page.click('#create'); await told(page, '#progress', 'The access key is missing or wrong. Put the right one in Settings. EAUTH', 'access-key')
        assert.equal(await page.innerText('#progress small.code'), 'EAUTH'); assert.ok(!(await page.evaluate(() => document.querySelector('#progress').firstChild.textContent)).includes('EAUTH'), 'the code is not in the sentence')
        const k = await visitor({ token: true }); await go(k.page, '/vaults/'); await k.page.waitForSelector('#vault-list li'); assert.ok(await k.page.isHidden('#token-notice'), 'with a key, nothing is said'); assert.equal(await k.page.getAttribute('#create', 'aria-describedby'), null)
        await v.context.close(); await k.context.close()
    })
    test('Send says of a vault what is true, no page says "endpoint", and the sentence comes before its code (issue 293)', async () => {
        const { page } = await visitor({ token: true }); await toSend(page); await page.setInputFiles('#file', [small, { ...small, name: 'two.txt' }]); await intoVault(page); assert.equal(await page.innerText('#goes'), 'It goes into a vault. That has no end date, and our pages cannot delete one yet.')
        await go(page, '/vaults/'); assert.match(await page.innerText('main'), /has no end date. Our pages cannot delete one yet/); assert.equal(await page.getByRole('button', { name: /delete/i }).count(), 0)
        const all = await page.evaluate(async () => { const { failed, errorText } = await import('/assets/app/ui.js'), codes = ['EAUTH', 'EGONE', 'ENOTFOUND', 'EDECRYPT', 'EKEY', 'ENETWORK', 'ETOOLARGE', 'ENOCRYPTO', 'EEDGE', 'EFORBIDDEN', 'EHTTP', 'EOTHER']; return codes.map(code => { const p = document.createElement('p'), e = { code, message: 'A sentence.', status: 500 }; failed(p, e); return { code, text: p.textContent, small: p.querySelector('small').textContent, plain: errorText(e) } }) })
        for (const { code, text, small: after, plain: line } of all) { assert.match(line, new RegExp(`^[A-Z][^.]*[a-z][^]*\\. ${code}( 500)?$`)); assert.ok(text.startsWith(line), text); assert.ok(after.startsWith(code)); assert.doesNotMatch(text, /endpoint/i) }
        for (const p of ['send', 'open', 'keys', 'settings', 'vaults', 'learn/problems']) { await go(page, `/${p}/`); assert.doesNotMatch(await page.innerText('body'), /endpoint/i, p) }
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`the page, an error with its link and Settings, ${colorScheme}, ${width} px: no sideways scroll, and the accessibility check`, async () => {
        const { page } = await visitor({ colorScheme, viewport: { width, height: 844 } }), shot = n => look(page, `problems-${colorScheme}-${width}-${n}`)
        for (const size of [100, 200]) {
            const large = () => page.evaluate(s => { document.documentElement.style.fontSize = s + '%' }, size)
            await go(page, '/learn/problems/'); await large(); await shot(`page-${size}`); await go(page, '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); await large(); await shot(`settings-${size}`)
            await go(page, '/open/#aaaaaaaaaaaa/' + 'A'.repeat(43)); await page.click('#get', { timeout: WAIT }); await says(page, '#progress', /ENOTFOUND/); await large(); await shot(`open-gone-${size}`); await go(page, '/open/'); await page.waitForLoadState('networkidle'); await large(); await page.fill('#manual', ''); await page.click('#manual-form [type=submit]'); await shot(`open-${size}`)
        }
    })
})

test('Letter help separates a damaged picture from a missing key on a phone', async () => {
    const v = await visitor({ viewport: { width: 320, height: 720 } }), { page } = v
    try {
        await go(page, '/learn/problems/')
        await page.getByRole('link', { name: 'I cannot open a letter', exact: true }).click()
        await page.waitForURL('**/learn/problems/letter/')
        for (const [id, words] of [['browser', 'same device'], ['other', 'which one they used'],
            ['open', 'choose the letter picture'], ['private', 'last private window'],
            ['picture', 'file or document'], ['check', 'in another way than this chat'], ['gone', 'write a new letter']]) {
            await page.locator('a[href="#' + id + '"]').first().click()
            assert.equal(new URL(page.url()).hash, '#' + id)
            assert.equal(await page.locator('#' + id).count(), 1)
            assert.ok(await page.locator('#' + id).evaluate((h, word) => {
                for (let p = h.nextElementSibling; p && p.tagName !== 'H2'; p = p.nextElementSibling) {
                    if (p.innerText.includes(word)) return true
                }
                return false
            }, words), id)
        }
        await look(page, 'letter-help-phone')
        await page.locator('main a[href="/open/"]').first().click()
        await page.waitForSelector('#open-picture', { state: 'attached', timeout: WAIT })
    } finally { await v.context.close() }
})

for (const [prefix, locale] of [['', 'en-GB'], ['/pt', 'pt-PT']]) {
    test('picture help names the file chooser, ' + locale, async () => {
        const { context, page } = await visitor({ locale, viewport: { width: 820, height: 1180 } })
        try {
            await go(page, prefix + '/learn/problems/#picture')
            const step = page.locator('#picture ~ ol').first().locator('li').nth(1)
            const advice = await step.innerText()
            await step.locator('a').click()
            await page.waitForLoadState('networkidle')
            assert.equal(new URL(page.url()).pathname, '/open/')
            assert.equal((await page.locator('html').getAttribute('lang')).split('-')[0], locale.split('-')[0])
            const label = await page.locator('#choose-picture').innerText()
            assert.ok(label && advice.includes(label), advice)
            const [chooser] = await Promise.all([
                page.waitForEvent('filechooser', { timeout: WAIT }),
                page.getByText(label, { exact: true }).click()
            ])
            assert.equal(await chooser.element().getAttribute('id'), 'open-picture')
        } finally { await context.close() }
    })
}
