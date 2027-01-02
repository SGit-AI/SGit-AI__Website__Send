/* test_free.mjs: one small file with the free access key of the site (issue 279), from /send/ to /open/, in Chromium.
 *
 *   node --test tests/test_free.mjs
 *
 * The site is built twice into a folder of its own, with a made-up free key and with none, whatever website/data/free.json says. It is
 * served at its real address, https://send.sgit.ai, with its real policy, because the free key belongs to https://send.sgraph.ai only. That
 * is the SG/Send API in memory, and in front of it stands a gate that counts as the real server does: a key that is used up gets 401, and a use is
 * counted when a sending is complete. Nothing reaches the real ones. See browser.mjs for what it needs, and for AXE and SHOTS. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { ROOT, WAIT, start, end, api, browser, says, look, openAndSave, choice, asFile } from './browser.mjs'
import { TYPES } from '../tools/serve.mjs'
import { oldLink } from './old-link.mjs'
/** Through Send: its card when there is a key, and else "More choices", where the place is chosen (Issues__Send #280: with no key, Send is no card). */
const viaSend = async page => { if (await page.isVisible('input[name=via][value=transfer]')) return page.check('input[name=via][value=transfer]'); if (!await page.evaluate(() => document.querySelector('#more').open)) await page.locator('#more > summary').press('Enter'); await page.check('input[name=where][value=transfer]') }

const SITE = 'https://send.sgit.ai', SERVER = 'https://send.sgraph.ai', HOST = 'https://api.send.sgit.ai', KEY = 'made-up-free-key', MB = 1024 * 1024
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases'), CORS = { 'access-control-allow-origin': '*' }
const LINE = 'Free, with no access key: one file, under 4 MB, for one day.', plan = { name: 'tulip-plan.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up plan') }
const big = (name, size) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.alloc(size, 7) })
let folder
/** The site as the build writes it with this data. */
const built = (name, data) => execFileSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools"); from pathlib import Path; from sitekit import Site; Site(free_key=json.loads(sys.argv[2])).build(Path(sys.argv[1]))', path.join(folder, name), JSON.stringify({ key: KEY, largest_mb: 4, days: 1, ...data })], { cwd: ROOT, stdio: 'pipe' })
const file = (site, f) => readFile(path.join(folder, site, f), 'utf8')
before(async () => { folder = await mkdtemp(path.join(os.tmpdir(), 'send-free-')); built('on', {}); built('off', { key: null }); built('small', { largest_mb: 1, days: 7 }); await start() }, { timeout: WAIT })
after(async () => { await end(); if (folder) await rm(folder, { recursive: true }) })

/** One browser. left: the uses that the free key has. own: an access key of the person's own. server: what the browser is set to. gate.uses: what was counted. */
async function visitor({ site = 'on', gate = { left: 5, uses: 0 }, own = '', server = SERVER, ...options } = {}) {
    const context = await browser.newContext({ locale: 'en-GB', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: 1280, height: 900 }, ...options })
    const v = { context, gate, asked: [], faults: [] }
    context.on('page', p => { p.on('pageerror', e => v.faults.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/status of 40[14]/.test(m.text())) v.faults.push(m.text()) }) })
    await context.route('**/*', r => r.abort())
    await context.route('https://dev.send.sgraph.ai/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }))   // the counter's sealed notes (Issues__Send #206), answered here: none leaves the machine
    await context.route(SITE + '/**', async r => { const f = path.join(folder, site, new URL(r.request().url()).pathname.replace(/\/$/, '/index.html')); return existsSync(f) ? r.fulfill({ contentType: TYPES[path.extname(f)] ?? 'text/plain', body: await readFile(f) }) : r.fulfill({ status: 404 }) })
    await context.route(HOST + '/**', async r => { const f = path.join(RELEASE, new URL(r.request().url()).pathname); return f.startsWith(RELEASE) && existsSync(f) ? r.fulfill({ contentType: 'text/javascript', headers: CORS, body: await readFile(f) }) : r.fulfill({ status: 404 }) })
    await context.route(server + '/**', async r => {
        const q = r.request(), headers = { ...q.headers() }, at = new URL(q.url()).pathname, free = headers['x-sgraph-access-token'] === KEY
        v.asked.push({ what: `${q.method()} ${at}`, url: q.url(), key: headers['x-sgraph-access-token'], body: q.postDataBuffer()?.toString('latin1') ?? '' })
        if (free && gate.left <= 0) return r.fulfill({ status: 401, headers: { ...CORS, 'content-type': 'application/json' }, body: '{"detail":"Access token exhausted"}' })
        if (free) headers['x-sgraph-access-token'] = api.token
        const a = await fetch(q.url().replace(server, api.base), { method: q.method(), headers, body: q.postDataBuffer() ?? undefined })
        if (free && a.ok && at.includes('/complete/')) { gate.left--; gate.uses++ }
        return r.fulfill({ status: a.status, headers: Object.fromEntries(a.headers), body: Buffer.from(await a.arrayBuffer()) })
    })
    await context.addInitScript(([key, server]) => {
        document.addEventListener('securitypolicyviolation', e => { (window.violations ??= []).push(`${e.effectiveDirective} ${e.blockedURI}`) })
        if (!location.protocol.startsWith('http') || localStorage.getItem('test')) return
        localStorage.setItem('test', 'set')
        if (server !== 'https://send.sgraph.ai') localStorage.setItem('send.sgit.ai.endpoint', server)
        if (key) localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value: key, endpoint: server }] }))
    }, [own, server])
    v.page = await context.newPage(); return v
}
const go = async (page, to) => { await page.goto('about:blank'); await page.goto(to.startsWith('http') ? to : SITE + to) }
const toSend = async page => { await go(page, '/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0 && document.querySelector('#goes').textContent, null, { timeout: WAIT }) }
const press = async page => { await page.waitForSelector('#go:enabled'); await page.click('#go') }
const linkOf = async page => oldLink(page)
/** Another person opens it in a browser of their own. */
async function opened(link, bytes) {
    const b = await visitor(); await go(b.page, link)
    const d = await openAndSave(b.page)
    assert.ok(d.body.equals(bytes)); assert.ok(b.asked.every(a => !a.key), 'opening takes no key'); return d.name
}
const posts = (v, part) => v.asked.filter(a => a.what.startsWith('POST') && a.what.includes(part) && !a.what.endsWith('/access-key-check'))
const stored = page => page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, (await indexedDB.databases()).map(d => d.name)]))
/** The free key is nowhere that a person could copy it from, and nowhere that stays. */
async function nowhere(v) {
    const { page } = v
    assert.ok(!(await stored(page)).includes(KEY), 'storage'); assert.ok(!page.url().includes(KEY)); assert.ok(!(await page.content()).includes(KEY), 'the page')
    assert.deepEqual(await page.evaluate(k => [...document.querySelectorAll('input, textarea, a')].filter(x => (x.value ?? '').includes(k) || (x.href ?? '').includes(k)).length, KEY), 0)
    for (const a of v.asked) assert.ok(!a.url.includes(KEY) && !a.body.includes(KEY), a.what)
}

describe('with no free key in the data', { concurrency: 2 }, () => {
    test('it is off: no line, no request, and sending via the Send server requires an access key', async () => {
        const v = await visitor({ site: 'off' }), { page } = v; await toSend(page)
        assert.equal(await page.locator('#free-note').count(), 0); assert.ok(!await page.isVisible('#token-notice'), 'the key is asked for after the file (#385)')
        await page.setInputFiles('#file', plan); await viaSend(page); assert.match(await page.innerText('#token-notice'),      // with no key Google is chosen; through our server a key is asked for (#385)
             /^To send a file via the Send server, you need an access key\.\s+I have a key\s+Share a secret instead/); assert.ok(await page.isDisabled('#go')); assert.match(await page.innerText('#goes'), /^To send a file via the Send server, you need an access key\. Put it in Settings$/); assert.equal(await page.inputValue('#expires'), '7')
        await page.setInputFiles('#file', [plan, { ...plan, name: 'two.txt' }]); await page.waitForFunction(() => /files\.zip/.test(document.querySelector('#picked').textContent)); assert.ok(await page.isChecked('input[name=where][value=transfer]')); assert.ok(await page.isDisabled('#go'))
        await page.waitForTimeout(300); assert.deepEqual(v.asked, []); assert.deepEqual(v.faults, [])
        assert.match(await file('off', 'assets/app/free.js'), /export const FREE = null\n$/)
    })
    test('and with an access key of their own a person sends as before', async () => {
        const v = await visitor({ site: 'off', own: api.token }), { page } = v; await toSend(page); await page.setInputFiles('#file', plan); await press(page); assert.equal(await opened(await linkOf(page), plan.buffer), plan.name)
        assert.match(await page.textContent('#result'), /It works for 7 days\.[\s\S]*You can stop it there\./); assert.ok(v.asked.every(a => a.key === api.token)); assert.equal(posts(v, '/transfers/').length, 3)
    })
})

describe('with a free key in the data', { concurrency: 3 }, () => {
    test('somebody with no key sends a file, another visitor opens it, and the free key is kept and shown nowhere', async () => {
        const v = await visitor(), { page } = v; await toSend(page)
        assert.equal(await page.innerText('#free-note'), LINE); assert.ok(await page.isHidden('#token-notice')); assert.deepEqual(v.asked, [], 'nothing is asked before a file is chosen')
        assert.ok(await page.evaluate(() => !!(document.querySelector('#free-note').compareDocumentPosition(document.querySelector('#drop')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'the line stands before the choice')
        await page.setInputFiles('#file', plan); await page.waitForSelector('#go:enabled'); await assert.doesNotReject(page.waitForFunction(() => document.querySelector('#goes').textContent === 'It works for 1 day. SG/Send keeps the encrypted file until it ends, and cannot read it.'))
        await page.click('#go'); const link = await linkOf(page), text = await page.textContent('#result')      // how to stop it is behind one line (#385)
        assert.match(text, /It works for 1 day\./); assert.match(text, /To stop it before it ends, you need an access key of your own/); assert.doesNotMatch(text, /You can stop it there/)
        assert.equal(v.gate.uses, 1, 'the question whether there are some left counts no use, and one file counts one'); assert.equal(v.asked.filter(a => a.what.endsWith('/access-key-check')).length, 1)
        const made = JSON.parse(posts(v, '/create')[0].body), left = made.expires_at - Date.now(); assert.ok(left > 23.9 * 3600e3 && left <= 24 * 3600e3, 'the server is told one day')
        assert.ok(posts(v, '/transfers/').every(a => a.key === KEY)); await nowhere(v); assert.ok(!link.includes(KEY)); assert.ok(!v.asked.some(a => a.body.includes('tulip')), 'the name goes to nobody')
        await page.getByRole('button', { name: 'Copy link' }).click(); assert.ok(!(await page.evaluate(() => navigator.clipboard.readText())).includes(KEY))
        assert.equal(await opened(link, plan.buffer), plan.name)
        await page.click('#again'); assert.equal(await page.innerText('#free-note'), LINE)
        for (const p of ['keys', 'settings']) { await go(page, `/${p}/`); await page.waitForLoadState('networkidle'); await nowhere(v) }
        assert.equal(await page.inputValue('#token'), ''); assert.equal(await page.evaluate(() => window.violations), undefined, 'the policy refused nothing'); assert.deepEqual(v.faults, [])
    })
    test('with a passphrase it works too', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await page.setInputFiles('#file', plan); await choice(page, 'input[name=who][value=passphrase]'); const words = await page.inputValue('#phrase'); await press(page); const link = await linkOf(page)
        const b = await visitor(); await go(b.page, link); const box = b.page.locator('#open-box input').first(); await box.fill(words, { timeout: WAIT }); const d = await openAndSave(b.page, () => box.press('Enter')); assert.ok(d.body.equals(plan.buffer)); await nowhere(v)
    })
    test('an access key of their own always comes first, also when it is wrong, and also when it comes while the page is open', async () => {
        const v = await visitor({ own: api.token }), { page } = v; await toSend(page); assert.ok(await page.isHidden('#free-note')); assert.ok(await page.isHidden('#token-notice')); assert.equal(await page.inputValue('#expires'), '7'); assert.equal(await page.locator('#expires option:disabled').count(), 0)
        await page.setInputFiles('#file', plan); await press(page); await linkOf(page); assert.ok(v.asked.length === 3 && v.asked.every(a => a.key === api.token)); assert.match(await page.textContent('#result'), /You can stop it there/); assert.equal(v.gate.uses, 0)
        const w = await visitor({ own: 'made-up-wrong-key' }); await toSend(w.page); await w.page.setInputFiles('#file', plan); await press(w.page); await says(w.page, '#progress', /^The access key is missing or wrong\. Put the right one in Settings\. EAUTH/); assert.ok(w.asked.every(a => a.key === 'made-up-wrong-key'))
        const x = await visitor(); await toSend(x.page); await x.page.setInputFiles('#file', plan); assert.equal(await x.page.inputValue('#expires'), '1')
        const tab = await x.context.newPage(); await tab.goto(SITE + '/settings/'); await tab.waitForSelector('#endpoint option', { state: 'attached' }); await tab.fill('#token', api.token); await tab.click('#settings-form [type=submit]'); await says(tab, '#progress', /this access key works/)
        await x.page.waitForSelector('#free-note', { state: 'hidden' }); assert.equal(await x.page.inputValue('#expires'), '7'); await press(x.page); await linkOf(x.page); assert.ok(posts(x, '/transfers/').every(a => a.key === api.token)); assert.equal(x.gate.uses, 0)
    })
    test('used up before the file is chosen: the page says it plainly, with what else can be done, and keeps the file', async () => {
        const v = await visitor({ gate: { left: 0, uses: 0 } }), { page } = v; await toSend(page); await page.setInputFiles('#file', plan); await says(page, '#free-note', /^No free files are left for now\. Try again later\. A secret needs no key, and with your own access key you can still send this file\./)
        assert.equal(await page.getAttribute('#free-note', 'role'), 'status'); assert.deepEqual(await page.locator('#free-note a').evaluateAll(a => a.map(x => [x.textContent, x.getAttribute('href')])), [['Use your own access key', '/settings/'], ['How to get one', '/use/pricing/#get-a-key']])
        assert.match(await page.innerText('#picked'), /tulip-plan\.txt/); await page.locator('#free-note').getByRole('button', { name: 'Send a secret' }).press('Enter'); assert.ok(await page.isVisible('#secret-text')); assert.equal(await page.evaluate(() => document.activeElement.id), 'secret-text')
        await asFile(page); await page.setInputFiles('#file', plan)      // "Share a secret instead" leaves the file; Start again and the file once more (#385)
        v.gate.left = 1; await press(page); assert.equal(await opened(await linkOf(page), plan.buffer), plan.name); assert.equal(await page.innerText('#free-note'), LINE, 'and when there are some again it works'); await nowhere(v)
    })
    test('used up while the form was filled in: the same words, not the ones for a wrong key', async () => {
        const v = await visitor({ gate: { left: 1, uses: 0 } }), { page } = v; await toSend(page); await page.setInputFiles('#file', plan); await page.waitForSelector('#go:enabled'); await page.waitForLoadState('networkidle'); v.gate.left = 0; await press(page)
        const text = await says(page, '#progress', /^No free files are left for now\. Nothing was sent\. Try again later\./); assert.doesNotMatch(text, /wrong|missing|EAUTH/); assert.equal(await page.innerText('#free-note'), 'No free files are left for now.')
        assert.match(await page.innerText('#picked'), /tulip-plan\.txt/); assert.ok(await page.isEnabled('#go')); assert.equal(await page.locator('#progress a[href="/settings/"]').count(), 1); assert.match(await file('on', 'learn/problems/index.html'), /<h3 id="no-free">[\s\S]*No free files are left for now\./)
        await page.locator('#progress').getByRole('button', { name: 'Send a secret' }).click(); assert.ok(await page.isVisible('#secret-text')); assert.equal(await page.innerText('#progress'), ''); assert.deepEqual(v.faults, [])
    })
    test('a free file is one file, under 4 MB, for one day, and not for a vault', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await page.click('#more > summary')
        assert.equal(await page.inputValue('#expires'), '1'); assert.deepEqual(await page.locator('#expires option:disabled').evaluateAll(o => o.map(x => x.value)), ['7', '30', '0']); assert.ok(await page.isDisabled('input[name=where][value=vault]')); assert.equal(await page.innerText('#vault-why'), 'A vault needs an access key of your own.')
        await page.setInputFiles('#file', [plan, { ...plan, name: 'two.txt' }]); await page.waitForFunction(() => /files\.zip/.test(document.querySelector('#picked').textContent)); assert.ok(await page.isEnabled('#go'), 'one zip is one file (issue 406)'); assert.ok(await page.isChecked('input[name=where][value=transfer]')); assert.ok(await page.isHidden('#many-note'))
        await page.setInputFiles('#file', big('large.bin', 4 * MB)); assert.ok(await page.isDisabled('#go')); assert.match(await page.innerText('#many-note'), /^This file is 4\.00 MB\. A free file has to be under 4 MB\. What you can do$/)
        await page.setInputFiles('#file', big('fits.bin', 4 * MB - 5000)); await press(page); await linkOf(page); assert.equal(v.gate.uses, 1)
        const s = await visitor({ site: 'small' }); await toSend(s.page); assert.equal(await s.page.innerText('#free-note'), 'Free, with no access key: one file, under 1 MB, for 7 days.'); assert.deepEqual(await s.page.locator('#expires option:disabled').evaluateAll(o => o.map(x => x.value)), ['30', '0'])
        await s.page.setInputFiles('#file', big('large.bin', MB + 1)); assert.ok(await s.page.isDisabled('#go')); await s.page.setInputFiles('#file', big('fits.bin', MB)); assert.ok(await s.page.isEnabled('#go'))
    })
    test('a vault does not get the free key: not on /vaults/, not on /open/, and not one that a person had', async () => {
        const v = await visitor(), { page } = v; await go(page, '/vaults/'); await page.waitForSelector('#vault-list li'); assert.ok(await page.isVisible('#token-notice')); await page.fill('#new-name', 'Made up'); await page.click('#create'); await page.waitForSelector('#progress.error', { timeout: WAIT }); assert.equal(api.vaults().length, 0, 'no vault was made')
        const o = await visitor({ own: api.token }); await go(o.page, '/vaults/'); await o.page.waitForSelector('#vault-list li'); await o.page.fill('#new-name', 'Made up'); await o.page.click('#create'); const read = await o.page.waitForSelector('#vault-box .link a', { state: 'attached', timeout: WAIT }).then(a => a.getAttribute('href'))
        await go(page, read); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#files li', { timeout: WAIT }); assert.ok(v.asked.length && v.asked.every(a => !a.key), 'no key went with any of it'); await nowhere(v)
    })
    test('the free key belongs to our own server: another one does not get it', async () => {
        const v = await visitor({ server: 'https://my-server.example' }), { page } = v; await toSend(page); assert.ok(await page.isHidden('#free-note')); assert.match(await page.innerText('#token-notice'), /on another server, you need an access key of your own/); await page.setInputFiles('#file', plan); await viaSend(page); assert.ok(await page.isDisabled('#go')); await page.waitForTimeout(300); assert.deepEqual(v.asked, [])      // through Send: a key of your own (#385)
    })
    test('no connection is still no connection, and a key that is not known yet stops nobody', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await v.context.route(SERVER + '/**', r => r.abort('internetdisconnected')); await page.setInputFiles('#file', plan); await press(page); await says(page, '#progress', /^No connection to the server\. Nothing was sent\. Try again\./); assert.equal(await page.innerText('#free-note'), LINE)
    })
})

describe('what the site says', () => {
    test('the key is in one file of the site, and every page says what is true with it and without it', async () => {
        const has = (site, words) => { try { return execFileSync('grep', ['-rlF', words, '.'], { cwd: path.join(folder, site), encoding: 'utf8' }).trim().split('\n').sort() } catch { return [] } }
        assert.deepEqual(has('on', KEY).map(f => f.replace(/r\/[0-9a-f]{10}\//, '')), ['./assets/app/free.js']); assert.deepEqual(has('off', KEY), []); for (const s of ['on', 'off']) assert.deepEqual(has(s, '{{free:'), [])
        for (const [f, on, off] of [['use/pricing/index.md', /Sending one small file is free/, /Sending a file under 4 MB through our server needs an access key/], ['settings/index.html', /more than a free file/, /You need one to send a file through our server/], ['learn/problems/index.md', /No free files are left/, /you need an access key to send a file through our server/],
            ['about/reality/index.md', /access key: with one key[^|]*\| trial/, /access key: with one key[^|]*\| coming/], ['llms.txt', /One small file at a time is free too/, /through our server with an access key/], ['llms-full.txt', /Sending one small file is free/, /Sending a file under 4 MB through our server needs an access key/], ['use-cases/index.html', /Free, for one day/, /To send a file through our server you need/]]) {
            const [a, b] = [await file('on', f), await file('off', f)]; assert.match(a, on, f); assert.doesNotMatch(a, off, f); assert.match(b, off, f); assert.doesNotMatch(b, on, f)
        }
    })
    test('data that is not right stops the build', () => { for (const bad of [{ key: '' }, { key: 'two words' }, { largest_mb: 5 }, { largest_mb: 0 }, { days: 2 }, { days: '1' }]) assert.throws(() => built('bad', bad), /free\.json/, JSON.stringify(bad)) })
})

describe('how it looks', { concurrency: 2 }, () => {
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`the line, a file that is ready, and no free ones left, ${colorScheme}, ${width} px`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 }, gate: { left: 1, uses: 0 } }), { page } = v, shot = n => look(page, `free-${colorScheme}-${width}-${n}`); await toSend(page); await shot('line')
        await page.setInputFiles('#file', plan); await page.waitForSelector('#go:enabled'); await page.waitForLoadState('networkidle'); v.gate.left = 0; await press(page); await says(page, '#progress', /No free files/); await shot('used-up')
        const w = await visitor({ colorScheme, viewport: { width, height: 844 }, gate: { left: 0, uses: 0 } }); await toSend(w.page); await w.page.setInputFiles('#file', plan); await says(w.page, '#free-note', /No free files/); await look(w.page, `free-${colorScheme}-${width}-none`)
        for (const p of ['/', '/use/pricing/', '/use-cases/', '/learn/problems/']) { await go(w.page, p); await look(w.page, `free-${colorScheme}-${width}${p.replaceAll('/', '-')}`) }
    })
})
