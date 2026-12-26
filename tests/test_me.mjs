/* test_me.mjs: /me/, the drawing of Your Send (Issues__Send #488, #489). Four moments walked through with the keyboard and the mouse, at 390 and
 * 320 pixels, scrolled; and that the drawing asks for no passkey, sends nothing and keeps nothing. Every name and word is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_me.mjs         AXE=<axe-core> adds the accessibility check, SHOTS=<folder> keeps pictures */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
const { visitor, go, says, look } = M
before(M.start); after(M.end)

const WORDS = 'river candle orbit maple quiet harbour velvet stone', CODE = 'LOAK-LSXP-CQ4V-5A5I-ZXZB-OPDB-QY'
const clean = v => assert.deepEqual(v.faults, [])
const h2 = page => page.innerText('#me h2')
/** A visitor whose browser records any use of a passkey, so that a test can show there was none. */
async function drawing(viewport = { width: 390, height: 844 }, moment = '') {
    const v = await visitor({ viewport }), { page } = v
    await v.context.addInitScript(() => { window.asked = []; for (const f of ['get', 'create']) if (navigator.credentials) navigator.credentials[f] = async () => { window.asked.push(f); throw new Error('no') } })
    await go(page, '/me/'); await page.waitForSelector('#me h2'); if (moment) await page.click(`[data-moment=${moment}]`)
    v.before = await page.evaluate(() => Object.keys(localStorage).sort()); return v          // what the tests themselves and the theme of the site put there
}
/** Nothing asked for, nothing sent beyond the page itself, nothing kept. */
async function nothing(v) {
    const { page } = v
    assert.deepEqual(await page.evaluate(() => window.asked), [], 'no passkey was asked for')
    assert.deepEqual(v.sent.filter(r => !r.split(' ')[1].startsWith(M.origin)), [], 'nothing went to another server')
    assert.deepEqual(v.sent.filter(r => !r.startsWith('GET ')), [], 'nothing was sent, only the page was read')
    assert.deepEqual(await page.evaluate(async () => [Object.keys(localStorage).sort(), sessionStorage.length, (await indexedDB.databases()).length]), [v.before, 0, 0], 'nothing kept by the drawing')
}

describe('the drawing of Your Send', () => {
    test('closed: the passkey, cancelled and then used; the words, wrong and then right; the code on paper; all with the keyboard', async () => {
        const v = await drawing(), { page } = v
        assert.match(await page.innerText('#drawing'), /This is a drawing, not the page itself/); assert.deepEqual(await page.locator('[data-moment]').allInnerTexts(), ['Closed', 'Open', 'On a new device', 'After a lost phone'])
        assert.equal(await h2(page), 'Open your Send'); assert.match(await page.innerText('#me'), /on this phone, encrypted\. Only you can open them/); assert.match(await page.innerText('#me'), /passkey that it keeps for send\.sgit\.ai/)
        await page.focus('#open-passkey'); await page.keyboard.press('Enter'); await says(page, '#sheet', /Drawn: what this phone shows by itself/)
        await page.click('#sheet-no'); await says(page, '#me', /Nothing happened\. Your Send is still closed\./); assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H2')
        await page.click('#open-passkey'); await page.click('#sheet-yes'); await says(page, '#me h2', /Your Send is open on this phone/); await says(page, '#me', /Opened with the passkey of this phone/)
        assert.equal(await page.getAttribute('[data-moment=open]', 'aria-pressed'), 'true')
        await page.click('#close'); await says(page, '#me', /Closed\. Nothing of it is open here any more\./); await page.click('#open-words')
        await page.focus('#me-words'); await page.keyboard.type('river candle orbit maple quiet harbour stone velvet'); await page.keyboard.press('Enter')
        await says(page, '#me', /Those are not your words\. Check each one, and their order\./)
        await page.fill('#me-words', WORDS.toUpperCase()); await page.keyboard.press('Enter'); await says(page, '#me', /Opened with your eight words/)
        await page.click('#close'); await page.click('#open-code'); await page.fill('#me-code', CODE.toLowerCase().replace(/-/g, ' ')); await page.click('#me-code-go'); await says(page, '#me', /Opened with the code on paper/)
        await nothing(v); await look(page, 'me-closed-390'); clean(v); await v.context.close()
    })
    test('open: secrets shown and hidden, a device added in three presses, one removed with what it cannot do, the drill, and a move', async () => {
        const v = await drawing({ width: 390, height: 844 }, 'open'), { page } = v
        assert.equal(await h2(page), 'Your Send is open on this phone'); assert.match(await page.innerText('#ways'), /Phone passkey \(this device\)\nMade 3 November, last used today/)
        assert.doesNotMatch(await page.innerText('#me'), /blue-door-42/); await page.click('[data-secret="Wi-Fi at the allotment"]'); await says(page, '#me', /blue-door-42/)
        assert.equal(await page.evaluate(() => document.activeElement.dataset.secret), 'Wi-Fi at the allotment'); await page.keyboard.press('Enter'); assert.doesNotMatch(await page.innerText('#me'), /blue-door-42/)
        await page.click('#add-device'); await says(page, '#me', /Step 1 of 3/); await page.click('#add-1'); await says(page, '#me', /Step 2 of 3/); await page.click('#add-2'); await says(page, '#me', /Step 3 of 3/); await page.click('#add-3')
        await says(page, '#me', /Added: Tablet passkey/); assert.match(await page.innerText('#ways'), /Tablet passkey/)
        assert.equal(await page.locator('[data-remove=phone]').count(), 0, 'this device is not removed from itself')
        await page.click('[data-remove=laptop]'); await says(page, '#me h2', /Remove Laptop passkey\?/); assert.match(await page.innerText('#me'), /a copy that was open on that device may still be there/)
        await page.click('#remove-no'); assert.match(await page.innerText('#ways'), /Laptop passkey/)
        await page.click('[data-remove=laptop]'); await page.click('#remove-yes'); await says(page, '#me', /Removed: Laptop passkey/); assert.doesNotMatch(await page.innerText('#ways'), /Laptop/)
        await page.click('#drill'); await page.fill('#me-code', 'AAAA-AAAA'); await page.keyboard.press('Enter'); await says(page, '#me', /That code does not open it/)
        await page.fill('#me-code', CODE); await page.keyboard.press('Enter'); await says(page, '#me', /It works\. Without this phone, the code on paper opens your Send/)
        await page.click('#move'); await page.getByRole('button', { name: 'A Send vault' }).click(); await says(page, '#me', /Moved: it is kept in a Send vault now/); assert.match(await page.innerText('#me'), /We keep it, and cannot read it/)
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await nothing(v); await look(page, 'me-open-390-scrolled'); clean(v); await v.context.close()
    })
    test('a new device: Google, the phone, and this computer added; or the words, and not now', async () => {
        const v = await drawing({ width: 320, height: 640 }, 'new'), { page } = v
        assert.equal(await h2(page), 'Your Send is not on this computer yet')
        await page.click('#have-it'); await says(page, '#me', /Step 1 of 3[\s\S]*cannot read it/); await page.click('#google'); await says(page, '#me', /Found your Send in your Google Drive/)
        await page.click('#use-phone'); await says(page, '#square', /square code/); await page.click('#phone-yes'); await says(page, '#me h2', /It is open\. Add this computer\?/)
        await page.click('#add-computer'); await says(page, '#me', /Added: Computer passkey/); assert.match(await page.innerText('#ways'), /Computer passkey \(this device\)/); assert.match(await h2(page), /open on this computer/)
        await page.click('[data-moment=new]'); await page.click('#have-it'); await page.click('#google'); await page.click('#open-words'); await page.fill('#me-words', WORDS); await page.keyboard.press('Enter')
        await page.click('#not-now'); await says(page, '#me', /this computer keeps nothing of it/); assert.doesNotMatch(await page.innerText('#ways'), /Computer passkey/)
        await nothing(v); await look(page, 'me-new-320'); clean(v); await v.context.close()
    })
    test('a lost phone: in with the code, the phone removed, this computer added, and a new code because the old one was typed', async () => {
        const v = await drawing({ width: 320, height: 640 }, 'new'), { page } = v
        await page.click('#lost-phone'); await says(page, '#me h2', /Lost your phone\?/); assert.equal(await page.getAttribute('[data-moment=lost]', 'aria-pressed'), 'true')
        await page.click('#open-code'); await page.fill('#me-code', CODE); await page.keyboard.press('Enter')
        await says(page, '#me h2', /Remove the lost phone/); assert.match(await page.innerText('#me'), /Step 2 of 3[\s\S]*do this now/)
        await page.click('#remove-yes'); await says(page, '#me', /Removed: Phone passkey/); await page.click('#add-computer')
        await says(page, '#me h2', /Done/); assert.deepEqual(await page.locator('#ways strong').allInnerTexts(), ['Computer passkey', 'Your eight words', 'The code on paper'])
        await page.click('#new-code'); await says(page, '#the-new-code', /MDPQ/); await page.click('#wrote-it'); await says(page, '#me', /The old one opens nothing any more/)
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await nothing(v); await look(page, 'me-lost-320-scrolled'); clean(v); await v.context.close()
    })
})
