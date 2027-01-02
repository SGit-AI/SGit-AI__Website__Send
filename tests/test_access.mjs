/* test_access.mjs: an access key as a picture (issue 343). It is made on /keys/access-card/, and another visitor gives it to /send/, /open/, /settings/ and /secret/. Nothing is kept
 * before the yes, the key is in no address, no file name, no log and no text, and a picture from a stranger changes nothing.
 *
 *   node --test tests/test_access.mjs          PART=make, take, strangers or looks runs one part
 *
 * Every key here is made up, or it is the one that the server in memory makes for this run. See browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, says, picture, saved, go, toSend, toOpen, give, look, agentFile, send, agents, api, origin, choice } from './browser.mjs'
import { pack, unpack, toCard, TEMPLATE, cardAlt, cardWords } from '../website/assets/secret/access-card.mjs'
import { whatIs } from '../website/assets/secret/carry.mjs'
import { parts } from './stop.mjs'

const { skip } = parts('make', 'take', 'strangers', 'looks'), { secret, keys } = send, lamp = agents.find(a => a.id === 'lamp'), WORDS = 'maple otter lemon ridge cobalt wind', DAY = 86400e3
const RING = 'send.sgit.ai.keyring.v1', OTHER = 'made-up-key-of-before-1234', TAIL = key => '…' + key.slice(-4)
before(start, { timeout: WAIT }); after(end)

const tokens = page => page.evaluate(ring => JSON.parse(localStorage.getItem(ring) ?? '{"entries":[]}').entries.filter(e => e.kind === 'send-access-token').map(e => [e.value, e.endpoint]), RING)
const endpoint = page => page.evaluate(() => localStorage.getItem('send.sgit.ai.endpoint'))
const setToken = (page, value) => page.evaluate(([ring, value, base]) => localStorage.setItem(ring, JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value, endpoint: base }] })), [RING, value, api.base])
/** A picture as a stranger could make it: what: { text, template, opens, passphrase, to, endsAt, now }, and bare: without the mark in front. */
async function card(v, { server = api.base, key = api.token, text = pack({ server, key }), template = TEMPLATE, opens = 'passphrase', bare = false, change = b => b, ...more } = {}) {
    const sealed = await secret.seal({ text, template, opens, passphrase: opens === 'passphrase' ? WORDS : undefined, endsAt: new Date(Date.now() + DAY), ...more }), bytes = change(bare ? sealed : toCard(sealed))
    if (!v.page.url().startsWith('http')) await go(v.page, '/404.html')
    return picture(Buffer.from(await v.page.evaluate(async bytes => {
        const [{ drawAccess }, { toPng }] = await Promise.all([import('/assets/secret/access-card.mjs'), import('/assets/secret/drawn/png.mjs')]), c = document.createElement('canvas')
        drawAccess(c, { bytes: Uint8Array.from(bytes), name: 'the test', line: '', opens: 'passphrase', until: 'It has no end date' }); let s = ''; for (const x of new Uint8Array(await (await toPng(c)).arrayBuffer())) s += String.fromCharCode(x); return btoa(s)
    }, [...bytes]), 'base64'))
}
async function toMake(v) { await go(v.page, '/keys/access-card/'); await v.page.waitForSelector('#card-make:not([disabled])', { timeout: WAIT }); return v.page }
/** Fills the form in as a person does, for one person (the test agent Lamp), and gives the picture as a file. No words any more (#522 step 5). */
async function make(v, { name = 'The Ferncombe team', key = api.token, days = '7' } = {}) {
    const page = await toMake(v); await page.fill('#their-key', lamp.publicKey); await says(page, '#their-key-says', /This is the key/); await page.fill('#access-key', key); await page.fill('#card-name', name); await page.selectOption('#card-days', days)
    await page.click('#card-make'); await page.waitForSelector('#access-picture', { timeout: WAIT }); return { file: await saved(page, () => page.click('#save-picture')) }
}
/** The same in two pictures: { data, key }, each as it is saved. again: on the page of the pair before, with "Make another one". */
async function makePair(v, { name = 'The Ferncombe team', key = api.token, again = false } = {}) {
    const page = v.page; if (again) await page.click('#again'); else await toMake(v)
    await choice(page, 'input[name=who][value=pair]'); await page.fill('#access-key', key); await page.fill('#card-name', name); await page.click('#card-make'); await page.waitForSelector('#access-key-picture', { timeout: WAIT })
    return { data: await saved(page, () => page.click('#save-picture')), key: await saved(page, () => page.click('#save-key-picture')) }
}
/** Two pictures as a stranger could make them, with any content: [data, key]. The inside is sealed as the open kind with the mark, as pair.mjs does. */
async function pairOf(v, { text = pack({ server: api.base, key: api.token }), template = TEMPLATE } = {}) {
    if (!v.page.url().startsWith('http')) await go(v.page, '/404.html')
    return (await v.page.evaluate(async ([text, template]) => {
        const [P, { drawAccess }, { toPng }, { loadApi }] = await Promise.all([import('/assets/secret/pair.mjs'), import('/assets/secret/access-card.mjs'), import('/assets/secret/drawn/png.mjs'), import('/assets/app/api.js')]), send = await loadApi()
        const m = P.mark(), sealed = await send.secret.seal({ text, template: P.template(template, m), opens: 'open', endsAt: new Date(Date.now() + 864e5) }), halves = P.split(sealed, m, 'access.'), out = []
        for (const bytes of [halves.part, halves.key]) { const c = document.createElement('canvas'); drawAccess(c, { bytes, name: 'the test', line: '', opens: 'pair', until: 'It has no end date' }); let s = ''; for (const x of new Uint8Array(await (await toPng(c)).arrayBuffer())) s += String.fromCharCode(x); out.push(btoa(s)) }
        return out
    }, [text, template])).map(b => picture(Buffer.from(b, 'base64')))
}
const PAGES = {
    send: { open: toSend, box: '#access', give: (page, f) => page.setInputFiles('#file', f) },
    open: { open: toOpen, box: '#open-box', give: (page, f) => page.setInputFiles('#open-picture', f) },
    settings: { open: async page => { await go(page, '/settings/'); await page.waitForSelector('#access-button', { state: 'attached', timeout: WAIT }) }, box: '#access', give: (page, f) => page.setInputFiles('#access-file', f) },
    secret: { open: async page => { await go(page, '/secret/'); await page.waitForSelector('#open:not([hidden])', { timeout: WAIT }) }, box: '#access', give: (page, f) => page.setInputFiles('#file', f) },
}
async function unlock(page, words = WORDS) { await page.waitForSelector('#unlock-phrase', { timeout: WAIT }); await page.fill('#unlock-phrase', words); await page.click('.ask button[type=submit]') }
/** The key is only in the header of a request to its server, and never in an address, a body or a log. */
function quiet(v, key, page) { for (const s of v.sent) { const [, url, rest] = /^\S+ (\S+) ([^]*)$/.exec(s); assert.ok(!url.includes(key), url); if (rest.includes(key)) assert.ok(url.startsWith(api.base) && rest.includes(`"x-sgraph-access-token":"${key}"`), s.slice(0, 200)) } assert.ok(!v.said.some(t => t.includes(key))); assert.ok(!page.url().includes(key)) }
/** Without the answer of the server that there is no such transfer, which means that the key works. */
const faults = v => v.faults.filter(f => !/status of 40[14]/.test(f))
/** Nothing is on the page that has the key in it, also not in a box or in the words for a screen reader. */
const unseen = async (page, key) => assert.ok(!await page.evaluate(k => document.documentElement.outerHTML.includes(k) || [...document.querySelectorAll('input, textarea')].some(x => x.value.includes(k)), key))

describe('make', { concurrency: 1, skip: skip('make') }, () => {
    test('the page says the end that is in the picture of the access card, which is rounded up', async () => {
        const v = await visitor(), at = new Date('2027-01-05T11:46:00Z'); await v.page.clock.setFixedTime(at); await make(v); const end = await v.page.evaluate(() => new Date('2027-01-12T12:00:00Z').toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }))
        assert.ok((await v.page.innerText('main')).includes(`Our pages open the picture until ${end}.`)); await v.context.close()
    })
    test('what is encrypted: a version, a server and a key, and everything else is refused', () => {
        const key = 'made-up-key-1234', server = 'https://send.example', ok = { text: pack({ server, key }), template: TEMPLATE }; assert.deepEqual(unpack(ok), { server, key })
        const code = x => { try { unpack({ ...ok, ...x }); return 'taken' } catch (e) { return e.code } }
        assert.equal(code({ template: '' }), 'ECARD'); assert.equal(code({ template: 'key' }), 'ECARD'); assert.equal(code({ text: `2\n${server}\n${key}\nmore` }), 'ECARDNEW')
        for (const text of ['', '1', `1\n${server}`, `1\n${server}\n`, `1\n${server}\n${key} `, `1\n${server}\n${key}\nmore`, `1\njavascript:alert(1)\n${key}`, `1\nhttps://a:b@send.example\n${key}`, `1\nhttps://send.example/?x=1\n${key}`, `1\nsend.example\n${key}`, `1\n${server}\n<b>bold</b>`, `1\n${server}\n${'a'.repeat(201)}`, `x\n${server}\n${key}`]) assert.equal(code({ text }), 'ECARD', JSON.stringify(text))
        const sealed = Uint8Array.of(18, 0, 1, 2); assert.deepEqual(whatIs(toCard(sealed)), { kind: 'access-key', sealed }); assert.equal(whatIs(sealed).kind, 'secret')
        const w = cardWords({ name: 'Maren', line: '', opens: 'person', until: 'x' }); assert.match(w.title, /access key/); assert.match(w.who, /^For Maren\. Only their own key/); assert.match(cardAlt({ name: 'Maren', line: 'Call me', opens: 'passphrase', until: 'x.' }), /large key on a ticket[\s\S]*access key for sending files[\s\S]*For Maren\. It asks for the words\.[\s\S]*Call me\. x\. Beta\.$/)
    })
    test('two pictures: both can be seen on the page that made them, the one with the name says where to give the two, and the end date is one sentence (cl-1.send.qa, 31 December 2026)', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), page = await toMake(v); await choice(page, 'input[name=who][value=pair]'); await page.fill('#access-key', api.token); await page.fill('#card-name', 'Ada'); await page.click('#card-make'); await page.waitForSelector('#access-key-picture', { timeout: WAIT }); await page.waitForTimeout(300)
        const bad = []; if (!await page.evaluate(async () => { const p = document.querySelector('#access-key-picture'); if (p instanceof HTMLCanvasElement) return p.width > 0; await p.decode().catch(() => {}); return p.naturalWidth > 0 })) bad.push('the key picture is not to be seen')
        if (v.faults.some(f => /Content Security Policy/.test(f))) bad.push('the policy of the page refused something')
        const how = await page.evaluate(async () => (await import('/assets/secret/access-card.mjs')).cardWords({ name: 'Ada', line: '', opens: 'pair', until: '' })); if (!/send\.sgit\.ai\/open\//.test(JSON.stringify(how)) || /send\.sgit\.ai\/send\//.test(JSON.stringify(how))) bad.push('the picture with the name sends people to a page that does not take it')
        if (/until Our page/i.test(await page.innerText('main'))) bad.push('"until Our page opens it until"'); assert.deepEqual(bad, []); await v.context.close()
    })
    test('the page: the key is hidden, no words to choose and no picture for whoever has it, and what is missing is said at its place', async () => {
        const v = await visitor(), page = await toMake(v); assert.equal(await page.getAttribute('#access-key', 'type'), 'password'); assert.deepEqual(await page.locator('input[name=who]').evaluateAll(a => a.map(x => [x.value, x.checked])), [['person', true], ['pair', false]])
        assert.equal(await page.locator('input[name=who][value=passphrase], input[name=who][value=open]').count(), 0, 'no choice of words, so that it cannot come back (#522 step 5)'); for (const way of ['person', 'pair']) { await choice(page, `input[name=who][value=${way}]`); assert.equal(await page.isVisible('#phrase'), false, `no field for words: ${way}`) } await choice(page, 'input[name=who][value=person]')
        await page.click('#card-make'); await says(page, '#key-says', /Paste the access key first/); await page.fill('#access-key', 'made up key'); await page.click('#card-make'); await says(page, '#key-says', /cannot be right/); await page.fill('#access-key', 'made-up-key-1234'); await page.click('#card-make'); await says(page, '#name-says', /who it is for/)
        await page.fill('#card-name', 'Maren'); await page.fill('#card-line', 'it is made-up-key-1234'); await page.click('#card-make'); await says(page, '#name-says', /The access key itself stands/); await page.fill('#card-line', '')
        await choice(page, 'input[name=who][value=pair]'); await page.click('#card-make'); await says(page, '#key-says', /does not accept this access key[\s\S]*Nothing was made/); assert.equal(await page.locator('#access-picture').count(), 0)
        await page.click('#key-show'); assert.equal(await page.getAttribute('#access-key', 'type'), 'text'); assert.deepEqual(await tokens(page), []); quiet(v, 'made-up-key-1234', page)
    })
    test('the picture: ready, read back, with other colours; the box is empty after it, and the key is in no text, no file name and no storage', async () => {
        const v = await visitor(), { file } = await make(v), { page } = v; assert.equal(file.name, 'send-access-key.png'); assert.ok(file.body.length < 320000); await unseen(page, api.token); quiet(v, api.token, page); assert.deepEqual(await tokens(page), [])
        const alt = await page.getAttribute('#access-picture', 'aria-label'); assert.match(alt, /large key on a ticket/); assert.match(alt, /For The Ferncombe team\. Only their own key opens it/); assert.match(await page.innerText('#result'), new RegExp(`ends in ${TAIL(api.token)}`)); assert.match(await page.inputValue('#message'), /send\.sgit\.ai\/send\/\nUse the browser that has your own key/)
        await page.click('#drawings summary'); await page.waitForSelector('#drawings [name=mood]'); assert.equal(await page.locator('#drawings [name=artwork]').count(), 0); assert.equal(await page.locator('#drawings [name=mood]').count(), 3); await page.locator('#drawings [name=mood]').nth(1).check(); await says(page, '#picture-says', /other colours now\. It holds the same key/); assert.equal(await page.getAttribute('#access-picture', 'aria-label'), alt)
        const next = await saved(page, () => page.click('#save-picture')); assert.notDeepEqual(next.body, file.body)
        const sealed = await page.evaluate(async b64 => { const { inPicture } = await import('/assets/app/picture.js'); const x = await inPicture(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x.png', { type: 'image/png' })); return x.kind }, next.body.toString('base64')); assert.equal(sealed, 'access-key'); assert.deepEqual(faults(v), [])
    })
    test('the server does not answer: the picture is made, and the page says that the key was not tried', async () => {
        const v = await visitor(); await v.context.route(`${api.base}/**`, r => r.abort()); await make(v, { key: 'made-up-key-1234' }); assert.match(await v.page.innerText('#result'), /We could not ask the server if this key works/)
    })
})

describe('take: another visitor gives it to each page', { concurrency: 2, skip: skip('take') }, () => {
    for (const [name, at] of Object.entries(PAGES)) test(`/${name}/: an old picture with words (made before #522 step 5) still opens: wrong words, then the right ones, a question, the server says that it works, and then a file goes out`, async () => {
        const maker = await visitor({ watch: true }), file = await card(maker), phrase = WORDS, v = await visitor(), { page } = v; await at.open(page)
        if (name === 'send') await page.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up note') })           // chosen before the picture came
        await at.give(page, file); await says(page, at.box, /This is an access key for sending files/); if (name === 'secret') assert.equal(page.url(), origin + '/settings/')
        await unlock(page, 'six other words that are wrong'); await says(page, '#unlock-says', /did not open/); assert.deepEqual(await tokens(page), [])
        const asked = v.sent.length; await unlock(page, phrase); await says(page, at.box, /Keep this access key in your browser\?/); const text = await page.innerText(at.box); assert.match(text, new RegExp(new URL(api.base).host)); assert.ok(text.includes(TAIL(api.token)))
        assert.deepEqual(await tokens(page), []); assert.equal(await page.evaluate(() => sessionStorage.length), 0); assert.deepEqual(v.sent.slice(asked).filter(s => s.includes(api.base)), [], 'the server was not asked before the yes'); await unseen(page, api.token)
        await page.click('#access-yes'); await says(page, at.box, /It works\. You can send files now/); assert.deepEqual(await tokens(page), [[api.token, api.base]]); quiet(v, api.token, page)
        if (name === 'send') { await page.click('#access button'); assert.match(await page.innerText('#picked'), /notes\.txt/); assert.equal(await page.locator('#picked li').count(), 1) } else { if (name !== 'open') assert.equal(await page.inputValue('#token'), api.token); await page.click(`${at.box} a.btn`); await page.waitForURL('**/send/'); await page.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up note') }) }
        await page.click('#go:not([disabled])'); await page.waitForSelector('#result:not(.hidden) #file-card', { timeout: WAIT }); assert.deepEqual(faults(v), [])
    })
    test('for one person, by their key card: the picture opens with the key of the card, and with no other (#831)', async () => {
        const L = await import('../website/static/test-agents/letters.mjs'), kc = await import('../website/assets/secret/key-card.mjs'), p = await keys.makeKeyPair(), v = await visitor(), page = await toMake(v)
        await page.setInputFiles('#their-picture', picture(Buffer.from(await L.keyPicture(await kc.makeCard({ encryptKey: p.publicKey, signing: await kc.makeSigningKey(), name: 'Pine Made-Up' }))))); await page.waitForSelector('#their-card-name', { timeout: WAIT })
        await page.fill('#access-key', api.token); await page.fill('#card-name', 'Pine Made-Up'); await page.click('#card-make'); await page.waitForSelector('#access-picture', { timeout: WAIT }); const { body } = await saved(page, () => page.click('#save-picture'))
        const bytes = Uint8Array.from(await page.evaluate(async b => [...(await (await import('/assets/app/picture.js')).inPicture(new File([Uint8Array.from(b)], 'p.png', { type: 'image/png' }))).sealed], [...body]))
        assert.equal(unpack(await secret.open(bytes, { privateKey: p.privateKey })).key, api.token); await assert.rejects(async () => secret.open(bytes, { privateKey: (await keys.importPrivateKey(lamp.privateKey)).privateKey })); assert.deepEqual(faults(v), []); await v.context.close()
    })
    test('for one person: their key opens it with no words, and a browser without that key says so', async () => {
        const maker = await visitor({ watch: true }), page = await toMake(maker); await choice(page, 'input[name=who][value=person]'); await page.fill('#their-key', lamp.publicKey); await says(page, '#their-key-says', /This is the key/); await page.fill('#access-key', api.token); await page.fill('#card-name', 'Lamp'); await page.click('#card-make'); await page.waitForSelector('#access-picture', { timeout: WAIT }); assert.match(await page.getAttribute('#access-picture', 'aria-label'), /Only their own key opens it/)
        const file = picture((await saved(page, () => page.click('#save-picture'))).body), v = await visitor(); await toOpen(v.page); await v.page.setInputFiles('#open-picture', file); await says(v.page, '#no-key', new RegExp(lamp.fingerprint))
        const own = await visitor(); await toOpen(own.page); await own.page.evaluate(async text => { const { myKeys } = await import('/assets/app/keystore.js'), s = await import('/api/v0.1.3/send/send-keys.js'), k = await s.importPrivateKey(text); await myKeys.put({ fingerprint: k.fingerprint ?? await s.fingerprint(k.publicKey), privateKey: k.privateKey, publicText: await s.publicKeyText(k.publicKey), created: '2026-12-23', backup: true }) }, lamp.privateKey)
        await own.page.setInputFiles('#open-picture', file); await says(own.page, '#open-box', /Keep this access key in your browser\?/); await own.page.click('#access-no'); await says(own.page, '#open-box', /Nothing was kept/); assert.deepEqual(await tokens(own.page), [])
    })
    test('another key is there: both are named, "Keep the one I have" changes nothing, "Use the new one" puts it in its place; the same key asks nothing; a key that came in another tab is seen', async () => {
        const v = await visitor(), { page } = v, f = await card(v); await setToken(page, OTHER); await PAGES.settings.open(page)
        const ask = async () => { await PAGES.settings.give(page, f); await unlock(page) }
        await ask(); await says(page, '#access', /You have another access key already/); const text = await page.innerText('#access'); assert.ok(text.includes(TAIL(OTHER)) && text.includes(TAIL(api.token))); assert.match(text, /can see how much was sent with it, and can end it at any time/); assert.match(text, /the maker's own words\. We did not check them/); assert.match(text, /takes your own key out of this browser/); assert.deepEqual(await page.locator('#access li a').evaluate(a => [a.getAttribute('href'), a.target]), ['/keys/', '_blank'], 'the question stays open beside it'); await page.click('#access-no'); await says(page, '#access', /Nothing was kept/); assert.deepEqual(await tokens(page), [[OTHER, api.base]])
        await ask(); await page.waitForSelector('#access-yes'); await setToken(page, 'made-up-key-from-a-tab-5678'); await page.click('#access-yes'); await page.waitForFunction(() => /…5678/.test(document.querySelector('#access').innerText)); assert.deepEqual(await tokens(page), [['made-up-key-from-a-tab-5678', api.base]])
        await page.click('#access-yes'); await says(page, '#access', /It works[\s\S]*took the place of the one that ended in …5678/); assert.deepEqual(await tokens(page), [[api.token, api.base]])
        await ask(); await says(page, '#access', /You have this access key already/)
    })
    test('the server does not take the key, or does not answer: nothing is kept, and the key from before stays', async () => {
        const v = await visitor(), { page } = v, f = await card(v, { key: 'made-up-key-that-ended-9999' }), good = await card(v); await setToken(page, OTHER); await PAGES.open.open(page)
        await PAGES.open.give(page, f); await unlock(page); await page.click('#access-yes'); await says(page, '#open-box', /does not accept this access key[\s\S]*is still there[\s\S]*Nothing was kept/); assert.deepEqual(await tokens(page), [[OTHER, api.base]])
        await v.context.route(`${api.base}/**`, r => r.abort()); await PAGES.open.give(page, good); await unlock(page); await page.click('#access-yes'); await says(page, '#access-says', /We could not ask the server/); assert.deepEqual(await tokens(page), [[OTHER, api.base]]); await v.context.unroute(`${api.base}/**`); assert.equal(await page.innerText('#access-yes'), 'Try again'); await page.click('#access-yes'); await says(page, '#open-box', /It works/)
    })
    test('dropped and pasted on /send/, /open/ and /settings/; the home page, contacts and the tool that reads keys say what it is', async () => {
        const v = await visitor(), { page } = v, f = await card(v)
        for (const name of ['open', 'settings']) for (const how of ['drop', 'paste']) { await PAGES[name].open(page); await give(page, how, f); await says(page, PAGES[name].box, /This is an access key for sending files/) }
        await PAGES.send.open(page); await give(page, 'paste', f); await says(page, '#access', /This is an access key/); await PAGES.send.open(page); await give(page, 'drop', f, '#drop'); await says(page, '#access', /This is an access key/); assert.ok(await page.isHidden('#picked'))
        await go(page, '/'); await page.waitForSelector('#choose:not([hidden])'); await page.setInputFiles('#got-file', f); await says(page, '#got-picture', /access key for sending files, encrypted in a picture[\s\S]*did not keep it/); await page.click('#got-picture button');await page.waitForURL('**/settings/')      // the box "Did somebody send you something?" has ids of its own on the home page (#385)
        await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#key-picture', f); await says(page, '#add-says', /access key for sending files, and not the key of a person/); assert.deepEqual(await tokens(page), [])
    })
})

describe('two pictures (#522 step 5)', { concurrency: 2, skip: skip('take') }, () => {
    test('made: the name on one, only the key on the other; opened on /open/ in both orders by a browser with no key; nothing is kept and no request carries the key before the yes', async () => {
        const maker = await visitor({ watch: true }), { data, key } = await makePair(maker), mp = maker.page
        assert.match(data.name, /^send-access-data-[a-z0-9]{4}\.png$/); assert.match(key.name, /^send-key-[a-z0-9]{4}\.png$/); assert.match(await mp.getAttribute('#access-picture', 'aria-label'), /For The Ferncombe team\. It opens only together with its key picture/)
        assert.match(await mp.innerText('#result'), /Never send the two in the same chat/); assert.match(await mp.inputValue('#message'), /send\.sgit\.ai\/open\//); await unseen(mp, api.token); quiet(maker, api.token, mp); assert.deepEqual(await tokens(mp), [])
        for (const [first, second] of [[data, key], [key, data]]) {
            const v = await visitor(), { page } = v; await toOpen(page); const asked = v.sent.length
            await page.setInputFiles('#open-picture', picture(first.body)); await page.waitForSelector('#pair-next', { timeout: WAIT }); assert.deepEqual(await tokens(page), [])
            await page.setInputFiles('#open-picture', picture(second.body)); await says(page, '#open-box', /Keep this access key in your browser\?/); assert.ok((await page.innerText('#open-box')).includes(TAIL(api.token)))
            assert.deepEqual(await tokens(page), []); assert.equal(await page.evaluate(() => sessionStorage.length), 0); assert.deepEqual(v.sent.slice(asked).filter(s => s.includes(api.token)), [], 'no request carries the key before the press (security)'); await unseen(page, api.token)
            await page.click('#access-yes'); await says(page, '#open-box', /It works\. You can send files now/); assert.deepEqual(await tokens(page), [[api.token, api.base]]); quiet(v, api.token, page); assert.deepEqual(faults(v), []); await v.context.close()
        }
    })
    test('given to /secret/, /send/ and /settings/: they say to give both to Open, and keep and pass on nothing', async () => {
        const v = await visitor(), { page } = v, [data, key] = await pairOf(v)
        await PAGES.secret.open(page); await PAGES.secret.give(page, data); await says(page, '#open-status', /Choose the picture with the key/); await PAGES.secret.give(page, key); await says(page, '#open-status', /an access key for sending files\. Give both to the page that opens pictures/); assert.ok(page.url().endsWith('/secret/')); assert.equal(await page.evaluate(() => sessionStorage.length), 0)
        for (const [name, box] of [['send', '#picture'], ['settings', '#access']]) for (const half of [data, key]) { await PAGES[name].open(page); await PAGES[name].give(page, half); await says(page, box, /one of two pictures\. Give both to the page that opens pictures/) }
        assert.deepEqual(await tokens(page), []); await unseen(page, api.token)
    })
})

describe('given where it is needed (issue 838)', { concurrency: 1, skip: skip('take') }, () => {
    const photo = { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }, open = async (page, at) => { await go(page, at); await page.waitForSelector('#file', { state: 'attached', timeout: WAIT }); await page.waitForFunction(() => document.querySelector('#via-google') || document.querySelector('#have-key')); await page.setInputFiles('#file', photo); await page.waitForSelector('#have-key a', { timeout: WAIT }) }
    for (const at of ['/send/', '/']) test(`${at}: "I have an access key" opens a box there; a wrong key is not kept, the right one is, the file stays, and it goes through Send`, async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await open(page, at); const was = page.url(); await page.click('#have-key a'); await page.waitForSelector('#key-here-field', { timeout: WAIT }); assert.equal(page.url(), was, 'the page stays'); assert.equal(await page.evaluate(() => document.activeElement.id), 'key-here-field'); assert.equal(await page.getAttribute('#key-here-field', 'type'), 'password')
        await page.click('#key-here-go'); await says(page, '#key-says', /Paste your access key first/); await page.fill('#key-here-field', 'two words'); await page.keyboard.press('Enter'); await says(page, '#key-says', /cannot be right/); assert.equal(await page.locator('#result:not(.hidden)').count(), 0, 'Enter sends nothing')
        await page.fill('#key-here-field', 'made-up-wrong-key'); await page.click('#key-here-go'); await says(page, '#key-says', /does not know this key[\s\S]*Nothing was kept/); assert.deepEqual(await tokens(page), []); assert.equal(await page.innerText('#key-here-note a'), 'How to get a key'); await look(page, `key-here-${at === '/' ? 'home' : 'send'}`)
        await page.fill('#key-here-field', ` ${api.token} `); await page.keyboard.press('Enter'); await says(page, '#key-works', /Your access key works/); assert.deepEqual(await tokens(page), [[api.token, api.base]]); assert.ok(await page.isChecked('input[name=via][value=transfer]')); assert.match(await page.innerText('#picked'), /made-up\.txt/); assert.equal(await page.evaluate(() => document.activeElement.id), 'go'); assert.ok(await page.isHidden('#have-key'))
        await unseen(page, api.token); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); quiet(v, api.token, page); assert.deepEqual(faults(v), []); await v.context.close()
    })
    test('its picture too, in the same box; another picture says so; with no answer from the server nothing is kept', async () => {
        const v = await visitor(), { page } = v, f = await card(v); await open(page, '/send/'); await page.click('#have-key a'); await page.waitForSelector('#key-here-field', { timeout: WAIT }); await page.setInputFiles('#key-here-file', photo); await says(page, '#key-says', /no access key in this picture/)
        await v.context.route(`${api.base}/**`, r => r.abort()); await page.fill('#key-here-field', api.token); await page.click('#key-here-go'); await says(page, '#key-says', /so we did not keep it yet/); assert.deepEqual(await tokens(page), []); await v.context.unroute(`${api.base}/**`)
        await page.setInputFiles('#key-here-file', f); await unlock(page); await page.waitForSelector('#access-yes', { timeout: WAIT }); assert.deepEqual(await tokens(page), []); await page.click('#access-yes'); await says(page, '#key-works', /works/); assert.deepEqual(await tokens(page), [[api.token, api.base]]); assert.match(await page.innerText('#picked'), /made-up\.txt/); await v.context.close()
    })
    test('Settings: with a key it says which one, first and in one look; "Use another" with an empty field takes nothing away, and "Remove it" asks first', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/settings/'); await page.waitForSelector('#access-button', { timeout: WAIT }); assert.ok(await page.isHidden('#access-now')); assert.ok(await page.isVisible('#token'))
        await setToken(page, api.token); await page.reload(); await page.waitForSelector('#access-button', { state: 'attached', timeout: WAIT }); assert.equal(await page.innerText('#access-which'), `It ends in ${TAIL(api.token)}, and it goes only to ${new URL(api.base).host}.`); assert.ok(await page.isHidden('#token')); assert.equal(await page.innerText('#progress'), ''); const asked = v.sent.length
        await page.click('#access-check'); await says(page, '#progress', /answers, and this access key works\./); assert.ok(v.sent.length > asked, 'asked at the press, and not before'); await look(page, 'settings-key-390')
        await page.click('#access-other'); assert.equal(await page.inputValue('#token'), ''); await page.click('#settings-form [type=submit]'); await says(page, '#progress', /Paste your access key first/); assert.deepEqual(await tokens(page), [[api.token, api.base]])
        await page.reload(); await page.waitForSelector('#access-remove', { timeout: WAIT }); v.accept = false; await page.click('#access-remove'); assert.deepEqual(await tokens(page), [[api.token, api.base]]); v.accept = true; await page.click('#access-remove'); await says(page, '#progress', /not in this browser any more/); assert.deepEqual(await tokens(page), []); assert.ok(await page.isVisible('#token')); await v.context.close()
    })
})

describe('strangers', { concurrency: 1, skip: skip('strangers') }, () => {
    test('another server: refused, both are named, and neither the server nor the key changes', async () => {
        const v = await visitor(), { page } = v, f = await card(v, { server: 'https://evil.example' }); for (const name of ['send', 'open', 'settings']) {
            await PAGES[name].open(page); await PAGES[name].give(page, f); await unlock(page); await says(page, PAGES[name].box, /for another server, evil\.example\. This browser uses 127\.0\.0\.1[\s\S]*Nothing was kept/); assert.equal(await page.locator('#access-yes').count(), 0); assert.equal(await endpoint(page), api.base); assert.deepEqual(await tokens(page), [])
        }
        assert.ok(!v.sent.some(s => s.split(' ')[1].includes('evil.example')))
    })
    test('ended, not encrypted, changed, from a newer page, another content in it, and markup in place of a key', async () => {
        const v = await visitor(), { page } = v, now = Date.now(), says1 = async (more, want, words = false) => { const f = await card(v, more); await PAGES.open.open(page); await PAGES.open.give(page, f); if (words) await unlock(page); await says(page, '#open-box', want); assert.match(await page.innerText('#open-box'), /Nothing was kept/); assert.equal(await page.locator('#access-yes').count(), 0); assert.deepEqual(await tokens(page), []) }
        await says1({ endsAt: new Date(now - DAY), now: now - 2 * DAY }, /This picture ended on[\s\S]*it can still work/); await says1({ opens: 'open' }, /It is not encrypted/); await says1({ change: b => { b[40] ^= 1; return b } }, /changed on the way, or a newer version/)
        await says1({ text: `2\n${api.base}\n${api.token}` }, /A newer version of our page/, true); await says1({ text: 'only words', template: '' }, /not an access key that our pages make/, true); await says1({ text: `1\n${api.base}\n<img src=x onerror=alert(1)>` }, /not an access key that our pages make/, true); assert.equal(await page.locator('#open-box img').count(), 0); assert.deepEqual(v.faults, [])
    })
    test('two pictures: one half alone, halves of two pairs, a pair with no access key inside, and one picture that says it is joined, are all refused', async () => {
        const maker = await visitor(), one = await makePair(maker), two = await makePair(maker, { again: true }), v = await visitor(), { page } = v, at = '#open-box'
        await toOpen(page); await page.setInputFiles('#open-picture', picture(one.data.body)); await page.waitForSelector('#pair-next', { timeout: WAIT }); assert.equal(await page.locator('#access-yes').count(), 0)
        await toOpen(page); await page.setInputFiles('#open-picture', picture(one.data.body)); await page.waitForSelector('#pair-next', { timeout: WAIT }); await page.setInputFiles('#open-picture', picture(two.key.body)); await says(page, '#progress', /do not belong together/); assert.equal(await page.locator('#access-yes').count(), 0)
        const [d, k] = await pairOf(v, { text: 'a made-up note', template: 'note' }); await toOpen(page); await page.setInputFiles('#open-picture', d); await page.waitForSelector('#pair-next', { timeout: WAIT }); await page.setInputFiles('#open-picture', k); await says(page, at, /not an access key that our pages make[\s\S]*Nothing was kept/)
        const joined = await card(v, { opens: 'open', template: `${TEMPLATE}-abcd` }); await toOpen(page); await page.setInputFiles('#open-picture', joined); await says(page, at, /It is not encrypted[\s\S]*Nothing was kept/)          // "joined" is set by our code alone, never by what a picture says (security)
        assert.deepEqual(await tokens(page), []); assert.equal(await page.locator('#access-yes').count(), 0)
    })
    test('an access key in the picture of a normal secret: /secret/ does not show it, and neither does /open/ for one person', async () => {
        const v = await visitor(), { page } = v, f = await card(v, { bare: true }); await PAGES.secret.open(page); await page.setInputFiles('#file', f); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); await page.fill('#phrase', WORDS); await page.click('#ask-button'); await says(page, '#unknown', /an access key for sending files, but it did not come in one of our pictures/); await unseen(page, api.token); assert.equal(await page.textContent('#read-text'), '')
    })
    test('the picture on /secret/ goes on as a note that is read once, and never as an address; without storage the page says where to go', async () => {
        const v = await visitor(), f = await card(v), seen = []; v.page.on('framenavigated', x => seen.push(x.url())); await PAGES.secret.open(v.page); await PAGES.secret.give(v.page, f); await says(v.page, '#access', /This is an access key/); assert.equal(seen.at(-1), origin + '/settings/'); assert.equal(await v.page.evaluate(() => sessionStorage.length), 0); await v.page.reload(); await v.page.waitForSelector('#access-button'); assert.ok(await v.page.isHidden('#access'))
        const w = await visitor(); await w.context.addInitScript(() => { Storage.prototype.setItem = () => { throw Error('full') } }); await PAGES.secret.open(w.page); await PAGES.secret.give(w.page, f); await says(w.page, '#open-error', /access key for sending files, and not a secret to read[\s\S]*Go to Settings/)
    })
})

describe('looks', { concurrency: 2, skip: skip('looks') }, () => {
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`the page that makes it, and the question on /send/, ${colorScheme}, ${width} px`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), at = `${width}-${colorScheme}`, page = await toMake(v); await look(page, `access-make-${at}`)
        await make(v); await look(page, `access-made-${at}`); await page.click('#drawings summary'); await page.waitForSelector('#drawings [name=mood]'); await look(page, `access-colours-${at}`)
        await makePair(v); await look(page, `access-pair-${at}`); const file = await card(v), phrase = WORDS          // the question, with an old picture with words
        await toSend(page); await page.setInputFiles('#file', file); await page.waitForSelector('#unlock-phrase', { timeout: WAIT }); await look(page, `access-words-${at}`); await page.keyboard.type(phrase); await page.keyboard.press('Enter'); await page.waitForSelector('#access-yes', { timeout: WAIT }); await look(page, `access-question-${at}`); assert.equal(await page.locator('#access li').count(), 2, 'no word about an own key where there is none')
        // With the keyboard alone: the title of the question has the focus, and the first button comes next.
        assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H2'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'access-yes'); await page.keyboard.press('Enter'); await says(page, '#access', /It works/)
        await setToken(page, OTHER); await PAGES.settings.open(page); await PAGES.settings.give(page, file); await page.waitForSelector('#unlock-phrase', { timeout: WAIT }); await page.keyboard.type(phrase); await page.keyboard.press('Enter'); await page.waitForSelector('#access-yes', { timeout: WAIT }); await look(page, `access-question-two-${at}`)
        await PAGES.settings.open(page); await look(page, `access-settings-${at}`)
    })
})
