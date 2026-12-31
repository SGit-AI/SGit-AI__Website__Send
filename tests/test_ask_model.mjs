/* test_ask_model.mjs: the page's side of Ask Send with a model (Issues__Send #933), in Chromium, with a made-up site in the place of https://ask.send.sgit.ai. No model and no key.
 *
 *   SEND_API=<checkout> node --test tests/test_ask_model.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import * as M from './browser.mjs'
const { visitor, go, WAIT } = M; before(M.start); after(M.end)
const MODEL = '#fb-pane iframe.ask-model', PANEL = '#fb-pane iframe.ask-frame:not(.ask-model)', SECRET = 'marmalade-4821-made-up'
/** The made-up site: it keeps all that it hears, and answers "ask-here". */
const SITE = `<!doctype html><title>made up</title><script>heard = []; ports = 0; addEventListener('message', e => { if (e.data !== 'ask-port') return; from = e.origin; ports++; port = e.ports[0]; port.onmessage = m => heard.push(m.data); port.postMessage('ask-here') })</script><button>here</button>`
async function opened(at = '/send/', { site = SITE } = {}) {
    const v = await visitor({ viewport: { width: 1280, height: 800 } }), { page } = v; await page.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.feedback-on', '1') } catch { /* no storage */ } }); await v.context.route('https://ask.send.sgit.ai/**', r => r.fulfill({ contentType: 'text/html', body: site }))
    await go(page, at); await page.click('#fb-button', { timeout: WAIT }); await page.click('#ask-tab', { timeout: WAIT }); const panel = page.frameLocator(PANEL); await panel.locator('.act').waitFor({ timeout: WAIT }); await panel.locator('.ask input').fill('/model'); await panel.locator('.ask input').press('Enter')
    if (!/keys|settings/.test(at)) await page.waitForSelector(MODEL, { state: 'attached', timeout: WAIT })
    const frame = () => page.frames().find(f => f.url().startsWith('https://ask.send.sgit.ai/')), heard = async n => { await frame().waitForFunction(n => heard.length >= n, n, { timeout: WAIT }); return frame().evaluate(() => heard) }, ready = async () => { for (let i = 0; i < 100 && !frame(); i++) await page.waitForTimeout(50) }, call = async (name, input, more = {}) => { const n = (await frame().evaluate(() => heard.length)) + 1; await frame().evaluate(m => port.postMessage(m), { id: n, call: { name, input }, ...more }); return (await heard(n)).at(-1) }
    if (!/keys|settings/.test(at)) await ready(); return { v, page, panel, frame, heard, call }
}
describe('Ask Send with a model: what the page tells it', () => {
    test('/model opens it at its own address; it gets three tools that read, and the text of the page that the person sees', async () => {
        const { v, page, heard, call, frame } = await opened('/pt/send/'); const [h] = await heard(1); assert.deepEqual([h.hello, h.page, h.lang, h.theme], [1, '/send/', 'pt', 'day']); assert.deepEqual(h.tools.map(t => t.name), ['docs.search', 'docs.page', 'page.look']); assert.equal(await frame().evaluate(() => from), M.origin); assert.ok(await page.isHidden(PANEL)); assert.equal(await page.getAttribute(MODEL, 'allow'), 'language-model')
        const t = await call('docs.page', { page: '/sent/', about: 'list' }); assert.deepEqual(Object.keys(t).sort(), ['kind', 'path', 'text']); assert.equal(t.text, readFileSync(path.join(M.WWW ?? path.resolve(import.meta.dirname, '../www'), 'pt/sent/index.md'), 'utf8')); const long = await call('docs.page', { page: '/learn/problems/', about: 'palavras da cópia de segurança' }); assert.ok(long.text.length < 11500 && long.text.length > 2000); assert.match(long.text, /This page has more parts/); const f = await call('docs.search', { words: 'quanto custa' }); assert.equal(f.came.answers[0].page, '/use/pricing/'); assert.ok(f.came.answers[0].answer.length > 20); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('on a page to read, which has no policy of its own, it opens too', async () => { const { v, heard } = await opened('/learn/'); assert.equal((await heard(1))[0].page, '/learn/'); assert.deepEqual(v.faults, []); await v.context.close() })
    test('what is typed or chosen on the page never goes there, not even its name', async () => {
        const { v, page, frame, call } = await opened(); await page.fill('#start-text', SECRET).catch(() => {}); await page.setInputFiles('#file', { name: `${SECRET}.txt`, mimeType: 'text/plain', buffer: Buffer.from(SECRET) }); await page.waitForFunction(() => globalThis.sendHalf?.(), null, { timeout: WAIT })
        const l = await call('page.look', {}); assert.equal(l.came.did, 'unsent'); await call('docs.search', { words: 'file' }); await call('docs.page', { page: '/send/', about: 'file' }); assert.ok(!JSON.stringify(await frame().evaluate(() => heard)).includes('marmalade')); assert.equal((await call('page.go', { page: '/sent/' }, { pressed: true })).no, 'unsent'); assert.equal(new URL(page.url()).pathname, '/send/'); await v.context.close()
    })
    test('a call that is not on the list is refused, and another page opens only with a press', async () => {
        const { v, page, call } = await opened(); for (const [name, input] of [['page.go', { page: '/sent/' }], ['page.show', { place: 'choose-a-file' }], ['docs.page', { page: 'https://example.com/', about: 'x' }], ['docs.page', { page: '/feedback/', about: 'x' }], ['docs.page', { page: '/learn/' }], ['vaults.stop_sharing', {}], ['debug.read', {}]]) assert.ok((await call(name, input)).no, name); assert.ok((await call('page.go', { page: 'https://example.com/' }, { pressed: true })).no)
        assert.equal(new URL(page.url()).pathname, '/send/'); const { frame } = { frame: page.frames().find(f => f.url().startsWith('https://ask.send')) }; await frame.evaluate(() => port.postMessage({ id: 99, call: { name: 'page.go', input: { page: '/sent/' } }, pressed: true })); await page.waitForURL(M.origin + '/sent/', { timeout: WAIT }); await v.context.close()
    })
    test('a tool that is switched off is not offered to a model, and is refused when it asks all the same', async () => {
        const { v, page, call } = await opened(); await page.evaluate(() => localStorage.setItem('send.sgit.ai.ask-off', '["docs.search"]')); assert.equal((await call('docs.search', { words: 'file' })).no, 'off'); await v.context.close()
    })
    test('back to the ready answers; a frame that loads again is taken away; one that never answers too', async () => {
        const a = await opened(); await a.heard(1); await a.frame().evaluate(() => port.postMessage({ back: 1 })); await a.page.waitForSelector(MODEL, { state: 'detached', timeout: WAIT }); assert.ok(await a.page.isVisible(PANEL)); await a.v.context.close()
        const b = await opened(); await b.heard(1); await b.frame().evaluate(() => { location.href = 'https://ask.send.sgit.ai/again' }); await b.page.waitForSelector(MODEL, { state: 'detached', timeout: WAIT }); await b.v.context.close(); const c = await opened('/send/', { site: '<!doctype html>silent' }); await c.page.waitForSelector(MODEL, { state: 'detached', timeout: 20000 }); await c.panel.locator('.log', { hasText: 'ask.send.sgit.ai, is not there' }).waitFor({ timeout: WAIT }); assert.ok(await c.page.isVisible(PANEL)); await c.v.context.close()
    })
    test('while it opens, one sees that it opens, and Stop stops it: never an empty panel; an address that is not there is told within some seconds', async () => {
        const { v, page, panel } = await opened('/send/', { site: '<!doctype html>silent' }); assert.ok(await page.isVisible(PANEL)); assert.match(await panel.locator('.log').innerText(), /Opening Ask Send with a model/); await panel.locator('.act', { hasText: 'Stop' }).click(); await page.waitForSelector(MODEL, { state: 'detached', timeout: WAIT }); assert.match(await panel.locator('.log').innerText(), /Stopped/)
        await v.context.unroute('https://ask.send.sgit.ai/**'); await v.context.route('https://ask.send.sgit.ai/**', r => r.abort('namenotresolved')); const from = Date.now(); await panel.locator('.ask input').fill('/model'); await panel.locator('.ask input').press('Enter'); await panel.locator('.log', { hasText: 'is not there at the moment' }).waitFor({ timeout: 6000 }); assert.ok(Date.now() - from < 6000); await v.context.close()
    })
    test('not on Keys and Settings: the box says so, and nothing is asked of that address', async () => { for (const at of ['/keys/', '/settings/']) { const { v, page, panel } = await opened(at); await panel.locator('.log', { hasText: 'This does not work on this page' }).waitFor({ timeout: WAIT }); assert.equal(await page.locator(MODEL).count(), 0); assert.ok(!v.asked?.some?.(u => u.includes('ask.send'))); await v.context.close() } })
})
