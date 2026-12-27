/* test_keys_picture.mjs: the picture of a sent file, made again on /keys/ (Issues__Send #418), and why it cannot be for six words. Every file here is made up.
 *
 *   node --test tests/test_keys_picture.mjs
 *
 * See browser.mjs for what it needs. When something is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, saved, picture, origin, WAIT } from './browser.mjs'

before(start, { timeout: WAIT }); after(end)

/** Sends a small file from the home page, through the server of this machine. words: with six words. */
const send1 = async (page, name, bytes, words = false) => {
    await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
    await page.setInputFiles('#file', { name, mimeType: 'text/plain', buffer: bytes }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT })
    await page.check('input[name=via][value=transfer]')
    if (words) { await page.click('#more summary'); await page.check('input[name=who][value=passphrase]') }
    await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT })
}
describe('/keys/ makes the picture of a sent file again', () => {
    test('for whoever has it: "Make the picture", and it opens the file in another browser, byte for byte; the address says that it opens nothing alone', async () => {
        const ana = await visitor({ token: true }), ben = await visitor(), bytes = Buffer.from('A made-up file, sent before, given again.\n'.repeat(20))
        await send1(ana.page, 'again.txt', bytes)
        await ana.page.goto(origin + '/keys/'); await ana.page.click('button[id^="make-picture-"]', { timeout: WAIT })
        await ana.page.waitForFunction(() => /Ready/.test(document.querySelector('.keys-picture-box .progress')?.textContent ?? ''), null, { timeout: WAIT })
        assert.match(await ana.page.innerText('main'), /Copy the address[\s\S]*The address alone opens nothing\./)
        const { body } = await saved(ana.page, () => ana.page.click('button[id^="save-picture-"]'))
        await ben.page.goto(origin + '/open/'); await ben.page.setInputFiles('#open-picture', picture(body, 'send-file.png'))
        await ben.page.waitForSelector('#got', { timeout: WAIT })
        const got = await saved(ben.page, () => ben.page.click('#save-file')); assert.ok(got.body.equals(bytes), 'byte for byte')
        assert.deepEqual(ana.faults, []); assert.deepEqual(ben.faults, []); await ana.context.close(); await ben.context.close()
    })
    test('for six words: no "Make the picture", one sentence why, and the link with the encrypted key', async () => {
        const ana = await visitor({ token: true }); await send1(ana.page, 'words.txt', Buffer.from('made-up'), true)
        await ana.page.goto(origin + '/keys/'); await ana.page.waitForSelector('text=Copy the link with the encrypted key', { timeout: WAIT })
        assert.equal(await ana.page.locator('button[id^="make-picture-"]').count(), 0)
        assert.match(await ana.page.innerText('main'), /encrypted with six words or for one person, so its picture cannot be made again here/)
        assert.deepEqual(ana.faults, []); await ana.context.close()
    })
})
