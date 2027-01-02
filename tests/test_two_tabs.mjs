/* test_two_tabs.mjs: one person, two identities, in two tabs of one browser (the principles of Send 1, 2, 4 and 8; Issues__Send #605). They swap keys and write to each
 * other, both ways, and each tab stays who it is. Every word here is made up, and the names are those that the page makes.
 *   node --test tests/test_two_tabs.mjs   (see browser.mjs) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'

const { WAIT, go, look } = M
before(M.start); after(M.end)

const home = async page => { await go(page, '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }
/** Who this tab is, as its bar says it on every page. */
const bar = async page => (await page.locator('nav.site [data-identity]').getAttribute('aria-label', { timeout: WAIT })).replace('You: ', '')
/** A new persona in this tab: a tab begins with the one used last, so it signs out of that first. Gives its name. */
async function identity(page) {
    await go(page, '/login/'); await page.waitForSelector('#sign-out, #new-identity, #start', { timeout: WAIT })
    if (await page.isVisible('#sign-out')) { await Promise.all([page.waitForEvent('load'), page.click('#sign-out')]); await page.waitForSelector('#new-identity, #start', { timeout: WAIT }) }
    await page.locator('#new-identity, #start').first().click(); await page.waitForSelector('#sign-out', { timeout: WAIT }); return page.innerText('#mine')
}
/** Its card, for the other one to have. In a persona the page asks nothing: the card says the name of the persona (#605, principles 2 and 4). */
async function card(page) {
    const name = await bar(page); await home(page); await page.click('#swap-keys'); await page.waitForSelector('#swap-first-name, #swap-picture img', { timeout: WAIT })
    assert.equal(await page.locator('#swap-first-name, #swap-make').count(), 0, 'no question and no Make my key in a persona'); await page.waitForSelector('#swap-id-name', { timeout: WAIT })
    assert.match(await page.innerText('#swap-id-name'), /Your key has the name of this persona/); await page.waitForSelector(`#swap-picture img[alt*="${name}"]`, { timeout: WAIT })
    await page.waitForSelector('#swap-picture img', { timeout: WAIT }); return M.picture((await M.saved(page, () => page.click('#save-card'))).body, 'card.png')
}
const give = async (page, picture) => { await home(page); await page.setInputFiles('#file', picture) }
const open = async (page, picture) => { await go(page, '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', picture); await page.waitForSelector('#letter-text, #letter-wrong', { timeout: WAIT }) }
async function write(page, text) {
    await page.waitForSelector('#letter-write', { timeout: WAIT }); await page.fill('#letter-write', text); await page.click('#letter-make'); await page.waitForSelector('#letter-picture', { timeout: WAIT })
    return M.picture((await M.saved(page, () => page.click('#letter-save'))).body, 'letter.png')
}
const contacts = async page => { await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); return page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).map(c => c.name)) }

describe('two personas of one person, in two tabs of one browser', () => {
    let v, one, two, first, second, letter
    before(async () => { v = await M.visitor(); one = v.page; two = await v.context.newPage()
        for (const [page, name] of [[one, 'Quiet Heron'], [two, 'Bright Otter']]) await page.route('**/app/made-up-name.mjs', r => r.fulfill({ contentType: 'text/javascript', body: `export const madeUpName = () => '${name}'` })) })          // there are 256 names, and by chance both get the same
    test('each tab makes its persona with one press and no other question; the bar of each tab names its own, on every page', async () => {
        first = await identity(one); second = await identity(two); assert.ok(first && second); assert.notEqual(first, second)
        for (const at of ['/', '/open/', '/contacts/', '/keys/', '/login/']) for (const [page, name] of [[one, first], [two, second]]) { await go(page, at); assert.equal(await bar(page), name, at) }
        await go(one, '/keys/'); await one.click('#about-my-key summary', { timeout: WAIT }); await one.waitForSelector('dl.kv', { timeout: WAIT }); assert.doesNotMatch(await one.innerText('main'), /cannot get one any more|make a new key here/, 'no advice that is for a key outside a persona')
    })
    test('Keys in one window and Contacts in the other: the picture with the name on it is dragged over, or copied and pasted, and one press keeps it (issue 649)', async () => {
        await go(one, '/keys/'); await one.waitForSelector(`#named-picture img[alt*="${first}"]`, { timeout: WAIT }); await go(two, '/contacts/'); await two.waitForSelector('#people > *', { timeout: WAIT })
        // what a browser gives to another window: the words and the HTML that the page put in, and no file
        const html = await one.evaluate(() => { const d = new DataTransfer(); document.querySelector('#named-picture img').dispatchEvent(new DragEvent('dragstart', { dataTransfer: d, bubbles: true, cancelable: true })); return d.getData('text/html') })
        const drop = (page, html) => page.evaluate(html => { const d = new DataTransfer(); d.setData('text/html', html); document.querySelector('#key-drop').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) }, html)
        await drop(two, html); await two.waitForFunction(n => document.querySelector('#new-name')?.value === n, first, { timeout: WAIT }); assert.equal(await two.innerText('#new-title'), `A key from somebody who calls themselves ${first}`); assert.match(await two.textContent('#people'), /Nobody yet/, 'nothing is kept before the press')
        await two.fill('#new-name', 'Me, on the other laptop'); await two.click('#keep'); await two.click('#saved-all'); await two.waitForSelector('.person .calls', { timeout: WAIT }); assert.equal(await two.innerText('.person h3'), 'Me, on the other laptop'); assert.equal(await two.innerText('.person .calls'), `They call themselves ${first}.`); assert.ok(await two.isVisible('.person button:text("Write a letter")'), 'the key that signs came along'); assert.equal(await two.locator('.quiet-line').count(), 0, 'another persona of this browser needs no call')
        await two.click('.person button:text("Remove")'); await two.waitForFunction(() => /Nobody yet/.test(document.querySelector('#people').innerText)); assert.deepEqual(await contacts(two), [])
        await v.context.grantPermissions(['clipboard-read', 'clipboard-write']); await one.bringToFront(); await one.click('#copy-card'); await one.waitForFunction(() => /copied/.test(document.querySelector('#my-key').innerText), null, { timeout: WAIT })
        await two.bringToFront(); await two.click('#key-paste'); await two.waitForFunction(n => document.querySelector('#new-name')?.value === n, first, { timeout: WAIT }); await go(two, '/contacts/')
        await go(one, '/contacts/'); await one.waitForSelector('#people > *', { timeout: WAIT }); await drop(one, html); await one.waitForFunction(() => /This is your own key/.test(document.querySelector('#add-says').textContent), null, { timeout: WAIT }); assert.ok(await one.isHidden('#new-one'))
    })
    test('they swap keys: the card of each one, given in the tab of the other, is a contact there, and only there', async () => {
        const cards = [await card(one), await card(two)]; await give(two, cards[0]); await two.waitForSelector('#swap-kept-now', { timeout: WAIT }); await give(one, cards[1]); await one.waitForSelector('#swap-kept-now', { timeout: WAIT })
        assert.match(await two.innerText('#swap-kept-now'), new RegExp(`Kept in your contacts as ${first}`)); assert.deepEqual([await contacts(one), await contacts(two)], [[second], [first]])
    })
    test('one writes to the other, and the letter opens in the other tab, with the name of who wrote it', async () => {
        const back = await card(two); await give(one, back); await one.waitForSelector('#swap-letter', { timeout: WAIT }); await one.click('#swap-letter'); letter = await write(one, 'Hello, other me. <b>1 & 2</b>')
        await open(two, letter); assert.equal(await two.textContent('#letter-text'), 'Hello, other me. <b>1 & 2</b>'); assert.ok((await two.innerText('main')).includes(first)); await look(two, 'two-tabs-letter')
    })
    test('and back: the answer opens in the first tab, and says that it answers the letter', async () => {
        await two.click('#letter-back'); const answer = await write(two, 'Yes, it is me.'); await open(one, answer); assert.equal(await one.textContent('#letter-text'), 'Yes, it is me.')
        assert.ok((await one.locator('#letter-ticks li').allTextContents()).includes('It answers your last letter: your number came back.')); assert.ok((await one.innerText('main')).includes(second))
    })
    test('they are two: a letter for the one does not open for the other, in the same browser', async () => { await open(one, letter); assert.ok(await one.isVisible('#letter-wrong')); assert.equal(await one.locator('#letter-text').count(), 0) })
    test('one signs out: the other tab stays who it is, and still opens its letter', async () => {
        await go(one, '/login/'); await Promise.all([one.waitForEvent('load'), one.click('#sign-out')]); await one.waitForSelector('#identities', { timeout: WAIT }); await two.reload(); assert.equal(await bar(two), second)
        await open(two, letter); assert.equal(await two.textContent('#letter-text'), 'Hello, other me. <b>1 & 2</b>')
        await one.locator('#identities li', { hasText: first }).getByRole('button', { name: 'Use this one' }).click(); await one.waitForSelector('#sign-out', { timeout: WAIT }); assert.equal(await one.innerText('#mine'), first); assert.deepEqual(await contacts(one), [second], 'it has its contacts again'); assert.equal(await bar(two), second)
    })
    test('no server had a part in it, and no page had a fault', async () => { assert.deepEqual(v.sent.filter(s => s.includes(M.api.base)), []); assert.deepEqual(v.faults, []); await v.context.close() })
})

test('with a name in the bar the number of the version stays, and the name stands alone (Dinis, 28 December 2026)', async () => {
    const { page, context } = await M.visitor({ viewport: { width: 1324, height: 800 } }); await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#sign-out', { timeout: WAIT }); await page.click('#rename'); await page.fill('#identity-name', 'Maren on Laptop 1'); await page.click('#save-name'); await page.waitForFunction(() => document.querySelector('#mine').textContent === 'Maren on Laptop 1', null, { timeout: WAIT })
    for (const width of [1300, 1324, 1600]) {
        await page.setViewportSize({ width, height: 800 }); await go(page, '/keys/'); const badge = page.locator('.sg-badge'); assert.ok(await badge.evaluate(b => parseFloat(getComputedStyle(b).fontSize)) >= 10, `the number can be read at ${width}`); assert.match(await badge.innerText(), /^v\d+\.\d+\.\d+ beta$/)
        assert.equal(await page.innerText('nav.site .sign'), 'You'); assert.equal(await page.getAttribute('nav.site .sign', 'aria-label'), 'You: Maren on Laptop 1'); assert.ok((await page.locator('nav.site').boundingBox()).height < 80)
    }
    await context.close()
})
