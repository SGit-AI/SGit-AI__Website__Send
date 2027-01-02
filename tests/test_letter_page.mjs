/* test_letter_page.mjs: a letter on the site (Issues__Send #574): made for Ben's card, drawn as the envelope with a stamp, and given to /open/, to the box at the
 * top of the home page, to another browser and to /secret/. Every name, key and word is made up.   node --test tests/test_letter_page.mjs   (see browser.mjs) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import * as M from './browser.mjs'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'

const kc = await import(path.join(M.ROOT, 'website/assets/secret/key-card.mjs')), L = await import(path.join(M.ROOT, 'website/assets/secret/letter.mjs'))
const { send, WAIT } = M, TEXT = 'The made-up door code is 4071. Olá!'
const fromB64 = t => Uint8Array.from(Buffer.from(t.replace(/-/g, '+').replace(/_/g, '/'), 'base64'))
const home = async page => { await page.goto(M.origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }
/** A key in this browser, with its card, made by "Swap keys with somebody". Gives the card's bytes. */
async function keyOf(page, name) {
    await home(page); await page.click('#swap-keys'); await page.waitForSelector('#swap-first-name', { timeout: WAIT }); await page.fill('#swap-first-name', name); await page.click('#swap-make')
    await page.waitForSelector('#swap-picture img', { timeout: WAIT })
    return fromB64(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list())[0].card))
}
/** The picture of a letter, drawn by the site's engine in a page, as PNG. */
async function drawn(page, letter) {
    const b64 = await page.evaluate(async bytes => {
        const [{ drawCard }, { STAMPED }, { toPng }] = await Promise.all(['drawn/engine', 'drawn/stamp', 'drawn/png'].map(f => import(`/assets/secret/${f}.mjs`)))
        const canvas = document.createElement('canvas'); drawCard(canvas, { bytes: Uint8Array.from(bytes), drawing: STAMPED, mood: 0, words: { title: 'A letter for one person', who: 'Only their key opens it.', how: 'Open it at send.sgit.ai/open/', note: 'Anybody can print these words. The page checks.', until: 'Beta.' } })
        const blob = await toPng(canvas); return btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())))
    }, [...L.toStrip(letter)])
    return Buffer.from(b64, 'base64')
}

before(M.start); after(M.end)
describe('a letter, opened where a key is', () => {
    let ben, picture, ana, firstAsk, benCard
    before(async () => {
        ben = await M.visitor(); const card = await keyOf(ben.page, 'Ben Made-Up'), to = await kc.readCard(card); benCard = card
        const p = await send.keys.makeKeyPair(), s = await kc.makeSigningKey(), mine = await kc.makeCard({ encryptKey: p.publicKey, signing: s, name: 'Ana Made-Up' }); ana = { card: mine, read: await kc.readCard(mine), p, s }
        const { bytes, ask } = await L.writeLetter({ send, kc, mine: { card: mine, signingKey: s.privateKey }, to, text: TEXT }); assert.equal(bytes.length, 2469); firstAsk = ask
        picture = await drawn(ben.page, bytes)
    })
    after(async () => { await ben?.context.close() })
    test('on /open/: the text, what it proves and what not, and the writer in the contacts, not compared yet', async () => {
        const { page } = ben; await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png')); await page.waitForSelector('#letter-text', { timeout: WAIT })
        assert.equal(await page.textContent('#letter-text'), TEXT); assert.equal(await page.textContent('#letter-title'), 'A letter from somebody who calls themselves Ana Made-Up')
        const ticks = await page.locator('#letter-ticks li').allTextContents(); assert.deepEqual(ticks, ['Only your key opens it, and it was written for your key.', 'Signed with the key inside it: nobody changed it on the way.', 'You have Ana Made-Up in your contacts now.'])
        assert.ok(await page.isVisible('#letter-stamp'), 'the pattern of the key, drawn from the checked key'); assert.match(await page.textContent('.letter-stamp-box'), /^The stamp helps you recognise a key\. It is not a proof: only the number you compare together is\.$/)
        assert.equal(await page.locator('#letter-place a[href="/learn/letters/"]').count(), 0, 'that page is about the cards of 555, not about letters'); assert.match(await page.textContent('#letter-compare'), /^The signature says that the letter and the key inside it come from the same person, and not who that is\. To be sure, compare the number/)
        assert.ok((await page.evaluate(async () => (await import('/assets/app/keystore.js')).contacts.list())).some(c => c.name === 'Ana Made-Up' && c.card), 'kept with her card')
        assert.deepEqual(ben.faults ?? [], [])
    })
    test('"Open something else" after a letter, and after a key card: the page takes the next picture, and does not stand there empty (#818)', async () => {
        const { page } = ben, ready = async () => { assert.ok(await page.isVisible('#choose-picture'), 'the button for a picture'); assert.ok(await page.isVisible('#manual')); assert.ok(await page.isHidden('#link-title')); assert.equal(await page.innerText('#open-box'), '') }
        await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png')); await page.waitForSelector('#letter-text', { timeout: WAIT }); await page.click('#another'); await ready()
        await page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png')); await page.waitForSelector('#letter-text', { timeout: WAIT }); assert.equal(await page.textContent('#letter-text'), TEXT, 'and it opens')
        const key = await page.evaluate(async bytes => { const { drawKeyCard } = await import('/assets/secret/key-card-paper.mjs'), { withMark } = await import('/assets/secret/carry.mjs'), c = document.createElement('canvas'); drawKeyCard(c, { bytes: withMark('card.', Uint8Array.from(bytes)), name: 'Ana Made-Up' }); return c.toDataURL().split(',')[1] }, [...ana.card])
        await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(Buffer.from(key, 'base64'), 'a-key.png')); await page.waitForSelector('#swap-place *', { timeout: WAIT }); await page.click('#another'); await ready()
    })
    test('the same letter again: said so, and in the box at the top of the home page', async () => {
        const { page } = ben; await home(page); await page.setInputFiles('#file', M.picture(picture, 'a-letter.png')); await page.waitForSelector('#letter-text', { timeout: WAIT })
        assert.equal(await page.textContent('#letter-text'), TEXT); assert.equal(await page.textContent('#letter-again'), 'You opened this same letter before.'); assert.equal(await page.textContent('#letter-title'), 'A letter from Ana Made-Up, in your contacts', 'they stand there since the first letter (#1046, 14)'); assert.equal(await page.getAttribute('#letter-again', 'class'), 'muted', 'a quiet line, not an error')
    })
    test('a contact with a name that Ben gave: the title has that name; and a letter with another card under a known key is of nobody in the contacts (#1046, 14)', async () => {
        const { page } = ben, call = name => page.evaluate(async name => { const { contacts } = await import('/assets/app/keystore.js'), c = (await contacts.list()).find(c => c.card); await contacts.put({ ...c, name }) }, name), title = async (bytes, name) => { await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(bytes, name)); await page.waitForSelector('#letter-text', { timeout: WAIT }); return page.textContent('#letter-title') }
        await M.go(page, '/contacts/'); await call('Ana of the choir'); assert.equal(await title(picture, 'a-letter.png'), 'A letter from Ana of the choir, in your contacts')
        const s = await kc.makeSigningKey(), other = await kc.makeCard({ encryptKey: ana.p.publicKey, signing: s, name: 'Ana Made-Up' }), { bytes } = await L.writeLetter({ send, kc, mine: { card: other, signingKey: s.privateKey }, to: await kc.readCard(benCard), text: 'Made up, with another key that signs' })
        assert.equal(await title(await drawn(page, bytes), 'other.png'), 'A letter from somebody who calls themselves Ana Made-Up'); await M.go(page, '/contacts/'); await call('Ana Made-Up'); assert.deepEqual(ben.faults ?? [], [])
    })
    test('Write back: Ben answers under the letter, the picture carries the number of hers, and her key opens it', async () => {
        const { page } = ben; await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png')); await page.waitForSelector('#letter-back', { timeout: WAIT })
        await page.click('#letter-back'); await page.waitForSelector('#letter-write', { timeout: WAIT }); assert.match(await page.textContent('#letter-signed'), /can show others that your key signed it/); assert.match(await page.textContent('#letter-not-compared'), /^Only the key that you have for Ana Made-Up opens it\. You have not checked with them that it is theirs\. If it matters, read the number together on a call\. How to compare$/)
        assert.ok(await page.isHidden('#letter-names-note')); await page.check('#letter-names'); assert.match(await page.textContent('#letter-names-note'), /^Your name, their name and your stamp are shown on the picture\. Anyone who sees two of your letters can tell they come from the same key\.$/)
        await page.fill('#letter-write', 'Made-up answer: Friday works.'); await page.click('#letter-make'); await page.waitForSelector('#letter-picture', { timeout: WAIT })
        const { body } = await M.saved(page, () => page.click('#letter-save'))
        const bytes = await page.evaluate(async b64 => { const [{ loadPicture }, { readPicture }] = await Promise.all([import('/assets/secret/picture.mjs'), import('/assets/secret/kinds/index.mjs')]); const p = await loadPicture(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])); try { return [...await readPicture(p)] } finally { p.close() } }, body.toString('base64'))
        const got = await L.readLetter({ send, kc, bytes: L.fromStrip(Uint8Array.from(bytes)), me: ana.read, privateKey: ana.p.privateKey })
        assert.equal(got.text, 'Made-up answer: Friday works.'); assert.equal(got.card.name, 'Ben Made-Up'); assert.deepEqual(got.record.echo, firstAsk, 'it gives back the number of her letter')
    })
    test('written on a page in Portuguese, the picture of the letter is in Portuguese too, with every word on it (#820)', async () => {
        const v = await M.visitor(), { page } = v; await page.addInitScript(() => { window.drawnWords = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { window.drawnWords.push(s); return f.call(this, s, ...a) } })
        const key = await ben.page.evaluate(async bytes => { const { drawKeyCard } = await import('/assets/secret/key-card-paper.mjs'), { withMark } = await import('/assets/secret/carry.mjs'), c = document.createElement('canvas'); drawKeyCard(c, { bytes: withMark('card.', Uint8Array.from(bytes)), name: 'Ana Made-Up' }); return c.toDataURL().split(',')[1] }, [...ana.card])
        await M.go(page, '/open/?lang=pt'); await page.waitForFunction(() => document.documentElement.lang.startsWith('pt') && globalThis.sgWords, null, { timeout: WAIT }); await page.setInputFiles('#open-picture', M.picture(Buffer.from(key, 'base64'), 'a-key.png')); await page.waitForSelector('#swap-letter', { timeout: WAIT }); await page.fill('#swap-my-name', 'Rui Made-Up'); await page.click('#swap-letter'); await page.waitForSelector('#letter-write', { timeout: WAIT })
        const list = Object.assign({}, ...['shared-picture', 'every-words', 'every-page'].map(f => JSON.parse(readFileSync(path.join(M.ROOT, `website/lang/pt/${f}.json`), 'utf8')))), { envelope } = await import(path.join(M.ROOT, 'website/assets/secret/drawn/stamp.mjs')), ours = [...envelope().says, 'A message', 'for one person', 'My public key', 'the stamp', 'My signature', 'the seal']
        for (const names of [false, true]) {
            if (names) await page.check('#letter-names'); await page.fill('#letter-write', TEXT); await page.evaluate(() => { window.drawnWords = [] }); await page.click('#letter-make'); await page.waitForFunction(() => document.querySelector('#letter-made canvas') && window.drawnWords.length > 10 && !document.querySelector('#letter-make').disabled, null, { timeout: WAIT })
            const on = await page.evaluate(() => window.drawnWords), { title, who, how, note } = L.letterWords(names ? { from: 'Rui Made-Up', to: 'Ana Made-Up' } : {})
            for (const s of [title, who, how, note, ...ours]) { assert.ok(!on.includes(s), `still in English: ${s}`); const pt = list[s] ?? list[s.replace('Ana Made-Up', '{}').replace('Rui Made-Up', '{}')]; assert.ok(pt, `no Portuguese for: ${s}`); assert.ok(on.includes(pt.replace('{!}', names && s === who ? 'Rui Made-Up' : 'Ana Made-Up')), `not on the picture: ${pt}`) }
        }
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('from the contacts: a contact with a card has "Write a letter"', async () => {
        const { page } = ben; await M.go(page, '/contacts/'); await page.waitForSelector('button[aria-label="Write a letter to Ana Made-Up"]', { timeout: WAIT }); await page.click('button[aria-label="Write a letter to Ana Made-Up"]')
        await page.waitForSelector('#letter-write', { timeout: WAIT }); assert.equal(await page.textContent('#letter-write-box h3'), 'A letter to Ana Made-Up')
        const shown = await page.locator('.person', { hasText: 'Ana Made-Up' }).locator('dd.compare').textContent(), want = (await kc.pairCompare(await kc.readCard(benCard), ana.read)).join(' ')
        assert.equal(shown, want, 'the number of both keys, the one that she sees too, and not the number of her key alone')
    })
    test('with the program for agents (A5): a letter of the program opens on the page, and a letter of the page opens in the program', async () => {
        const dir = mkdtempSync(path.join(tmpdir(), 'letters-')), PROGRAM = path.join(M.ROOT, 'website/static/test-agents/letters.mjs'), run = (...a) => execFileSync('node', [PROGRAM, ...a], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir } })
        const { keyPicture } = await import(PROGRAM), { page } = ben
        writeFileSync(path.join(dir, 'ben.png'), await keyPicture(fromB64(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list())[0].card))))
        run('key', 'bot', 'Agent Made-Up'); writeFileSync(path.join(dir, 't.txt'), 'Made-up words from code.'); run('write', 'bot', 'ben.png', 't.txt', 'l.png')
        await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(readFileSync(path.join(dir, 'l.png')), 'l.png')); await page.waitForSelector('#letter-text', { timeout: WAIT })
        assert.equal(await page.textContent('#letter-text'), 'Made-up words from code.'); assert.equal(await page.textContent('#letter-title'), 'A letter from somebody who calls themselves Agent Made-Up')
        await page.click('#letter-back'); await page.fill('#letter-write', 'Made-up answer from the page.'); await page.click('#letter-make'); await page.waitForSelector('#letter-picture', { timeout: WAIT })
        const { body } = await M.saved(page, () => page.click('#letter-save')); writeFileSync(path.join(dir, 'back.png'), body)
        const opened = run('open', 'bot', 'back.png'); assert.match(opened, /They call themselves "Ben Made-Up"/); assert.match(opened, /It answers your last letter: the number came back\./); assert.match(opened, /Made-up answer from the page\./)
    })
    test('another browser, with a key of its own: for another key, nothing opened; with no key: said so', async () => {
        const mal = await M.visitor(); await keyOf(mal.page, 'Mal Made-Up'); await M.go(mal.page, '/open/'); await mal.page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png'))
        await mal.page.waitForSelector('#letter-wrong', { timeout: WAIT }); assert.equal(await mal.page.textContent('#letter-wrong'), L.SAY.forOther); assert.equal(await mal.page.getAttribute('#letter-help', 'href'), '/learn/problems/letter/#other'); assert.equal(await mal.page.locator('#letter-text').count(), 0)
        const nobody = await M.visitor(); await M.go(nobody.page, '/open/'); await nobody.page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png'))
        await nobody.page.waitForSelector('#letter-wrong', { timeout: WAIT }); assert.match(await nobody.page.textContent('#letter-wrong'), /^You have no key in this browser/); assert.equal(await nobody.page.getAttribute('#letter-help', 'href'), '/learn/problems/letter/#browser'); assert.match(await nobody.page.innerText('#letter-no-backup'), /Without one, nobody can open this letter\.$/)
        for (const visitor of [mal, nobody]) assert.equal(await visitor.page.textContent('#link-title'), 'A letter', 'not for you: the page cannot know that yet (Issues__Send #722)')
        const messages = [await nobody.page.innerText('#letter-wrong'), await mal.page.innerText('#letter-wrong'), L.SAY.damaged, L.SAY.changed, L.SAY.broken]
        assert.match(messages[0], /This letter may be for somebody else\. If it is for you,/)
        assert.equal(await nobody.page.locator('#letter-text').count(), 0)
        await M.go(nobody.page, '/learn/problems/letter/')
        const help = await nobody.page.innerText('main')
        for (const message of messages) assert.ok(help.includes(message), message)
        await M.go(nobody.page, '/keys/?backup'); await nobody.page.waitForSelector('#backup[open] #backup-file', { timeout: WAIT })          // the way back is open at once (#577)
        await mal.context.close(); await nobody.context.close()
    })
    test('on /secret/: a letter is no secret, and the page says where it opens', async () => {
        const v = await M.visitor(); await M.go(v.page, '/secret/'); await v.page.setInputFiles('#file', M.picture(picture, 'a-letter.png')); await v.page.waitForSelector('#open-error p', { timeout: WAIT })
        assert.match(await v.page.innerText('#open-error'), /This is a letter, and not a secret\.[\s\S]*Go to the page Open/)
        const message = await v.page.locator('#open-error p').first().innerText()
        const helpLink = await v.page.getAttribute('#open-error a', 'href')
        assert.equal(helpLink, '/learn/problems/letter/#open')
        await M.go(v.page, helpLink)
        assert.ok((await v.page.innerText('main')).includes(message))
        await v.context.close()
    })
})
