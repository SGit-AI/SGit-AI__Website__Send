/* test_switch.mjs: changing the persona of a tab from the chip in the bar (Issues__Send #665), on the real pages, with personas that the page makes.
 * The chip is the name in the bar: nav.js and site.css.
 *   node --test tests/test_switch.mjs   (see browser.mjs) */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'

const { WAIT, go } = M
before(M.start); after(M.end)

/** A new persona in this tab, made on /login/. Gives its id. */
async function persona(page) {
    await go(page, '/login/'); await page.waitForSelector('#sign-out, #start, #welcome-back', { timeout: WAIT }); if (await page.locator('#sign-out').count()) { await page.click('#sign-out'); await page.waitForSelector('#start', { timeout: WAIT }) }
    if (!await page.locator('#welcome-back').count()) await page.click('#start'); await page.waitForSelector('#mine, #bring-in', { timeout: WAIT }); if (await page.locator('#bring-in').count()) { await page.click('#bring-in'); await page.waitForSelector('#mine', { timeout: WAIT }) }          // with an access key from before: brought in, so that a file can go
    return page.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.chosen'))
}
/** The press on the name in the bar, as a person does it. */
async function chip(page) { await page.click('nav.site .sign'); await page.waitForSelector('dialog .persona-one', { timeout: WAIT }) }
const colour = page => page.getAttribute('html', 'data-persona')

test('the menu lists the personas of this browser at the press, this one first and marked; one press changes this tab, on the same page, and the other tab stays', async () => {
    const v = await M.visitor(), page = await v.context.newPage(), a = await persona(page), b = await persona(page)
    await go(page, '/'); const before = await colour(page); await chip(page)
    assert.deepEqual(await page.locator('dialog .persona-one').evaluateAll(l => l.map(x => [x.dataset.personaId, x.getAttribute('aria-current')])), [[b, 'true'], [a, null]])
    const other = await v.context.newPage(); await go(other, '/'); assert.equal(await other.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.chosen')), b)
    await Promise.all([page.waitForEvent('load'), page.click(`dialog [data-persona-id="${a}"]`)])
    assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.chosen')), a); assert.equal(new URL(page.url()).pathname, '/'); assert.notEqual(await colour(page), before, 'its own colour')
    await other.reload(); assert.equal(await other.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.chosen')), b, 'the other tab is who it was')
    assert.equal(await page.locator('dialog').count(), 0); assert.doesNotMatch(await page.content(), new RegExp(b), 'nothing of the list stays in the page')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('open in a new tab: the new tab begins with that persona, this one stays, and there is no id in the address', async () => {
    const v = await M.visitor(), page = await v.context.newPage(), a = await persona(page), b = await persona(page); await go(page, '/open/?made=up#made-up-key-not-real'); await chip(page)
    const [tab] = await Promise.all([v.context.waitForEvent('page'), page.click(`dialog li:has([data-persona-id="${a}"]) .persona-tab`)]); await tab.waitForLoadState('domcontentloaded')
    assert.equal(new URL(tab.url()).pathname, '/open/'); assert.equal(new URL(tab.url()).search, ''); assert.equal(new URL(tab.url()).hash, '', 'no key from the address goes along (security)'); assert.equal(await tab.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.chosen') ?? localStorage.getItem('send.sgit.ai.acct.here')), a)
    assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.chosen')), b, 'this tab stays')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('something half done: the menu asks first, and "Stay as I am" changes nothing', async () => {
    const v = await M.visitor(), page = await v.context.newPage(), a = await persona(page), b = await persona(page); await go(page, '/')
    await page.evaluate(() => { globalThis.sendHalf = () => 'A file is chosen, and not sent.' }); await chip(page)
    await page.click(`dialog [data-persona-id="${a}"]`); await page.waitForSelector('#persona-stay', { timeout: WAIT }); assert.match(await page.innerText('dialog'), /A file is chosen, and not sent\./)
    await page.click('#persona-stay'); assert.equal(await page.locator('dialog').count(), 0); assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.acct.chosen')), b)
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('/send/ with a file chosen says so to the menu; after the file is sent, nothing is half done', async () => {
    const v = await M.visitor({ token: true }), page = await v.context.newPage(); await persona(page)
    await M.toSend(page); assert.equal(await page.evaluate(() => globalThis.sendHalf()), '')
    await page.setInputFiles('#file', { name: 'made-up note.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); assert.equal(await page.evaluate(() => globalThis.sendHalf()), 'A file is chosen, and not sent yet.')
    await page.click('#go'); await page.waitForSelector('#sent-note', { timeout: WAIT }); assert.equal(await page.evaluate(() => globalThis.sendHalf()), '')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a new persona goes to the ways in, also with a persona in this tab; signing out of a persona of one tab asks first, because it ends', async () => {
    const v = await M.visitor(), page = await v.context.newPage(); await persona(page); await go(page, '/'); await chip(page)
    await Promise.all([page.waitForURL(/\/login\/$/), page.click('#persona-fresh')]); await page.waitForSelector('#start', { timeout: WAIT }); assert.equal(new URL(page.url()).search, '')
    await go(page, '/'); await chip(page); await Promise.all([page.waitForURL(/\/login\/$/), page.click('#persona-file')]); await page.waitForSelector('details[open][id="from-file"]', { timeout: WAIT })          // and from a file: that way is open
    await page.click('#how-long summary'); await page.check('input[name=ends][value=tab]'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
    await go(page, '/'); v.accept = false; await chip(page); await page.click('#persona-out')
    assert.match(v.asked, /ends this tab's persona and its key/); assert.ok(await page.evaluate(() => !!sessionStorage.getItem('send.sgit.ai.acct.tab')), 'still there after No')
    assert.deepEqual(v.faults, []); await v.context.close()
})

/** What the bar shows: the colour of its letters, the letters, whether the name can be seen, and how it is read out. */
const shown = page => page.locator('nav.site .sign').evaluate(a => { const c = getComputedStyle(a, '::before'), probe = document.createElement('i'); probe.style.color = `var(--sg-persona-${document.documentElement.dataset.persona})`; document.body.append(probe); const want = getComputedStyle(probe).color; probe.remove(); return { right: c.backgroundColor === want, letters: c.content.replaceAll('"', ''), name: a.querySelector('span')?.offsetWidth ? a.innerText.trim() : '', says: a.getAttribute('aria-label'), role: a.getAttribute('role') } })
test('the name in the bar: its colour and letters on every page, letters alone on a phone, one menu from the mouse and the keyboard, and nothing of it is loaded before', async () => {
    const v = await M.visitor(), page = await v.context.newPage(); await persona(page); await page.click('#rename'); await page.fill('#identity-name', 'Quiet Heron'); await page.click('#save-name'); await page.waitForFunction(() => document.querySelector('nav.site .sign').dataset.letters === 'QH', null, { timeout: WAIT })          // the bar follows at once
    for (const at of ['/', '/keys/', '/secret/']) {
        await go(page, at); assert.deepEqual(await shown(page), { right: true, letters: 'QH', name: 'You', says: 'You: Quiet Heron', role: 'button' }, at)
        assert.deepEqual(await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => /persona(-switch|-menu|\.css)/.test(n))), [], `${at}: before the press`)
        await page.focus('nav.site .sign'); await page.keyboard.press(at === '/' ? 'Space' : 'Enter'); await page.waitForSelector('dialog .persona-one', { timeout: WAIT }); assert.equal(await page.locator('dialog').evaluate(d => getComputedStyle(d).padding), '0px', `${at}: with its CSS`); assert.equal(await page.getAttribute('nav.site .sign', 'aria-expanded'), 'true')
        await page.keyboard.press('Escape'); await page.waitForSelector('dialog', { state: 'detached' }); assert.equal(await page.getAttribute('nav.site .sign', 'aria-expanded'), 'false'); assert.ok(await page.evaluate(() => document.activeElement.matches('nav.site .sign')), 'the keyboard is back on it')
    }
    await go(page, '/keys/'); await page.evaluate(() => { const a = document.querySelector('nav.site .sign'); a.click(); a.click() }); await page.waitForSelector('dialog .persona-one', { timeout: WAIT }); await page.waitForTimeout(150); assert.equal(await page.locator('dialog').count(), 1, 'two quick presses, one menu'); await page.keyboard.press('Escape')
    for (const width of [320, 390]) { await page.setViewportSize({ width, height: 800 }); await go(page, '/'); assert.deepEqual(await shown(page), { right: true, letters: 'QH', name: 'You', says: 'You: Quiet Heron', role: 'button' }, `${width}`); const box = await page.locator('nav.site .sign').boundingBox(); assert.ok(box.width >= 44 && box.height >= 44 && box.x + box.width <= width, 'a finger can press it') }
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('nobody in this tab: the same word, and the same menu (#1331); and when the menu does not load, it is the link to the user area', async () => {
    const v = await M.visitor(), page = await v.context.newPage(); await go(page, '/keys/')
    assert.deepEqual(await page.locator('nav.site .sign').evaluate(a => [a.innerText, a.getAttribute('href'), a.getAttribute('role'), a.hasAttribute('data-letters'), a.getAttribute('aria-label')]), ['You', '/login/', 'button', false, null])
    await page.click('nav.site .sign'); await page.waitForSelector('#persona-none', { timeout: WAIT }); assert.equal(await page.locator('.ni-you > .sub').isVisible(), false, 'one menu, and not two'); await page.click('#persona-views'); await page.click('dialog [data-theme-pick=night]'); assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.theme, document.querySelector('dialog [data-theme-pick=night]').ariaPressed]), ['night', 'true']); await page.click('#persona-first'); assert.equal(await page.evaluate(() => document.activeElement.id), 'persona-views')
    await Promise.all([page.waitForURL(/\/login\/$/), page.click('#persona-none')])
    await persona(page); await go(page, '/keys/'); await page.route(/persona-switch\.mjs/, r => r.abort()); await Promise.all([page.waitForURL(/\/login\/$/), page.click('nav.site .sign')])
    await Promise.all([page.waitForEvent('load'), page.click('#sign-out')]); await page.waitForSelector('#start', { timeout: WAIT }); assert.deepEqual(await page.locator('nav.site .sign').evaluate(a => [a.innerText, a.hasAttribute('data-letters')]), ['You', false]); await v.context.close()
})

test('the menu says an amount only when the top does: while it is not known, and with the amount for a browser without JavaScript still in the page, there is none (#82)', async () => {
    const v = await M.visitor(), page = await v.context.newPage(); await go(page, '/learn/')
    for (const [unknown, amount, says] of [[true, '£5.00', 'What you used'], [false, '£4.83', /What you used\s+Left: £4\.83/]]) { await page.evaluate(([unknown, amount]) => { const none = document.createElement('noscript'); none.textContent = amount; document.querySelector('a.cr').replaceChildren(unknown ? none : amount) }, [unknown, amount]); await page.click('nav.site .sign'); await page.waitForSelector('#persona-used', { timeout: WAIT }); const t = (await page.innerText('#persona-used')).trim(); typeof says === 'string' ? assert.equal(t, says) : assert.match(t, says); await page.keyboard.press('Escape') }
    assert.deepEqual(v.faults, []); await v.context.close()
})
