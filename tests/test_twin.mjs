/* test_twin.mjs: the trial copy of the whole site (tools/twin.py, Issues__Send #311), in Chromium. A file through "Google Drive", one through "our server", and
 * a vault, all with the pages of the site as they are, and with nothing asked of anybody. Every name is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_twin.mjs       www/ has to be built. AXE and SHOTS as in browser.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import * as M from './browser.mjs'
import { page as local } from '../tools/serve.mjs'
const { says, saved, picture, look, WAIT } = M

let folder, server, at
before(async () => {
    await M.start(); folder = await mkdtemp(path.join(tmpdir(), 'send-twin-')); execFileSync('python3', [path.join(M.ROOT, 'tools/twin.py'), folder])
    server = http.createServer(async (q, r) => { const p = await local(folder, q.url); r.writeHead(p ? 200 : 404, { 'content-type': p?.type ?? 'text/plain' }); r.end(p?.body) })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); at = `http://127.0.0.1:${server.address().port}`
})
after(async () => { server?.closeAllConnections(); server?.close(); await M.end(); if (folder) await rm(folder, { recursive: true }) })

/** One browser. It has nothing of the settings that browser.mjs gives for the tests with a server: this copy needs none. */
async function visitor(options) {
    const v = await M.visitor(options); await v.context.addInitScript(() => { try { if (localStorage.getItem('send.sgit.ai.endpoint')?.startsWith('http://127')) localStorage.removeItem('send.sgit.ai.endpoint') } catch { /* a frame with no storage */ } })
    v.quiet = () => { assert.deepEqual(v.sent.map(s => s.split(' ')).filter(([m, u]) => !(m === 'GET' && (u.startsWith(at + '/') || u.startsWith('blob:') || u.startsWith('https://api.send.sgit.ai/v')))).map(x => x.slice(0, 2)), [], 'nothing but the files of the copy, and the released code'); assert.deepEqual(v.faults, []) }
    return v
}
const file = { name: 'made-up-plan.txt', mimeType: 'text/plain', buffer: Buffer.from('A made-up plan for the trial copy.\n'.repeat(40)) }
const chosen = async (page, f = file) => { await page.goto(at + '/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0, null, { timeout: WAIT }); await page.setInputFiles('#file', f); await page.waitForSelector('#send-form[data-stage="file"]') }
const google = async page => { await page.locator('#via-google').click(); await page.click('#go') }
async function opens(page) {
    await page.waitForSelector('#give-save', { timeout: WAIT }); await page.waitForFunction(() => /Ready/.test(document.querySelector('#file-live')?.innerText ?? ''), null, { timeout: WAIT }); const card = await saved(page, () => page.click('#give-save'))
    const other = await page.context().newPage(); other.card = card.body; await other.goto(at + '/open/'); await other.waitForLoadState('networkidle'); await other.setInputFiles('#open-picture', picture(card.body, 'send-file.png')); return other
}

describe('the trial copy of Send', () => {
    test('the real site knows nothing of it, and every page of the copy has the bar, the policy that shuts everything, and no counting', async () => {
        const texts = async (dir, kind) => Promise.all((await readdir(dir, { recursive: true })).filter(f => kind.test(f)).map(async f => [f, await readFile(path.join(dir, f), 'utf8')]))
        for (const [f, t] of await texts(M.WWW, /\.(html|m?js|css)$/)) assert.ok(!/\/twin\/|twin-bar/.test(t), f)
        const pages = (await texts(folder, /\.html$/)).filter(([f]) => f !== 'twin/index.html'); assert.ok(pages.length > 80)
        for (const [f, t] of pages) { assert.ok(t.includes(`content="connect-src 'none'"`) && t.includes('class="twin-bar"') && t.includes('/twin/first.js'), f); assert.ok(!/<script src="\/assets\/obs\//.test(t), f + ' counts'); assert.ok(t.indexOf("connect-src 'none'") < t.indexOf('<script'), f + ': the policy comes first') }
        for (const dir of ['assets', 'r']) { const code = await texts(path.join(folder, dir), /\.m?js$/); assert.ok(code.length > 20, dir); for (const [f, t] of code) assert.equal(t, await readFile(path.join(M.WWW, dir, f), 'utf8'), f + ' is the same, byte for byte') }
    })
    test('a file through Google Drive: the question in place of the window, "no" and "closed" as always, and it opens in another tab, byte for byte', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await chosen(page); assert.match(await page.innerText('.twin-bar'), /trial copy[\s\S]*Nothing leaves this browser/)
        await google(page); await page.waitForSelector('.twin-google[open]'); await look(page, 'twin-google'); await page.click('[data-twin=no]'); await says(page, '#google-says', /did not agree/)
        await page.click('#go'); await page.click('[data-twin=closed]'); await says(page, '#google-says', /looks closed/); await page.click('#go'); await page.click('[data-twin=yes]')
        const other = await opens(page), got = await saved(other, () => other.click('#save-file', { timeout: WAIT })); assert.equal(got.name, file.name); assert.ok(got.body.equals(file.buffer)); await look(page, 'twin-sent')
        await page.click('.take-back > summary'); await page.click('#take-back'); await says(page, '#result', /does not open any more/); await other.reload(); v.quiet(); await v.context.close()
    })
    test('a file through our server, with the made-up access key; "What you sent" checks it and stops it; a link that ended, with the clock ahead', async () => {
        const v = await visitor(), { page } = v; await chosen(page); await page.locator('#via-transfer').click(); await page.click('#go'); const other = await opens(page); assert.ok((await saved(other, () => other.click('#save-file', { timeout: WAIT }))).body.equals(file.buffer))
        await page.goto(at + '/sent/'); await page.click('#ask-all'); await says(page, '#progress', /^1 works/); await page.goto(at + '/twin/'); await page.selectOption('select[name=days]', '8'); await says(page, '#twin-says', /next page/); await look(page, 'twin-settings')
        await other.goto(at + '/open/'); await other.waitForLoadState('networkidle'); await other.setInputFiles('#open-picture', picture(other.card, 'send-file.png')); await says(other, 'main', /ended/)
        await page.goto(at + '/sent/'); await page.click('#ask-all'); await says(page, '#progress', /1 does not work any more/); await page.goto(at + '/twin/'); await page.selectOption('select[name=days]', '0'); await page.goto(at + '/sent/'); await page.click('[data-stop]'); await says(page, '#progress', /Stopped for everybody/); v.quiet(); await v.context.close()
    })
    test('a vault: made, a file put in it, and opened again', async () => {
        const v = await visitor(), { page } = v; await page.goto(at + '/vaults/'); await page.waitForLoadState('networkidle'); await page.fill('#new-name', 'Made-up vault'); await page.click('#create'); await page.waitForSelector('#add-files', { timeout: WAIT }); await page.setInputFiles('#add-files', file); await page.click('#add'); await says(page, '#files', /made-up-plan\.txt/)
        await page.goto(at + '/vaults/'); await page.getByRole('button', { name: 'Open' }).first().click(); await says(page, '#files', /made-up-plan\.txt/); const got = await saved(page, () => page.locator('#files button').first().click()); assert.ok(got.body.equals(file.buffer))
        const kept = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('send.twin.v1/v/')).length); assert.ok(kept > 0, 'it is in the twin'); v.quiet(); await v.context.close()
    })
    test('what goes wrong when somebody wants it: a full Drive, a server that does not answer, too much access', async () => {
        const v = await visitor(), { page } = v, wrong = async name => { await page.goto(at + '/twin/'); for (const c of await page.locator('#twin-set input:checked').all()) await c.uncheck(); await page.check(`input[name=${name}]`); await chosen(page) }
        await wrong('full'); await google(page); await page.click('[data-twin=yes]'); await says(page, '#progress', /Your Google Drive is full/)
        await wrong('wider'); await google(page); await page.click('[data-twin=yes]'); await says(page, '#google-says', /more access than we asked for/)
        await wrong('offline'); await page.locator('#via-transfer').click(); await page.click('#go'); await says(page, '#progress', /No connection to the server/); v.quiet(); await v.context.close()
    })
    test('nothing gets past it: the policy refuses what does not go through the door; and "Empty it" leaves nothing', async () => {
        const v = await visitor({ refuses: /api\/info\/health/ }), { page } = v; await page.goto(at + '/send/'); await page.waitForLoadState('networkidle')
        const tried = await page.evaluate(async () => { const f = document.createElement('iframe'); document.body.append(f); const plain = f.contentWindow.fetch; return { real: await plain('https://send.sgraph.ai/api/info/health').then(() => 'sent', () => 'refused'), door: await fetch('https://example.com/').then(() => 'sent', e => e.message) } })
        assert.deepEqual(tried, { real: 'refused', door: 'Failed to fetch' }); await page.evaluate(() => localStorage.setItem('send.twin.v1/x', '1')); await Promise.all([page.waitForURL(at + '/'), page.click('[data-twin-empty]')]); await page.waitForLoadState('networkidle')
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => /twin\.v1|simulation/.test(k))), []); await v.context.close()
    })
})
