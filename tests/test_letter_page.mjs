/* test_letter_page.mjs: a letter on the site (Issues__Send #574): made for Ben's card, drawn as the envelope with a stamp, and given to /open/, to the box at the
 * top of the home page, to another browser and to /secret/. Every name, key and word is made up.   node --test tests/test_letter_page.mjs   (see browser.mjs) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import * as M from './browser.mjs'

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
    let ben, picture, ana
    before(async () => {
        ben = await M.visitor(); const card = await keyOf(ben.page, 'Ben Made-Up'), to = await kc.readCard(card)
        const p = await send.keys.makeKeyPair(), s = await kc.makeSigningKey(), mine = await kc.makeCard({ encryptKey: p.publicKey, signing: s, name: 'Ana Made-Up' }); ana = { card: mine }
        const { bytes } = await L.writeLetter({ send, kc, mine: { card: mine, signingKey: s.privateKey }, to, text: TEXT }); assert.equal(bytes.length, 2469)
        picture = await drawn(ben.page, bytes)
    })
    after(async () => { await ben?.context.close() })
    test('on /open/: the text, what it proves and what not, and the writer in the contacts, not compared yet', async () => {
        const { page } = ben; await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png')); await page.waitForSelector('#letter-text', { timeout: WAIT })
        assert.equal(await page.textContent('#letter-text'), TEXT); assert.equal(await page.textContent('#letter-title'), 'A letter from somebody who calls themselves Ana Made-Up')
        const ticks = await page.locator('#letter-ticks li').allTextContents(); assert.deepEqual(ticks, ['Only your key opens it, and it was written for your key.', 'Signed with the key inside it: nobody changed it on the way.', 'Ana Made-Up is in your contacts now, not compared yet.'])
        assert.ok(await page.isVisible('#letter-stamp'), 'the pattern of the key, drawn from the checked key'); assert.match(await page.textContent('.letter-stamp-box'), /^The stamp helps you recognise a key\. It is not a proof: only the number you compare together is\.$/)
        assert.equal(await page.getAttribute('a[href="/learn/letters/"]', 'href'), '/learn/letters/'); assert.match(await page.textContent('#letter-compare'), /^Not compared yet/)
        assert.ok((await page.evaluate(async () => (await import('/assets/app/keystore.js')).contacts.list())).some(c => c.name === 'Ana Made-Up' && c.card), 'kept with her card')
        assert.deepEqual(ben.faults ?? [], [])
    })
    test('the same letter again: said so, and in the box at the top of the home page', async () => {
        const { page } = ben; await home(page); await page.setInputFiles('#file', M.picture(picture, 'a-letter.png')); await page.waitForSelector('#letter-text', { timeout: WAIT })
        assert.equal(await page.textContent('#letter-text'), TEXT); assert.equal(await page.textContent('#letter-again'), 'You opened this same letter before.')
    })
    test('another browser, with a key of its own: for another key, nothing opened; with no key: said so', async () => {
        const mal = await M.visitor(); await keyOf(mal.page, 'Mal Made-Up'); await M.go(mal.page, '/open/'); await mal.page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png'))
        await mal.page.waitForSelector('#letter-wrong', { timeout: WAIT }); assert.equal(await mal.page.textContent('#letter-wrong'), L.SAY.forOther); assert.equal(await mal.page.locator('#letter-text').count(), 0)
        const nobody = await M.visitor(); await M.go(nobody.page, '/open/'); await nobody.page.setInputFiles('#open-picture', M.picture(picture, 'a-letter.png'))
        await nobody.page.waitForSelector('#letter-wrong', { timeout: WAIT }); assert.match(await nobody.page.textContent('#letter-wrong'), /^You have no key in this browser/)
        await mal.context.close(); await nobody.context.close()
    })
    test('on /secret/: a letter is no secret, and the page says where it opens', async () => {
        const v = await M.visitor(); await M.go(v.page, '/secret/'); await v.page.setInputFiles('#file', M.picture(picture, 'a-letter.png')); await v.page.waitForSelector('#open-error p', { timeout: WAIT })
        assert.match(await v.page.innerText('#open-error'), /This is a letter, and not a secret\.[\s\S]*Go to the page Open/); await v.context.close()
    })
})
