/* test_first_persona.mjs (Issues__Send #843): a persona with a key of its own from the first visit, kept at once; or, in a browser that sends Global Privacy Control, when the person first acts.
 *
 *   node --test tests/test_first_persona.mjs
 *
 * Our own checks say that they want nobody (sendNobody, chromium.mjs). So each test says first that it is a test of this (localStorage send.sgit.ai.first.test), as first-persona.mjs asks. One test leaves that out, and gets nothing.
 * What is kept by itself is in test_always.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { pt } from './lang.mjs'
import { origin, pressesOnly, start, end, visitor, go, lockSecret, look, noFault, WAIT, keyFromBackup, saved } from './browser.mjs'

const byItself = async v => { await pressesOnly(v.context); await v.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } }) }          // as most people come: kept at the first visit
const asTest = async v => { await byItself(v); await v.context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true })) }          // a browser that asks not to be followed: nothing is kept before the person acts
const offered = page => page.waitForFunction(() => globalThis.sendFirst?.pending, null, { timeout: WAIT })
const stored = page => page.evaluate(async () => ({ accounts: JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]'), dbs: (await indexedDB.databases()).map(d => d.name).filter(n => n.startsWith('send.sgit.ai.keys')), ring: localStorage.getItem('send.sgit.ai.keyring.v1') }))
const keysOf = page => page.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); return (await (await import('/assets/app/keystore.js')).myKeys.list()).map(k => ({ name: k.name, card: !!k.card, signs: !!k.signingKey, fp: k.fingerprint })) })

describe('a persona from the first visit (#843)', { concurrency: 2 }, () => {
    before(start, { timeout: WAIT }); after(end)

    test('looking around stores nothing: the bar says "Your persona", one line asks, and nothing is in the browser or in any request', async () => {
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/learn/'); await offered(page)
        assert.equal(await page.innerText('#first-line span'), 'You have a key of your own. Keep it in this browser?')
        assert.equal((await page.innerText('a.nl.sign')).trim(), 'You')
        await go(page, '/use-cases/'); await offered(page)
        const s = await stored(page); assert.deepEqual(s.accounts, []); assert.deepEqual(s.dbs, [], 'no database of keys'); assert.equal(s.ring, null)
        const name = await page.evaluate(() => globalThis.sendFirst?.name()); assert.match(name, /^Persona [0-9A-F]{4}$/)
        assert.ok(!v.sent.some(r => r.includes(name) || r.includes('BEGIN PUBLIC KEY')), 'nothing of it in any request')
        await page.click('#first-close'); assert.equal(await page.locator('#first-line').count(), 0); await go(page, '/learn/'); await page.waitForFunction(() => globalThis.sendFirst?.pending, null, { timeout: WAIT }); assert.equal(await page.locator('#first-line').count(), 0, 'closed: it does not come back on the next page of this tab'); assert.deepEqual((await stored(page)).accounts, [])
        assert.deepEqual(v.faults, [])
    })

    test('the line moves nothing and hides no button of the page: at the lower edge of the window, two lines at most on a phone and one slim row on a wide window, clear of the feedback button; its two buttons are large enough, axe', async () => {
        for (const [width, height] of [[1280, 800], [761, 800], [390, 664], [320, 568]]) for (const colorScheme of ['light', 'dark']) {
            const v = await visitor({ viewport: { width, height }, colorScheme }); await asTest(v); const { page } = v; await page.addInitScript(() => { window.moved = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.moved += e.value }).observe({ type: 'layout-shift', buffered: true }) }); await go(page, '/use-cases/'); await offered(page); await page.waitForTimeout(200)
            const r = await page.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(), l = b('#first-line'), h = b('.sg-header'), m = b('main'); return { height: l.height, foot: Math.abs(l.bottom - innerHeight) < 2, main: Math.round(m.top - h.bottom), wide: document.documentElement.scrollWidth <= innerWidth, small: ['#first-keep', '#first-no', '#first-close'].filter(s => b(s).height < 44 || b(s).width < 44), high: l.height / innerHeight, moved: window.moved } })
            assert.ok(r.foot, JSON.stringify(r)); assert.ok(r.main <= 1 && r.wide && r.high < .16 && r.moved < .02, JSON.stringify(r)); assert.ok(r.height <= (width > 760 ? 48 : width === 390 ? 66 : 88), `short: ${JSON.stringify(r)}`)
            const clear = await page.evaluate(() => { const f = Object.assign(document.createElement('a'), { className: 'fb-button', textContent: 'Feedback', href: '#' }); const s = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: document.querySelector('script[src*="nav.js"]').src.replace(/nav\.js.*/, 'feedback/drawer.css') }); return new Promise((ok, no) => { s.onerror = () => no(new Error('no drawer.css')); s.onload = () => { document.body.append(f); const a = f.getBoundingClientRect(), b = document.querySelector('#first-line').getBoundingClientRect(); f.remove(); s.remove(); ok(a.height > 10 && (a.bottom <= b.top || a.right <= b.left)) }; document.head.append(s) }) }); assert.ok(clear, `${width}: the feedback button is not under it`); assert.deepEqual(r.small, []); await noFault(page, `first-line-${width}-${colorScheme}`); await look(page, `first-line-${width}-${colorScheme}`); await v.context.close()
        }
    })

    test('the line in Portuguese on a phone: two lines too, and the first button of the page that sends stands clear of it (390 by 664, as Safari leaves it)', async () => {
        for (const at of ['/send/', '/pt/send/']) { const v = await visitor({ viewport: { width: 390, height: 664 } }); await asTest(v); const { page } = v; await go(page, at); await offered(page); await page.waitForTimeout(200)
            const r = await page.evaluate(() => { const l = document.querySelector('#first-line').getBoundingClientRect(); return { high: l.height, under: [...document.querySelectorAll('main :is(a, button)')].filter(e => e.checkVisibility()).slice(0, 1).filter(e => e.getBoundingClientRect().bottom > l.top - 8).map(e => e.textContent.trim()) } })
            assert.ok(r.high <= 66, `${at} ${JSON.stringify(r)}`); assert.deepEqual(r.under, [], `${at}: cut by the line`); await look(page, `first-line-phone${at === '/send/' ? '' : '-pt'}`); await v.context.close() }
    })

    test('the line asks: "Keep my key" keeps the persona that is there and says so; "Not here" deletes it, with a question only when somebody may have the key, and it stays away; "Make a new one" brings another', async () => {
        const v = await visitor(); await asTest(v); const { page } = v, line = () => page.innerText('#first-line span'), at = what => page.waitForSelector(`#first-line[data-says=${what}]`, { timeout: WAIT }); await go(page, '/use-cases/'); await offered(page)
        const bar = 'You', n = await page.evaluate(() => sendFirst.name()); assert.deepEqual(await page.locator('#first-line .do, #first-line a').allInnerTexts(), ['Keep my key', 'Not here'])
        await page.focus('#first-no'); await page.keyboard.press('Enter'); await at('gone'); assert.equal(await line(), 'Deleted. No key is kept here.'); assert.equal(await page.evaluate(() => document.activeElement.id), 'first-new', 'the keyboard stays in the line'); assert.equal(await page.getAttribute('a.nl.sign', 'aria-label'), null, 'nobody yet'); let s = await stored(page); assert.deepEqual([s.accounts, s.dbs], [[], []]); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.first.no')), '1'); assert.equal(v.asked, '', 'one press')
        await go(page, '/use-cases/'); await page.waitForTimeout(2500); assert.equal(await page.locator('#first-line').count(), 0, 'it stays away')
        await page.evaluate(() => localStorage.removeItem('send.sgit.ai.first.no')); await go(page, '/use-cases/'); await offered(page); const two = await page.evaluate(() => sendFirst.name()); await page.click('#first-keep'); await at('kept'); assert.equal(await line(), `You are ${two}. A key was made for you. It stays only in this browser, and can be lost.`); s = await stored(page); assert.deepEqual(s.accounts.map(a => a.name), [two]); assert.equal(await page.getAttribute('a.nl.sign', 'aria-label'), `You: ${two}`); assert.equal(await page.getAttribute('#first-change', 'href'), '/login/?name')
        await page.click('#first-no'); await at('gone'); assert.equal(v.asked, '', 'kept a moment ago, and with nobody: one press'); s = await stored(page); assert.deepEqual([s.accounts, s.dbs], [[], []], 'nothing of it is left')
        await page.click('#first-new'); await page.waitForFunction(() => document.querySelector('#first-line')?.dataset.says === 'kept' || document.querySelector('#first-line')?.dataset.says === 'asks', null, { timeout: WAIT }); assert.equal(await page.getAttribute('#first-line', 'data-says'), 'kept'); const three = (await stored(page)).accounts[0].name; assert.ok(![n, two].includes(three) || three !== two); assert.equal((await keysOf(page)).length, 1)
        const other = await v.context.newPage(); await go(other, '/send/'); await other.click('#swap-keys'); await other.waitForSelector('#swap-picture img', { timeout: WAIT }); await other.close(); v.accept = false; await page.click('#first-no'); await page.waitForTimeout(500); assert.match(v.asked, /^Delete this key from this browser\? If you gave it/, 'its card was shown in another tab: a question'); assert.equal((await stored(page)).accounts.length, 1, 'no, after all')
        await page.evaluate(() => import('/assets/app/accounts.mjs').then(A => A.current().storage.setItem('made-up', '1'))); await page.click('#first-no'); await page.waitForURL('**/login/', { timeout: WAIT }); assert.equal((await stored(page)).accounts.length, 1, 'with something in it: the user area says what goes'); assert.deepEqual(v.faults, []); await v.context.close()
        const w = await visitor({ viewport: { width: 320, height: 568 } }); await asTest(w); await go(w.page, '/pt/use-cases/'); await offered(w.page); assert.equal(await w.page.innerText('#first-line span'), pt('You have a key of your own. Keep it in this browser?')); await w.page.click('#first-keep'); await w.page.waitForSelector('#first-line[data-says=kept]'); await w.page.waitForFunction(([a, b]) => { const t = document.querySelector('#first-line span').innerText; return t.startsWith(a) && t.endsWith(b) }, pt('You are {}. A key was made for you. It stays only in this browser, and can be lost.', '|').split('|'), { timeout: WAIT }); await look(w.page, 'first-line-kept-320-pt'); assert.ok((await w.page.locator('#first-line').boundingBox()).height <= 125); await w.context.close()
    })

    test('a person, and not a driven browser: first the line about the costs, then the one that asks, never two; "Keep my key" and "Not here" do the same beside the list of what one did, and that list stays', async () => {
        for (const [at, viewport] of [['/learn/', { width: 1280, height: 800 }], ['/pt/learn/', { width: 390, height: 664 }]]) {
            const v = await visitor({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', viewport }); await v.context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })); await asTest(v); const { page } = v, says = what => page.waitForSelector(`#first-line[data-says=${what}]`, { timeout: WAIT })
            await go(page, at); await page.waitForSelector('#used-first', { timeout: WAIT }); await page.waitForFunction(() => globalThis.sendFirst?.pending, null, { timeout: WAIT }); assert.equal(await page.locator('.first-line').count(), 1, 'one line at a time'); await page.click('#used-first button'); await says('asks'); assert.equal(await page.locator('.first-line').count(), 1); let s = await stored(page); assert.deepEqual([s.accounts, s.dbs], [[], []], 'nothing of a persona before the answer')
            await page.click('#first-keep'); await says('kept'); assert.equal((await stored(page)).accounts.length, 1); await page.click('#first-no'); await says('gone'); assert.equal(v.asked, '', 'the list of the costs is nothing of the persona: one press'); s = await stored(page); assert.deepEqual([s.accounts, s.dbs], [[], []]); assert.ok(await page.evaluate(() => Object.keys(localStorage).some(k => /^send\.sgit\.ai\.used\.\d{4}-/.test(k)))); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('a file that the persona keeps in this browser (#508) counts as something in it: "Not here" deletes nothing, and asking makes no database; when a persona ends, its files go too, also with a page open that reads them, and those of another persona stay', async () => {
        const v = await visitor(); await asTest(v); const { page } = v, dbs = () => page.evaluate(async () => (await indexedDB.databases()).map(d => d.name).sort()), id = () => page.evaluate(() => import('/assets/app/accounts.mjs').then(A => A.current()?.id ?? null))
        const file = (p, bin) => p.evaluate(async bin => { const [A, { browserPlace }] = await Promise.all([import('/assets/app/accounts.mjs'), import('/assets/app/place-browser.mjs')]); window.place = browserPlace({ db: A.filesDb(A.current().id), sealed: () => true }); const e = await place.write(new Blob(['made up'])); if (bin) await place.bin(e.id); return e.id }, bin)
        await go(page, '/use-cases/'); await offered(page); await page.click('#first-keep'); await page.waitForSelector('#first-line[data-says=kept]', { timeout: WAIT }); const one = await id()
        assert.equal(await page.evaluate(id => import('/assets/app/identity-store.mjs').then(S => S.hasFiles(id)), one), false); assert.ok(!(await dbs()).some(n => /files/.test(n)), 'asking makes none')
        await file(page, true); await page.click('#first-no'); await page.waitForURL('**/login/', { timeout: WAIT }); assert.equal(await id(), one, 'a file in the bin is something too: nothing is deleted'); assert.ok((await dbs()).includes('send.sgit.ai.files.' + one)); assert.equal(v.asked, '')
        await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); const two = await id(); assert.notEqual(two, one); await file(page)
        const other = await v.context.newPage(); await go(other, '/use-cases/'); await file(other); await page.evaluate(id => import('/assets/app/accounts.mjs').then(A => A.end(id)), two)
        await page.waitForFunction(async n => !(await indexedDB.databases()).some(d => d.name === n), 'send.sgit.ai.files.' + two, { timeout: 10000 }); await page.waitForTimeout(1000); assert.ok(!(await dbs()).includes('send.sgit.ai.files.' + two), 'the page that was open made no new one'); await other.close()
        assert.equal(await page.evaluate(id => import('/assets/app/identity-store.mjs').then(S => S.hasFiles(id)), one), true, 'the other persona keeps its files'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('sending is the first act: the persona that was shown is kept, with its key and card, and the bar names it', async () => {
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/send/'); await offered(page); const name = await page.evaluate(() => globalThis.sendFirst.name())
        await lockSecret(page, 'a made-up secret')
        assert.equal(await page.innerText('#first-line span'), `You are ${name}. A key was made for you. It stays only in this browser, and can be lost.`, 'the line says what is true now')
        const s = await stored(page); assert.equal(s.accounts.length, 1); assert.equal(s.accounts[0].name, name); assert.equal(s.accounts[0].ends, 'never')
        await go(page, '/keys/'); const keys = await keysOf(page); assert.equal(keys.length, 1); assert.deepEqual([keys[0].name, keys[0].card, keys[0].signs], [name, true, true])
        assert.equal(await page.getAttribute('a.nl.sign', 'aria-label'), `You: ${name}`); assert.equal(await page.locator('#first-line').count(), 0, 'and on the next page it is gone')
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
            assert.equal(await page.locator('.me-only a').count(), 1); if (width === 1280) assert.ok((await page.locator('.me-only a').boundingBox()).y < 600, '"I only want to send something" is in the first screen of a laptop')
            const means = await page.getAttribute('#preview-means', 'href'); assert.match(means, /^(\/pt)?\/learn\/security\/#persona-in-drive$/); assert.match(await (await fetch(new URL(means, page.url()))).text(), /id="persona-in-drive"/, 'the place about a persona in Drive is there, in this language too')
            await noFault(page, `persona-${width}-${scheme}`); await look(page, `persona-${width}-${scheme}`); assert.deepEqual((await stored(page)).accounts, [], 'looking keeps nothing')
            if (width === 1280 && scheme === 'light') { await page.click('#preview-file'); assert.ok(await page.locator('#from-file').evaluate(d => d.open)); await go(page, at); await page.click('#preview-change'); await page.fill('#preview-field', 'Made Up'); await page.click('#preview-keep-name'); await page.waitForSelector('#mine', { timeout: WAIT }); assert.equal((await stored(page)).accounts[0].name, 'Made Up') }
            assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('a browser of our own checks that does not say it is a test of this, and ?via=synthetic-checks, are given nothing', async () => {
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

    test('a key for one exchange never stands for a persona: brought in from before, alone or newer than the one that stays, the card that goes out is of a key that stays, on Keys and in a swap', async () => {
        const once = (page, name) => page.evaluate(async name => { const send = await (await import('/assets/app/api.js')).loadApi(); return (await (await import('/assets/app/swap.js')).mine(send, name, true)).fingerprint }, name)
        const all = page => page.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); return (await (await import('/assets/app/keystore.js')).myKeys.list()).map(k => ({ fp: k.fingerprint, until: !!k.until })) })
        const given = async page => { await go(page, '/keys/'); await page.waitForSelector('#named-picture canvas, #named-picture img', { timeout: WAIT }); return page.getAttribute('#my-key [data-key]', 'data-key') }
        for (const first of [false, true]) {          // first: the persona has a key that stays already, and the other one comes in later, newer
            const v = await visitor(); if (!first) await asTest(v); const { page } = v
            if (first) { await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); await page.click('#sign-out'); await page.waitForSelector('[data-use]', { timeout: WAIT }) }
            await go(page, '/404.html'); const day = await once(page, 'Once Made-Up')
            await go(page, '/login/'); if (first) { await page.click('[data-use]'); await page.waitForSelector('#mine', { timeout: WAIT }) } else await page.waitForSelector('#welcome-back', { timeout: WAIT })
            await page.click('#bring-in'); await page.waitForFunction(() => document.querySelector('#mine') && !document.querySelector('#bring-in'), null, { timeout: WAIT })
            const shown = await given(page), keys = await all(page), stays = keys.filter(k => !k.until).map(k => k.fp)
            assert.equal(stays.length, 1, 'one key that stays'); assert.ok(keys.some(k => k.fp === day && k.until), 'the one for one exchange is there until its day is over'); assert.equal(shown, stays[0], 'Keys gives the one that stays')
            await go(page, '/send/'); await page.click('#swap-keys'); await page.waitForSelector('#swap-picture img', { timeout: WAIT }); assert.equal(await page.locator('#swap-once-until').count(), 0, 'and so does a swap'); assert.equal((await all(page)).length, 2, 'no third key')
            assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('the line about the backup after a swap says "later, as a file" only for a key that the file of the persona really holds, both halves; for a key from before, which no file holds, it says that now is the only moment', async () => {
        const after = async page => { await go(page, '/send/'); await page.click('#swap-keys'); await page.waitForSelector('#swap-picture img', { timeout: WAIT }); await page.waitForSelector('#swap-save-backup', { timeout: WAIT }); return page.innerText('#swap-backup') }
        const inFile = page => page.evaluate(async () => {          // the file as "Take it with you" writes it: what identity-file.mjs write() takes
            const send = await (await import('/assets/app/api.js')).loadApi(), F = await import('/assets/app/identity-file.mjs'), I = await import('/assets/app/identity-store.mjs'), a = (await import('/assets/app/accounts.mjs')).current(), keys = await I.keysIn(a.keys)
            const file = await F.write({ send, account: a, keys, contacts: [], ring: { entries: [] } }); return { kept: keys.map(k => k.fingerprint), whole: file.keys.filter(k => k.encrypt.private && k.sign?.private && k.card).map(k => k.fingerprint) } })
        const v = await visitor(), { page } = v; await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })          // its first key has no card yet: the swap gives it one, and the key that signs
        assert.match(await after(page), /^Your key signs now too\. .* or save your whole persona as a file later/); const own = await inFile(page); assert.equal(own.kept.length, 1); assert.deepEqual(own.whole, own.kept, 'the file holds that key, with both halves and its card')
        const w = await visitor(); await go(w.page, '/404.html'); await oldKey(w.page, 'Elsa'); await go(w.page, '/login/'); await w.page.waitForSelector('#welcome-back', { timeout: WAIT }); await w.page.click('#bring-in'); await w.page.waitForSelector('#mine', { timeout: WAIT })
        const said = await after(w.page); assert.match(said, /now is the only moment to save it/); assert.doesNotMatch(said, /as a file later/); const old = await inFile(w.page); assert.equal(old.kept.length, 1); assert.deepEqual(old.whole, [], 'no file holds it')
        assert.deepEqual([...v.faults, ...w.faults], [])
    })

    test('welcome back: keys and contacts from before and no persona; the bar says Log in, a new one deletes nothing, and one press brings them in', async () => {
        const old = page => page.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys', 2); r.onupgradeneeded = () => { for (const s of ['mine', 'contacts']) r.result.createObjectStore(s, { keyPath: 'fingerprint' }) }; r.onerror = no
            r.onsuccess = () => { const t = r.result.transaction('contacts', 'readwrite'); t.objectStore('contacts').put({ fingerprint: 'sha256:00made0up0000000', name: 'A Made-Up Contact' }); t.oncomplete = () => { r.result.close(); ok() } } }))
        const contactsOld = page => page.evaluate(() => new Promise(ok => { const r = indexedDB.open('send.sgit.ai.keys'); r.onsuccess = () => { const q = r.result.transaction('contacts').objectStore('contacts').count(); q.onsuccess = () => { r.result.close(); ok(q.result) } } }))
        const v = await visitor(); await asTest(v); const { page } = v
        await go(page, '/about/'); await old(page); await go(page, '/about/')
        await page.waitForFunction(() => document.querySelector('a.nl.sign')?.hasAttribute('data-back'), null, { timeout: WAIT }); assert.equal(await page.locator('#first-line').count(), 0, 'no persona offered')
        for (const at of ['/send/', '/contacts/', '/vaults/', '/learn/', '/open/', '/']) { await go(page, at); await page.waitForSelector('a.nl.sign[data-back]', { timeout: WAIT }); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('a.nl.sign'), '::after').backgroundColor), 'rgb(246, 166, 35)', `${at}: the dot has its colour, and is no gap in the icon`) }
        await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT })
        assert.equal(await page.innerText('#welcome-back'), 'Start with a key of your own', 'contacts alone, no key and no access key: a first start (cl-1.send.design)'); assert.equal(await page.innerText('#back-says'), 'The contact in this browser comes with you. Did you not keep it? Start without it: nothing is deleted.')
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

    test('signed out, with a persona and with things from before: the persona stands on the first page, at a phone in the first screen, and not behind "Another way"; what is from before is offered inside of it, and nothing is lost (#1171)', async () => {
        for (const at of ['/login/', '/pt/login/']) {
            const v = await visitor({ viewport: { width: 390, height: 664 } }); await asTest(v); const { page } = v; await go(page, at); await page.click('#keep-it'); await page.waitForSelector('#mine', { timeout: WAIT }); const [a] = (await stored(page)).accounts
            const old = JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'made up', value: 'made-up' }] }); await page.evaluate(async old => { localStorage.setItem('send.sgit.ai.keyring.v1', old); const A = await import('/assets/app/accounts.mjs'); A.leave(A.current().id) }, old)
            await go(page, at); await page.waitForSelector('#identities', { timeout: WAIT }); assert.equal(await page.locator('#welcome-back').count(), 0); assert.match(await page.innerText('#identities'), new RegExp(a.name)); const use = page.locator(`[data-use="${a.id}"]`), b = await use.boundingBox(); assert.ok(b.y + b.height <= 664, `in the first screen: ${JSON.stringify(b)}`); await noFault(page, `signed-out${at === '/login/' ? '' : '-pt'}`); await look(page, `signed-out${at === '/login/' ? '' : '-pt'}`)
            await use.click(); await page.waitForSelector('#mine', { timeout: WAIT }); assert.equal((await page.innerText('#mine')).trim(), a.name); assert.ok(await page.isVisible('#still-old #bring-in'), 'offered inside of the persona'); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1')), old, 'and it is all still there'); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    /** A key of its own from before personas, as the pages before v0.2.58 kept it: outside of any persona, and it cannot be taken out. broken: its public text is of another key. */
    const oldKey = (page, name, broken = false, extractable = false) => page.evaluate(async ([name, broken, extractable]) => {          // extractable: as older pages kept one, if any did
        const send = await (await import('/assets/app/api.js')).loadApi(), K = await import('/assets/app/keystore.js')
        const pair = await send.keys.makeKeyPair(), kept = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable })
        const publicText = await send.keys.publicKeyText(kept.publicKey), other = broken ? await send.keys.publicKeyText((await send.keys.makeKeyPair()).publicKey) : publicText
        const entry = { fingerprint: kept.fingerprint, privateKey: kept.privateKey, publicText: other, created: new Date().toISOString(), backup: false, name }
        if (!extractable) await K.myKeys.put(entry)
        else await new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys', 2); r.onupgradeneeded = () => { for (const s of ['mine', 'contacts']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'fingerprint' }) }; r.onerror = no; r.onsuccess = () => { const t = r.result.transaction('mine', 'readwrite'); t.objectStore('mine').put(entry); t.oncomplete = () => { r.result.close(); ok() } } })          // as a page older than #605 could have kept it: keystore.js refuses that now
        return { fingerprint: kept.fingerprint, publicText }
    }, [name, broken, extractable])
    /** The keys of the persona and those outside of it, and whether the persona's key opens what is locked for the key from before. */
    const keysNow = (page, publicText) => page.evaluate(async publicText => {
        const send = await (await import('/assets/app/api.js')).loadApi(), I = await import('/assets/app/identity-store.mjs'), A = await import('/assets/app/accounts.mjs'), a = A.current()
        const mine = a ? await I.keysIn(a.keys) : [], outside = await I.keysIn('send.sgit.ai.keys')
        let opens = false; if (mine[0]) { const { publicKey } = await send.keys.readPublicKey(publicText), probe = new Uint8Array([1, 2, 3]); opens = new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, mine[0].privateKey, await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, probe))).join() === '1,2,3' }
        return { name: a?.name ?? null, mine: mine.map(k => [k.fingerprint, !!k.before, k.privateKey.extractable]), outside: outside.map(k => k.fingerprint), opens }
    }, publicText)

    test('#843 B: Bring them in moves the key from before into the persona, checked; it takes the name of that key, opens what was for it, and is in no file', async () => {
        const v = await visitor(); const { page } = v
        await go(page, '/404.html'); const old = await oldKey(page, 'Elsa')
        await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT })
        assert.equal(await page.innerText('#back-key'), 'Your key from before comes in too, and then stays in this browser only: it cannot be saved as a file or to Google Drive.', 'said beside the press')
        assert.deepEqual((await stored(page)).accounts, [], 'nothing before the press')
        await page.click('#bring-in'); await page.waitForSelector('#mine', { timeout: WAIT })
        const k = await keysNow(page, old.publicText)
        assert.equal(k.name, 'Elsa', 'the name of the key from before'); assert.deepEqual(k.mine, [[old.fingerprint, true, false]], 'its only key, marked, and it cannot leave'); assert.deepEqual(k.outside, [], 'moved, not copied'); assert.ok(k.opens)
        await go(page, '/keys/'); await page.waitForSelector(`[data-backup="${old.fingerprint}"]`, { state: "attached", timeout: WAIT }); assert.match(await page.textContent(`[data-backup="${old.fingerprint}"]`), /^From before, in this browser only\./)
        const file = await page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(), F = await import('/assets/app/identity-file.mjs'), I = await import('/assets/app/identity-store.mjs'), A = await import('/assets/app/accounts.mjs'), a = A.current(); return (await F.write({ send, account: a, keys: await I.keysIn(a.keys), contacts: [], ring: { entries: [] } })).keys.length })
        assert.equal(file, 0, 'not in the file of the persona, nor in its Drive copy')
        assert.deepEqual(v.faults, [])
    })

    test('a message and a file for the key from before, opened in a persona: the page says that the key is here and how to reach it, never that it is not; after Sign out both open, in English and Portuguese', { timeout: 240000 }, async () => {
        const you = await visitor({ viewport: { width: 390, height: 844 } }), them = await visitor(), P = you.page, Q = them.page, pic = b => ({ name: 'p.png', mimeType: 'image/png', buffer: b }), give = async (page, b, at = '/open/') => { await go(page, at); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', pic(b)) }, kept = async (page, s) => (await saved(page, () => page.click(s))).body
        await go(P, '/404.html'); await P.evaluate(() => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'made-up', kind: 'send-transfer' }] })))          // a browser with something from before: there a first key is made outside of a persona
        await go(P, '/use-cases/write-to-each-other/'); await P.click('#letter-start'); await P.fill('#swap-first-name', 'Elsa', { timeout: WAIT }); await P.click('#swap-make'); await P.waitForSelector('#swap-picture img', { timeout: WAIT }); const card = await kept(P, '#save-card')          // before personas: this browser is not offered one yet
        const toElsa = async () => { await give(Q, card); await Q.click('#swap-write', { timeout: WAIT }); await Q.waitForURL('**/send/', { timeout: WAIT }); await Q.waitForFunction(() => /Elsa/.test(document.querySelector('#to-notice')?.textContent ?? ''), null, { timeout: WAIT }) }
        await give(Q, card); await Q.fill('#swap-my-name', 'Bo', { timeout: WAIT }); await Q.click('#swap-answer'); await Q.waitForSelector('#save-answer', { timeout: WAIT })
        await toElsa(); await Q.fill('#start-text', 'a message for Elsa'); await Q.waitForFunction(() => /Ready/.test(document.querySelector('#live-says')?.textContent ?? ''), null, { timeout: WAIT }); const message = await kept(Q, '#live-save')
        await toElsa(); await Q.setInputFiles('#file', { name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await Q.check('input[name=via][value=picture]'); await Q.click('#go'); await Q.waitForSelector('#give-save', { timeout: WAIT }); const file = await kept(Q, '#give-save')
        await go(P, '/login/'); await P.click('#back-new', { timeout: WAIT }); await P.click('#keep-it', { timeout: WAIT }); await P.waitForSelector('#mine', { timeout: WAIT })          // "Start with a new one": the key from before stays outside
        for (const at of ['/open/', '/open/?lang=pt']) for (const b of [message, file]) { await give(P, b, at); await P.waitForSelector('#key-before', { timeout: WAIT }); assert.equal(await P.locator('#no-key').count(), 0, 'it never says that the key is not here'); if (at !== '/open/') assert.doesNotMatch(await P.innerText('#key-before'), /\b(your|key|the|and|this)\b/i) }
        await go(P, '/login/'); await P.click('#sign-out', { timeout: WAIT }); await P.waitForSelector('#start, #welcome-back', { timeout: WAIT })
        await give(P, message); await P.waitForSelector('#secret-text', { timeout: WAIT }); assert.equal(await P.innerText('#secret-text'), 'a message for Elsa'); await give(P, file); await P.waitForSelector('#save-file', { timeout: WAIT })
        assert.deepEqual([...you.faults, ...them.faults], []); await you.context.close(); await them.context.close()
    })

    test('#843 B: a key from before that fails its check changes nothing: no persona, and the key stays where it was', async () => {
        const v = await visitor(); const { page } = v
        await go(page, '/404.html'); const old = await oldKey(page, 'Elsa', true)
        await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT }); await page.click('#bring-in')
        await page.waitForFunction(() => /could not be brought in\. Nothing was changed\./.test(document.querySelector('#progress')?.textContent ?? ''), null, { timeout: WAIT })
        assert.deepEqual((await stored(page)).accounts, [], 'the persona of the press is gone again'); assert.deepEqual((await keysNow(page, old.publicText)).outside, [old.fingerprint])
    })

    test('#843 B: a key that the persona has already is never written over, nor taken out by a fault; only what the press put in goes again (security, 30 Dec)', async () => {
        const v = await visitor(); const { page } = v
        await go(page, '/404.html'); const same = await oldKey(page, 'Elsa'), bad = await oldKey(page, 'Other', true)
        await page.evaluate(async print => {          // a persona that holds the same key already, as from its file
            const I = await import('/assets/app/identity-store.mjs'), A = await import('/assets/app/accounts.mjs'), k = (await I.keysIn('send.sgit.ai.keys')).find(x => x.fingerprint === print)
            A.start('never', { name: 'Elsa' }); const d = await I.db(A.current().keys, true); const t = d.transaction('mine', 'readwrite'); t.objectStore('mine').put({ ...k, own: true }); await I.done(t); d.close()
        }, same.fingerprint)
        await go(page, '/login/'); await page.click('#still-old #bring-in', { timeout: WAIT })
        await page.waitForFunction(() => /could not be brought in\. Nothing was changed\./.test(document.querySelector('#progress')?.textContent ?? ''), null, { timeout: WAIT })
        const r = await page.evaluate(async () => { const I = await import('/assets/app/identity-store.mjs'), A = await import('/assets/app/accounts.mjs'); return { mine: (await I.keysIn(A.current().keys)).map(k => [k.fingerprint, !!k.own, !!k.before]), outside: (await I.keysIn('send.sgit.ai.keys')).map(k => k.fingerprint).sort() } })
        assert.deepEqual(r.mine, [[same.fingerprint, true, false]], 'its own key, as it was'); assert.deepEqual(r.outside, [same.fingerprint, bad.fingerprint].sort(), 'nothing taken from outside')
        assert.deepEqual(v.faults, [])
    })

    test('#843 B: a key from before that can still leave is offered as a file first; the backup brings it back in another browser after it came in, and opens what was for it', async () => {
        const v = await visitor(); const { page } = v
        await go(page, '/404.html'); const old = await oldKey(page, 'Elsa', false, true)
        await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT }); await page.click('#before-file-offer summary')
        const words = await page.innerText('#before-backup-words'), file = await saved(page, () => page.click('#save-before-backup')); assert.match(file.name, /^send-key-backup-[0-9a-f]{16}\.txt$/)
        await page.click('#bring-in'); await page.waitForSelector('#mine', { timeout: WAIT }); const k = await keysNow(page, old.publicText); assert.deepEqual(k.mine, [[old.fingerprint, true, false]], 'it came in, and cannot leave any more')
        const w = await visitor(), p = w.page; await go(p, '/keys/'); await p.waitForSelector('#make-key', { timeout: WAIT }); if (!await p.isVisible('#backup-file')) await p.click('#backup summary')
        await p.setInputFiles('#backup-file', { name: file.name, mimeType: 'text/plain', buffer: file.body }); await p.fill('#backup-phrase', words); await p.click('.ask button[type=submit]'); await p.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT })
        const there = await p.evaluate(async publicText => { const send = await (await import('/assets/app/api.js')).loadApi(), K = await import('/assets/app/keystore.js'), [k] = await K.myKeys.list(), { publicKey } = await send.keys.readPublicKey(publicText)
            return { print: k.fingerprint, opens: new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, k.privateKey, await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, new Uint8Array([7, 8])))).join() === '7,8' } }, old.publicText)
        assert.deepEqual(there, { print: old.fingerprint, opens: true })
        assert.deepEqual([...v.faults, ...w.faults], [])
    })

    test('#843 B: a key brought back from its backup is a key from before too, and Bring them in takes it', async () => {
        const v = await visitor(); const { page } = v
        const old = await keyFromBackup(page); await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT }); assert.equal(await page.locator('#before-file-offer').count(), 0, 'it cannot leave: no file first'); assert.equal(await page.innerText('#back-backup'), 'If you saved its backup when you made it, keep that file.')
        await page.click('#bring-in'); await page.waitForSelector('#mine', { timeout: WAIT }); const k = await keysNow(page, old.publicText); assert.deepEqual(k.mine, [[old.print, true, false]]); assert.ok(k.opens); assert.deepEqual(k.outside, [])
        assert.equal(await page.innerText('#before-not-in'), 'The key from before is not in this file, nor in Google Drive. Keep using this browser to open what was sent to it.', 'beside Take it with you and Google Drive, while there is a key from before')
        assert.deepEqual(v.faults, [])
    })

    test('#843 C: a first key on Keys, and a first card on Write to each other, start the persona at that press; the key is made in it, and nothing is outside', async () => {
        const v = await visitor(); const { page } = v
        await go(page, '/keys/'); await page.click('#make-key', { timeout: WAIT }); await page.waitForFunction(() => document.querySelector('a.nl.sign')?.hasAttribute('data-identity'), null, { timeout: WAIT })
        await page.waitForSelector('#file-offer', { timeout: WAIT })          // the bar names the persona when it starts; its key, and with it its database, comes after (the one failure in run 52718719302 read in between)
        const s = await stored(page); assert.equal(s.accounts.length, 1, 'a persona'); assert.equal(s.dbs.filter(n => n !== 'send.sgit.ai.keys').length, 1)
        const w = await visitor(), p = w.page
        await go(p, '/use-cases/write-to-each-other/'); await p.click('#letter-start', { timeout: WAIT }); await p.fill('#swap-first-name', 'Nora'); await p.click('#swap-make'); await p.waitForSelector('#swap-picture img', { timeout: WAIT })
        const t = await stored(p); assert.equal(t.accounts.length, 1); assert.equal(t.accounts[0].name, 'Nora', 'with the name typed there')
        const out = await p.evaluate(async () => (await (await import('/assets/app/identity-store.mjs')).keysIn('send.sgit.ai.keys')).length); assert.equal(out, 0, 'no key outside of the persona')
        assert.deepEqual([...v.faults, ...w.faults], [])
    })

    test('a new browser given a friend\'s card: Send my key back starts the persona, with one name for it and its card, and the friend that the page kept goes in with the key; nothing is left outside', async () => {
        const v = await visitor(), a = v.page; await go(a, '/keys/'); await a.click('#make-key', { timeout: WAIT }); await a.waitForSelector('#file-offer', { timeout: WAIT })
        await a.waitForSelector('#named-picture #swap-picture img', { timeout: WAIT }); const card = (await saved(a, () => a.click('#save-card'))).body
        const w = await visitor(), p = w.page; await go(p, '/'); await p.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await p.setInputFiles('#file', { name: 'my-key-card.png', mimeType: 'image/png', buffer: card }); await p.waitForSelector('#swap-answer', { timeout: WAIT })
        const outside = () => p.evaluate(async () => { const I = await import('/assets/app/identity-store.mjs'); return { keys: (await I.keysIn('send.sgit.ai.keys')).length, contacts: (await I.contactsIn('send.sgit.ai.keys')).length } })
        assert.deepEqual((await stored(p)).accounts, [], 'nothing is a persona before the press'); assert.deepEqual(await outside(), { keys: 0, contacts: 1 }, 'the friend is kept at once (#574 A1)')
        await p.click('#swap-my-name-made-up'); const offeredName = await p.inputValue('#swap-my-name'); assert.ok(offeredName); await p.click('#swap-answer'); await p.waitForSelector('#save-answer', { timeout: WAIT })
        const s = await stored(p); assert.equal(s.accounts.length, 1, 'a persona'); assert.equal(s.accounts[0].name, offeredName, 'the name that stood in the field')
        const [k] = await keysOf(p); assert.equal(k.name, offeredName, 'the same name on the card'); assert.ok(k.card && k.signs)
        assert.equal((await p.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).length)), 1, 'the friend is in the persona'); assert.deepEqual(await outside(), { keys: 0, contacts: 0 }, 'and nothing outside: no Welcome back for it later')
        assert.deepEqual([...v.faults, ...w.faults], [])
    })

    test('a friend\'s card opened today and the first key made on a later visit: the key starts the persona all the same, and the friend goes in with it; a contact kept by the pages before personas still waits for Welcome back', async () => {
        const v = await visitor(), a = v.page; await go(a, '/keys/'); await a.click('#make-key', { timeout: WAIT }); await a.waitForSelector('#file-offer', { timeout: WAIT })
        await a.waitForSelector('#named-picture #swap-picture img', { timeout: WAIT }); const card = (await saved(a, () => a.click('#save-card'))).body
        for (const [mark, before] of [[null, false], [false, true], ['two days', true], [true, true]]) {          // null: as kept today; false: by the pages before personas; two days old; a mark of v0.2.60 with no time (security, #843)
            const w = await visitor(), p = w.page; await go(p, '/'); await p.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await p.setInputFiles('#file', { name: 'my-key-card.png', mimeType: 'image/png', buffer: card }); await p.waitForSelector('#swap-answer', { timeout: WAIT })
            const outside = () => p.evaluate(async () => { const I = await import('/assets/app/identity-store.mjs'); return { keys: (await I.keysIn('send.sgit.ai.keys')).length, contacts: (await I.contactsIn('send.sgit.ai.keys')).length } })
            assert.deepEqual(await outside(), { keys: 0, contacts: 1 }, 'the friend is kept at once'); await go(p, '/404.html')          // the page is left, and what it knew is gone
            assert.ok(await p.evaluate(async () => { const [c] = await (await import('/assets/app/keystore.js')).contacts.list(); return typeof c.early === 'number' && Math.abs(Date.now() - c.early) < 60e3 }), 'the mark is the time it was kept')
            if (before) await p.evaluate(async early => { const { contacts } = await import('/assets/app/keystore.js'), [c] = await contacts.list(); await contacts.put({ ...c, early: early === 'two days' ? Date.now() - 2 * 864e5 : early }) }, mark)          // nobody knows whose it is now
            await go(p, '/keys/'); await p.click('#make-key', { timeout: WAIT }); await p.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); const { accounts } = await stored(p)
            if (before) { assert.deepEqual(accounts, [], `${mark}: no persona by itself`); assert.deepEqual(await outside(), { keys: 1, contacts: 1 }, `${mark}: both wait for Welcome back`) } else {
                assert.match(await p.innerText('#brought-in'), /^This contact came into your persona with your key: \S.*\.$/, 'the page of the first key says who came in')
                assert.equal(accounts.length, 1, 'a persona'); assert.deepEqual(await outside(), { keys: 0, contacts: 0 }, 'nothing outside'); assert.equal((await keysOf(p)).length, 1)
                const inside = await p.evaluate(async () => (await import('/assets/app/keystore.js')).contacts.list()); assert.equal(inside.length, 1, 'the friend is in the persona'); assert.ok(inside[0].card && !('early' in inside[0]), 'with their card, and without the mark')
            }
            assert.deepEqual(w.faults, []); await w.context.close()
        }
        assert.deepEqual(v.faults, [])
    })

    test('keys or contacts from before, and "Not here" pressed once: there is no dot, and the menu of "You" begins with "Welcome back" all the same, on a closed page too; with nothing from before it does not (#1331)', async () => {
        const v = await visitor(), { page } = v; await asTest(v); await go(page, '/404.html'); await page.evaluate(() => localStorage.setItem('send.sgit.ai.first.no', '1')); const menu = async at => { await go(page, at); await page.click('a.nl.sign'); await page.waitForSelector('#persona-none', { timeout: WAIT }); return page.locator('.persona-back').count() }
        assert.equal(await menu('/'), 0)
        await page.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys', 1); r.onerror = no; r.onupgradeneeded = () => { r.result.createObjectStore('mine', { keyPath: 'fingerprint' }); r.result.createObjectStore('contacts', { keyPath: 'fingerprint' }) }; r.onsuccess = () => { const t = r.result.transaction('contacts', 'readwrite'); t.objectStore('contacts').put({ fingerprint: 'sha256:0123456789abcdef', name: 'Made up' }); t.oncomplete = () => { r.result.close(); ok() } } }))
        for (const at of ['/', '/secret/', '/open/']) { assert.equal(await menu(at), 1, at); assert.equal(await page.evaluate(() => document.activeElement.id), 'persona-go-on', at); assert.equal(await page.locator('a.nl.sign[data-back]').count(), 0) }
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('an empty store of keys, which /keys/ makes by a look, is nothing from before: the persona is offered there when its code comes late, on the next page and on /login/, and nobody without anything reads "Log in"', async () => {
        const v = await visitor(), { page } = v; await asTest(v); await v.context.route('**/app/first-persona.mjs', async r => { await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'send.sgit.ai.keys'), null, { timeout: WAIT }); await r.continue() }, { times: 1 })
        const bar = () => page.textContent('a.nl.sign'); await go(page, '/keys/'); await offered(page); assert.equal(await bar(), 'You'); for (const at of ['/keys/', '/', '/use-cases/']) { await go(page, at); await offered(page); assert.equal(await bar(), 'You', at); assert.equal(await page.locator('#first-line').count(), at === '/use-cases/' ? 1 : 0, 'Keys says that it keeps no key yet, so nothing beside it says that one is ready') }
        await go(page, '/login/'); await page.waitForLoadState('networkidle'); assert.doesNotMatch(await page.innerText('main'), /Welcome back/); assert.deepEqual((await stored(page)).accounts, [], 'and nothing is kept')
        // one contact in it is something, as before; and a store that does not open here is taken for full
        await page.evaluate(async () => { const I = await import('/assets/app/identity-store.mjs'), d = await I.db('send.sgit.ai.keys'), w = d.transaction('contacts', 'readwrite'); w.objectStore('contacts').put({ fingerprint: 'sha256:0123456789abcdef', name: 'Made up' }); await I.done(w); d.close() }); await go(page, '/'); await page.waitForFunction(() => document.querySelector('a.nl.sign').hasAttribute('data-back'), null, { timeout: WAIT }); assert.equal(await page.locator('#first-line').count(), 0)
        await page.evaluate(async () => { const { db } = await import('/assets/app/identity-store.mjs'); (await db('send.sgit.ai.keys'))?.close(); await new Promise(ok => { const r = indexedDB.deleteDatabase('send.sgit.ai.keys'); r.onsuccess = r.onblocked = ok }); await new Promise(ok => { const r = indexedDB.open('send.sgit.ai.keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('mine', { keyPath: 'fingerprint' }); r.onsuccess = () => { r.result.close(); ok() } }) }); await go(page, '/'); await page.waitForFunction(() => document.querySelector('a.nl.sign').hasAttribute('data-back'), null, { timeout: WAIT })
        assert.deepEqual(v.faults, []); await v.context.close()
    })

    test('only a friend\'s contact in this browser, no key and no access key: the page of the persona says "Start with a key of your own", and Start makes the key and brings the friend in (cl-1.send.design\'s words)', async () => {
        const v = await visitor(), a = v.page; await go(a, '/keys/'); await a.click('#make-key', { timeout: WAIT }); await a.waitForSelector('#named-picture #swap-picture img', { timeout: WAIT }); const card = (await saved(a, () => a.click('#save-card'))).body
        const w = await visitor(), p = w.page; await go(p, '/'); await p.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await p.setInputFiles('#file', { name: 'my-key-card.png', mimeType: 'image/png', buffer: card }); await p.waitForSelector('#swap-answer', { timeout: WAIT })
        await go(p, '/login/'); await p.waitForSelector('#welcome-back', { timeout: WAIT })
        assert.equal(await p.innerText('#welcome-back'), 'Start with a key of your own'); assert.equal(await p.innerText('#back-says'), 'The contact in this browser comes with you. Did you not keep it? Start without it: nothing is deleted.')
        assert.equal(await p.innerText('#bring-in'), 'Start'); assert.equal(await p.innerText('#back-new'), 'Start without it'); assert.equal(await p.locator('#back-key').count(), 0, 'no key from before to speak of')
        await p.click('#bring-in'); await p.waitForSelector('#mine', { timeout: WAIT })
        const s = await stored(p); assert.equal(s.accounts.length, 1, 'a persona'); assert.equal((await keysOf(p)).length, 1, 'with a key made at that press')
        assert.equal((await p.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).length)), 1, 'and the friend in it')
        assert.deepEqual([...v.faults, ...w.faults], [])
    })

    test('the card says "You" when nobody typed a name, also after a longer look at the page, so Keys asks for the name before the picture goes out: then the card, its file and the bar have it, and the question is gone', async () => {
        for (const look of [false, true]) {
            const v = await visitor(), { page } = v; if (look) await asTest(v); await go(page, '/keys/'); if (look) await offered(page)          // the persona is ready in memory, with a made-up name that the page never showed
            await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#card-name', { timeout: WAIT }); assert.equal((await stored(page)).accounts[0].name, 'You', 'never a name that nobody saw'); assert.equal((await keysOf(page))[0].name, 'You')
            await page.click('#card-name-go'); assert.equal((await stored(page)).accounts[0].name, 'You', 'nothing typed, nothing changed')
            await page.fill('#card-name', 'Maren'); await page.keyboard.press('Enter'); await page.waitForFunction(() => /^It says Maren\./.test(document.querySelector('#swap-card-name')?.textContent ?? ''), null, { timeout: WAIT })
            assert.equal(await page.locator('#card-name').count(), 0, 'asked once'); assert.equal((await stored(page)).accounts[0].name, 'Maren'); assert.equal((await keysOf(page))[0].name, 'Maren'); assert.equal(await page.getAttribute('a.nl.sign', 'aria-label'), 'You: Maren')
            const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save-card')]); assert.match(d.suggestedFilename(), /^public-key-of-maren-/); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('Make my key pressed with no name typed and no persona shown, on Keys and on Ask for a secret: "You", at the top and on the card, never none and never a random one', async () => {
        for (const at of ['/keys/', '/use-cases/ask-for-a-secret/']) {
            const v = await visitor(), { page } = v; await go(page, at); await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#file-offer', { timeout: WAIT })
            const [acct] = (await stored(page)).accounts; assert.equal(acct?.name, 'You', `${at}: no name typed and none shown: "You", never a random name`)
            assert.equal(await page.getAttribute('a.nl.sign', 'aria-label'), `You: ${acct.name}`, `${at}: at the top`)
            await go(page, '/keys/'); await page.waitForSelector('#named-picture #swap-card-name', { timeout: WAIT }); assert.match(await page.innerText('#swap-card-name'), new RegExp(`^It says ${acct.name}\\.`), `${at}: on the card`)
            await go(page, '/login/'); await page.waitForSelector('#mine', { timeout: WAIT }); assert.equal(await page.locator('#before-not-in').count(), 0, 'no key from before, no line')
            assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('Ask for a password, on a phone: the message goes along with the picture, and a phone that takes only the picture gets the picture (#1324)', async () => {
        for (const [takes, lang, at] of [['both', '', '/'], ['both', 'pt', '/pt/'], ['picture', '', '/']]) {
            const v = await visitor({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }, ...lang && { locale: 'pt-PT' } }), { page } = v, w = t => lang ? pt(t) : t
            await v.context.addInitScript(both => { navigator.canShare = d => !!d.files && (both || !d.text); navigator.share = async d => { window.shared = { files: d.files.map(f => f.type), text: d.text ?? null } } }, takes === 'both')
            await go(page, at); const link = page.locator('#who-opens a[href$="/use-cases/ask-for-a-secret/"]'); assert.equal(await link.count(), 1, 'the home page leads there'); assert.match(await link.innerText(), new RegExp(w('Ask for a password')))
            await go(page, at + 'use-cases/ask-for-a-secret/'); await page.click('#make-key', { timeout: WAIT }); await page.click('#share-public-picture', { timeout: WAIT }); await page.waitForFunction(() => window.shared, null, { timeout: WAIT })
            const { files, text } = await page.evaluate(() => window.shared), message = await page.inputValue('#ask-message'); assert.deepEqual(files, ['image/png']); assert.equal(text, takes === 'both' ? message : null)
            await page.waitForFunction(t => document.querySelector('#public-picture [role=status]').textContent === t, w(takes === 'both' ? 'Shared, with the message. Some chats leave the message out: then send it too, from below.' : 'Picture shared.'), { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('two tabs: one is kept, and the other then is the same persona, never a second one', async () => {
        const v = await visitor(); await asTest(v); const a = v.page, b = await v.context.newPage()
        await go(a, '/send/'); await go(b, '/send/'); await offered(a); await offered(b)
        await lockSecret(a, 'a made-up secret'); await b.waitForSelector('#first-line', { state: 'detached', timeout: WAIT })
        await lockSecret(b, 'another made-up secret')
        assert.equal((await stored(b)).accounts.length, 1, 'one persona')
    })
    test('on a small phone the line at the lower edge never lies over the button that sends (cl-1.send.qa, 31 December 2026)', async () => {
        for (const [width, height] of [[320, 568], [360, 640]]) for (const at of ['/', '/send/', '/pt/send/']) {
            const v = await visitor({ userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', viewport: { width, height }, isMobile: true, hasTouch: true }), { page } = v; await v.context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } })          // as a person has it: a driven browser gets no line
            await go(page, at); if (at !== '/') await page.waitForSelector('.first-line', { timeout: WAIT });          /* the home page shows the key itself, and has no such line */ await page.waitForSelector('#paste-button:not(.waits)', { state: 'attached', timeout: WAIT }); await page.setInputFiles('#file', { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.waitForSelector('#send-form:not([data-looking]) #go', { timeout: WAIT }); await page.waitForFunction(() => document.querySelector('#go').getBoundingClientRect().bottom <= innerHeight, null, { timeout: WAIT }); await page.waitForTimeout(1200)          // the page brings the button into sight last, and on a busy machine that took longer than 1.2 seconds
            const hit = await page.evaluate(() => { const g = document.querySelector('#go').getBoundingClientRect(); return [.1, .5, .9].map(y => document.elementFromPoint(g.left + g.width / 2, g.top + g.height * y)?.closest('#go, .first-line')?.id ?? 'nothing') }); assert.deepEqual(hit, ['go', 'go', 'go'], `${width} x ${height}, ${at}`); await v.context.close()
        }
    })
})
