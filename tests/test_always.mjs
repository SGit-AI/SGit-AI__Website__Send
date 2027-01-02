/* test_always.mjs (Issues__Send #1064): always somebody. The persona is made and kept on the first page, says so, and is the same one everywhere until the person deletes it.
 *
 *   node --test tests/test_always.mjs
 *
 * What a browser does that is asked first (Do Not Track, Global Privacy Control) is in test_first_persona.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { pt } from './lang.mjs'
import { origin, pressesOnly, start, end, visitor, go, saved, lockSecret, look, noFault, says, WAIT } from './browser.mjs'

/** As people come, and agents that drive a browser. */
const comes = async (o = {}) => { const v = await visitor(o); await pressesOnly(v.context); await v.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } }); return v }
const stored = page => page.evaluate(async () => ({ accounts: JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]'), dbs: (await indexedDB.databases()).map(d => d.name).filter(n => n.startsWith('send.sgit.ai.keys')), ring: localStorage.getItem('send.sgit.ai.keyring.v1') }))
const keys = page => page.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); return Promise.all((await (await import('/assets/app/keystore.js')).myKeys.list()).map(async k => ({ name: k.name, card: !!k.card, signs: !!k.signingKey, print: k.fingerprint, text: k.publicText }))) })
const line = (page, what) => page.waitForSelector(`#first-line[data-says=${what}]`, { timeout: WAIT })
const none = async page => { await page.waitForTimeout(2500); assert.equal(await page.locator('#first-line').count(), 0) }
const KEPT = 'You are {}. A key was made for you. It stays only in this browser, and can be lost.', words = name => KEPT.replace('{}', name)

describe('always somebody (#1064)', { concurrency: 2 }, () => {
    before(start, { timeout: WAIT }); after(end)

    test('from the first page on there is a persona, named after its key, and the page says so until the line is closed; the browser is asked for nothing, and nothing of it is in any request', async () => {
        const v = await comes(), { page } = v; await v.context.addInitScript(() => { globalThis.persisted = 0; if (navigator.storage) navigator.storage.persist = async () => { globalThis.persisted++; return false } })
        assert.equal(await page.evaluate(() => navigator.webdriver), true, 'an agent that drives a browser is somebody too')
        await go(page, '/use-cases/'); await line(page, 'kept'); const { accounts: [a, ...more] } = await stored(page); assert.equal(more.length, 0); assert.match(a.name, /^Persona [0-9A-F]{4}$/); assert.deepEqual([a.unnamed, a.ends], [true, 'never'])
        assert.equal(await page.innerText('#first-line span'), words(a.name)); assert.match(await page.getAttribute('a.nl.sign', 'aria-label'), new RegExp(a.name)); assert.equal(await page.getAttribute('a.nl.sign', 'data-letters'), a.name.slice(8, 10)); assert.equal(await page.evaluate(() => persisted), 0, 'the browser puts no question of its own')
        for (const at of ['/learn/', '/', '/send/', '/pt/use-cases/']) { await go(page, at); await page.waitForFunction(n => document.querySelector('a.nl.sign').title === n, a.name, { timeout: WAIT }) } assert.equal(await page.evaluate(() => document.documentElement.lang.slice(0, 2)), 'pt'); await line(page, 'kept'); assert.equal(await page.innerText('#first-line span'), pt(KEPT, a.name), 'the same name in Portuguese')
        await go(page, '/keys/'); const [k, ...others] = await keys(page); assert.equal(others.length, 0); assert.deepEqual([k.name, k.card, k.signs], [a.name, true, true]); assert.equal(await page.locator('#first-line').count(), 0)
        const whole = await page.evaluate(async text => { const key = await (await (await import('/assets/app/api.js')).loadApi()).keys.readPublicKey(text); return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', key.publicKey ?? key.key ?? key)))].map(b => b.toString(16).padStart(2, '0')).join('') }, k.text)
        assert.equal(a.name, `Persona ${whole.slice(-4).toUpperCase()}`, 'the last four of the key'); assert.ok(k.print.endsWith(whole.slice(0, 16)) , 'and the number that the pages show is its beginning')
        const all = v.sent.join(' '); for (const x of [a.name, encodeURIComponent(a.name), a.id, k.print, k.print.replace('sha256:', ''), k.text, 'PUBLIC KEY']) assert.ok(!all.includes(x), `in no request: ${x.slice(0, 20)}`)
        const tab = await v.context.newPage(); await go(tab, '/learn/'); await line(tab, 'kept'); await tab.click('#first-close'); await none(tab); await go(page, '/use-cases/'); await none(page); assert.equal((await stored(page)).accounts.length, 1, 'the cross deletes nothing'); assert.deepEqual(v.faults, []); await v.context.close()
    })

    test('Keys is opened in a second tab while the first one still keeps its persona: one persona, with one key, and it is named after that key', async () => {
        const v = await comes(), { page } = v; await page.addInitScript(() => { const real = SubtleCrypto.prototype.importKey; SubtleCrypto.prototype.importKey = async function (...a) { if (a[0] === 'pkcs8' && a[2]?.name === 'ECDSA' && JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]').length) { globalThis.held = true; await new Promise(ok => { globalThis.goOn = ok }) } return real.apply(this, a) } })
        await go(page, '/use-cases/'); await page.waitForFunction(() => globalThis.held, null, { timeout: WAIT }); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.first.new') === JSON.parse(localStorage.getItem('send.sgit.ai.accts'))[0].id), true, 'the note is there before the key is, so no reading comes before it'); const q = await v.context.newPage(); await go(q, '/keys/'); await q.waitForTimeout(2500); await page.evaluate(() => globalThis.goOn()); await line(page, 'kept')
        await q.waitForSelector('[data-backup]', { timeout: WAIT, state: 'attached' }); await q.waitForTimeout(500); const { accounts: [a, ...more] } = await stored(page), all = await keys(page); assert.equal(more.length, 0); assert.equal(all.length, 1, 'one key'); assert.equal(all[0].name, a.name); assert.notEqual(await page.evaluate(() => localStorage.getItem('send.sgit.ai.first.new')), a.id, 'the second tab read the key, so "Not here" asks first'); await v.context.close()
    })

    test('the browser is asked to hold on to the key at the first press after a page read it, or when it is given; never at a visit alone, and not by "Not here"', async () => {
        const count = () => { let pressed = false; addEventListener('click', e => { pressed ||= e.isTrusted }, true); Object.defineProperty(Navigator.prototype, 'userActivation', { get: () => ({ isActive: pressed }) }); globalThis.persisted = 0; if (navigator.storage) navigator.storage.persist = async () => { globalThis.persisted++; return false } },          // for the browser, every look of this test at the page is a press of a person: here only a press is one
              asked = p => p.evaluate(() => persisted), note = p => p.evaluate(() => localStorage.getItem('send.sgit.ai.first.new'))
        const v = await comes(), { page } = v; await v.context.addInitScript(count); await go(page, '/use-cases/'); await line(page, 'kept'); const { accounts: [a] } = await stored(page); assert.deepEqual([await asked(page), await note(page)], [0, a.id])
        for (const time of ['first', 'second']) { await go(page, '/keys/'); await page.waitForSelector('[data-backup]', { timeout: WAIT, state: 'attached' }); await page.waitForFunction(() => / read$/.test(localStorage.getItem('send.sgit.ai.first.new')), null, { timeout: WAIT }); assert.equal(await asked(page), 0, `Keys is open for the ${time} time, and nothing was pressed`) }
        await page.click('h1'); assert.deepEqual([await asked(page), await note(page)], [1, null], 'the first press'); await page.click('h1'); assert.equal(await asked(page), 1, 'once')
        await go(page, '/keys/'); await page.click('h1'); assert.equal(await asked(page), 0, 'and not again on the next page'); await v.context.close()
        const w = await comes(); await w.context.addInitScript(count); await go(w.page, '/send/'); await line(w.page, 'kept'); await w.page.evaluate(() => globalThis.sendFirst.keep()); assert.equal(await asked(w.page), 1, 'the first act, on the page of the first visit'); await w.context.close()
        const n = await comes(); await n.context.addInitScript(count); await go(n.page, '/use-cases/'); await line(n.page, 'kept'); await n.page.click('#first-no'); await n.page.waitForFunction(() => !JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]').length, null, { timeout: WAIT }); assert.deepEqual([await asked(n.page), await note(n.page)], [0, null]); await n.context.close()
    })

    test('"Not here" deletes it at one press, also on a later page, and it stays a no; so does "Delete this persona"; the page after "Remove everything" makes a new one', async () => {
        const v = await comes(), { page } = v; await go(page, '/use-cases/'); await line(page, 'kept'); await go(page, '/learn/'); await line(page, 'kept'); await page.click('#first-no'); await line(page, 'gone'); assert.equal(v.asked, ''); let s = await stored(page); assert.deepEqual([s.accounts, s.dbs], [[], []])
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => /first\./.test(k)).sort()), ['send.sgit.ai.first.no', 'send.sgit.ai.first.test'], 'the no is all that stays'); for (const at of ['/use-cases/', '/']) { await go(page, at); await page.waitForTimeout(2500); assert.deepEqual((await stored(page)).accounts, []) } assert.deepEqual(v.faults, []); await v.context.close()
        const w = await comes(), p = w.page; await go(p, '/use-cases/'); await line(p, 'kept'); await p.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.end(A.current().id) }); await go(p, '/learn/'); await none(p); s = await stored(p); assert.deepEqual([s.accounts, s.dbs], [[], []], 'after "Delete this persona" too'); assert.equal(await p.evaluate(() => localStorage.getItem('send.sgit.ai.first.here')), null)
        await go(p, '/keys/'); await p.click('#remove-all', { timeout: WAIT }); await p.click('#remove-yes', { timeout: WAIT }); await p.waitForSelector('#removed', { timeout: WAIT }); assert.match(await p.innerText('#count-again'), /a new persona with a key is made\. To have none, press "Not here"/); await go(p, '/learn/'); await line(p, 'kept'); assert.equal((await stored(p)).accounts.length, 1); await w.context.close()
    })

    test('"Choose a name" opens the field, and a name that a person gave stays without a line; the line fits a phone', async () => {
        for (const [width, most] of [[390, 105], [320, 125]]) for (const at of ['/use-cases/', '/pt/use-cases/']) {
            const v = await comes({ viewport: { width, height: 664 } }), { page } = v; await go(page, at); await line(page, 'kept'); await page.waitForTimeout(300); const { height } = await page.locator('#first-line').boundingBox(); assert.ok(height <= most, `${width} ${at}: ${height}, ${await page.innerText('#first-line')}`); await noFault(page, `always-${width}`); await look(page, `always-${width}${at.startsWith('/pt') ? '-pt' : ''}`)
            assert.deepEqual(await page.evaluate(() => ['first-copy', 'first-change', 'first-no', 'first-close'].filter(id => { const r = document.getElementById(id).getClientRects()[0]; return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.id !== id })), [], `${width} ${at}: a tap on a word of the line is a tap on that word`)
            await page.click('#first-change'); await page.waitForSelector('#identity-name:visible', { timeout: WAIT }); assert.equal(new URL(page.url()).search, ''); await page.fill('#identity-name', 'Ana Made-Up'); await page.click('#name-edit button'); await page.waitForFunction(() => document.querySelector('#mine')?.innerText === 'Ana Made-Up', null, { timeout: WAIT })
            await go(page, at); await none(page); const { accounts: [a] } = await stored(page); assert.deepEqual([a.name, !!a.unnamed], ['Ana Made-Up', false]); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('"Keep a copy" leads to both ways, as a file and in Google Drive, and the line does not say "only in this browser" of a persona that is in a file or in Google Drive too', async () => {
        for (const how of ['file', 'drive']) {
            const v = await comes(), { page } = v; await go(page, '/pt/use-cases/'); await line(page, 'kept'); await page.click('#first-copy'); await page.waitForFunction(() => document.activeElement?.id === 'h-where', null, { timeout: WAIT }); const { pathname, search } = new URL(page.url()); assert.deepEqual([pathname, search], ['/pt/login/', '']); for (const at of ['#take-file', '#take-file-says', '#to-drive-page']) assert.ok(await page.evaluate(at => { const r = document.querySelector(at).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }, at), at + ' is in sight'); await go(page, '/learn/'); await line(page, 'kept')
            if (how === 'file') { await go(page, '/login/'); await saved(page, () => page.click('#take-file', { timeout: WAIT }), '#take-file-status') } else await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.setDrive(A.current().id, { fileId: 'made-up', revision: '1' }) })
            await go(page, '/learn/'); await none(page); assert.equal((await stored(page)).accounts.length, 1); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })

    test('on the home page the line says it too, also while the key stands further down; a name given there takes the line away, and "I do not want it" there changes it', async () => {
        const v = await comes(), { page } = v; await go(page, '/'); await line(page, 'kept'); await page.waitForSelector('#your-key[data-state=ready]', { timeout: WAIT }); const [{ name }] = (await stored(page)).accounts; assert.equal(await page.inputValue('#k-name'), name); assert.equal(await page.innerText('#first-line span'), words(name))
        await page.fill('#k-name', 'Ana Made-Up'); await page.waitForSelector('#first-line', { state: 'detached', timeout: WAIT }); await go(page, '/learn/'); await none(page); assert.equal((await stored(page)).accounts[0].name, 'Ana Made-Up'); await v.context.close()
        const w = await comes(), p = w.page; await go(p, '/'); await line(p, 'kept'); await p.waitForSelector('#your-key[data-state=ready]', { timeout: WAIT }); await p.click('#k-no'); await line(p, 'gone'); assert.deepEqual((await stored(p)).accounts, []); assert.deepEqual([...v.faults, ...w.faults], []); await w.context.close()
    })

    test('the picture of the key on the home page can be taken with the browser\'s own menu, which tells no page: from the press on it on, "Not here" asks first, on each page (cl-2.security.semgrep)', async () => {
        const note = p => p.evaluate(() => localStorage.getItem('send.sgit.ai.first.new')), here = async p => { await go(p, '/'); await line(p, 'kept'); await p.waitForSelector('#your-key[data-state=ready]', { timeout: WAIT }) }, left = async p => (await stored(p)).accounts.length
        const ways = { menu: p => p.click('#k-pic', { button: 'right' }), finger: p => p.tap('#k-pic'), drag: p => p.dispatchEvent('#k-pic', 'dragstart'), copy: p => p.evaluate(() => { getSelection().selectAllChildren(document.querySelector('#k-pic').parentNode); document.dispatchEvent(new ClipboardEvent('copy')) }) }
        for (const [way, take] of Object.entries(ways)) for (const no of ['#k-no', '#first-no']) {
            const v = await comes({ hasTouch: true }), { page } = v; await v.context.addInitScript(() => { globalThis.asked = []; globalThis.confirm = m => { asked.push(m); return !!globalThis.yes } }); await here(page); const [{ id }] = (await stored(page)).accounts; assert.equal(await note(page), id, 'a look is not enough')
            await take(page); await page.waitForFunction(id => localStorage.getItem('send.sgit.ai.first.new') !== id, id, { timeout: WAIT })
            if (no === '#first-no') { await go(page, '/learn/'); await line(page, 'kept') } await page.click(no); await page.waitForFunction(() => asked.length, null, { timeout: WAIT }); const asked = await page.evaluate(() => asked); assert.equal(asked.length, 1, `${way} ${no}`); assert.match(asked[0], /If you gave it to somebody/); assert.equal(await left(page), 1, 'a no keeps it')
            await page.evaluate(() => { globalThis.yes = true }); await page.click(no); await line(page, 'gone'); assert.equal(await left(page), 0); assert.equal(await note(page), null); assert.deepEqual(v.faults, []); await v.context.close()
        }
        const w = await comes(); await w.context.addInitScript(() => { globalThis.asked = []; globalThis.confirm = m => { asked.push(m); return true } }); await here(w.page); await w.page.hover('#k-pic'); await w.page.click('#k-no'); await line(w.page, 'gone'); assert.deepEqual([await w.page.evaluate(() => asked), await left(w.page)], [[], 0], 'who only looked is not asked'); await w.context.close()
        const m = await comes(); await m.context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' })); await go(m.page, '/'); await m.page.waitForSelector('#your-key[data-state=ready]', { timeout: WAIT }); assert.equal(await left(m.page), 0, 'asked first, so in memory only'); const print = await m.page.evaluate(() => document.querySelector('#k-name').value)
        await m.page.click('#k-pic', { button: 'right' }); await m.page.waitForFunction(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]').length === 1, null, { timeout: WAIT }); assert.equal((await stored(m.page)).accounts[0].name, print, 'somebody can have it in a moment, so it is kept'); await m.page.waitForFunction(() => { const n = localStorage.getItem('send.sgit.ai.first.new'); return n === null || / read$/.test(n) }, null, { timeout: WAIT }); await m.context.close()
    })
    test('ten tabs at once make one persona with one key; a page that was drawn before it takes it up at the first act', async () => {
        const v = await comes(), tabs = await Promise.all(Array.from({ length: 10 }, () => v.context.newPage())); await Promise.all(tabs.map(t => t.goto(origin + '/use-cases/'))); await tabs[0].waitForFunction(() => localStorage.getItem('send.sgit.ai.first.here'), null, { timeout: WAIT })          // written when the key is in
        const { accounts, dbs } = await stored(tabs[0]); assert.equal(accounts.length, 1); assert.equal(dbs.length, 1); for (const t of tabs) await t.waitForFunction(n => document.querySelector('a.nl.sign').title === n, accounts[0].name, { timeout: WAIT }); for (const t of tabs) assert.equal((await keys(t)).length, 1); assert.equal((await stored(tabs[0])).dbs.length, 1); await v.context.close()
        const u = await comes(), [one, two] = [u.page, await u.context.newPage()]; await Promise.all([one, two].map(p => p.goto(origin + '/send/'))); await Promise.all([one, two].map(p => p.waitForFunction(() => globalThis.sendFirst?.pending && document.querySelector('a.nl.sign').hasAttribute('data-identity'), null, { timeout: WAIT })))
        for (const p of [one, two]) await lockSecret(p, 'a made-up secret'); const b = await stored(one); assert.equal(b.accounts.length, 1); assert.equal(b.ring, null, 'what was sent from either tab is with the persona, and not beside it'); await u.context.close()
    })

    test('none is made by itself on Keys, for a robot, for our own checks, and after "localStorage" says no; a browser with no room is asked as before', async () => {
        const k = await comes(); await go(k.page, '/keys/'); await k.page.waitForFunction(() => globalThis.sendFirst?.pending, null, { timeout: WAIT }); assert.deepEqual((await stored(k.page)).accounts, []); await k.page.click('#make-key'); await k.page.waitForFunction(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]').length, null, { timeout: WAIT }); await k.page.waitForTimeout(1500); assert.equal((await keys(k.page)).length, 1); await k.context.close()
        const ours = await visitor(), no = await comes(), bot = await visitor({ userAgent: 'Mozilla/5.0 (compatible; MadeUpBot/1.0)' }); await bot.context.addInitScript(() => { delete globalThis.sendNobody }); await no.context.addInitScript(() => localStorage.setItem('send.sgit.ai.first.no', '1'))
        for (const r of [ours, no, bot]) { await go(r.page, '/use-cases/'); await r.page.waitForTimeout(3000); assert.deepEqual((await stored(r.page)).accounts, []); await r.context.close() }
        const f = await comes(); await f.context.addInitScript(() => { IDBObjectStore.prototype.put = function () { throw new Error('made up: no room') } }); await go(f.page, '/use-cases/'); await line(f.page, 'asks'); assert.deepEqual((await stored(f.page)).accounts, [], 'no persona without its key'); await f.context.close()
    })

    test('the line about the persona is there beside the one about what things cost, and neither lies over the other; on a phone they are one box in the page with one cross, whichever comes first', async () => {
        const box = (p, at) => p.locator(at).boundingBox(), crosses = p => p.locator('.first-line .link:visible').count()
        const comesTo = async (width, at, height = 800) => { const v = await visitor({ person: true, viewport: { width, height } }); await pressesOnly(v.context); await v.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } }); await go(v.page, at); await v.page.waitForSelector('#used-first', { timeout: WAIT }); return v }
        { const v = await comesTo(1280, '/learn/'), { page } = v; await line(page, 'kept'); await page.waitForTimeout(400); const a = await box(page, '#used-first'), b = await box(page, '#first-line'); assert.ok(a.y + a.height <= b.y + 1, JSON.stringify([a, b])); assert.equal(await crosses(page), 2); await look(page, 'always-two-1280'); await page.click('#first-close'); assert.equal(await page.locator('#used-first').count(), 1, 'on a wide window each cross closes its own'); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.first.here')), null); assert.deepEqual(v.faults, []); await v.context.close() }
        for (const [width, height, at] of [[390, 664, '/'], [320, 568, '/'], [390, 664, '/pt/'], [320, 568, '/pt/']]) {
            const v = await comesTo(width, at, height), { page } = v; await line(page, 'kept'); await page.waitForTimeout(400); const a = await box(page, '#first-line'), b = await box(page, '#used-first'), main = await box(page, 'main')
            assert.ok(Math.abs(a.y + a.height - b.y) <= 1 && b.y + b.height <= main.y + 1, `${width} ${at}, one box above the page: ${JSON.stringify([a, b, main])}`); assert.equal(await crosses(page), 1); await look(page, `always-one-${width}${at.replaceAll('/', '-')}`)
            const all = (await page.locator('.first-line').allInnerTexts()).join(' '); for (const word of ['Persona ', at === '/' ? 'nobody has to pay' : 'ninguém', '£5.00', '1p']) assert.ok(all.includes(word), `${word}: ${all}`)
            await page.click('#first-close'); await none(page); assert.equal(await page.locator('#used-first').count(), 0); await go(page, '/learn/'); await page.waitForTimeout(2500); assert.equal(await page.locator('.first-line').count(), 0, 'one press closes both, for good'); assert.equal((await stored(page)).accounts.length, 1); await v.context.close()
        }
        { const v = await comesTo(390, '/'), { page } = v; await line(page, 'kept'); await page.evaluate(() => { const who = document.querySelector('#first-line'), used = document.querySelector('#used-first'); document.body.append(who); used.remove() }); const low = await box(page, '#first-line'); assert.ok(Math.abs(low.y + low.height - 800) <= 1, 'alone: at the lower edge, as before'); await v.context.close() }
        { const v = await comesTo(390, '/open/'), { page } = v; await page.waitForTimeout(3000); assert.equal(await page.locator('#first-line').count(), 0, 'no key is made where keys are read'); assert.equal(await crosses(page), 1); await v.context.close() }
    })

    test('the page What this site counts says it in both languages, and names the buttons as they are', async () => {
        const v = await visitor(), { page } = v; await go(page, '/about/privacy/'); const en = await page.innerText('main'), own = await page.innerText('div[lang=pt]')
        for (const name of ['Not here', 'Delete this persona', 'Remove everything from this browser']) { assert.ok(en.includes(`"${name}"`), name); assert.ok(own.includes(`"${pt(name)}"`), pt(name)) } await v.context.close()
    })
})
