/* test_swap.mjs: swap keys with somebody, in three messages (Issues__Send #410). Two browsers side by side, both new: Ana's key as a picture,
 * Ben's answer with his key, and then a secret from Ana that opens for Ben as "From somebody who calls themselves Ana". Every name and
 * secret here is made up. Nobody types a name, writes words down or saves a backup on the way. The loop is timed. An answer that is given
 * to a third browser is refused with its sentence, and nothing of the swap loads before it is used.
 *
 *   node --test tests/test_swap.mjs
 *
 * See browser.mjs for SEND_API and AXE. SHOTS=<folder> keeps pictures at 390 and 1280 px. When something it needs is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'; import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { start, end, visitor, saved as file, noFault, pin, origin, ROOT, WAIT } from './browser.mjs'

/** "Swap keys with somebody" asks for a name first, the first time (#574 A1): this one, or a made-up one at a press. */
const named = async (page, name) => { await page.waitForSelector('#swap-make, #swap-picture img, #swap-inside', { timeout: WAIT }); if (await page.isVisible('#swap-make')) { if (name) await page.fill('#swap-first-name', name); else await page.click('#swap-first-name-made-up'); await page.click('#swap-make') } }

const SHOTS = process.env.SHOTS, SECRET = 'The made-up door code is 4071.'

before(start, { timeout: WAIT }); after(end)

const home = async page => { await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }          // the box that sends is there
const mineCardOf = (page, name) => page.evaluate(async name => { const { contacts, myKeys } = await import('/assets/app/keystore.js'), m = await import('/assets/app/signed.js'), c = (await contacts.list()).find(c => c.name === name); return c?.mineCard && c.mineCard === await m.cardId((await myKeys.list()).find(k => k.card).card) }, name)          // the contact remembers which card of mine was used (security, round 61)
const give = (page, name, buffer) => page.setInputFiles('#file', { name, mimeType: 'image/png', buffer })
const saved = async (page, selector) => (await file(page, () => page.click(selector))).body
const shot = async (page, name) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const at = page.locator('#start, #open-box').first(); await (await at.count() ? at : page).screenshot({ path: path.join(SHOTS, `${name}.png`) }) }
const checkAxe = (page, where) => noFault(page, where, ['wcag2a', 'wcag2aa'])

test('the picture of a key has a name and no number to compare: it was another one than the number on the screen (#649)', async () => {
    const { cardAlt } = await import('../website/assets/secret/key-card-paper.mjs'), says = cardAlt({ name: 'Ana Made-Up', compare: '161c c25b' }); assert.match(says, /It says: Ana Made-Up\. Here is my key\./); assert.doesNotMatch(says, /compare|161c/i)
    assert.doesNotMatch(await readFile(path.join(ROOT, 'website/static/test-agents/letters.mjs'), 'utf8'), /note: `To compare/, 'and the picture that an agent makes has none either')
})

describe('two browsers side by side: three messages, two drags', () => {
    let ana, ben, card, answer, secret, benName, benPair, took
    before(async () => { [ana, ben] = await Promise.all([visitor({ token: true }), visitor()]); await Promise.all([home(ana.page), home(ben.page)]) })
    after(async () => { await ana?.context.close(); await ben?.context.close() })
    test('nothing of it loads before it is used', () => { assert.deepEqual(ana.sent.filter(u => /swap|key-card|signed\.js/.test(u)), []) })
    test('1. Ana: her key as a picture, with the name that she writes, and never one that nobody chose', async () => {
        took = Date.now(); const { page } = ana
        await page.click('#swap-keys'); await page.waitForSelector('#swap-first-name', { timeout: WAIT })          // the name first, the first time (#574 A1)
        assert.equal(await page.innerText('#swap-title'), 'What should people call you?'); assert.equal(await page.inputValue('#swap-first-name'), '', 'no name is written for her (#210)'); await page.click('#swap-first-name-made-up'); assert.match(await page.inputValue('#swap-first-name'), /^[A-Z][a-z]+ [A-Z][a-z]+$/, 'a made-up name of two words, at a press')
        assert.ok(await page.isHidden('#swap-mail-note'))
        await page.fill('#swap-first-name', 'ana@example.com'); assert.match(await page.innerText('#swap-mail-note'), /stands on every picture of your key/)
        await page.fill('#swap-first-name', ''); await page.click('#swap-make'); assert.equal(await page.innerText('#swap-name-says'), 'Write the name that they know you by.'); assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.activeElement.getAttribute('aria-invalid')]), ['swap-first-name', 'true']); assert.equal(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).length), 0, 'and no key is made')
        const offered = 'Quiet Heron'; await page.fill('#swap-first-name', offered); await page.click('#swap-make'); await page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.equal(await page.inputValue('#swap-name'), offered, 'the name that was chosen first is on the card')
        assert.equal(await page.innerText('#stage-title'), 'Swap keys'); assert.equal(await page.innerText('.swap-steps .now'), '1 Your key'); assert.equal(await page.innerText('.h-hero__w h2'), 'Swap keys with somebody', 'the title of the home page says it too')
        await page.fill('#swap-name', 'Ana Made-Up'); await page.waitForSelector('#swap-picture img[alt*="Ana Made-Up"]', { timeout: WAIT })
        await shot(page, '1280-1-card'); await checkAxe(page, 'the card')
        card = await saved(page, '#save-card')
    })
    test('/keys/ gives the card of the swap too: the same key, the name on it (#574 A1)', async () => {
        const { page } = ana; await page.goto(origin + '/keys/'); await page.click('#show-card'); await page.waitForSelector('#swap-card-place #swap-picture img', { timeout: WAIT })          // she has an access key from before, so her first key is made outside of a persona, as before (#843 c)
        assert.match(await page.getAttribute('#swap-card-place #swap-picture img', 'alt'), /Ana Made-Up/); assert.match(await page.innerText('#swap-card-name'), /^It says Ana Made-Up\./)
        await home(page)
    })
    test('2. Ben: her card dropped on his home page, "calls themselves", the text to compare, and one button', async () => {
        const { page } = ben
        await give(page, 'my-key-card.png', card); await page.waitForSelector('#swap-answer', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Somebody who calls themselves Ana Made-Up'); assert.equal(await page.locator('#swap-same').count(), 0, 'no button before both cards are known')
        assert.equal(await page.innerText('#swap-kept-now'), 'Kept in your contacts as Ana Made-Up.', 'a contact at once, with no press (#574 A1)')
        assert.equal(await page.innerText('#swap-letter'), 'Write a letter to Ana Made-Up', 'step 3 at once, where one is')
        await page.click('#swap-call summary'); await page.fill('#swap-call-them', 'Ana from work'); await page.click('#swap-call-save'); await page.waitForSelector('text=You call them Ana from work', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Somebody who calls themselves Ana Made-Up', 'what she calls herself stays')
        assert.ok((await page.evaluate(async () => (await import('/assets/app/keystore.js')).contacts.list())).some(c => c.name === 'Ana from work'), 'kept under the name that he gave')
        await page.click('#swap-call summary'); await page.fill('#swap-call-them', 'Ana Made-Up'); await page.click('#swap-call-save'); await page.waitForSelector('text=You call them Ana Made-Up', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-normal'), "For something important, compare first. Send your key too, and then you both find the same number in Contacts, under each other's name."); assert.equal(await page.locator('.swap-compare-box .quiet-line').count(), 0, 'one such line, and no number to open yet')
        assert.equal(await page.inputValue('#swap-my-name'), '', 'no name is written for him (#210)'); await page.click('#swap-answer'); assert.equal(await page.innerText('#swap-says'), 'Write the name that they know you by.'); assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.activeElement.getAttribute('aria-invalid')]), ['swap-my-name', 'true']); assert.deepEqual([await page.locator('#save-answer').count(), await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).length)], [0, 0], 'nothing is made without a name')
        await page.click('#swap-my-name-made-up'); assert.match(await page.inputValue('#swap-my-name'), /^[A-Z][a-z]+ [A-Z][a-z]+$/, 'a made-up one stands in the field, where he sees it'); assert.equal(await page.getAttribute('#swap-my-name', 'aria-invalid'), null); await page.keyboard.type('Ben'); assert.equal(await page.inputValue('#swap-my-name'), 'Ben', 'and what he types takes its place (#649)')
        await shot(page, '1280-2-their-card'); await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-kept'), 'Kept in your contacts.', 'one press answers and keeps them'); benPair = await page.textContent('.swap-compare'); assert.equal(await page.innerText('.swap-steps .now'), '2 Your key'); assert.match(await page.innerText('.h-hero__w .h-lead'), /^Send your key/)
        assert.equal(await page.innerText('#swap-letter'), 'Write a letter to Ana Made-Up', 'and the way on to step 3 is on this screen too (#649)'); await page.click('#swap-next'); await page.waitForSelector('#letter-write', { timeout: WAIT }); assert.equal(await page.innerText('#swap-next'), '3 Write to them')
        assert.ok(!(await page.locator('#swap-same').isVisible()), 'comparing is folded, and never a step (#649)'); assert.equal(await page.innerText('.swap-compare-box .quiet-line'), "For something important, call Ana Made-Up: you both find the same number in Contacts, under each other's name."); assert.equal(await page.locator('#swap-normal').count(), 1, 'once on this screen'); await page.click('.swap-compare-box .quiet-line'); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'The number to compare')
        await page.click('#swap-same'); await page.waitForSelector('#swap-compared', { timeout: WAIT }); assert.equal(await page.locator('.swap-compare-box .quiet-line').count(), 0, 'compared: nothing more to say')          // they read the text to each other on a call
        assert.equal(await page.innerText('#swap-who'), 'Ana Made-Up, compared', 'the line above changes with it')
        assert.ok(await page.locator('#swap-save-backup').isVisible(), 'the backup comes after the first swap'); assert.match(await page.innerText('#swap-backup'), /^Save a backup of this key here, or save your whole persona as a file later, with "Take it with you" in the User area\. Without one of them, clearing this browser loses everything/); assert.doesNotMatch(await page.innerText('#swap-backup'), /only moment|never be saved/, 'a key of a persona can be saved later too: said as it is')
        await shot(page, '1280-3-answer'); await checkAxe(page, 'the answer')
        answer = await saved(page, '#save-answer')
        benName = (await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); return (await myKeys.list())[0].name }))
    })
    test('3. Ana: his answer dropped where she asked; one press keeps him and chooses him; the secret goes signed', async () => {
        const { page } = ana
        await home(page); await give(page, 'my-answer.png', answer); await page.waitForSelector('#swap-keep', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), `Somebody who calls themselves ${benName}`)
        assert.equal(await page.innerText('#swap-letter'), `Write a letter to ${benName}`, 'step 3 beside the press that keeps him')
        assert.equal(await page.textContent('.swap-compare'), benPair, 'both screens show the same text to compare')
        await shot(page, '1280-4-their-answer'); await page.click('#swap-keep')
        await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT })
        await page.fill('#start-text', SECRET); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT })
        await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT })
        assert.match(await page.innerText('#to-notice'), new RegExp(`^For ${benName} \\(not compared\\)\\.`), 'kept from his answer, not compared yet'); assert.ok(await mineCardOf(page, benName), 'Ana keeps with Ben the card of hers that she swapped with'); assert.equal(await page.evaluate(() => document.querySelector('#more').open), false, 'More choices stays closed: the line above the box says for whom')
        secret = await saved(page, '#live-save')
    })
    test('what the line promises is so: after a swap each of them reads the same number in Contacts, letter for letter, under the name of the other (#210)', async () => {
        const read = async (v, name) => { const p = await v.context.newPage(); await p.goto(origin + '/contacts/'); const box = p.locator('.person', { hasText: name }); await box.locator('.about-key summary').click({ timeout: WAIT }); const n = await box.locator('.about-key .compare').innerText(); await p.close(); return n }
        const [a, b] = [await read(ana, benName), await read(ben, 'Ana Made-Up')]; assert.match(a, /^(\d{5} ){7}\d{5}$/); assert.equal(a, b); assert.ok(benPair.replace(/\s+/g, '').includes(a.replace(/ /g, '')), 'and it is the one under the swap')
    })
    test('Ben opens it: "From Ana Made-Up, compared" (he pressed "It is the same"), and the secret', async () => {
        const { page } = ben
        await home(page); await give(page, 'send-secret.png', secret)
        await page.waitForSelector('#signed-by', { timeout: WAIT })
        assert.match(await page.innerText('#signed-by'), /^From Ana Made-Up, compared\./, 'Ben compared, so the name comes from his contact')
        assert.match(await page.locator('#signed-by details').textContent(), /Your key opened it, in this browser/); assert.ok(!(await page.innerText('#open-box')).includes('We cannot say who the sender is'))
        assert.equal(await page.innerText('#secret-text'), SECRET)
        took = Date.now() - took; console.log(`# the loop took ${(took / 1000).toFixed(1)} s, with a short name typed by Ben, no words written down and no backup saved`)
        await shot(page, '1280-5-opened'); await checkAxe(page, 'opened')
        assert.deepEqual(ana.faults, []); assert.deepEqual(ben.faults, [])
    })
    test('her card, chosen under "Did somebody send you something?" on the home page: it goes on in the box at the top, and does not send one to the page where one is (#541)', async () => {
        const { page } = ben; await home(page); await page.setInputFiles('#got-file', { name: 'card.png', mimeType: 'image/png', buffer: card }); await page.waitForSelector('#swap-have, #swap-answer', { timeout: WAIT }); assert.equal(await page.innerText('#got-picture'), '')
    })
    test('her card a second time: "You have them already", and one press writes to her', async () => {
        const { page } = ben
        assert.ok(await mineCardOf(page, 'Ana Made-Up'), 'Ben keeps with Ana the card of his that he answered with')
        await home(page); await give(page, 'my-key-card.png', card); await page.waitForSelector('#swap-have', { timeout: WAIT })
        assert.match(await page.innerText('#swap-have'), /^You have them already\. Ana Made-Up is in your contacts with this key/); assert.ok(await page.isVisible('#swap-answer'), 'answering once more stays possible')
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
        assert.match(await page.innerText('#file-message p'), /^Save this picture, and open it at [\w.:-]+\. Only your key opens it\.$/, 'a line to go with the picture'); assert.ok(await page.isVisible('#copy-file-message'))
        await page.check('input[name=hand][value=two]'); await page.waitForFunction(() => /the key/.test(document.querySelector('#file-card-says')?.textContent ?? ''), null, { timeout: WAIT })
        assert.match(await page.innerText('#file-message p'), /^Click the link that I send you, and drop this picture there\. Only your key opens it\.$/)
        const keyPicture = await saved(page, '#give-save'), link = await page.innerText('#address-link'), b2 = ben.page, signedBoth = async () => { await b2.waitForSelector('#signed-by', { timeout: WAIT }); assert.match(await b2.innerText('#signed-by'), /^From Ana Made-Up, compared\./, 'a link and a picture are signed too') }
        await b2.goto(origin + '/open/'); await b2.setInputFiles('#open-picture', { name: 'send-key.png', mimeType: 'image/png', buffer: keyPicture }); await b2.waitForSelector('.o-half', { timeout: WAIT }); await b2.fill('#manual', link); await b2.click('#open-it'); await signedBoth()          // the picture first, then the link
        await b2.goto('about:blank'); await b2.goto(link); await b2.waitForSelector('#open-picture', { state: 'attached', timeout: WAIT }); await b2.setInputFiles('#open-picture', { name: 'send-key.png', mimeType: 'image/png', buffer: keyPicture }); await signedBoth()          // the link first, as a click in a chat opens it, then the picture
        await page.check('input[name=hand][value=one]'); await page.waitForFunction(() => /Ready. This picture opens/.test(document.querySelector('#file-card-says')?.textContent ?? ''), null, { timeout: WAIT })
        const picture = await saved(page, '#give-save')
        const b = ben.page; await b.goto(origin + '/open/'); await b.setInputFiles('#open-picture', { name: 'send-file.png', mimeType: 'image/png', buffer: picture })
        await b.waitForSelector('#signed-by', { timeout: WAIT }); assert.match(await b.innerText('#signed-by'), /^From Ana Made-Up, compared\./)
        assert.equal(Buffer.compare(await saved(b, '#save-file'), bytes), 0)
        assert.deepEqual(ana.faults, []); assert.deepEqual(ben.faults, [])
    })
    test('his whole way (Issues__Send #844): Ana chooses Ben, writes, turns to everybody and back, starts again, and the text that Ben opens is hers and only his', async () => {
        const { page } = ana, TEXT = 'A made-up note for Ben: the door code is 4071.'
        await page.goto(origin + '/contacts/'); await page.click(`button[aria-label="Send to ${benName}"]`, { timeout: WAIT }); await page.waitForSelector('#for-change', { timeout: WAIT })
        assert.match(await page.innerText('#to-notice'), new RegExp(`^For ${benName} \\(not compared\\)\\.`)); assert.equal(await page.textContent('#to-name'), benName); for (const s of ['#their-key', '#their-picture-button']) assert.ok(await page.isHidden(s), s)
        await page.fill('#start-text', TEXT); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT })
        await page.evaluate(() => { const r = document.querySelector('input[name=who][value=open]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) })
        await page.waitForSelector('#for-whom:not(.hidden)', { timeout: WAIT }); assert.match(await page.innerText('#for-whom'), new RegExp(`This was for ${benName} only`)); assert.equal(await page.inputValue('#secret-text'), TEXT)
        await page.click('#keep-for'); await page.click('#start-again'); await page.click('#kept-back'); assert.equal(await page.inputValue('#secret-text'), TEXT); assert.ok(await page.isChecked('input[name=who][value=person]'))
        await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #locked-text', { state: 'attached', timeout: WAIT }); assert.match(await page.innerText('#result'), /Only the owner of the key/)
        const png = await saved(page, '#save-picture'), b = ben.page
        await b.goto(origin + '/open/'); await b.setInputFiles('#open-picture', { name: 'send-secret.png', mimeType: 'image/png', buffer: png }); await b.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await b.innerText('#secret-text'), TEXT)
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
            const [L, { drawCard }, { envelope }, { toPng }] = await Promise.all([import('/assets/secret/letter.mjs'), import('/assets/secret/drawn/engine.mjs'), import('/assets/secret/drawn/stamp.mjs'), import('/assets/secret/drawn/png.mjs')]), canvas = document.createElement('canvas')
            drawCard(canvas, { bytes: L.toStrip((await L.writeLetter({ send, kc, mine: { card: mixed, signingKey: signing.privateKey }, to: ben, text: 'made-up words from the middle' })).bytes), drawing: envelope({ key: true }), mood: 0, words: {} })
            return { letter: b64(new Uint8Array(await (await toPng(canvas)).arrayBuffer())), card: b64(new Uint8Array(await cardPng.file.arrayBuffer())), answer: b64(new Uint8Array(await answerPng.file.arrayBuffer())), sealed: `${b64(rec.bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}\n\nmade-up text from the middle`, encText: await send.keys.publicKeyText(ana.encryptKey), fp: ana.fingerprint }
        }, [card.toString('base64'), benCard])
        const { page } = ben, unchanged = async () => assert.deepEqual(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).find(c => c.name === 'Ana Made-Up')), before)
        // as a card
        await home(page); await give(page, 'mixed.png', Buffer.from(made.card, 'base64')); await page.waitForSelector('#swap-answer', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Calls themselves Ana Made-Up, not compared yet'); assert.match(await page.innerText('#swap-other-card'), /another signing key than the one that you have for Ana Made-Up/)
        await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT }); assert.equal(await page.locator('#swap-replace').count(), 1); assert.equal(await page.locator('#swap-kept').count(), 0); assert.ok(await page.isVisible('#swap-other-card')); assert.ok(await page.isVisible('#swap-pair'), 'with this warning the number is open without a press'); await unchanged()
        // as an answer
        await home(page); await give(page, 'answer.png', Buffer.from(made.answer, 'base64')); await page.waitForSelector('#swap-keep', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Calls themselves Ana Made-Up, not compared yet'); assert.ok(await page.locator('#swap-other-card').isVisible()); assert.ok(await page.isVisible('#swap-pair'), 'and here too')
        await page.click('#swap-keep'); await page.waitForSelector('#swap-replace', { timeout: WAIT }); await unchanged()
        // as a letter (security, 28 December 2026): the number stands open there too, and "compared" waits until the card has taken the place of the old one
        await home(page); await give(page, 'letter.png', Buffer.from(made.letter, 'base64')); await page.waitForSelector('#letter-title', { timeout: WAIT })
        assert.ok(await page.isVisible('#swap-other-card')); assert.ok(await page.isVisible('#swap-pair'), 'the number that the warning speaks of')
        await page.click('#swap-same'); await page.waitForFunction(() => /First choose above/.test(document.querySelector('#swap-number').innerText), null, { timeout: WAIT }); assert.equal(await page.locator('#swap-compared').count(), 0); await unchanged()
        await page.click('#swap-replace'); await page.waitForSelector('#swap-replaced', { timeout: WAIT }); await page.click('#swap-same'); await page.waitForSelector('#swap-compared', { timeout: WAIT }); assert.equal(await page.innerText('#letter-title'), 'A letter from Ana Made-Up, compared')
        await page.evaluate(async c => (await import('/assets/app/keystore.js')).contacts.put(c), before); await unchanged()          // as it was, for the tests below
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
    test('two keys of mine: the number and the signature take the key that was swapped with each contact; with none kept and two keys nothing is guessed (security, round 61)', async () => {
        const v = await visitor(); await home(v.page)
        const out = await v.page.evaluate(async () => {
            const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(), { myKeys, contacts } = await import('/assets/app/keystore.js'), swap = await import('/assets/app/swap.js'), kc = await import('/assets/secret/key-card.mjs'), m = await import('/assets/app/signed.js')
            const b64 = x => btoa(String.fromCharCode(...x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), fromB64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), hex = id => [...id].map(x => x.toString(16).padStart(2, '0')).join(''), enc = t => new TextEncoder().encode(t)
            const first = await swap.mine(send); await myKeys.remove(first.fingerprint); const second = await swap.mine(send); await myKeys.put(first)          // two keys, each with its card
            const A = await kc.readCard(fromB64(first.card)), B = await kc.readCard(fromB64(second.card))
            const other = async name => { const p = await send.keys.makeKeyPair(), publicText = await send.keys.publicKeyText(p.publicKey), bytes = await kc.makeCard({ encryptKey: (await send.keys.readPublicKey(publicText)).publicKey, signing: await kc.makeSigningKey(), name }); return { read: await kc.readCard(bytes), bytes, publicText } }
            const keep = (o, mineCard) => contacts.put({ fingerprint: o.read.fingerprint, publicText: o.publicText, name: o.read.name, from: 'a key card', created: new Date().toISOString(), card: b64(o.bytes), ...(mineCard ? { mineCard } : {}) })
            const fred = await other('Fred Made-Up'), gus = await other('Gus Made-Up'), old = await other('Old Made-Up')
            await keep(fred, hex(A.id)); await keep(gus, hex(B.id)); await keep(old)
            const signs = async (o, from, k) => { try { await kc.readRecord({ bytes: fromB64(k.record), from, me: o.read, content: k.content, purpose: k.purpose }); return true } catch { return false } }
            const secretBy = async o => { const s = await m.signerFor(send, o.read.fingerprint); if (!s?.wrap) return { say: s?.say ?? null }; const w = await s.wrap('a made-up secret', ''), [record] = w.text.split('\n'); return { record, content: enc('\na made-up secret'), purpose: 'secret' } }
            const fileBy = async o => { const stored = enc('stored bytes'); try { return { record: await m.fileRecord(send, o.read.fingerprint, { stored, name: 'plan.txt', kind: 'text/plain' }), content: stored, purpose: 'file' } } catch (e) { return { say: e.message } } }
            const c = async o => (await m.comparing({ fingerprint: o.read.fingerprint }, await contacts.get(o.read.fingerprint))).compare
            const fs = await secretBy(fred), gs = await secretBy(gus), ff = await fileBy(fred), gf = await fileBy(gus), os = await secretBy(old), of = await fileBy(old), oc = await c(old)
            const res = {
                fredNumber: await c(fred) === (await kc.pairCompare(A, fred.read)).join(' '), gusNumber: await c(gus) === (await kc.pairCompare(B, gus.read)).join(' '),
                fredSecret: [await signs(fred, A, fs), await signs(fred, B, fs)], gusSecret: [await signs(gus, B, gs), await signs(gus, A, gs)], fredFile: [await signs(fred, A, ff), await signs(fred, B, ff)], gusFile: [await signs(gus, B, gf), await signs(gus, A, gf)],
                oldNumber: oc.includes(first.fingerprint) && oc.includes(second.fingerprint) && oc.includes((await kc.pairCompare(A, old.read)).join(' ')) && oc.includes((await kc.pairCompare(B, old.read)).join(' ')),
                oldSecret: os.say, oldFile: of.say, oldKept: (await contacts.get(old.read.fingerprint)).mineCard ?? null }
            await myKeys.remove(second.fingerprint); const one = await secretBy(old)          // one key left: that one, and it is written down at this use
            res.gusGone = [(await secretBy(gus)).say, (await fileBy(gus)).say]          // the key that was swapped with Gus is gone: said, and nothing signs
            res.oneKey = await signs(old, A, one); res.oneKept = (await contacts.get(old.read.fingerprint)).mineCard === hex(A.id)
            await myKeys.put(second); await keep(await other('Two Made-Up'))          // two keys again, and a contact with none kept, for the page below
            return res
        })
        for (const say of out.gusGone) assert.match(say ?? '', /^The key that you swapped with Gus Made-Up is not in this browser any more\. So it goes out without your signature/); delete out.gusGone
        assert.deepEqual({ ...out, oldSecret: !!out.oldSecret, oldFile: !!out.oldFile }, { fredNumber: true, gusNumber: true, fredSecret: [true, false], gusSecret: [true, false], fredFile: [true, false], gusFile: [true, false], oldNumber: true, oldSecret: true, oldFile: true, oldKept: null, oneKey: true, oneKept: true })
        const { page } = v; await page.goto(origin + '/contacts/'); await page.click('button[aria-label="Send to Two Made-Up"]', { timeout: WAIT })
        await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT }); await page.fill('#start-text', 'A made-up secret.')
        await page.waitForFunction(() => /does not know which one you swapped with Two Made-Up\. So it goes out without your signature/.test(document.querySelector('#progress')?.textContent ?? ''), null, { timeout: WAIT })          // the page says it, and does not guess
        assert.match(out.oldSecret, /^You have 2 keys, and this browser does not know which one you swapped with Old Made-Up\. So it goes out without your signature/); assert.equal(out.oldFile, out.oldSecret)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('your own card is told as your own, and nobody is kept; the number to compare is one number on every page of the two', async () => {
        const count = page => page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).length), before = await count(ana.page)
        await home(ana.page); await give(ana.page, 'my-key-card.png', card); await ana.page.waitForSelector('#swap-own', { timeout: WAIT })
        assert.match(await ana.page.innerText('#swap-own'), /^This is your own key\. Send this picture to the other person/); assert.equal(await ana.page.locator('#swap-answer').count(), 0); assert.equal(await count(ana.page), before)
        const number = async ({ page }, name) => { await page.goto(origin + '/contacts/'); await page.locator('.person', { hasText: name }).locator('.about-key summary').click(); return (await page.locator('.person', { hasText: name }).locator('.compare').first().innerText()).replace(/\s+/g, ' ') }, wanted = benPair.replace(/^To compare:/, '').trim().replace(/\s+/g, ' ')
        assert.match(wanted, /^(\d{5} ){7}\d{5}$/); assert.equal(await number(ana, benName), wanted); assert.equal(await number(ben, 'Ana Made-Up'), wanted)
        await ana.page.click(`button[aria-label="Send to ${benName}"]`); await ana.page.waitForFunction(w => document.querySelector('#their-key-says .compare')?.textContent === w, wanted, { timeout: WAIT })
        await home(ana.page); await give(ana.page, 'my-answer.png', answer); await ana.page.click('#swap-keep', { timeout: WAIT })
        await ana.page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }); assert.equal(await ana.page.innerText('#to-notice'), `For ${benName} (not compared). Write a message or choose a file. Only they can open it.`)
        await ana.page.evaluate(() => { const r = document.querySelector('input[name=who][value=open]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) }); await ana.page.waitForSelector('#to-notice', { state: 'hidden', timeout: WAIT })          // the line goes with the person
    })
    test('the backup is offered with the card already, and stays when the name changes; a name that is too long says so; a key card given to another page is named', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await home(page); await page.click('#swap-keys'); await named(page); await page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.equal(await page.innerText('.h-hero__w h2'), 'Swap keys with somebody'); const at = await page.locator('#swap-picture ~ .swap-side .row-actions .btn').first().boundingBox(); assert.ok(at.y + at.height <= 844, `the first button is on the first screen: ${at.y + at.height}`)
        await page.fill('#swap-name', 'ж'.repeat(40)); await page.waitForFunction(() => /too long/.test(document.querySelector('#swap-says')?.textContent), null, { timeout: WAIT })
        await page.click('#swap-save-backup'); await page.waitForSelector('#swap-backup .words', { timeout: WAIT }); const words = await page.innerText('#swap-backup .words')
        await page.fill('#swap-name', 'Dora Made-Up'); await page.waitForSelector('#swap-picture img[alt*="Dora Made-Up"]', { timeout: WAIT }); assert.equal(await page.innerText('#swap-backup .words'), words)
        await page.click('#start-again'); assert.notEqual(await page.innerText('.h-hero__w h2'), 'Swap keys with somebody')
        await page.goto(origin + '/contacts/'); await page.setInputFiles('#key-picture', { name: 'c.png', mimeType: 'image/png', buffer: card }); await page.waitForFunction(() => document.querySelector('#new-name')?.value === 'Ana Made-Up', null, { timeout: WAIT })          // /contacts/ takes it, with the name on it (issue 649)
        await page.goto(origin + '/secret/'); await page.waitForLoadState('networkidle'); await page.locator('input[type=file]').first().setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: card }); await page.waitForFunction(() => /This is a key card/.test(document.querySelector('main').innerText), null, { timeout: WAIT })
        await page.goto(origin + '/open/'); await page.setInputFiles('#open-picture', { name: 'c.png', mimeType: 'image/png', buffer: card }); await page.waitForSelector('#swap-answer', { timeout: WAIT })          // the swap on /open/ itself, with no change of page (Dinis, 26 Dec)
        assert.equal(page.url(), origin + '/open/'); assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'no note was needed')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a key card dropped on /open/ while the API is 8 seconds slow: from the drop to the swap there is always a sign that moves, and it names the card', async () => {
        const v = await visitor(), { page } = v, wait = ms => new Promise(ok => setTimeout(ok, ms))
        for (const at of [`${pin.host}/**`, '**/api/v0.1.3/**']) await v.context.route(at, async r => { await wait(8000); await r.fallback() })
        // the page looks itself, at every frame from the drop to the swap: a question from here can fall between the end of the sign and the swap, which come in the same frame
        await v.context.addInitScript(() => {
            const seen = window.seen = { frames: 0, still: [], words: new Set() }; let from = 0
            document.addEventListener('change', () => { from ||= performance.now() }, true)
            const look = () => {
                if (document.querySelector('#swap-answer')?.checkVisibility()) { seen.ms = performance.now() - from; return }
                if (from) { const text = ['#progress', '#boot-say'].map(x => document.querySelector(x)?.textContent ?? '').join(' '); seen.frames++; seen.words.add(text); if (!document.querySelector('.going')) seen.still.push(`${Math.round(performance.now() - from)} ms: ${text}`) }
                requestAnimationFrame(look)
            }; requestAnimationFrame(look)
        })
        await page.goto(origin + '/open/', { waitUntil: 'commit' }); await page.waitForSelector('#open-picture', { state: 'attached', timeout: WAIT })
        await page.setInputFiles('#open-picture', { name: 'c.png', mimeType: 'image/png', buffer: card }); await page.waitForSelector('#swap-answer', { timeout: WAIT }); await page.waitForFunction(() => seen.ms, null, { timeout: WAIT })
        assert.equal(page.url(), origin + '/open/'); const got = await page.evaluate(() => ({ ...seen, words: [...seen.words] })); assert.ok(got.ms > 7000 && got.frames > 50, `it waited for the API: ${got.ms} ms, ${got.frames} frames`)
        assert.deepEqual(got.still, [], 'never a wait without a sign that moves'); assert.ok(got.words.some(text => /their key/.test(text)), 'the sign names the key')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('an answer given to a third browser is refused with its sentence', async () => {
        const carl = await visitor(); await home(carl.page); await carl.page.click('#swap-keys'); await named(carl.page); await carl.page.waitForSelector('#swap-picture img', { timeout: WAIT })
        await home(carl.page); await give(carl.page, 'my-answer.png', answer)
        await carl.page.waitForSelector('#swap-wrong', { timeout: WAIT }); assert.match(await carl.page.innerText('#swap-wrong'), /made for another key/); await carl.context.close()
    })
})

describe('two cards that call themselves the same, neither compared (security round 183)', () => {
    test('the one kept first is no more that person than the second: the words say so, and neither takes the place of the other', async () => {
        const makers = [], cards = []
        for (let i = 0; i < 2; i++) { const v = await visitor(); makers.push(v); await home(v.page); await v.page.click('#swap-keys'); await named(v.page, 'Ana Made-Up'); await v.page.waitForSelector('#swap-picture img', { timeout: WAIT }); cards.push(await saved(v.page, '#save-card')) }
        const carl = await visitor(), { page } = carl; await home(page)
        await give(page, 'first.png', cards[0]); await page.waitForSelector('#swap-kept-now', { timeout: WAIT }); assert.equal(await page.locator('#swap-same-name').count(), 0)
        await home(page); await give(page, 'second.png', cards[1]); await page.waitForSelector('#swap-same-name', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-same-name'), 'Two cards call themselves Ana Made-Up, with different keys. At most one is Ana Made-Up: compare the number with them before you trust either.')
        const both = (await page.evaluate(async () => (await import('/assets/app/keystore.js')).contacts.list())).filter(c => c.name === 'Ana Made-Up'); assert.equal(both.length, 2, 'two contacts, and neither took the place of the other')
        for (const v of [...makers, carl]) await v.context.close()
    })
})
describe('a key for one exchange (#574 A3)', () => {
    test('chosen where the key is made: what loses it is said, its end is shown, no backup is offered, and after its day it is gone', async () => {
        const v = await visitor(), { page } = v; await home(page); await page.click('#swap-keys'); await page.waitForSelector('#swap-first-name', { timeout: WAIT })
        assert.ok(await page.isChecked('#swap-keep-key'), 'to keep is the usual'); assert.ok(await page.isHidden('#swap-once-note'))
        await page.check('#swap-once'); assert.match(await page.innerText('#swap-once-note'), /^A key for one exchange has no backup\. It can no longer be used after a day, and is deleted the next time you open this site/)
        await page.fill('#swap-first-name', 'Once Made-Up'); await page.click('#swap-make'); await page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.match(await page.innerText('#swap-once-until'), /^This key is for one exchange\. It can no longer be used after /); assert.equal(await page.locator('#swap-save-backup').count(), 0, 'no backup for a key for one exchange')
        const left = await page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'), [k] = await myKeys.list(); await myKeys.put({ ...k, until: Date.now() - 1000 }); const first = await myKeys.get(k.fingerprint); const after = await myKeys.list(); return [first, after.length, await myKeys.get(k.fingerprint)] })
        assert.deepEqual(left, [null, 0, null], 'get gives no key whose day is over (security round 197), and it is deleted'); await v.context.close()
    })
})
describe('at the size of a phone', () => {
    for (const [label, options] of [['390', { viewport: { width: 390, height: 844 } }], ['320 dark', { viewport: { width: 320, height: 800 }, colorScheme: 'dark' }]]) test(`${label}: the card fits`, async () => {
        const v = await visitor(options); await home(v.page); await v.page.click('#swap-keys'); await named(v.page); await v.page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.ok(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing is wider than the screen')
        await shot(v.page, `${label.replace(' ', '-')}-card`); await checkAxe(v.page, label); assert.deepEqual(v.faults, []); await v.context.close()
    })
})

describe('small things from agent to agent, round 1 (#542)', () => {
    let ana, ben, card, own
    before(async () => { [ana, ben] = await Promise.all([visitor(), visitor()]); await home(ana.page); await ana.page.click('#swap-keys'); await named(ana.page); await ana.page.waitForSelector('#swap-picture img', { timeout: WAIT }); await ana.page.fill('#swap-name', 'Ana Made-Up'); await ana.page.waitForSelector('#swap-picture img[alt*="Ana Made-Up"]', { timeout: WAIT }); card = await saved(ana.page, '#save-card') })
    after(async () => { await ana?.context.close(); await ben?.context.close() })
    test('a name that this browser knows already stands in the field, with no offer of a made-up one', async () => {
        const v = await visitor({ token: true }), { page } = v; await home(page); await page.click('#swap-keys'); await named(page, 'Kay Made-Up'); await page.waitForSelector('#swap-picture img', { timeout: WAIT }); await home(page); await give(page, 'card.png', card); await page.waitForSelector('#swap-my-name', { timeout: WAIT })          // a key from before, outside of a persona
        assert.equal(await page.inputValue('#swap-my-name'), 'Kay Made-Up'); assert.equal(await page.locator('#swap-my-name-made-up').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the name on an answer is chosen before the picture is made, on the home page and on /open/, and one that is too long is said', async () => {
        for (const at of ['/', '/open/']) {
            const v = at === '/' ? ben : await visitor(), { page } = v, name = at === '/' ? 'Ben Made-Up' : 'Cleo Made-Up'; if (at === '/') { await home(page); await give(page, 'card.png', card) } else { await page.goto(origin + at); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', { name: 'card.png', mimeType: 'image/png', buffer: card }) }
            await page.waitForSelector('#swap-my-name', { timeout: WAIT }); assert.equal(await page.inputValue('#swap-my-name'), ''); assert.equal(await page.locator('.swap-steps').evaluate(x => getComputedStyle(x).listStyleType), 'none', 'one number before each step')
            await page.fill('#swap-my-name', '\u{1F382}'.repeat(20)); await page.click('#swap-answer'); await page.waitForFunction(() => /too long for the card/.test(document.querySelector('#swap-says').textContent), null, { timeout: WAIT }); assert.equal(await page.getAttribute('#swap-my-name', 'aria-invalid'), 'true')
            await page.fill('#swap-my-name', name); await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT }); const answer = await saved(page, '#save-answer')
            await home(ana.page); await give(ana.page, 'answer.png', answer); await ana.page.waitForSelector('#swap-keep', { timeout: WAIT }); assert.equal(await ana.page.innerText('#swap-title'), `Somebody who calls themselves ${name}`); assert.deepEqual(v.faults, []); if (at !== '/') await v.context.close()
        }
    })
    test('who drops their own picture for a contact is told whose it is; somebody else is not', async () => {
        const { page } = ben; await home(page); await give(page, 'card.png', card); await page.click('#swap-write', { timeout: WAIT }); await page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }); await page.fill('#start-text', SECRET); await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT }); own = await saved(page, '#live-save')
        const cleo = await visitor(); for (const [v, there] of [[ben, 1], [cleo, 0]]) { await v.page.goto(origin + '/open/'); await v.page.waitForLoadState('networkidle'); await v.page.setInputFiles('#open-picture', { name: 's.png', mimeType: 'image/png', buffer: own }); await v.page.waitForSelector('#no-key', { timeout: WAIT }); assert.equal(await v.page.locator('#for-contact').count(), there); if (there) assert.equal(await v.page.innerText('#for-contact'), 'It is for Ana Made-Up, who is in your contacts. Did you make it yourself? Then only they can open it.'); assert.deepEqual(v.faults, []) } await cleo.context.close()
    })
    test('a picture of ours with a patch over its middle is called damaged, and not several codes', async () => {
        const { page } = ana; await page.goto(origin + '/open/'); await page.waitForLoadState('networkidle')
        for (const size of [500, 640]) {
            const b64 = await page.evaluate(async ([b64, size]) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), x = c.getContext('2d'); x.drawImage(i, 0, 0); x.fillStyle = '#888'; x.fillRect((i.width - size) / 2, 750 - size / 2, size, size); return c.toDataURL().split(',')[1] }, [own.toString('base64'), size])
            await page.setInputFiles('#open-picture', { name: 'patch.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }); await page.waitForFunction(() => /[.]/.test(document.querySelector('#progress').textContent) && !/^(Reading|Got)/.test(document.querySelector('#progress').textContent), null, { timeout: WAIT }); const says = await page.innerText('#progress'); assert.doesNotMatch(says, /more than one/); assert.match(says, /could not read|damaged|covered/)
        }
    })
})

describe('Alex on a computer, Bea on a phone: the answer dropped where step 1 says, and the writer for Bea after it (a first-time visitor, 29 Dec)', () => {
    let alex, bea, card, answer, secret
    const BEA_SECRET = 'Made-up locker 12, code 3390.'
    /** A plain white picture, drawn in the page: no picture of ours. */
    const white = async page => Buffer.from(await page.evaluate(async () => { const c = new OffscreenCanvas(64, 64), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); return btoa(String.fromCharCode(...b)) }), 'base64')
    /** A drop of one file on the element, as a browser makes it: dragenter, dragover, drop, with the file in a DataTransfer. Gives whether the page took the drop (default prevented). */
    const drop = (page, selector, name, buffer) => page.evaluate(async ([selector, name, b64]) => {
        const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'image/png' })); const at = document.querySelector(selector); let took = false
        for (const type of ['dragenter', 'dragover', 'drop']) { const e = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }); at.dispatchEvent(e); if (type === 'drop') took = e.defaultPrevented }
        return took
    }, [selector, name, buffer.toString('base64')])
    const askedForAnswer = async page => { await toSendPage(page); await page.click('#swap-keys'); await named(page, 'Alex'); await page.waitForSelector('#swap-picture img', { timeout: WAIT }) }
    const toSendPage = async page => { await page.goto(origin + '/send/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }
    before(async () => {
        [alex, bea] = await Promise.all([visitor({ viewport: { width: 1280, height: 800 } }), visitor({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })])
        await askedForAnswer(alex.page); card = await saved(alex.page, '#save-card')
        await home(bea.page); await give(bea.page, 'my-key-card.png', card); await bea.page.waitForSelector('#swap-my-name', { timeout: WAIT }); await bea.page.fill('#swap-my-name', 'Bea'); await bea.page.click('#swap-answer'); await bea.page.waitForSelector('#save-answer', { timeout: WAIT })
        answer = await saved(bea.page, '#save-answer')
    })
    after(async () => { await alex?.context.close(); await bea?.context.close() })
    test('step 1 has a button that chooses their answer, and step 2 can be pressed', async () => {
        const { page } = alex; await askedForAnswer(page)
        assert.ok(await page.isVisible('#swap-choose-answer')); assert.equal(await page.innerText('#swap-choose-answer'), 'Choose what they sent you'); assert.equal(await page.innerText('#swap-step-answer'), '2 Their key')
        const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: WAIT }), page.click('#swap-step-answer')]); assert.equal(await chooser.element().getAttribute('id'), 'swap-answer-file')
        await checkAxe(page, 'step 1 with the chooser')
    })
    test('their answer dropped on the panel is read there: Bea, not compared yet, and one press keeps her', async () => {
        const { page } = alex; await askedForAnswer(page)
        assert.ok(await drop(page, '#open-card', 'my-answer.png', answer), 'the panel takes the drop'); await page.waitForSelector('#swap-keep', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Somebody who calls themselves Bea'); assert.equal(await page.innerText('#swap-keep'), 'Keep Bea and write to them')
        await askedForAnswer(page); assert.ok(await drop(page, '#swap-picture', 'my-answer.png', answer), 'anywhere on the panel'); await page.waitForSelector('#swap-keep', { timeout: WAIT })
    })
    test('the number to compare stays inside its box beside the picture, on a computer too: on /open/, after an answer (#499, film 5)', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 800 } }), { page } = v; await page.goto(origin + '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', { name: 'my-key-card.png', mimeType: 'image/png', buffer: card })
        await page.fill('#swap-my-name', 'Rui', { timeout: WAIT }); await page.click('#swap-answer'); await page.waitForSelector('#save-answer', { timeout: WAIT }); await page.click('#swap-number summary'); await page.waitForSelector('#swap-pair', { timeout: WAIT })
        for (const width of [1280, 1024, 800]) { await page.setViewportSize({ width, height: 800 }); const [number, frame] = await page.evaluate(() => { const n = document.querySelector('#swap-pair'); return [n, n.closest('.swap-compare-box')].map(e => Math.round(e.getBoundingClientRect().right)) }); assert.ok(number <= frame, `${width}: ${number} in ${frame}`) }
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('their answer chosen with the button is read the same way; a picture that is not theirs is said', async () => {
        const { page } = alex; await askedForAnswer(page)
        await page.setInputFiles('#swap-answer-file', { name: 'white.png', mimeType: 'image/png', buffer: await white(page) }); await page.waitForFunction(() => /There is no key and no letter in this picture/.test(document.querySelector('#swap-answer-says')?.textContent ?? ''), null, { timeout: WAIT })
        assert.ok(await page.isVisible('#swap-choose-answer'), 'and the panel stays, for the right one')
        await page.setInputFiles('#swap-answer-file', { name: 'my-answer.png', mimeType: 'image/png', buffer: answer }); await page.waitForSelector('#swap-keep', { timeout: WAIT })
        assert.equal(await page.innerText('#swap-title'), 'Somebody who calls themselves Bea')
    })
    test('"Keep Bea and write to them": the writer says "Write to Bea", Bea is the one person chosen, and the secret opens only for Bea', async () => {
        const { page } = alex; await home(page); await give(page, 'my-answer.png', answer); await page.click('#swap-keep', { timeout: WAIT })          // given to the box, so that this step stands alone
        await page.waitForFunction(() => document.querySelector('#stage-title')?.textContent === 'Write to Bea', null, { timeout: WAIT })
        assert.ok(await page.isChecked('input[name=who][value=person]'), 'one person, with their key'); assert.equal(await page.inputValue('#contact'), await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).find(c => c.name === 'Bea')?.fingerprint), 'and that person is Bea')
        assert.ok(await page.isVisible('#to-notice')); assert.match(await page.innerText('#to-notice'), /^For Bea \(not compared\)\./)
        await page.fill('#start-text', BEA_SECRET); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT }); assert.equal(await page.innerText('#stage-title'), 'Write to Bea', 'while she stays chosen')
        await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT }); secret = await saved(page, '#live-save')
        await home(bea.page); await give(bea.page, 'send-secret.png', secret); await bea.page.waitForSelector('#secret-text', { timeout: WAIT }); assert.equal(await bea.page.innerText('#secret-text'), BEA_SECRET)
        const carl = await visitor(); await home(carl.page); await give(carl.page, 'send-secret.png', secret); await carl.page.waitForFunction(() => /encrypted for one person, and their key is not in this browser/.test(document.querySelector('main').innerText), null, { timeout: WAIT }); await carl.context.close()
    })
    test('the answer read on /open/: "Keep Bea and write to them" goes to the writer, which says "Write to Bea"', async () => {
        const { page } = alex; await page.goto(origin + '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', { name: 'my-answer.png', mimeType: 'image/png', buffer: answer })
        await page.click('#swap-keep', { timeout: WAIT }); await page.waitForURL('**/send/', { timeout: WAIT })
        await page.waitForFunction(() => document.querySelector('#stage-title')?.textContent === 'Write to Bea', null, { timeout: WAIT })
        assert.ok(await page.isChecked('input[name=who][value=person]')); assert.ok(await page.isVisible('#to-notice'), 'the line is in sight, and not only on the page'); assert.match(await page.innerText('#to-notice'), /^For Bea \(not compared\)\. Write a message or choose a file\. Only they can open it\./)
        await page.evaluate(() => { const c = document.querySelector('#contact'); c.dataset.bea = c.value; c.value = ''; c.dispatchEvent(new Event('change', { bubbles: true })) }); await page.waitForSelector('#to-notice', { state: 'hidden', timeout: WAIT })          // nobody, or somebody else: never the name of Bea over the box
        await page.evaluate(() => { const r = document.querySelector('input[name=who][value=open]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) })
        await page.waitForFunction(() => document.querySelector('#stage-title')?.textContent !== 'Write to Bea', null, { timeout: WAIT }); await page.waitForSelector('#to-notice', { state: 'hidden', timeout: WAIT })          // another way: the title and the line go with her
        assert.deepEqual(alex.faults, []); assert.deepEqual(bea.faults, [])
    })
})
describe('with no contacts (a first-time visitor, 29 Dec)', () => {
    const toSendPage = async page => { await page.goto(origin + '/send/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }
    test('with no contacts, the page that sends is as before: a secret goes to whoever has the picture, under its usual title', async () => {
        const v = await visitor(), { page } = v; await toSendPage(page); await page.fill('#start-text', 'A made-up note.'); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT })
        assert.equal(await page.innerText('#stage-title'), 'Share a secret'); assert.ok(await page.isChecked('input[name=who][value=open]')); assert.equal(await page.evaluate(() => document.querySelector('#more').open), false); assert.ok(await page.isHidden('#to-notice'))
        assert.deepEqual(v.faults, []); await v.context.close()
    })
})

describe('two personas in one browser (#966): what one sends the other opens as signed by "another persona of this browser", by its name, when it is no contact', () => {
    let v, ana, ben, answer, secret
    const persona = async (page, name) => { await page.goto(origin + '/'); await page.evaluate(async name => (await import('/assets/app/accounts.mjs')).start('never', { name }), name); await home(page) }
    before(async () => { v = await visitor(); ana = await v.context.newPage(); ben = await v.context.newPage(); await persona(ana, 'Ana Made-Up'); await persona(ben, 'Ben Made-Up') })
    after(async () => { await v?.context.close() })
    test('Ana and Ben swap in their two tabs, and Ana writes to Ben', async () => {
        await ana.click('#swap-keys'); await named(ana, 'Ana Made-Up'); await ana.waitForSelector('#swap-picture img', { timeout: WAIT }); const card = await saved(ana, '#save-card')
        await give(ben, 'my-key-card.png', card); await ben.waitForSelector('#swap-answer', { timeout: WAIT }); await ben.click('#swap-answer'); await ben.waitForSelector('#save-answer', { timeout: WAIT }); answer = await saved(ben, '#save-answer')
        await home(ana); await give(ana, 'my-answer.png', answer); await ana.waitForSelector('#swap-keep', { timeout: WAIT }); await ana.click('#swap-keep')
        await ana.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT })
        await ana.fill('#start-text', SECRET); await ana.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT })
        secret = await saved(ana, '#live-save')
    })
    test('Ben keeps her as a contact: the contact speaks, as before', async () => {
        await home(ben); await give(ben, 'send-secret.png', secret); await ben.waitForSelector('#signed-by', { timeout: WAIT })
        assert.match(await ben.innerText('#signed-by'), /^From somebody who calls themselves Ana Made-Up, not compared yet\./)
    })
    for (const [when, press, later, lost] of [['the key of the person is still read', '#go', 0], ['the key of the person is still read', '#live-save', 0], ['the key that signs is still looked up', '#go', 700], ['the code that makes the picture beside the box did not come', '#go', 700, true]]) test(`pressed while ${when} (${press}): the secret is signed all the same`, async () => {
        const p = ana, slow = '**/assets/app/signed.js*', live = '**/assets/secret/live.mjs*'; await p.route(slow, async r => { await new Promise(ok => setTimeout(ok, 2500)); await r.continue() }); if (lost) await p.route(live, r => r.abort())
        await p.goto(origin + '/send/'); await p.fill('#start-text', SECRET); if (!lost) await p.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT }); await p.click('#more > summary'); await p.check('input[name=who][value=person]'); await p.selectOption('#contact', { label: 'Ben Made-Up' }); await p.waitForTimeout(later)
        await p.click(press); await p.waitForSelector('#save-picture', { state: 'visible', timeout: WAIT }); const png = await saved(p, '#save-picture'); await p.unroute(slow); if (lost) { await p.unroute(live); v.faults.length = 0 }
        await home(ben); await give(ben, 'send-secret.png', png); await ben.waitForSelector('#signed-by', { timeout: 15000 }); assert.match(await ben.innerText('#signed-by'), /^From somebody who calls themselves Ana Made-Up, not compared yet\./); assert.equal(await ben.innerText('#secret-text'), SECRET)
    })
    test('the line about your key stands above the button and moves it: when it comes while the button is held down, the press is not lost', async () => {
        const p = ana, pattern = '**/assets/app/signed.js*'; let let_; const held = new Promise(ok => { let_ = ok }); await p.route(pattern, async r => { await held; await r.continue().catch(() => {}) })
        await p.goto(origin + '/send/'); await p.fill('#start-text', SECRET); await p.click('#more > summary'); await p.check('input[name=who][value=person]'); await p.selectOption('#contact', { label: 'Ben Made-Up' }); await p.waitForSelector('#go:enabled', { timeout: WAIT }); await p.waitForTimeout(600); assert.equal(await p.locator('#along').count(), 0)
        await p.locator('#go').scrollIntoViewIfNeeded(); const b = await p.locator('#go').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); let_(); await p.waitForTimeout(500); await p.mouse.up()
        await p.waitForSelector('#result:not(.hidden) #locked-text', { state: 'attached', timeout: WAIT }); await p.unroute(pattern)
    })
    for (const at of ['/send/', '/pt/send/']) test(`the code that signs does not come (${at}): the page says that it goes without the signature, before the press and beside the picture, and the next one is signed again`, async () => {
        const p = ana, pattern = '**/assets/app/signed.js*', EN = 'The part of this page that signs did not load. So this goes out without your signature. To sign it, load the page again.', SAYS = at === '/send/' ? EN : JSON.parse(await readFile(path.join(ROOT, 'website/lang/pt/send-who.json'), 'utf8'))[EN]
        const write = async () => { await p.goto(origin + at); await p.fill('#start-text', SECRET); await p.click('#more > summary'); await p.check('input[name=who][value=person]'); await p.selectOption('#contact', { label: 'Ben Made-Up' }) }
        await p.route(pattern, r => r.abort()); await write(); await p.waitForFunction(s => document.querySelector('#progress').textContent.includes(s), SAYS, { timeout: WAIT }); await p.click('#go'); await p.waitForSelector('#not-signed', { timeout: WAIT }); assert.equal((await p.innerText('#not-signed')).trim(), SAYS)
        await p.unroute(pattern); v.faults.length = 0; await write(); await p.waitForTimeout(700); await p.click('#go'); await p.waitForSelector('#save-picture', { state: 'visible', timeout: WAIT }); assert.equal(await p.locator('#not-signed').count(), 0)
    })
    test('with no contact for her, Ben is told it was signed by another persona of this browser, by its name, and who sent it is said', async () => {
        await ben.evaluate(async () => { const { contacts } = await import('/assets/app/keystore.js'); for (const c of await contacts.list()) await contacts.remove(c.fingerprint) })
        await home(ben); await give(ben, 'send-secret.png', secret); await ben.waitForSelector('#signed-by', { timeout: WAIT })
        assert.equal(await ben.innerText('#signed-by'), 'Signed by Ana Made-Up, another persona of this browser.'); assert.equal(await ben.getAttribute('#signed-by', 'class'), 'sg-warn', 'the key is in this browser; who used it the page does not know (security)')
        assert.ok(!(await ben.innerText('#open-box')).includes('We cannot say who the sender is')); assert.equal(await ben.innerText('#secret-text'), SECRET)
        assert.equal((await ben.evaluate(async () => (await import('/assets/app/keystore.js')).contacts.list())).length, 0, 'and nobody is kept for it')
        await checkAxe(ben, 'from the other persona'); assert.deepEqual(v.faults, [])
    })
})
