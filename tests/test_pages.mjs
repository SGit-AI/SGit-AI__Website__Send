/* test_pages.mjs: every page of the sitemap at 320 px, the smallest screen: one title that one sees, nothing that makes the page slide sideways, no error, and a table or
 * a piece of code that is too wide can be reached and scrolled with the keyboard. From the visit to v0.2.0 on 26 December 2026.   node --test tests/test_pages.mjs   See browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { WWW, start, end, visitor, go } from './browser.mjs'
before(start); after(end)
const urls = [...(await readFile(path.join(WWW, 'sitemap.xml'), 'utf8')).matchAll(/<loc>https:\/\/[^/]+([^<]*)/g)].map(m => m[1])

describe('every page on the smallest screen', () => {
    test('one title, no sideways slide, no error, and what is too wide can be reached with the keyboard', async () => {
        assert.ok(urls.length > 60); const wrong = [], v = await visitor({ viewport: { width: 320, height: 700 } }), { page } = v
        await v.context.route(u => !['127.0.0.1', 'api.send.sgit.ai'].includes(u.hostname) && u.protocol === 'https:', r => r.abort())          // the drawings of the storyboards come from another site: not here
        for (const u of urls) {
            const board = u.startsWith('/storyboards/'); v.faults.length = 0; await go(page, u); await page.waitForLoadState('load')
            await page.waitForFunction(() => [...document.querySelectorAll('h1')].some(x => x.checkVisibility()), null, { timeout: 5000 }).catch(() => {})          // an app page (/secret/share/) shows its title from its code, a moment after load: wait for it, not for load
            const got = await page.evaluate(() => ({ titles: [...document.querySelectorAll('h1')].filter(x => x.checkVisibility()).length, wide: document.documentElement.scrollWidth - innerWidth, stuck: [...document.querySelectorAll('main table, main pre')].filter(x => x.checkVisibility() && x.scrollWidth > x.clientWidth + 1 && x.tabIndex < 0).length, small: (b => b && b.getBoundingClientRect().height < 24)(document.querySelector('.sg-obs-panel-btn')) }))
            if (got.titles !== 1) wrong.push(`${u}: ${got.titles} titles`); if (got.wide > 0) wrong.push(`${u}: ${got.wide} px too wide`); if (got.stuck) wrong.push(`${u}: ${got.stuck} that the keyboard cannot reach`); if (got.small) wrong.push(`${u}: a button under 24 px`); if (!board && v.faults.length) wrong.push(`${u}: ${v.faults[0]}`)
        }
        assert.deepEqual(wrong, []); await v.context.close()
    })
    test('the arrow keys scroll a wide table, and one that fits is no stop', async () => {
        const v = await visitor({ viewport: { width: 320, height: 700 } }), { page } = v; await go(page, '/learn/'); await page.waitForLoadState('load'); const table = page.locator('main table[tabindex="0"]').first(); await table.focus(); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
        await page.waitForFunction(() => document.activeElement.scrollLeft > 0); await page.setViewportSize({ width: 1600, height: 900 }); await page.waitForFunction(() => ![...document.querySelectorAll('main table')].some(t => t.scrollWidth <= t.clientWidth + 1 && t.tabIndex === 0)); await v.context.close()
    })
})
