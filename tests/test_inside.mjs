/* test_inside.mjs: Send in the browser of another app (Issues__Send #430). A browser with the name of such an app, and with what those browsers can refuse: a file that is saved goes
 * nowhere, there is no Share, and no second window. The page says it before the press, never offers Google first, and shows the picture again after "Save". It cannot show what a real
 * app does: for that somebody needs the phones.   node --test tests/test_inside.mjs   (as test_contacts.mjs: SEND_API, AXE) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A.240905.015.A2; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36', IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const phone = userAgent => ({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent })
const refuses = () => { delete Navigator.prototype.share; delete Navigator.prototype.canShare; window.open = () => null; const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.hasAttribute('download')) (window.__lost ||= []).push(this.download); else c.call(this) } }
const inside = async (options = {}, script = refuses) => { const v = await M.visitor({ ...phone(ANDROID + ' [LinkedInApp]'), ...options }); await v.context.addInitScript(script); return v }
const home = async page => { await page.goto(M.origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: M.WAIT }) }

before(M.start); after(M.end)

describe('inside another app', { concurrency: 2 }, () => {
    test('it is known by the browser of the app, and Safari, Chrome and an icon on the phone are not one', async () => {
        for (const [ua, name, icon] of [[ANDROID, 'another app'], [ANDROID + ' [LinkedInApp]', 'LinkedIn'], [IPHONE, 'another app'], [IPHONE + ' [LinkedInApp]', 'LinkedIn'], [IPHONE + ' Instagram 390.0.0.28.85', 'Instagram'], [IPHONE + ' [FBAN/FBIOS;FBAV/500.0.0]', 'Facebook'], [IPHONE, '', true],
            [IPHONE.replace('Mobile', 'Version/18.5 Mobile') + ' Safari/604.1', ''], [IPHONE.replace('Mobile', 'CriOS/145.0.0.0 Mobile') + ' Safari/604.1', ''], [ANDROID.replace('; wv', '').replace('Version/4.0 ', ''), '']]) {
            const v = await M.visitor(phone(ua)); if (icon) await v.context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
            await v.page.goto(M.origin + '/open/'); await v.page.waitForLoadState('networkidle')
            assert.equal(await v.page.locator('#inside-app').count(), name ? 1 : 0, ua); if (name) assert.ok((await v.page.innerText('#inside-app summary')).startsWith(`You are inside ${name}.`), ua); else assert.ok(!v.sent.some(s => /inside\./.test(s)), 'nothing of it loads in a browser of its own')
            await v.context.close()
        }
    })
    test('a password: "Save" shows the picture again, to hold a finger on; Close brings back the page', async () => {
        const v = await inside(), { page } = v; await home(page); await page.fill('#start-text', 'The made-up door code is 4071.'); await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: M.WAIT })
        await page.click('#live-save'); await page.waitForSelector('#inside-save img', { timeout: M.WAIT }); assert.deepEqual(await page.evaluate(() => window.__lost), ['send-secret.png'], 'the app kept nothing, and gave no error')
        assert.match(await page.innerText('#inside-save'), /Did the picture arrive\?\s+Inside LinkedIn it may not be saved/); await M.look(page, 'inside-save')
        await page.waitForFunction(() => document.querySelector('#inside-save img').naturalWidth === 1200, null, { timeout: M.WAIT }); await page.getByRole('button', { name: 'Close' }).click(); assert.equal(await page.locator('#inside-save').count(), 0); assert.match(await page.innerText('#start'), /say these words to them/)
        await page.goto(M.origin + '/secret/share/'); await page.fill('#secret', 'The made-up door code is 4072.'); await M.ready(page); await page.click('#save-picture'); await page.waitForSelector('#inside-save img', { timeout: M.WAIT }); assert.match(await page.innerText('#inside-save'), /hold your finger on this picture/)      // the other place that saves
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file: Google is not offered, the picture is chosen, and the swap says that the key stays in the app', async () => {
        const v = await inside(), { page } = v; await home(page); await page.setInputFiles('#file', { name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(3000, 7) }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: M.WAIT })
        assert.ok(await page.isChecked('input[name=via][value=picture]')); assert.ok(await page.isHidden('#via-google')); assert.equal(await page.textContent('#google-coming'), 'not inside another app')
        await page.click('#go'); await page.waitForSelector('#inside-save img, #save-picture-file, #result-main button', { timeout: M.WAIT }); if (!await page.locator('#inside-save').count()) await page.getByRole('button', { name: /^Save/ }).first().click(); await page.waitForSelector('#inside-as-file', { timeout: M.WAIT }); assert.match(await page.innerText('#inside-as-file'), /as a document or a file, not as a photo/); await M.look(page, 'inside-file')
        await home(page); await page.click('#swap-keys'); await page.waitForSelector('#swap-inside', { timeout: M.WAIT }); assert.match(await page.innerText('#swap-inside'), /^This key stays inside this app\./)
        await page.click('#swap-save-backup'); await page.waitForSelector('#inside-save', { timeout: M.WAIT }); assert.match(await page.innerText('#inside-save'), /Look for send-key-backup-[0-9a-f]{16}\.txt on your phone before you close this page/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('every page of the tool says it, the strict ones too, at 320 px, and the address goes with one press', async () => {
        const v = await inside({ viewport: { width: 320, height: 700 } }), { page } = v
        for (const p of ['/', '/send/', '/open/', '/secret/', '/secret/share/', '/keys/', '/contacts/', '/use-cases/send-a-password/']) {
            await page.goto(M.origin + p); await page.waitForSelector('#inside-app', { timeout: M.WAIT }); await page.click('#inside-app summary'); await page.waitForTimeout(150)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p); assert.match(await page.innerText("#inside-app"), /Google does not let you sign in[^]*The app can also see what is on this page/)
            await page.click('#inside-app .btn'); await page.waitForFunction(() => /Copied/.test(document.querySelector('#inside-app').textContent), null, { timeout: M.WAIT }); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), M.origin + p)
        }
        await M.look(page, 'inside-line'); assert.deepEqual(v.faults, []); await v.context.close()
    })
})
