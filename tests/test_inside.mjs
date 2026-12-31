/* test_inside.mjs: Send in the browser of another app (Issues__Send #430). A browser with the name of such an app, and with what those browsers can refuse: a file that is saved goes
 * nowhere, there is no Share, and no second window. The page says it before the press, never offers Google first, and shows the picture again after "Save". It cannot show what a real
 * app does: for that somebody needs the phones.   node --test tests/test_inside.mjs   (as test_contacts.mjs: SEND_API, AXE) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
import { mkdtemp, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

/** "Swap keys with somebody" asks for a name first, the first time (#574 A1): the made-up name, or this one. */
const named = async (page, name) => { await page.waitForSelector('#swap-make, #swap-picture img, #swap-inside', { timeout: M.WAIT }); if (await page.isVisible('#swap-make')) { if (name) await page.fill('#swap-first-name', name); else await page.click('#swap-first-name-made-up'); await page.click('#swap-make') } }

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
        await page.waitForFunction(() => document.querySelector('#inside-save img').naturalWidth === 1200, null, { timeout: M.WAIT }); await page.getByRole('button', { name: 'Close' }).click(); assert.equal(await page.locator('#inside-save').count(), 0); assert.match(await page.innerText('#start'), /Now send it in your chat[\s\S]*This picture is the secret\./)
        await page.goto(M.origin + '/secret/share/'); await page.fill('#secret', 'The made-up door code is 4072.'); await M.ready(page); await page.click('#save-picture'); await page.waitForSelector('#inside-save img', { timeout: M.WAIT }); assert.match(await page.innerText('#inside-save'), /hold your finger on this picture/)      // the other place that saves
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file: Google is not offered, the picture is chosen, and the swap says that the key stays in the app', async () => {
        const v = await inside(), { page } = v; await home(page); await page.setInputFiles('#file', { name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(3000, 7) }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: M.WAIT })
        assert.ok(await page.isChecked('input[name=via][value=picture]')); assert.ok(await page.isHidden('#via-google')); assert.equal(await page.textContent('#google-coming'), 'not inside another app')
        await page.click('#go'); await page.waitForSelector('#inside-save img, #save-picture-file, #give-save', { timeout: M.WAIT }); if (!await page.locator('#inside-save').count()) await page.getByRole('button', { name: /^Save/ }).first().click(); await page.waitForSelector('#inside-as-file', { timeout: M.WAIT }); assert.match(await page.innerText('#inside-as-file'), /as a document or a file, not as a photo/); await M.look(page, 'inside-file')
        await home(page); await page.click('#swap-keys'); await named(page); await page.waitForSelector('#swap-inside', { timeout: M.WAIT }); assert.match(await page.innerText('#swap-inside'), /^This key stays inside this app\./)
        await page.click('#swap-save-backup'); await page.waitForSelector('#inside-save', { timeout: M.WAIT }); assert.match(await page.innerText('#inside-save'), /Look for send-key-backup-[0-9a-f]{16}\.txt on your phone before you close this page/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('every page of the tool says it, the strict ones too, at 320 px, and the address goes with one press', async () => {
        const v = await inside({ viewport: { width: 320, height: 700 }, clipboard: true }), { page } = v
        for (const p of ['/', '/send/', '/open/', '/secret/', '/secret/share/', '/keys/', '/contacts/', '/use-cases/send-a-password/']) {
            await page.goto(M.origin + p); await page.waitForSelector('#inside-app', { timeout: M.WAIT }); await page.click('#inside-app summary'); await page.waitForTimeout(150)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p); assert.match(await page.innerText("#inside-app"), /Google does not let you sign in[^]*The app can also see what is on this page/)
            await page.click('#inside-app .btn'); await page.waitForFunction(() => /Copied/.test(document.querySelector('#inside-app').textContent), null, { timeout: M.WAIT }); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), M.origin + p)
        }
        await M.look(page, 'inside-line'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('with no clipboard, none that writes text, or a refused write, the address stands there to select, and nothing says "Copied" (#440)', async () => {
        for (const [what, script, size] of [['no clipboard', () => { delete Navigator.prototype.clipboard }, { width: 320, height: 568 }], ['no text writer', () => { const c = navigator.clipboard; if (c) Object.defineProperty(c, 'writeText', { value: undefined }) }, { width: 390, height: 844 }], ['refused', () => { const c = navigator.clipboard; if (c) c.writeText = () => Promise.reject(new DOMException('no', 'NotAllowedError')) }, { width: 320, height: 568 }]]) for (const p of ['/', '/send/']) {
            const v = await M.visitor({ ...phone(ANDROID + ' [LinkedInApp]'), viewport: size }); await v.context.addInitScript(script); const { page } = v, at = `${what}, ${p}`
            await page.goto(M.origin + p + '?from=a-made-up-place-with-a-long-address-' + 'x'.repeat(80)); await page.waitForSelector('#inside-app', { timeout: M.WAIT }); await page.click('#inside-app summary'); await page.focus('#inside-app .btn'); await page.keyboard.press('Enter')
            await page.waitForSelector('#inside-app .inside-address', { timeout: M.WAIT }); assert.equal(await page.innerText('#inside-app .inside-address'), page.url(), at); assert.doesNotMatch(await page.innerText('#inside-app'), /Copied/, at)
            assert.equal(await page.evaluate(() => getSelection().toString()), page.url(), `it is selected: ${at}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `a long address wraps: ${at}`)
            assert.deepEqual(v.faults, [], at); await v.context.close()
        }
    })
    test('on /open/ an address with something after # says that it can hold the key; other addresses do not', async () => {
        const v = await inside({}, () => { delete Navigator.prototype.clipboard }), { page } = v
        for (const [p, says] of [['/open/#made-up', true], ['/open/', false], ['/keys/#made-up', false]]) {
            await M.go(page, p); await page.waitForSelector('#inside-app', { timeout: M.WAIT }); await page.click('#inside-app summary'); await page.click('#inside-app .btn'); await page.waitForSelector('#inside-app .inside-address', { timeout: M.WAIT })
            assert.equal(/can hold the key/.test(await page.innerText('#inside-app')), says, p)
        }
        await v.context.close()
    })
    test('a file over 20 MB: beside it, how to reach Google Drive from the browser, only when it fits Drive; a small file still makes the picture (#441)', async () => {
        for (const [p, size] of [['/', { width: 320, height: 568 }], ['/send/', { width: 390, height: 844 }]]) {
            const v = await inside({ viewport: size }), { page } = v; await page.goto(M.origin + p); await page.waitForSelector('#paste-button:not(.waits)', { timeout: M.WAIT }); const at = `${p} ${size.width}`
            await page.setInputFiles('#file', { name: 'made-up.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(22020096, 3) }); await page.waitForSelector('#many-note:not(.hidden)', { timeout: M.WAIT })
            assert.match(await page.innerText('#many-note'), /^This file is 21(\.00)? MB\. That is too large for a picture\. Open Send in your browser, and choose the file again there: it can go to your own Google Drive\./, at); assert.ok(await page.isDisabled('#go'), at); await page.waitForTimeout(300)
            assert.ok(await page.evaluate(() => { const r = document.querySelector('#many-note').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 40 && document.documentElement.scrollWidth <= innerWidth }), `it starts on the first screen, under the file: ${at}`)
            if (p === '/') { const film = path.join(await mkdtemp(path.join(tmpdir(), 'send-441-')), 'made-up-film.bin'); await writeFile(film, ''); await truncate(film, 101 * 1024 * 1024); await page.setInputFiles('#file', film);          // over 50 MB Playwright takes a file, not bytes
                await page.waitForFunction(() => /made-up-film/.test(document.querySelector('#picked').textContent), null, { timeout: M.WAIT }); assert.doesNotMatch(await page.innerText('#many-note'), /Google Drive\.$|Open Send in your browser/, 'over 100 MB, Drive is not offered'); assert.match(await page.innerText('#many-note'), /A picture takes up to 20 MB, your own Google Drive 100 MB\./) }
            await page.setInputFiles('#file', { name: 'small.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up') }); await page.waitForFunction(() => /small\.txt/.test(document.querySelector('#picked').textContent), null, { timeout: M.WAIT }); assert.ok(await page.isEnabled('#go'), `a small file makes the picture: ${at}`); assert.equal(await page.innerText('#go'), 'Make the picture')
            assert.deepEqual(v.faults, [], at); await v.context.close()
        }
    })
})
