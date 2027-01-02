/* test_open_sight.mjs: on the first screen of a phone stands what one came for, with its button, or the reason why nothing opened, with the button for another try
 * (Issues__Send #1324: a walk with real screens found both below the edge, and then nothing seems to happen).
 *   node --test tests/test_open_sight.mjs   (SEND_API as for the other tests) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, agentFile, start, end, visitor, go, toSend, says, saved, takePicture, picture } from './browser.mjs'

const PHONES = [[390, 664], [320, 568]]
/** All of it stands on the screen, under the head of the page, and nothing lies over its middle. */
const inSight = (page, at) => page.waitForFunction(at => {
    const e = document.querySelector(at), r = e?.getBoundingClientRect(); if (!r?.height) return false
    const over = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.top >= 0 && r.bottom <= innerHeight && (e === over || e.contains(over))
}, at, { timeout: WAIT }).catch(async () => assert.fail(`${at} is not on the first screen: ${JSON.stringify(await page.evaluate(at => { const r = document.querySelector(at)?.getBoundingClientRect(); return r ? [Math.round(r.top), Math.round(r.bottom), innerHeight] : 'not there' }, at))}`))
const NAME = 'trip-to-lisbon.pdf', PDF = Buffer.from('%PDF-1.4\nmade up\n%%EOF')

before(start); after(end)

describe('on the first screen of a phone', () => {
    let file, photo, secret
    before(async () => {
        const v = await visitor(), { page } = v
        const inPicture = async f => { await toSend(page); await page.setInputFiles('#file', f); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT }); return (await saved(page, () => page.click('#give-save'))).body }
        const shot = Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 800, height: 600 }), x = c.getContext('2d'); x.fillStyle = '#48a'; x.fillRect(0, 0, 800, 600); return c.toDataURL('image/png').split(',')[1] }), 'base64')
        file = await inPicture({ name: NAME, mimeType: 'application/pdf', buffer: PDF }); photo = await inPicture({ name: 'boat.png', mimeType: 'image/png', buffer: shot })
        await go(page, '/secret/share/'); await page.waitForSelector('#art-picker:not([hidden])', { timeout: WAIT }); await page.fill('#secret', 'blue-tram-28'); secret = (await takePicture(page)).body
        await v.context.close()
    })
    for (const [width, height] of PHONES) for (const lang of ['en', 'pt']) test(`${width} wide, ${lang}`, async () => {
        const v = await visitor({ viewport: { width, height }, hasTouch: true }), { page } = v
        if (lang === 'pt') await v.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.lang', 'pt') } catch { /* a closed frame has none */ } })
        const give = async f => { await go(page, '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', f) }
        await give(picture(file)); await says(page, '#got', new RegExp(NAME)); await inSight(page, '#save-file')
        if (lang === 'pt') assert.equal(await page.evaluate(() => document.documentElement.lang), 'pt-PT')
        await give(picture(photo)); await says(page, '#got', /boat\.png/); await inSight(page, '#save-file')
        assert.ok(await page.evaluate(() => document.querySelector('.file-picture, .o-seen img').getBoundingClientRect().bottom < document.querySelector('#given').getBoundingClientRect().top), 'the photo comes before the picture that it came in')
        await give(picture(Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), x = c.getContext('2d'); x.fillStyle = '#486'; x.fillRect(0, 0, 640, 480); return c.toDataURL().split(',')[1] }), 'base64')))
        await page.waitForSelector('#progress.error', { timeout: WAIT }); await inSight(page, '#progress'); if (height > 600) await inSight(page, '#choose-picture')
        assert.ok(await page.evaluate(() => document.querySelector('#progress').getBoundingClientRect().bottom <= document.querySelector('#choose-picture').getBoundingClientRect().top), 'why it did not open, and under it the button for another one')
        await give(picture(secret)); await page.waitForURL('**/secret/', { timeout: WAIT }); await says(page, '#read-text', /blue-tram-28/); await inSight(page, '#copy-secret')
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the picture of a public key: one press to the page that sends, which has the key already, and nothing is chosen twice', async () => {
        const v = await visitor({ viewport: { width: 390, height: 664 }, hasTouch: true }), { page } = v
        await go(page, '/open/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', picture(await agentFile('knot/public-key.png')))
        await says(page, '#open-box', /picture of a public key[\s\S]*Send only if you know who sent you this picture/); const button = page.getByRole('button', { name: 'Send them something', exact: true }); await button.evaluate(e => { e.id = 'to-them' }); await inSight(page, '#to-them')
        await button.click(); await page.waitForURL('**/send/', { timeout: WAIT }); await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT }); await says(page, '#to-notice', /^For Knot, a test agent/)
        assert.deepEqual(v.faults, []); await v.context.close()
    })
})
