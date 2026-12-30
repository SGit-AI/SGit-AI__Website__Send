/* test_own.mjs: a copy of the site for an address and a server of one's own (tools/own.mjs, Issues__Send #882). It is built here for this machine, a file is sent with it, and a second browser that knows nothing
 * opens the picture: nothing of that asks our server, our address, our counting or Google.
 *   SEND_API=<checkout> node --test tests/test_own.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as B from './browser.mjs'
import { page as local } from '../tools/serve.mjs'
import { codes, moved, origin, own } from '../tools/own.mjs'
const { WAIT, WWW, ROOT } = B, dir = mkdtempSync(path.join(os.tmpdir(), 'own-')), to = path.join(dir, 'site')
let web, site, made
before(async () => {
    await B.start(); web = http.createServer(async (q, r) => { const p = await local(to, q.url); r.writeHead(p ? 200 : 404, { 'content-type': p?.type ?? 'text/plain' }); r.end(p?.body) }); await new Promise(ok => web.listen(0, '127.0.0.1', ok))
    site = `http://127.0.0.1:${web.address().port}`; made = await own({ site, server: B.api.base, to })
}, { timeout: WAIT * 2 }); after(async () => { web?.closeAllConnections(); web?.close(); rmSync(dir, { recursive: true, force: true }); await B.end() })

test('what is an address moves, and what is a name in a format or in the browser stays', () => {
    const to = 'send.example.org'; for (const [was, is] of [['https://send.sgit.ai/open/', 'https://send.example.org/open/'], ['open it on send.sgit.ai.', 'open it on send.example.org.'], ["'send.sgit.ai.keys'", null], ['send.sgit.ai card v2', null], ['send.sgit.ai feedback v1', null], ['https://api.send.sgit.ai/v0.1.3/', null]]) assert.equal(moved(was, to), is ?? was)
    assert.equal(origin('https://send.example.org/', 'x'), 'https://send.example.org'); for (const bad of ['send.example.org', 'http://send.example.org', 'https://send.example.org/send', 'https://a:b@send.example.org', 'https://send.example.org/?x=1']) assert.throws(() => origin(bad, '--site'), /--site/)
    const { qr } = B.send; const [a, b] = codes('https://send.example.org', qr.modules); assert.deepEqual([a.address, b.address, a.size === b.size, a.size <= 29], ['https://send.example.org/open/', 'https://send.example.org/secret/', true, true]); assert.equal(codes(`https://${'very-long-name.'.repeat(12)}example.org`, qr.modules), null)
})

test('it stops before it does anything when something is missing, and never writes over a folder', async () => {
    const o = { site: 'https://send.example.org', server: 'https://api.example.org' }; await assert.rejects(own({ ...o, to: dir }), /There is something at --to/); await assert.rejects(own({ ...o, to: path.join(dir, 'x'), client: 'a' }), /--google-client and --google-key/); await assert.rejects(own({ ...o, server: 'api.example.org', to: path.join(dir, 'x') }), /--server/); assert.ok(!existsSync(path.join(dir, 'x')))
})

test('the copy is whole: its own domain, no counting, no Google and no free key of ours; and what we publish is as it was', () => {
    assert.ok(made.pages > 100); assert.equal(readFileSync(path.join(to, 'CNAME'), 'utf8').trim(), new URL(site).host); assert.deepEqual(readdirSync(dir), ['site'], 'nothing is left beside it')
    const code = readdirSync(path.join(to, 'r'), { recursive: true }).filter(f => /\.m?js$/.test(f)), of = end => code.filter(f => f.endsWith(end)).map(f => readFileSync(path.join(to, 'r', f), 'utf8')); for (const end of ['obs/config.js', 'obs/count-config.js']) { assert.ok(of(end).length, end); for (const t of of(end)) assert.match(t, /"enabled": false/) }
    for (const t of of('app/prices.mjs')) assert.match(t, /PAY = ''/); for (const t of of('app/google-config.js')) assert.match(t, /clientId: ""[^]*apiKey: ""/); assert.doesNotMatch(readFileSync(path.join(to, 'settings/index.html'), 'utf8').match(/<main[^]*<\/main>/)[0], /send\.sgraph\.ai/); assert.equal(readFileSync(path.join(WWW, 'CNAME'), 'utf8').trim(), 'send.sgit.ai'); assert.ok(!readdirSync(ROOT).some(f => f.startsWith('.own-')))
})

test('no page of the copy speaks as us: each says that SGit does not run it, those about us at the top too, and no page of ours says so', () => {
    const says = `This is a copy of SGit Send at ${new URL(site).host}, and SGit does not run it.`, all = d => readdirSync(d, { recursive: true }).filter(f => f.endsWith('index.html')), top = t => t.includes('class="sg-warn copy-says"'); let about = 0
    for (const f of all(to)) { const t = readFileSync(path.join(to, f), 'utf8'); if (!t.includes('class="counts"')) continue; about += top(t); assert.doesNotMatch(t, /class="[^"]*\bcr\b/, `${f}: nobody pays us for what somebody else runs`); const foot = t.split('class="counts"')[1].split('</p>')[0]; assert.ok(foot.includes(says), f); assert.doesNotMatch(foot, /This (?:site|page) counts/, f) }
    assert.ok(about > 60, String(about)); for (const p of ['about/privacy', 'learn/security', 'about/participant', 'use/pricing', 'use-cases']) { assert.ok(top(readFileSync(path.join(to, p, 'index.html'), 'utf8')), p); assert.ok(readFileSync(path.join(to, p, 'index.md'), 'utf8').startsWith(`> ${says}`), p) }
    for (const p of ['', 'send', 'open', 'secret']) assert.ok(!top(readFileSync(path.join(to, p, 'index.html'), 'utf8')), p || 'the first page'); for (const f of all(WWW)) assert.ok(!readFileSync(path.join(WWW, f), 'utf8').includes('This is a copy of SGit Send'), f)
})

test('a file goes with it, and a stranger opens the picture: no visitor sets a server, and nothing of it reaches us', async () => {
    const v = await B.visitor({ server: false, lost: true }), { page } = v, host = new URL(site).host, server = new URL(B.api.base).host, only = v => assert.deepEqual([...new Set(v.sent.map(x => x.split(' ')[1]).filter(u => /^https?:/.test(u)).map(u => new URL(u).host))].sort().filter(h => ![host, server].includes(h)), [])
    // lost: the check of an access key asks for a transfer that is not there, and gets 404. The code of the page is late, and the key is pasted before it comes: it stays there
    let late; const come = new Promise(ok => { late = ok }); await v.context.route('**/app/settings.js', async r => { await come; await r.continue() }); await page.goto(`${site}/settings/`, { waitUntil: 'commit' }); assert.match(await page.innerText('#token-help'), new RegExp(`${server}\\. Ask whoever runs that server`)); await page.fill('#token', B.api.token); late(); await page.waitForLoadState('networkidle'); assert.equal(await page.inputValue('#token'), B.api.token); await page.locator('#token').evaluate(e => e.form.requestSubmit()); await B.says(page, 'main', /this access key works/)
    await B.go(page, `${site}/send/`); await page.waitForLoadState('networkidle'); await page.setInputFiles('#file', { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('made up, on a server of my own') }); await page.waitForFunction(() => document.querySelector('input[name=via][value=transfer]'), null, { timeout: WAIT }); await page.evaluate(() => { const r = document.querySelector('input[name=via][value=transfer]'); for (let d = r.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; r.click() })
    await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); await page.waitForLoadState('networkidle'); assert.doesNotMatch(await page.innerText('#result'), /send\.sgit\.ai|sgraph/); const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.locator('#result button', { hasText: /Save/ }).first().click()]), pic = readFileSync(await d.path()); only(v)
    const w = await B.visitor({ server: false }); await B.go(w.page, `${site}/open/`); await w.page.setInputFiles('#open-picture', { name: 'got.png', mimeType: 'image/png', buffer: pic }); const got = await B.openAndSave(w.page, async () => {}); assert.equal(String(got.body), 'made up, on a server of my own'); assert.equal(got.name, 'made-up.txt'); only(w); for (const x of [v, w]) { assert.deepEqual(x.faults, []); await x.context.close() }
})
