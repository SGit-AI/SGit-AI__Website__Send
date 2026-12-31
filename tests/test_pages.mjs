/* test_pages.mjs: every page of the sitemap at 320 px, the smallest screen: one title that one sees, nothing that makes the page slide sideways, no error, and a table or
 * a piece of code that is too wide can be reached and scrolled with the keyboard. From the visit to v0.2.0 on 26 December 2026.   node --test tests/test_pages.mjs   See browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { WWW, start, end, visitor, go, noFault } from './browser.mjs'
before(start); after(end)
const urls = [...(await readFile(path.join(WWW, 'sitemap.xml'), 'utf8')).matchAll(/<loc>https:\/\/[^/]+([^<]*)/g)].map(m => m[1])

describe('every page on the smallest screen', () => {
    test('one title, no sideways slide, no error, and what is too wide can be reached with the keyboard', async () => {
        assert.ok(urls.length > 60); const wrong = [], v = await visitor({ viewport: { width: 320, height: 700 } }), { page } = v
        await v.context.route(u => !['127.0.0.1', 'localhost', 'api.send.sgit.ai'].includes(u.hostname) && u.protocol === 'https:', r => r.abort())          // the drawings of the storyboards come from another site: not here
        for (const u of urls) {
            const board = u.startsWith('/storyboards/'); v.faults.length = 0; await go(page, u); await page.waitForLoadState('load')
            await page.waitForFunction(() => [...document.querySelectorAll('h1')].some(x => x.checkVisibility()), null, { timeout: 5000 }).catch(() => {})          // an app page (/secret/share/) shows its title from its code, a moment after load: wait for it, not for load
            const got = await page.evaluate(() => ({ titles: [...document.querySelectorAll('h1')].filter(x => x.checkVisibility()).length, wide: document.documentElement.scrollWidth - innerWidth, stuck: [...document.querySelectorAll('main table, main pre')].filter(x => x.checkVisibility() && x.scrollWidth > x.clientWidth + 1 && x.tabIndex < 0).length, small: (b => b && b.getBoundingClientRect().height < 24)(document.querySelector('.sg-obs-panel-btn')) }))
            if (got.titles !== 1) wrong.push(`${u}: ${got.titles} titles`); if (got.wide > 0) wrong.push(`${u}: ${got.wide} px too wide`); if (got.stuck) wrong.push(`${u}: ${got.stuck} that the keyboard cannot reach`); if (got.small) wrong.push(`${u}: a button under 24 px`); if (!board && v.faults.length) wrong.push(`${u}: ${v.faults[0]}`)
        }
        assert.deepEqual(wrong, []); await v.context.close()
    })
    test('under the mouse a button keeps its words: also a link that is a button', async () => {
        const v = await visitor({ viewport: { width: 1100, height: 900 } }), { page } = v, empty = []; let seen = 0
        for (const u of ['/', '/sent/', '/examples/', '/use-cases/write-to-each-other/', '/tools/']) {
            await go(page, u); await page.waitForLoadState('networkidle')
            for (const b of await page.locator('main .btn:visible').all()) { await b.hover({ timeout: 3000 }).catch(() => {}); if (!await b.evaluate(x => x.matches(':hover'))) continue; seen++; const [ink, ground, words] = await b.evaluate(async x => { await Promise.all(x.getAnimations().map(a => a.finished.catch(() => {}))); const s = getComputedStyle(x); return [s.color, s.backgroundColor, x.textContent.trim()] }); if (ink === ground) empty.push(`${u}: ${words}`) }
        }
        assert.ok(seen > 5, `${seen} buttons`); assert.deepEqual(empty, []); await v.context.close()
    })
    test('the arrow keys scroll a wide table, and one that fits is no stop', async () => {
        const v = await visitor({ viewport: { width: 320, height: 700 } }), { page } = v; await go(page, '/learn/'); await page.waitForLoadState('load'); const table = page.locator('main table[tabindex="0"]').first(); await table.focus(); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
        await page.waitForFunction(() => document.activeElement.scrollLeft > 0); await page.setViewportSize({ width: 1600, height: 900 }); await page.waitForFunction(() => ![...document.querySelectorAll('main table')].some(t => t.scrollWidth <= t.clientWidth + 1 && t.tabIndex === 0)); await v.context.close()
    })
})
describe('/404.html: the swift (#549)', () => {          // ?here: at the bare address the tests have an empty page, see code.mjs
    const LOST = '/404.html?here', LINKS = ['/', '/open/', '/tools/', '/llms.txt'], bird = page => page.evaluate(() => { const c = document.querySelector('#swift canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) n = n * 31 + d[i] + d[i + 3] | 0; return n })
    /** All that the Tab key reaches, in its order. */
    async function stops(page) { await page.evaluate(() => { document.activeElement.blur(); getSelection().collapse(document.body, 0) }); const out = []; for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); const at = await page.evaluate(() => { const e = document.activeElement; return e === document.body ? '' : e.getAttribute('href') ?? e.getAttribute('aria-label') }); if (!at || out.includes(at)) break; out.push(at) } return out }
    const still = async page => { const was = await bird(page); await page.waitForTimeout(400); assert.equal(await bird(page), was, 'it stands still') }, flies = async (page, key) => { await page.focus('#swift button'); const was = await bird(page); await page.keyboard.press(key); await page.waitForTimeout(700); assert.notEqual(await bird(page), was, `${key} makes it fly`) }
    const BUTTON = 'The swift of our logo. Press it, and it flies again', calm = async page => { await page.waitForSelector('#swift[role=img] > canvas'); assert.equal(await page.getByRole('img', { name: 'The swift of our logo', exact: true }).count(), 1); assert.deepEqual(await stops(page), LINKS); await still(page) }, lively = async page => { await page.waitForSelector('#swift > button > canvas'); assert.equal(await page.locator('#swift[role]').count(), 0); assert.equal(await page.getByRole('img', { name: 'The swift of our logo', exact: true }).count(), 0); assert.deepEqual(await stops(page), [BUTTON, ...LINKS]) }
    for (const width of [320, 390, 1280]) test(`with less motion it is a picture and no button, before and after a change of the setting; else Enter and Space make it fly; ${width} px`, async () => {
        const a = await visitor({ reducedMotion: 'reduce', viewport: { width, height: 800 } }), { page } = a; await go(page, LOST); await page.waitForLoadState('load'); await calm(page); await page.emulateMedia({ reducedMotion: 'no-preference' }); await lively(page); await flies(page, 'Space'); await page.emulateMedia({ reducedMotion: 'reduce' }); await calm(page); assert.deepEqual(a.faults, []); await a.context.close()
        const b = await visitor({ viewport: { width, height: 800 } }); await go(b.page, LOST); await b.page.waitForSelector('#swift button'); await lively(b.page); await flies(b.page, 'Enter'); await b.page.focus('#swift button'); await b.page.emulateMedia({ reducedMotion: 'reduce' }); await calm(b.page); assert.deepEqual(b.faults, []); await b.context.close()
    })
})
describe('our accessibility check', { skip: process.env.AXE ? false : 'AXE says where axe-core is' }, () => {
    test('it judges the contrast of text with a decoration behind it, which axe leaves open: light grey on white is found, dark text is not, and the page is as it was (#535)', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html')
        await page.evaluate(() => { document.body.innerHTML = '<main><h1>A title</h1><div id="card"><p id="words">Made-up words on a card.</p></div></main>'; const s = document.createElement('style'); s.textContent = '#card { position: relative; background: #fff; padding: 20px } #card::before { content: ""; position: absolute; inset: 0; background: #fff; z-index: -1 } #words { color: #ddd }'; document.head.append(s) })
        await assert.rejects(noFault(page, 'light grey'), e => e.actual?.some(x => /color-contrast #words/.test(x)))
        assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('#card'), '::before').content), /^""$/, 'the decoration is back')
        await page.evaluate(() => { document.querySelector('#words').style.color = '#222' }); await noFault(page, 'dark'); await v.context.close()
    })
})
