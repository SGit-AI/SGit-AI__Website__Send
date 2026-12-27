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
// Seed after loading so no setting can affect the page that reads the list.
for (const path of ['/keys/', '/pt/keys/']) test(path + ' recognise settings and one-use notes without consuming them', async () => {
    const translate = path.startsWith('/pt/') ? pt : s => s
    const entries = [
        ['localStorage', 'send.sgit.ai.api-base', 'Alternative source for the Send API'],
        ['localStorage', 'send.sgit.ai.acct.moving-contacts', 'Reminder to finish moving contacts'],
        ['sessionStorage', 'send.sgit.ai.contact', 'Contact chosen for the next send'],
        ['sessionStorage', 'send.sgit.ai.for', 'Public key chosen for the next send'],
        ['sessionStorage', 'send.sgit.ai.try-drive', 'Google Drive trial in this tab'],
        ['sessionStorage', 'send.secret.done', 'Step to count after making or opening a secret']
    ]
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        const panel = page.locator('#browser-notes'), toggle = panel.locator(':scope > summary')
        await toggle.waitFor({ timeout: WAIT })
        await page.waitForLoadState('networkidle')
        await page.evaluate(rows => {
            for (const [scope, name] of rows) window[scope].setItem(name, 'sample-note')
            sessionStorage.setItem('send.sgit.ai.contact.extra', 'sample-note')
        }, entries)
        v.sent.length = 0
        await toggle.press('Enter')
        for (const [scope, name, label] of entries) {
            const lists = panel.locator('h3 + ul')
            const row = (scope === 'localStorage' ? lists.first() : lists.last()).locator('li').filter({ hasText: translate(label) })
            await row.waitFor({ timeout: WAIT })
            assert.equal(await row.locator('code').isVisible(), false)
            await row.locator('summary').press('Enter')
            assert.equal(await row.locator('code').innerText(), name)
        }
        assert.ok((await panel.innerText()).includes(translate('Other entry')))
        assert.doesNotMatch(await panel.innerHTML(), /sample-note|contact[.]extra/)
        assert.ok(await page.evaluate(rows => rows.every(([scope, name]) => window[scope].getItem(name) === 'sample-note'), entries))
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(v.sent.length, 0)
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})

// Synthetic records only. No keys or contact details are needed to count records.
async function seed(page) {
    await page.evaluate(() => new Promise((resolve, reject) => {
        const req = indexedDB.open('send.sgit.ai.keys', 2)
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
            const tx = req.result.transaction(['mine', 'contacts'], 'readwrite')
            tx.objectStore('mine').put({ fingerprint: 'sample-one' })
            for (const id of ['sample-two', 'sample-three']) tx.objectStore('contacts').put({ fingerprint: id, name: 'Blue boat' })
            tx.oncomplete = () => { req.result.close(); resolve() }
            tx.onabort = () => reject(tx.error)
        }
    }))
}

async function totals(page) {
    await page.locator('#browser-notes > summary').press('Enter')
    await page.waitForFunction(() => {
        const numbers = document.querySelectorAll('#key-counts strong')
        return numbers.length === 2 && [...numbers].every(n => n.textContent !== '…')
    }, null, { timeout: WAIT })
    return page.locator('#key-counts strong').allTextContents()
}

for (const path of ['/keys/', '/pt/keys/']) test(path + ' count records on request, including when only one store is available', async () => {
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        await page.waitForSelector('#make-key', { timeout: WAIT })
        await page.waitForLoadState('networkidle')
        await seed(page)
        v.sent.length = 0
        await page.evaluate(() => {
            window.reads = []
            for (const op of ['count', 'getAll', 'get', 'openCursor']) {
                const f = IDBObjectStore.prototype[op]
                IDBObjectStore.prototype[op] = function (...args) { window.reads.push(op); return f.apply(this, args) }
            }
        })
        assert.deepEqual(await totals(page), ['1', '2'])
        assert.deepEqual(await page.evaluate(() => window.reads), ['count', 'count'])
        const panel = page.locator('#browser-notes')
        assert.ok(!/sample-|Blue boat/.test(await panel.innerHTML()))
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(v.sent.length, 0)
        await panel.locator(':scope > summary').press('Space')
        await page.waitForSelector('#key-counts', { state: 'detached', timeout: WAIT })
        await page.evaluate(() => {
            const run = IDBDatabase.prototype.transaction
            IDBDatabase.prototype.transaction = function (store, mode) {
                if (store === 'contacts') throw new Error('unavailable')
                return run.call(this, store, mode)
            }
        })
        const unavailable = 'Count unavailable'
        assert.deepEqual(await totals(page), ['1', path === '/keys/' ? unavailable : pt(unavailable)])
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})

for (const ends of ['never', 'tab']) test('account ' + ends + ' keeps its counts separate from the browser', async () => {
    const v = await visitor(), { page } = v
    try {
        await go(page, '/keys/')
        await page.waitForSelector('#make-key', { timeout: WAIT })
        await seed(page)
        await go(page, '/login/')
        await page.check('input[name=ends][value=' + ends + ']')
        await page.click('#start')
        if (ends === 'never') await page.click('#leave', { timeout: WAIT })
        await page.waitForSelector('#line', { timeout: WAIT })
        await go(page, '/keys/')
        await page.waitForSelector(ends === 'tab' ? '#make-key' : '#my-key [data-key]', { timeout: WAIT })          // #605: the key of an identity is made at once, a tab's on the page
        assert.deepEqual(await totals(page), ends === 'tab' ? ['0', '0'] : ['1', '0'])          // #605: an identity of this browser has its key from the start; none of the browser's own
        assert.match(await page.innerText('#key-counts h3'), ends === 'tab' ? /page only/ : /this account/)
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})
