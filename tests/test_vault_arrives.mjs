/* test_vault_arrives.mjs: who got a vault and presses "Open in Vaults" finds that vault there, and may keep it (Issues__Send #1046, 9).
 *   node --test tests/test_vault_arrives.mjs          the settings are those of browser.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, api, origin, start, end, visitor, go, look, noFault } from './browser.mjs'
import { pt } from './lang.mjs'

let read, full; const AT = 'send.sgit.ai.vault-to-open', none = 'No vaults on this device yet'
before(async () => {
    await start(); const v = await visitor({ token: true }), p = v.page; await go(p, '/vaults/'); await p.fill('#new-name', 'Garden'); await p.click('#create'); await p.waitForSelector('#vault-box .link a', { timeout: WAIT }); await p.setInputFiles('#add-files', { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await p.click('#add'); await p.waitForFunction(() => document.querySelector('#files')?.textContent.includes('plan.txt'), null, { timeout: WAIT })
    read = new URL(await p.$eval('#vault-box .link a', a => a.href)).hash.slice(1); full = await p.evaluate(() => Object.values(localStorage).map(x => /sgit_private_vault_[^"\\]+/.exec(x)?.[0]).find(Boolean)); assert.ok(read && full); await v.context.close()
}); after(end)
const arrive = async (key, more = {}, lang = '') => { const v = await visitor(more), p = v.page; await go(p, `/open/${lang && '?lang=' + lang}#${key}`); if (!await p.locator('#in-vaults').count()) await p.click('#get', { timeout: WAIT }).catch(() => {}); await p.waitForSelector('#in-vaults', { timeout: WAIT }); return v }, there = p => p.waitForFunction(() => document.querySelector('#vault-box #files')?.textContent.includes('plan.txt'), null, { timeout: WAIT }), stored = p => p.evaluate(at => sessionStorage.getItem(at), AT), all = p => p.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))

test('a read key: the vault is open there, kept nowhere, and kept after one press', async () => {
    const v = await arrive(read), p = v.page, asked = []; p.on('request', r => asked.push(r.url())); await p.click('#in-vaults'); await there(p); assert.equal(new URL(p.url()).pathname + new URL(p.url()).hash, '/vaults/'); assert.ok(!asked.some(u => u.includes(read.slice(-40)) || u.includes('sgit_public_read')), 'the key is in no address')
    assert.ok(!(await p.innerText('#vault-list')).includes(none)); assert.match(await p.innerText('#vault-list'), /Garden.*not in your keys yet/s); assert.ok(!(await all(p)).includes(read), 'kept nowhere yet'); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H2'); await noFault(p, 'a vault that arrived')
    await p.click('#keep'); await p.waitForSelector('#guest [role=status]'); assert.match(await p.innerText('#vault-list'), /Garden/); assert.equal(await p.getByRole('button', { name: 'Open to read only: Garden (read)' }).count(), 1); await p.reload(); await p.waitForSelector('#vault-list button', { timeout: WAIT }); assert.equal(await p.locator('#guest').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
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
test('in Portuguese', async () => { const v = await arrive(read, { locale: 'pt-PT' }, 'pt'), p = v.page; await p.click('#in-vaults'); await there(p); assert.match(p.url(), /\/pt\/vaults\//); assert.ok((await p.innerText('#guest')).includes(pt('Keep in my keys'))); assert.ok((await p.innerText('#vault-list')).includes(pt('Open below, and not in your keys yet.'))); await p.click('#keep'); await p.getByText(pt('Kept. It stands in the list above now.')).waitFor(); await v.context.close() })
for (const [lang, at] of [['', '/vaults/'], ['pt', '/pt/vaults/']]) test(`a vault that is open is no wider than a phone of 320: ${at}`, async () => {
    const v = await arrive(read, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, ...lang && { locale: 'pt-PT' } }, lang), p = v.page; await p.click('#in-vaults'); await there(p); assert.equal(new URL(p.url()).pathname, at); await p.waitForSelector('#vault-box .link a', { timeout: WAIT }); await look(p, `vaults-open-320${lang}`); assert.deepEqual(v.faults, []); await v.context.close()
})
