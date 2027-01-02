/* test_paste.mjs: "Paste picture" where people open one (Issues__Send #448), on the home page and on /open/, at the size of a phone. The clipboard is the one of Chromium: it cannot show what
 * a real phone asks.   node --test tests/test_paste.mjs   (as test_contacts.mjs: SEND_API, AXE) */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'

const P = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, SECRET = 'The made-up door code is 4071.'
const PLACES = [['/', '#paste-got', '#got-picture'], ['/open/', '#paste-picture', '#progress']]
const at = async (page, to) => { await M.go(page, to); await page.waitForLoadState('networkidle') }
/** What the person copied in a chat. */
const copy = (page, items) => page.evaluate(async items => navigator.clipboard.write([new ClipboardItem(Object.fromEntries(await Promise.all(Object.entries(items).map(async ([type, b64]) => [type, new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type })]))))]), items)
const b64 = x => Buffer.from(x).toString('base64')
let png, sealed

before(async () => {
    await M.start(); const v = await M.visitor(P), { page } = v; await page.goto(M.origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: M.WAIT }); await page.fill('#start-text', SECRET); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: M.WAIT }); await M.oldWords(page)          // an older picture, with six words: it must keep opening (#522 e)
    await page.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: M.WAIT }); png = (await M.saved(page, () => page.click('#live-save'))).body
    sealed = await page.evaluate(async b => { const { inPicture } = await import('/assets/app/picture.js'), got = await inPicture(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'x.png', { type: 'image/png' })); return 's.' + btoa(String.fromCharCode(...got.bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }, b64(png)); await v.context.close()
})
after(M.end)

test('a finger that rests on a button presses it once, and selects no word; one that moves away, or a short one, is as before (#464)', async () => {
    const v = await M.visitor(P), { page } = v, cdp = await v.context.newCDPSession(page); await at(page, '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: M.WAIT })
    await page.waitForLoadState('networkidle'); await page.evaluate(() => { window.pressed = {}; for (const id of ['paste-button', 'paste-got']) document.getElementById(id).addEventListener('click', () => { window.pressed[id] = (window.pressed[id] ?? 0) + 1 }) })
    const rest = async (id, ms, away = 0) => { await page.locator('#' + id).scrollIntoViewIfNeeded(); const b = await page.locator('#' + id).boundingBox(), p = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await page.waitForTimeout(ms); if (away) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y + away }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400) }
    for (const id of ['paste-got', 'paste-button']) {
        await rest(id, 900); assert.equal(await page.evaluate(id => window.pressed[id], id), 1, `${id}: one press`); assert.equal(await page.evaluate(() => String(getSelection())), ''); assert.equal(await page.evaluate(id => getComputedStyle(document.getElementById(id)).userSelect, id), 'none')
    }
    await rest('paste-got', 900, 60); assert.equal(await page.evaluate(() => window.pressed['paste-got']), 1, 'moved away: no press'); await page.tap('#paste-got'); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => window.pressed['paste-got']), 2, 'a short one is one press'); await v.context.close()
})

describe('Paste picture', () => {
    for (const [to, button, says] of PLACES) {
        test(`${to}: a picture that was copied opens as one that was chosen, and so does its text`, async () => {
            const v = await M.visitor(P), { page } = v
            for (const items of [{ 'image/png': b64(png) }, { 'text/plain': b64(sealed) }]) { await at(page, to); await copy(page, items); await page.click(button); await page.waitForURL('**/secret/', { timeout: M.WAIT }); await page.waitForFunction(() => /Passphrase/.test(document.querySelector('main').innerText), null, { timeout: M.WAIT }) }
            assert.deepEqual(v.faults, []); await v.context.close()
        })
        test(`${to}: another picture, a text, nothing, and a no: each has its sentence, "Choose a picture" stays, and nothing is sent`, async () => {
            const v = await M.visitor(P), { page } = v; await at(page, to)
            const photo = await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), x = c.getContext('2d'); x.fillStyle = '#486'; x.fillRect(0, 0, 640, 480); return c.toDataURL().split(',')[1] }), sent = v.sent.length
            const told = async want => page.waitForFunction(([says, want]) => new RegExp(want).test(document.querySelector(says).textContent), [says, want], { timeout: M.WAIT })
            await copy(page, { 'image/png': photo }); await page.click(button); await told(to === '/open/' ? 'We found nothing from Send in this picture' : 'We found no secret in this picture'); assert.equal(new URL(page.url()).pathname, to)
            await page.evaluate(() => { delete URL.canParse }); await copy(page, { 'text/plain': b64('See you at eight') }); await page.click(button); await told('There is no picture in what you copied')
            await page.evaluate(() => { navigator.clipboard.read = async () => [] }); await page.click(button); await told('There is no picture in what you copied')
            await page.evaluate(() => { navigator.clipboard.read = async () => { throw new DOMException('no', 'NotAllowedError') } }); await page.click(button); await told('did not let the page read what you copied'); await M.look(page, 'refused')
            assert.ok(await page.isVisible(to === '/' ? '#choose' : '#choose-picture')); assert.ok(!v.sent.slice(sent).some(x => !x.startsWith('GET ')), 'nothing was sent'); assert.deepEqual(v.faults, []); await v.context.close()
        })
    }
    test('a browser that copied only the address of a picture is told so: with the button, with a paste, and with a drop, on every page that opens pictures; and no other site is asked (#525)', async () => {
        const WHERE = 'https://media.example/card.jpg', HTML = `<meta charset="utf-8"><img src="${WHERE}">`, want = /the address of the picture, and not the picture itself\W[\s\S]*Take a screenshot of it/
        for (const [to, button, says] of [...PLACES, ['/secret/', '#paste-button', '#open-error']]) {
            const v = await M.visitor(P), { page } = v, told = async how => { await page.waitForFunction(([s, w]) => new RegExp(w).test(document.querySelector(s)?.textContent ?? ''), [says, want.source], { timeout: M.WAIT }).catch(() => assert.fail(`${to} ${how}: ${says} says nothing`)) }
            for (const items of [{ 'text/html': b64(HTML) }, { 'text/html': b64(HTML), 'text/plain': b64(WHERE) }, { 'text/plain': b64(WHERE) }]) { await at(page, to); await copy(page, items); await page.click(button); await told(`button ${Object.keys(items)}`) }
            const give = (kind, data) => page.evaluate(([kind, data]) => { const d = new DataTransfer(); for (const [t, x] of Object.entries(data)) d.setData(t, x); const paste = kind === 'paste', E = paste ? ClipboardEvent : DragEvent, more = { [paste ? 'clipboardData' : 'dataTransfer']: d, bubbles: true, cancelable: true }, el = document.querySelector('h1'); for (const k of paste ? ['paste'] : ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new E(k, more)) }, [kind, data])
            await at(page, to); await give('paste', { 'text/html': HTML }); await told('paste'); await at(page, to); await page.evaluate(() => document.querySelector('h1').dispatchEvent(new DragEvent('dragenter', { dataTransfer: new DataTransfer(), bubbles: true }))); await page.waitForTimeout(500); await give('drop', { 'text/html': HTML }); await told('drop')
            assert.ok(!v.sent.some(x => x.includes('media.example'))); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    for (const canRead of [true, false]) test(`phone: distinguish files from secrets, clipboard read ${canRead}`, async () => {
        const v = await M.visitor(P), { page } = v
        if (!canRead) await v.context.addInitScript(() => { delete Clipboard.prototype.read })
        await at(page, '/')
        assert.equal(await page.isVisible('#paste-got'), canRead)
        if (!canRead) assert.equal(await page.innerText('#got-how'), 'Choose it here')
        await at(page, '/open/')
        assert.equal(await page.isVisible('#paste-picture'), canRead)
        assert.ok(await page.isVisible('#paste-how'))
        assert.equal(await page.innerText('#paste-how'), 'For files, choose the original picture. For a secret, a screenshot may work too.')
        await v.context.close()
    })
    test('a file that is saved is not yet given: the title says so, the buttons are on the first screen of a phone, and the one who gets it presses "Save the file"', async () => {
        const v = await M.visitor({ ...P, viewport: { width: 375, height: 667 }, token: true }), { page } = v; await page.goto(M.origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: M.WAIT }); await page.setInputFiles('#file', { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') })
        await page.waitForSelector('#via-box:not(.hidden)', { timeout: M.WAIT }); await page.check('input[name=via][value=transfer]'); await page.click('#go'); await page.waitForSelector('#give-save', { timeout: M.WAIT }); await page.waitForFunction(() => /Ready/.test(document.querySelector('#file-card-says')?.textContent ?? ''), null, { timeout: M.WAIT })
        assert.equal(await page.innerText('#result h2'), 'Now give them the picture'); assert.match(await page.innerText('#sent-name'), /^plan\.txt is encrypted, and on the server\. Nobody knows of it yet\.$/); const y = await page.evaluate(() => ['#give-save', '#file-live'].map(s => document.querySelector(s).getBoundingClientRect())); assert.ok(y[0].bottom <= 667 && y[0].bottom < y[1].top, `${y[0].bottom} ${y[1].top}`); await M.look(page, 'saved')
        const card = (await M.saved(page, () => page.click('#give-save'))).body, w = await M.visitor(P); await at(w.page, '/open/'); await copy(w.page, { 'image/png': b64(card) }); await w.page.click('#paste-picture'); await w.page.waitForSelector('#save-file', { timeout: M.WAIT }); assert.equal(await w.page.innerText('#save-file'), 'Save the file')
        assert.deepEqual([...v.faults, ...w.faults], []); await v.context.close(); await w.context.close()
    })
    test('/use/with-your-agent/: a press copies the words for the agent as they stand, in both languages; without the clipboard they are selected (Issues__Send #713)', async () => {
        for (const [lang, options, say, no] of [['', {}, 'Copied', /did not let us copy/], ['/pt', { locale: 'pt-PT' }, 'Copiado', /não nos deixou copiar/]]) {
            const v = await M.visitor({ clipboard: true, viewport: { width: 390, height: 844 }, ...options }), { page } = v; await M.go(page, lang + '/use/with-your-agent/'); const rows = page.locator('main blockquote + .row-actions'), n = await page.locator('main blockquote').count(); assert.ok(n >= 4); assert.equal(await rows.count(), n); const said = await page.locator('main').innerText(); assert.equal(said.match(/company that runs|empresa que gere/g)?.length, 1, 'the company that runs the agent is named once (Issues__Send #1324)'); assert.ok(await page.locator('#who').evaluate(e => e.compareDocumentPosition(document.querySelector('main blockquote')) & 4), 'which agents can, before the first words')
            for (let i = 0; i < n; i++) { const words = (await page.locator('main blockquote').nth(i).innerText()).trim(); await rows.nth(i).locator('button').click(); await page.waitForFunction(([i, say]) => document.querySelectorAll('main blockquote + .row-actions [role=status]')[i].textContent === say, [i, say], { timeout: M.WAIT }); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), words) }
            await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new DOMException('no', 'NotAllowedError') } }); await rows.first().locator('button').click(); await page.waitForFunction(re => new RegExp(re).test(document.querySelector('main blockquote + .row-actions [role=status]').textContent), no.source, { timeout: M.WAIT }); assert.equal((await page.evaluate(() => getSelection().toString())).trim(), (await page.locator('main blockquote').first().innerText()).trim()); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('/use/with-your-agent/: each button says what it copies, and the part about a picture leads to Open, in the same language (Issues__Send #764)', async () => {
        for (const [lang, options, names] of [['', {}, ['Copy the password request', 'Copy the words', 'Copy the picture question', 'Copy the key request', 'Copy the reply request']], ['/pt', { locale: 'pt-PT' }, null]]) for (const width of [390, 1366]) {
            const v = await M.visitor({ clipboard: true, viewport: { width, height: 844 }, ...options }), { page } = v; await M.go(page, lang + '/use/with-your-agent/#to-read'); const buttons = page.locator('main blockquote + .row-actions button')
            if (lang) await page.waitForFunction(() => [...document.querySelectorAll('main blockquote + .row-actions button')].every(b => /^Copiar /.test(b.innerText)), null, { timeout: M.WAIT })
            const got = await buttons.allInnerTexts(); assert.equal(new Set(got).size, 5); if (names) assert.deepEqual(got, names); for (const name of got) assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, name)
            for (let i = 0; i < got.length; i++) { await buttons.nth(i).focus(); await page.keyboard.press('Enter'); await page.waitForFunction(i => document.querySelectorAll('main blockquote + .row-actions [role=status]')[i].textContent, i, { timeout: M.WAIT }); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), (await page.locator('main blockquote').nth(i).innerText()).trim()) }
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll')
            const at = await page.evaluate(() => { let e = document.querySelector('#to-read'), n = 0; while ((e = e.nextElementSibling) && e.tagName !== 'H2') { const a = e.querySelector('a'); if (a) { a.id = 'the-first-link'; n++ } } return n }); assert.equal(at, 1, 'one link in this part')
            await page.click('#the-first-link'); await page.waitForURL(/\/open\/(\?lang=pt)?$/, { timeout: M.WAIT }); await page.waitForFunction(l => document.documentElement.lang.startsWith(l), lang ? 'pt' : 'en', { timeout: M.WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
})
