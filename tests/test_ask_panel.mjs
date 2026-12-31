/* test_ask_panel.mjs: the panel of Ask Send in the drawer (Issues__Send #933, #951, step 1), in Chromium: the sandboxed frame, who gets an answer from the page, the steps, and a phone.
 *
 *   SEND_API=<checkout> node --test tests/test_ask_panel.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as M from './browser.mjs'
const { visitor, go, look, WAIT } = M
before(M.start); after(M.end)

const PT = JSON.parse(readFileSync(new URL('../website/lang/pt/ask.json', import.meta.url), 'utf8'))          // so no test holds a word of a translation
const PANEL = '#fb-pane iframe.ask-frame', SECRET = 'marmalade-4821-made-up'
/** A browser where feedback is set up, with Ask Send open on a page. */
async function opened(path = '/send/', { width = 1280, height = 800, lang } = {}) {
    const v = await visitor({ viewport: { width, height } }), { page } = v; await page.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.feedback-on', '1') } catch { /* a frame with no storage */ } })
    await go(page, path); await page.click('#fb-button', { timeout: WAIT }); await page.click('#ask-tab', { timeout: WAIT }); const panel = page.frameLocator(PANEL); await panel.locator('.log').waitFor({ timeout: WAIT }); return { v, page, panel }
}
const press = (panel, name) => panel.getByRole('button', { name, exact: true }).click(), type = async (panel, text) => { await panel.locator('.ask input').fill(text); await panel.locator('.ask input').press('Enter') }
const settled = panel => panel.locator('.act', { hasText: /^(Search|Procurar)$/ }).waitFor({ timeout: WAIT }), last = panel => panel.locator('.log > .box').last()

describe('Ask Send in the drawer', () => {
    test('a question is answered with the words of our page, each step can be opened, and a press leads to the page with the answer beside it', async () => {
        const { v, page, panel } = await opened(); assert.equal(await panel.locator('.first .pick').count(), 4, 'three questions, and the way to a model')
        await press(panel, 'Where do I see what I sent?'); await settled(panel); assert.match(await last(panel).innerText(), /The list stays here\. It is on no other device/); await panel.locator('.steps summary').first().click()
        assert.match(await panel.locator('.steps details p').first().innerText(), /docs\.read \{ answer: "what-i-sent" \}[^]*The files that you sent from this browser/, 'the tool, what it was given, and what came back')
        await press(panel, 'Open What you sent'); await page.waitForURL(M.origin + '/sent/', { timeout: WAIT }); await panel.locator('.log').waitFor({ timeout: WAIT }); await settled(panel); assert.match(await panel.locator('.log').innerText(), /You are here now: What you sent[^]*The list stays here/)
        assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.ask-last')), null, 'told once'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('nothing is asked of any server for a question, and Messages is as it was when one goes back to it', async () => {
        const { v, page, panel } = await opened(), asked = []; await panel.locator('.act').waitFor(); page.on('request', r => asked.push(r.url())); await type(panel, 'a free account for google'); await settled(panel); await press(panel, 'What does it cost? Do I need an account?'); await settled(panel); assert.deepEqual(asked, [])
        await page.click('#fb-tab'); assert.ok(await page.isHidden(PANEL)); assert.ok(await page.isVisible('#fb-pane iframe:not(.ask-frame)')); await page.keyboard.press('ArrowRight'); assert.ok(await page.isVisible(PANEL)); assert.match(await panel.locator('.log').innerText(), /free\*, up to 20 MB/, 'what stood there is still there'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a typed tool runs, one that is off does not, and what no page says is told; a typed page opens by itself, with a way to it when something is unsent', async () => {
        const { v, page, panel } = await opened(); await type(panel, '/page.look'); await settled(panel); assert.match(await last(panel).innerText(), /Send\. Nothing was made on this page yet\. the box for a file, the box for a secret/)
        await panel.locator('.what summary').click(); await panel.locator('[data-tool="page.look"]').uncheck(); await page.waitForFunction(() => localStorage.getItem('send.sgit.ai.ask-off')?.includes('page.look')); await type(panel, '/page.look'); await settled(panel); assert.match(await last(panel).innerText(), /This is switched off/)
        await type(panel, '/files.read'); await settled(panel); assert.match(await last(panel).innerText(), /no such command/); await type(panel, 'giraffe'); await settled(panel); assert.match(await last(panel).innerText(), /No page of ours says this/)
        await type(panel, '/debug.read'); await settled(panel); assert.match(await last(panel).innerText(), /Timeline is not switched on/); await type(panel, '/page.go /sent/'); await page.waitForURL(M.origin + '/sent/', { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('each tool can be tried from its list: one that needs nothing runs, and one that needs something stands in the box with an example', async () => {
        const { v, page, panel } = await opened(); await panel.locator('.what summary').click(); const all = panel.locator('.tool'), n = await all.count(); assert.equal(n, 6); const attempt = name => all.filter({ has: page.locator(`code:text-is("/${name}")`) }).locator('.try').click(), box = panel.locator('.ask input')
        await attempt('look'); await settled(panel); assert.match(await last(panel).innerText(), /the box for a file/); await attempt('search'); assert.equal(await box.inputValue(), '/search photo'); assert.equal(await box.evaluate(b => b.value.slice(b.selectionStart, b.selectionEnd)), 'photo'); assert.ok(await panel.locator('.menu').isHidden())
        for (const [name, first] of [['answer', /price|what-i-sent/], ['show', /choose-a-file/], ['go', /Home/]]) { await attempt(name); assert.equal(await box.inputValue(), `/${name} `); assert.match(await panel.locator('.menu li').first().innerText(), first) }
        await box.pressSequentially('what you s'); assert.equal(await panel.locator('.menu li').count(), 1); await box.press('Enter'); await page.waitForURL(M.origin + '/sent/', { timeout: WAIT }); await panel.locator('.what summary').click(); await panel.locator('[data-tool="page.look"]').uncheck(); assert.ok(await panel.locator('.tool', { hasText: '/look' }).locator('.try').isDisabled().catch(() => false) || await page.waitForTimeout(300).then(() => panel.locator('.tool', { hasText: '/look' }).locator('.try').isDisabled())); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a "/" opens a list of the commands with what each one does; letters make it shorter, the arrows and Enter choose, Escape closes only the list', async () => {
        const { v, page, panel } = await opened(), box = panel.locator('.ask input'), row = panel.locator('.menu li'); await panel.locator('.all').click(); assert.equal(await box.inputValue(), '/'); assert.equal(await row.count(), 7); assert.match(await row.first().innerText(), /\/model\s+Ask a language model \(LLM\)/); assert.equal(await box.getAttribute('aria-expanded'), 'true')
        await box.press('ArrowDown'); assert.equal(await box.getAttribute('aria-activedescendant'), 'm1'); assert.equal(await panel.locator('#m1').getAttribute('aria-selected'), 'true'); await box.press('Escape'); assert.ok(await panel.locator('.menu').isHidden()); assert.ok(await page.isVisible('#fb-pane'), 'the panel stays')
        await box.fill('/lo'); assert.equal(await row.count(), 1); await box.press('Enter'); await settled(panel); assert.match(await last(panel).innerText(), /the box for a file/); assert.equal(await box.inputValue(), ''); await type(panel, '/help'); assert.equal(await row.count(), 7); await box.fill('how large'); assert.ok(await panel.locator('.menu').isHidden())
        await box.fill('/'); await row.filter({ hasText: '/show' }).click(); assert.equal(await row.count(), 2); await row.nth(1).click(); await page.waitForSelector('.ask-ring', { timeout: WAIT }); assert.equal(await page.evaluate(() => document.querySelector('.ask-ring').id), 'or-type'); assert.deepEqual(v.faults, []); await v.context.close()
        const k = await opened('/keys/'); await k.panel.locator('.ask input').fill('/'); assert.ok(!(await k.panel.locator('.menu').innerText()).includes('/model'), 'no model on Keys'); await k.v.context.close()
    })
    test('the first view says what stays here and what goes out: the ready answers send nothing, and beside the way to a model stands who gets the question', async () => {
        for (const [path, says] of [['/send/', s => s], ['/pt/send/', s => PT[s]]]) { const { v, panel } = await opened(path), first = await panel.locator('.first').innerText(), at = s => { const i = first.indexOf(says(s)); assert.ok(i >= 0, s); return i }; assert.ok(at('Press a question, or search the pages of Send. For these, nothing leaves your browser.') < at('Ask a language model (LLM)')); assert.ok(at('Ask a language model (LLM)') < at('At OpenRouter, your question goes to OpenRouter and to the provider of the model that you choose. Nothing goes out before you sign in there and ask something.')); await v.context.close() }
        const { v, panel } = await opened('/keys/'); await panel.locator('.first').waitFor(); assert.equal(await panel.locator('.goes').count(), 0, 'no model on Keys, so no line about one'); await v.context.close()
    })
    test('something that is not sent yet: it asks once more before it leaves the page', async () => {
        const { v, page, panel } = await opened(); await page.setInputFiles('#file', { name: `${SECRET}.txt`, mimeType: 'text/plain', buffer: Buffer.from(SECRET) }); await page.waitForFunction(() => globalThis.sendHalf?.(), null, { timeout: WAIT })
        await type(panel, '/page.go /sent/'); await settled(panel); assert.equal(new URL(page.url()).pathname, '/send/', 'no page is left by itself with something unsent'); await press(panel, 'Open What you sent'); await panel.getByRole('button', { name: 'Stay here' }).waitFor({ timeout: WAIT }); assert.equal(new URL(page.url()).pathname, '/send/'); await press(panel, 'Stay here'); await panel.getByRole('button', { name: 'Open What you sent' }).waitFor(); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('Portuguese: the same answer in the words of the Portuguese page, and it leads to that page', async () => {
        const { v, page, panel } = await opened('/pt/send/'); await press(panel, PT['Where do I see what I sent?']); await settled(panel); assert.match(await last(panel).innerText(), /A lista fica aqui/); await press(panel, PT['Open {}'].replace('{}', PT['What you sent'])); await page.waitForURL(M.origin + '/pt/sent/', { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a clear question is answered at once, with what else may fit under it, and only the newest question has choices', async () => {
        const { v, page, panel } = await opened(); await type(panel, 'how do i send a password'); await settled(panel); assert.match(await last(panel).innerText(), /Put it in a picture, and send the picture[^]*word for word/); assert.equal(await panel.locator('.steps li.ok').count(), 2, 'it searched, and it read'); assert.equal(await panel.locator('.first').count(), 0, 'the first questions are gone')
        await type(panel, 'my friend has a photo and a password'); await settled(panel); assert.match(await last(panel).innerText(), /These may fit:/); const n = await panel.locator('.choices .pick').count(); assert.ok(n >= 2)
        await last(panel).locator('.pick').nth(1).click(); await settled(panel); assert.ok(await panel.locator('.choices').first().locator('.pick').count() <= 1, 'only the one that was pressed, which has the focus'); await type(panel, 'giraffe'); await settled(panel); assert.equal(await panel.locator('.choices').count(), 1); assert.equal(await panel.locator('.asked').count(), 4, 'what was asked stays'); assert.ok(await panel.locator('.steps li.ok').count() >= 4, 'and so do the steps')
        await page.waitForTimeout(50); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('by keyboard: the focus never moves by itself, one short word says that the answer is there, Tab leads to it, and Escape stops before it closes', async () => {
        const { v, page, panel } = await opened(), frame = page.frames().find(f => f.url().endsWith('/ask/panel.htm')), at = () => frame.evaluate(() => document.activeElement.textContent || document.activeElement.tagName)
        await frame.evaluate(() => { globalThis.said = []; new MutationObserver(() => said.push(document.querySelector('[role=status]').textContent)).observe(document.querySelector('[role=status]'), { childList: true, characterData: true, subtree: true }) })
        await panel.locator('.first .pick').first().focus(); await page.keyboard.press('Enter'); await settled(panel); assert.equal(await at(), 'Where do I see what I sent?', 'the focus is on the button that was pressed'); assert.deepEqual((await frame.evaluate(() => said)).slice(-1), ['The answer is there. Choose Read answer.']); assert.ok((await frame.evaluate(() => said)).length <= 2)
        await panel.locator('.act').focus(); await page.keyboard.press('Tab'); assert.equal(await at(), 'Read answer'); assert.ok((await panel.locator('.read').boundingBox()).height >= 40, 'seen when it has the focus'); await page.keyboard.press('Enter'); assert.equal(await frame.evaluate(() => document.activeElement.className), 'asked')
        await frame.evaluate(() => { MessagePort.prototype.postMessage = new Proxy(MessagePort.prototype.postMessage, { apply: (f, port, [m]) => m.call ? undefined : Reflect.apply(f, port, [m]) }) }); await type(panel, '/page.look'); await panel.locator('.act', { hasText: 'Stop' }).waitFor(); await page.keyboard.press('Escape'); await settled(panel); assert.ok(await page.isVisible('#fb-pane'), 'Escape stops first'); assert.match(await panel.locator('.log').innerText(), /Stopped\. The steps with a tick are done/)
        await page.keyboard.press('Escape'); await page.waitForSelector('#fb-pane', { state: 'hidden' }); assert.deepEqual(v.faults, []); await v.context.close()
    })
})
describe('Ask Send: what security asked for', () => {
    test('the frame is in a sandbox that allows scripts alone: it reads nothing of the page or its storage, and its policy refuses every address', async () => {
        const { v, page } = await opened(); assert.equal(await page.getAttribute(PANEL, 'sandbox'), 'allow-scripts'); const frame = page.frames().find(f => f.url().endsWith('/ask/panel.htm'))
        const got = await frame.evaluate(async () => { const no = async f => { try { await f(); return 'yes' } catch { return 'no' } }; return { origin, page: await no(() => parent.document.body), store: await no(() => localStorage.length), own: await no(() => fetch('/llms.txt')), other: await no(() => fetch('https://example.com/')), top: await no(() => { top.location.href = '/open/' }) } })
        assert.deepEqual({ ...got, top: 0 }, { origin: 'null', page: 'no', store: 'no', own: 'no', other: 'no', top: 0 }); await page.waitForTimeout(300); assert.equal(new URL(page.url()).pathname, '/send/', 'the frame cannot lead the page away'); await v.context.close()
    })
    test('the name of a file and a typed text never reach the frame', async () => {
        const { v, page, panel } = await opened(), frame = page.frames().find(f => f.url().endsWith('/ask/panel.htm'))
        await page.evaluate(() => { globalThis.heard = []; const was = MessagePort.prototype.postMessage; MessagePort.prototype.postMessage = function (m, ...a) { heard.push(JSON.stringify(m)); return was.call(this, m, ...a) } })
        await page.fill('#start-text', SECRET).catch(() => {}); await page.setInputFiles('#file', { name: `${SECRET}.txt`, mimeType: 'text/plain', buffer: Buffer.from(SECRET) }); await page.waitForFunction(() => globalThis.sendHalf?.(), null, { timeout: WAIT })
        for (const t of ['/page.look', '/page.show choose-a-file', '/debug.read', '/docs.search file']) { await type(panel, t); await settled(panel) } const heard = await page.evaluate(() => heard)
        assert.ok(heard.length >= 4); assert.ok(heard.some(h => h.includes('"unsent"')), 'only that there is something'); assert.ok(!heard.join().includes('marmalade') && !(await frame.evaluate(() => document.body.innerHTML)).includes('marmalade')); await v.context.close()
    })
    test('a second window, another frame, and our own page get no channel; and a frame that loads again is taken away', async () => {
        const { v, page } = await opened(); await page.evaluate(() => { globalThis.ports = 0; const was = Window.prototype.postMessage; globalThis.posted = []; const C = MessageChannel; globalThis.MessageChannel = class extends C { constructor() { super(); globalThis.ports++ } } })
        await page.evaluate(() => { postMessage('ask-ready', '*'); const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.src = '/ask/panel.htm'; f.id = 'other'; document.body.append(f) }); await page.waitForTimeout(1200)
        assert.equal(await page.evaluate(() => ports), 0, 'nobody else is heard'); await page.evaluate(s => { document.querySelector(s).src = '/ask/panel.htm?again' }, PANEL); await page.waitForFunction(s => !document.querySelector(s), PANEL, { timeout: WAIT }); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => ports), 0); await v.context.close()
    })
    test('while the panel has not spoken yet, nobody can take its place: not our own page, not a second sandboxed frame', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 800 } }), { page } = v; await page.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.feedback-on', '1') } catch { /* no storage */ } const C = globalThis.MessageChannel; globalThis.ports = 0; globalThis.MessageChannel = class extends C { constructor() { super(); globalThis.ports++ } } })
        await page.route('**/ask/panel.htm', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>silent</title>' })); await go(page, '/send/'); await page.click('#fb-button', { timeout: WAIT }); await page.click('#ask-tab', { timeout: WAIT }); await page.waitForSelector(PANEL, { state: 'attached', timeout: WAIT }); await page.waitForTimeout(500); await page.evaluate(() => { ports = 0 })
        await page.evaluate(() => { postMessage('ask-ready', '*'); const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.src = '/ask/panel.htm?other'; document.body.append(f) }); await page.unroute('**/ask/panel.htm'); await page.waitForTimeout(1500); assert.equal(await page.evaluate(() => ports), 0); await v.context.close()
    })
    test('a call that is made up in the frame is refused by the page: another address, another place, a kind that is not there', async () => {
        const { v, page } = await opened(); const frame = page.frames().find(f => f.url().endsWith('/ask/panel.htm')), at = page.url()
        await page.evaluate(() => { globalThis.answers = []; const was = MessagePort.prototype.postMessage; MessagePort.prototype.postMessage = function (m, ...a) { answers.push(m); return was.call(this, m, ...a) } })
        await frame.evaluate(() => { const was = MessagePort.prototype.postMessage; MessagePort.prototype.postMessage = function (m, ...a) { if (m.call?.name === 'page.look') for (const [i, c] of [{ name: 'page.go', input: { page: 'https://example.com/' }, pressed: true }, { name: 'page.go', input: { page: '/secret/' } }, { name: 'page.show', input: { place: '#file' } }, { name: 'files.read', input: {} }, null, 'x'].entries()) was.call(this, { id: 900 + i, call: c }); return was.call(this, m, ...a) } })
        const panel = page.frameLocator(PANEL); await type(panel, '/page.look'); await settled(panel); const said = (await page.evaluate(() => answers)).filter(a => a.id >= 900); assert.deepEqual(said.map(a => a.no), ['input', 'input', 'input', 'unknown', 'unknown']); assert.ok(said.every(a => !a.came)); await page.waitForTimeout(200); assert.equal(page.url(), at); await v.context.close()
    })
    test('no panel on a closed page, on Admin, or where feedback is not set up', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 800 } }), { page } = v; await go(page, '/send/'); await page.waitForTimeout(400); assert.equal(await page.locator('#fb-button').count(), 0); assert.ok(!(await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).join())).includes('/ask/'), 'nothing of it is loaded')
        await page.evaluate(() => localStorage.setItem('send.sgit.ai.feedback-on', '1')); await go(page, '/admin/decisions/'); await page.click('#fb-button', { timeout: WAIT }); await page.waitForSelector('#fb-pane', { timeout: WAIT }); await page.waitForTimeout(400); assert.equal(await page.locator('#ask-tab').count(), 0)
        for (const p of ['/secret/share/', '/contacts/']) { await go(page, p); await page.waitForTimeout(400); assert.equal(await page.locator('#ask-tab, .ask-frame').count(), 0, p) } await v.context.close()
    })
})
describe('Ask Send on a phone, and how it looks', () => {
    test('half, whole, and a line when something on the page moves, with Undo and the answer', async () => {
        const { v, page, panel } = await opened('/send/', { width: 390, height: 844 }), high = () => page.locator('#fb-pane').boundingBox().then(b => Math.round(b.height)); assert.ok(await high() > 480 && await high() < 560, 'half: the page is above it')
        await page.getByRole('button', { name: 'Whole screen' }).click(); await page.waitForFunction(() => document.documentElement.classList.contains('ask-whole')); assert.equal(await high(), 844); await page.getByRole('button', { name: 'Smaller, to see the page' }).click(); await page.waitForFunction(() => document.documentElement.classList.contains('ask-half'))
        await type(panel, '/page.show type-a-secret'); await page.waitForFunction(() => document.documentElement.classList.contains('ask-line'), null, { timeout: WAIT }); assert.equal(await high(), 72); assert.ok(await page.locator('.ask-ring').isVisible()); assert.match(await panel.locator('.line').innerText(), /Marked on the page: the box for a secret/)
        await press(panel, 'Undo'); await page.waitForFunction(() => document.documentElement.classList.contains('ask-half') && !document.querySelector('.ask-ring')); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('no sideways scroll at 320, 390 and 1280 pixels, also with double text and in Portuguese; and Escape closes it', async () => {
        for (const [path, width] of [['/send/', 1280], ['/pt/sent/', 390], ['/pt/send/', 320]]) {
            const { v, page, panel } = await opened(path, { width, height: 700 }); await panel.locator('.first .pick').first().click(); await settled(panel); const frame = page.frames().find(f => f.url().endsWith('/ask/panel.htm')), fits = () => frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth && ['.log', '.foot'].every(s => document.querySelector(s).scrollWidth <= document.querySelector(s).clientWidth))
            assert.ok(await fits(), `${path} ${width}`); if (width < 900) { const at = s => page.locator(s).boundingBox(), [t, b, x] = await Promise.all(['.ask-tall', '.ask-tabs', '.fb-pane__bar .fb-x'].map(at)); assert.ok(t.y < b.y + b.height && t.x >= b.x + b.width && x.x >= t.x + t.width && Math.abs(t.y - x.y) < 8, `${path} ${width}: the size button is in the row of the tabs`); assert.ok(await panel.locator('.ask input').evaluate(i => { const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(i).font; return c.measureText(i.placeholder).width <= i.clientWidth - 24 }), `${path} ${width}: the words in the box are whole`) } await frame.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await fits(), `${path} ${width}, double text`); await panel.locator('.ask input').press('Escape'); await page.waitForSelector('#fb-pane', { state: 'hidden' }); assert.equal(await page.evaluate(() => document.activeElement.id), 'fb-button'); await v.context.close()
        }
    })
    test('the list of commands fits at 320 pixels, also with double text', async () => { const { v, page, panel } = await opened('/pt/send/', { width: 320, height: 700 }), frame = page.frames().find(f => f.url().endsWith('/ask/panel.htm')); for (const size of ['100%', '200%']) { await frame.evaluate(s => { document.documentElement.style.fontSize = s }, size); await panel.locator('.ask input').fill('/'); assert.ok(await frame.evaluate(() => { const m = document.querySelector('.menu'); return m.scrollWidth <= m.clientWidth && document.documentElement.scrollWidth <= innerWidth })) } await v.context.close() })
})
