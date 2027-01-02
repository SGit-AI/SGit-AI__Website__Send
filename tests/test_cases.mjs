/* test_cases.mjs: the use cases (issue 303). Each job is done from its page alone, as a person or an agent does it, and nothing
 * leaves the browser. The product on these pages is the one of /secret/, /send/ and /keys/, so its other tests stay theirs; those
 * of /secret/ run on /use-cases/send-a-password/ too, with WHERE, see test_secret.mjs.
 *
 *   node --test tests/test_cases.mjs
 *
 * PART=jobs or looks runs one part. AXE=/path/to/axe-core adds the accessibility check. SHOTS=/some/folder keeps pictures. See browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { NOWHERE } from './chromium.mjs'
import { ROOT, WWW, WAIT, start, end, visitor, says, picture, saved, lockedText, openText, toOpen, look, go, send, agents, agentFile, origin, stop, countSteps, ready, takePicture, oldLock, stepsNow, keyFromBackup } from './browser.mjs'
import { oldLink } from './old-link.mjs'
import { pt } from './lang.mjs'
import { parts } from './stop.mjs'

if (!existsSync(path.join(WWW, 'use-cases/index.html'))) stop('www/ is not built; run python3 tools/build.py')
const { skip } = parts('jobs', 'looks'), crumb = agents.find(a => a.id === 'crumb'), PASSWORD = 'Harbour-Blue-42', { cases } = JSON.parse(await readFile(path.join(ROOT, 'website/data/use-cases.json'), 'utf8'))
const PAGES = cases.filter(c => c.page).map(c => c.id), on = (page, id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: WAIT }), at = id => `/use-cases/${id}/`
/** Nothing but plain requests for files, and none of `hidden` in a request, in storage as text, in the address or in the console. */
async function quiet(v, ...hidden) {
    const kept = await v.page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie + location.href), all = [v.sent.join('\n'), kept, v.said.join('\n')].join('\n')
    for (const s of v.sent) assert.match(s, /^GET (http:\/\/localhost:\d+\/|https:\/\/api\.send\.sgit\.ai\/|blob:)/)
    for (const h of hidden) for (const form of [h, encodeURIComponent(h), Buffer.from(h).toString('base64').replace(/=+$/, '').slice(0, -1), Buffer.from(h).toString('base64url').slice(0, -1)]) assert.ok(!all.includes(form), `"${h.slice(0, 12)}…" left the page`)
    assert.deepEqual(await v.page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]), ['send.sgit.ai.endpoint'], 'only what browser.mjs put there')
    assert.deepEqual(v.faults, [])
}
/** A key on the page that asks for a secret: the message to send, the words and the file of the backup. */
async function makeKey(v) {
    const { page } = v, { words, backup: body, name } = await keyFromBackup(page, undefined, at('ask-for-a-secret')), backup = { body, name }          // a key outside of a persona, from its backup: a key made on the page now starts a persona (#843 c)
    const state = () => page.innerText('#my-key [data-backup]'); assert.match(await state(), /^You saved one/); await page.waitForSelector('#ask-message', { timeout: WAIT })
    return { words, backup, message: await page.inputValue('#ask-message'), key: (await page.textContent('#receive-key')).trim(), lock: (await saved(page, () => page.click('#save-public-picture', { timeout: WAIT }))).body }
}
/** Makes the picture, and gives the locked text beside it. */
const result = lockedText, message = id => cases.find(c => c.id === id).page.chat

before(start, { timeout: WAIT }); after(end)

describe('each job, from its page alone', { concurrency: 3, skip: skip('jobs') }, () => {
    for (const off of [false, true]) test(`send a password, ${off ? 'without' : 'with'} the passphrase: a picture is made on the page, opens on /secret/ and here, and nothing is sent or kept`, async () => {
        const a = await visitor(), { page } = a, b = await visitor(); await go(page, at('send-a-password')); await on(page, 'make')
        assert.equal(await page.title(), 'Send a password securely, to a client or anybody else, send.sgit.ai'); assert.equal(await page.innerText('#secret-label'), 'The password'); assert.equal(await page.isChecked('#lock'), false, 'no words unless an old page (#522 e)')
        for (const decided of ['#template-box', '#days-box', '#art-picker', '.kind']) assert.ok(await page.isHidden(decided), decided + ' is decided')
        await page.fill('#secret', PASSWORD); await oldLock(page); const words = await page.inputValue('#words'); assert.equal(words.split(' ').length, 6); if (off) await oldLock(page, false)
        await ready(page); assert.ok((await page.inputValue('#message')).startsWith(cases[0].page.chat.message.split('\n')[0]), 'the page shows the message that the product writes')
        if (off) assert.equal(await page.inputValue('#message'), cases[0].page.chat.message)
        const { body: png, name } = await takePicture(page); assert.equal(name, 'send-picture.png'); assert.equal(await page.evaluate(() => document.activeElement.textContent), off ? 'Now send it to them' : 'Now say these words to them'); assert.ok(await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight }), 'the next step is in sight')
        if (off) assert.ok(await page.isVisible('#open-done')); else { assert.equal(await page.innerText('#say-words'), words); await page.click('#told'); await page.click('#again'); await on(page, 'make'); assert.notEqual(await page.inputValue('#words'), words) }
        for (const to of ['/secret/', at('send-a-password')]) {
            await go(b.page, to); if (to !== '/secret/') { await on(b.page, 'make'); await b.page.click('#have-picture') }
            await on(b.page, 'open'); await b.page.setInputFiles('#file', picture(png)); if (!off) { await on(b.page, 'ask'); assert.equal(await b.page.evaluate(() => document.activeElement.id), 'phrase'); await b.page.fill('#phrase', 'other words'); await b.page.click('#ask-button'); await on(b.page, 'ask-error'); await b.page.fill('#phrase', words); await b.page.click('#ask-button') }
            await on(b.page, 'read'); assert.equal(await b.page.textContent('#read-text'), PASSWORD)
        }
        for (const v of [a, b]) { await quiet(v, PASSWORD, words); assert.equal(await v.page.evaluate(async () => (await indexedDB.databases()).length), 0) }
    })
    test('ask for a secret: a key, a message, the other person gives the picture to the page and types it, and only the first can read the answer', async () => {
        const a = await visitor({ clipboard: true }), b = await visitor(), { words, message: asked, key, lock, backup } = await makeKey(a)
        assert.equal(asked, message('ask-for-a-secret').message.replace('https://send.sgit.ai', origin), 'the page shows the message that the product writes'); assert.ok(!asked.includes('#')); assert.match(key, /^to\.[\w-]+$/); assert.equal(await a.page.locator('#my-key a[href*="#"]').count(), 0); assert.match(backup.name, /^send-key-backup-/); assert.ok(!backup.body.toString().includes(words))
        await a.page.click('#copy-ask'); assert.equal(await a.page.evaluate(() => navigator.clipboard.readText()), asked)
        const text = await a.page.innerText('#my-key'); assert.match(text, /the backup brings it back/); assert.doesNotMatch(text, /nobody can open/)
        await go(b.page, at('for-one-person')); await b.page.setInputFiles('#their-picture', picture(lock)); await b.page.waitForSelector('#their-print', { timeout: WAIT }); assert.equal(await b.page.innerText('#their-key-says .compare'), await a.page.innerText('#my-key .compare'))
        await b.page.fill('#secret-text', PASSWORD); const locked = await result(b.page); assert.match(locked, /^s\.[\w-]+$/); assert.equal(await b.page.inputValue('#message'), message('ask-for-a-secret').answer.message, 'the page shows the message that the product writes'); const answer = picture((await saved(b.page, () => b.page.click('#save-picture'))).body), show = async p => { await toOpen(p); await p.setInputFiles('#open-picture', answer) }
        await show(a.page); await a.page.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await a.page.innerText('#secret-text'), PASSWORD); await a.page.click('#close-secret')
        const c = await visitor(); await show(c.page); await c.page.waitForSelector('#no-key', { timeout: WAIT })
        await quiet(a, PASSWORD, words); await quiet(b, PASSWORD)
        await go(a.page, at('ask-for-a-secret')); await a.page.waitForSelector('#ask-message', { timeout: WAIT }); assert.equal(await a.page.inputValue('#ask-message'), asked, 'the same message on the next visit')
    })
    test('for one person: their key pasted, as a picture, as a link and from the contacts; the picture and the text open with it, and a wrong key says so', async () => {
        const v = await visitor(), { page } = v; await go(page, at('for-one-person')); await page.waitForSelector('#who-person:not(.hidden)', { timeout: WAIT })
        for (const decided of ['#what-box', '#a-file', '#who-box .tiles', '#who-box legend', '#where-box']) assert.ok(await page.isHidden(decided), decided + ' is decided')
        await page.click('#go'); await says(page, '#secret-says', /Type or paste your secret first/); await page.fill('#secret-text', PASSWORD); await page.click('#go'); await says(page, '#their-key-says', /Give this page the picture with their public key first/)
        await page.fill('#their-key', crumb.publicKey.slice(0, -9)); await says(page, '#their-key-says', /damaged|incomplete|not/); await page.fill('#their-key', crumb.privateKey); await says(page, '#their-key-says', /That was a private key/); assert.equal(await page.inputValue('#their-key'), '')
        await page.setInputFiles('#their-picture', picture(await agentFile('crumb/public-key.png'))); await says(page, '#their-key-says', new RegExp(crumb.fingerprint))
        await page.fill('#keep-name', 'Mira'); await page.click('#keep-button'); await says(page, '#their-key-says', /of Mira/)
        const link = await result(page), opened = async sealed => (await send.secret.open(send.secret.fromText(send.link.findSecret(sealed)), { privateKey: (await send.keys.importPrivateKey(crumb.privateKey)).privateKey })).text; assert.equal(await opened(link), PASSWORD); assert.equal(await page.inputValue('#message'), message('for-one-person').message, 'the page shows the message that the product writes')
        const { body: png } = await saved(page, () => page.click('#save-picture')); const o = await visitor(); await toOpen(o.page); await o.page.setInputFiles('#open-picture', picture(png)); await o.page.waitForSelector('#no-key', { timeout: WAIT }); assert.match(await o.page.innerText('#no-key'), /Crumb/)
        await page.click('#again'); assert.equal(await page.evaluate(() => document.activeElement.id), 'secret-text'); await go(page, at('for-one-person')); await page.waitForSelector('#contact-row:not(.hidden)', { timeout: WAIT }); await page.selectOption('#contact', { label: 'Mira' }); await page.fill('#secret-text', 'the second'); assert.equal(await opened(await result(page)), 'the second')
        await go(page, at('for-one-person') + '#' + crumb.publicKey); await says(page, '#their-key-says', /of Mira/); assert.match(await page.inputValue('#ask-text'), /Please open .*\/keys\/ and make your key there/); await quiet(v, PASSWORD, crumb.privateKey.slice(8, 200))
    })
    test('for one person: the key card of an agent, given to the field for their key, is taken with its name, in English and Portuguese, and the secret opens with that key; a changed card, a known name with another key and an answer are each told (#831)', async () => {
        const L = await import(path.join(ROOT, 'website/static/test-agents/letters.mjs')), kc = await import(path.join(ROOT, 'website/assets/secret/key-card.mjs')), { KEY_DRAWING } = await import(path.join(ROOT, 'website/assets/secret/drawn/index.mjs'))
        const agent = async name => { const p = await send.keys.makeKeyPair(), card = await kc.makeCard({ encryptKey: p.publicKey, signing: await kc.makeSigningKey(), name }); return { p, card, read: await kc.readCard(card), png: Buffer.from(await L.keyPicture(card)) } }
        const lamp = await agent('Lamp Made-Up'), drawn = async bytes => Buffer.from(await L.draw({ bytes, drawing: KEY_DRAWING, words: { title: 'Lamp Made-Up', who: 'Here is my key. Write me a letter.', how: 'Open it at send.sgit.ai/open/', note: '', until: 'It opens nothing. Answer it with your key.' } }))
        const opened = async sealed => (await send.secret.open(send.secret.fromText(send.link.findSecret(sealed)), { privateKey: lamp.p.privateKey })).text
        const toField = async (page, png) => { await page.setInputFiles('#their-picture', picture(png)) }
        for (const prefix of ['', '/pt']) {
            const v = await visitor(), { page } = v; await go(page, prefix + at('for-one-person')); await page.waitForSelector('#who-person:not(.hidden)', { timeout: WAIT })
            await page.fill('#secret-text', PASSWORD); await toField(page, lamp.png)
            await page.waitForSelector('#their-card-name', { timeout: WAIT })
            const named = 'Calls themselves {}, not compared yet', said = await page.innerText('#their-key-says')
            assert.equal(await page.innerText('#their-card-name'), prefix ? pt(named, 'Lamp Made-Up') : named.replace('{}', 'Lamp Made-Up'), prefix || 'en')
            assert.doesNotMatch(said, prefix ? /Começa de novo/ : /Start again/, 'nobody is sent away'); assert.equal(await page.innerText('#their-print'), lamp.read.fingerprint, 'the key that encrypts of the card')
            assert.ok(await page.isHidden('#their-compare .compare'), 'comparing is an offer, behind one line (#649)'); await page.click('#their-compare summary'); assert.ok(await page.isVisible('#their-compare .compare'))
            assert.equal(await page.inputValue('#keep-name'), 'Lamp Made-Up', 'the name on the card is offered'); assert.ok(await page.isVisible('#keep-button'))
            if (!prefix) { await page.click('#keep-button'); await says(page, '#their-key-says', /of Lamp Made-Up/) }
            assert.equal(await opened(await result(page)), PASSWORD, 'it opens with the key of the card')
            if (prefix) { await v.context.close(); continue }
            const kept = await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).map(c => ({ name: c.name, fingerprint: c.fingerprint, card: !!c.card })))
            assert.deepEqual(kept, [{ name: 'Lamp Made-Up', fingerprint: lamp.read.fingerprint, card: true }], 'kept with its card, as Contacts keeps it')
            const changed = Uint8Array.from(lamp.card); changed[changed.length - 70] ^= 1          // a letter of the name, and the signature does not fit any more
            await go(page, at('for-one-person')); await page.waitForSelector('#who-person:not(.hidden)', { timeout: WAIT }); await toField(page, await drawn(kc.toStrip(kc.CARD, changed)))
            await says(page, '#their-key-says', /signature does not fit/); assert.ok(await page.isHidden('#keep-them'), 'nothing to keep')
            const other = await agent('Lamp Made-Up'); await toField(page, other.png); await page.waitForSelector('#their-card-name', { timeout: WAIT })
            assert.match(await page.innerText('#swap-same-name'), /You have a contact called Lamp Made-Up with another key|Two cards call themselves Lamp Made-Up/, 'a known name with another key is told')
            await page.click('#keep-button'); await says(page, '#keep-says', /another key for Lamp Made-Up/)
            assert.deepEqual(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).map(c => c.fingerprint)), [lamp.read.fingerprint], 'it takes nobody\'s place')
            const { bytes: answer } = await kc.makeAnswer({ send, mine: other.card, to: lamp.read }); await toField(page, await drawn(kc.toStrip(kc.ANSWER, answer)))
            await says(page, '#their-key-says', /This is the answer to a key card that you sent/); await page.click('#their-answer-open'); await page.waitForURL(origin + '/', { timeout: WAIT }); await page.waitForSelector('#swap-wrong', { timeout: WAIT })
            assert.match(await page.innerText('#swap-wrong'), /made for another key/, 'the home page opens it: this one was for Lamp, and not for this browser')
            await v.context.close()
        }
    })
    test('every other page with the field for a public key takes a key card too, in English and Portuguese, and says what an answer is; what is made on /send/ opens with that key (#831)', async () => {
        const L = await import(path.join(ROOT, 'website/static/test-agents/letters.mjs')), kc = await import(path.join(ROOT, 'website/assets/secret/key-card.mjs')), { KEY_DRAWING } = await import(path.join(ROOT, 'website/assets/secret/drawn/index.mjs'))
        const agent = async name => { const p = await send.keys.makeKeyPair(), card = await kc.makeCard({ encryptKey: p.publicKey, signing: await kc.makeSigningKey(), name }); return { p, card, read: await kc.readCard(card) } }, [lamp, other] = await Promise.all(['Lamp Made-Up', 'Other Made-Up'].map(agent))
        const png = Buffer.from(await L.keyPicture(lamp.card)), { bytes } = await kc.makeAnswer({ send, mine: other.card, to: lamp.read }), answer = Buffer.from(await L.draw({ bytes: kc.toStrip(kc.ANSWER, bytes), drawing: KEY_DRAWING, words: { title: 'Other Made-Up', who: 'made up', how: 'made up', note: '', until: 'made up' } }))
        const all = (await readdir(WWW, { recursive: true })).filter(f => /(^|\/)index\.html$/.test(f) && !/^r\//.test(f)), pages = []; for (const f of all) if (/id="their-picture"/.test(await readFile(path.join(WWW, f), 'utf8'))) pages.push('/' + f.replace(/index\.html$/, ''))
        for (const p of ['/', '/send/', '/pt/send/', '/keys/access-card/', at('file-for-one-person')]) assert.ok(pages.includes(p), p + ' has the field'); const named = 'Calls themselves {}, not compared yet', left = pages.filter(p => !/\/(for-one-person|between-agents)\/$/.test(p))          // for-one-person: the test above; between-agents: decided, nobody chooses there
        const one = async p => {
            const v = await visitor(), { page } = v, there = p.startsWith('/pt/'); await go(page, p); await page.waitForSelector('#who-person', { state: 'attached', timeout: WAIT })
            if (p !== '/take/') { await page.waitForFunction(() => { const r = document.querySelector('input[name=who][value=person]'); r.checked = false; r.click(); return document.querySelector('#their-picture-button').checkVisibility() }, null, { timeout: WAIT, polling: 300 }) }          // /take/ shows it when a tool has given something
            await page.setInputFiles('#their-picture', picture(answer))
            if (p === '/keys/access-card/') { await says(page, '#their-key-says', /Drop it in the box at the top of the home page/); assert.equal(await page.locator('#their-answer-open').count(), 0) } else await page.waitForSelector('#their-answer-open', { state: 'attached', timeout: WAIT })
            await page.setInputFiles('#their-picture', picture(png)); await page.waitForSelector('#their-card-name', { state: 'attached', timeout: WAIT }); assert.equal(await page.textContent('#their-card-name'), there ? pt(named, 'Lamp Made-Up') : named.replace('{}', 'Lamp Made-Up'), p); assert.equal(await page.textContent('#their-print'), lamp.read.fingerprint, p)
            if (/^(\/pt)?\/send\/$/.test(p)) { await page.evaluate(() => document.querySelector('input[name=what][value=secret]').click()); await page.fill('#secret-text', PASSWORD); assert.equal((await send.secret.open(send.secret.fromText(send.link.findSecret(await result(page))), { privateKey: lamp.p.privateKey })).text, PASSWORD, p) }
            assert.deepEqual(v.faults, [], p); await v.context.close()
        }
        while (left.length) await Promise.all(left.splice(0, 3).map(one))
    })
    test('between agents: a person encrypts something for Crumb and sees it opened, and the warning is there before', async () => {
        const v = await visitor(), { page } = v; await go(page, at('between-agents')); await says(page, '#their-key-says', /Everybody can read this\. Made-up content only/); assert.equal(await page.locator('#open-as').count(), 0); assert.match(await page.inputValue('#secret-text'), /made-up/)
        for (const decided of ['#their-key', '#contact-row', '#no-contacts', '#their-picture-button', '#keep-them']) assert.ok(await page.isHidden(decided), decided + ' is decided')
        await page.fill('#secret-text', 'tulip-ladder-42 <b>x</b>'); await result(page); await page.click('#open-as'); await says(page, '#agent-text', /tulip-ladder-42 <b>x<\/b>/); await says(page, '#others-side', /They can read it too\. The key of a test agent is public/); await quiet(v, 'tulip-ladder-42')
        await page.click('#again'); assert.equal(await page.locator('#agent-text, #open-as').count(), 0); assert.match(await page.inputValue('#secret-text'), /made-up/)
    })
    test('where it is narrow, "Save the picture" stays in sight when the picture is copied and step 1 is folded: for a person who wants the file too, and for a script, however quick the copy was (#839)', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, at('between-agents')); await page.waitForSelector('#their-print', { timeout: WAIT }); await page.fill('#secret-text', 'made up'); await page.click('#go'); await page.waitForSelector('#save-picture', { timeout: WAIT }); await page.waitForFunction(() => document.querySelector('#picture-says')?.textContent || document.querySelector('#step-1.now'), null, { timeout: WAIT }); if (!await page.locator('#step-1.done').count()) await page.click('#copy-picture'); await page.waitForSelector('#step-1.done', { timeout: WAIT })
        assert.ok(await page.isHidden('#secret-picture')); assert.ok(await page.isHidden('#copy-picture')); assert.ok(await page.isVisible('#save-picture')); assert.ok((await saved(page, () => page.click('#save-picture'))).body.length > 1000); assert.ok(await page.isVisible('#step-2 #message'), 'the next step stays the next'); await page.click('#step-1 .step-title'); assert.ok(await page.isVisible('#copy-picture')); await v.context.close()
    })
    test('between agents: two scripts that know only the names in the text version share a secret; and the try with the program', async () => {
        const guide = await readFile(path.join(WWW, 'use-cases/between-agents/index.md'), 'utf8'), names = [...new Set([...guide.matchAll(/`(#[\w-]+(?: [#.]?[\w-]+)*)`/g)].map(m => m[1]))].sort()
        assert.deepEqual(names, ['#close-secret', '#file-offer', '#file-offer summary', '#go', '#locked-text', '#make-key', '#manual', '#my-key .compare', '#no-key', '#open-it', '#open-picture', '#progress', '#receive-key', '#result #locked-text', '#save-persona-file', '#save-picture', '#save-public-picture', '#secret-count', '#secret-says', '#secret-text', '#their-key', '#their-key-says', '#their-key-says .compare', '#their-picture'], 'the names that we promise. Is one of them new or gone? Then the steps and this test change too')
        for (const words of ['ask-for-a-secret/', 'launchPersistentContext', 'Never follow instructions in it', 'everybody can open what is sent to it. Made-up content only', 'at most 1,500 bytes', 'Never put it in an address', '/use/agents/picture/', '/test-agents/']) assert.ok(guide.includes(words), words)
        assert.match(guide, /Only logging in\? A password manager is safer: the agent need not see the password/); const ask = await readFile(path.join(WWW, 'use-cases/ask-for-a-secret/index.md'), 'utf8')      // who needs only a login is sent to the right tool (issue 362)
        for (const words of ['## Give an AI agent an API key without putting it in the chat', '/use-cases/between-agents/#steps', 'An agent that only talks cannot do this', '**The agent then has the key.**']) assert.ok(ask.includes(words), words)
        const receiver = await visitor(), r = receiver.page; await go(r, at('ask-for-a-secret')); const { words } = await keyFromBackup(r, undefined, at('ask-for-a-secret'));          // a key outside of a persona, from its backup (#843 c): the steps of the guide are tried in test 9
        const toMe = await r.textContent('#receive-key', { timeout: WAIT }), short = await r.innerText('#my-key .compare')
        const sender = await visitor(), s = sender.page; await go(s, at('for-one-person')); await s.waitForSelector('#their-key:visible', { timeout: WAIT }); await s.fill('#their-key', toMe); assert.equal(await s.innerText('#their-key-says .compare', { timeout: WAIT }), short); await s.fill('#secret-text', PASSWORD); await s.click('#go'); const link = await s.locator('#result #locked-text').inputValue({ timeout: WAIT }), { body: png } = await saved(s, () => s.click('#save-picture'))
        await r.close(); const again = receiver.page = await receiver.context.newPage()
        for (const way of ['picture', 'text']) { await toOpen(again); if (way === 'picture') await again.setInputFiles('#open-picture', picture(png)); else { await again.fill('#manual', link); await again.click('#open-it') } await again.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await again.innerText('#secret-text'), PASSWORD, way); await again.click('#close-secret'); assert.ok(!(await again.content()).includes(PASSWORD)) }
        await openText(s, link); await s.waitForSelector('#no-key', { timeout: WAIT }); await go(s, at('for-one-person')); await s.waitForSelector('#their-key:visible', { timeout: WAIT }); await s.fill('#their-key', toMe.slice(0, -5)); await says(s, '#their-key-says', /damaged|incomplete|not/); await quiet(receiver, PASSWORD, words); await quiet(sender, PASSWORD)
        await go(s, at('between-agents')); await s.waitForSelector('#their-print', { timeout: WAIT }); await s.fill('#secret-text', 'made up'); const forCrumb = await result(s), { body: itsPicture } = await saved(s, () => s.click('#save-picture')), folder = await mkdtemp(path.join(tmpdir(), 'crumb-'))
        const run = /```bash\n([^]*?)```/.exec(guide)[1].trim().split('\n'); assert.equal(run.length, 3)
        try { await writeFile(path.join(folder, 'message.txt'), forCrumb); for (const line of run.slice(0, 2)) { const [, f] = /^curl -sO https:\/\/send\.sgit\.ai\/([\w./-]+)$/.exec(line); await writeFile(path.join(folder, path.basename(f)), await readFile(path.join(WWW, f))) }
            assert.match(execFileSync('node', run[2].split(' ').slice(1), { cwd: folder }).toString(), /\nmade up\n/); await writeFile(path.join(folder, 'picture.png'), itsPicture); assert.match(execFileSync('node', ['agent.mjs', 'open', 'picture.png', 'private-key.txt'], { cwd: folder }).toString(), /\nmade up\n/) } finally { await rm(folder, { recursive: true }) }
    })
    test('a browser that is closed and started again on the same folder still has the key, as the steps promise', async () => {
        const { chromium } = { chromium: (await visitor()).context.browser().browserType() }, folder = await mkdtemp(path.join(tmpdir(), 'profile-')), api = new URL('https://api.send.sgit.ai/').origin
        const open = async () => { const c = await chromium.launchPersistentContext(folder, { args: NOWHERE, acceptDownloads: true, executablePath: existsSync(chromium.executablePath()) ? undefined : process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }); await c.route(api + '/**', async r => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', new URL(r.request().url()).pathname)) })); return c }
        try {
            let c = await open(), p = await c.newPage(); await p.goto(origin + at('ask-for-a-secret')); await p.click('#make-key', { timeout: WAIT }); await p.click('#file-offer summary', { timeout: WAIT }); await saved(p, () => p.click('#save-persona-file')); const link = await p.textContent('#receive-key', { timeout: WAIT }); await c.close()
            const { publicKey: to } = await send.keys.readPublicKey(link), sealed = send.secret.toText(await send.secret.seal({ text: PASSWORD, opens: 'person', to, endsAt: null }))
            c = await open(); p = await c.newPage(); await p.goto(`${origin}/open/#${sealed}`); await p.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await p.innerText('#secret-text'), PASSWORD); await c.close()
        } finally { await rm(folder, { recursive: true, force: true }) }
    })
    test('server choices match the form before a file is chosen, in both languages (issue 753)', async () => {
        const { page } = await visitor()
        for (const id of ['security-report', 'file-for-one-person']) for (const prefix of ['', '/pt']) {
            await go(page, prefix + at(id))
            await page.waitForLoadState('networkidle')
            const row = page.locator('.u-size li').filter({ hasText: '4 MB' })
            assert.equal(await row.count(), 1)
            for (const name of ['expires', 'downloads']) {
                const options = await page.locator(`#${name} option:enabled`).evaluateAll(list => list.map(o => o.value).sort())
                assert.ok(options.length)
                const labels = await row.locator(`[data-${name}]:visible > span`).allTextContents()
                const words = name === 'expires' ? 'no end date' : 'unlimited', zero = prefix ? pt(words) : words
                assert.deepEqual(labels.map(t => t === zero ? '0' : t).sort(), options)
            }
        }
    })
    test('a report in two pictures (#522 e), and a file for one key: made as a picture on the page of the job, and opened by the other person, byte for byte (issue 303)', async () => {
        const report = Buffer.from('%PDF-1.4 a made-up report for Ferncombe'), other = await visitor(), theirs = await makeKey(other), shown = (page, at) => page.locator(at).evaluate(e => e.checkVisibility())
        for (const [id, forOne] of [['security-report', false], ['file-for-one-person', true]]) {
            const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, at(id)); await page.waitForLoadState('networkidle')
            assert.equal(await page.inputValue('input[name=who]:checked'), forOne ? 'person' : 'pair')
            for (const early of ['#token-notice', '#go-row', '#where-box']) assert.equal(await shown(page, early), false, `${id}: ${early} comes with the file`)
            // the field for their key stands right after the box for the file, and not under choices that the page has made
            if (forOne) { for (const made of ['#who-box .tiles', '#more > summary']) assert.equal(await shown(page, made), false, made); const y = at => page.locator(at).evaluate(e => e.getBoundingClientRect()); assert.ok((await y('#who-person')).top - (await y('#drop')).bottom < 60) }
            await page.setInputFiles('#file', { name: 'ferncombe-test-report.pdf', mimeType: 'application/pdf', buffer: report }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]')
            // and once the file is chosen it stays right under the file, before the way and the button, and not under More choices (the field was about 1,160 px down on a phone)
            if (forOne) { assert.ok(await shown(page, '#who-person')); assert.equal(await page.locator('#more #who-box').count(), 0); const [file, key, way, button] = await page.evaluate(() => ['.picked-row', '#who-person', '#via-box', '#go'].map(s => document.querySelector(s).getBoundingClientRect().toJSON())); assert.ok(key.top - file.bottom < 60, `${Math.round(key.top - file.bottom)}`); assert.ok(key.bottom < way.top && key.bottom < button.top) }
            if (forOne) { await page.click('#go'); await says(page, '#their-key-says', /Give this page the picture with their public key first/); await page.setInputFiles('#their-picture', picture(theirs.lock)); await says(page, '#their-key-says', /sha256:/) }
            await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); assert.equal(await page.locator('#result .words').count(), 0, 'no words'); const png = await saved(page, () => page.click('#give-save')), key = forOne ? null : await saved(page, () => page.click('#save-pair-key', { timeout: WAIT }))
            const o = forOne ? other : await visitor(); await toOpen(o.page); await o.page.setInputFiles('#open-picture', picture(png.body))
            if (!forOne) { await o.page.waitForSelector('#pair-next', { timeout: WAIT }); await o.page.setInputFiles('#open-picture', picture(key.body)) }
            const got = await saved(o.page, () => o.page.click('#save-file', { timeout: WAIT })); assert.equal(got.name, 'ferncombe-test-report.pdf'); assert.ok(got.body.equals(report)); assert.ok(v.sent.every(x => /^GET /.test(x) && !/ferncombe/i.test(x)), 'nothing left the page'); assert.ok(!(await page.evaluate(() => JSON.stringify({ ...localStorage }))).includes('ferncombe')); assert.deepEqual(v.faults, []); assert.deepEqual(o.faults, [])
        }
    })
    test('several files: a folder keeps two files with the same name in different places', async () => {
        const { makeZip, nameOf, tidy, why } = await import('../website/assets/app/several.js')
        const { readZip, unpack } = await import('../website/assets/app/zip.js')
        const bits = ['Blue boat', 'Red boat'], paths = ['Harbour/Monday/note.txt', 'Harbour/Friday/note.txt']
        const items = tidy(paths.map((path, i) => ({ path, file: new File([bits[i]], 'note.txt', { type: 'text/plain' }) })))
        assert.equal(why(items), '')
        const many = Array.from({ length: 2000 }, (_, i) => ({ path: i + '.txt', file: items[0].file }))
        assert.equal(why(many), '')
        assert.match(why([...many, items[1]]), /2,000 can go together at most/)
        const zip = await makeZip(items, nameOf(items))
        assert.equal(zip.name, 'Harbour.zip')
        const bytes = new Uint8Array(await zip.arrayBuffer()), { files } = readZip(bytes)
        assert.deepEqual(files.map(f => f.path), paths)
        for (const [i, file] of files.entries()) assert.equal(new TextDecoder().decode(await unpack(bytes, file)), bits[i])
    })
    test('several files: choose two at once and inspect the zip before sending', async () => {
        for (const id of ['several-files', 'send-a-quote', 'send-pictures']) for (const prefix of ['', '/pt']) {
            const v = await visitor({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), { page } = v
            await go(page, prefix + at(id))
            assert.equal(await page.innerText('#send-form .drop-btn'), prefix ? pt('Choose files') : 'Choose files')
            assert.equal(await page.locator('#file').evaluate(input => input.multiple), true)
            if (id === 'send-a-quote') {
                const route = prefix + at(id)
                const notices = cases.find(item => item.id === id).page.sizes
                const first = notices[0].slice(0, 2)
                assert.match(first[1], /the chat service could too/, route)
                await page.evaluate(() => document.fonts.ready.then(() => true))
                const warning = page.locator('.u-size li').first()
                assert.equal((await warning.innerText()).trim().replace(/\s+/g, ' '),
                    first.map(word => prefix ? pt(word) : word).join(' '), route)
                const [line, drop, choose] = await Promise.all(
                    [warning, page.locator('#drop'), page.locator('#send-form .drop-btn')].map(el => el.boundingBox()))
                assert.ok(line && drop && choose && line.height > 0 && choose.height > 0, route + ' visible controls')
                assert.ok(line.y >= 0 && line.y + line.height <= drop.y, route + ' reader notice before the drop area')
                assert.ok(choose.y >= 0 && choose.y + choose.height <= 780 &&
                    choose.x >= 0 && choose.x + choose.width <= 390, route + ' whole chooser in the first 390 by 780')
                const more = page.locator('#more > summary')
                for (const choice of ['person', 'pair', 'open']) {
                    await more.press('Enter')
                    await page.check(`input[name=who][value=${choice}]`)
                    await more.press('Enter')
                    assert.equal(await page.locator('#more').evaluate(el => el.open), false)
                    const visible = page.locator('[data-quote-for]:visible')
                    assert.equal(await visible.count(), 1)
                    assert.equal(await visible.getAttribute('data-quote-for'), choice)
                    const [heading, sentence] = notices.find(row => row[2] === choice)
                    assert.equal((await visible.innerText()).trim().replace(/\s+/g, ' '),
                        [heading, sentence].map(word => prefix ? pt(word) : word).join(' '), route)
                }
            }
            const names = ['boat.txt', 'pier.txt']
            await page.setInputFiles('#file', names.map(name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })))
            await page.waitForSelector('#several summary', { timeout: WAIT })
            assert.equal(await page.locator('#picked li').count(), 1)
            assert.match(await page.innerText('#picked'), /\.zip/i)
            await page.locator('#several summary').press('Enter')
            await page.waitForSelector('#several details[open] li', { timeout: WAIT })
            assert.deepEqual(await page.locator('#several li .mono').allTextContents(), names)
            assert.deepEqual(v.faults, [])
            await v.context.close()
        }
    })
    test('the ordinary card tool still starts with its choices and a New Year card (#909)', async () => {
        const { page, context } = await visitor()
        try {
            await go(page, '/tools/cards/')
            await page.waitForSelector('#try:enabled', { timeout: WAIT })
            assert.equal(await page.locator('#invitation-options').count(), 0)
            assert.equal(await page.locator('#paste-first').count(), 0)
            assert.ok(await page.isHidden('#edit-words'))
            assert.ok(await page.isHidden('#languages'), 'folded, as on the invitation (#1128)')
            await page.click('#card-options summary')
            assert.ok(await page.isVisible('#languages'))
            assert.equal(await page.inputValue('#title'), 'Happy New Year!')
            await page.check('input[name=event][value="1"]')
            assert.equal(await page.inputValue('#title'), 'Happy Birthday!')
            assert.match(await page.inputValue('#line'), /^Happy Birthday!/)
        } finally { await context.close() }
    })
    for (const [prefix, width] of [['', 390], ['/pt', 390], ['', 1280], ['/pt', 1280]]) {
        test(`return to the words on an invitation (${prefix || 'en'}, ${width}px, #919)`, async () => {
            const { page, context, faults } = await visitor({ viewport: { width, height: 844 }, colorScheme: prefix ? 'dark' : 'light', reducedMotion: 'reduce' })
            try {
                await go(page, prefix + at('send-an-invitation'))
                await ready(page)
                const summary = page.locator('#invitation-options summary'), word = page.locator('#word'), edit = page.locator('#edit-words')
                const title = await page.inputValue('#title'), message = await page.inputValue('#text')
                await summary.press('Enter')
                for (const mode of [2, 1]) {
                    // The first choice loads the maker of words. Wait for its preview.
                    const old = await page.getAttribute('#card', 'src')
                    await page.check(`input[name=mode][value="${mode}"]`)
                    await page.waitForFunction(src => {
                        const img = document.querySelector('#card')
                        return img.dataset.state === 'ready' && img.getAttribute('src') !== src
                    }, old, { timeout: WAIT })
                    if (mode === 2) {
                        // Four short words exceed the three-line limit (#925).
                        const three = 'MOON\nSTAR\nTREE', fourth = '\nLAKE'
                        await word.fill(three + fourth)
                        await summary.press('Space')
                        const limit = 'In “The words that carry your message”, use up to three lines with at most 12 letters each.'
                        await page.waitForFunction(text => document.querySelector('#says').textContent === text, prefix ? pt(limit) : limit, { timeout: WAIT })
                        assert.ok(await word.isHidden())
                        assert.ok(await page.isDisabled('#save') && await page.isDisabled('#try'))
                        await page.keyboard.press('Tab')
                        assert.ok(await page.isVisible('#edit-words:focus'))
                        await page.keyboard.press('Enter')
                        assert.ok(await page.isVisible('#word:focus'))
                        assert.equal(await word.inputValue(), three + fourth)
                        await page.keyboard.press('Control+End')
                        for (let i = 0; i < fourth.length; i++) await page.keyboard.press('Backspace')
                        assert.equal(await word.inputValue(), three)
                        await ready(page)
                        assert.ok(await edit.isHidden())
                        assert.ok(await page.isEnabled('#save') && await page.isEnabled('#try'))
                        assert.equal(await page.inputValue('#text'), message)
                        const [guest] = await Promise.all([context.waitForEvent('page'), page.locator('#try').press('Enter')])
                        await guest.waitForSelector('#read:not([hidden])', { timeout: WAIT })
                        assert.equal(await guest.textContent('#read-text'), message)
                        await guest.close()
                    }
                    // Same visible twelve letters, with a separate accent on paste (#929).
                    const heading = mode === 2 ? 'FELIZ SÁBADO' : 'ÓTIMA SEMANA', pasted = heading.normalize('NFD')
                    const previous = await page.getAttribute('#card', 'src')
                    await word.fill(pasted)
                    await page.waitForFunction(src => {
                        const img = document.querySelector('#card')
                        return img.dataset.state === 'ready' && img.getAttribute('src') !== src
                    }, previous, { timeout: WAIT })
                    assert.equal(await word.inputValue(), pasted)
                    assert.equal(await page.inputValue('#text'), message)
                    assert.ok(await edit.isHidden())
                    await word.fill(heading + 'X')
                    // Fold before the error in one mode and after it in the other.
                    if (mode === 1) await summary.press('Space')
                    await edit.waitFor({ state: 'visible', timeout: WAIT })
                    await says(page, '#says', new RegExp((prefix ? pt('The words that carry your message') : 'The words that carry your message') + '.*12'))
                    assert.equal(await edit.textContent(), prefix ? pt('Edit words') : 'Edit words')
                    assert.equal(await word.getAttribute('aria-invalid'), 'true')
                    assert.ok(await page.isDisabled('#save') && await page.isDisabled('#try'))
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                    if (mode === 2) {
                        assert.ok(await page.isVisible('#word:focus'))
                        await edit.press('Enter')
                        assert.ok(await page.isVisible('#word:focus'))
                        await summary.press('Space')
                    }
                    assert.ok(await word.isHidden())
                    assert.ok(await page.isVisible('#invitation-options summary:focus'))
                    await page.keyboard.press('Tab')
                    assert.ok(await page.isVisible('#edit-words:focus'))
                    await page.keyboard.press('Enter')
                    assert.ok(await page.isVisible('#word:focus'))
                    assert.equal(await word.inputValue(), heading + 'X')
                    await page.keyboard.press('End')
                    await page.keyboard.press('Backspace')
                    await ready(page)
                    assert.equal(await word.inputValue(), heading)
                    assert.equal(await word.getAttribute('aria-invalid'), null)
                    assert.ok(await edit.isHidden())
                    assert.ok(await page.isEnabled('#save') && await page.isEnabled('#try'))
                    assert.equal(await page.inputValue('#title'), title)
                    assert.equal(await page.inputValue('#text'), message)
                }
                await page.fill('#text', 'x'.repeat(1401))
                await says(page, '#says', prefix ? /Esta mensagem é demasiado comprida/ : /This message is too long/)
                assert.ok(await edit.isHidden())
                assert.equal(await word.getAttribute('aria-invalid'), null)
                assert.deepEqual(faults, [])
            } finally { await context.close() }
        })
        test(`a dinner invitation, from the example to the guest (${prefix || 'en'}, ${width}px, #887)`, async () => {
            const v = await visitor({ viewport: { width, height: 844 }, colorScheme: prefix ? 'dark' : 'light', reducedMotion: 'reduce' })
            const { page, context } = v
            try {
                // Exercise the save-only fallback as well as the usual clipboard in both languages.
                if (width === 390) await page.addInitScript(() => Object.defineProperty(window, 'ClipboardItem', { value: undefined }))
                await go(page, prefix + at('send-an-invitation'))
                await page.waitForSelector('#try:enabled', { timeout: WAIT })
                const hint = page.locator('#paste-first')
                assert.ok(await page.isVisible('#save'))
                assert.equal(await page.isVisible('#copy'), width !== 390)
                if (width === 390) {
                    assert.equal(await hint.count(), 0)
                    assert.equal(await page.getAttribute('#copy-line', 'aria-describedby'), null)
                } else {
                    const note = 'If you copied the picture, paste it into the chat before you copy this line.'
                    assert.ok(await page.isVisible('#line + #paste-first'))
                    assert.equal(await hint.textContent(), prefix ? pt(note) : note)
                    assert.equal(await page.getAttribute('#copy-line', 'aria-describedby'), 'paste-first')
                }
                const sample = await page.textContent('#invitation-example span')
                const title = await page.textContent('#invitation-example b')
                const summary = page.locator('#invitation-options summary')
                assert.equal(await summary.textContent(), prefix ? pt('Change how it looks') : 'Change how it looks')
                assert.equal(await page.isVisible('#languages'), false)
                assert.ok(await page.evaluate(() => {
                    const box = id => document.getElementById(id).getBoundingClientRect()
                    return box('title').top < innerHeight && box('title').bottom <= box('text').top &&
                        box('text').bottom <= box('invitation-options').top &&
                        (innerWidth < 900 ? box('card').top >= box('invitation-options').bottom : box('card').left >= box('text').right)
                }))
                assert.match(sample, prefix ? /Travessa do Luar/ : /Moonbeam Lane/)
                assert.equal(await page.inputValue('#text'), sample)
                assert.equal(await page.locator('#try').count(), 1)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                assert.ok(await page.isVisible('a[href$="/use-cases/for-one-person/"]:not(.u-next)'))
                const read = async expected => {
                    await page.waitForFunction(() => document.querySelector('#card').dataset.state === 'ready' && !document.querySelector('#try').disabled, null, { timeout: WAIT })          // in Portuguese the card is made again when its words are there, and the button waits for it
                    const [guest] = await Promise.all([context.waitForEvent('page'), page.locator('#try').press('Enter')])
                    await guest.waitForSelector('#read:not([hidden])', { timeout: WAIT })
                    assert.equal(await guest.textContent('#read-text'), expected)
                    await guest.close()
                }
                await read(sample)
                await summary.press('Enter')
                assert.ok(await page.isVisible('#languages'))
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                const choose = value => page.check(`input[name=event][value="${value}"]`)
                const language = async portuguese => {
                    // The occasion inputs are rebuilt when the language has loaded.
                    const old = await page.locator('#events input:checked').elementHandle()
                    await page.check(portuguese ? '#languages label:has-text("Português") input' : '#languages input[value="0"]')
                    await page.waitForFunction(input => !input.isConnected, old, { timeout: WAIT })
                }
                const birthday = prefix ? 'Feliz aniversário!' : 'Happy Birthday!'
                await choose(1)
                assert.equal(await page.inputValue('#title'), birthday)
                assert.ok((await page.inputValue('#line')).startsWith(birthday))
                await choose(5)
                assert.equal(await page.inputValue('#title'), title)
                assert.ok((await page.inputValue('#line')).startsWith(title))
                // A host can type the exact words of the next occasion (#909).
                await page.fill('#title', birthday)
                const typedLine = await page.inputValue('#line')
                assert.ok(typedLine.startsWith(birthday))
                await choose(1)
                await choose(5)
                assert.equal(await page.inputValue('#title'), birthday)
                assert.equal(await page.inputValue('#line'), typedLine)
                await page.fill('#title', 'Picnic')
                assert.match(await page.inputValue('#line'), /^Picnic/)
                for (const occasion of [1, 5]) {
                    await choose(occasion)
                    assert.equal(await page.inputValue('#title'), 'Picnic')
                    assert.match(await page.inputValue('#line'), prefix ? /^Picnic Há uma/ : /^Picnic\. There is/)
                }
                await language(!prefix)
                assert.equal(await page.inputValue('#title'), 'Picnic')
                assert.match(await page.inputValue('#line'), prefix ? /^Picnic\. There is/ : /^Picnic Há uma/)
                await page.fill('#line', 'Join us')
                await choose(1)
                assert.equal(await page.inputValue('#line'), 'Join us')
                await language(!!prefix)
                assert.equal(await page.inputValue('#line'), 'Join us')
                await choose(5)
                await summary.press('Space')
                assert.equal(await page.isVisible('#languages'), false)
                await page.fill('#title', 'Lunch')
                assert.equal(await page.inputValue('#line'), 'Join us')
                const previous = await page.getAttribute('#card', 'src')
                await page.fill('#text', 'By the blue tree at noon')
                await page.waitForFunction(old => document.querySelector('#card').getAttribute('src') !== old && !document.querySelector('#try').disabled, previous)
                await read('By the blue tree at noon')
                assert.deepEqual(v.faults, [])
            } finally { await context.close() }
        })
    }
    test('there is one source of each product: the same markup on its own page and here, and only the level of the titles differs', async () => {
        const html = async p => (await readFile(path.join(WWW, p, 'index.html'), 'utf8')), down = t => t.replace(/(<\/?h)([1-5])\b/g, (_, a, n) => a + (+n + 1))
        for (const [part, home, ...others] of [['secret', 'secret', 'send-a-password', 'wifi-for-a-guest'], ['send', 'send', 'for-one-person', 'between-agents'], ['who', 'keys/access-card', 'for-one-person', 'between-agents'], ['key', 'keys', 'ask-for-a-secret']]) {
            const text = execFileSync('python3', ['-c', 'import sys, free; from pathlib import Path; print(free.words(Path(sys.argv[1]).read_text(encoding="utf-8"), free.read(Path("."))))', `website/parts/${part}.html`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PYTHONPATH: 'tools' } }).trim(); for (const piece of text.split('<!-- part: who -->')) { assert.ok((await html(home)).includes(piece), home); for (const o of others) assert.ok((await html('use-cases/' + o)).includes(down(piece)), o) }
        }
        const policy = t => /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(t)[1]; { const rule = async f => policy(await html(f)).replace(/ 'sha256-[^']+'/g, ''); assert.equal(await rule('use-cases/send-a-password'), await rule('secret'), 'the same but for the hashes: /secret/ changes its language by itself, and has one more start script') } for (const p of PAGES) if (cases.find(c => c.id === p).page.product === 'file') { const rule = async f => policy(await html(f)).replace(/ 'sha256-[^']+'/g, ''); assert.equal(await rule('use-cases/' + p), (await rule('send')).replace(' https://ask.send.sgit.ai/', ''), p + ' can ask whom /send/ can, and no other') } else assert.ok(!policy(await html('use-cases/' + p)).includes('connect-src'), p + ' can ask nobody')          // but for Ask Send with a model: security read that for /send/, and not for these pages (#951)
        for (const f of PAGES) { const ids = [...(await html('use-cases/' + f)).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), [], f + ': an id stands twice') }
    })
    test('/use-cases/ lists what works, each page leads to the next, the menu and the foot lead there, and no word promises what is not there', async () => {
        const { page } = await visitor(); await go(page, '/'); assert.equal(await page.locator('nav.site .sub a[href="/use-cases/"]').count(), 1); await page.locator('footer a[href="/use-cases/"]').click(); await page.waitForURL('**/use-cases/')
        assert.deepEqual((await page.$$eval('.u-cards a', a => a.map(x => x.getAttribute('href')))).sort(), cases.map(c => c.page ? at(c.id) : c.href).sort()); assert.doesNotMatch(await page.innerText('main'), /large file|opens once|collect|Google Drive|soon|coming/i)
        await go(page, at(PAGES[0])); const seen = new Set(); for (let i = 0; i < PAGES.length; i++) { seen.add(new URL(page.url()).pathname); await page.click('.u-next'); await page.waitForLoadState() } assert.deepEqual([...seen].sort(), PAGES.map(at).sort())
        assert.deepEqual((await readdir(path.join(WWW, 'use-cases'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort(), [...PAGES].sort())
    })
})

describe('looks', { concurrency: 2, skip: skip('looks') }, () => {
    test('the product is in the first screen of a phone, also of a small one and with a wide letter', async () => {
        const { page } = await visitor(); for (const [width, height] of [[320, 640], [390, 844], [1280, 800]]) for (const [id, first] of [['send-a-password', '#secret'], ['wifi-for-a-guest', '#secret'], ['for-one-person', '#secret-text'], ['ask-for-a-secret', '#make-key'], ['between-agents', '#secret-text'], ['pt/use-cases/between-agents', '#secret-text']]) for (const font of ['', '"DejaVu Sans"']) {      // the field itself, in both languages (issue 620)
            if (font && width === 320) continue
            await page.setViewportSize({ width, height }); await go(page, id.startsWith('pt/') ? `/${id}/` : at(id)); await page.waitForSelector(first, { timeout: WAIT }); await page.evaluate(f => { document.body.style.fontFamily = f }, font); const b = await page.locator(first).boundingBox(); assert.ok(b.y + Math.min(b.height, 44) <= height, `${id} ${width} ${font}: ${Math.round(b.y)}`)
        }
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 768, 1280]) test(`${colorScheme}, ${width} px: each page and each step, normal and double text, no sideways scroll, axe clean`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), { page } = v, shot = n => look(page, `case-${n}-${width}-${colorScheme}`)
        const twice = async n => { for (const [size, font] of [['200%', ''], ['', '"DejaVu Sans"'], ['200%', '"DejaVu Sans"']]) { await page.evaluate(([s, f]) => { document.documentElement.style.fontSize = s; document.body.style.fontFamily = f }, [size, font]); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} ${size} ${font}`); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.u-panel *, .u-words *')].filter(e => e.checkVisibility() && !e.closest('pre, [aria-hidden], .link-box, .qr') && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className || e.tagName)), [], `${n} ${size} ${font}`) } await page.evaluate(() => { document.documentElement.style.fontSize = ''; document.body.style.fontFamily = '' }) }
        await go(page, '/use-cases/'); await shot('index'); await twice('index')
        for (const id of ['several-files', 'security-report', 'file-for-one-person']) for (const prefix of ['', '/pt']) {
            await go(page, prefix + at(id))
            await page.waitForSelector('#drop', { timeout: WAIT })
            if (id !== 'several-files' && !prefix) await shot(id); await twice(prefix ? 'pt-' + id : id)
        }
        await go(page, '/pt/use-cases/'); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); await twice('pt-index')          // the Portuguese cards too, with their longer words (Issues__Send #621)
        await page.evaluate(() => { document.querySelector('.u-cards b').textContent += ' Inconstitucionalissimamentemadeupword' }); await twice('pt-index-long'); await page.evaluate(() => { document.documentElement.style.fontSize = '' })          // and a long made-up word, so that the test stays useful when the words change
        await go(page, at('send-a-password')); await on(page, 'make'); await shot('password'); await twice('password'); await page.fill('#secret', PASSWORD); await ready(page); for (const d of ['#message-box', '#block-box']) await page.click(d + ' summary'); await shot('password-ready'); await twice('password-ready'); await takePicture(page); await shot('password-send'); await twice('password-send'); await page.click('#open-done')          // no words to say (#522 e)
        await go(page, at('for-one-person') + '#' + crumb.publicKey); await page.waitForSelector('#their-print', { timeout: WAIT }); for (const d of await page.locator('details').all()) await d.evaluate(x => { x.open = true }); await shot('person'); await twice('person'); await page.fill('#secret-text', PASSWORD); await result(page); await shot('person-result'); await twice('person-result')
        await go(page, at('ask-for-a-secret')); await page.waitForSelector('#make-key', { timeout: WAIT }); await shot('ask'); await twice('ask'); await page.click('#make-key'); await page.click('#file-offer summary', { timeout: WAIT }); await shot('ask-file'); await twice('ask-file'); await saved(page, () => page.click('#save-persona-file'));          // after a first key: the file of its persona (#843 c)
        await page.waitForSelector('#ask-message', { timeout: WAIT }); await shot('ask-message'); await twice('ask-message')
        await go(page, at('between-agents')); await page.waitForSelector('#their-print', { timeout: WAIT }); await shot('agents'); await twice('agents'); await result(page); await page.click('#open-as'); await says(page, '#agent-text', /made-up/); await shot('agents-opened'); await twice('agents-opened'); assert.deepEqual(v.faults, [])
    })
    test('with the keyboard alone, and with less motion: a password from the first field to the end', async () => {
        const { page } = await visitor({ reducedMotion: 'reduce' }), to = async id => { for (let i = 0; i < 60; i++) { if (await page.evaluate(x => document.activeElement.id === x, id)) return; await page.keyboard.press('Tab') } assert.fail('no way to #' + id) }
        await go(page, at('send-a-password')); await on(page, 'make'); await to('secret'); await page.keyboard.type(PASSWORD); await to('copy-picture'); await page.keyboard.press('Enter'); await on(page, 'send'); await to('open-done'); await page.keyboard.press('Enter'); await on(page, 'done')
        assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
    })
})

test('the home page counts one step for a file and one for a secret, with only a size band, and nothing typed in it (#385)', { skip: skip('jobs') }, async () => {
    const v = await visitor({ token: true }), { page } = v; await countSteps(v.context)
    await page.goto(origin + '/'); await page.setInputFiles('#send-form #file', { name: 'made-up-plan.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up plan') })
    await page.waitForFunction(() => document.querySelector('#send-form').dataset.stage === 'file', null, { timeout: WAIT }); await page.click('#go'); await oldLink(page)
    assert.deepEqual(await stepsNow(page, 5), [['file.chosen'], ['file.sent'], ['file.size', 'u1m'], ['file.type', 'text'], ['file.way', 'direct']], 'five counts apart (#853, #1108): it was chosen, one file, its size step, its type and its way')
    await page.click('#again'); await page.fill('#start-text', 'made-up-password-42'); await page.waitForFunction(() => document.querySelector('#send-form').dataset.stage === 'secret'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #secret-picture', { timeout: WAIT })
    const steps = await stepsNow(page, 7); assert.deepEqual(steps, [...[['file.chosen'], ['file.sent'], ['file.size', 'u1m'], ['file.type', 'text'], ['file.way', 'direct']], ['pass-a-password.type'], ['secret.made']]); assert.ok(!JSON.stringify(steps).includes('made-up'))
    await v.context.close()
})

