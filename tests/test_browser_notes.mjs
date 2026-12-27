/* #509. Local simulation with made-up settings. Never print the storage contents. */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, go, WAIT } from './browser.mjs'
import { pt } from './lang.mjs'

before(start)
after(end)

for (const path of ['/keys/', '/pt/keys/']) test(path + ' list browser and tab notes without showing values', async () => {
    const translate = path.startsWith('/pt/') ? pt : s => s
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        const panel = page.locator('#browser-notes'), toggle = panel.locator(':scope > summary')
        await toggle.waitFor({ timeout: WAIT })
        await page.waitForLoadState('networkidle')
        await page.evaluate(() => {
            localStorage.setItem('sgit.send.ui.theme', 'ocean')
            sessionStorage.setItem('future-sample-name', 'maré')
        })
        const unchanged = () => page.evaluate(() => localStorage.getItem('sgit.send.ui.theme') === 'ocean' && sessionStorage.getItem('future-sample-name') === 'maré')
        v.sent.length = 0
        await toggle.press('Enter')
        await panel.locator('li').first().waitFor({ timeout: WAIT })
        const theme = panel.locator('li').filter({ hasText: translate('Page colours') })
        assert.match(await theme.innerText(), /5 B/)
        assert.equal(await theme.locator('code').isVisible(), false)
        await theme.locator('summary').press('Space')
        assert.equal(await theme.locator('code').innerText(), 'sgit.send.ui.theme')
        assert.equal(await panel.locator('h3').last().innerText(), translate('In this tab'))
        assert.ok(await panel.locator('h3 + ul').last().locator('li').filter({ hasText: translate('Other entry') }).filter({ hasText: '5 B' }).count())
        assert.ok(!/ocean|future-sample-name|maré/.test(await panel.innerHTML()))
        assert.ok(await unchanged())
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(v.sent.length, 0)
        await toggle.press('Enter')
        await panel.locator('li').first().waitFor({ state: 'detached', timeout: WAIT })
        await page.evaluate(() => {
            sessionStorage.clear()
            const get = Storage.prototype.getItem
            Storage.prototype.getItem = function (k) {
                if (this === localStorage) throw new Error('unavailable')
                return get.call(this, k)
            }
        })
        await toggle.press('Enter')
        await panel.locator('h3').first().waitFor({ timeout: WAIT })
        const text = await panel.innerText()
        assert.ok(text.includes(translate('This browser did not allow a check here.')))
        assert.ok(text.includes(translate('Nothing stored here.')))
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})
