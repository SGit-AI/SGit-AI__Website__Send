/* test_paint.mjs: the colour of the persona of a tab, before the first paint (Issues__Send #665, security's points of 28 December 2026). Made-up personas.
 *   node --test tests/test_paint.mjs   (see browser.mjs) */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as M from './browser.mjs'

const { WAIT, go } = M
before(M.start); after(M.end)
const CODE = readFileSync(new URL('../website/assets/persona-paint.js', import.meta.url), 'utf8')
const KEYS = ['send.sgit.ai.acct.tab', 'send.sgit.ai.acct.chosen', 'send.sgit.ai.acct.out', 'send.sgit.ai.acct.here', 'send.sgit.ai.acct.{id}/look']

test('persona-paint.js reads storage only through getItem, and only the keys written once in READS', () => {
    const code = CODE.replace(/\/\/[^\n]*/g, '')
    assert.deepEqual(Object.values(Function(`return ${/var READS = (\{.*\})\n/.exec(code)[1]}`)()), KEYS, 'the list of what it reads')
    assert.equal((code.match(/send\.sgit\.ai\./g) || []).length, KEYS.length, 'no key written anywhere but in READS')
    for (const no of [/Storage\s*\[/, /\.key\s*\(/, /Object\.(keys|entries|values)\s*\(\s*(local|session|window\.\w*Storage|store)/, /\bfor\s*\(\s*(var|let|const)\s+\w+\s+in\b/, /(Storage|store)\.length/, /setItem|removeItem|clear\s*\(/, /indexedDB/, /setProperty|style\s*\./, /innerHTML|outerHTML|insertAdjacentHTML/])
        assert.doesNotMatch(code, no)
    assert.deepEqual([...code.matchAll(/getItem\(([^)]*)\)/g)].map(m => m[1]), ['key'], 'one place reads, get(store, key)')
    assert.deepEqual([...code.matchAll(/get\((session|local|who\.store), ([^)]*?)\)\)?/g)].map(m => m[2].replace(/\.replace.*/, '')), ['READS.tab', 'READS.chosen', 'READS.out', 'READS.here', 'READS.look'])
})

/** A page of this site with a persona of this browser (or of this tab, with tab: true) whose look copy is `look`. Reads while the page loads are kept. */
async function page(v, look, { tab = false, at = '/secret/' } = {}) {
    const p = await v.context.newPage()
    await p.addInitScript(() => {
        window.reads = []; const get = Storage.prototype.getItem, key = Storage.prototype.key, open = indexedDB.open.bind(indexedDB)
        Storage.prototype.getItem = function (k) { if (document.readyState === 'loading') window.reads.push(k); return get.call(this, k) }
        Storage.prototype.key = function (i) { if (document.readyState === 'loading') window.reads.push('#key'); return key.call(this, i) }
        indexedDB.open = (...a) => { if (document.readyState === 'loading') window.reads.push('#idb:' + a[0]); return open(...a) }
        document.addEventListener('DOMContentLoaded', () => { window.atReady = document.documentElement.getAttribute('data-persona') })
    })
    await go(p, '/'); await p.evaluate(([look, tab]) => {
        const id = tab ? 'TabMadeUp_2' : 'MadeUp_1', s = tab ? sessionStorage : localStorage
        const made = new Date().toISOString(), list = JSON.parse(localStorage.getItem('send.sgit.ai.accts') ?? '[]')          // as accounts.mjs keeps them, so that the pages find what they look for
        if (tab) { sessionStorage.setItem('send.sgit.ai.acct.tab', JSON.stringify({ id, name: 'Made-Up Wren', ends: 'tab', made, until: null })); localStorage.setItem('send.sgit.ai.acct.tabs', JSON.stringify({ ...JSON.parse(localStorage.getItem('send.sgit.ai.acct.tabs') ?? '{}'), [id]: Date.now() })) }
        else { localStorage.setItem('send.sgit.ai.accts', JSON.stringify([...list.filter(a => a.id !== id), { id, name: 'Made-Up Owl', ends: 'never', made, until: null }])); localStorage.setItem('send.sgit.ai.acct.here', id); sessionStorage.setItem('send.sgit.ai.acct.chosen', id) }
        s.setItem(`send.sgit.ai.acct.${id}/look`, JSON.stringify(look))
    }, [look, tab])
    await go(p, at); await p.waitForLoadState('domcontentloaded'); return p
}

test('/secret/ and /secret/share/: the colour and the mode are there before the first paint, and while the page loads nothing of a persona is read but the pointers and its look', async () => {
    const v = await M.visitor()
    for (const at of ['/secret/', '/secret/share/', '/']) {
        const p = await page(v, { colour: 'amber', mode: 'night', letters: 'MO', tab: '' }, { at })
        assert.equal(await p.evaluate(() => window.atReady), 'amber', `${at}: at DOMContentLoaded`); assert.equal(await p.getAttribute('html', 'data-theme'), 'night')
        const acct = (await p.evaluate(() => window.reads)).filter(k => k.startsWith('send.sgit.ai.acct') || k.startsWith('#'))
        const head = acct.filter(k => !k.startsWith('#')), allowed = new Set([...KEYS.slice(0, 4), 'send.sgit.ai.acct.MadeUp_1/look'])
        assert.ok(head.every(k => allowed.has(k)), `${at}: ${head}`); assert.ok(head.includes('send.sgit.ai.acct.MadeUp_1/look'))
        assert.ok(!acct.includes('send.sgit.ai.accts'), `${at}: the list of personas is not read while it loads`); await p.close()
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})

/* The rule changed on 28 December 2026 (cl-1.security.semgrep, on pull request 12): a closed page opens the menu of the personas too, at a press on the
 * name in the bar. The rule kept the list off a screen that others see, and a press asks for it. Before the press nothing of it is loaded or read. */
test('/secret/ and /secret/share/ open the menu at a press, and only then: before it nothing of the menu is loaded, after it the list is there, and closed it is gone from the page', async () => {
    const v = await M.visitor()
    for (const at of ['/secret/', '/secret/share/']) {
        const p = await page(v, { colour: 'amber', mode: 'night', letters: 'MO', tab: '' }, { at }), files = () => p.evaluate(() => performance.getEntriesByType('resource').map(r => r.name.split('/').pop()).filter(n => /^persona/.test(n) && n !== 'persona-paint.js'))
        await p.waitForSelector('nav.site .sign[data-identity]', { timeout: WAIT }); assert.deepEqual(await files(), [], at); assert.equal(await p.locator('.persona-one').count(), 0)
        await p.click('nav.site .sign'); await p.waitForSelector('dialog .persona-one', { timeout: WAIT }); assert.ok((await files()).includes('persona-switch.mjs'), 'this would have seen it'); assert.equal(await p.innerText('dialog .persona-one b'), 'Made-Up Owl', at)
        await p.keyboard.press('Escape'); await p.waitForSelector('dialog', { state: 'detached', timeout: WAIT }); assert.equal(await p.locator('.persona-one, .persona-box').count(), 0, `${at}: nothing of the list stays`); await p.close()
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('what is not on the lists draws the plain page: a colour that is not ours, a mode that is not day or night, letters that are not one or two letters', async () => {
    const v = await M.visitor()
    for (const [look, colour, mode] of [[{ colour: 'url(https://example.invalid/x)', mode: 'night' }, null, null], [{ colour: 'red' }, null, null], [{ colour: 'rose', mode: 'url(x)' }, 'rose', 'browser'], ['not json', null, null]]) {
        const p = await page(v, look), theme = await p.evaluate(() => matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night')
        assert.equal(await p.getAttribute('html', 'data-persona'), colour, JSON.stringify(look)); if (mode === 'browser') assert.equal(await p.getAttribute('html', 'data-theme'), theme); await p.close()
    }
    const p = await page(v, { colour: 'teal', letters: '<b>x</b>' }); await p.evaluate(() => { const s = document.createElement('span'); s.setAttribute('data-persona-letters', ''); document.body.append(s); dispatchEvent(new StorageEvent('storage')) })
    assert.equal(await p.textContent('[data-persona-letters]'), '', 'letters that are not one or two letters are left out'); await p.close()
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('when the persona of a tab goes, the page takes the look of the browser again, also its light or dark', async () => {
    const v = await M.visitor({ colorScheme: 'light' }), p = await page(v, { colour: 'blue', mode: 'night', letters: 'MO' }, { at: '/' })
    assert.equal(await p.getAttribute('html', 'data-theme'), 'night', 'the persona\'s')
    await p.evaluate(() => { sessionStorage.setItem('send.sgit.ai.acct.out', '1'); sessionStorage.removeItem('send.sgit.ai.acct.chosen'); dispatchEvent(new StorageEvent('storage')) })
    assert.equal(await p.getAttribute('html', 'data-persona'), null); assert.equal(await p.getAttribute('html', 'data-theme'), 'day', 'the browser\'s again')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('the icon of the tab is the colour of the persona, one file of this site for each colour, with no letters; without a persona it is the usual one', async () => {
    const v = await M.visitor(), p = await page(v, { colour: 'rose', letters: 'MO', tab: 'MO' }, { at: '/' })
    assert.equal(await p.getAttribute('link[rel="icon"]', 'href'), '/assets/persona/icon-rose.svg'); assert.equal((await p.request.get(new URL('/assets/persona/icon-rose.svg', p.url()).href)).status(), 200)
    assert.doesNotMatch(await (await p.request.get(new URL('/assets/persona/icon-rose.svg', p.url()).href)).text(), /MO/)
    await p.evaluate(() => { sessionStorage.setItem('send.sgit.ai.acct.out', '1'); sessionStorage.removeItem('send.sgit.ai.acct.chosen'); dispatchEvent(new StorageEvent('storage')) })
    assert.equal(await p.getAttribute('link[rel="icon"]', 'href'), '/assets/icon.svg'); assert.deepEqual(v.faults, []); await v.context.close()
})

test('two tabs, two personas, two colours at once; a persona of one tab keeps its look in the tab', async () => {
    const v = await M.visitor(), a = await page(v, { colour: 'violet', mode: 'day', letters: 'MO' }, { at: '/' }), b = await page(v, { colour: 'green', mode: 'night', letters: 'MW' }, { tab: true, at: '/' })
    assert.equal(await b.getAttribute('html', 'data-persona'), 'green'); assert.equal(await a.getAttribute('html', 'data-persona'), 'violet', 'the other tab stays as it is')
    await a.reload(); await a.waitForLoadState('domcontentloaded'); assert.equal(await a.getAttribute('html', 'data-persona'), 'violet')
    assert.equal(await b.evaluate(() => localStorage.getItem('send.sgit.ai.acct.TabMadeUp_2/look')), null)
    assert.deepEqual(v.faults, []); await v.context.close()
})
