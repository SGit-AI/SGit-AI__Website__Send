/* test_vault_arrives.mjs: who got a vault and presses "Open in Vaults" finds that vault there, and may keep it (Issues__Send #1046, 9).
 *   node --test tests/test_vault_arrives.mjs          the settings are those of browser.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, api, origin, start, end, visitor, go, look, noFault } from './browser.mjs'
import { pt } from './lang.mjs'

let read, full; const AT = 'send.sgit.ai.vault-to-open', none = 'No vaults on this device yet'
before(async () => {
    await start(); const v = await visitor({ token: true }), p = v.page; await go(p, '/vaults/'); await p.fill('#new-name', 'Garden'); await p.click('#create'); await p.waitForSelector('#vault-box .link a', { state: 'attached', timeout: WAIT }); await p.setInputFiles('#add-files', { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await p.click('#add'); await p.waitForFunction(() => document.querySelector('#files')?.textContent.includes('plan.txt'), null, { timeout: WAIT })
    read = new URL(await p.$eval('#vault-box .link a', a => a.href)).hash.slice(1); full = await p.evaluate(() => Object.values(localStorage).map(x => /sgit_private_vault_[^"\\]+/.exec(x)?.[0]).find(Boolean)); assert.ok(read && full); await v.context.close()
}); after(end)
const arrive = async (key, more = {}, lang = '') => { const v = await visitor(more), p = v.page; await go(p, `/open/${lang && '?lang=' + lang}#${key}`); if (!await p.locator('#in-vaults').count()) await p.click('#get', { timeout: WAIT }).catch(() => {}); await p.waitForSelector('#in-vaults', { timeout: WAIT }); return v }, there = p => p.waitForFunction(() => document.querySelector('#vault-box #files')?.textContent.includes('plan.txt'), null, { timeout: WAIT }), stored = p => p.evaluate(at => sessionStorage.getItem(at), AT), all = p => p.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))

test('a read key: the vault is open there, kept nowhere, and kept after one press', async () => {
    const v = await arrive(read), p = v.page, asked = []; p.on('request', r => asked.push(r.url())); await p.click('#in-vaults'); await there(p); assert.equal(new URL(p.url()).pathname + new URL(p.url()).hash, '/vaults/'); assert.ok(!asked.some(u => u.includes(read.slice(-40)) || u.includes('sgit_public_read')), 'the key is in no address')
    assert.ok(!(await p.innerText('#vault-list')).includes(none)); assert.match(await p.innerText('#vault-list'), /Garden.*not in your keys yet/s); assert.ok(!(await all(p)).includes(read), 'kept nowhere yet'); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H2'); await noFault(p, 'a vault that arrived')
    await p.click('#keep'); await p.waitForSelector('#guest [role=status]'); assert.match(await p.innerText('#vault-list'), /Garden/); assert.equal(await p.getByRole('button', { name: 'Open to read only: Garden (read)' }).count(), 1); await p.reload(); await p.waitForSelector('#vault-list button', { timeout: WAIT }); assert.equal(await p.locator('#guest').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
})
test('the key to read is out of sight until somebody asks for it: no link, no QR code and no command, and the words of the page are plain (#1324)', async () => {
    for (const lang of ['', 'pt']) {
        const v = await arrive(read, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...lang && { locale: 'pt-PT' } }, lang), p = v.page, w = t => lang ? pt(t) : t; await p.click('#in-vaults'); await there(p); const short = read.split('_').pop().slice(0, 20)
        const box = () => p.innerText('#vault-box'); assert.ok(!(await box()).includes(short), 'not in sight'); assert.ok(await p.isHidden('#show-read .link a')); assert.ok(await p.isHidden('#show-read svg, #show-read img, #show-read canvas'))
        assert.equal(await p.getByRole('button', { name: w('Save the file') + ': /plan.txt' }).count(), 1); assert.doesNotMatch(await p.innerText('main'), /commit|compare-and-swap|read key|git clone/i)
        await p.getByText(w('Show it'), { exact: true }).click(); assert.ok((await box()).includes(short), 'now it is'); assert.ok(await p.isVisible('#show-read .link a')); await noFault(p, 'the key to read, shown')
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no wider than the phone'); await v.context.close()
    }
})
test('not kept: a reload shows the list as before, and nothing is left', async () => { const v = await arrive(read), p = v.page; await p.click('#in-vaults'); await there(p); await p.reload(); await p.getByText(none).waitFor({ timeout: WAIT }); assert.equal(await stored(p), null); assert.ok(!(await all(p)).includes(read)); await v.context.close() })
test('kept before: it opens at once, with no offer', async () => { const v = await arrive(read), p = v.page; await p.click('#keep'); await p.click('#in-vaults'); await there(p); assert.equal(await p.locator('#guest').count(), 0); assert.equal(await p.locator('#vault-list li').count(), 1); await v.context.close() })
test('a vault key: open to read and write, and the key itself is on no part of the page', async () => { const v = await arrive(full), p = v.page; await p.click('#in-vaults'); await there(p); assert.ok(await p.isVisible('#add')); assert.ok(!(await p.content()).includes('sgit_private_vault_')); await p.click('#keep'); assert.equal(await p.getByRole('button', { name: 'Open to read and write: Garden' }).count(), 1); await v.context.close() })
/** Waits until a tab that a person opened says this. Two faults of Playwright 1.63 on a busy machine, and none of the page, made this red now and then (at GitHub on 31 December 2026; 7 of 30 here under load):
 *  it never hears of such a tab, while it stands there, drawn: so the browser is asked, and not Playwright. And while a route is set it holds every request of the tab, and now and then forgets the first one, for ever: so the routes go before the press.
 *  Nothing can leave then either: the browser has no network (NOWHERE in chromium.mjs). */
async function inTab(browser, at, words) {
    const b = await browser.newBrowserCDPSession(); let last = 'no such tab'
    try { for (const end = Date.now() + WAIT; Date.now() < end; await new Promise(ok => setTimeout(ok, 100))) {
        const tab = (await b.send('Target.getTargets')).targetInfos.find(t => t.type === 'page' && t.url === origin + at); if (!tab) continue
        const { sessionId } = await b.send('Target.attachToTarget', { targetId: tab.targetId }), heard = new Promise(ok => { const on = e => { if (e.sessionId === sessionId) { b.off('Target.receivedMessageFromTarget', on); ok(JSON.parse(e.message).result?.result?.value ?? '') } }; b.on('Target.receivedMessageFromTarget', on); setTimeout(ok, 5000, '') })
        await b.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'document.body?.innerText' } }) }); last = await heard; await b.send('Target.detachFromTarget', { sessionId }).catch(() => {}); if (last.includes(words)) return
    } } finally { await b.detach().catch(() => {}) }
    assert.fail(`no tab at ${at} says "${words}". The last look: ${last.slice(0, 300)}`)
}
test('a new tab, and something else in that place: the list, and no fault', async () => {
    const w = await arrive(read); await w.context.unrouteAll({ behavior: 'wait' }); await w.page.click('#in-vaults', { modifiers: ['ControlOrMeta'] }); await inTab(w.context.browser(), '/vaults/', none); assert.equal(await stored(w.page), null); assert.deepEqual(w.faults, []); await w.context.close()
    const v = await arrive(read), p = v.page
    for (const x of ['no JSON', 'null', '{}', '{"kind":"vault-key","value":5,"label":"<b>x</b>"}', JSON.stringify({ kind: 'read-key', value: read, label: 'x', vaultId: 'y', endpoint: 'https://example.org' })]) { await p.evaluate(([a, x]) => sessionStorage.setItem(a, x), [AT, x]); await go(p, '/vaults/'); await p.getByText(none).waitFor({ timeout: WAIT }); assert.equal(await stored(p), null); assert.equal(await p.locator('#vault-box').innerText(), '') } assert.deepEqual(v.faults, []); await v.context.close()
})
/** One part of the code of the vaults that never comes, or that fails once (Issues__Send #1291). It is so until on is false. */
const hinders = async (v, how) => { const at = { on: true }; await v.context.route(u => /\/vendor\/sg-vault\//.test(u.pathname), r => !at.on ? r.fallback() : how === 'fails' ? r.abort() : undefined); return at }
const SLOW = 'This takes longer than usual. The connection may be slow or gone. You can wait, or load the page again.', GONE = 'A part of this page did not arrive. Load the page again. If that does not help, the file is missing, or it is not the released file, and then your browser is right to refuse it.', LOAD = 'Load the page again', said = (p, text) => p.locator('#progress').filter({ hasText: text }).waitFor({ timeout: WAIT })
for (const how of ['never comes', 'fails']) for (const lang of ['', 'pt']) test(`a part of the code ${how}${lang && ', in Portuguese'}: the page says so, and one press opens the vault after all; the key is in the tab for that load only`, async () => {
    const t = x => lang ? pt(x) : x, v = await arrive(read, lang ? { locale: 'pt-PT' } : {}, lang), p = v.page, at = await hinders(v, how); await p.click('#in-vaults'); await said(p, t(how === 'fails' ? GONE : SLOW)); assert.ok(!(await p.innerText('main')).includes('/vendor/'), 'no address of a file'); assert.equal(await stored(p), null)
    at.on = false; await p.getByRole('button', { name: t(LOAD), exact: true }).click(); await there(p); assert.equal(await stored(p), null); assert.ok(!(await all(p)).includes(read)); assert.equal(await p.locator('#load-again button').count(), 0); assert.ok(await p.isVisible('#keep')); await v.context.close()
})
test('a part of the code comes late: the vault opens by itself, and the words and the button go', async () => {
    const v = await arrive(read), p = v.page; let go_; const wait = new Promise(ok => { go_ = ok }); await v.context.route(u => /sg-send-crypto\.js$/.test(u.pathname), async r => { await wait; await r.fallback() }); await p.click('#in-vaults'); await said(p, SLOW); go_(); await there(p); assert.equal(await p.innerText('#progress'), ''); assert.equal(await p.locator('#load-again button').count(), 0); await v.context.close()
})
test('a vault key can write, so it never goes back into the tab: no button, and the page says what to do', async () => {
    const v = await arrive(full), p = v.page; await hinders(v, 'fails'); await p.click('#in-vaults'); await said(p, GONE); await p.getByText('A new load of this page does not keep the key of this vault.').waitFor({ timeout: WAIT }); assert.equal(await p.locator('#load-again button').count(), 0); assert.ok(!(await all(p)).includes(full)); await v.context.close()
})
test('a reload by the browser before the vault is open: nothing was put back, and the page says what to do, once', async () => {
    const v = await arrive(read), p = v.page, at = await hinders(v, 'fails'), text = 'The vault that was opening here is gone'; await p.click('#in-vaults'); await said(p, GONE); assert.ok(!JSON.stringify(await p.evaluate(() => history.state)).includes('sgit')); at.on = false; await p.reload(); await said(p, text); assert.ok(!(await all(p)).includes(read)); await p.reload(); await p.getByText(none).waitFor({ timeout: WAIT }); assert.ok(!(await p.innerText('main')).includes(text)); await v.context.close()
})
test('the server gives no answer: one press tries again, and the vault opens', async () => {
    const v = await arrive(read), p = v.page; let off = true; await v.context.route(u => /\/api\/vault\//.test(u.pathname), r => off ? r.abort() : r.fallback()); await p.click('#in-vaults'); await said(p, 'The server could not be reached.'); off = false; await p.getByRole('button', { name: 'Try again', exact: true }).click(); await there(p); await v.context.close()
})
test('/open/ says it too, and the link is still there', async () => {
    for (const [how, text] of [['never comes', 'This takes longer than usual. The connection may be slow or gone. You can wait, or load the page again and open the vault once more.'], ['fails', GONE]]) { const v = await visitor(), p = v.page; const at = await hinders(v, how); await go(p, `/open/#${read}`); await p.click('#get', { timeout: WAIT }); await p.getByText(text).waitFor({ timeout: WAIT }); at.on = false; await p.reload(); await p.click('#get', { timeout: WAIT }); await p.waitForSelector('#in-vaults', { timeout: WAIT }); await v.context.close() }
})
test('in Portuguese', async () => { const v = await arrive(read, { locale: 'pt-PT' }, 'pt'), p = v.page; await p.click('#in-vaults'); await there(p); assert.match(p.url(), /\/pt\/vaults\//); assert.ok((await p.innerText('#guest')).includes(pt('Keep in my keys'))); assert.ok((await p.innerText('#vault-list')).includes(pt('Open below, and not in your keys yet.'))); await p.click('#keep'); await p.getByText(pt('Kept. It stands in the list above now.')).waitFor(); await v.context.close() })
for (const [lang, at] of [['', '/vaults/'], ['pt', '/pt/vaults/']]) test(`a vault that is open is no wider than a phone of 320: ${at}`, async () => {
    const v = await arrive(read, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, ...lang && { locale: 'pt-PT' } }, lang), p = v.page; await p.click('#in-vaults'); await there(p); assert.equal(new URL(p.url()).pathname, at); await p.waitForSelector('#vault-box .link a', { state: 'attached', timeout: WAIT }); await look(p, `vaults-open-320${lang}`); assert.deepEqual(v.faults, []); await v.context.close()
})
