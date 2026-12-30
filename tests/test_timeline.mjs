/* test_timeline.mjs: the recorder and its page /admin/timeline/ (Issues__Send #655, #102; Dinis, 29 December 2026), and the wait that it was made for: the menu of the persona. Every name is made up.
 *   SEND_API=<checkout> node --test tests/test_timeline.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, origin, go, look } from './browser.mjs'
import { clean, fault, named } from '../website/assets/recorder/record.mjs'
before(start, { timeout: WAIT }); after(end)
const KEPT = 'send.sgit.ai.rec.', kept = page => page.evaluate(k => Object.keys(localStorage).filter(x => x.startsWith(k)).sort().map(x => JSON.parse(localStorage.getItem(x))), KEPT)
/** Two personas in this browser, one of them in this tab. */
const people = page => page.addInitScript(() => { const one = (id, name) => ({ id, name, ends: 'never', made: new Date().toISOString(), until: null }); localStorage.setItem('send.sgit.ai.accts', JSON.stringify([one('made-up-1', 'Zelda Made-Up'), one('made-up-2', 'Otto Made-Up')])); sessionStorage.setItem('send.sgit.ai.acct.chosen', 'made-up-1') })
const record = async v => { const p = await v.context.newPage(); await p.goto(origin + '/admin/timeline/'); await p.click('#rec-switch'); assert.equal(await p.getAttribute('#rec-switch', 'aria-pressed'), 'true'); return p }
const written = (page, what) => page.waitForFunction(([k, what]) => Object.keys(localStorage).filter(x => x.startsWith(k)).some(x => JSON.parse(localStorage.getItem(x)).list.some(l => Object.entries(what).every(([a, b]) => l[a] === b))), [KEPT, what], { timeout: WAIT })

test('an address, an error and a press are written down without what is private in them', () => {
    const at = 'https://send.sgit.ai/open/'; assert.deepEqual(clean('https://send.sgit.ai/open/?t=secret&n=1#s.AAAAkey', at), { where: '', path: '/open/', asked: ['t', 'n'] }); assert.deepEqual(clean('https://files.example/api/transfers/a1b2c3d4e5f6/My%20file1.pdf', at), { where: 'files.example', path: '/api/transfers/a1b2…/My file1.pdf' })
    assert.equal(clean('/r/36fb6c9404/assets/app/open.js', at).path, '/r/36fb6c9404/assets/app/open.js'); assert.equal(clean('blob:https://send.sgit.ai/0f1e2d3c-aaaa', at).path, 'blob:'); assert.equal(clean('data:text/plain,secret', at).path, 'data:'); assert.equal(clean('http://[', at).path, '(no address)')
    const own = fault(Object.assign(new Error('Zelda sent plan.pdf'), { code: 'EOPEN' })); assert.deepEqual([own.name, own.code, own.says], ['Error', 'EOPEN', undefined]); assert.equal(fault(new TypeError('cannot read "plan.pdf" of https://a.example/x?key=1')).says, 'cannot read "…" of (address)'); assert.equal(named(null), 'the page')
})

test('for everybody else nothing is loaded and nothing is kept', async () => {
    const v = await visitor({ server: false }), { page } = v; await go(page, '/open/'); await page.waitForLoadState('networkidle'); assert.ok(!v.sent.some(x => /recorder/.test(x))); assert.deepEqual(await kept(page), []); assert.equal(await page.locator('#send-recorder').count(), 0); await v.context.close()
})

test('switched on, it has every request and press, how long each took, and none of the words, names and keys', async () => {
    const v = await visitor({ server: false }), { page } = v, line = await record(v); await people(page); await go(page, '/open/'); await page.waitForSelector('#send-recorder'); await page.waitForLoadState('networkidle')
    await page.click('a.nl.sign'); await page.waitForSelector('dialog.persona-menu[open]'); await page.keyboard.press('Escape'); await written(line, { k: 'do', what: 'Escape' })
    await page.evaluate(() => { fetch('/version.json?who=Zelda', { method: 'POST', body: 'the made-up door code' }).catch(() => {}); const x = new XMLHttpRequest(); x.open('GET', '/version.json'); x.send(); setTimeout(() => { throw new Error('Zelda has plan.pdf') }) }); await written(line, { k: 'call', how: 'POST' }); await written(line, { k: 'fault', name: 'Error' })
    await page.setInputFiles('#open-picture', path.join(ROOT, 'website/static/agents/read/pictures/p01.png')); await page.waitForURL(/\/secret\//); await page.waitForLoadState('networkidle'); await written(line, { k: 'do', what: 'change' })
    const all = await kept(line), list = all[0].list, of = k => list.filter(x => x.k === k); assert.deepEqual(all.map(x => x.page.path), ['/open/'], 'and nothing of /secret/'); assert.ok(of('file').length > 30); assert.equal(of('load').length, 1)
    for (const x of of('file')) assert.ok(typeof x.t === 'number' && typeof x.ms === 'number' && x.path && 'got' in x, JSON.stringify(x)); assert.ok(of('file').some(x => x.path.endsWith('/assets/nav.js')), 'also what was asked before the recorder was there'); assert.ok(of('file').some(x => x.proto && x.reused), 'and on what connection')
    const press = of('do').find(x => x.what === 'click'); assert.equal(press.on, 'a.nl.sign'); assert.ok(press.ms >= 0 && press.then === 'something changed'); assert.ok(of('see').some(x => x.what === 'opens' && /persona-menu/.test(x.on))); const post = of('call').find(x => x.how === 'POST'); assert.deepEqual([post.path, post.asked, post.up], ['/version.json', ['who'], 21]); assert.ok(of('call').some(x => x.how === 'GET' && x.status === 200))
    const text = JSON.stringify(all); for (const no of ['Zelda', 'Otto', 'kitchen', 'door code', 'plan.pdf', 'p01', 'made-up-1']) assert.ok(!text.includes(no), `${no} is in it`); assert.doesNotMatch(await page.evaluate(() => location.href + document.body.innerText), /undefined/)
    // the page shows it, follows by itself, and gives it away
    await line.waitForFunction(() => document.querySelectorAll('#rec-page option').length === 1 && document.querySelectorAll('.rec-one').length > 5, null, { timeout: WAIT }); await line.uncheck('.rec-kinds [value=ask]'); assert.equal(await line.locator('.rec-one[data-k=ask]').count(), 0); assert.ok(await line.locator('.rec-one[data-k=do]').count() >= 2); await line.check('.rec-kinds [value=ask]')
    const [got] = await Promise.all([line.waitForEvent('download'), line.click('#rec-save')]); assert.equal(got.suggestedFilename(), 'send-timeline.json'); await look(line, 'timeline'); await line.setViewportSize({ width: 390, height: 844 }); await look(line, 'timeline-390')
    // off, and gone
    await line.click('#rec-switch'); const before = (await kept(line)).length; await go(page, '/open/'); await page.waitForLoadState('networkidle'); assert.equal((await kept(line)).length, before); assert.equal(await page.locator('#send-recorder').count(), 0); await line.click('#rec-clear'); assert.deepEqual(await kept(line), []); await v.context.close()
})

test('a change of page that takes long is there with the reason: the wait before the next page had come', async () => {
    const v = await visitor({ server: false }), { page } = v, line = await record(v); await go(page, '/open/'); await page.waitForSelector('#send-recorder'); await v.context.route(u => u.pathname === '/keys/', async r => { await new Promise(ok => setTimeout(ok, 900)); await r.continue() })
    await page.evaluate(() => document.querySelector('nav.site a[href="/keys/"]').click()); await page.waitForURL('**/keys/'); await page.waitForSelector('#send-recorder'); await line.waitForFunction(k => Object.keys(localStorage).filter(x => x.startsWith(k)).filter(x => JSON.parse(localStorage.getItem(x)).list.some(l => l.k === 'load')).length === 2, KEPT, { timeout: WAIT }); await line.waitForFunction(() => document.querySelectorAll('#rec-page option').length === 2, null, { timeout: WAIT })
    const [one, two] = await kept(line), press = one.list.find(x => x.k === 'do'), load = two.list.find(x => x.k === 'load'); assert.deepEqual([press.to, press.then], ['/keys/', 'the page was left']); assert.ok(press.ms >= 850, JSON.stringify(press)); assert.ok(load.ms >= 850 && 'held' in load && 'dns' in load && 'join' in load, JSON.stringify(load)); await line.waitForFunction(() => /the page itself[^]*Of that,/.test(document.querySelector('.rec-longest').innerText), null, { timeout: WAIT }); await v.context.close()
})

test('once on, it stays on: in a page that is open already, after a reload, on the next page and in a new tab; and off is off everywhere at once', async () => {
    const v = await visitor({ server: false }), { page } = v; await go(page, '/open/'); await page.waitForLoadState('networkidle'); const line = await record(v), sign = p => p.waitForSelector('#send-recorder', { timeout: WAIT }), paths = async () => (await kept(line)).map(x => x.page.path)
    await sign(page); await page.reload(); await sign(page); await page.evaluate(() => document.querySelector('nav.site a[href="/keys/"]').click()); await page.waitForURL('**/keys/'); await sign(page); await page.goBack(); await sign(page); const other = await v.context.newPage(); await other.goto(origin + '/'); await sign(other)
    await line.waitForFunction(() => document.querySelectorAll('#rec-page option').length >= 4, null, { timeout: WAIT }); const all = await paths(); assert.ok(all.filter(x => x === '/open/').length >= 2 && all.includes('/keys/') && all.includes('/'), all.join()); await line.reload(); assert.equal(await line.getAttribute('#rec-switch', 'aria-pressed'), 'true')
    await line.click('#rec-switch'); for (const p of [page, other]) await p.waitForSelector('#send-recorder', { state: 'detached', timeout: WAIT }); await page.waitForTimeout(1200); const was = JSON.stringify(await kept(line)); await page.keyboard.press('Escape'); await page.waitForTimeout(1300); assert.equal(JSON.stringify(await kept(line)), was, 'nothing more is written'); await line.click('#rec-switch'); await sign(page); await v.context.close()
})

test('never on a closed page, also when it is on: /secret/ and the others load no recorder, keep nothing and wrap nothing (security, 29 December 2026)', async () => {
    const { pages } = JSON.parse(readFileSync(path.join(ROOT, 'website/data/page-kinds.json'), 'utf8')), www = p => readFileSync(path.join(ROOT, 'www', p, 'index.html'), 'utf8'); assert.ok(pages.secret.closed)
    for (const [p, { closed }] of Object.entries(pages)) assert.equal(/<script[^>]* (?:data-count="|src="[^"]*\/credit-back\.js")/.test(www(p)), !!closed, `${p}: nav.js knows a closed page by script[data-count], and the one after a payment by its first script`)
    const v = await visitor({ server: false }), line = await record(v); await line.evaluate(k => localStorage.setItem(`${k}1000000000000.aaaa`, '{}'), KEPT); await line.reload(); assert.deepEqual(await kept(line), [], 'older than a week'); assert.equal(await line.getAttribute('#rec-switch', 'aria-pressed'), 'true')
    const shut = Object.keys(pages).filter(p => pages[p].closed).map(p => `/${p}/`); assert.ok(shut.length >= 19 && shut.includes('/secret/')); for (const p of [...shut, '/pt/secret/']) { const { page } = v, was = v.sent.length; await go(page, p); await page.waitForLoadState('networkidle'); await page.evaluate(() => dispatchEvent(new StorageEvent('storage', { key: 'send.sgit.ai.recorder' }))); await page.waitForTimeout(150); assert.ok(!v.sent.slice(was).some(x => /recorder/.test(x)), p); assert.equal(await page.locator('#send-recorder').count(), 0, p); assert.ok(await page.evaluate(() => /native code/.test(String(fetch)) && /native code/.test(String(XMLHttpRequest.prototype.send))), p) }
    assert.deepEqual(await kept(line), []); await v.context.close()
})

test('it never fills the browser: the oldest pages go first', async () => {
    const v = await visitor({ server: false }), { page } = v, line = await record(v); await line.evaluate(k => { for (let i = 1; i <= 4; i++) localStorage.setItem(`${k}${Date.now() - 86400000 + i}.old${i}`, JSON.stringify({ page: { at: i, path: '/old/' }, list: [{ k: 'note', t: 0, what: 'x'.repeat(400000) }] })) }, KEPT)
    await go(page, '/open/'); await page.waitForSelector('#send-recorder'); await page.waitForTimeout(1500); const names = await page.evaluate(k => Object.keys(localStorage).filter(x => x.startsWith(k)).sort(), KEPT); assert.ok(!names.some(n => n.endsWith('.old1'))); assert.ok(names.some(n => n.endsWith('.old4'))); assert.ok(await page.evaluate(k => Object.keys(localStorage).filter(x => x.startsWith(k)).reduce((n, x) => n + localStorage.getItem(x).length, 0), KEPT) <= 1500000); await v.context.close()
})

test('the menu of the persona: its code comes when the mouse or the focus reaches the name, and the press asks for nothing more; before that nothing is asked', async () => {
    for (const how of ['hover', 'focus']) {
        const v = await visitor({ server: false }), { page } = v, code = /persona-(?:switch|menu|look)|icons\.mjs|persona\.css/, asked = () => v.sent.filter(x => code.test(x)).length; await people(page); await go(page, '/use/pricing/'); await page.waitForLoadState('networkidle'); assert.equal(asked(), 0); await page[how]('a.nl.sign'); await page.waitForLoadState('networkidle'); await page.waitForTimeout(300); const all = v.sent.length; assert.ok(asked() >= 5)
        assert.equal(await page.locator('dialog.persona-menu').count(), 0); await v.context.route('**/*', r => r.abort()); if (how === 'hover') await page.click('a.nl.sign'); else await page.keyboard.press('Enter'); await page.waitForSelector('dialog.persona-menu[open]', { timeout: WAIT }); assert.equal(v.sent.length, all, v.sent.slice(all).join('\n')); assert.match(await page.innerText('dialog.persona-menu'), /Zelda Made-Up[^]*Otto Made-Up/); await v.context.close()
    }
})
