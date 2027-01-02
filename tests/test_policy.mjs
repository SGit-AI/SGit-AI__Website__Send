/* test_policy.mjs: what the browser refuses on the app pages (issue 247), on the pages exactly as they are published.
 *
 *   node --test tests/test_policy.mjs
 *
 * The other tests serve the pages from this machine, with this machine added to the policy (tools/serve.mjs). Here https://send.sgit.ai
 * is answered with the files of www/ as they are, https://api.send.sgit.ai with the pinned release (SEND_API=<checkout>), and
 * https://send.sgraph.ai by the SG/Send API in memory. Nothing reaches the real ones. When something is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import http from 'node:http'
import path from 'node:path'
import { TYPES, page as localPage } from '../tools/serve.mjs'
import { oldLink } from './old-link.mjs'
import { stop } from './stop.mjs'
import { launch } from './chromium.mjs'
import { KINDS, PAGES } from './page-kinds.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www'), SITE = 'https://send.sgit.ai', SERVER = 'https://send.sgraph.ai', FAR = 'https://stranger.example'
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
if (!existsSync(path.join(RELEASE, 'send/send-api.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
if (!existsSync(path.join(WWW, 'index.html'))) stop('www/ is not built; run python3 tools/build.py')
const { startServer } = await import(path.join(RELEASE, 'tests/server.mjs'))
const ALL = PAGES, TALK = ALL.filter(p => KINDS[p].talks.includes('server')), CORS = { 'access-control-allow-origin': '*' }
let api, local, here, browser

/** change: a file of the API by its path, and what to do with its text. html: what to do with a page. */
async function visitor({ change = {}, html = x => x, storage = {}, ...options } = {}) {
    const context = await browser.newContext({ locale: 'en-GB', acceptDownloads: true, ...options }), v = { context, asked: [], stranger: 0, faults: [] }
    context.on('request', r => v.asked.push(r.url()))
    context.on('page', p => { p.on('pageerror', e => v.faults.push(String(e))); p.on('console', m => { if (m.type() === 'error') v.faults.push(m.text()) }) })
    await context.route('**/*', r => r.abort())
    await context.route('https://dev.send.sgraph.ai/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }))   // the counter's sealed notes (Issues__Send #206), answered here: none leaves the machine
    await context.route(FAR + '/**', r => { v.stranger++; return r.fulfill({ contentType: 'text/javascript', headers: CORS, body: 'window.ran = "the script of a stranger"' }) })
    await context.route(SITE + '/**', async r => { const where = new URL(r.request().url()).pathname, f = path.join(WWW, where.replace(/\/$/, '/index.html')); if (!existsSync(f)) return r.fulfill({ status: 404 }); const body = await readFile(f), name = where.startsWith(`/api/${pin.release}/`) && where.slice(`/api/${pin.release}/`.length); return r.fulfill({ contentType: TYPES[path.extname(f)] ?? 'text/plain', body: /\.html?$/.test(f) ? html(String(body)) : name && change[name] ? change[name](String(body)) : body }) })          // the API is served from this site too, byte for byte: a change here is a changed copy
    await context.route(pin.host + '/**', async r => { const [, release, name] = /^\/(v[^/]+)\/(.*)$/.exec(new URL(r.request().url()).pathname) ?? [], f = path.join(RELEASE, name ?? ''); if (!name || !existsSync(f)) return r.fulfill({ status: 404 }); const text = await readFile(f, 'utf8'); return r.fulfill({ contentType: 'text/javascript', headers: CORS, body: release === pin.release && change[name] ? change[name](text) : text }) })
    await context.route(SERVER + '/**', async r => { const q = r.request(), a = await fetch(q.url().replace(SERVER, api.base), { method: q.method(), headers: { ...q.headers() }, body: q.postDataBuffer() ?? undefined }); return r.fulfill({ status: a.status, headers: Object.fromEntries(a.headers), body: Buffer.from(await a.arrayBuffer()) }) })
    await context.addInitScript(s => { document.addEventListener('securitypolicyviolation', e => { (window.violations ??= []).push(`${e.effectiveDirective} ${e.blockedURI}`) }); try { for (const [k, x] of Object.entries(s)) if (!localStorage.getItem('test.' + k)) { localStorage.setItem('test.' + k, 'set'); localStorage.setItem(k, x) } } catch { /* about:blank */ } }, storage)
    v.page = await context.newPage(); return v
}
const says = (page, at, words) => page.waitForFunction(([at, w]) => new RegExp(w).test(document.querySelector(at)?.textContent), [at, words.source], { timeout: 30000 })
const banner = page => page.locator('#api-base-banner')

before(async () => {
    api = await startServer()
    local = http.createServer(async (q, r) => { const p = await localPage(WWW, q.url); r.writeHead(p ? 200 : 404, { 'content-type': p?.type ?? 'text/plain' }); r.end(p?.body) })
    await new Promise(ok => local.listen(0, '127.0.0.1', ok)); here = `http://127.0.0.1:${local.address().port}`
    browser = await launch()
})
after(async () => { await browser?.close(); local?.closeAllConnections(); local?.close(); await api?.close() })

describe('the policy of the app pages, as published', { concurrency: 3 }, () => {
    test('everything still works: save the key, send a file, open it, make a vault and open it, and nothing is refused', async () => {
        const v = await visitor(), { page } = v, bytes = Buffer.from('a made-up file'); page.on('dialog', d => d.accept())
        await page.goto(SITE + '/settings/'); await page.waitForSelector('#endpoint option', { state: 'attached' }); assert.deepEqual(await page.locator('#endpoint option').allInnerTexts(), ['send.sgraph.ai (the hosted service)', 'dev.send.sgraph.ai (development)', 'another host'])
        await page.fill('#token', api.token); await page.click('#settings-form [type=submit]'); await says(page, '#progress', /send\.sgraph\.ai answers/)
        await page.goto(SITE + '/send/'); await page.setInputFiles('#file', { name: 'plan.txt', mimeType: 'text/plain', buffer: bytes }); await page.waitForSelector('#go:enabled'); await page.click('#go'); const link = await oldLink(page); await page.goto('about:blank'); await page.goto(link); await page.click('#get'); await page.waitForSelector('#save-file'); const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save-file')]); assert.ok((await readFile(await d.path())).equals(bytes))
        await page.goto(SITE + '/keys/'); await page.click('[data-revoke]'); await says(page, '#progress', /the server deleted it/)
        await page.goto(SITE + '/vaults/'); await page.waitForSelector('#vault-list li'); await page.fill('#new-name', 'Made up'); await page.click('#create'); await page.waitForSelector('#vault-box .link a', { state: 'attached', timeout: 30000 }); const read = await page.getAttribute('#vault-box .link a', 'href')
        await page.goto('about:blank'); await page.goto(read); await page.click('#get'); await page.waitForSelector('#files li', { timeout: 30000 }); assert.equal(await page.evaluate(() => window.violations), undefined)
        assert.deepEqual(v.faults.filter(f => !/status of 404/.test(f)), [])
    })
    test('Ask Send reads the text of our pages to a model under the policy as published, on every page where it may stand', async () => {
        const { PAGES: ASK, mayAsk } = await import(path.join(WWW, /\/r\/[0-9a-f]{10}\//.exec(await readFile(path.join(WWW, 'ask/panel.htm'), 'utf8'))[0], 'assets/ask/tools.mjs')), site = `<!doctype html><script>heard = []; addEventListener('message', e => { if (e.data !== 'ask-port') return; port = e.ports[0]; port.onmessage = m => heard.push(m.data); port.postMessage('ask-here') })</script>`
        for (const p of ['/', '/send/', '/sent/', '/open/', '/vaults/', '/learn/', '/pt/send/']) {
            assert.ok(mayAsk(p.replace('/pt', ''))); const v = await visitor({ storage: { 'send.sgit.ai.feedback-on': '1' }, viewport: { width: 1280, height: 800 } }), { page } = v; await v.context.route('https://ask.send.sgit.ai/**', r => r.fulfill({ contentType: 'text/html', body: site }))
            await page.goto(SITE + p); await page.click('#fb-button'); await page.click('#ask-tab'); const panel = page.frameLocator('#fb-pane iframe.ask-frame:not(.ask-model)'); await panel.locator('.ask input').fill('/model'); await panel.locator('.ask input').press('Enter'); await page.waitForSelector('#fb-pane iframe.ask-model:not(.fb-waits)', { state: 'attached' })
            const f = page.frames().find(f => f.url().startsWith('https://ask.send.sgit.ai/')), all = p === '/send/' ? Object.keys(ASK) : ['/use/pricing/']; await f.evaluate(all => all.forEach((page, i) => port.postMessage({ id: i + 1, call: { name: 'docs.page', input: { page, about: 'price' } } })), all); await f.waitForFunction(n => heard.filter(m => m.kind === 'page-text').length >= n, all.length)
            const got = await f.evaluate(() => heard.filter(m => m.kind === 'page-text')); assert.deepEqual(got.filter(m => m.text.length < 200).map(m => m.path), [], `${p}: the text of every page comes`); if (p === '/pt/send/') assert.match(got[0].text, /pt\/use\/pricing/); assert.equal(await page.evaluate(() => window.violations), undefined, p); await v.context.close()
        }
    })
    for (const p of ALL) test(`/${p}: a script from somewhere else does not run, nor an inline one, nor a handler, and markup from a string is refused`, async () => {
        const v = await visitor({ html: t => t.replace('</body>', `<script src="${FAR}/x.js"></script><script>window.ran = "an inline script"</script><img src="/nothing.png" onerror="window.ran = 'a handler'"></body>`) }), { page } = v
        await page.goto(`${SITE}/${p}${p ? '/' : ''}`, { waitUntil: 'load' }); await page.waitForTimeout(300)
        const got = await page.evaluate(async far => {
            const one = document.createElement('div'), tell = f => { try { f(); return 'taken' } catch { return 'refused' } }
            return { ran: window.ran ?? 'nothing', markup: tell(() => { one.innerHTML = '<b>x</b>' }), code: await new Promise(ok => setTimeout(() => ok(tell(() => (0, eval)('1'))))), module: await import(far + '/x.js').then(() => 'taken', () => 'refused'), leak: await fetch(far + '/?x=1').then(() => 'taken', () => 'refused'), form: document.querySelector('meta[http-equiv]').content.includes("form-action 'none'") }
        }, FAR)
        assert.deepEqual(got, { ran: 'nothing', markup: 'refused', code: 'refused', module: 'refused', leak: 'refused', form: true }); assert.equal(v.stranger, 0, 'nothing reached the stranger')
    })
    test('each page talks only to the hosts it needs, and only to the server that this browser is set to', async () => {
        const drive = 'https://www.googleapis.com/x', out = 'https://oauth2.googleapis.com/x', files = 'https://made-up.s3.eu-west-2.amazonaws.com/x', other = 'https://my-server.example/x', machine = 'http://localhost:8787/x'
        const allowed = async (v, p) => { await v.page.goto(`${SITE}/${p}/`); return v.page.evaluate(async all => { const yes = []; for (const u of all) { window.violations = []; await fetch(u).catch(() => {}); await new Promise(ok => setTimeout(ok, 60)); if (!window.violations.length) yes.push(u) } return yes }, [SERVER + '/x', drive, out, files, other, machine]) }
        const v = await visitor(); for (const [p, want] of ALL.map(p => [p, [['server', SERVER + '/x'], ['drive', drive], ['drive-sign-out', out], ['vault-files', files]].filter(([word]) => KINDS[p].talks.includes(word)).map(([, to]) => to)])) assert.deepEqual(await allowed(v, p), want, p)
        const own = await visitor({ storage: { 'send.sgit.ai.endpoint': 'https://my-server.example', 'send.sgit.ai.keyring.v1': JSON.stringify({ version: 1, entries: [{ id: 'a', kind: 'send-access-token', value: 'made-up', label: 'x', endpoint: SERVER }] }) } }); assert.deepEqual(await allowed(own, 'settings'), [other]); assert.deepEqual(await allowed(own, 'keys'), [SERVER + '/x', other], 'and on /keys/ to a server that it has an access key for')
    })
    test('/drive/, which holds the permission for the hidden folder, and /files/, which lists the same Drive: it reaches Google and the box for the counting, no server, no address in general, and no frame of ours can read it (cl-1.security.semgrep)', async () => {
        for (const p of ['drive', 'pt/drive', 'files', 'pt/files']) {
            const t = await readFile(path.join(WWW, p, 'index.html'), 'utf8'), policy = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(t)[1], to = /connect-src ([^;]*)/.exec(policy)[1].split(' ')
            assert.deepEqual(to, ['https://www.googleapis.com', 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp']); assert.doesNotMatch(policy, /https:[ ;]|\*|frame-src/); assert.ok(!t.includes('data-connect'))
        }
        const v = await visitor(), { page } = v; await page.goto(SITE + '/drive/'); await page.waitForSelector('#dv-sign-in'); const got = await page.evaluate(async all => { window.violations = []; const yes = []; for (const u of all) { window.violations = []; await fetch(u).catch(() => {}); await new Promise(ok => setTimeout(ok, 60)); if (!window.violations.length) yes.push(u) } return yes }, ['https://www.googleapis.com/x', SERVER + '/x', 'https://oauth2.googleapis.com/x', 'https://my-server.example/x']); assert.deepEqual(got, ['https://www.googleapis.com/x']); await v.context.close()
    })
    test('the one script that stands in a page is our own files, and the policy names its hash and opens nothing else', async () => {
        const hash = t => `'sha256-${createHash('sha256').update(t).digest('base64')}'`, inline = t => [...t.matchAll(/<script(?![^>]*\bsrc=)(?! type="importmap")[^>]*>([^]*?)<\/script>/g)].map(m => m[1])
        for (const p of ['google', 'use/credit/thanks']) assert.deepEqual(inline(await readFile(path.join(WWW, p, 'index.html'), 'utf8')), [], p + ': one thing before all others, so nothing stands in the page')
        for (const p of ALL.filter(p => !['google', 'use/credit/thanks'].includes(p))) {
            const text = await readFile(path.join(WWW, p, 'index.html'), 'utf8'), rule = /script-src ([^;"]*)/.exec(text)[1].split(' '), [code, ...more] = inline(text), table = /<script type="importmap">([^]*?)<\/script>/.exec(text)
            assert.deepEqual(more, [], p); assert.deepEqual(rule.filter(x => /^'/.test(x)).sort(), ["'self'", hash(code), ...table ? [hash(table[1])] : []].sort(), p); assert.ok(rule.every(x => /^'/.test(x) || x === `${pin.host}/${pin.release}/`), p)
            assert.doesNotMatch(text.match(/<meta http-equiv[^>]*>/)[0], /unsafe|strict-dynamic|nonce/, p); assert.equal(/SEND_CODE/.test(code), TALK.includes(p), p + ': the second policy is in it')
        }
    })
    test('a script in the page with one letter changed does not run, the same script does not run a second time beside the second policy, and that policy still holds', async () => {
        for (const p of TALK) {
            const bad = await visitor({ html: t => t.replace("var KEY = (document", "var  KEY = (document") }); await bad.page.goto(`${SITE}/${p}/`, { waitUntil: 'load' }); assert.deepEqual(await bad.page.evaluate(() => [typeof window.SEND_CODE, document.documentElement.dataset.theme ?? null, window.violations.some(x => /^script-src/.test(x))]), ['undefined', null, true], p); await bad.context.close()
            const v = await visitor({ html: t => { const [all, , code] = /<script(?![^>]*\bsrc=)(?! type="importmap")([^>]*)>([^]*?)<\/script>/.exec(t); return t.replace('</body>', () => `${all.replace('<script', '<script data-twice="yes"')}</body>`) } }), { page } = v
            await page.addInitScript(() => { window.times = 0; const define = Object.defineProperty; Object.defineProperty = (o, k, d) => { if (k === 'SEND_CODE') window.times++; return define(o, k, d) } })
            await page.goto(`${SITE}/${p}/`, { waitUntil: 'load' }); assert.equal(await page.evaluate(() => window.times), 1, p)
            const second = await page.evaluate(() => [...document.querySelectorAll('meta[http-equiv=Content-Security-Policy]')].map(m => m.content)[1]); assert.match(second, new RegExp(`^script-src 'self'${pin.served ? '' : ` ${pin.host}/${pin.release}/`}; connect-src ${SERVER} `), p); assert.doesNotMatch(second, /sha256|unsafe/, p); await v.context.close()
        }
    })
    test('only /open/, and the home page and /send/ for the file that somebody sends (issue 418), can show a picture, a movie or a sound from an address inside the browser (issues 393 and 399), and only as that; the pages where a secret becomes a picture show that picture, and nothing else (issue 406)', async () => {
        for (const p of ALL) { const rule = (await readFile(path.join(WWW, p, 'index.html'), 'utf8')).match(/<meta http-equiv[^>]*>/)[0]; const own = !!KINDS[p].picture, file = !!KINDS[p].media          // the picture that they made themselves (issue 406)
            assert.equal(/img-src ([^;]*);/.exec(rule)[1], p === 'open' || own ? "'self' blob:" : "'self'", p); assert.equal(/media-src ([^;]*);/.exec(rule)?.[1], file ? 'blob:' : undefined, p); assert.equal(rule.split('blob:').length, file ? 3 : own ? 2 : 1, p) }
        const v = await visitor(), { page } = v; await page.goto(SITE + '/open/'); assert.deepEqual(await page.evaluate(async () => {
            const url = (text, type) => URL.createObjectURL(new Blob([text], { type })), out = {}
            const add = (tag, set) => new Promise(ok => { const x = document.createElement(tag); x.onload = () => ok('shown'); x.onerror = () => ok('refused'); try { Object.assign(x, set) } catch { return ok('refused') } document.body.append(x); setTimeout(() => ok('refused'), 500) }), refused = async f => { window.violations = []; await f(); await new Promise(ok => setTimeout(ok, 100)); return window.violations.length > 0 }
            out.frame = await refused(() => add('iframe', { src: url('<b>x</b>', 'text/html') })); out.style = await refused(() => add('link', { rel: 'stylesheet', href: url('p{}', 'text/css') })); out.module = await import(url('window.ran = 1', 'text/javascript')).then(() => 'taken', () => 'refused'); return out
        }), { frame: true, style: true, module: 'refused' })
    })
    test("no page needs a worker, so none may start: each page and each frame refuses a Worker, a SharedWorker, a service worker and one from a blob: address by worker-src 'none', and without that rule they do start", async () => {
        const open = t => t.replace(/require-trusted-types-for 'script'; trusted-types [^;"]*/, ''), bare = t => open(t).replace(/worker-src 'none';? ?/, '')          // without Trusted Types, so that this rule is the one that is tried
        const tries = page => page.evaluate(async () => {
            const out = {}, own = '/assets/theme.js', blob = URL.createObjectURL(new Blob(['postMessage(1)'], { type: 'text/javascript' })), seen = []; document.addEventListener('securitypolicyviolation', e => seen.push(e.effectiveDirective))
            const ran = w => new Promise(ok => { w.onmessage = () => ok('started'); w.onerror = e => ok(e instanceof ErrorEvent ? 'started' : 'refused'); setTimeout(ok, 1000, 'started') })          // a file that fails inside a worker has started
            const kinds = { worker: () => ran(new Worker(own)), blob: () => ran(new Worker(blob)), shared: () => ran(new SharedWorker(own)), service: () => navigator.serviceWorker.register(own).then(r => r.unregister()).then(() => 'started', e => /evaluation failed/.test(e) ? 'started' : 'refused') }
            for (const [k, make] of Object.entries(kinds)) { seen.length = 0; const how = await make().catch(() => 'refused'); await new Promise(ok => setTimeout(ok, 50)); out[k] = how + (seen.includes('worker-src') ? ' by the rule' : '') }
            return out
        })
        const all = how => ({ worker: how, blob: how, shared: how, service: how }), v = await visitor({ html: open }), { page } = v
        const pages = ['/', '/send/', '/open/', '/secret/', '/keys/', '/settings/', '/tools/', '/feedback/', '/briefing/', '/admin/', '/drive/', '/articles/', '/about/privacy/', '/pt/use-cases/', '/designs/2/', '/404.html', '/count/secret.htm', '/ask/panel.htm']          // one of each kind; tools/check.py reads the rule on every page
        for (const p of pages) { await page.goto(SITE + p); assert.deepEqual(await tries(page), all('refused by the rule'), p) }
        const w = await visitor({ html: bare }); for (const p of ['/send/', '/articles/']) { await w.page.goto(SITE + p); assert.deepEqual(await tries(w.page), { ...all('started'), ...p === '/send/' && { blob: 'refused by the rule' } }, `${p}: without the rule`) }
        await v.context.close(); await w.context.close()          // on /send/ script-src 'self' stands behind the rule, and has no blob:
    })
    const ADMIN = ['admin', ...['decisions', 'status', 'agents', 'numbers', 'links', 'requests', 'timeline', 'review', 'issues', 'activity'].map(x => 'admin/' + x)]          // the pages of Admin that hold the drawer and may talk to few (#228)
    const BOXES = ['send-a-film', 'send-pictures', 'send-something-to-read', 'file-for-one-person', 'security-report', 'several-files', 'send-a-quote'].map(x => 'use-cases/' + x)          // the use cases with the box of /send/ in them: by name, so that a new one is looked at
    test('the pop-up of the designs (issue 339): the home page can show its own designs and no other page, and a page for files, secrets or keys shows none', async () => {
        const v = await visitor(), { page } = v, frames = p => page.evaluate(async p => { window.violations = []; const f = document.createElement('iframe'); f.src = p; document.body.append(f); await new Promise(ok => { f.onload = ok; setTimeout(ok, 3000) }); await new Promise(ok => setTimeout(ok, 100)); return window.violations.length ? 'refused' : 'shown' }, p)
        for (const p of ALL.filter(p => p)) { const text = await readFile(path.join(WWW, p, 'index.html'), 'utf8'); const rule = text.match(/<meta http-equiv[^>]*>/)[0], may = /frame-src ([^;]*)/.exec(rule)?.[1]; const alone = 'https://send.sgit.ai/feedback/', drawer = ADMIN.includes(p) ? alone : alone + ' https://send.sgit.ai/ask/panel.htm' + (['', 'send', 'sent', 'open', 'vaults'].includes(p.replace(/^\/|\/$/g, '').replace(/^pt(\/|$)/, '')) ? ' https://ask.send.sgit.ai/' : ''), briefing = 'https://send.sgit.ai/briefing/ ' + drawer, open = 'https://send.sgit.ai/secret/ ' + briefing          // /open/ and /send/ hold the closed page for a picture with several files in it (#857); /open/ alone also holds our page for secrets in a frame, for a picture with no connection (Issues__Send #749). Beside Messages the drawer holds the panel of Ask Send, but not on Admin (#951)
            assert.ok([undefined, 'https://send.sgit.ai/count/', drawer].includes(may) && !['open', 'send', 'feedback', ...BOXES].includes(p) || p === 'open' && may === open || (p === 'send' || BOXES.includes(p)) && may === briefing || p === 'feedback' && may === 'https://send.sgit.ai/briefing/', `${p}: ${may}`); assert.equal([drawer, open, briefing].includes(may), (/connect-src https:[ ;]/.test(rule) || ADMIN.includes(p)) && !['feedback', 'admin/drive-check'].includes(p), `${p}: the drawer of messages (issue 654) only where the page may talk to any server already`) }   // a closed page may frame its counting page and nothing else (Issues__Send #206)
        await page.goto(SITE + '/'); for (const p of ['/index.html', '/designs/2/', '/designs/5/', '/designs/8/']) assert.equal(await frames(p), 'shown', p); for (const p of ['/', '/designs/', '/learn/', '/send/', '/keys/', FAR + '/']) assert.equal(await frames(p), 'refused', p); assert.equal(v.stranger, 0)
        await page.goto(SITE + '/send/'); assert.equal(await frames('/designs/2/'), 'refused')
        for (const [p, what] of [['/', 'iframe'], ['/designs/4/', 'iframe'], ['/designs/7/', 'iframe'], ['/send/', '.view img'], ['/keys/', '.view img']]) { await page.goto(SITE + p); { const a = page.locator('.d-bar a[data-designs]').first(); if (await a.count()) await a.click(); else { await page.click('nav.site .sign'); await page.click('#persona-views'); await page.click('#persona-designs') } } await page.locator('dialog li button').nth(2).click(); await page.locator('dialog ' + what).waitFor(); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => window.violations), undefined, p) }
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy|frame/i.test(f)), [])
    })
})

test('tools/hashes.py finds a # in an address that is not in its list, in the code and on a page (issue 299)', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'hashes-')); try {
        for (const [f, text] of [['website/assets/new.js', "location.hash = 'x'"], ['website/assets/colour.js', "const c = '#' + [1].join()"], ['www/index.html', '<h2 id="here"></h2><a href="#here">x</a><a href="/secret/#share">x</a>'], ['www/secret/index.html', '']]) { await mkdir(path.dirname(path.join(dir, f)), { recursive: true }); await writeFile(path.join(dir, f), text) }
        const r = spawnSync('python3', [path.join(ROOT, 'tools/hashes.py'), dir, '--check'], { encoding: 'utf8' }); assert.equal(r.status, 1, r.stderr); assert.deepEqual(r.stdout.trim().split('\n').map(l => l.split(':')[0]), ['website/assets/new.js', '/']); assert.match(r.stdout, /links to \/secret\/#share/)
    } finally { await rm(dir, { recursive: true }) }
})

describe('where the code comes from', { concurrency: 3 }, () => {
    test('an address that is not ours is refused: the released code runs, a banner says so, and Settings does not take it', async () => {
        for (const bad of [FAR, FAR + '/v0.1.3', 'https://api.send.sgit.ai.stranger.example/v0.1.3', 'https://api.send.sgit.ai@stranger.example/v0.1.3', 'http://api.send.sgit.ai/v0.1.3', 'https://api.send.sgit.ai/', 'https://api.send.sgit.ai/v0.1.3/../x', 'https://api.send.sgit.ai/v0.1.3?x', 'javascript:alert(1)', 'http://localhost:8788/v0.1.3', 'http://127.0.0.1:8788/v0.1.3']) {
            const v = await visitor({ storage: { 'send.sgit.ai.api-base': bad } }); await v.page.goto(SITE + '/open/'); await banner(v.page).waitFor(); assert.match(await banner(v.page).innerText(), /an address that we do not accept. We ignored it/, bad); await says(v.page, 'body', /What this page can open/)
            assert.ok(v.asked.every(u => u.startsWith(SITE) || u.startsWith(`${pin.host}/${pin.release}/`) || u.startsWith('https://dev.send.sgraph.ai/api/vault/append/')), bad)          // the last: the counter's sealed notes (Issues__Send #206)
            assert.deepEqual(v.faults, []); await v.context.close()
        }
        const { page } = await visitor(); await page.goto(SITE + '/settings/'); await page.waitForFunction(() => document.querySelector('#loaded').textContent); await page.fill('#api-base', FAR + '/v0.1.3'); await page.click('#settings-form [type=submit]'); await says(page, '#progress', /Nothing was saved/); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.api-base')), null)
        await page.fill('#api-base', ''); await page.selectOption('#endpoint', 'custom'); await page.fill('#custom', 'http://my-server.example'); await page.click('#settings-form [type=submit]'); await says(page, '#progress', /has to start with https/)
    })
    test('another release on our own host is refused too, and one press takes the setting away', async () => {
        const v = await visitor({ storage: { 'send.sgit.ai.api-base': `${pin.host}/v0.1.2/` } }), { page } = v; await page.goto(SITE + '/keys/'); await banner(page).waitFor(); assert.match(await banner(page).innerText(), /an address that we do not accept/)
        assert.ok(v.asked.includes(new URL(pin.entry, SITE).href)); assert.ok(!v.asked.some(u => u.startsWith(`${pin.host}/v0.1.2/`)), 'the older release was never asked for')
        const again = await visitor(), q = again.page; await q.goto(SITE + '/keys/'); await q.evaluate(host => { localStorage.setItem('send.sgit.ai.api-base', host + '/v0.1.2') }, pin.host); await q.reload(); await q.evaluate(() => { window.before = true })
        await q.getByRole('button', { name: 'Forget that address' }).click(); await q.waitForFunction(() => !window.before && document.querySelector('#kept')?.textContent); assert.equal(await banner(q).count(), 0)
    })
    test('a page that this machine serves takes a copy on this machine, and says so', async () => {
        const copy = http.createServer(async (q, r) => { try { const b = await readFile(path.join(RELEASE, q.url)); r.writeHead(200, { ...CORS, 'content-type': 'text/javascript' }); r.end(b) } catch { r.writeHead(404); r.end() } }); await new Promise(ok => copy.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${copy.address().port}`
        const v = await visitor({ storage: { 'send.sgit.ai.api-base': base } }), { page } = v; await v.context.route('http://127.0.0.1:*/**', r => r.continue()); await page.goto(here + '/settings/'); await page.waitForFunction(() => document.querySelector('#loaded').textContent); assert.match(await banner(page).innerText(), new RegExp(base)); assert.ok(v.asked.includes(base + '/send/send-api.js')); assert.ok(!v.asked.some(u => u.startsWith(pin.host)))
        assert.equal(await page.locator('#endpoint option[value="http://localhost:8787"]').count(), 1); copy.closeAllConnections(); copy.close()
    })
    test('a changed file of the API is refused: the first one, one that it imports, one of the vault library, and on /secret/', async () => {
        const changed = t => t + '\nglobalThis.ran = "a changed file"\n'
        for (const name of ['send/send-api.js', 'send/send-crypto.js', 'vendor/qrcode-generator/2.0.4/qrcode.mjs']) { const { page } = await visitor({ change: { [name]: changed } }); await page.goto(SITE + '/open/'); await says(page, 'main .sg-danger', /The code that this page runs did not load\./); assert.equal(await page.evaluate(() => window.ran), undefined, name) }
        for (const name of ['vendor/sg-vault/v0.2.3/sg-send/sg-send.js', 'send/send-vault-expose.js']) { const { page } = await visitor({ change: { [name]: changed }, storage: { 'send.sgit.ai.endpoint': SERVER } }); await page.goto(SITE + '/vaults/'); await page.waitForSelector('#vault-list li'); await page.click('#create'); await says(page, '#progress', /it is not the released file/); assert.equal(await page.evaluate(() => window.ran), undefined, name) }
        const { page } = await visitor({ change: { 'send/send-secret.js': changed } }); await page.goto(SITE + '/secret/'); await page.waitForSelector('#broken:not([hidden])', { timeout: 30000 }); assert.equal(await page.evaluate(() => window.ran), undefined)
    })
})
