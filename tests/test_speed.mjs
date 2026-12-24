/* test_speed.mjs: a page works soon after it is painted. What is large comes later, and nothing that a person does early is lost.
 * The pages here are as they are published, on their real addresses, which are answered from this machine. Nothing reaches the real ones.
 *   node --test tests/test_speed.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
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
