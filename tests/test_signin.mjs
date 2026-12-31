/* test_signin.mjs: the sign-in with Google, kept in this browser (Issues__Send #658, google-keep.mjs), in Chromium with the pretend Google.
 *
 *   node --test tests/test_signin.mjs
 *
 * After a reload and on another page one is still signed in; what is kept opens nothing by itself; every way out deletes it, in the other tabs too; two identities have two sign-ins. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { pretend } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor as someone, choice, origin, WWW } from './browser.mjs'

const cleanup = [], T = { timeout: 15000 }, SIGNED = 'send.sgit.ai.google.signed'
before(start)
after(async () => { for (const f of cleanup) f(); await end() })

async function visitor(g) {
    const v = await someone({ server: false, lost: true, accept: true }), { context } = v
    await context.route('**/assets/app/free.js', r => r.fulfill({ contentType: 'text/javascript', body: 'export const FREE = null' }))
    await context.addInitScript(s => { try { localStorage.setItem('send.sgit.ai.google-test', s) } catch { /* the pretend Google's own page */ } }, JSON.stringify(g.settings))
    return v
}
const google = o => pretend(o ?? {}, { origin, cleanup })
const toSend = async page => { await page.goto(origin + '/send/'); await page.waitForSelector('input[name=where][value=google]:enabled', { state: 'attached', ...T }) }
const on = page => page.waitForSelector('#signed-as:not(.hidden)', { state: 'attached', ...T }), off = page => page.waitForSelector('#signed-as.hidden', { state: 'attached', ...T })
async function signIn(page) { const [p] = await Promise.all([page.waitForEvent('popup'), page.dispatchEvent('#google-sign-in', 'click')]); await p.click('#yes'); await on(page) }
const says = (page, at, words) => page.waitForFunction(([at, w]) => new RegExp(w).test(document.querySelector(at)?.textContent), [at, words.source], T)
const menu = async (page, id) => { if (!await page.evaluate(() => document.querySelector('#signed-as').open)) await page.click('#signed-as > summary'); await page.click('#' + id) }
/** All that this browser keeps of a sign-in: the records by the name of their entry, and the databases with a key. */
const kept = page => page.evaluate(async name => ({ records: [localStorage, sessionStorage].flatMap(s => Object.keys(s).filter(k => k.endsWith(name)).map(k => [k, s.getItem(k)])), dbs: (await indexedDB.databases()).map(d => d.name).filter(n => n.startsWith('send.sgit.ai.google')) }), SIGNED)
const nothing = async page => { for (let i = 0; ; i++) { const k = await kept(page); if (!k.records.length && !k.dbs.length) return; if (i > 40) assert.deepEqual(k, { records: [], dbs: [] }); await new Promise(ok => setTimeout(ok, 100)) } }
/** A persona in this tab, made as /login/ makes it. */
const identity = (page, ends, name) => page.evaluate(async ([ends, name]) => (await import('/assets/app/accounts.mjs')).start(ends, { name }).id, [ends, name])
const accounts = (page, what, ...args) => page.evaluate(async ([what, args]) => { (await import('/assets/app/accounts.mjs'))[what](...args) }, [what, args])
const asked = g => g.log.filter(r => r.url.startsWith('/auth')).length

describe('signin: the sign-in with Google, kept in this browser (#658)', { concurrency: 4, skip: parts('signin').skip('signin') }, () => {
    test('after a reload, and on another page: signed in, with no second window; the menu says until when; a send works', async () => {
        const g = await google(), v = await visitor(g), { page } = v
        await toSend(page); await signIn(page); await page.reload(); await on(page); await says(page, '#signed-until', /^Signed in on this browser until \d\d:\d\d, or until you disconnect\.$/)
        await page.goto(origin + '/admin/drive-check/'); await says(page, '#trial-says', /No file that Send made/)
        await toSend(page); await on(page); await page.evaluate(() => { document.querySelector('#more').open = true }); await choice(page, 'input[name=where][value=google]')
        await page.setInputFiles('#file', { name: 'made-up-tulips.txt', mimeType: 'text/plain', buffer: randomBytes(900) }); await page.waitForSelector('#send-form[data-stage="file"]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', T)
        assert.equal(asked(g), 1, 'one window of Google'); const [f] = g.files.values(); assert.deepEqual(f.appProperties, { kind: 'send-file', v: '1' }, 'the mark says that Send made it, and nothing else'); assert.deepEqual(v.faults, [])
    })
    test('what is kept holds nothing that Google takes, and its key cannot be taken out', async () => {
        const g = await google(), { page } = await visitor(g); await toSend(page); await signIn(page)
        const { records: [[name, text]], dbs } = await kept(page); assert.equal(name, SIGNED); assert.deepEqual(dbs, ['send.sgit.ai.google']); assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['data', 'ends', 'id', 'iv', 'key', 'v'])
        const all = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie])); for (const secret of [g.token, Buffer.from(g.token).toString('base64').slice(0, 20), 'maren']) assert.ok(!all.includes(secret), secret)
        const key = await page.evaluate(async () => {
            const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = no }), d = await ask(indexedDB.open('send.sgit.ai.google')), all = await ask(d.transaction('keys').objectStore('keys').getAll()); d.close()
            return { n: all.length, type: all[0].type, out: await Promise.all(['pkcs8', 'jwk'].map(f => crypto.subtle.exportKey(f, all[0]).then(() => 'out', e => e.name))), can: all[0].extractable }
        })
        assert.deepEqual(key, { n: 1, type: 'private', out: ['InvalidAccessError', 'InvalidAccessError'], can: false })
    })
    for (const [what, go] of [['Disconnect', page => menu(page, 'signed-out')], ['End the permission at Google', page => menu(page, 'remove-send')]]) test(`${what}: it is deleted, and another tab is signed out too`, async () => {
        const g = await google(), v = await visitor(g), { page } = v; await toSend(page); await signIn(page)
        const two = await v.context.newPage(); await toSend(two); await on(two); await go(page); await off(page); await off(two); await nothing(page); await two.reload(); await two.waitForLoadState('load'); await off(two)
        assert.equal(g.revoked.length, what === 'Disconnect' ? 0 : 1)
    })
    test('a tab that heard nothing of the sign out makes no request with the token any more', async () => {
        const g = await google(), v = await visitor(g), { page } = v; await toSend(page); await signIn(page); await page.waitForTimeout(700)
        const said = await page.evaluate(async name => { const at = performance.getEntriesByType('resource').find(r => /\/app\/google\.js/.test(r.name)).name, m = await import(at); localStorage.removeItem(name); const n = m.isSignedIn(); return [n, await (await import(at.replace('google.js', 'google-identity.mjs'))).listMine().then(() => 'listed', e => e.why)] }, SIGNED); assert.deepEqual(said, [false, 'signed-out'])
    })
    test('Google says no (401), and the hour is over: it is deleted, the page says it, and one press signs in again', async () => {
        const g = await google(), v = await visitor(g), { page } = v; await page.goto(origin + '/admin/drive-check/')
        const press = async () => { const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#trial-sign-in')]); await p.click('#yes'); await says(page, '#trial-says', /No file that Send made/) }
        await press(); g.tokens.clear(); await page.reload(); await says(page, '#trial-says', /^Your sign-in with Google has ended\. Sign in again\.$/); await nothing(page); await press()
        await page.evaluate(n => { const r = JSON.parse(localStorage.getItem(n)); localStorage.setItem(n, JSON.stringify({ ...r, ends: Date.now() - 1 })) }, SIGNED); const n = g.log.length; await page.reload(); await nothing(page); assert.equal(await page.textContent('#trial-says'), ''); assert.equal(g.log.length, n, 'Google is not asked with it')
    })
    test('a record that is damaged, longer than an hour, of a later version, or of another persona does not open, and goes', async () => {
        const g = await google(), v = await visitor(g), { page } = v
        for (const change of [r => ({ ...r, data: 'AAAA' + r.data.slice(4) }), r => ({ ...r, ends: r.ends - 60000 }), r => ({ ...r, ends: r.ends + 9e6 }), r => ({ ...r, v: 2 }), () => 7, () => null]) {
            await toSend(page); if (await page.evaluate(() => document.querySelector('#signed-as').classList.contains('hidden'))) await signIn(page)
            await page.evaluate(([n, f]) => { const r = JSON.parse(localStorage.getItem(n)); localStorage.setItem(n, JSON.stringify((0, eval)(f)(r))) }, [SIGNED, String(change)]).catch(async () => { const r = JSON.parse(await page.evaluate(n => localStorage.getItem(n), SIGNED)); await page.evaluate(([n, t]) => localStorage.setItem(n, t), [SIGNED, JSON.stringify(change(r))]) })
            await page.reload(); await nothing(page); await off(page)
        }
        assert.deepEqual(v.faults, [])
    })
    test('two personas in two tabs: each has its own sign-in, one of a tab keeps it in its tab, and a record that is copied across does not open', async () => {
        const g = await google(), v = await visitor(g), a = v.page, b = await v.context.newPage()
        await a.goto(origin + '/login/'); const one = await identity(a, 'never', 'Made Up One'); await toSend(a); await signIn(a); const first = g.token
        await b.goto(origin + '/login/'); const two = await identity(b, 'tab', 'Made Up Two'); await toSend(b); await b.waitForTimeout(700); await off(b); await signIn(b); assert.notEqual(g.token, first)
        const k = await kept(b); assert.deepEqual(k.records.map(r => r[0]).sort(), [`send.sgit.ai.acct.${one}/${SIGNED}`, `send.sgit.ai.acct.${two}/${SIGNED}`].sort()); assert.equal(await b.evaluate(n => Object.keys(localStorage).filter(k => k.endsWith(n)).length, SIGNED), 1, 'the one of the tab is in its tab alone')
        await b.evaluate(([from, to]) => sessionStorage.setItem(to, localStorage.getItem(from)), [`send.sgit.ai.acct.${one}/${SIGNED}`, `send.sgit.ai.acct.${two}/${SIGNED}`]); await b.reload(); await b.waitForLoadState('load'); await off(b); await b.waitForFunction(k => sessionStorage.getItem(k) === null, `send.sgit.ai.acct.${two}/${SIGNED}`, T); await a.reload(); await on(a)
    })
    for (const how of ['leave', 'end']) test(`${how === 'end' ? 'ending' : 'signing out of'} a persona deletes its sign-in, and that of no other`, async () => {
        const g = await google(), v = await visitor(g), a = v.page, b = await v.context.newPage()
        await b.goto(origin + '/login/'); await identity(b, 'never', 'Stays'); await toSend(b); await signIn(b)
        await a.goto(origin + '/login/'); const id = await identity(a, 'never', 'Goes'); await toSend(a); await signIn(a); const c = await v.context.newPage(); await toSend(c); await on(c)
        await accounts(a, how, id); if (how === 'leave') await off(c); for (let i = 0; i < 40 && (await kept(b)).dbs.length > 1; i++) await b.waitForTimeout(100)
        const k = await kept(b); assert.equal(k.records.length, 1); assert.equal(k.dbs.length, 1); assert.ok(!JSON.stringify(k).includes(id)); await b.reload(); await on(b)
    })
    for (const how of ['start', 'use']) test(`a sign-in from before a persona goes when somebody takes one: ${how}`, async () => {
        const g = await google(), v = await visitor(g), { page } = v; await page.goto(origin + '/login/'); let id = null
        if (how === 'use') { id = await identity(page, 'never', 'Made Up'); await accounts(page, 'leave', id) }
        await toSend(page); await signIn(page); assert.deepEqual((await kept(page)).dbs, ['send.sgit.ai.google']); await page.goto(origin + '/login/')
        if (how === 'use') await page.evaluate(n => localStorage.removeItem(n), SIGNED)          // a database that lost its record goes too
        if (how === 'use') await accounts(page, 'use', id); else await identity(page, 'never', 'Made Up'); await nothing(page); await toSend(page); await off(page)
    })
    test('Remove everything takes it, and what can leave this browser never has it', async () => {
        const g = await google(), v = await visitor(g), { page } = v; await page.goto(origin + '/login/'); await identity(page, 'never', 'Made Up'); await toSend(page); await signIn(page); const [[, text]] = (await kept(page)).records
        const out = await page.evaluate(async () => { const [{ loadApi, settings, accountNow }, F, { keysIn }] = await Promise.all(['api.js', 'identity-file.mjs', 'identity-store.mjs'].map(f => import('/assets/app/' + f))), send = await loadApi(), ring = settings(send).ring; return ring.exportJson() + await F.asText(await F.write({ send, account: accountNow(), keys: await keysIn(accountNow().keys).catch(() => []), contacts: [], ring: JSON.parse(ring.exportJson()) })) })
        assert.match(out, /Send identity/); for (const part of [SIGNED, JSON.parse(text).data, JSON.parse(text).id]) assert.ok(!out.includes(part), part)
        await page.goto(origin + '/keys/'); await page.click('#remove-all'); await page.click('#remove-yes'); await nothing(page)
    })
    test('two tabs of one persona with two accounts: a tab keeps its own, and a sign-in of another tab is taken only by one that has none', async () => {
        const g = await google(), v = await visitor(g), a = v.page, b = await v.context.newPage(), c = await v.context.newPage(); await toSend(a); await toSend(c); await c.waitForTimeout(900); await signIn(a); await on(c); await says(c, '#signed-mail', /maren@example/)
        await toSend(b); await on(b); g.o.account = { displayName: 'Made Up', emailAddress: 'other@example.com' }; const [p] = await Promise.all([b.waitForEvent('popup'), menu(b, 'other-account')]); await p.click('#yes'); await says(b, '#signed-mail', /other@example/); await a.waitForTimeout(500); assert.match(await a.textContent('#signed-mail'), /maren@example/); await a.reload(); await says(a, '#signed-mail', /other@example/)
    })
    test('the page about privacy says what is kept of a sign-in, and that it goes', async () => {
        const { page } = await visitor(await google()); await page.goto(origin + '/about/privacy/'); const said = await page.evaluate(() => { let e = document.querySelector('#google-drive'), t = ''; while ((e = e.nextElementSibling) && e.tagName !== 'H2') t += e.textContent; return t })
        for (const words of [/kept in this browser, encrypted, for up to an hour/, /deleted when you disconnect, when you sign out/, /name, email address and photo[\s\S]*gone when it closes/, /We get no sign-in/]) assert.match(said, words)
        // the same names as on the page about security, and what it means, on the page itself
        const names = () => page.locator('main a[href$=".sovereignweb.site/"]').evaluateAll(l => l.map(a => a.getAttribute('href'))), here = await names(); assert.equal(here.length, 6); assert.match(said, /each of these sites can read a persona that you keep in your Drive, and Send can read what they keep there/)
        await page.goto(origin + '/learn/security/'); assert.deepEqual(here, await names())
    })
    for (const at of ['/learn/security/', '/pt/learn/security/']) test(`the page about security names each site that is set up for the same sign-in, once, with its address: ${at}`, async () => {
        const { page } = await visitor(await google()), names = ['', 'wellness.', 'mykneescore.', 'metrics.', 'supplements.'].map(s => `${s ? s : ''}health.sovereignweb.site`).concat('health-check.template.sovereignweb.site')
        await page.goto(origin + at); const links = await page.locator('main a[href*="sovereignweb.site/"]').evaluateAll((l, n) => l.map(a => [a.textContent, a.getAttribute('href')]).filter(x => n.includes(x[0])), names)
        assert.deepEqual(links, names.map(n => [n, `https://${n}/`])); await page.waitForFunction(pt => new RegExp(pt ? 'preparados para esta entrada[\\s\\S]*Mais dois sites nossos também' : 'are set up for this sign-in[\\s\\S]*Two more sites of ours').test(document.querySelector('main').textContent), at.startsWith('/pt'), T)
    })
    test('no closed page, and none with keys, contacts or the persona file, loads the code for Google or can reach it', async () => {
        const g = await google(), v = await visitor(g), { page } = v; await toSend(page); await signIn(page); const tools = (await readdir(path.join(WWW, 'tools'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => `/tools/${d.name}/`)
        const one = '/use-cases/for-one-person/'          // it runs the whole of send.js, and so google.js, as before #658: but never the code that reads a kept sign-in
        for (const url of ['/secret/', '/keys/', '/contacts/', '/login/', '/settings/', '/sent/', '/use-cases/ask-for-a-secret/', '/use-cases/for-one-person/', ...tools]) {
            const loaded = []; const see = r => { if ((url === one ? /\/app\/google-keep\.mjs/ : /\/app\/google(-keep)?\.m?js/).test(r.url())) loaded.push(r.url()) }; page.on('request', see); await page.goto(origin + url); await page.waitForLoadState('load'); if (url === one) await page.waitForTimeout(800); page.off('request', see); assert.deepEqual(loaded, [], url)
            assert.doesNotMatch(await readFile(path.join(WWW, url, 'index.html'), 'utf8'), url === one ? /googleapis\.com|\/app\/google-keep/ : /googleapis\.com|\/app\/google(-keep)?\.m?js/, url)
            v.refuses = /www\.googleapis\.com\/drive\/v3\/about/; const said = await page.evaluate(() => new Promise(ok => { addEventListener('securitypolicyviolation', e => ok(e.blockedURI), { once: true }); fetch('https://www.googleapis.com/drive/v3/about').then(() => ok('reached'), () => setTimeout(() => ok('failed'), 300)) })); assert.match(said, /^https:\/\/www\.googleapis\.com/, url)
        }
    })
})
