/* test_speed.mjs: a page works soon after it is painted. What is large comes later, and nothing that a person does early is lost.
 * The pages here are as they are published, on their real addresses, which are answered from this machine. Nothing reaches the real ones.
 *   node --test tests/test_speed.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { start, end, browser, api, ROOT, WWW, WAIT, picture } from './browser.mjs'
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
const pages = (await readdir(WWW, { recursive: true })).filter(f => f.endsWith('index.html')).sort(), named = async f => [...(await readFile(path.join(WWW, f), 'utf8')).matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(m => new URL(m[1], SITE).href)
const LATER = /\/jsQR\.js$|\/designs\/(list|popup)\.js$/                    // after the page works, or after a press
test('the head of each page names every module that the page loads by itself, and no other one', async () => {
    const v = await visit({ html: t => t.replace(/<link rel="modulepreload"[^>]*>\n/g, '') }), { page } = v; let with_modules = 0
    for (const f of pages) {
        const text = await readFile(path.join(WWW, f), 'utf8'), list = await named(f); if (!text.includes('type="module"')) { assert.deepEqual(list, [], f); continue }
        with_modules++; v.asked.length = 0; await page.goto(`${SITE}/${f.replace('index.html', '')}`); await page.waitForLoadState('networkidle')
        const plain = new Set([...text.matchAll(/<script(?![^>]*type="module")[^>]* src="([^"]+)"/g)].map(m => new URL(m[1], SITE).href)), asked = new Set(v.asked.filter(u => /\.m?js$/.test(u) && !plain.has(u) && !LATER.test(u) && !u.includes('/obs/config.js') && !u.includes('/obs/sg-obs.js')))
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
test('the budget (tools/budget.json) counts what a browser really asks for', async () => {
    const { pages: budget } = JSON.parse(await readFile(path.join(ROOT, 'tools/budget.json'), 'utf8')), v = await visit(), { page } = v
    for (const [p, most] of Object.entries(budget)) {
        v.asked.length = 0; await page.goto(SITE + p); await page.waitForLoadState('networkidle')
        const asked = v.asked.filter(u => !LATER.test(u) && !u.startsWith(NOTES) && !/\/count\/|icon|webmanifest/.test(u) && !(p.startsWith('/secret/') && /\/obs\/(config|sg-obs)\.js$/.test(u)))          // not the counting frame of the closed pages
        assert.ok(asked.length <= most.requests, `${p} asks for ${asked.length}`); assert.ok(asked.length > 8, p)
    }
    await v.context.close()
})
test('the gate finds a module that is not named, one too much, a wrong hash, and a page over its budget', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'speed-')); try {
        await cp(WWW, dir, { recursive: true }); const f = path.join(dir, 'open/index.html'), whole = await readFile(f, 'utf8'), line = '<link rel="modulepreload" href="/assets/app/ui.js">\n'
        const gate = async text => { await writeFile(f, text); const r = spawnSync('python3', ['-c', 'import sys, pathlib; sys.path.insert(0, sys.argv[1]); import check; check.WWW = pathlib.Path(sys.argv[2]); g = check.Gate(); g.speed(); print("|".join(g.failures))', path.join(ROOT, 'tools'), dir], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim().split('\n').at(-1) }
        assert.match(await gate(whole), /^ +\/|^$/); assert.match(await gate(whole.replace(line, '')), /open\/index\.html: needs \/assets\/app\/ui\.js/); assert.match(await gate(whole.replace(line, line + line.replace('ui.js', 'send.js'))), /names \/assets\/app\/send\.js, and it does not need that/)
        assert.match(await gate(whole.replace(/(modulepreload[^>]*integrity="sha256-)..../, '$1AAAA')), /with the hash of the pinned release/)
        assert.match(await gate(whole.replace('</main>', Array.from({ length: 9 }, (_, i) => `<img src="/assets/designs/${i + 1}.webp">`).join('') + '</main>')), /requests before it works.*KB before it works/)
    } finally { await rm(dir, { recursive: true }) }
})
