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
for (const path of ['/keys/', '/pt/keys/']) test(path + ' refresh both note lists in place and report a partial check', async () => {
    const tr = path.startsWith('/pt/') ? pt : s => s
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        await page.waitForLoadState('networkidle')
        const panel = page.locator('#browser-notes'), refresh = panel.locator('#refresh-notes')
        v.sent.length = 0
        await panel.locator(':scope > summary').press('Enter')
        await panel.getByText(tr('How Send reads settings and notes'), { exact: true }).press('Enter')
        for (const text of [
            'This page can read the stored text without asking you first. It measures the text in UTF-8 bytes. It does not open the files listed in it.',
            'The browser gives no date for when each setting or note was saved. Values and unfamiliar names stay hidden.'
        ]) assert.ok((await panel.innerText()).includes(tr(text)))
        await page.evaluate(() => {
            localStorage.setItem('sgit.send.ui.theme', 'sample-colour')
            sessionStorage.setItem('future-note', 'maré')
        })
        assert.equal(await refresh.innerText(), tr('Refresh counts and lists'))
        await refresh.press('Space')
        assert.equal(await page.evaluate(() => document.activeElement.id), 'refresh-notes')
        const status = panel.locator(':scope > div > [role=status]')
        assert.equal(await status.innerText(), tr('Checked both lists again.'))
        const entries = panel.locator('h3 + ul li')
        assert.match(await entries.filter({ hasText: tr('Page colours') }).innerText(), /13 B/)
        assert.ok(await entries.filter({ hasText: tr('Other entry') }).filter({ hasText: '5 B' }).count())
        assert.doesNotMatch(await panel.innerHTML(), /sample-colour|future-note|maré/)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.evaluate(() => {
            localStorage.removeItem('sgit.send.ui.theme')
            Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('unavailable') } })
        })
        await refresh.press('Enter')
        assert.equal(await status.innerText(), tr('Some settings or notes could not be checked.'))
        assert.equal(await entries.filter({ hasText: tr('Page colours') }).count(), 0)
        assert.ok((await panel.innerText()).includes(tr('This browser did not allow a check here.')))
        assert.equal(v.sent.length, 0)
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})

// Seed after loading so no setting can affect the page that reads the list.
for (const path of ['/keys/', '/pt/keys/']) test(path + ' recognise settings and one-use notes without consuming them', async () => {
    const translate = path.startsWith('/pt/') ? pt : s => s
    const entries = [
        ['localStorage', 'send.sgit.ai.accts', 'Personas saved in this browser, and for one in Google Drive the first letter and the domain of its account'],
        ['localStorage', 'send.sgit.ai.acct.here', 'Default persona for new tabs'],
        ['localStorage', 'send.sgit.ai.acct.tabs', 'When temporary personas were last used'],
        ['localStorage', 'send.sgit.ai.acct.ended', 'Notice that a persona expired'],
        ['sessionStorage', 'send.sgit.ai.acct.tab', 'Temporary persona for this tab only'],
        ['sessionStorage', 'send.sgit.ai.acct.chosen', 'Saved persona chosen for this tab'],
        ['sessionStorage', 'send.sgit.ai.acct.out', 'Keep this tab signed out'],
        ['sessionStorage', 'send.sgit.ai.acct.swept', 'Notice that a temporary persona was removed'],
        ['localStorage', 'send.sgit.ai.api-base', 'Alternative source for the Send API'],
        ['localStorage', 'send.sgit.ai.acct.moving-contacts', 'Reminder to finish moving contacts'],
        ['sessionStorage', 'send.sgit.ai.first.closed', 'The line about your key was closed in this tab'],
        ['localStorage', 'send.sgit.ai.first.no', 'You wanted no key here'],
        ['sessionStorage', 'send.sgit.ai.contact', 'Contact chosen for the next send'],
        ['sessionStorage', 'send.sgit.ai.for', 'Public key chosen for the next send'],
        ['sessionStorage', 'send.sgit.ai.vault-to-open', 'Vault on its way to the page Vaults'],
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
            sessionStorage.setItem('send.sgit.ai.acct.chosen.private-name', 'sample-note')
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
        assert.doesNotMatch(await panel.innerHTML(), /sample-note|private-name|contact[.]extra/)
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

for (const prefix of ['', '/pt']) for (const ends of ['never', 'tab']) test(prefix + '/keys/ persona ' + ends + ' keeps its counts separate from the browser', async () => {
    const tr = prefix ? pt : s => s
    const v = await visitor(), { page } = v
    try {
        await go(page, prefix + '/keys/')
        await page.waitForSelector('#make-key', { timeout: WAIT })
        await seed(page)
        await go(page, prefix + '/login/')
        await page.waitForSelector('#how-long summary, #back-new', { timeout: WAIT }); if (await page.locator('#back-new').count()) { await page.click('#back-new'); await page.click('#preview-other') }          // things from before: "Welcome back", a new one, another way (#843)
        await page.click('#how-long summary'); await page.check('input[name=ends][value=' + ends + ']')
        await page.click('#start')
        if (ends === 'never') await page.click('#leave', { timeout: WAIT })
        await page.waitForSelector('#line', { timeout: WAIT })
        await go(page, prefix + '/keys/')
        await page.waitForSelector('#my-key [data-key]', { timeout: WAIT })          // #605: the key of an identity is made at once
        assert.deepEqual(await totals(page), ['1', '0'])          // #605: an identity has its key from the start; none of the browser's own
        const panel = page.locator('#browser-notes')
        const expected = ends === 'tab' ? 'Temporary persona for this tab only' : 'Saved persona chosen for this tab'
        assert.ok((await panel.innerText()).includes(tr(expected)))
        const heading = ends === 'tab' ? 'Keys and contacts in this tab' : 'Keys and contacts of this persona'
        assert.equal(await page.innerText('#key-counts h3'), tr(heading))
        await page.locator('#refresh-notes').press('Enter')
        await page.waitForFunction(() => [...document.querySelectorAll('#key-counts strong')].map(e => e.textContent).join() === '1,0', null, { timeout: WAIT })
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})

// #509. Compare two complete inventories without sending names or values to the test runner.
for (const path of ['/keys/', '/pt/keys/']) test(path + ' every browser and tab note has a row, even after changes', async () => {
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        await page.waitForLoadState('networkidle')
        const panel = page.locator('#browser-notes')
        const check = async () => {
            // Use the browser's own enumeration and Blob sizes, independently of the list code.
            const expected = await page.evaluate(() => [localStorage, sessionStorage].map(store =>
                Object.keys(store).map(k => new Blob([store.getItem(k)]).size + ' B').sort()))
            const lists = panel.locator('h3 + ul')
            assert.equal(await lists.count(), 2)
            for (const [i, sizes] of expected.entries()) {
                const rows = lists.nth(i).locator(':scope > li')
                assert.equal(await rows.count(), sizes.length)
                assert.deepEqual((await rows.locator(':scope > span.muted').allTextContents()).sort(), sizes)
            }
            assert.ok(!/fictional-note-|fictional-value/.test(await panel.innerHTML()))
        }
        // Same name in two places, an empty value and two unfamiliar entries of equal size.
        await page.evaluate(() => {
            localStorage.setItem('fictional-note-shared', '')
            sessionStorage.setItem('fictional-note-shared', 'fictional-value🌿')
            for (const suffix of ['a', 'b']) localStorage.setItem('fictional-note-' + suffix, 'maré')
        })
        v.sent.length = 0
        await panel.locator(':scope > summary').press('Enter')
        await panel.locator('#refresh-notes').waitFor({ timeout: WAIT })
        await check()
        await page.evaluate(() => {
            localStorage.removeItem('fictional-note-a')
            localStorage.setItem('fictional-note-shared', 'fictional-value 🌊')
            sessionStorage.setItem('fictional-note-new', 'fictional-value 絵')
        })
        await panel.locator('#refresh-notes').press('Space')
        await check()
        assert.equal(v.sent.length, 0)
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})

// #509. Invented identity entries, added only after the page has loaded.
for (const path of ['/keys/', '/pt/keys/']) test(path + ' describe persona records without listing their identifiers', async () => {
    const tr = path.startsWith('/pt/') ? pt : s => s
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        await page.waitForLoadState('networkidle')
        await page.evaluate(() => {
            const prefix = 'send.sgit.ai.acct.' + 'fictional-'.padEnd(22, 'a') + '/'
            localStorage.setItem(prefix + 'send.sgit.ai.keyring.v1', 'sample-ring')
            localStorage.setItem(prefix + 'send.sgit.ai.removed', 'sample-list')
            sessionStorage.setItem(prefix + 'send.sgit.ai.keyring.v1', 'sample-tab')
            sessionStorage.setItem(prefix + 'send.sgit.ai.removed.extra', 'sample-extra')
            sessionStorage.setItem('send.sgit.ai.acct.short/send.sgit.ai.keyring.v1', 'sample-short')
        })
        v.sent.length = 0
        const panel = page.locator('#browser-notes')
        await panel.locator(':scope > summary').press('Enter')
        await panel.locator('#refresh-notes').waitFor({ timeout: WAIT })
        const lists = panel.locator('h3 + ul')
        const rows = (list, label) => list.locator('li').filter({ hasText: tr(label) })
        for (const list of [lists.first(), lists.last()]) {
            const rings = rows(list, 'Keyring for one persona')
            assert.equal(await rings.count(), 1)
            assert.equal(await rings.locator('details').count(), 0)
        }
        assert.equal(await rows(lists.first(), 'Record of items removed from one persona').count(), 1)
        assert.equal(await rows(lists.last(), 'Record of items removed from one persona').count(), 0)
        assert.ok(await rows(lists.last(), 'Other entry').count() >= 2)
        assert.ok(!/fictional-|sample-|acct\.short|removed\.extra/.test(await panel.innerHTML()))
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(v.sent.length, 0)
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})

// A second tab updates the browser's database while this panel stays open.
for (const path of ['/keys/', '/pt/keys/']) test(path + ' refresh the counts without closing the panel', async () => {
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        await page.waitForSelector('#make-key', { timeout: WAIT })
        const other = await v.context.newPage()
        await go(other, path)
        await other.waitForSelector('#make-key', { timeout: WAIT })
        await Promise.all([page, other].map(p => p.waitForLoadState('networkidle')))
        assert.deepEqual(await totals(page), ['0', '0'])
        await seed(other)
        v.sent.length = 0
        const refresh = page.locator('#refresh-notes')
        const check = async expected => {
            await refresh.press('Space')
            await page.waitForFunction(values => {
                const cells = document.querySelectorAll('#key-counts strong')
                return cells.length === 2 && values.every((v, i) => cells[i].textContent === v)
            }, expected, { timeout: WAIT })
            assert.equal(await page.locator('#refresh-notes:focus').count(), 1)
        }
        await check(['1', '2'])
        assert.ok(await page.locator('#kept').isHidden())
        await page.evaluate(() => {
            const count = IDBObjectStore.prototype.count
            IDBObjectStore.prototype.count = function () {
                if (this.name === 'contacts') throw new Error('unavailable')
                return count.call(this)
            }
        })
        await check(['1', path === '/keys/' ? 'Count unavailable' : pt('Count unavailable')])
        assert.doesNotMatch(await page.innerHTML('#browser-notes'), /sample-|Blue boat/)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(v.sent.length, 0)
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})
