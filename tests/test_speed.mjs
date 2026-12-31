/* test_speed.mjs: a page works soon after it is painted. What is large comes later, and nothing that a person does early is lost.
 * The pages here are as they are published, on their real addresses, which are answered from this machine. Nothing reaches the real ones.
 *   node --test tests/test_speed.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { start, end, send, browser, api, ROOT, WWW, WAIT, picture } from './browser.mjs'
import { TYPES } from '../tools/serve.mjs'

const SITE = 'https://send.sgit.ai', SERVER = 'https://send.sgraph.ai', NOTES = 'https://dev.send.sgraph.ai', CORS = { 'access-control-allow-origin': '*' }
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')), RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
before(start); after(end)

/** Somebody on a phone. hold: a promise for each address that has to wait, or nothing. html: what to do with a page. asked: every address, in order. */
async function visit({ hold = () => {}, html = x => x, ...more } = {}) {
    const context = await browser.newContext({ locale: 'en-GB', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ...more }), v = { context, asked: [], faults: [] }
    context.on('request', r => v.asked.push(r.url()))
    context.on('page', p => { p.on('pageerror', e => v.faults.push(String(e))); p.on('console', m => { if (m.type() === 'error') v.faults.push(m.text()) }) })
    const file = async (r, f, headers) => { if (!existsSync(f)) return r.fulfill({ status: 404 }); if (await hold(r.request().url()) === 'gone') return r.abort(); const body = await readFile(f); return r.fulfill({ contentType: TYPES[path.extname(f)] ?? 'text/plain', headers, body: f.endsWith('.html') ? html(String(body)) : body }).catch(() => {}) }
    await context.route('**/*', r => r.abort())
    await context.route(NOTES + '/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: '{}' }))          // the counter's notes: none leaves this machine
    await context.route(SITE + '/**', r => file(r, path.join(WWW, new URL(r.request().url()).pathname.replace(/\/$/, '/index.html'))))
    await context.route(pin.host + '/**', r => file(r, path.join(RELEASE, new URL(r.request().url()).pathname.replace(`/${pin.release}/`, '')), CORS))
    await context.route(SERVER + '/**', async r => { const q = r.request(), a = await fetch(q.url().replace(SERVER, api.base), { method: q.method(), headers: { ...q.headers() }, body: q.postDataBuffer() ?? undefined }); return r.fulfill({ status: a.status, headers: Object.fromEntries(a.headers), body: Buffer.from(await a.arrayBuffer()) }) })
    v.page = await context.newPage(); return v
}
const painted = page => page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length, null, { timeout: WAIT })
const until = () => { let go; const wait = new Promise(ok => { go = ok }); return { wait, go } }

test('the QR reader is large, so no page waits for it: a picture that is given before it is there waits, and then opens', async () => {
    const qr = await readFile(path.join(ROOT, 'tests/old-pictures/secret-passphrase-qr.jpg')), gate = until(), v = await visit({ hold: u => u.includes('jsQR') ? gate.wait : null }), { page } = v
    await page.goto(SITE + '/secret/'); await page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await page.setInputFiles('#file', picture(qr, 'x.jpg', 'image/jpeg'))
    await page.waitForTimeout(1500); assert.equal(await page.innerText('#open-status'), 'Reading the picture'); assert.equal(await page.innerText('#open-error'), '')
    gate.go(); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
})
test('when the QR reader does not arrive, the page says that and not that there is no secret, and the next try asks for it again', async () => {
    const qr = await readFile(path.join(ROOT, 'tests/old-pictures/secret-passphrase-qr.jpg')); let gone = true; const v = await visit({ hold: u => gone && u.includes('jsQR') ? 'gone' : null }), { page } = v
    await page.goto(SITE + '/secret/'); await page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await page.setInputFiles('#file', picture(qr, 'x.jpg', 'image/jpeg'))
    await page.waitForFunction(() => /A part of this page did not arrive/.test(document.querySelector('#open-error').innerText), null, { timeout: WAIT })
    gone = false; await page.setInputFiles('#file', picture(qr, 'x.jpg', 'image/jpeg')); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); await v.context.close()
})
test('a drawing whose secret was read is not opened either while the QR reader is missing: nobody looked for a second secret (cl-1.security.semgrep, round 35)', async () => {
    const lake = picture(await readFile(path.join(ROOT, 'tests/old-pictures/secret-passphrase-lake.jpg')), 'x.jpg', 'image/jpeg'); let gone = true; const v = await visit({ hold: u => gone && u.includes('jsQR') ? 'gone' : null }), { page } = v
    await page.goto(SITE + '/secret/'); await page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await page.setInputFiles('#file', lake)
    await page.waitForFunction(() => /A part of this page did not arrive/.test(document.querySelector('#open-error').innerText), null, { timeout: WAIT }); assert.ok(await page.isHidden('#ask'))
    gone = false; await page.setInputFiles('#file', lake); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); await v.context.close()
})
const pages = (await readdir(WWW, { recursive: true })).filter(f => f.endsWith('index.html')).sort(), named = async f => [...(await readFile(path.join(WWW, f), 'utf8')).matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(m => new URL(m[1], SITE).href)
const LATER = /\/jsQR\.js$|\/designs\/(list|popup)\.js$|\/picture-file-look\.js$|\/obs\/missing\.js$/                    // after the page works, or after a press; /open/ reads pictures sooner when it is idle. And people-to-add.js where a page begins with one person: our agents come after the contacts, and the box works without them (#963); /contacts/ needs it at once, and names it. /obs/missing.js comes after the load and brings /obs/count.js, where the page did not ask for that before (#528)
test('the head of each page names every module that the page loads by itself, and no other one', async () => {
    const v = await visit({ html: t => t.replace(/<link rel="modulepreload"[^>]*>\n/g, '') }), { page } = v; let with_modules = 0
    for (const f of pages) {
        const text = await readFile(path.join(WWW, f), 'utf8'), list = await named(f); if (!text.includes('type="module"')) { assert.deepEqual(list, [], f); continue }
        with_modules++; await page.goto('about:blank'); v.asked.length = 0; await page.goto(`${SITE}/${f.replace('index.html', '')}`); if (!/^(pt\/)?index\.html$/.test(f)) await page.waitForLoadState('networkidle')      // the home page, in each language, loads its box and the key a moment after the load, on purpose (#385, #1063)
        const plain = new Set([...text.matchAll(/<script(?![^>]*type="module")[^>]* src="([^"]+)"/g)].map(m => new URL(m[1], SITE).href)), late = v.asked.findIndex(u => u.endsWith('/obs/missing.js')), asked = new Set(v.asked.filter(u => /\.m?js$/.test(u) && !plain.has(u) && !LATER.test(u) && !(u.endsWith('/people-to-add.js') && !list.includes(u)) && !(u.endsWith('/obs/count.js') && late >= 0 && v.asked.indexOf(u) > late) && !u.includes('/obs/config.js') && !u.includes('/obs/count-config.js') && !u.includes('/obs/sg-obs.js')))
        assert.deepEqual([...asked].sort(), [...list].sort(), f)
    }
    assert.ok(with_modules > 25); await v.context.close()
})
test('with those lines each module is asked for once, all before the page works, and the browser says nothing about them', async () => {
    const said = [], v = await visit(), { page } = v; page.on('console', m => said.push(m.text()))
    for (const p of ['', 'send/', 'open/', 'secret/share/', 'secret/', 'keys/', 'contacts/', 'use-cases/send-a-password/']) {
        v.asked.length = 0; await page.goto(`${SITE}/${p}`); await page.waitForLoadState('networkidle'); const js = v.asked.filter(u => /\.m?js$/.test(u)); assert.equal(js.length, new Set(js).size, p + ' asks twice')
        assert.equal(await page.evaluate(() => window.violations), undefined)
    }
    assert.deepEqual(v.faults, []); assert.deepEqual(said, []); await v.context.close()
})
test('after its load, /open/ gets what reading a picture needs, within the limit "after" of tools/budget.json, and the first load stays as it was (Issues__Send #749)', async () => {
    const { pages: budget } = JSON.parse(await readFile(path.join(ROOT, 'tools/budget.json'), 'utf8')), most = budget['/open/'].after, v = await visit(), { page } = v, sizes = new Map()
    page.on('response', async r => { try { sizes.set(r.url(), gzipSync(await r.body()).length) } catch { /* no body */ } })
    await page.goto(SITE + '/open/'); await page.waitForLoadState('networkidle'); const first = new Set(sizes.keys())
    await page.waitForSelector('html[data-ready=pictures]', { timeout: WAIT }); await page.waitForTimeout(1000)
    const later = [...sizes].filter(([u]) => !first.has(u)), kb = Math.round(later.reduce((a, [, n]) => a + n, 0) / 1024)
    assert.ok(later.length <= most.requests && kb <= most.kb, `/open/ asks after its load for ${later.length} of ${most.requests}, ${kb} KB of ${most.kb}: ${later.sort((a, b) => b[1] - a[1]).slice(0, 8).map(([u, n]) => u.replace(SITE, "") + " " + Math.round(n / 1024)).join(", ")}`); assert.ok(later.length > 10)
    await v.context.close()
})
test('the budget (tools/budget.json) counts what a browser really asks for', async () => {
    const { pages: budget } = JSON.parse(await readFile(path.join(ROOT, 'tools/budget.json'), 'utf8')), v = await visit(), { page } = v
    for (const [p, most] of Object.entries(budget)) {
        v.asked.length = 0; await page.goto(SITE + p); if (p !== '/') await page.waitForLoadState('networkidle')      // the home page loads its box a second after the load, on purpose (#385)
        const asked = v.asked.filter(u => !LATER.test(u) && !u.startsWith(NOTES) && !/\/count\/|icon|webmanifest/.test(u) && !(p.startsWith('/secret/') && /\/obs\/(config|sg-obs)\.js$/.test(u)))          // not the counting frame of the closed pages
        // The home page is counted at its load. The first of the example pictures, below the screen, are lazy: the browser asks for them a moment before the load or a moment after it. So they have a limit of their own, and not a place among the 17
        const lazy = p === '/' ? new Set(await page.$$eval('img[loading=lazy]', all => all.map(i => i.src))) : new Set(), first = asked.filter(u => !lazy.has(u)), far = asked.filter(u => lazy.has(u))
        assert.ok(first.length <= most.requests, `${p} asks for ${first.length}: ${first.join(' ')}`); assert.ok(first.length > 8, p); assert.ok(far.length <= 2, `${p} asks for ${far.length} pictures that are below the screen: ${far.join(' ')}`)
    }
    await v.context.close()
})
test('the gate finds a module that is not named, one too much, a wrong hash, and a page over its budget', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'speed-')); try {
        await cp(WWW, dir, { recursive: true }); const f = path.join(dir, 'open/index.html'), whole = await readFile(f, 'utf8'), line = whole.match(/<link rel="modulepreload" href="[^"]*\/assets\/app\/ui\.js">\n/)[0]
        const gate = async text => { await writeFile(f, text); const r = spawnSync('python3', ['-c', 'import sys, pathlib; sys.path.insert(0, sys.argv[1]); import check; check.WWW = pathlib.Path(sys.argv[2]); g = check.Gate(); g.speed(); print("|".join(g.failures))', path.join(ROOT, 'tools'), dir], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim().split('\n').at(-1) }
        assert.match(await gate(whole), /^ +\/|^$/); assert.match(await gate(whole.replace(line, '')), /open\/index\.html: needs [\w/]*\/assets\/app\/ui\.js/); assert.match(await gate(whole.replace(line, line + line.replace('ui.js', 'send.js'))), /names [\w/]*\/assets\/app\/send\.js, and it does not need that/)
        assert.match(await gate(whole.replace(/(modulepreload[^>]*integrity="sha256-)..../, '$1AAAA')), /with the hash of the pinned release/)
        assert.match(await gate(whole.replace('</main>', Array.from({ length: 9 }, (_, i) => `<img src="/assets/designs/${i + 1}.webp">`).join('') + '</main>')), /requests before it works.*KB before it works/)
    } finally { await rm(dir, { recursive: true }) }
})

const slow = hold => visit({ hold: u => /\/app\/(?!open-first)[\w-]+\.js$/.test(u) ? hold() : null })          // everything but the page itself, its look and the first script
const store = async () => { const r = await new send.SendTransfers({ endpoint: api.base, accessToken: api.token }).send({ bytes: Buffer.from('made-up words'), filename: 'plan.txt' }); return `${SITE}/open/#${r.transferId}/${r.keyString}` }
const talked = v => v.asked.filter(u => u.startsWith(SERVER))
const waits = page => page.waitForFunction(() => /^One moment/.test(document.querySelector('#progress').textContent), null, { timeout: WAIT })

test('/open/: a press 200 ms after the page is painted opens the file chooser, by finger and by keyboard, also when no other code has come', async () => {
    const v = await slow(() => new Promise(() => {})), { page } = v; let opened = 0; page.on('filechooser', () => { opened++ }); const opens = async press => { const was = opened; await press(); for (let i = 0; i < 30 && opened === was; i++) await page.waitForTimeout(100); assert.equal(opened, was + 1, 'the file chooser opens') }
    page.goto(SITE + '/open/').catch(() => {}); await painted(page); await page.waitForTimeout(200)
    await opens(() => page.tap('#choose-picture'))
    await page.focus('#manual'); await page.keyboard.press('Shift+Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'open-picture')
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('#choose-picture')).outlineStyle), 'none', 'where the keyboard is can be seen')
    for (const key of ['Enter', 'Space']) await opens(() => page.keyboard.press(key))
    assert.equal(await page.getByRole('button', { name: 'Choose a picture' }).count(), 1); await v.context.close()
})
test('/open/: a picture that was chosen, or a link that was pasted, before the code is there is opened when it comes', async () => {
    const link = await store()
    for (const way of ['picture', 'link']) {
        const gate = until(), v = await slow(() => gate.wait), { page } = v; page.goto(SITE + '/open/').catch(() => {}); await painted(page)
        if (way === 'picture') await page.setInputFiles('#open-picture', picture(await readFile(path.join(ROOT, 'tests/old-pictures/key-public.jpg')), 'x.jpg', 'image/jpeg')); else { await page.fill('#manual', link); await page.tap('#open-it') }
        await waits(page); await page.waitForTimeout(300); gate.go()
        if (way === 'picture') await page.waitForFunction(() => /picture of a public key/.test(document.querySelector('#open-box').innerText), null, { timeout: WAIT })
        else { await page.waitForSelector('#get', { timeout: WAIT }); await page.waitForTimeout(300); assert.deepEqual(talked(v), [], 'a pasted link still asks first'); assert.equal(await page.innerText('#progress'), '') }
        assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('/open/ with a link: the button is there with the page, one press is kept and done, and without a press nothing is asked of the server', async () => {
    const link = await store()
    for (const pressed of [true, false]) {
        const gate = until(), v = await slow(() => gate.wait), { page } = v; page.goto(link).catch(() => {}); await painted(page); const was = await page.locator('#get-early').boundingBox()
        if (pressed) { await page.tap('#get-early'); await waits(page); assert.equal(await page.innerText('#get-early'), 'Downloading') } else await page.focus('#get-early')
        await page.waitForTimeout(300); assert.deepEqual(talked(v), []); gate.go()
        if (pressed) { await page.waitForSelector('#save-file', { timeout: WAIT }); assert.equal(await page.innerText('#file-text'), 'made-up words'); assert.equal(talked(v).filter(u => u.includes('/download/')).length, 1) }
        else { await page.waitForSelector('#get', { timeout: WAIT }); await page.waitForTimeout(300); assert.deepEqual(talked(v), []); assert.equal(await page.evaluate(() => document.activeElement.id), 'get', 'the keyboard stays on the button'); const is = await page.locator('#get').boundingBox(); assert.ok(Math.abs(is.y - was.y) < 2 && Math.abs(is.height - was.height) < 2, `the button does not jump: ${JSON.stringify([was, is])}`) }
        assert.equal(await page.locator('#get-early').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('/open/ with a link: an early press is for that link and no other, it fetches no file from Google, which is asked for its size alone (#840), and when the code does not arrive the page says so', async () => {
    const link = await store(), key = link.split('/').at(-1)
    for (const [to, then] of [[`${SITE}/open/#g.1${'A'.repeat(32)}/${key}`], [link, link.replace(/#\w+/, '#abcabcabcabc')]]) {
        const gate = until(), v = await slow(() => gate.wait), { page } = v; await v.context.route('https://www.googleapis.com/**', r => r.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' })); page.goto(to).catch(() => {}); await painted(page); await page.tap('#get-early'); if (then) await page.evaluate(h => { location.hash = h }, new URL(then).hash)
        gate.go(); await page.waitForSelector('#get', { timeout: WAIT }); await page.waitForTimeout(400); const out = v.asked.filter(u => u.startsWith(SERVER) || u.includes('google')&& !u.startsWith(SITE)); assert.ok(out.every(u => !then && /\/files\/1A{32}\?fields=size,properties&key=/.test(u)), out.join(' ')); assert.ok(out.length <= 1, 'asked once'); await v.context.close()
    }
    const v = await slow(() => 'gone'), { page } = v; await page.goto(link); await page.waitForFunction(() => /did not arrive, so nothing was opened/.test(document.querySelector('#progress').innerText), null, { timeout: WAIT }); assert.equal(await page.locator('#get-early').count(), 0); await v.context.close()
})
