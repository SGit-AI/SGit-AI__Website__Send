/* test_first_persona.mjs (Issues__Send #843): a persona with a key of its own from the first visit, kept only when the person first acts.
 *
 *   node --test tests/test_first_persona.mjs
 *
 * Playwright's browser says that it is driven (navigator.webdriver), and such a browser is never given a persona: so each test says first that it is a
 * test (localStorage send.sgit.ai.first.test), as first-persona.mjs asks. One test leaves that out, and gets nothing. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, go, lockSecret, look, noFault, WAIT } from './browser.mjs'

const asTest = v => v.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } })
const offered = page => page.waitForSelector('#first-line', { timeout: WAIT })
const stored = page => page.evaluate(async () => ({ accounts: JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]'), dbs: (await indexedDB.databases()).map(d => d.name).filter(n => n.startsWith('send.sgit.ai.keys')), ring: localStorage.getItem('send.sgit.ai.keyring.v1') }))
const keysOf = page => page.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); return (await (await import('/assets/app/keystore.js')).myKeys.list()).map(k => ({ name: k.name, card: !!k.card, signs: !!k.signingKey, fp: k.fingerprint })) })

describe('a persona from the first visit (#843)', { concurrency: 2 }, () => {
    before(start, { timeout: WAIT }); after(end)

    test('looking around stores nothing: the bar says "Your persona", one line says it is kept at the first use, and nothing is in the browser or in any request', async () => {
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/'); await offered(page)
        assert.equal(await page.innerText('#first-line span'), 'Your own key is ready, with no account. Kept here once you use it.')
        assert.equal((await page.innerText('a.nl.sign')).trim(), 'You')
        await go(page, '/use-cases/'); await offered(page)
        const s = await stored(page); assert.deepEqual(s.accounts, []); assert.deepEqual(s.dbs, [], 'no database of keys'); assert.equal(s.ring, null)
        const name = await page.evaluate(() => globalThis.sendFirst?.name()); assert.match(name, /^[A-Z][a-z]+ [A-Z][a-z]+$/)
        assert.ok(!v.sent.some(r => r.includes(name) || r.includes('BEGIN PUBLIC KEY')), 'nothing of it in any request')
        await page.click('#first-close'); assert.equal(await page.locator('#first-line').count(), 0); await go(page, '/'); await page.waitForFunction(() => globalThis.sendFirst?.pending, null, { timeout: WAIT }); assert.equal(await page.locator('#first-line').count(), 0, 'closed: it does not come back on the next page of this tab'); assert.deepEqual((await stored(page)).accounts, [])
        assert.deepEqual(v.faults, [])
    })

    test('the line moves nothing and hides no button of the page: at the lower edge of a phone, in two lines at most, and a small box in the corner of a wide window, clear of the feedback button; its two buttons are large enough, axe', async () => {
        for (const [width, height] of [[1280, 800], [761, 800], [390, 664], [320, 568]]) for (const colorScheme of ['light', 'dark']) {
            const v = await visitor({ viewport: { width, height }, colorScheme }); await asTest(v); const { page } = v; await page.addInitScript(() => { window.moved = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.moved += e.value }).observe({ type: 'layout-shift', buffered: true }) }); await go(page, '/'); await offered(page); await page.waitForTimeout(200)
            const r = await page.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(), l = b('#first-line'), h = b('.sg-header'), m = b('main'); return { height: l.height, width: l.width, foot: innerWidth > 760 ? Math.abs(innerHeight - l.bottom - 16) < 2 && Math.abs(document.documentElement.clientWidth - l.right - 16) < 2 : Math.abs(l.bottom - innerHeight) < 2, main: Math.round(m.top - h.bottom), wide: document.documentElement.scrollWidth <= innerWidth, small: ['#first-change', '#first-close'].filter(s => b(s).height < 44 || b(s).width < 44), high: l.height / innerHeight, moved: window.moved } })
            assert.ok(r.foot, JSON.stringify(r)); assert.ok(r.main <= 1 && r.wide && r.high < .16 && r.moved < .02, JSON.stringify(r)); assert.ok(width > 760 ? r.width <= 420 : r.height <= (width === 390 ? 66 : 88), `short: ${JSON.stringify(r)}`)
            const clear = await page.evaluate(() => { const f = Object.assign(document.createElement('a'), { className: 'fb-button', textContent: 'Feedback', href: '#' }); const s = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: document.querySelector('script[src*="nav.js"]').src.replace(/nav\.js.*/, 'feedback/drawer.css') }); return new Promise((ok, no) => { s.onerror = () => no(new Error('no drawer.css')); s.onload = () => { document.body.append(f); const a = f.getBoundingClientRect(), b = document.querySelector('#first-line').getBoundingClientRect(); f.remove(); s.remove(); ok(a.height > 10 && (a.bottom <= b.top || a.right <= b.left)) }; document.head.append(s) }) }); assert.ok(clear, `${width}: the feedback button is not under it`); assert.deepEqual(r.small, []); await noFault(page, `first-line-${width}-${colorScheme}`); await look(page, `first-line-${width}-${colorScheme}`); await v.context.close()
        }
    })

    test('the line in Portuguese on a phone: two lines too, and the three buttons of the home page stand clear of it (390 by 664, as Safari leaves it)', async () => {
        for (const at of ['/', '/pt/']) { const v = await visitor({ viewport: { width: 390, height: 664 } }); await asTest(v); const { page } = v; await go(page, at); await offered(page); await page.waitForTimeout(200)
            const r = await page.evaluate(() => { const l = document.querySelector('#first-line').getBoundingClientRect(); return { high: l.height, under: [...document.querySelectorAll('main :is(a, button)')].filter(e => e.checkVisibility()).slice(0, 3).filter(e => e.getBoundingClientRect().bottom > l.top - 8).map(e => e.textContent.trim()) } })
            assert.ok(r.high <= 66, `${at} ${JSON.stringify(r)}`); assert.deepEqual(r.under, [], `${at}: cut by the line`); await look(page, `first-line-phone${at === '/' ? '' : '-pt'}`); await v.context.close() }
    })

    test('sending is the first act: the persona that was shown is kept, with its key and card, and the bar names it', async () => {
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/send/'); await offered(page); const name = await page.evaluate(() => globalThis.sendFirst.name())
        await lockSecret(page, 'a made-up secret')
        assert.equal(await page.innerText('#first-line span'), 'This is you, in this browser. Your key is kept here, and nowhere else.', 'the line says what is true now')
        const s = await stored(page); assert.equal(s.accounts.length, 1); assert.equal(s.accounts[0].name, name); assert.equal(s.accounts[0].ends, 'never')
        await go(page, '/keys/'); const keys = await keysOf(page); assert.equal(keys.length, 1); assert.deepEqual([keys[0].name, keys[0].card, keys[0].signs], [name, true, true])
        assert.match(await page.innerText('a.nl.sign'), new RegExp(name)); assert.equal(await page.locator('#first-line').count(), 0, 'and on the next page it is gone')
        assert.deepEqual(v.faults, [])
    })

    test('the page of the persona shows who one would be and keeps it at the first press, with that name; a browser with things from before gets none by itself', async () => {
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/login/'); await page.waitForSelector('#preview', { timeout: WAIT }); const name = await page.innerText('#preview-name')
        assert.deepEqual((await stored(page)).accounts, [], 'looking at the page of the persona keeps nothing'); assert.deepEqual((await stored(page)).dbs, [])
        await page.click('#keep-it'); await page.waitForSelector('#mine', { timeout: WAIT })
        const s = await stored(page); assert.equal(s.accounts.length, 1); assert.equal(s.accounts[0].name, name, 'the name it showed')
        const w = await visitor(); await asTest(w); await w.context.addInitScript(() => { if (!localStorage.getItem('send.sgit.ai.keyring.v1')) localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ entries: [{ kind: 'send-transfer' }] })) })
        await go(w.page, '/'); await w.page.waitForTimeout(4000); assert.equal(await w.page.locator('#first-line').count(), 0)
        await go(w.page, '/login/'); await w.page.waitForSelector('#start', { timeout: WAIT }); assert.deepEqual((await stored(w.page)).accounts, [], 'it asks, as before')
    })

    test('the page of the persona, as it was approved (#865): who one would be, where it is kept, what one has already; at 1280, 390 and 320, light and dark, English and Portuguese; the name that somebody types is the one that is kept', async () => {
        for (const [width, height, scheme, at] of [[1280, 900, 'light', '/login/'], [1280, 900, 'dark', '/login/'], [390, 844, 'light', '/pt/login/'], [320, 640, 'dark', '/pt/login/']]) {
            const v = await visitor({ viewport: { width, height }, colorScheme: scheme }); await asTest(v); const { page } = v; await go(page, at); await page.waitForSelector('#preview', { timeout: WAIT }); await page.waitForTimeout(500)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: wider than the window`); assert.equal(await page.locator('.me-two > section').count(), 2); assert.equal(await page.locator('h1:visible').count(), 1)
            if (at.startsWith('/pt')) assert.doesNotMatch(await page.innerText('#preview'), /\b(you|your|the|and|with|keep|this|browser|have|from|only)\b/i)
            await noFault(page, `persona-${width}-${scheme}`); await look(page, `persona-${width}-${scheme}`); assert.deepEqual((await stored(page)).accounts, [], 'looking keeps nothing')
            if (width === 1280 && scheme === 'light') { await page.click('#preview-file'); assert.ok(await page.locator('#from-file').evaluate(d => d.open)); await go(page, at); await page.click('#preview-change'); await page.fill('#preview-field', 'Made Up'); await page.click('#preview-keep-name'); await page.waitForSelector('#mine', { timeout: WAIT }); assert.equal((await stored(page)).accounts[0].name, 'Made Up') }
            assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('a driven browser that does not say it is a test, and ?via=synthetic-checks, are given nothing', async () => {
        const v = await visitor(), { page } = v
        await go(page, '/'); await page.waitForTimeout(4000); assert.equal(await page.locator('#first-line').count(), 0)
        const w = await visitor(); await asTest(w); await go(w.page, '/?via=synthetic-checks'); await w.page.waitForTimeout(4000); assert.equal(await w.page.locator('#first-line').count(), 0)
        assert.deepEqual((await stored(page)).accounts, [])
    })

    test('a swap is a first act too: the key swapped is the one that was shown, with no second name asked and no second key', async () => {
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/send/'); await offered(page); const name = await page.evaluate(() => globalThis.sendFirst.name())
        await page.click('#swap-keys'); await page.waitForSelector('#swap-picture img', { timeout: WAIT })
        assert.equal(await page.locator('#swap-make').count(), 0, 'the name is the one of the persona, not asked again')
        const s = await stored(page); assert.equal(s.accounts.length, 1); assert.equal(s.accounts[0].name, name)
        const keys = await keysOf(page); assert.equal(keys.length, 1); assert.deepEqual([keys[0].name, keys[0].card, keys[0].signs], [name, true, true])
        assert.deepEqual(v.faults, [])
    })

    test('welcome back: keys and contacts from before and no persona; the bar says Log in, a new one deletes nothing, and one press brings them in', async () => {
        const old = page => page.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys', 2); r.onupgradeneeded = () => { for (const s of ['mine', 'contacts']) r.result.createObjectStore(s, { keyPath: 'fingerprint' }) }; r.onerror = no
            r.onsuccess = () => { const t = r.result.transaction('contacts', 'readwrite'); t.objectStore('contacts').put({ fingerprint: 'sha256:00made0up0000000', name: 'A Made-Up Contact' }); t.oncomplete = () => { r.result.close(); ok() } } }))
        const contactsOld = page => page.evaluate(() => new Promise(ok => { const r = indexedDB.open('send.sgit.ai.keys'); r.onsuccess = () => { const q = r.result.transaction('contacts').objectStore('contacts').count(); q.onsuccess = () => { r.result.close(); ok(q.result) } } }))
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/about/'); await old(page); await go(page, '/about/')
        await page.waitForFunction(() => document.querySelector('a.nl.sign')?.textContent.trim() === 'Log in', null, { timeout: WAIT }); assert.equal(await page.locator('#first-line').count(), 0, 'no persona offered')
        await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT })
        assert.equal(await page.innerText('#back-says'), 'This browser has keys and contacts from before. If they are yours, one press brings them into your persona. If not, start with a new one: it deletes nothing.')
        assert.deepEqual((await stored(page)).accounts, [], 'looking keeps nothing')
        await page.click('#back-new'); await page.waitForSelector('#preview', { timeout: WAIT }); assert.deepEqual((await stored(page)).accounts, [])
        await page.click('#keep-it'); await page.waitForSelector('#mine', { timeout: WAIT }); assert.equal(await page.locator('#bring').count(), 0, 'not asked again')
        assert.equal((await stored(page)).accounts.length, 1); assert.equal(await contactsOld(page), 1, 'a new one deletes nothing: the contact from before is still there')
        assert.equal(await page.innerText('#still-old'), 'This browser still has keys and contacts from before. Bring them in', 'one quiet line while they are there')
        for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 900 }); const [line, press] = await Promise.all(['#still-old', '#still-old #bring-in'].map(s => page.locator(s).boundingBox())); assert.ok(press.height >= 44 && press.x >= line.x && press.x + press.width <= line.x + line.width + 1 && press.y + press.height <= line.y + line.height + 1, `${width}: the button is in its box`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); await noFault(page, `still-old-${width}`); await look(page, `still-old-${width}`) }
        await page.click('#bring-in'); await page.waitForSelector('#still-old', { state: 'detached', timeout: WAIT }); assert.equal(await contactsOld(page), 0, 'brought in later, into the persona that is there'); assert.equal((await stored(page)).accounts.length, 1)
        const w = await visitor(); await asTest(w); await go(w.page, '/about/'); await old(w.page)
        await go(w.page, '/login/'); await w.page.waitForSelector('#welcome-back', { timeout: WAIT }); await w.page.click('#bring-in'); await w.page.waitForSelector('#mine', { timeout: WAIT })
        assert.equal((await stored(w.page)).accounts.length, 1); assert.equal(await contactsOld(w.page), 0, 'brought in: moved into the persona')
        assert.deepEqual([...v.faults, ...w.faults], [])
    })

    test('"Welcome back", as it was approved (#865): on the band, one large button, and the other ways below it; at 1280, 390 and 320, light and dark, English and Portuguese', async () => {
        for (const [width, scheme, at] of [[1280, 'light', '/login/'], [1280, 'dark', '/pt/login/'], [390, 'light', '/pt/login/'], [320, 'dark', '/login/']]) {
            const v = await visitor({ viewport: { width, height: 844 }, colorScheme: scheme }); await asTest(v); const { page } = v
            await go(page, '/about/'); await page.evaluate(() => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'made up', value: 'made-up' }] })))
            await go(page, at); await page.waitForSelector('#welcome-back', { timeout: WAIT }); await page.waitForTimeout(500)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: wider than the window`); assert.equal(await page.locator('h1:visible').count(), 1)
            const [big, small] = await Promise.all(['#bring-in', '#back-new'].map(s => page.locator(s).evaluate(e => getComputedStyle(e).backgroundColor))); assert.notEqual(big, small, 'one button is the first choice'); assert.ok((await page.locator('#bring-in').boundingBox()).y < 760, 'in the first screen')
            assert.ok(await page.locator('.login-stage #welcome-back').count()); assert.equal(await page.locator('.me-have, .me-know').count(), 2); if (at.startsWith('/pt')) assert.doesNotMatch(await page.innerText('#back'), /\b(you|your|the|and|with|keep|this|browser|have|from|only)\b/i)
            await noFault(page, `back-${width}-${scheme}`); await look(page, `back-${width}-${scheme}`); assert.deepEqual((await stored(page)).accounts, [], 'looking keeps nothing')
            if (width === 1280) { await page.click('#preview-file'); assert.ok(await page.locator('#from-file').evaluate(d => d.open)) }
            assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('two tabs: one is kept, and the other then is the same persona, never a second one', async () => {
        const v = await visitor(); await asTest(v); const a = v.page, b = await v.context.newPage()
        await go(a, '/send/'); await go(b, '/send/'); await offered(a); await offered(b)
        await lockSecret(a, 'a made-up secret'); await b.waitForSelector('#first-line', { state: 'detached', timeout: WAIT })
        await lockSecret(b, 'another made-up secret')
        assert.equal((await stored(b)).accounts.length, 1, 'one persona')
    })
})
