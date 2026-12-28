/* test_designs.mjs: the designs of the home page in a pop-up (issue 339): to see, to show on a call, and to pick.
 *
 *   node --test tests/test_designs.mjs
 *
 * See browser.mjs for SEND_API, AXE and SHOTS. PART=designs is all of it. The policy as it is published: test_policy.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { start, end, visitor, go, look, origin, ROOT, WAIT } from './browser.mjs'

const { key: KEY, tabs: [{ designs }] } = JSON.parse(await readFile(path.join(ROOT, 'website/data/designs.json'), 'utf8')), names = designs.map(d => `${d.n}. ${d.name}`)
const kept = page => page.evaluate(k => localStorage.getItem(k), KEY)
const dialog = page => page.locator('#designs-popup dialog'), press = (page, name) => dialog(page).getByRole('button', { name, exact: true }).click()
/** The way there: in the menu Theme, on a design in its own bar. */
const ask = async page => { const a = page.locator(':is(.ni-designs, .d-bar a[data-designs])').first(); if (!await a.isVisible()) { const small = page.locator('.nav-toggle'), theme = page.locator('.ni-theme .nl'); if (await small.isVisible()) { if (!await theme.isVisible()) await small.click(); if (!await a.isVisible()) await theme.click() } else await theme.hover() } await a.click(); await page.mouse.move(5, 700) }
const all = async page => { await ask(page); await dialog(page).locator('li').first().waitFor() }
const large = (page, n) => dialog(page).locator('li button').nth(n - 1).click(), title = page => dialog(page).locator('h3').innerText()
/** The live page in the pop-up, when it is there. */
const inside = async page => { const h = await page.locator('#designs-popup iframe').elementHandle({ timeout: WAIT }), f = await h.contentFrame(); await f.waitForLoadState('load'); return f }
const focus = page => page.evaluate(() => { let a = document.activeElement; if (a.shadowRoot) a = a.shadowRoot.activeElement ?? a; return a.getAttribute('aria-label') ?? a.textContent.trim() })
/** The browser tells the page a moment after Escape that the pop-up is closed. */
const comesTo = async (page, want) => { for (let i = 0; i < 40 && await focus(page) !== want; i++) await page.waitForTimeout(50); assert.equal(await focus(page), want) }
const quiet = v => { assert.deepEqual(v.faults, []); for (const s of v.sent) assert.ok(s.startsWith('GET ' + origin + '/') || s.startsWith('GET https://api.send.sgit.ai/'), s) }

before(start); after(end)

describe('the designs in a pop-up', { concurrency: 2 }, () => {
    test('nothing of it is loaded before it is asked for; then all of them are there, with the one in use and the new ones marked', async () => {
        const v = await visitor(), { page } = v; await go(page, '/'); await page.waitForLoadState('networkidle'); assert.ok(!v.sent.some(s => /assets\/designs\//.test(s)), 'the home page stays light')
        for (let last = -1, same = 0, i = 0; same < 8 && i < 100; i++) { await page.waitForTimeout(100); const box = v.sent.some(s => s.includes('/assets/app/send.js ')); same = box && v.sent.length === last ? same + 1 : 0; last = v.sent.length }   // the box of the home page comes a moment after the page (385)
        const own = v.sent.length; await all(page); await page.waitForFunction(() => { const i = [...document.querySelector('#designs-popup').shadowRoot.querySelectorAll('li img')]; return i.length && i.every(x => x.naturalWidth === 800) })
        assert.deepEqual(await dialog(page).locator('li b').allInnerTexts(), names); assert.deepEqual(await dialog(page).locator('li span').allInnerTexts(), designs.map(d => d.line)); assert.deepEqual(await dialog(page).locator('li small').allInnerTexts(), Array(designs.filter(d => d.new).length).fill('New, a proposal, by Claude')); assert.deepEqual(await dialog(page).locator('li button:has(i:visible) b').allInnerTexts(), [names[0]])
        assert.ok(await dialog(page).evaluate(d => [...d.querySelectorAll('li')].every(l => l.getBoundingClientRect().bottom < d.getBoundingClientRect().bottom)), 'all of them without scrolling'); assert.equal(page.url(), origin + '/')
        assert.ok(v.sent.slice(own).every(s => /^\/(r\/[0-9a-f]{10}\/)?assets\/designs\//.test(s.replace(`GET ${origin}`, ''))), 'only the files of the designs: ' + v.sent.slice(own).filter(s => !s.includes('/assets/designs/')).map(s => s.split(' ')[1]).join(', ')); quiet(v)
    })
    test('it is on every page that has Theme, on /designs/ and on each design, and not on a page that stores nothing', async () => {
        const { page } = await visitor(); for (const p of ['/send/', '/keys/', '/learn/', '/designs/', '/designs/3/', '/admin/', '/use-cases/for-one-person/']) { await go(page, p); await ask(page); await dialog(page).waitFor(); await page.keyboard.press('Escape'); assert.equal(await dialog(page).isVisible(), false, p) }
        for (const p of ['/secret/', '/tools/']) { await go(page, p); assert.equal(await page.locator('[data-designs], .ni-theme').count(), 0, p) }
    })
    test('one large is the live page itself; arrows and buttons go to the next, from inside the page too, and Back of the browser is not filled', async () => {
        const v = await visitor(), { page } = v; await go(page, '/'); await all(page); const before = await page.evaluate(() => history.length); await large(page, 3); assert.equal(await title(page), names[2])
        let f = await inside(page); assert.equal(f.url(), origin + '/designs/3/'); assert.match(await f.locator('h1').innerText(), /You seal it/); assert.equal(await f.locator('.d-bar').isVisible(), false); assert.equal(await focus(page), 'The next design')
        await page.keyboard.press('ArrowRight'); assert.equal(await title(page), names[3]); await press(page, 'The next design'); assert.equal(await title(page), names[4]); for (const n of [...names.slice(5), names[0]]) { await page.keyboard.press('ArrowRight'); assert.equal(await title(page), n, 'round and round') }
        f = await inside(page); assert.equal(f.url(), origin + '/index.html'); assert.equal(await f.locator('.ni-designs').isVisible(), false); await press(page, 'All designs'); await large(page, 4); f = await inside(page)
        await f.locator('#w-words, textarea').first().fill('made up'); await page.keyboard.press('ArrowLeft'); assert.equal(await title(page), names[3], 'an arrow in a text moves in the text'); await f.locator('h1').click(); await page.keyboard.press('ArrowLeft'); assert.equal(await title(page), names[2]); await inside(page); await page.keyboard.press('ArrowLeft'); assert.equal(await title(page), names[1], 'the focus is not lost')
        assert.equal(await page.evaluate(() => history.length), before); await press(page, 'All designs'); assert.match(await focus(page), /^2\. One thing/); quiet(v)
    })
    test('a design there is for looking: a link, a file box, a dropped file and a key for a page take nobody anywhere', async () => {
        const v = await visitor(), { page } = v; await go(page, '/learn/'); await all(page); await large(page, 4); let f = await inside(page); const at = f.url()
        await f.locator('a[href="/secret/share/"]').first().click(); await dialog(page).getByText('only for looking').waitFor(); await f.locator('h1').click(); await page.keyboard.press('s'); await f.locator('#choose').click()
        await f.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'x.txt')); if (document.querySelector('main').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }))) throw Error('the browser would open the file') })
        await page.waitForTimeout(300); assert.equal(f.url(), at); assert.equal(await f.locator('#picture').innerText(), ''); assert.equal(page.url(), origin + '/learn/')
        await f.evaluate(() => { location.href = '/send/' }); await page.waitForTimeout(800); f = await inside(page); assert.equal(f.url(), at, 'a page that goes away all the same is put back'); quiet(v)
        await press(page, 'All designs'); await large(page, 2); f = await inside(page); await f.locator('a[href="#share"]').first().click(); await f.locator('#share').waitFor(); assert.match(f.url(), /#share$/, 'its own steps work')
    })
    test('computer and phone: the page is as wide as there, and fits', async () => {
        const { page } = await visitor({ viewport: { width: 1100, height: 800 } }); await go(page, '/'); await page.click('.nav-toggle'); await all(page); await large(page, 5); const wide = async () => [await (await inside(page)).evaluate(() => innerWidth), await page.locator('#designs-popup .stage').evaluate(s => { const a = s.getBoundingClientRect(), b = s.querySelector('.view').getBoundingClientRect(); return b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 2 })]
        assert.deepEqual(await wide(), [1280, true]); await press(page, 'Phone'); assert.deepEqual(await wide(), [390, true]); assert.equal(await dialog(page).getByRole('button', { name: 'Phone', exact: true }).getAttribute('aria-pressed'), 'true'); await press(page, 'The next design'); assert.deepEqual(await wide(), [390, true], 'it stays')
    })
    test('full screen is only the design with its name; the arrows still work, up and down move the page, and Escape comes back', async () => {
        const v = await visitor(), { page } = v; await go(page, '/'); await all(page); await large(page, 3); await inside(page); await press(page, 'Full screen'); await page.waitForFunction(() => document.querySelector('#designs-popup').shadowRoot.querySelector('dialog.bare'))
        const seen = () => page.evaluate(() => { const r = document.querySelector('#designs-popup').shadowRoot, b = r.querySelector('.view').getBoundingClientRect(); return { size: [b.left, b.top, Math.round(b.right) === innerWidth, Math.round(b.bottom) === innerHeight], buttons: [...r.querySelectorAll('button, a')].filter(x => { const q = x.getBoundingClientRect(); return q.width && r.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) === x }).map(x => x.textContent) } })
        await page.waitForTimeout(300); assert.deepEqual(await seen(), { size: [0, 0, true, true], buttons: [names[2]] })
        await page.keyboard.press('ArrowRight'); let f = await inside(page); await page.waitForTimeout(200); assert.deepEqual((await seen()).buttons, [names[3]]); await page.keyboard.press('PageDown'); await f.waitForFunction(() => scrollY > 100); await page.keyboard.press('ArrowRight'); await inside(page); assert.deepEqual((await seen()).buttons, [names[4]])
        await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#designs-popup').shadowRoot.querySelector('dialog.bare') && !document.fullscreenElement); assert.equal(await title(page), names[4]); assert.equal(await focus(page), 'Full screen')
        await press(page, 'Full screen'); await page.waitForTimeout(200); await dialog(page).locator('.corner').click(); assert.equal(await dialog(page).locator('.corner').isVisible(), false, 'with a finger: a press on the name'); await page.keyboard.press('Escape'); assert.equal(await dialog(page).isVisible(), false); quiet(v)
    })
    test('without full screen in the browser, as on an iPhone, it fills the window and Escape comes back', async () => {
        const { page } = await visitor(); await page.addInitScript(() => { delete Element.prototype.requestFullscreen }); await go(page, '/keys/'); await all(page); await large(page, 2); await press(page, 'Full screen'); assert.ok(await dialog(page).locator('.corner').isVisible()); await page.keyboard.press('ArrowRight'); assert.equal(await dialog(page).locator('.corner').innerText(), names[2]); await page.keyboard.press('Escape'); assert.equal(await dialog(page).locator('.corner').isVisible(), false); assert.ok(await dialog(page).isVisible())
    })
    test('"Use this one": the home page opens in it, with nothing of the usual page seen on the way, until the usual one is taken back', async () => {
        const v = await visitor(), { page } = v; await page.addInitScript(() => { if (location.pathname === '/' && top === window) (function see() { if (document.body?.getClientRects().length) console.log('seen: the usual page'); requestAnimationFrame(see) })() })
        await go(page, '/learn/'); await all(page); await large(page, 3); await press(page, 'Use this one'); assert.equal(await kept(page), '3'); assert.match(await dialog(page).getByRole('status').innerText(), /From now on the home page opens as By post, in this browser/); assert.ok(await dialog(page).getByRole('button', { name: 'In use', exact: true }).isVisible())
        await dialog(page).getByRole('link', { name: 'See the home page' }).click(); await page.waitForURL('**/designs/3/'); assert.deepEqual(v.said.filter(s => /seen/.test(s)), []); await go(page, '/?from=a-link'); assert.equal(page.url(), origin + '/designs/3/?from=a-link')
        await go(page, '/#help'); assert.equal(page.url(), origin + '/#help', 'a place that only the usual page has'); await go(page, '/designs/5/'); assert.equal(page.url(), origin + '/designs/5/', 'an address that somebody sent opens as it is')
        await page.locator('.d-bar a').first().click(); await page.waitForURL('**/index.html'); assert.match(await page.innerText('h1'), /^Send a file, a folder or a password, encrypted/); await go(page, '/designs/'); assert.equal(await page.getAttribute('.designs a', 'href'), '/index.html')      // the title of the one box (#385)
        await all(page); assert.deepEqual(await dialog(page).locator('li button:has(i:visible) b').allInnerTexts(), [names[2]]); assert.match(await focus(page), /^3\. By post/); await press(page, 'Back to the usual one'); assert.equal(await kept(page), null, 'nothing is kept for the usual one'); assert.match(await focus(page), /^1\. Dusk/)
        await go(page, '/'); assert.equal(page.url(), origin + '/'); assert.equal(await page.getAttribute('.brand', 'href'), '/'); quiet(v)
    })
    test('an entry that is no design changes nothing, and a browser that keeps nothing is told so', async () => {
        const { page } = await visitor(); await go(page, '/learn/'); for (const bad of ['99', '1', '', '//stranger.example', '../keys']) { await page.evaluate(([k, x]) => localStorage.setItem(k, x), [KEY, bad]); await go(page, '/'); assert.equal(page.url(), origin + '/', bad); await go(page, '/learn/') }
        await page.evaluate(k => { localStorage.removeItem(k); Storage.prototype.setItem = () => { throw Error('full') } }, KEY); await all(page); await large(page, 2); await press(page, 'Use this one'); assert.match(await dialog(page).getByRole('status').innerText(), /did not let us keep your choice/); assert.ok(await dialog(page).getByRole('button', { name: 'Use this one', exact: true }).isVisible())
    })
    test('by keyboard alone: it opens, the focus stays in it, and comes back to the button; on a phone to the menu', async () => {
        const { page } = await visitor(); await go(page, '/'); const key = k => page.keyboard.press(k); await page.focus('.ni-theme .nl'); await page.focus('.ni-designs'); assert.equal(await page.getAttribute('.ni-designs', 'role'), 'button'); await key('Space'); await dialog(page).waitFor(); assert.match(await focus(page), /^1\. Dusk/)
        for (let i = 0; i < designs.length + 4; i++) { await key('Tab'); assert.ok(await page.evaluate(() => [document.body, document.querySelector('#designs-popup')].includes(document.activeElement)), 'nothing below it has the focus') }
        await key('Escape'); await comesTo(page, 'Theme\u25BE'); 
        for (const late of [false, true]) {          // with the mouse over the menu too. late: a busy browser still says that the mouse is over it when the pop-up covers it, and that nothing came or went (it happened at an Escape within 20 ms)
            await page.locator('.ni-theme .nl').hover(); await page.focus('.ni-designs')
            if (late) await page.evaluate(() => { const m = document.querySelector('.ni-theme'), was = Element.prototype.matches; Element.prototype.matches = function (s) { return this === m && s.includes(':hover') || was.call(this, s) }; for (const t of ['mouseenter', 'mouseleave']) addEventListener(t, e => { if (e.target === m) e.stopImmediatePropagation() }, true) })
            await key('Enter'); await dialog(page).waitFor(); await key('Tab'); await key('Enter'); assert.equal(await title(page), names[1]); await key('Escape'); await comesTo(page, 'Theme\u25BE'); if (late) assert.equal(await page.evaluate(() => document.querySelector('.ni-theme').classList.contains('shut')), true, 'and this was the late case')
        }
        await page.setViewportSize({ width: 390, height: 844 }); await go(page, '/'); await page.click('.nav-toggle'); if (!await page.locator('.ni-designs').isVisible()) await page.click('.ni-theme .nl'); await page.click('.ni-designs'); await dialog(page).waitFor(); await key('Escape'); await comesTo(page, 'Menu')
    })
    test('/designs/: a press on a card shows that one large, a new tab still gets its page, and without JavaScript it is a page of links', async () => {
        const { page } = await visitor(); await go(page, '/designs/'); await page.locator('.designs a').nth(3).click(); await dialog(page).waitFor(); assert.equal(await title(page), names[3]); assert.equal(await dialog(page).getByText('Its own page').getAttribute('href'), '/designs/4/')
        const plain = (await visitor({ javaScriptEnabled: false })).page; await plain.goto(origin + '/designs/'); assert.deepEqual(await plain.locator('.designs b').allInnerTexts(), names); await plain.locator('.designs a').nth(2).click(); await plain.waitForURL('**/designs/3/'); await plain.locator('.d-bar a[data-designs]').click(); await plain.waitForURL('**/designs/')
    })
    test('where the policy allows no frame it is a picture of the first screen, says so and leads to the page itself, and what the person had is still there', async () => {
        const v = await visitor(), { page } = v; await go(page, '/send/'); await page.setInputFiles('#file', { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await all(page)
        for (const d of designs) { if (d.n === 1) { await large(page, 1); assert.equal(await dialog(page).getByRole('button', { name: 'Phone', exact: true }).isVisible(), false, 'one picture, so no choice of width') } else await page.keyboard.press('ArrowRight'); const img = dialog(page).locator('.view img'); await img.evaluate(i => i.decode()); assert.deepEqual([await img.getAttribute('src'), await img.evaluate(i => i.naturalWidth), await img.getAttribute('alt')], [`/assets/designs/${d.n}.webp`, 800, d.alt]); assert.equal(await dialog(page).getByRole('link', { name: 'Open the whole design in a new tab' }).getAttribute('href'), d.href)
            assert.ok(await dialog(page).locator('.stage').evaluate(s => { const a = s.getBoundingClientRect(), b = s.querySelector('img').getBoundingClientRect(); return b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1 }), 'all of the picture can be seen') }
        assert.match(await dialog(page).getByRole('status').innerText(), /This is a picture of the first screen/); assert.equal(await page.locator('#designs-popup iframe').count(), 0); await page.keyboard.press('Escape'); assert.equal(await page.evaluate(() => document.querySelector('#file').files.length || document.body.innerText.includes('plan.txt')) !== false, true); quiet(v)
    })
    test('the three proposals in it: live, with their own letters and drawings, and each can be picked', async () => {
        const v = await visitor(), { page } = v; await go(page, '/')
        for (const n of [6, 7, 8]) {
            await all(page); await large(page, n); const f = await inside(page); assert.equal(f.url(), `${origin}/designs/${n}/`); await f.waitForFunction(() => document.fonts.ready.then(() => [...document.fonts].some(x => x.status === 'loaded')))
            assert.ok(await f.locator('canvas').first().evaluate(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(x => x)), 'it is drawn'); assert.equal(await dialog(page).locator('.who small').innerText(), 'New, a proposal, by Claude')
            await press(page, 'Use this one'); assert.equal(await kept(page), String(n)); await go(page, '/'); assert.equal(page.url(), `${origin}/designs/${n}/`); await page.evaluate(k => localStorage.removeItem(k), KEY); await go(page, '/')
        }
        quiet(v)
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 1280]) test(`how it looks, ${colorScheme}, ${width} px: nothing is cut off, axe clean`, async () => {
        const { page } = await visitor({ colorScheme, viewport: { width, height: 844 } }), fits = async at => assert.deepEqual(await dialog(page).evaluate(d => [d, ...d.querySelectorAll('.all, .tools, .top')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.className)), [], at)
        for (const p of ['/', '/designs/2/']) { await go(page, p); if (p === '/' && width < 1160) await page.click('.nav-toggle'); await all(page); await fits('all'); await look(page, `popup-all-${p === '/' ? 'home' : 'designs'}-${colorScheme}-${width}`); await large(page, 1); await press(page, 'The next design'); await press(page, 'Use this one'); await inside(page); await page.waitForTimeout(300); await fits('one'); assert.ok(await page.locator('#designs-popup .stage').evaluate(s => s.clientHeight > 380), 'room for the design'); await look(page, `popup-one-${p === '/' ? 'home' : 'designs'}-${colorScheme}-${width}`); await page.evaluate(k => localStorage.removeItem(k), KEY) }
    })
})
