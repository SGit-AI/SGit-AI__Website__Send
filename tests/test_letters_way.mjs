/* test_letters_way.mjs: the whole way of letters on the site's pages (Issues__Send #574), as the trial's try.cjs went it on the trial page (Site__Agent__Conductor
 * send.crm/letter/try.cjs): two people in two browsers and an agent with /test-agents/letters.mjs. Every name, key and word is made up.
 * Its 23 named checks (27 with the four JPEG sizes and two widths) are here by number, with 6b and 12b. Checks of try.cjs that do not apply here, because the site does not offer them: the choice of the envelope from behind (the site draws the envelope with a stamp; the
 * reader still knows both, test_drawn and test_letter), and a letter with no key and no signature written on the page (the program's note does it: test_letters_program).
 *   node --test tests/test_letters_way.mjs   (see browser.mjs) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as M from './browser.mjs'

const { WAIT } = M, dir = mkdtempSync(path.join(tmpdir(), 'letters-way-')), at = f => path.join(dir, f), PROGRAM = path.join(M.ROOT, 'website/static/test-agents/letters.mjs')
const agent = (...a) => execFileSync('node', [PROGRAM, ...a], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir } })
const home = async page => { await page.goto(M.origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }
/** A key made with its name first; once: for one exchange. Saves the card as FILE. */
async function key(page, name, file, once = false) {
    await home(page); await page.click('#swap-keys'); await page.waitForSelector('#swap-first-name', { timeout: WAIT }); await page.fill('#swap-first-name', name); if (once) await page.check('#swap-once')
    await page.click('#swap-make'); await page.waitForSelector('#swap-picture img', { timeout: WAIT }); writeFileSync(at(file), (await M.saved(page, () => page.click('#save-card'))).body)
}
/** Gives a picture to the box at the top of the home page. */
const give = async (page, file) => { await home(page); await page.setInputFiles('#file', M.picture(readFileSync(at(file)), file)) }
/** Opens a picture on /open/, and waits for the letter or for why not. */
const open = async (page, file) => { await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(readFileSync(at(file)), file)); await page.waitForSelector('#letter-text, #letter-wrong', { timeout: WAIT }) }
/** Writes in the letter box that stands open, and saves the picture as FILE. */
async function write(page, text, file) {
    await page.waitForSelector('#letter-write', { timeout: WAIT }); await page.fill('#letter-write', text); await page.click('#letter-make'); await page.waitForSelector('#letter-picture', { timeout: WAIT })
    writeFileSync(at(file), (await M.saved(page, () => page.click('#letter-save'))).body)
}
const text = page => page.textContent('#letter-text'), ticks = page => page.locator('#letter-ticks li').allTextContents()
const contacts = page => page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).map(c => c.name))
/** A picture made smaller and saved as JPEG, as a chat does. */
async function squeeze(page, file, width, quality, out) {
    const b64 = await page.evaluate(async ([d, w, q]) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(d), x => x.charCodeAt(0))])); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(i.height * w / i.width); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q).split(',')[1] }, [readFileSync(at(file)).toString('base64'), width, quality])
    writeFileSync(at(out), Buffer.from(b64, 'base64'))
}

before(M.start); after(M.end); after(() => rmSync(dir, { recursive: true, force: true }))          // its pictures and the agent's key.json (security round 211)
describe('letters, the whole way, as try.cjs went it', () => {
    let ana, heron, cleo
    before(async () => { ana = await M.visitor({ viewport: { width: 390, height: 844 } }); heron = await M.visitor({ viewport: { width: 1280, height: 900 } }) })
    test('1. Ana makes a key for one exchange, with her name first', async () => { await key(ana.page, 'Ana Made-Up', 'ana.png', true); assert.match(await ana.page.innerText('#swap-once-until'), /^This key is for one exchange\./) })
    test('2. her card given to Heron: Ana is a contact at once', async () => { await key(heron.page, 'Lucky Heron', 'heron.png'); await give(heron.page, 'ana.png'); await heron.page.waitForSelector('#swap-kept-now', { timeout: WAIT }); assert.match(await heron.page.innerText('#swap-kept-now'), /^Kept in your contacts as Ana Made-Up\./) })
    test('3. Heron writes from there; the letter opens for Ana as text, never as HTML', async () => {
        await heron.page.setViewportSize({ width: 390, height: 844 }); await heron.page.click('#swap-letter'); await write(heron.page, 'Hi Ana! Olá, até já. <b>1 & 2</b>', 'l1.png')
        // the finished letter comes into sight by itself, and the way to check whose key it is stands under it, with the key that wrote it (#649: three people had a doubt, and nothing to do about it)
        const seen = await heron.page.evaluate(() => { const e = [...document.querySelectorAll('.letter-write-box h3')].at(-1), t = e.getBoundingClientRect(), p = document.querySelector('#letter-picture').getBoundingClientRect(); return [e.textContent, t.top >= 0 && p.bottom <= innerHeight, document.querySelector('.quiet-line')?.checkVisibility(), document.querySelector('#swap-number')?.open, document.querySelectorAll('.swap-one-card').length] })
        assert.deepEqual(seen, ['Your letter is ready', true, true, false, 0]); await heron.page.setViewportSize({ width: 1280, height: 720 }); await open(ana.page, 'l1.png')
        assert.equal(await text(ana.page), 'Hi Ana! Olá, até já. <b>1 & 2</b>'); assert.equal(await ana.page.locator('#letter-text b').count(), 0)
    })
    test('4. Lucky Heron is a contact of Ana now, and the pattern of his key stands beside the letter', async () => { assert.ok((await contacts(ana.page)).includes('Lucky Heron')); assert.ok(await ana.page.isVisible('#letter-stamp')) })
    test('5. Ana writes back with the same key, and it opens for Heron', async () => { await ana.page.click('#letter-back'); await write(ana.page, 'Yes!', 'l2.png'); await open(heron.page, 'l2.png'); assert.equal(await text(heron.page), 'Yes!') })
    test('6. the number came back: it answers his letter', async () => { assert.ok((await ticks(heron.page)).includes('It answers your last letter: your number came back.')) })
    test('6b. both see the same number to compare, on their contacts', async () => {
        const number = async (page, name) => { await page.goto(M.origin + '/contacts/'); await page.locator('.person', { hasText: name }).locator('.about-key summary').click(); return (await page.locator('.person', { hasText: name }).locator('.compare').first().innerText()).replace(/\s+/g, ' ') }
        const fromAna = await number(ana.page, 'Lucky Heron'); assert.ok(/\d/.test(fromAna)); assert.equal(await number(heron.page, 'Ana Made-Up'), fromAna)
    })
    test('6c. under the letter: what a letter proves, and the page says what the number is for (576)', async () => {
        await open(heron.page, 'l2.png'); assert.equal(await heron.page.getAttribute('#letter-what', 'href'), '/learn/what-a-letter-proves/')
        await M.go(heron.page, '/learn/what-a-letter-proves/'); assert.equal(await heron.page.textContent('h1'), 'What a letter is, and what it proves'); assert.match(await heron.page.innerText('main'), /40 digits, in 8 groups of 5/)
    })
    test('7. the same letter twice is said', async () => { await open(heron.page, 'l2.png'); assert.equal(await heron.page.textContent('#letter-again'), 'You opened this same letter before.') })
    test('8. somebody with no key does not open it', async () => { const mal = await M.visitor(); await open(mal.page, 'l1.png'); assert.match(await mal.page.textContent('#letter-wrong'), /^You have no key in this browser/); await mal.context.close() })
    test('9. somebody with another key does not open it', async () => { const mal = await M.visitor(); await key(mal.page, 'Mal Made-Up', 'mal.png'); await open(mal.page, 'l1.png'); assert.equal(await mal.page.textContent('#letter-wrong'), 'This letter is for another key, not for yours. Nothing was opened.'); assert.equal(await mal.page.locator('#letter-text').count(), 0); await mal.context.close() })
    test('10. page to agent: Ana writes to the program\'s key, and the program opens it', async () => {
        agent('key', 'bot', 'Agent Made-Up'); writeFileSync(at('bot.png'), readFileSync(at('bot/my-key.png'))); await give(ana.page, 'bot.png'); await ana.page.waitForSelector('#swap-letter', { timeout: WAIT }); await ana.page.click('#swap-letter')
        await write(ana.page, 'Hello, agent', 'l3.png'); assert.match(agent('open', 'bot', 'l3.png'), /Hello, agent/)
    })
    test('11. agent to page: the program answers, and the page opens it', async () => { writeFileSync(at('t.txt'), 'Hello, Ana. From code.'); agent('write', 'bot', 'l3.png', 't.txt', 'l4.png'); await open(ana.page, 'l4.png'); assert.equal(await text(ana.page), 'Hello, Ana. From code.') })
    test('12. and the program gave the number back', async () => { assert.ok((await ticks(ana.page)).includes('It answers your last letter: your number came back.')) })
    test('12b. the same by code: a note with no key and no signature says so when the program opens it', () => { writeFileSync(at('n.txt'), 'Guess who'); agent('note', 'bot/my-key.png', 'n.txt', 'l7.png'); assert.match(agent('open', 'bot', 'l7.png'), /Not signed/) })
    for (const [n, w, q] of [[13, 960, .7], [14, 800, .7], [15, 700, .7], [16, 600, .8]]) test(`${n}. the longest letter, as a JPEG of ${w} pixels at quality ${q}, opens`, async () => {
        const most = 'abcdefgh '.repeat(100).slice(0, 799) + '.'
        if (n === 13) { await open(heron.page, 'l2.png'); await heron.page.click('#letter-back'); await heron.page.waitForSelector('#letter-write', { timeout: WAIT }); assert.equal(await heron.page.locator('.alike').count(), 0, 'one Ana: no warning'); await write(heron.page, most, 'big.png') }          // Heron answers Ana's letter: the card given a second time offers Write to, not a letter
        await squeeze(ana.page, 'big.png', w, q, `big-${w}.jpg`); await open(ana.page, `big-${w}.jpg`); assert.equal(await text(ana.page), most)
    })
    /** With a large warning the number to compare is open without a press, and the button that says "compared" stands with it and nowhere else (security, 28 December 2026). */
    const numberOpen = async page => assert.deepEqual(await page.evaluate(() => { const n = document.querySelector('#swap-number'), b = document.querySelectorAll('#swap-same'); return [n?.open, document.querySelector('#swap-pair')?.checkVisibility(), b.length, n?.contains(b[0]), document.querySelectorAll('.quiet-line').length] }), [true, true, 1, true, 0])
    test('17. another key with a known name is a warning, and takes the place of nobody', async () => {
        const fake = await M.visitor(); await key(fake.page, 'Lucky Heron', 'fake.png'); await give(fake.page, 'ana.png'); await fake.page.waitForSelector('#swap-letter', { timeout: WAIT }); await fake.page.click('#swap-letter'); await write(fake.page, 'It is me, honest', 'fake-letter.png'); await fake.context.close(); await give(ana.page, 'fake.png'); await ana.page.waitForSelector('#swap-same-name', { timeout: WAIT })
        assert.match(await ana.page.innerText('#swap-same-name'), /Two cards call themselves Lucky Heron, with different keys\./); assert.equal((await contacts(ana.page)).filter(n => n === 'Lucky Heron').length, 2)
        await ana.page.click('#swap-answer'); await ana.page.waitForSelector('#save-answer', { timeout: WAIT }); assert.ok(await ana.page.isVisible('#swap-same-name')); await numberOpen(ana.page)
        await open(ana.page, 'fake-letter.png'); assert.ok(await ana.page.isVisible('#swap-same-name'), 'and under a letter'); await numberOpen(ana.page)
    })
    test('17b. two contacts with one name: the warning stands right above the words, from a letter and from Contacts, and it is the key of this one that it says first', async () => {
        const { page } = ana, size = page.viewportSize(); await page.setViewportSize({ width: 390, height: 664 })
        const said = async print => { const l = page.locator('#letter-write-box .alike'), t = await l.innerText(), [first, ...more] = t.match(/sha256:[0-9a-f]+/g); assert.match(t, /^Look twice: you have more than one contact with a name like this\./); assert.equal(more.length, 1); assert.notEqual(first, more[0]); if (print) assert.equal(first, print); const [a, b] = [await l.boundingBox(), await page.locator('#letter-write').boundingBox()]; assert.ok(a.y + a.height <= b.y && b.y - a.y - a.height < 60, 'right above the words'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) }
        await page.click('#letter-back'); await page.waitForSelector('#letter-write', { timeout: WAIT }); await said()
        await M.go(page, '/contacts/'); await page.waitForSelector('[data-contact]', { timeout: WAIT }); const both = page.locator('[data-contact]', { has: page.locator('h3', { hasText: 'Lucky Heron' }) }); assert.equal(await both.count(), 2)
        for (const i of [0, 1]) { const c = both.nth(i); await c.getByRole('button', { name: 'Write a letter' }).click(); await c.locator('#letter-write').waitFor({ timeout: WAIT }); await said(await c.getAttribute('data-contact')); await page.reload(); await both.nth(1).waitFor({ timeout: WAIT }) }
        if (size) await page.setViewportSize(size)
    })
    test('18. a key for one exchange whose day is over opens nothing any more', async () => {
        await ana.page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); for (const k of await myKeys.list()) await myKeys.put({ ...k, until: Date.now() - 1000 }) })
        assert.deepEqual(await ana.page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).length), 0, 'after its day, the key is gone')
        await open(ana.page, 'l1.png'); assert.match(await ana.page.textContent('#letter-wrong'), /^You have no key in this browser/)
    })
    for (const [n, who, w] of [[19, 'heron', 1280], [20, 'ana', 390]]) test(`${n}. nothing is wider than the page at ${w} px`, async () => { const page = (who === 'heron' ? heron : ana).page; assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) })
    test('21. a card given a second time offers a letter first, and the other things after it (578)', async () => { await give(heron.page, 'ana.png'); await heron.page.waitForSelector('#swap-have', { timeout: WAIT }); assert.ok(await heron.page.isVisible('#swap-letter')); assert.deepEqual(await heron.page.locator('#swap-letter, #swap-write, #swap-answer').evaluateAll(l => l.map(b => [b.id, b.classList.contains('secondary')])), [['swap-letter', false], ['swap-write', true], ['swap-answer', true]]) })
    test('22. a first letter in a browser with no key asks the name and how long, and takes the name typed on that screen', async () => {
        cleo = await M.visitor(); await give(cleo.page, 'heron.png'); await cleo.page.waitForSelector('#swap-letter', { timeout: WAIT }); assert.equal(await cleo.page.innerText('#swap-letter-key'), 'Your key goes with it, so they can write back.'); assert.ok(await cleo.page.evaluate(() => { const [a, b] = ['#swap-letter', '#swap-answer'].map(q => document.querySelector(q)); return !a.classList.contains('secondary') && b.classList.contains('secondary') && a.compareDocumentPosition(b) === 4 }), 'one thing to do first (578)'); await cleo.page.fill('#swap-my-name', 'Cleo Made-Up'); await cleo.page.click('#swap-letter')
        await cleo.page.waitForSelector('#letter-first-name', { timeout: WAIT }); assert.equal(await cleo.page.inputValue('#letter-first-name'), 'Cleo Made-Up'); assert.ok(!await cleo.page.isVisible('#swap-only-key'), 'while one writes, nothing below looks like one more step'); assert.equal(await cleo.page.getAttribute('#letter-how-compare', 'href'), '/learn/what-a-letter-proves/'); assert.match(await cleo.page.innerText('#letter-signed'), /^Your signature goes with it, so that Lucky Heron can be sure that it is from your key\./); assert.ok(await cleo.page.isChecked('#letter-keep-key'))
        await cleo.page.fill('#letter-first-name', ''); await cleo.page.fill('#letter-write', 'Hello Heron'); await cleo.page.click('#letter-make'); assert.equal(await cleo.page.textContent('#letter-write-says'), 'Write the name that they know you by.')
        await cleo.page.fill('#letter-first-name', 'Cleo Made-Up'); await cleo.page.check('#letter-once'); await write(cleo.page, 'Hello Heron', 'l8.png'); assert.equal(await cleo.page.locator('#letter-first-name').count(), 0, 'asked once'); assert.equal(await cleo.page.getByText('Your key, made now').count(), 0, 'and no title stays with nothing under it'); assert.equal(await cleo.page.innerText('#letter-answer-here'), 'Their answer opens in this browser, where your key is.')
        const k = await cleo.page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).map(x => [x.name, !!x.until])); assert.deepEqual(k, [['Cleo Made-Up', true]])
    })
    test('23. under a letter not compared yet: the number for both keys, the same as theirs, and We compared it', async () => {
        await open(heron.page, 'l8.png'); assert.equal(await heron.page.textContent('#letter-title'), 'A letter from somebody who calls themselves Cleo Made-Up')
        const digits = t => t.replace(/\D/g, ''), here = digits(await heron.page.textContent('#swap-pair')); assert.equal(here.length, 40)
        await cleo.page.goto(M.origin + '/contacts/'); await cleo.page.locator('.person', { hasText: 'Lucky Heron' }).locator('.about-key summary').click(); assert.equal(digits(await cleo.page.locator('.person', { hasText: 'Lucky Heron' }).locator('.compare').first().innerText()), here)
        assert.equal(await heron.page.innerText('.swap-compare-box .quiet-line'), "For something important, call Cleo Made-Up: you both find the same number in Contacts, under each other's name."); await heron.page.click('.swap-compare-box .quiet-line'); await heron.page.click('#swap-same'); await heron.page.waitForSelector('#swap-compared', { timeout: WAIT }); assert.equal(await heron.page.textContent('#letter-title'), 'A letter from Cleo Made-Up, compared'); assert.equal(await heron.page.getByText('Not compared yet').count(), 0, 'and nothing on the screen says the opposite (#577)')
        await cleo.context.close()
    })
    test('24. the use case Write to each other: its box makes a card, with the name first (576 P1)', async () => {
        const dora = await M.visitor({ viewport: { width: 390, height: 844 } }); await M.go(dora.page, '/use-cases/write-to-each-other/'); assert.equal(await dora.page.textContent('h1'), 'Write to each other')
        await dora.page.click('#letter-start'); await dora.page.waitForSelector('#swap-first-name', { timeout: WAIT }); await dora.page.fill('#swap-first-name', 'Dora Made-Up'); await dora.page.click('#swap-make')
        await dora.page.waitForSelector('#swap-picture img', { timeout: WAIT }); assert.ok(await dora.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(dora.faults ?? [], []); await dora.context.close()
    })
    test('25. after a clear and a backup, a letter for the old card says so, and does not call the letter changed (574)', async () => {
        const erin = await M.visitor(); await key(erin.page, 'Erin Made-Up', 'erin.png'); await erin.page.waitForSelector('#swap-backup-card', { timeout: WAIT })
        writeFileSync(at('erin-backup.txt'), (await M.saved(erin.page, () => erin.page.click('#swap-save-backup'))).body); await erin.page.waitForSelector('#swap-backup .words', { timeout: WAIT }); const words = (await erin.page.textContent('#swap-backup .words')).trim(), [fingerprint] = await erin.page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).map(k => k.fingerprint)); await erin.context.close()
        await give(heron.page, 'erin.png'); await heron.page.waitForSelector('#swap-letter', { timeout: WAIT }); await heron.page.click('#swap-letter'); await write(heron.page, 'For your old card', 'l9.png')
        const back = await M.visitor(); await M.go(back.page, '/keys/'); await back.page.locator('summary', { hasText: 'I have a backup of my key' }).click(); writeFileSync(at('erin-key-only.txt'), readFileSync(at('erin-backup.txt'), 'utf8').split('\n').filter((l, i, all) => !(/^s\.\S+$/.test(l) && all.slice(0, i).some(x => /^s\.\S+$/.test(x)))).join('\n')); await back.page.setInputFiles('#backup-file', at('erin-key-only.txt')); await back.page.fill('#backup-phrase', words); await back.page.click('button:has-text("Bring my key back")')          // the key block alone: the card stays gone
        const kept = async () => back.page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).map(k => k.fingerprint))
        for (let i = 0; i < 100 && !(await kept()).length; i++) await back.page.waitForTimeout(200)
        assert.deepEqual(await kept(), [fingerprint], 'a file of a swap, with two blocks, brings the same key back: ' + await back.page.textContent('#backup-says'))
        await key(back.page, 'Erin Made-Up', 'erin-new.png'); await open(back.page, 'l9.png')
        assert.equal(await back.page.textContent('#letter-wrong'), 'This letter was not written for your card. It may be for an earlier card of yours, from before this browser was cleared, or a letter for somebody else that was sent on to you. Nothing was opened. Ask the writer to write again, to your card.')
        assert.equal(await back.page.getAttribute('#letter-help', 'href'), '/learn/problems/letter/#gone'); await back.context.close()
    })
    for (const [w, hgt] of [[320, 640], [390, 844], [1280, 900]]) test(`26. Write to each other at ${w} x ${hgt}: For one person and Open one both in the first screen, no sideways scroll (601)`, async () => {
        const v = await M.visitor({ viewport: { width: w, height: hgt } }); await M.go(v.page, '/use-cases/write-to-each-other/')
        for (const id of ['#letter-start', '#letter-open']) { const b = await v.page.locator(id).boundingBox(); assert.ok(b && b.y >= 0 && b.y + b.height <= hgt && b.x + b.width <= w, `${id} at ${JSON.stringify(b)}`) }
        assert.ok(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await v.context.close()
    })
    test('27. Open a letter by keyboard, and the address in the example, reach the picture chooser of /open/ (601)', async () => {
        const v = await M.visitor(); await M.go(v.page, '/use-cases/write-to-each-other/'); await v.page.focus('#letter-new'); await v.page.keyboard.press('Tab'); assert.equal(await v.page.evaluate(() => document.activeElement.id), 'letter-open')
        await Promise.all([v.page.waitForURL('**/open/'), v.page.keyboard.press('Enter')]); await v.page.waitForSelector('#open-picture', { state: 'attached', timeout: WAIT })
        await M.go(v.page, '/use-cases/write-to-each-other/'); await Promise.all([v.page.waitForURL('**/open/'), v.page.locator('.g-chat a[href="/open/"]').first().click()]); await v.page.waitForSelector('#open-picture', { state: 'attached', timeout: WAIT }); await v.context.close()
    })
    test('28. Make my card still starts with the name, and with a card already it shows that card (601)', async () => {
        const v = await M.visitor(); await v.context.route('**/send/send-api.js', async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.continue() }, { times: 1 })          // pressed before the API is here: the press is not lost
        await M.go(v.page, '/use-cases/write-to-each-other/'); await v.page.click('#letter-start'); await v.page.waitForSelector('#swap-first-name', { timeout: WAIT })
        await v.page.fill('#swap-first-name', 'Gale Made-Up'); await v.page.click('#swap-make'); await v.page.waitForSelector('#swap-picture img', { timeout: WAIT })
        await M.go(v.page, '/use-cases/write-to-each-other/'); await v.page.click('#letter-start'); await v.page.waitForSelector('#swap-picture img', { timeout: WAIT }); assert.equal(await v.page.locator('#swap-first-name').count(), 0, 'no second name step'); await v.context.close()
    })
    test('28b. the page that says "drop it here" takes their answer: dropped, pasted or chosen, in both languages; one press goes on to write to them (#844)', async () => {
        const you = await M.visitor({ viewport: { width: 390, height: 844 } }), them = await M.visitor(), P = you.page, at = async pt => { await M.go(P, (pt ? '/pt' : '') + '/use-cases/write-to-each-other/'); await P.click('#letter-start'); if (!pt) { await P.fill('#swap-first-name', 'Ana', { timeout: WAIT }); await P.click('#swap-make') } await P.waitForSelector('#swap-picture img', { timeout: WAIT }) }
        await at(); const card = (await M.saved(P, () => P.click('#save-card'))).body; await M.toOpen(them.page); await them.page.setInputFiles('#open-picture', M.picture(card)); await them.page.fill('#swap-my-name', 'Rui', { timeout: WAIT }); await them.page.click('#swap-answer'); await them.page.waitForSelector('#save-answer', { timeout: WAIT }); const answer = (await M.saved(them.page, () => them.page.click('#save-answer'))).body
        const give = how => P.evaluate(([how, data]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], 'my-answer.png', { type: 'image/png' })); const to = document.querySelector('#swap-title'); return !to.dispatchEvent(how === 'paste' ? new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: d }) : new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })) }, [how, answer.toString('base64')])
        assert.ok(await P.isVisible('#swap-choose-answer'), 'on a phone there is something to press'); const [chooser] = await Promise.all([P.waitForEvent('filechooser', { timeout: WAIT }), P.click('#swap-step-answer')]); assert.equal(await chooser.element().getAttribute('id'), 'swap-answer-file')
        await P.setInputFiles('#swap-answer-file', M.picture(await P.locator('h1').screenshot())); await P.waitForFunction(() => /There is no key and no letter in this picture/.test(document.querySelector('#swap-answer-says')?.textContent ?? ''), null, { timeout: WAIT }); assert.ok(await P.isVisible('#swap-choose-answer'), 'and it still asks for the right one')
        for (const [pt, how] of [[false, 'drop'], [true, 'paste']]) { if (pt) await at(pt); assert.ok(await give(how), `${how}: the page takes it`); await P.waitForSelector('#swap-keep', { timeout: WAIT }); assert.match(await P.innerText('#swap-title'), /Rui/) }
        await at(true); await P.setInputFiles('#swap-answer-file', M.picture(answer)); await P.click('#swap-keep', { timeout: WAIT }); await P.waitForURL('**/pt/send/', { timeout: WAIT }); await P.waitForFunction(() => /Rui/.test(document.querySelector('#to-notice')?.textContent ?? ''), null, { timeout: WAIT })
        assert.deepEqual([...you.faults, ...them.faults], []); assert.deepEqual(you.sent.filter(r => !/^(GET|HEAD) /.test(r)), [], 'nothing is sent'); await you.context.close(); await them.context.close()
    })
    test('28d. a letter is an answer too: whoever gets a key is offered first to write one, and "Choose what they sent you" opens it, here and on the home page; one for somebody else is said, and the key stays (cl-2.send.crm, 1 January 2027)', async () => {
        const you = await M.visitor({ viewport: { width: 390, height: 844 } }), other = await M.visitor(), P = you.page, TEXT = 'The boat leaves at noon on Sunday.'
        const start = async (page, at) => { await M.go(page, at); if (at.endsWith('/use-cases/write-to-each-other/')) await page.click('#letter-start'); else await page.evaluate(() => document.querySelector('#swap-keys').click()); await page.waitForSelector('#swap-first-name, #swap-picture img', { timeout: WAIT }) }
        const cardOf = async (page, name) => { await start(page, '/use-cases/write-to-each-other/'); await page.fill('#swap-first-name', name); await page.click('#swap-make'); await page.waitForSelector('#swap-picture img', { timeout: WAIT }); return (await M.saved(page, () => page.click('#save-card'))).body }
        const letterTo = async (card, from) => { const v = await M.visitor(), { page } = v; await M.toOpen(page); await page.setInputFiles('#open-picture', M.picture(card)); await page.click('#swap-letter', { timeout: WAIT }); await page.fill('#letter-first-name', from, { timeout: WAIT }); await page.fill('#letter-write', TEXT); await page.getByRole('button', { name: 'Make the letter' }).click(); const save = page.getByRole('button', { name: 'Save the picture' }); await save.waitFor({ timeout: WAIT }); const { body } = await M.saved(page, () => save.click()); await v.context.close(); return body }
        const mine = await letterTo(await cardOf(P, 'Ana'), 'Rui'), theirs = await letterTo(await cardOf(other.page, 'Carla'), 'Rui')
        for (const at of ['/use-cases/write-to-each-other/', '/pt/use-cases/write-to-each-other/', '/', '/pt/']) {
            await start(P, at); await P.setInputFiles('#swap-answer-file', M.picture(theirs)); await P.waitForSelector('#letter-wrong', { timeout: WAIT }); assert.ok(await P.isVisible('#swap-choose-answer') && await P.isVisible('#save-card'), `${at}: my key and the button stay`); assert.ok(!(await P.innerText('main')).includes(TEXT))
            await P.setInputFiles('#swap-answer-file', M.picture(mine)); await P.waitForSelector('#letter-text', { timeout: WAIT }); assert.equal(await P.innerText('#letter-text'), TEXT, at); assert.match(await P.innerText('#letter-title'), /Rui/); assert.ok(await P.isVisible('#letter-back'), 'and one press writes back'); assert.equal(await P.evaluate(() => document.activeElement.id), 'letter-title')
            assert.equal(await P.locator('#swap-answer-file, #letter-wrong').count(), 0); assert.ok(await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: no sideways scroll`)
        }
        assert.deepEqual([...you.faults, ...other.faults], []); await you.context.close(); await other.context.close()
    })
    test('28c. under a message from somebody in the contacts there is a way to answer, and the answer opens for them (#844)', async () => {
        const you = await M.visitor(), them = await M.visitor({ viewport: { width: 390, height: 844 } }), P = you.page, Q = them.page
        await M.go(P, '/use-cases/write-to-each-other/'); await P.click('#letter-start'); await P.fill('#swap-first-name', 'Ana', { timeout: WAIT }); await P.click('#swap-make'); await P.waitForSelector('#swap-picture img', { timeout: WAIT }); const card = (await M.saved(P, () => P.click('#save-card'))).body
        await M.toOpen(Q); await Q.setInputFiles('#open-picture', M.picture(card)); await Q.fill('#swap-my-name', 'Rui', { timeout: WAIT }); await Q.click('#swap-answer'); await Q.waitForSelector('#save-answer', { timeout: WAIT }); const answer = (await M.saved(Q, () => Q.click('#save-answer'))).body
        await P.setInputFiles('#swap-answer-file', M.picture(answer)); await P.click('#swap-keep', { timeout: WAIT }); await P.waitForURL('**/send/', { timeout: WAIT }); await P.waitForFunction(() => /Rui/.test(document.querySelector('#to-notice')?.textContent ?? ''), null, { timeout: WAIT })
        await P.fill('#start-text', 'Can you come on Tuesday?'); await P.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT }); const message = (await M.saved(P, () => P.click('#live-save'))).body
        await M.toOpen(Q); await Q.setInputFiles('#open-picture', M.picture(message)); await Q.waitForSelector('#secret-text', { timeout: WAIT }); assert.equal(await Q.innerText('#secret-back'), 'Write back to Ana (not compared)'); assert.ok(await Q.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await Q.click('#secret-back'); await Q.fill('.letter-place textarea', 'Tuesday at ten is fine.', { timeout: WAIT }); await Q.getByRole('button', { name: 'Make the letter' }).click(); const save = Q.locator('.letter-place').getByRole('button', { name: 'Save the picture' }); await save.waitFor({ timeout: WAIT }); const back = (await M.saved(Q, () => save.click())).body
        await M.toOpen(P); await P.setInputFiles('#open-picture', M.picture(back)); await P.waitForFunction(() => /Tuesday at ten is fine\./.test(document.querySelector('#open-box').innerText), null, { timeout: WAIT })
        await Q.click('#close-secret'); assert.equal(await Q.locator('#secret-back').count(), 0, 'closed: the way back goes with the message')
        const other = await M.visitor(); await M.toOpen(other.page); await other.page.setInputFiles('#open-picture', M.picture(message)); await other.page.waitForFunction(() => /their key is not in this browser/.test(document.querySelector('main').innerText), null, { timeout: WAIT }); assert.equal(await other.page.locator('#secret-back').count(), 0)
        assert.deepEqual([...you.faults, ...them.faults], []); for (const v of [you, them, other]) await v.context.close()
    })
    test('no faults on the console of either browser', () => { assert.deepEqual([...ana.faults ?? [], ...heron.faults ?? []], []) })
})
