/* test_google.mjs: a file through the sender's own Google Drive, from /send/ to /open/, in Chromium.
 *
 *   node --test tests/test_google.mjs
 *
 * The real pages, and a pretend Google on another port (pretend-google.mjs): a sign-in
 * page that cuts the tie to its opener as Google's may, uploads in pieces that can lose the connection, sharing, the
 * public address, and the bin. Nothing here reaches the real Google. See browser.mjs for SEND_API, AXE and SHOTS.
 * When something is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { createHash, randomBytes } from 'node:crypto'
import path from 'node:path'
import { TYPES } from '../tools/serve.mjs'
import { pretend, SCOPE, CLIENT, KEY, UNIT } from './pretend-google.mjs'
import { oldLink } from './old-link.mjs'
import { parts } from './stop.mjs'
import { CODE } from './code.mjs'
import { start, end, visitor as someone, choice, openAndSave, look, countSteps, pin, origin, send as api, ROOT, WWW, stepsNow, keyFromBackup } from './browser.mjs'

process.env.LC_ALL ??= 'C.UTF-8'          // Chromium reads the names of files on the disk with it
const LIVE = Object.fromEntries([...(await readFile(path.join(CODE, 'app/google-config.js'), 'utf8')).matchAll(/^    (clientId|apiKey): '([^']+)'/gm)].map(m => [m[1], m[2]]))      // both are public, see the threat model of issue 72
const cleanup = [], pretendGoogle = o => pretend(o, { origin, cleanup })

// --- a person with a browser of their own ------------------------------------------------------------------------------------

async function visitor(g, options = {}) {
    const v = await someone({ server: false, lost: true, accept: null, ...options }), { context } = v
    await context.route('**/assets/app/free.js', r => r.fulfill({ contentType: 'text/javascript', body: 'export const FREE = null' }))      // Google is tried here with no access key at all; the free one has test_free.mjs
    v.back = []; await context.route('https://oauth2.googleapis.com/revoke', async route => { v.back.push(new URLSearchParams(route.request().postData()).get('token')); return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '{}' }) })      // /google/ has the real address in it
    if (g) await context.addInitScript(s => { try { localStorage.setItem('send.sgit.ai.google-test', s) } catch { /* the pretend Google's own page */ } }, JSON.stringify(g.settings))
    return v
}
const elsewhere = v => v.sent.map(s => new URL(s.split(' ')[1]).origin).filter(o => o !== origin && o !== pin.host)
const more = page => page.evaluate(() => { document.querySelector('#more').open = true })
/** /send/ with Google chosen and one file picked. */
async function ready(v, file) {
    const { page } = v; await page.goto(origin + '/send/'); await page.waitForSelector('input[name=where][value=google]:enabled', { state: 'attached' }); await more(page); await choice(page, 'input[name=where][value=google]')
    if (file) { await page.setInputFiles('#file', file); await page.waitForSelector('#send-form[data-stage="file"]') }      // the button waits for the sign-in (#385)
}
async function popup(v, press = '#google-sign-in') {          // a person signs in with "Sign in with Google and send"; the tests sign in alone through the same code, on the button that the box keeps out of sight
    const [p] = await Promise.all([v.page.waitForEvent('popup'), press === '#google-sign-in' ? v.page.dispatchEvent(press, 'click') : v.page.click(press)]); await p.waitForSelector('#yes'); return p }
async function signIn(v) { const p = await popup(v); await p.click('#yes'); await v.page.waitForSelector('#signed-as:not(.hidden)') }      // "Sign in" in the bar of the box (#385)
/** The user area, opened by itself as the persona that is in Drive now (#937). */
const areaOf = async page => { await page.waitForURL(u => /\/login\/$/.test(new URL(u).pathname), { timeout: 15000 }); await page.waitForSelector('#mine', { timeout: 10000 }); assert.equal(await page.innerText('#to-where > span'), 'In this browser and in your Google Drive'); return page.innerText('#mine') }
const says = (page, at, words) => page.waitForFunction(([at, w]) => new RegExp(w).test(document.querySelector(at)?.textContent), [at, words.source], { timeout: 15000 })
/** A link without its key asks for the picture. The key as text is behind one line (#418). */
const asText = async page => { await page.click('#key-as-text > summary'); await page.waitForSelector('#key') }
const send = async v => { await v.page.click('#go'); return oldLink(v.page) }
const fileOf = size => ({ name: 'quarterly-tulips.bin', mimeType: 'application/octet-stream', buffer: Buffer.concat([Buffer.from('plain-words-inside '), randomBytes(size)]) })
const lockedSize = f => f.buffer.length + 7 + 4 + JSON.stringify({ filename: f.name }).length + 28
/** Every place where a page can keep something, in every page of this browser. The window of Google closes itself, so it may be gone
 *  while we look: then its own storage is gone too, and the page of Send, which stays, shows all that is shared. */
const kept = async v => (await Promise.all(v.context.pages().filter(p => p.url().startsWith(origin)).map(p => p.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, await indexedDB.databases(), await caches.keys()])).catch(e => { if (p === v.page || !p.isClosed()) throw e; return '' })))).join('\n')
before(start)
after(async () => { for (const f of cleanup) f(); await end() })

describe('google: a file through the sender\'s own Google Drive', { concurrency: 4, skip: parts('google').skip('google') }, () => {
    for (const width of [390, 1280]) test(`from the home page, ${width} px: drop a file, Google is chosen already, sign in, the card shows who, send, and another browser opens it (#385)`, async () => {
        const file = fileOf(900), g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g, { viewport: { width, height: 900 } }), { page } = a, at = `home-${width}`
        await countSteps(a.context)      // the steps, written down (#385)
        await page.goto(origin + '/'); await page.waitForLoadState('networkidle'); await look(page, `${at}-1-start`)
        await page.setInputFiles('#send-form #file', file); await page.waitForFunction(() => document.querySelector('#send-form').dataset.stage === 'file', null, { timeout: 30000 })
        assert.ok(await page.isChecked('input[name=via][value=google]'), 'no access key: Google is chosen already'); assert.ok(await page.isHidden('#token-notice'), 'no brown box for somebody new'); await look(page, `${at}-2-file`)
        assert.deepEqual(elsewhere(a).filter(o => o === g.base), [], 'Google is asked nothing before the press')
        assert.equal(await page.innerText('#go'), 'Sign in with Google and send'); assert.ok(await page.isHidden('#google-sign-in'), 'one main button')
        const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#go')]); await p.waitForSelector('#yes'); await p.click('#yes')      // one press, then it encrypts and sends by itself
        const link = await oldLink(page); assert.match(link, /#g\.[\w-]+/); const steps = await stepsNow(page, 5); assert.deepEqual(steps.filter(([s]) => s !== 'file.type'), [['file.chosen'], ['file.sent'], ['file.size', 'u1m'], ['file.way', 'drive']], 'a file through Google Drive counts as the other ways'); assert.equal(steps.filter(([s]) => s === 'file.type').length, 1); assert.ok(!/maren|google|tulips/i.test(JSON.stringify(steps))); await look(page, `${at}-3-link`)
        await page.click('#again'); await says(page, '#signed-name', /Maren Tulipfield/); assert.equal(await page.innerText('#signed-as > summary'), 'Drive connected'); await page.click('#signed-as > summary'); assert.equal(await page.innerText('#signed-mail'), 'maren@example.com'); await look(page, `${at}-4-menu`); await page.keyboard.press('Escape'); assert.ok(await page.isHidden('#signed-out'))
        assert.ok(!(await kept(a)).includes('maren'), 'the name stays in the memory of the page'); await look(page, `${at}-4-signed-in`)
        const b = await visitor(g); await b.page.goto(link); await b.page.waitForSelector('#get'); const d = await openAndSave(b.page); assert.ok(d.body.equals(file.buffer), 'byte for byte')
        assert.deepEqual(a.faults, []); assert.deepEqual(b.faults, [])
    })
    for (const remembers of [false, true]) test(`offline just before the press, 390 px${remembers ? ', in a browser that never asks again for a module that failed once, as Chromium 153' : ''}: the page says so in plain words, opens no Google window, and the file is still there; back online, one press goes on`, async () => {
        const file = fileOf(400), g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g, { lost: true, viewport: { width: 390, height: 844 } }), { page } = a
        let windows = 0, gone = false; const dead = new Set(), line = async off => { gone = off; await a.context.setOffline(off) }; a.context.on('page', () => windows++)
        /* The live site lets a browser keep a file for ten minutes, so what was fetched ahead is imported with no connection too. Playwright switches that cache off as soon as a test has a route, and then an import in the very moment of the drop asks the network again and fails: so this keeps them, as the browser of a person does.
         * What never came does not come offline. An import that fails is remembered, a prefetch is not */
        const kept = new Map(); await a.context.route(u => u.origin === origin && /\.m?js$/.test(u.pathname), async r => {
            const q = r.request(), at = q.url(), script = q.resourceType() === 'script', lost = () => { if (remembers && script) dead.add(at); return r.abort('internetdisconnected') }; if (script && dead.has(at)) return lost(); if (kept.has(at)) return r.fulfill(kept.get(at)); if (gone) return lost()
            try { const response = await r.fetch(), body = await response.body(); if (gone) return lost(); kept.set(at, { response, body }); return r.fulfill({ response, body }) } catch { return lost() }
        })
        await page.goto(origin + '/send/'); await page.waitForSelector('#google-sign-in', { state: 'attached' }); await page.waitForLoadState('networkidle'); await line(true)
        await page.evaluate(() => document.querySelector('#google-sign-in').click()); await says(page, '#google-says', /^There is no connection now\. Connect again, and press once more\.$/)          // the box's own button, with no file: no file is spoken of
        await line(false); await page.setInputFiles('#send-form #file', file); await page.waitForFunction(() => document.querySelector('#send-form').dataset.stage === 'file', null, { timeout: 30000 })
        await line(true); await page.click('#go'); await says(page, '#google-says', /^There is no connection now\. Your file is still here: connect again, and press once more\.$/)
        assert.equal(windows, 0, 'no Google window, which would show only an error of the browser'); assert.match(await page.innerText('#picked'), /quarterly-tulips/, 'the file is still chosen')
        await line(false); const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#go')]); await p.waitForSelector('#yes'); await p.click('#yes')
        assert.match(await oldLink(page), /#g\.[\w-]+/, 'back online, the same press sends it')
    })
    test('the whole way: sign in, a lost connection, the link, another browser with no account, the same bytes and name, and take back', async () => {
        const file = fileOf(5_000_000), g = await pretendGoogle({ size: lockedSize(file), drops: 2, cut: true }), a = await visitor(g)
        await ready(a, file); assert.deepEqual(elsewhere(a), [], 'nothing goes to Google before the person asks')
        assert.ok(await a.page.isVisible('#google-shared'), 'said beside the choice, before the sign-in, and not only behind a press'); assert.match(await a.page.textContent('#google-what'), /one app: each of them can see the files that the others made[\s\S]*only files that were made with this sign-in[\s\S]*no end date and no limit on downloads/) ; assert.ok(await a.page.isHidden('#token-notice'))      // behind "What Send can see" (#385)
        await signIn(a); assert.deepEqual([g.ask.get('scope'), g.ask.get('response_type'), g.ask.get('client_id'), g.ask.get('redirect_uri')], [SCOPE, 'token', CLIENT, origin + '/google/'])
        const link = await send(a), [, id, key] = /\/open\/#g\.([\w-]{20,80})\/([\w-]{43})$/.exec(link), stored = g.files.get(id)
        assert.equal(g.dropped, 2); assert.equal(g.sessions.size, 1, 'one upload, never started again'); const ranges = g.log.map(r => r.headers['content-range']).filter(Boolean); assert.ok(ranges.includes(`bytes */${stored.data.length}`), 'it asked how much Google has'); assert.ok(ranges.some(r => Number(/^bytes (\d+)/.exec(r)?.[1]) % (8 * UNIT)), 'and it carried on from there'); assert.match(stored.name, /^Send, encrypted file, \d{4}-\d\d-\d\d$/)
        assert.ok((await kept(a)).includes(key) && !(await kept(a)).includes(g.token), 'the key is in the keyring, and the token is kept nowhere'); assert.ok(!(a.page.url() + await a.page.content()).includes(g.token))

        const b = await visitor(g), { page } = b; const before = g.log.length; await page.goto(link); await page.waitForFunction(() => /^Download, 4\.77 MB$/.test(document.querySelector('#get')?.textContent), null, { timeout: 15000 }); assert.deepEqual(g.log.slice(before).filter(r => r.method === 'GET').map(r => /alt=media/.test(r.url)), [false], 'before the press Google is asked for the size, and never for the file (#840)')
        const d = await openAndSave(page); assert.equal(d.name, file.name); assert.ok(d.body.equals(file.buffer), 'byte for byte')
        assert.deepEqual([...new Set(elsewhere(b))], [g.base]); assert.ok(b.sent.every(s => !s.includes('/auth') && !s.includes('authorization'))); await says(page, '.badge-line', /Opened one/)
        const { 'send.sgit.ai.badges': badge, ...others } = JSON.parse(await kept(b))[0]; assert.match(badge, /^\{"earned":\{"opened-one":"20\d\d-\d\d-\d\d"\}\}$/); assert.deepEqual(Object.keys(others), ['send.sgit.ai.google-test'], 'beside the badge, the other browser keeps nothing')

        for (const secret of [key, file.name, 'quarterly', 'plain-words-inside']) { for (const s of [...a.sent, ...b.sent]) assert.ok(!s.includes(secret), secret + ' in ' + s.slice(0, 90)); for (const r of g.log) assert.ok(!r.url.includes(secret) && !JSON.stringify(r.headers).includes(secret) && !r.body.includes(secret), secret) }
        assert.ok(!a.sent.some(s => s.split(' ')[1].includes(g.token)), 'the token is in no address of a request')

        await a.page.goto(origin + '/keys/'); await a.page.waitForSelector('#keys h3'); assert.match(await a.page.innerText('#keys'), /quarterly-tulips\.bin \(in your Google Drive\)/); assert.equal(await a.page.locator('[data-revoke]').count(), 0); assert.deepEqual([...a.faults, ...b.faults], [])
    })
    test('the trial of 605: a file that one device sent to Drive is listed on another, after a sign-in on /admin/drive-check/', async () => {
        const file = fileOf(3000), g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g), b = await visitor(g)
        await ready(a, file); await signIn(a); await send(a); const [made] = g.files.values()
        await b.page.goto(origin + '/admin/drive-check/'); const p = await popup(b, '#trial-sign-in'); await p.click('#yes')
        await says(b.page, '#trial-says', /One file that Send made in this Drive\./); assert.match(await b.page.innerText('#trial-files'), new RegExp(made.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        assert.deepEqual(elsewhere(b).filter(o => o !== new URL(g.base).origin), [], 'it reaches Google only'); await a.context.close(); await b.context.close()
    })
    test('piece E behind the stand-in: a persona kept in Drive; another device adds to it; a race is read and merged again; a stranger\'s change is refused and nothing is written', async () => {
        const g = await pretendGoogle({}), b = await visitor(g), { page } = b
        await page.goto(origin + '/admin/drive-check/'); const p = await popup(b, '#trial-sign-in'); await p.click('#yes'); await says(page, '#trial-says', /Send made in this Drive|No file that Send made/)
        await page.evaluate(async () => {          // the modules of the page itself: the token of google.js is in its memory
            const at = document.querySelector('script[src*="drive-check"]').src, mod = n => import(new URL(n, at).href)
            const [base, own, F, D, { loadApi }] = await Promise.all([mod('google.js'), mod('google-identity.mjs'), mod('identity-file.mjs'), mod('drive-identity.mjs'), mod('api.js')]), google = { ...base, ...own }, send = await loadApi()
            const keyOf = async () => { const pair = await send.keys.makeKeyPair(), k = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable: true }); return { fingerprint: k.fingerprint, privateKey: k.privateKey, publicText: await send.keys.publicKeyText(k.publicKey), created: new Date().toISOString() } }
            const k = await keyOf(), entry = (id, more = {}) => ({ id, kind: 'send-transfer', label: id + '.txt', endpoint: 'https://send.sgraph.ai', created: new Date().toISOString(), ...more })
            const mine = await F.write({ send, account: { name: 'Made Up', ends: 'never' }, keys: [k], contacts: [], ring: { entries: [entry('a1')] } })
            window.T = { google, F, D, send, k, keyOf, entry, mine, ...await D.keepInDrive({ send, google, mine, name: 'send-identity-Made-Up.txt' }) }
        })
        g.o.noContent = true; assert.match(await page.evaluate(async () => { try { await T.D.keepInDrive({ send: T.send, google: T.google, mine: T.mine, name: 'send-identity-Made-Up-2.txt' }); return 'kept' } catch (e) { return e.message } }), /./)
        assert.equal(g.files.size, 1, 'an upload that failed leaves no empty persona file behind (security round 250)')
        assert.equal(g.files.size, 1); const [f] = g.files.values(); assert.deepEqual(Object.keys(f.appProperties).sort(), ['id', 'kind', 'v']); assert.equal(f.appProperties.kind, 'send-identity'); assert.match(String(f.data), /^This file is a Send identity with its private keys\./)
        const run = code => page.evaluate(code)
        // another device adds a file sent; this one syncs and has both, and so has Drive
        await run(async () => { const { google, F, send, fileId, entry } = T, { text, revision } = await google.readIdentity(fileId), there = await F.parsed(text); there.sent.push(entry('b1')); await google.writeIdentity(fileId, await F.asText(there), revision) })
        assert.deepEqual(await run(async () => { const r = await T.D.sync({ send: T.send, google: T.google, mine: T.mine, fileId: T.fileId }); T.mine = r.file; return r.file.sent.map(e => e.id).sort() }), ['a1', 'b1'])
        assert.match(String(f.data), /"b1"/); assert.match(String(f.data), /"a1"/)
        // a race: another device writes between the read and the write; it is read and merged again, and nothing is lost
        g.o.other = file => { file.rev++ }; const before = g.log.filter(r => r.method === 'PATCH').length; await run(async () => { T.mine.sent.push(T.entry('c1')) })
        assert.deepEqual(await run(async () => (await T.D.sync({ send: T.send, google: T.google, mine: T.mine, fileId: T.fileId })).file.sent.map(e => e.id).sort()), ['a1', 'b1', 'c1']); assert.equal(g.log.filter(r => r.method === 'PATCH').length, before + 1, 'written once, after reading again')
        await run(async () => { await T.D.sync({ send: T.send, google: T.google, mine: T.mine, fileId: T.fileId }) }); assert.equal(g.log.filter(r => r.method === 'PATCH').length, before + 1, 'nothing new: not written again')
        // a stranger's change: refused whole, with its sentence, and Drive's copy is not written over
        const refused = async change => { const kept = Buffer.from(f.data); await change(); const said = await run(async () => { try { await T.D.sync({ send: T.send, google: T.google, mine: T.mine, fileId: T.fileId }); return 'synced' } catch (e) { return e.message } }); const patches = g.log.filter(r => r.method === 'PATCH').length; f.data = kept; return [said, patches] }
        const raw = code => run(`(async () => { const { google, F, fileId, mine } = T, { text, revision } = await google.readIdentity(fileId), x = await F.parsed(text); ${code}; await google.writeIdentity(fileId, JSON.stringify(x), revision) })()`)
        for (const [change, said] of [
            ["x.keys[0].encrypt.private = x.keys[0].encrypt.private.slice(0, 300) + (x.keys[0].encrypt.private[300] === 'A' ? 'B' : 'A') + x.keys[0].encrypt.private.slice(301)", /does not match its own public half|damaged/],
            ["x.keys[0].encrypt.public = mine.keys[0].encrypt.public.slice(0, 40) + 'AAAA' + mine.keys[0].encrypt.public.slice(44)", /does not match its own public half|damaged/],
            ["x.sent.push({ id: 'evil', kind: 'send-transfer', endpoint: 'https://made-up.example' })", /a server that Send does not use/]]) {
            const was = g.log.filter(r => r.method === 'PATCH').length + 1, [got, patches] = await refused(() => raw(change)); assert.match(got, said); assert.equal(patches, was, 'only the stranger\'s write, none of ours')
        }
        // other keys in Drive: never merged, it stops and asks
        const [other] = await refused(() => run(async () => { const { google, F, send, fileId, keyOf } = T, { revision } = await google.readIdentity(fileId), k2 = await keyOf(); await google.writeIdentity(fileId, await F.asText(await F.write({ send, account: { name: 'Made Up', ends: 'never' }, keys: [k2], contacts: [], ring: { entries: [] } })), revision) }))
        assert.match(other, /other keys in your Google Drive than in this browser\. Nothing was changed/)
        assert.ok(!JSON.stringify(await kept(b)).includes(g.token), 'no token in any storage'); await b.context.close()
    })
    test('#843 B: a key from before that came into the persona is not in its Drive copy, read back from Drive, and the page says so (security, 30 Dec)', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, a = await visitor(on, { accept: true }), { page } = a
        const old = await keyFromBackup(page); await page.goto(origin + '/login/'); await page.waitForSelector('#welcome-back', { timeout: 10000 }); await page.click('#bring-in'); await page.waitForSelector('#to-drive-page', { timeout: 10000 })
        await page.click('#to-drive-page'); await page.waitForSelector('#to-drive', { timeout: 10000 }); const p = await popup(a, '#to-drive'); await p.click('#yes')
        await says(page, '#drive-says', /Kept in your Google Drive too[\s\S]*Your key from before is not in it: it stays in this browser only\./)
        assert.equal(g.files.size, 1); const [f] = g.files.values(), text = Buffer.from(f.data).toString()
        assert.ok(text.length > 0, 'the copy is there'); assert.ok(!text.includes(old.print.slice(7)), 'and the key from before is not in it')
        assert.deepEqual(a.faults, [])
    })

    test('piece E on a page of its own: off, nothing of it shows; on, kept in Drive, taken in on another device, in step both ways, deleted in both; /login/ reaches nothing outside', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }
        const off = await visitor(g); await off.page.goto(origin + '/login/'); await off.page.waitForSelector('#start'); assert.equal(await off.page.locator('#from-drive').count(), 0); assert.equal(await off.page.isDisabled('#google'), true)
        await off.page.click('#start'); await off.page.waitForSelector('#mine'); assert.equal(await off.page.locator('#to-drive-page').count(), 0, 'the switch is off on the site')
        await off.page.goto(origin + '/login/drive/'); await off.page.waitForSelector('#drive-off'); await off.context.close()
        const a = await visitor(on, { accept: true }), b = await visitor(on, { accept: true })
        await a.page.goto(origin + '/login/'); await a.page.click('#start'); await a.page.waitForSelector('#to-drive-page', { timeout: 10000 })
        a.refuses = /www\.googleapis\.com\/drive\/v3\/about/; assert.equal(await a.page.evaluate(async () => { try { await fetch('https://www.googleapis.com/drive/v3/about'); return 'reached' } catch { return 'refused' } }), 'refused', '/login/ reaches nothing outside (security round 252)')
        assert.doesNotMatch(await a.page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]').content), /googleapis/)
        await a.page.click('#to-drive-page'); await a.page.waitForSelector('#to-drive', { timeout: 10000 })
        assert.match(await a.page.innerText('#drive-risk'), /not encrypted[\s\S]*Google can read it[\s\S]*our other sites that share this sign-in[\s\S]*copy it to its disk[\s\S]*shared by mistake/)
        const pa = await popup(a, '#to-drive'); await pa.click('#yes'); await says(a.page, '#drive-says', /Kept in your Google Drive too/)
        assert.equal(g.files.size, 1); const [f] = g.files.values(); assert.equal(f.appProperties.kind, 'send-identity'); assert.match(f.name, /^send-identity-[\p{L}\p{N}-]+-\d{4}-\d\d-\d\d\.txt$/u)
        await b.page.goto(origin + '/login/'); await b.page.waitForSelector('#from-drive'); const pb = await popup(b, '#from-drive'); await pb.click('#yes'); await b.page.waitForSelector('[data-drive-file]'); await b.page.click('[data-drive-file]'); await areaOf(b.page)
        const print = async p => { await p.goto(origin + '/keys/'); await p.waitForSelector('#my-key [data-key]', { timeout: 10000 }); return p.getAttribute('#my-key [data-key]', 'data-key') }
        assert.equal(await print(b.page), await print(a.page), 'the same persona, the same key, on both')
        await b.page.evaluate(() => { const id = JSON.parse(localStorage.getItem('send.sgit.ai.accts'))[0].id, k = `send.sgit.ai.acct.${id}/send.sgit.ai.keyring.v1`, r = JSON.parse(localStorage.getItem(k) ?? '{"version":1,"entries":[]}'); r.entries.push({ id: 'from-b', kind: 'send-transfer', label: 'from-b.txt', endpoint: 'https://send.sgraph.ai', created: new Date().toISOString() }); localStorage.setItem(k, JSON.stringify(r)) })
        for (const v of [b, a]) { await v.page.goto(origin + '/login/drive/'); v.page.once('popup', () => assert.fail('signed in already (#658)')); await v.page.click('#drive-sync')          // b signed in before it had this persona: the sign-in is kept with it since #937
            await says(v.page, '#drive-says', /In step with your Google Drive/) }
        assert.ok((await a.page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.endsWith('/send.sgit.ai.keyring.v1')).map(([, v]) => v).join(''))).includes('from-b'), 'what the other device added is here')
        await a.page.click('#delete-both'); await says(a.page, '#drive-says', /Deleted, here and in your Google Drive/)
        assert.equal(g.files.size, 0, 'deleted from Drive for good, not into the bin'); assert.equal(await a.page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts') ?? '[]').length), 0)
        await b.page.goto(origin + '/login/'); await b.page.click('#remove'); await b.page.waitForSelector('#end-drive'); assert.match(await b.page.innerText('#end-drive'), /Delete it here leaves it there/)
        for (const v of [a, b]) assert.ok(!JSON.stringify(await kept(v)).includes(g.token), 'no token in any storage')
        await a.context.close(); await b.context.close()
    })
    test('a new persona kept in Drive from its first minute: from the card on /login/, one press and the Google window; its sign-in is its own; who does not agree has no persona, and can try again (#937)', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, a = await visitor(on, { accept: true }), { page } = a
        await page.goto(origin + '/login/'); await page.waitForSelector('a#from-drive', { timeout: 10000 }); assert.equal(await page.locator('#google, #google-says').count(), 0); assert.match(await page.innerText('.login-ways'), /Google can read it, and so can whoever gets into your Google account, and our other sites that share this sign-in/)
        const p = await popup(a, '#from-drive'); await page.waitForSelector('#start-drive'); await says(page, '#drive-says', /Choose a Google account in the window of Google/); assert.match(await page.innerText('#drive-risk'), /not encrypted[\s\S]*our other sites[\s\S]*Whoever reads it can be you/); assert.match(await page.getAttribute('#drive-risk a', 'href'), /\/learn\/security\/#persona-in-drive$/)
        assert.equal(g.files.size, 0, 'nothing in Drive before the person agrees'); assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.google.asked')), null, 'the note is taken once'); await p.click('#yes'); await areaOf(page); assert.equal(g.files.size, 1)
        const all = await page.evaluate(() => ({ accts: JSON.parse(localStorage.getItem('send.sgit.ai.accts')), signed: Object.keys(localStorage).filter(k => k.endsWith('send.sgit.ai.google.signed')) })); assert.equal(all.accts.length, 1); assert.ok(all.accts[0].drive.fileId); assert.deepEqual(all.signed, [`send.sgit.ai.acct.${all.accts[0].id}/send.sgit.ai.google.signed`], 'the sign-in is kept with the persona, and nowhere else')
        assert.match(String([...g.files.values()][0].data), /BEGIN|private/i); await page.click('#to-drive-page'); await page.waitForSelector('#drive-kept')
        const b = await visitor(on, { accept: true }); await b.page.goto(origin + '/login/drive/'); const no = await popup(b, '#start-drive'); await no.click('#no'); await says(b.page, '#drive-says', /You did not agree/); assert.equal(await b.page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts') ?? '[]').length), 0, 'nothing was made'); assert.equal(g.files.size, 1)
        const yes = await popup(b, '#start-drive'); await yes.click('#yes'); await b.page.waitForSelector('#make-new'); assert.equal(await b.page.locator('[data-drive-file]').count(), 1, 'the one of this account comes first'); await b.page.click('#make-new'); await areaOf(b.page); assert.equal(g.files.size, 2)
        assert.deepEqual([...a.faults, ...b.faults], []); await a.context.close(); await b.context.close()
    })
    test('the window of Google opens in the press itself, also at the first press of a visit: Safari blocks one that opens after something was waited for (Dinis Cruz, 29 December 2026)', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }
        const press = async (at, words) => {
            const v = await visitor(on, { accept: true }), { page } = v
            await page.addInitScript(() => { const open = window.open; window.opened = []; window.open = (...a) => { const e = window.event, real = e?.type === 'click' && e.isTrusted; window.opened.push(real); return real ? open.apply(window, a) : null } })          // as Safari
            await page.goto(origin + '/login/drive/'); const p = await popup(v, at); assert.deepEqual(await page.evaluate(() => window.opened), [true]); return { v, page, p, words }
        }
        const a = await press('#start-drive'); a.page.once('popup', () => assert.fail('one press, one window')); await a.p.click('#yes'); await areaOf(a.page)
        await a.page.goto(origin + '/sent/'); await says(a.page, '.sg-lead', /in the file of this persona in your Google Drive, where Google can read it/)
        const b = await press('#from-drive'); await b.p.close(); await says(b.page, '#drive-says', /looks closed. If you closed it, press the button again/)
        const again = await popup(b.v, '#from-drive'); await again.click('#yes'); await b.page.waitForSelector('[data-drive-file]'); await b.page.click('[data-drive-file]'); await areaOf(b.page)
        assert.deepEqual([...a.v.faults, ...b.v.faults], []); await a.v.context.close(); await b.v.context.close()
    })
    test('personas in Drive are for everybody: the risk stands on the card and beside the buttons, before the Google window, and says which sites; no trial is left (Dinis Cruz, 29 December 2026)', async () => {
        assert.match(await readFile(path.join(CODE, 'app/google-config.js'), 'utf8'), /^    identities: true,/m)
        const v = await visitor(null), { page } = v; await page.goto(origin + '/login/'); await page.waitForSelector('a#from-drive'); assert.match(await page.innerText('[aria-labelledby=way-google]'), /has your keys in it, and it is not encrypted: Google can read it, and so can whoever gets into your Google account, and our other sites that share this sign-in/)
        await page.goto(origin + '/login/drive/?new'); await page.waitForSelector('#start-drive'); const risk = await page.innerText('#drive-risk'); assert.match(risk, /has your keys in it, and it is not encrypted[\s\S]*Whoever reads it can be you/)
        assert.ok(await page.evaluate(() => !!(document.querySelector('#drive-risk').compareDocumentPosition(document.querySelector('#start-drive')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'the risk comes before the button'); assert.deepEqual(elsewhere(v), [], 'Google hears nothing before a press'); assert.equal(await page.getAttribute('#browser-instead', 'href'), '/login/', 'the way without Google stands beside it')
        await page.click('#which-sites'); await page.waitForURL(/\/learn\/security\/#persona-in-drive$/); const text = await page.innerText('main'); assert.match(text, /it is not encrypted[\s\S]*every site that shares this sign-in/); assert.match(text, /There can be more addresses in the same Google project than these/)
        await page.goto(origin + '/about/privacy/'); assert.match(await page.innerText('main'), /A persona that you keep in your Drive is a file with its keys, not encrypted/); assert.equal((await page.goto(origin + '/login/drive/trial/')).status(), 404); assert.deepEqual(v.faults.filter(f => !/404/.test(f)), []); await v.context.close()
    })
    test('Google\'s button and signs, by its rules: its words, its G and colours, light in the dark look too; no picture or code from Google; and the page Why Google Drive? (#865)', async () => {
        const g = await pretendGoogle({}), v = await visitor({ settings: { ...g.settings, identities: true } }, { colorScheme: 'dark' }), { page } = v, asked = []; page.on('request', r => { if (!r.url().startsWith(origin) && !/^(blob|data):/.test(r.url())) asked.push(r.url()) })
        const seen = at => page.$eval(at, b => { const c = getComputedStyle(b), i = b.querySelector('img'); return { text: b.innerText, bg: c.backgroundColor, ink: c.color, edge: c.borderTopColor, g: new URL(i.src).pathname.replace(/^\/r\/\w+/, ''), loaded: i.complete && i.naturalWidth === 80, square: i.clientWidth === i.clientHeight, tall: b.getBoundingClientRect().height >= 44 } })
        const right = text => ({ text, bg: 'rgb(255, 255, 255)', ink: 'rgb(31, 31, 31)', edge: 'rgb(116, 119, 117)', g: '/assets/google/g.png', loaded: true, square: true, tall: true }), done = () => page.waitForFunction(() => [...document.querySelectorAll('.g-btn img')].every(i => i.complete && i.naturalWidth) && getComputedStyle(document.querySelector('.g-btn')).display === 'inline-flex')
        await page.goto(origin + '/login/'); await page.waitForSelector('a#from-drive'); await done(); assert.deepEqual(await seen('#from-drive'), right('Continue with Google')); assert.equal(await page.getAttribute('#why-google', 'href'), '/learn/google-drive/'); await look(page, 'google-card')
        await page.goto(origin + '/login/drive/'); await page.waitForSelector('#start-drive'); await done(); assert.deepEqual(await seen('#start-drive'), right('Continue with Google')); assert.deepEqual(await seen('#from-drive'), right('Sign in with Google')); await look(page, 'google-first')
        await page.click('#why-google'); await page.waitForURL(/\/learn\/google-drive\/$/); const text = await page.innerText('main'); assert.ok(text.indexOf('What you should know too') > 0); assert.match(text, /Google did not make, check or recommend Send\./); assert.match(text, /share this sign-in/); await look(page, 'google-why')
        for (const f of (await import('node:fs')).readdirSync(path.join(CODE, 'app'))) if (/\.m?js$/.test(f) && f !== 'google-button.js') assert.doesNotMatch(await readFile(path.join(CODE, 'app', f), 'utf8'), /google\/g\.png|class: 'g-btn/, f + ' takes the button from google-button.js')
        assert.deepEqual(asked.filter(u => /google|gstatic/.test(u)), []); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('from "A new persona", with one in use: Continue with Google makes a new one in the account that is chosen, and the one from before is not touched; an account that has some shows them first; the same one is never taken twice (#937, Dinis Cruz, 30 December 2026)', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, v = await visitor(on, { accept: true }), { page } = v
        const all = () => page.evaluate(() => ({ accts: JSON.parse(localStorage.getItem('send.sgit.ai.accts')), signed: Object.keys(localStorage).filter(k => k.endsWith('send.sgit.ai.google.signed')).sort() }))
        await page.goto(origin + '/login/'); await page.click('#start'); await page.waitForSelector('#mine'); const [before] = (await all()).accts
        await page.goto(origin + '/login/?new'); await page.waitForSelector('a#from-drive'); assert.match(await page.innerText('[aria-labelledby=way-google]'), /This makes a new persona, kept in your Google Drive\. If one is there already, you choose\./, 'what follows is said before Google opens (security)'); const p = await popup(v, '#from-drive'); assert.match(p.url(), /prompt=select_account/, 'Google asks which account'); await page.waitForURL(/login\/drive\/$/); await p.click('#yes'); const first = await areaOf(page)
        let now = await all(); assert.equal(now.accts.length, 2); assert.deepEqual(now.accts.find(a => a.id === before.id), before, 'the persona from before is as it was'); const made = now.accts.find(a => a.id !== before.id); assert.equal(first, made.name); assert.ok(made.drive.fileId); assert.equal(g.files.size, 1); assert.deepEqual(now.signed, [`send.sgit.ai.acct.${made.id}/send.sgit.ai.google.signed`], 'the sign-in is of the new one')
        assert.equal(first, 'You', 'no name was typed and none was shown (security)'); assert.equal(await page.innerText('#drive-who'), 'm…@example.com'); assert.ok(await page.$eval('#to-where.in-drive img', i => i.decode().then(() => new URL(i.src).pathname.endsWith('/assets/google/drive.png'))), 'the mark of Drive stands beside it'); await look(page, 'account-top-1280'); await page.setViewportSize({ width: 320, height: 700 }); await look(page, 'account-top-320'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await page.setViewportSize({ width: 1280, height: 800 }); await page.click('.ni-you .nl'); await page.waitForSelector('.persona-who img'); assert.deepEqual(await page.locator('.persona-who').allInnerTexts(), ['m…@example.com'], 'and in the menu, for the one that is kept there'); await look(page, 'account-menu-1280'); await page.keyboard.press('Escape'); assert.equal(made.drive.who, 'm…@example.com'); assert.ok(!(await kept(v)).includes('maren'), 'no more of the address is kept'); assert.doesNotMatch(String([...g.files.values()][0].data), /example\.com/, 'and nothing of it is in the file of the persona')
        // the account has one now: it is shown, and a second new one is a press of its own
        await page.goto(origin + '/login/?new'); await page.waitForSelector('a#from-drive'); await (await popup(v, '#from-drive')).click('#yes'); await page.waitForSelector('#make-new'); assert.match(await page.innerText('#drive-files li'), new RegExp(`^${made.name} since \\d+ \\w+ \\d{4}`)); assert.equal((await all()).accts.length, 2, 'nothing is made before a press')
        await page.click('[data-drive-file]'); assert.equal(await areaOf(page), made.name); assert.equal((await all()).accts.length, 2, 'the one that is here already is taken, and no copy of it')
        await page.goto(origin + '/login/?new'); await page.waitForSelector('a#from-drive'); await (await popup(v, '#from-drive')).click('#yes'); await page.fill('#new-name', 'Quiet Heron'); await page.click('#make-new'); assert.equal(await areaOf(page), 'Quiet Heron'); now = await all(); assert.equal(now.accts.length, 3); assert.equal(g.files.size, 2)
        await ready(v); await page.waitForSelector('#signed-as:not(.hidden)'); await page.dispatchEvent('#google-sign-out', 'click'); await page.waitForFunction(() => !JSON.parse(localStorage.getItem('send.sgit.ai.accts')).at(-1).drive.who, null, { timeout: 5000 }); assert.ok((await all()).accts.at(-1).drive.fileId, 'disconnected: which account it was goes, and the file stays known')
        // a window that is blocked: the page after it offers the press
        await page.goto(origin + '/login/?new'); await page.waitForSelector('a#from-drive'); await page.evaluate(() => { window.open = () => null }); await page.click('#from-drive'); await page.waitForSelector('#start-drive'); assert.match(await page.innerText('#drive-makes'), /This makes a new persona/); assert.equal(await page.locator('#drive-kept').count(), 0, 'not the page of the persona in use'); assert.equal((await popup(v, '#start-drive')).url().includes('prompt=select_account'), true)
        assert.ok(!JSON.stringify(await kept(v)).includes(g.token), 'no token in any storage'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a Google Drive that is connected is chosen first, also with an access key of our server; not connected, our server is; and who chooses keeps the choice (#936, Dinis Cruz, 30 December 2026)', async () => {
        const g = await pretendGoogle({}), v = await visitor(g, { server: true, token: true }), { page } = v, way = () => page.evaluate(() => document.querySelector('input[name=where]:checked').value), again = async () => { await page.goto(origin + '/send/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#file', fileOf(5)); await page.waitForSelector('#send-form[data-stage="file"]') }
        await again(); const withKey = await way(); await ready(v); await signIn(v); await again(); assert.deepEqual([withKey, await way()], ['transfer', 'google'])
        await page.click('label:has(input[name=via][value=transfer])'); assert.equal(await way(), 'transfer'); await page.setInputFiles('#file', fileOf(6)); await page.waitForTimeout(200); assert.equal(await way(), 'transfer', 'a choice stands'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('in step by itself (#866 step 2): offered in a trial only; after a send the persona in Drive has it, and another device gets it when it opens Send; a failed write is said, with Try again; a new name travels', async () => {
        const file = fileOf(700), g = await pretendGoogle({ size: lockedSize(file) }), on = { settings: { ...g.settings, identities: true } }, a = await visitor(on, { accept: true }), b = await visitor(on, { accept: true })
        const data = () => JSON.parse(String([...g.files.values()].find(f => f.appProperties?.kind === 'send-identity').data).replace(/^[\s\S]*?\n(?=\{)/, '')), rev = () => [...g.files.values()].find(f => f.appProperties?.kind === 'send-identity').rev ?? 0
        await a.page.goto(origin + '/login/drive/'); await (await popup(a, '#start-drive')).click('#yes'); await areaOf(a.page); await a.page.click('#to-drive-page'); await a.page.waitForSelector('#drive-sync'); assert.equal(await a.page.locator('#in-step').count(), 0, 'nobody is offered it yet')
        await a.page.goto(origin + '/login/drive/?try=in-step'); await a.page.waitForSelector('#in-step'); assert.equal(await a.page.isChecked('#in-step'), false, 'the person switches it on'); assert.match(await a.page.innerText('#in-step-says'), /can change your contacts here, and which ones say that you compared them/, 'said before the switch (security)'); await a.page.check('#in-step'); await says(a.page, '#drive-says', /In step with your Google Drive/); assert.match(await a.page.innerText('#in-step-last'), /Last in step on/)
        await b.page.goto(origin + '/login/drive/?try=in-step'); await (await popup(b, '#from-drive')).click('#yes'); await b.page.click('[data-drive-file]'); await areaOf(b.page); await b.page.click('#to-drive-page'); await b.page.check('#in-step'); await says(b.page, '#drive-says', /In step/)
        await ready(a, file); await a.page.waitForSelector('#signed-as:not(.hidden)'); const full = r => r.request().method() === 'PATCH' ? r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ error: { code: 403, errors: [{ reason: 'storageQuotaExceeded' }] } }) }) : r.fallback(); await a.context.route(g.base + '/upload/files/**', full); await a.page.click('#go'); await a.page.waitForSelector('#result:not(.hidden)'); await says(a.page, '#step-says', /is not in step/); assert.equal(await a.page.innerText('#step-again'), 'Try again'); assert.equal(data().sent.length, 0)
        await a.page.goto(origin + '/login/'); await says(a.page, '#in-step-says', /Something here is not in your Google Drive yet/); await a.context.unroute(g.base + '/upload/files/**', full); const last = () => a.page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.endsWith('in-step.last'))[1]).at), then = await last(); await ready(a)
        for (let i = 0; i < 100 && await last() === then; i++) await a.page.waitForTimeout(100); assert.equal(data().sent.length, 1, 'the next page that may reach Google takes it'); const before = rev()
        await a.page.goto(origin + '/login/'); await says(a.page, '#in-step-says', /keeps itself in step/); await a.page.click('#rename'); await a.page.fill('#identity-name', 'Quiet Heron'); await a.page.click('#save-name')
        await ready(a, fileOf(700)); await a.page.waitForSelector('#signed-as:not(.hidden)'); await a.page.click('#go'); await says(a.page, '#step-says', /has it too/); assert.equal(data().sent.length, 2); assert.equal(data().identity.name, 'Quiet Heron'); assert.ok(rev() > before)
        await b.page.evaluate(() => { const [k, v] = Object.entries(localStorage).find(([k]) => k.endsWith('in-step.last')); localStorage.setItem(k, JSON.stringify({ ...JSON.parse(v), at: new Date(Date.now() - 120000).toISOString() })) }); const quiet = rev()
        await ready(b); await b.page.waitForFunction(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.endsWith('/send.sgit.ai.keyring.v1'))?.[1] ?? '{"entries":[]}').entries.length === 2, null, { timeout: 10000 }); await b.page.goto(origin + '/login/'); await b.page.waitForSelector('#mine'); assert.equal(await b.page.innerText('#mine'), 'Quiet Heron', 'the new name came along, and was not written over'); assert.equal(rev(), quiet, 'nothing new there: nothing is written')
        assert.deepEqual([...a.faults, ...b.faults].filter(f => !/403/.test(f)), []); await a.context.close(); await b.context.close()
    })
    test('in step: what a person does while it runs is not lost: a file sent, one forgotten, a contact added; and it is taken the next time', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, v = await visitor(on, { accept: true }), { page } = v
        await page.goto(origin + '/login/drive/'); await (await popup(v, '#start-drive')).click('#yes'); await areaOf(page); await page.goto(origin + '/login/drive/'); await page.waitForSelector('#drive-sync')
        const got = await page.evaluate(async () => {
            const at = document.querySelector('script[src*="login-drive"]').src, mod = n => import(new URL(n, at).href), [S, A, G, I, N] = await Promise.all(['drive-step.mjs', 'accounts.mjs', 'google.js', 'identity-store.mjs', 'in-step.mjs'].map(mod)); await G.ready
            const a = A.current(), entry = id => ({ id, kind: 'send-transfer', label: id + '.txt', endpoint: 'https://send.sgraph.ai', created: new Date().toISOString() }), ring = () => JSON.parse(a.storage.getItem(A.RING) ?? '{"entries":[]}').entries, put = l => a.storage.setItem(A.RING, JSON.stringify({ version: 1, entries: l }))
            put([entry('one'), entry('two')]); const t = await S.tools(G), write = t.google.writeIdentity, { publicKey } = await t.send.keys.makeKeyPair(), friend = { name: 'Made-up Maren', fingerprint: await t.send.keys.fingerprint(publicKey), publicText: await t.send.keys.publicKeyText(publicKey), card: null, compared: null, comparedCard: null, mineCard: null, created: new Date().toISOString() }
            t.google.writeIdentity = async (...x) => { put([...ring().filter(e => e.id !== 'one'), entry('three')]); A.removed(a.storage, 'sent', 'one'); const d = await I.db(a.keys, true), tx = d.transaction('contacts', 'readwrite'); tx.objectStore('contacts').put(friend); await I.done(tx); d.close(); return write(...x) }
            const r = await S.step(t, a), first = ring().map(e => e.id).sort(), ahead = await N.isAhead(A.current()); t.google.writeIdentity = write; const r2 = await S.step(t, a); return { first, ahead, more: [r.more, r2.more], second: ring().map(e => e.id).sort(), after: await N.isAhead(A.current()), drive: r2.file.sent.map(e => e.id).sort(), people: [(await I.contactsIn(a.keys)).map(c => c.name), r2.file.contacts.map(c => c.name)] }
        })
        assert.deepEqual(got, { first: ['three', 'two'], ahead: true, more: [true, false], second: ['three', 'two'], after: false, drive: ['three', 'two'], people: [['Made-up Maren'], ['Made-up Maren']] }); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('in step: the language of a persona goes to Drive and comes from it; a look that an older page wrote there, with no language, takes none away; one that is not ours is not taken (#74)', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, v = await visitor(on, { accept: true }), { page } = v
        await page.goto(origin + '/login/drive/'); await (await popup(v, '#start-drive')).click('#yes'); await areaOf(page); await page.goto(origin + '/login/drive/'); await page.waitForSelector('#drive-sync')
        const got = await page.evaluate(async () => {
            const at = document.querySelector('script[src*="login-drive"]').src, mod = n => import(new URL(n, at).href), [S, A, G, L] = await Promise.all(['drive-step.mjs', 'accounts.mjs', 'google.js', 'persona-lang.mjs'].map(mod)); await G.ready
            const a = A.current(), t = await S.tools(G), id = a.drive.fileId, here = () => A.current().look, paint = () => JSON.parse(a.storage.getItem(A.LOOK)).lang ?? null, file = async () => { const { text, revision } = await t.google.readIdentity(id); return { json: JSON.parse(text.slice(text.indexOf('\n{') + 1)), revision } }
            /** What another device writes there: its look. */
            const other = async change => { const { json, revision } = await file(); json.identity.look = change(json.identity.look); await t.google.writeIdentity(id, await t.F.asText(json), revision) }
            const out = {}; await S.step(t, a); out.none = [(await file()).json.identity.look.lang ?? null, paint()]
            L.keep('pt'); await S.step(t, a); out.gone = [(await file()).json.identity.look.lang, paint()]
            await other(l => ({ ...l, lang: 'en' })); await S.step(t, a); out.came = [here().lang, paint()]
            await other(({ lang, ...l }) => ({ ...l, colour: 'rose' })); await S.step(t, a); out.older = [here().lang, paint(), here().colour]
            await other(l => ({ ...l, lang: '../x', colour: 'slate' })); await S.step(t, a); out.strange = [here().lang, paint(), here().colour]; return out
        })
        assert.deepEqual(got, { none: [null, null], gone: ['pt', 'pt'], came: ['en', 'en'], older: ['en', 'en', 'rose'], strange: ['en', 'en', 'slate'] }); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('switched off again: no card, button, section or risk of it is left on /login/ and /login/drive/, nothing asks Google, and who has a file in Drive is told where it is', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, a = await visitor(on, { accept: true }), { page } = a
        await page.goto(origin + '/login/drive/'); const p = await popup(a, '#start-drive'); await p.click('#yes'); await areaOf(page); const [file] = g.files.values(), asked = g.log.length
        await a.context.addInitScript(s => { try { localStorage.setItem('send.sgit.ai.google-test', s) } catch { /* the pretend Google's own page */ } }, JSON.stringify({ ...g.settings, identities: false }))          // after the first script, so this one stands
        await page.goto(origin + '/login/drive/'); await page.waitForSelector('#drive-off'); assert.equal(await page.locator('#drive-page button').count(), 0); assert.match(await page.innerText('#drive-left'), /still in your Google Drive, with its keys\. Open it there, and delete it\. The persona stays/); assert.equal(await page.getAttribute('#drive-left a', 'href'), `https://drive.google.com/file/d/${file.id}/view`)
        await page.goto(origin + '/login/'); await page.waitForSelector('#mine'); await page.waitForTimeout(300); assert.equal(await page.locator('#to-drive-page').count(), 0); assert.equal(g.log.length, asked, 'nothing asks Google'); assert.equal(g.files.size, 1, 'and nothing of the person is deleted')
        const v = await visitor(g); await v.page.goto(origin + '/login/'); await v.page.waitForSelector('#start'); await v.page.waitForTimeout(300); assert.equal(await v.page.locator('#from-drive').count(), 0); assert.equal(await v.page.isDisabled('#google'), true); assert.match(await v.page.textContent('#what-can-go-wrong'), /when that comes/); await v.page.goto(origin + '/login/drive/'); await v.page.waitForSelector('#drive-off'); assert.equal(await v.page.locator('#drive-left').count(), 0)
        assert.deepEqual([...a.faults, ...v.faults], []); await a.context.close(); await v.context.close()
    })
    test('a persona brought in from Drive: the sign-in after it is kept with that persona, and not outside of it', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, a = await visitor(on, { accept: true }), b = await visitor(on, { accept: true })
        await a.page.goto(origin + '/login/drive/'); const pa = await popup(a, '#start-drive'); await pa.click('#yes'); await areaOf(a.page)
        await b.page.goto(origin + '/login/drive/'); const pb = await popup(b, '#from-drive'); await pb.click('#yes'); await b.page.click('[data-drive-file]'); await areaOf(b.page); await b.page.click('#to-drive-page'); await b.page.waitForSelector('#drive-sync'); b.page.once('popup', () => assert.fail('signed in already (#658)')); await b.page.click('#drive-sync'); await says(b.page, '#drive-says', /In step/)
        const at = await b.page.evaluate(() => Object.keys(localStorage).filter(k => k.endsWith('send.sgit.ai.google.signed'))); assert.equal(at.length, 1); assert.match(at[0], /^send\.sgit\.ai\.acct\./); await a.context.close(); await b.context.close()
    })
    test('a browser that took a persona while its file had no key never writes it over the one in Drive, which has one: the press is not there, the program refuses it too, and it can take that one (cl-1.send.qa, cl-1.send.persona)', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, a = await visitor(on, { accept: true }), b = await visitor(on, { accept: true })
        await a.page.goto(origin + '/login/drive/'); await (await popup(a, '#start-drive')).click('#yes'); await areaOf(a.page); const f = [...g.files.values()].at(-1), whole = f.data, text = String(whole), at = text.indexOf('\n{') + 1, print = JSON.parse(text.slice(at)).keys[0].fingerprint
        const none = JSON.stringify({ ...JSON.parse(text.slice(at)), keys: [] }, null, 2); f.data = Buffer.from(text.slice(0, at).replace(/^sha256: .*$/m, 'sha256: ' + createHash('sha256').update(none).digest('hex')) + none + '\n'); f.rev++          // as such a file was made until v0.2.75
        await b.page.goto(origin + '/login/drive/'); await (await popup(b, '#from-drive')).click('#yes'); await b.page.click('[data-drive-file]'); await areaOf(b.page); f.data = whole; f.rev++; const rev = f.rev          // and then the first browser brought its key
        await b.page.goto(origin + '/login/drive/'); await b.page.click('#drive-sync'); await b.page.waitForSelector('#keys-choice'); assert.match(await b.page.innerText('#keys-choice'), /has a key, and this one has none yet/); assert.equal(await b.page.locator('#keys-mine').count(), 0)
        const said = await b.page.evaluate(async () => { const src = document.querySelector('script[src*="login-drive"]').src, mod = n => import(new URL(n, src).href), [S, A, G] = await Promise.all(['drive-step.mjs', 'accounts.mjs', 'google.js'].map(mod)), t = await S.tools(G), me = A.current(); return t.D.overwrite({ send: t.send, google: t.google, mine: await S.mineNow(t, me), fileId: me.drive.fileId }).then(() => 'written', e => e.code) })
        assert.equal(said, 'ENOKEYS'); assert.equal(f.rev, rev, 'nothing was written'); await b.page.click('#keys-theirs'); await says(b.page, '#drive-says', /is here, from your Google Drive/); assert.ok(String(f.data).includes(print)); assert.deepEqual([...a.faults, ...b.faults], []); await a.context.close(); await b.context.close()
    })
    test('piece E, the keys in Drive are not these: the person chooses, either Drive\'s as another persona or this one written over Drive\'s (conductor)', async () => {
        const g = await pretendGoogle({}), on = { settings: { ...g.settings, identities: true } }, people = []
        const keep = async () => { const v = await visitor(on, { accept: true }); people.push(v); await v.page.goto(origin + '/login/'); await v.page.click('#start'); await v.page.waitForSelector('#to-drive-page', { timeout: 10000 }); await v.page.click('#to-drive-page'); await v.page.waitForSelector('#to-drive', { timeout: 10000 }); const p = await popup(v, '#to-drive'); await p.click('#yes'); await says(v.page, '#drive-says', /Kept in your Google Drive too/); return [v, [...g.files.values()].at(-1)] }
        const [a, fa] = await keep(), [b, fb] = await keep(), [c, fc] = await keep()
        const print = async p => { await p.goto(origin + '/keys/'); await p.waitForSelector('#my-key [data-key]', { timeout: 10000 }); return p.getAttribute('#my-key [data-key]', 'data-key') }
        const pb = await print(b.page), pc = await print(c.page)
        const clash = async v => { await v.page.goto(origin + '/login/drive/'); v.page.once('popup', () => assert.fail('signed in already (#658)')); await v.page.click('#drive-sync'); await says(v.page, '#drive-says', /other keys in your Google Drive than in this browser/); await v.page.waitForSelector('#keys-choice') }
        fa.data = Buffer.from(fb.data); await clash(a); await a.page.click('#keys-theirs'); await says(a.page, '#drive-says', /from your Google Drive/)
        assert.equal(await a.page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts')).length), 2, 'the one in Drive comes in beside this one'); assert.equal(await print(a.page), pb, 'and it is the one with the keys from Drive')
        fc.data = Buffer.from(fb.data); await clash(c); await c.page.click('#keys-mine'); await says(c.page, '#drive-says', /Your Google Drive has this browser's persona now/)
        assert.ok(String(fc.data).includes(pc) && !String(fc.data).includes(pb), 'this browser\'s persona is in Drive now')
        for (const v of people) await v.context.close()
    })
    test('take it back with no connection: the page says so in plain words, takes nothing back, and opens no window; back online, one press takes it back', async () => {
        const file = fileOf(800), g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g, { viewport: { width: 390, height: 844 } })
        await ready(a, file); await signIn(a); await send(a); let windows = 0; a.context.on('page', () => windows++)
        await a.page.click('.take-back > summary'); await a.context.setOffline(true); await a.page.click('#take-back')
        await says(a.page, '#take-back-says', /^There is no connection now\. Nothing was taken back yet: connect again, and press once more\.$/)
        assert.equal(windows, 0, 'no Google window'); const [f] = g.files.values(); assert.ok(!f.trashed, 'nothing was taken back'); assert.ok(await a.page.isEnabled('#take-back'), 'the button can be pressed again')
        await a.context.setOffline(false); await a.page.click('#take-back'); await says(a.page, '#result', /does not open any more/)
    })
    test('take it back: the link stops, the file is in the bin, the keys page says so; and signing out ends the sign-in at Google', async () => {
        const file = fileOf(3000), g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g), b = await visitor(g)
        await ready(a, file); await signIn(a); await send(a); const key = await a.page.innerText('#key-apart'), link = await a.page.textContent('#address-link'); assert.match(link, /#g\.[\w-]+$/); assert.match(key, /^[\w-]{43}$/)
        await b.page.goto(link); await asText(b.page); await b.page.click('#get'); await says(b.page, '#progress', /paste the key first/)
        await b.page.fill('#key', 'A'.repeat(43)); await b.page.click('#get'); await says(b.page, '#progress', /This key does not open the file/)
        await b.page.fill('#key', key); const d = await openAndSave(b.page); assert.ok(d.body.equals(file.buffer))
        await a.page.click('.take-back > summary').then(() => a.page.click('#take-back')); await says(a.page, '#result', /does not open any more. The encrypted file is in the bin/); const [f] = g.files.values(); assert.ok(f.trashed && !f.permissions.some(p => p.type === 'anyone'))
        const order = g.log.filter(r => ['DELETE', 'PATCH'].includes(r.method)).map(r => r.method); assert.deepEqual(order, ['DELETE', 'PATCH'], 'the sharing stops first')
        await b.page.reload(); await asText(b.page); await b.page.fill('#key', key); await b.page.click('#get'); await says(b.page, '#progress', /not shared any more[\s\S]*taken it back/)
        await a.page.click('#signed-as > summary'); await a.page.click('#signed-out'); await says(a.page, '#google-says', /Disconnected here: nothing changed on your other devices or in Drive\. The sign-in ends at Google within the hour\. On a shared computer, sign out of Google too\./); assert.deepEqual(g.revoked, [], 'signing out never revokes: that would end it on every device (#511)'); assert.equal(await a.page.innerText('#go'), 'Sign in with Google and send', 'signed out: the one button signs in again (#385)')
        await a.page.goto(origin + '/keys/'); await a.page.waitForSelector('#keys h3'); assert.match(await a.page.innerText('#keys'), /taken back/); assert.deepEqual([...a.faults, ...b.faults], [])
    })
    test('with a passphrase: the words are asked for before anything is fetched, and the bare key is nowhere', async () => {
        const file = fileOf(3000), g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g), b = await visitor(g), { page } = b
        await ready(a, file); await choice(a.page, 'input[name=who][value=passphrase]'); const words = await a.page.inputValue('#phrase'); await signIn(a); const link = await send(a), part = link.split('/').at(-1); assert.match(link, /#g\.[\w-]+\/s\.[\w-]+$/)
        assert.match(await a.page.innerText('#result'), /tell them the passphrase, another way/); const bare = await api.secret.openKey(part, { passphrase: words }), ring = await a.page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1')); assert.match(bare, /^[\w-]{43}$/); assert.match(ring, /quarterly-tulips\.bin \(with a passphrase\) \(in your Google Drive\)/)
        await page.goto(link); await page.waitForSelector('#unlock-phrase'); assert.ok(await page.isHidden('#get')); await page.fill('#unlock-phrase', 'other words'); await page.click('#unlock button'); await says(page, '#unlock-says', /did not open/); assert.deepEqual(elsewhere(b), [], 'nothing was fetched')
        await page.fill('#unlock-phrase', words); const d = await openAndSave(page, () => page.click('#unlock button')); assert.equal(d.name, file.name); assert.ok(d.body.equals(file.buffer))
        for (const secret of [bare, words, file.name]) { for (const s of [...a.sent, ...b.sent, ...g.log.map(r => r.url + r.body)]) assert.ok(!s.includes(secret)); assert.ok(!(await kept(b)).includes(secret)); if (secret !== file.name) assert.ok(!ring.includes(secret)) }
        assert.deepEqual([...a.faults, ...b.faults], [])
    })
    test('for one person: it opens in the browser that has their key, and in no other', async () => {
        const file = fileOf(3000), g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g), b = await visitor(g), c = await visitor(g), { page } = b
        await keyFromBackup(page);          // a key outside of a persona, from its backup (#843 c)
        await page.waitForSelector('#receive-key', { state: 'attached' }); const theirs = await page.textContent('#receive-key'), compare = await page.innerText('.compare')
        await a.page.goto(`${origin}/send/#${theirs}`); await a.page.waitForSelector('#their-print'); assert.equal(await a.page.innerText('#their-key-says .compare'), compare); await a.page.setInputFiles('#file', file); assert.ok(await a.page.isChecked('input[name=via][value=google]')); assert.ok(await a.page.isHidden('#token-notice')); await signIn(a); const link = await send(a); assert.match(link, /#g\.[\w-]+\/s\.[\w-]+$/)
        assert.match(await a.page.innerText('#result'), /Only the owner of the key[\s\S]*For somebody who has only the text of this key, compare this/); await page.goto(link); await page.waitForSelector('#get-row:not(.hidden), #get:visible'); const d = await openAndSave(page); assert.ok(d.body.equals(file.buffer))
        await c.page.goto(link); await c.page.waitForSelector('#no-key'); assert.ok(await c.page.isHidden('#get')); assert.deepEqual(elsewhere(c), []); assert.deepEqual([...a.faults, ...b.faults, ...c.faults], [])
    })
    for (const [width, height] of [[320, 640], [1280, 900]]) test(`"Drive connected", ${width} px: who it is, before one sends; another account takes its place, and a "no" leaves the first; it is in no link and kept nowhere; disconnect (#448)`, async () => {
        const file = fileOf(900), long = 'a-very-long-made-up-address-of-somebody-with-many-tulips@accounts.example.com', g = await pretendGoogle({ size: lockedSize(file) }), v = await visitor(g, { viewport: { width, height } }), { page } = v
        await page.goto(origin + '/send/'); await page.waitForSelector('input[name=where][value=google]:enabled', { state: 'attached' }); assert.ok(!v.sent.some(s => /drive-menu/.test(s)), 'the menu does not load before the sign-in'); await signIn(v); const first = g.token
        await page.setInputFiles('#file', file); await page.waitForSelector('#send-form[data-stage="file"]'); await says(page, '#google-mail', /^maren@example\.com$/); assert.match(await page.innerText('#google-me'), /^It goes to the Drive of maren@example\.com$/)
        const open = () => page.click('#signed-as > summary'), item = id => page.locator('#signed-as #' + id), other = async press => { await open(); const [p] = await Promise.all([page.waitForEvent('popup'), item('other-account').click()]); await p.waitForSelector(press); assert.equal(g.ask.get('prompt'), 'select_account'); await p.click(press) }
        await other('#no'); await says(page, '#google-says', /did not agree/); assert.ok(await page.isVisible('#signed-as'), 'the first account stays'); assert.equal(await page.innerText('#google-mail'), 'maren@example.com')
        g.o.account = { displayName: 'Tulip Collector of the Whole Made-Up North', emailAddress: long }; await other('#yes'); await says(page, '#google-mail', new RegExp(`^${long}$`)); await says(page, '#google-says', /go to a-very-long/); assert.deepEqual(g.revoked, [], 'the other account is only forgotten here (#511)'); assert.notEqual(first, g.token)
        await other('#yes'); await says(page, '#google-says', /It is the same account as before/); assert.deepEqual(g.revoked, [], 'nothing is ended at Google')
        await open(); assert.equal(await item('signed-mail').innerText(), long); const href = await item('drive-files').getAttribute('href'); assert.equal(href, '/sent/', 'our own list, and no search in whichever account Drive opens (#511)'); await look(page, `menu-${width}`)
        const box = await page.locator('#signed-as .sign-menu').boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= width, `the whole menu is on the screen: ${JSON.stringify(box)}`)
        await page.evaluate(() => { for (const e of document.querySelectorAll('.stage-bar *')) e.style.letterSpacing = '1.2px' }); const wide = await page.locator('#signed-as .sign-menu').boundingBox(); assert.ok(wide.x >= 0 && wide.x + wide.width <= width, `also with wider letters, where the bar takes two lines: ${JSON.stringify(wide)}`); await page.evaluate(() => { for (const e of document.querySelectorAll('.stage-bar *')) e.style.letterSpacing = '' }); await page.mouse.click(5, height - 5); assert.ok(await item('signed-out').isHidden(), 'a press beside it closes it')
        await page.click('#go'); await page.waitForSelector('#result:not(.hidden)'); assert.ok(g.log.some(r => r.method === 'POST' && r.url.startsWith('/upload') && r.headers.authorization === 'Bearer ' + g.token), 'it went with the new sign-in')
        assert.ok(!/maren|tulip-collector|a-very-long/i.test((await kept(v)) + v.sent.map(s => s.split(' ')[1]).join()), 'the account is kept nowhere, and in no address')
        await page.click('#again'); await open(); await item('signed-out').click(); await page.waitForSelector('#signed-as.hidden', { state: 'attached' }); assert.deepEqual(g.revoked, [], 'disconnect does not revoke'); assert.ok(await page.evaluate(() => document.activeElement.matches('nav.site .sign')), 'back to "Sign in"'); assert.ok(await page.isHidden('#google-me')); assert.deepEqual(v.faults, [])
    })
    test('End the permission at Google: a button of its own, a warning first; no keeps it; yes revokes once and says that it ends on every device (#511)', async () => {
        const file = fileOf(900), g = await pretendGoogle({ size: lockedSize(file) }), v = await visitor(g), { page } = v
        await page.goto(origin + '/send/'); await page.waitForSelector('input[name=where][value=google]:enabled', { state: 'attached' }); await signIn(v); await page.setInputFiles('#file', file); await page.waitForSelector('#send-form[data-stage="file"]'); await says(page, '#google-mail', /maren/)
        await page.click('#signed-as > summary'); assert.match(await page.innerText('#signed-as .sign-menu'), /your other devices stay signed in[\s\S]*End the permission at Google[\s\S]*on every device/)
        let asked = ''; page.once('dialog', d => { asked = d.message(); d.dismiss() }); await page.click('#signed-as #remove-send'); await page.waitForTimeout(200)
        assert.match(asked, /our other sites that use the same sign-in, lose it on every device\. Google may take a short while\. Your files stay in your Drive/); assert.deepEqual(g.revoked, []); assert.ok(await page.isVisible('#signed-as'))
        const t = g.token; await page.click('#signed-as > summary'); page.once('dialog', d => d.accept()); await page.click('#signed-as #remove-send'); await says(page, '#google-says', /Google has ended the permission/)
        assert.deepEqual(g.revoked, [t]); await page.waitForSelector('#signed-as.hidden', { state: 'attached' }); assert.deepEqual(v.faults, [])
    })
    test('Google does not say who it is: the menu says so, no line names an account, and sending works (#448)', async () => {
        const file = fileOf(900), g = await pretendGoogle({ size: lockedSize(file), noAbout: true }), v = await visitor(g), { page } = v; await ready(v, file); await signIn(v); await page.click('#signed-as > summary'); await says(page, '#signed-mail', /did not say which account/)
        assert.ok(await page.isHidden('#google-me')); await page.keyboard.press('Escape'); assert.equal(await page.evaluate(() => document.activeElement.parentElement.id), 'signed-as'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)'); assert.deepEqual(v.faults, [])
    })
    test('a passphrase from the tools goes through the own Google Drive: whoever has the picture is chosen, with no words to make (#522 e), nothing is sent before the press, and it opens elsewhere (#415)', async () => {
        const g = await pretendGoogle({}), a = await visitor(g, { viewport: { width: 390, height: 844 } }), b = await visitor(g), { page } = a
        await page.goto(origin + '/tools/passphrase/'); await page.click('#as-google'); await page.waitForSelector('#tool-continue'); assert.ok(await page.isHidden('#as-transfer'), 'no access key: no way through our server')
        const made = await page.textContent('#made'); await page.click('#tool-continue'); await page.waitForURL(origin + '/'); await page.waitForSelector('#send-form[data-stage="file"]'); await page.waitForFunction(() => document.querySelector('input[name=who][value=open]').checked)
        assert.ok(await page.isChecked('input[name=via][value=google]')); assert.match(await page.innerText('#picked'), /passphrase\.txt/); assert.equal(await page.locator('input[name=who][value=passphrase]').count(), 0)
        assert.deepEqual(elsewhere(a), [], 'nothing left the browser yet'); const left = await kept(a); for (const x of [made, 'photo-in', 'pass-on']) assert.ok(!left.includes(x), 'left behind: ' + x)
        const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#go')]); await p.waitForSelector('#yes'); await p.click('#yes'); const link = await oldLink(page); for (const s of [...a.sent, ...g.log.map(r => r.url + r.body)]) for (const x of [made]) assert.ok(!s.includes(x) && !s.includes(encodeURIComponent(x)))
        await b.page.goto(link); await b.page.waitForSelector('#get'); const d = await openAndSave(b.page); assert.equal(d.name, 'passphrase.txt'); assert.equal(String(d.body), made); assert.deepEqual([...a.faults, ...b.faults], [])
    })
    test('sign-in that goes wrong: denied, an answer nobody asked for, more access than asked, less than asked, a window that is blocked', async () => {
        const file = fileOf(1), g = await pretendGoogle({ size: lockedSize(file) }), v = await visitor(g), { page } = v; await ready(v, file)          // the way a person signs in: "Sign in with Google and send"
        const out = async words => { await says(page, '#google-says', words); assert.ok(await page.isHidden('#signed-as')); assert.ok(!(await kept(v)).includes(g.token)) }
        let p = await popup(v, '#go'); await p.click('#no'); await out(/You did not agree/)
        g.o.state = 'f'.repeat(32); p = await popup(v, '#go'); await p.click('#yes'); await says(p, '#google-status', /No page of Send is waiting/); assert.equal(p.url(), origin + '/google/', 'the answer is out of the address'); await out(/Waiting for the Google window/); await p.close(); await out(/looks closed/); delete g.o.state
        g.o.scope = SCOPE + ' https://www.googleapis.com/auth/drive'; p = await popup(v, '#go'); const closed = p.waitForEvent('close'); await p.click('#yes'); await out(/more access than we asked for[\s\S]*You can remove it at myaccount\.google\.com\/permissions/); await closed; assert.deepEqual([v.back, g.revoked], [[], []], 'forgotten, and nothing is asked of Google')
        g.o.scope = ''; p = await popup(v, '#go'); await p.click('#yes'); await out(/did not give the permission/); delete g.o.scope; assert.deepEqual([v.back, g.revoked], [[], []])
        await page.evaluate(() => { window.open = () => null }); await page.dispatchEvent('#google-sign-in', 'click'); await out(/blocked the Google window/)
        assert.ok(!g.log.some(r => r.headers.authorization), 'no token was ever used'); assert.deepEqual(v.faults, [])
    })
    test('a closed window: the page says so, a new try works, and with no answer it gives up', async () => {
        const g = await pretendGoogle({ size: 1 }), v = await visitor(g), { page } = v; await page.clock.install(); await ready(v)
        await (await popup(v)).close(); await says(page, '#google-says', /looks closed. If you closed it, sign in again/); await page.clock.fastForward('10:01'); await says(page, '#google-says', /did not answer in time/)
        await (await popup(v)).close(); await says(page, '#google-says', /looks closed/); await signIn(v); await page.clock.fastForward('59:50'); await page.check('input[value=vault]'); await page.check('input[name=where][value=google]'); await page.waitForSelector('#signed-as.hidden', { state: 'attached', timeout: 5000 }); assert.deepEqual(v.faults, [])
    })
    test('a full Drive, a damaged upload, sharing that is not allowed, and a send that is stopped: a clear message, and the file stays chosen', async () => {
        const file = fileOf(5_000_000), g = await pretendGoogle({ size: lockedSize(file), full: true }), v = await visitor(g), { page } = v; await ready(v, file); await signIn(v)
        await page.click('#go'); await says(page, '#progress', /Your Google Drive is full/); assert.ok(await page.isEnabled('#go')); g.o.full = false
        g.o.damaged = true; await page.click('#go'); await says(page, '#progress', /damaged on its way/); assert.ok([...g.files.values()].every(f => f.trashed && f.permissions.length === 1)); g.o.damaged = false
        g.o.noSharing = true; await page.click('#go'); await says(page, '#progress', /did not let this file be shared by link[\s\S]*in the bin/); assert.ok([...g.files.values()].every(f => f.trashed)); g.o.noSharing = false
        g.o.drops = 1000; await page.click('#go'); await says(page, '#progress', /The connection was lost. Carrying on/); await page.click('#send-cancel'); await says(page, '#progress', /Stopped. Nothing was saved/); assert.equal(g.files.size, 2); assert.ok(await page.isHidden('#result')); assert.deepEqual(v.faults, [])
    })
    test('Google answers 503 at the start, at the sharing and at the opening: Send tries twice more, says so, and makes one file and one share; after the third it stops; never after a 4xx (#473)', async () => {
        const file = fileOf(900), g = await pretendGoogle({ size: lockedSize(file), stumble: { start: 2, share: 1 }, late503: true }), a = await visitor(g), { page } = a; await ready(a, file); await signIn(a)
        assert.ok(!a.sent.some(s => /google-help/.test(s)), 'its code does not load before it is needed'); await page.evaluate(() => { window.said = []; new MutationObserver(() => said.push(document.querySelector('#progress').textContent)).observe(document.querySelector('#progress'), { childList: true, subtree: true, characterData: true }) })
        const link = await send(a), starts = g.log.filter(r => r.method === 'POST' && r.url.startsWith('/upload')).length, shares = g.log.filter(r => r.method === 'POST' && /permissions/.test(r.url)).length
        assert.ok((await page.evaluate(() => said)).includes('Google has a problem. Trying again.')); assert.equal(starts, 3); assert.equal(shares, 1, 'the first share had arrived, so there is no second'); assert.equal(g.files.size, 1); const [f] = g.files.values(); assert.equal(f.permissions.filter(p => p.type === 'anyone').length, 1)
        g.o.stumble = { open: 2 }; const b = await visitor(g); await b.page.goto(link); await b.page.waitForSelector('#get'); await b.page.click('#get'); await says(b.page, '#progress', /^Google has a problem\. Trying again\.$/); await b.page.waitForSelector('#save-file', { timeout: 20000 }); assert.equal(g.log.filter(r => /alt=media/.test(r.url) && r.method === 'GET').length, 3)
        g.o.stumble = { open: 3 }; await b.page.goto('about:blank'); await b.page.goto(link); await b.page.waitForSelector('#get'); await b.page.click('#get'); await says(b.page, '#progress', /Google has a problem at this moment \(503\)\. Wait a few minutes/)
        g.o.late503 = false; g.o.stumble = { share: 2 }; await page.click('#again'); await page.setInputFiles('#file', file); await page.waitForSelector('#send-form[data-stage="file"]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: 20000 }); assert.equal(g.files.size, 2); assert.ok([...g.files.values()].every(f => f.permissions.filter(p => p.type === 'anyone').length === 1))
        g.o.stumble = null; g.o.off = true; const n = g.log.length; await page.click('#again'); await page.setInputFiles('#file', file); await page.waitForSelector('#send-form[data-stage="file"]'); await page.click('#go'); await says(page, '#progress', /^Your organisation does not let Send use its Google Drive\. A personal account may work\./); assert.equal(g.log.slice(n).filter(r => r.method === 'POST').length, 1, 'never again after a 4xx')
        assert.deepEqual([...a.faults, ...b.faults], [])
    })
    test('Cancel while it waits to try again: nothing is sent, and nothing is left (#473)', async () => {
        const file = fileOf(900), g = await pretendGoogle({ size: lockedSize(file), stumble: { start: 9 } }), v = await visitor(g), { page } = v; await ready(v, file); await signIn(v); await page.click('#go'); await says(page, '#progress', /Trying again/); const at = Date.now(); await page.click('#send-cancel'); await says(page, '#progress', /^Stopped\. Nothing was saved/); assert.ok(Date.now() - at < 2500); assert.equal(g.files.size, 0); assert.deepEqual(v.faults, [])
    })
    test('the page about problems has every sentence for what Google answers (#473)', async () => {
        const words = await readFile(path.join(CODE, 'app/google-help.js'), 'utf8'), html = await readFile(path.join(WWW, 'learn/problems/index.html'), 'utf8'), part = html.slice(html.indexOf('<h3 id="google">')).split(/<h[23] id=/)[1].replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/\s+/g, ' ')
        const said = [...words.matchAll(/return \['[\w-]+', '([^']+)'\]/g)].map(m => m[1]); assert.ok(said.length >= 8); for (const s of [...said, 'Google has a problem. Trying again.', 'Google has a problem at this moment (503).']) assert.ok(part.includes(s), s)
    })
    test('the code that makes the picture is asked for before the file goes, and again when it does not come; else one press makes it, and nothing is sent twice; no link with the key stands on the page (issue 299)', async () => {
        for (const [fails, plain] of [[2], [2, true], [99]]) {          // plain: a browser with no prefetch, as Safari
            const file = fileOf(900), g = await pretendGoogle({ size: lockedSize(file) }), v = await visitor(g), { page } = v; let asked = 0, bad = fails
            if (plain) await v.context.addInitScript(() => { const was = DOMTokenList.prototype.supports; DOMTokenList.prototype.supports = function (x) { return x !== 'prefetch' && was.call(this, x) } })
            await v.context.route(u => u.pathname.endsWith('/assets/secret/live.mjs'), r => { asked++; return bad-- > 0 ? r.abort() : r.continue() })
            await ready(v, file); for (let i = 0; i < 60 && !asked; i++) await page.waitForTimeout(50); assert.ok(asked > 0, 'asked for when the file is chosen'); assert.equal(g.files.size, 0, 'before anything is sent')
            await signIn(v); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: 25000 })
            if (fails === 99) {
                assert.match(await page.innerText('#result h2'), /^Saved in your Drive\. The picture is not made yet$/); assert.match(await page.innerText('#result'), /nobody knows of it yet[\s\S]*nothing is sent again/); assert.equal(await page.locator('#result a[href*="#"]').count(), 0); assert.equal(await page.locator('#old-link').evaluate(d => d.open), false)
                bad = 0; await page.click('#picture-again'); await page.waitForSelector('#file-card', { timeout: 20000 })
            }
            await page.waitForFunction(() => /^Ready/.test(document.querySelector('#file-card-says')?.textContent), null, { timeout: 20000, polling: 100 }).catch(async e => { e.message += `\n  asked ${asked} times; the page has: ${await page.evaluate(() => JSON.stringify([document.querySelector('#result h2')?.textContent, document.querySelector('#file-card-says')?.textContent, document.querySelector('#file-card')?.dataset.state, document.visibilityState]))}`; throw e }); assert.equal(g.files.size, 1, 'one file in Drive'); const [f] = g.files.values(); assert.equal(await page.getAttribute('#in-drive a', 'href'), `https://drive.google.com/file/d/${f.id}/view`); assert.match(await page.innerText('#in-drive'), /Google cannot show what is in it/)
            await v.context.close()
        }
    })
    test('a large file (#840): an encrypted preview goes beside it; whoever has the link sees its name, size and picture before the download, then a bar; its sender sees the way back; take back removes both; and without a preview it opens all the same', async () => {
        const v0 = await visitor(await pretendGoogle()), photo = Buffer.from(await v0.page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'), d = x.createImageData(3000, 2000), r = new Uint8Array(65536); for (let i = 0; i < d.data.length; i += 4) { const at = (i / 4) % 65536; if (!at) crypto.getRandomValues(r); const k = r[at] ^ (i >> 18), y = Math.floor(i / 12000); d.data[i] = 60 + (k & 15) * 2; d.data[i + 1] = 90 + (y >> 4) + (k >> 4); d.data[i + 2] = 150 + ((k * 7) & 15); d.data[i + 3] = 255 } x.putImageData(d, 0, 0); const u = new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/png'))).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }), 'base64'); await v0.context.close(); assert.ok(photo.length > 8 * 1024 * 1024 && photo.length < 20 * 1024 * 1024, String(photo.length))
        const file = { name: 'a-made-up-harbour.png', mimeType: 'image/png', buffer: photo }, g = await pretendGoogle(), a = await visitor(g); await ready(a, file); await signIn(a); const link = await send(a), key = link.split('/').at(-1)
        assert.equal(g.files.size, 2); const all = [...g.files.values()], main = all.find(f => f.appProperties.kind === 'send-file'), small = all.find(f => f.appProperties.kind === 'send-preview'); assert.deepEqual(main.properties, { preview: small.id }); assert.match(small.name, /^Send, encrypted preview, \d{4}-\d\d-\d\d$/); assert.ok(small.data.length < 400 * 1024)
        for (const secret of ['harbour', key]) for (const r of g.log) assert.ok(!r.url.includes(secret) && !r.body.includes(secret), `${secret} went to Google`)
        const media = () => g.log.filter(r => r.method === 'GET' && /alt=media/.test(r.url)).map(r => r.url.includes(main.id) ? 'file' : 'preview')
        const b = await visitor(g, { viewport: { width: 390, height: 844 } }), { page } = b; await page.goto(link); await says(page, '#about-name', /^a-made-up-harbour\.pngPNG picture, [\d.]+ MB$/); assert.deepEqual(media(), ['preview'], 'the file itself waits for the press')
        assert.ok(await page.waitForFunction(() => document.querySelector('.o-preview')?.naturalWidth === 640)); assert.match(await page.innerText('#get'), /^Download, [\d.]+ MB$/); await look(page, 'large-1-before')
        await page.evaluate(() => { window.bars = []; new MutationObserver(() => { const x = document.querySelector('.pg-bar'); if (x) bars.push([Number(x.getAttribute('aria-valuenow')), document.querySelector('.pg-far').textContent]) }).observe(document.querySelector('#open-box'), { childList: true, subtree: true, attributes: true, characterData: true }) })
        const d = await openAndSave(page), bars = await page.evaluate(() => bars); const whole = d.body; assert.equal(d.name, file.name); assert.equal(bars[0][0], 0); assert.equal(bars.at(-1)[0], 100); assert.ok(bars.some(x => /^[\d.]+ (KB|MB) of [\d.]+ MB$/.test(x[1])), 'how much of how much'); assert.deepEqual(media(), ['preview', 'file'])
        assert.equal(await page.locator('#mine').count(), 0, 'nothing to say to a visitor with no persona'); await look(page, 'large-2-open')
        const own = await a.context.newPage(); await own.goto(link); await own.click('#get'); await own.waitForSelector('#mine-sent', { timeout: 20000 }); assert.equal(await own.getAttribute('#mine-drive', 'href'), `https://drive.google.com/file/d/${main.id}/view`); assert.equal(await own.getAttribute('#mine-list', 'href'), '/sent/'); await own.close()
        { const slow = await visitor(g), p = slow.page; await p.goto(link); await p.waitForSelector('.o-preview'); await (await p.context().newCDPSession(p)).send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: 1.5e6, uploadThroughput: 1e6 }); await p.click('#get'); await p.waitForFunction(() => Number(document.querySelector('.pg-bar')?.getAttribute('aria-valuenow')) > 5, null, { timeout: 15000 })
            assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Stop'); await look(p, 'large-3-going'); await p.keyboard.press('Enter'); await says(p, '#progress', /^Stopped\. Nothing of it was kept\.$/); assert.equal(await p.locator('.pg').count(), 0); assert.ok(await p.isEnabled('#get') && await p.isVisible('#about-name'), 'the card is as before'); await slow.context.close() }
        { const g3 = await pretendGoogle({ slow: 900 }), c = await visitor(g3), p = c.page; await ready(c, file); await signIn(c); await p.click('#go'); await p.waitForSelector('#send-cancel'); for (let i = 0; i < 200 && ![...g3.files.values()].some(f => f.appProperties.kind === 'send-preview'); i++) await p.waitForTimeout(50)
            assert.equal(g3.files.size, 1, 'the preview is there first'); await p.click('#send-cancel'); await says(p, '#progress', /^Stopped/); for (let i = 0; i < 100 && g3.files.size; i++) await p.waitForTimeout(50); assert.equal(g3.files.size, 0, 'a stopped sending leaves no preview, not in the bin either'); await c.context.close() }
        { const g2 = await pretendGoogle(), c = await visitor(g2), p = c.page; await ready(c, fileOf(5)); assert.ok(await p.isHidden('#preview-offer'), 'nothing is said for a small file'); await p.setInputFiles('#file', file); await p.waitForSelector('#preview-offer:not(.hidden)'); assert.match(await p.innerText('#preview-offer'), /With a small preview\s+They see a small picture of it, its name, its size and its length/); await look(p, 'large-0-offer'); await p.uncheck('#with-preview'); await signIn(c); await send(c)
            assert.deepEqual([...g2.files.values()].map(f => [f.appProperties.kind, f.properties]), [['send-file', undefined]], 'without the preview, when the sender says so'); await c.context.close() }
        g.o.noProperties = true; await page.goto('about:blank'); await page.goto(link); await says(page, '#get', /^Download, \d/); assert.equal(await page.locator('#about-name').count(), 0); assert.match(await page.innerText('#about-file'), /Its name is encrypted too/); assert.ok((await openAndSave(page)).body.equals(whole)); g.o.noProperties = false
        small.data = Buffer.from(small.data); small.data[40] ^= 1; await page.goto('about:blank'); await page.goto(link); await says(page, '#get', /^Download, \d/); await page.waitForTimeout(600); assert.equal(await page.locator('#about-name').count(), 0, 'a preview that was changed is not shown'); assert.deepEqual(b.faults, [])
        await a.page.locator('details', { has: a.page.locator('#take-back') }).evaluateAll(all => all.forEach(x => { x.open = true })); await a.page.click('#take-back'); await says(a.page, '#result', /Taken back/); assert.ok(all.every(f => f.trashed && !f.permissions.some(p => p.type === 'anyone')), 'the file and its preview')
    })
    test('a refusal to somebody who only opens a link never ends the sign-in of this browser; one to the sign-in itself does', async () => {
        const g = await pretendGoogle(), v = await visitor(g), { page } = v, at = `${origin}/open/#g.${'1'.repeat(33)}/${'A'.repeat(43)}`; await ready(v, fileOf(900)); await signIn(v); const other = await v.context.newPage(); let asked = 0
        await v.context.route(u => u.pathname.includes(`/files/${'1'.repeat(33)}`), r => { asked++; return r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":{"code":401,"errors":[{"reason":"authError"}]}}' }) })
        await other.goto(at); await other.waitForSelector('#get'); await other.click('#get'); await other.waitForSelector('#progress.error'); assert.ok(asked > 1, 'the size and the file were refused'); assert.ok(await page.isVisible('#signed-as')); assert.equal(await page.innerText('#go'), 'Encrypt and send')
        g.tokens.clear(); await page.click('#go'); await page.waitForSelector('#progress.error'); await page.waitForSelector('#signed-as.hidden', { state: 'attached' }); await v.context.close()
    })
    test('the picture is ready also when the browser never says that it has drawn it: what was read back is good, and nobody waits for ever', async () => {
        const file = fileOf(900), g = await pretendGoogle({ size: lockedSize(file) }), v = await visitor(g), { page } = v; await v.context.addInitScript(() => { const was = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { return this.id === 'file-card' ? new Promise(() => {}) : was.call(this) } })
        await ready(v, file); await signIn(v); await page.click('#go'); await says(page, '#file-card-says', /^Ready\. This picture opens your file\.$/); assert.ok(await page.isEnabled('#give-copy, #give-save')); assert.equal(await page.locator('.live-cover').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('opening goes wrong: a removed file, a busy Google, a marked file, our own key refused, a damaged link', async () => {
        const g = await pretendGoogle(), { page, faults } = await visitor(g), id = '1' + 'a'.repeat(32), go = async hash => { await page.goto('about:blank'); await page.goto(`${origin}/open/#${hash}`) }
        await go(`g.${id}/${'k'.repeat(43)}`); await page.waitForSelector('#get')
        for (const [answer, words] of [[undefined, /not shared any more/], [[403, 'downloadQuotaExceeded'], /Too many people fetched this file/], [[403, 'userRateLimitExceeded'], /too many requests/], [[403, 'cannotDownloadAbusiveFile'], /marked this file as harmful/], [[403, 'ipRefererBlocked'], /our mistake, not yours/], [[418, 'other'], /Google refused this \(418, other\)/]]) { g.o.public = answer; await page.click('#get'); await says(page, '#progress', words); await page.waitForSelector('#get:enabled') }
        const n = g.log.length
        for (const bad of ['g.', 'g./key', 'g.short/key', `g.${id}%2F..%2Fx/key`.replace(id, id + '.'), `g.${id}?x=1/key`]) { await go(bad); await says(page, '#open-box', /A piece of this link is missing/) }
        assert.equal(g.log.length, n); assert.deepEqual(faults, [])
    })
    test('a sign-in link that a stranger made: too much access, or nobody waiting, is forgotten, the page says so, and it asks nothing of Google (threat model of issue 72)', async () => {
        const all = 'https://www.googleapis.com/auth/drive', state = 'a'.repeat(32), v = await visitor(null), { page } = v, come = async o => { await page.goto('about:blank'); await page.goto(`${origin}/google/#${new URLSearchParams({ access_token: 'made-up-token', expires_in: '3599', ...o })}`) }
        await page.goto(origin + '/send/'); await page.evaluate(s => { window.heard = []; new BroadcastChannel('send.sgit.ai.google.' + s).onmessage = e => window.heard.push(JSON.stringify(e.data)) }, state)
        const asks = await v.context.newPage(), wide = asks.goto(`${origin}/google/#${new URLSearchParams({ access_token: 'made-up-token', scope: all, state })}`); await wide; await page.waitForFunction(() => window.heard.length > 0); assert.ok(!(await page.evaluate(() => window.heard.join())).includes('made-up-token'), 'a wider token is handed to nobody'); await asks.close()
        await come({ state, scope: all }); await says(page, '#google-status', /more than Send ever needs[\s\S]*has forgotten it[\s\S]*myaccount\.google\.com\/permissions/)
        await come({ state: 'x', scope: SCOPE + ' ' + all }); await says(page, '#google-status', /has forgotten it/)
        await come({ state: 'x', scope: SCOPE }); await says(page, '#google-status', /No page of Send is waiting/); assert.deepEqual(v.back, [], 'nothing is asked of Google')
        assert.equal(new URL(page.url()).hash, ''); assert.match(await page.getAttribute('meta[http-equiv=Content-Security-Policy]', 'content'), /connect-src https:\/\/dev\.send\.sgraph\.ai\/api\/vault\/append\/write\/ug9ljyzp;/, 'and the page could not'); assert.ok(!String(await kept(v)).includes('made-up-token'))
        await page.goto(origin + '/secret/'); assert.doesNotMatch(await page.getAttribute('meta[http-equiv=Content-Security-Policy]', 'content'), /connect-src/, 'the page for secrets still makes no request')
    })
    test('while one of the two values is missing: the choice is there, marked as coming, cannot be taken, and nothing contacts Google', async () => {
        const v = await visitor({ settings: { ...(await pretendGoogle()).settings, clientId: '' } }), { page } = v; await page.goto(origin + '/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick').options.length > 0)
        assert.ok(await page.isDisabled('input[name=where][value=google]')); assert.match(await page.locator('#where-box label', { hasText: 'In your own Google Drive' }).textContent(), /we never have it\s+coming/); assert.ok(await page.isHidden('#try-google'))
        await page.setInputFiles('#file', [fileOf(5), fileOf(6)]); await page.setInputFiles('#file', fileOf(5)); assert.ok(await page.isDisabled('input[name=where][value=google]')); assert.ok(await page.isChecked('input[name=via][value=picture]'), 'no key and no Google: a picture, which needs neither (#280)'); assert.ok(await page.isHidden('#token-notice'))
        await page.goto(`${origin}/open/#g.${'a'.repeat(33)}/${'k'.repeat(43)}`); await says(page, '#open-box', /cannot open those yet\./); assert.equal(await page.locator('#get').count(), 0)
        await page.goto(origin + '/google/'); await says(page, '#google-status', /nothing to do on this page/); assert.equal(await page.getAttribute('meta[name=robots]', 'content'), 'noindex'); assert.deepEqual(elsewhere(v), []); assert.deepEqual(v.faults, [])
    })
    test('a stored address that is not on this machine is refused as a whole: no token can go to a stranger', async () => {
        const good = (await pretendGoogle()).settings, far = 'https://stranger.example'
        for (const wrong of [{ signIn: far }, { revoke: far }, { drive: far }, { upload: far }, { upload: undefined }, { drive: 'http://127.0.0.1.stranger.example' }, { drive: 'http://127.0.0.1@stranger.example/' }, { upload: '//stranger.example' }, { signIn: 'javascript:alert(1)' }]) {
            const v = await visitor({ settings: { ...good, ...wrong } }); await v.page.goto(origin + '/send/'); const { GOOGLE } = await v.page.evaluate(async () => ({ ...(await import('/assets/app/google-config.js')) }))
            assert.deepEqual([GOOGLE.clientId, GOOGLE.apiKey, GOOGLE.signIn, GOOGLE.revoke, GOOGLE.drive, GOOGLE.upload], [LIVE.clientId, LIVE.apiKey, 'https://accounts.google.com/o/oauth2/v2/auth', 'https://oauth2.googleapis.com/revoke', 'https://www.googleapis.com/drive/v3', 'https://www.googleapis.com/upload/drive/v3'], JSON.stringify(wrong)); assert.deepEqual(elsewhere(v), []); await v.context.close()
        }
        const v = await visitor({ settings: good }); await v.context.route('https://send.sgit.ai/**', async r => { const f = path.join(WWW, new URL(r.request().url()).pathname.replace(/\/$/, '/index.html')); return r.fulfill({ contentType: TYPES[path.extname(f)], body: await readFile(f) }) })
        await v.page.goto('https://send.sgit.ai/send/'); assert.equal(await v.page.evaluate(async () => (await import('/assets/app/google-config.js')).GOOGLE.drive), 'https://www.googleapis.com/drive/v3', 'on the live address the override does nothing')
    })
    test('on the live values: opening and sending are for everybody, an old #try-drive address still works; before a press Google hears nothing on /send/, and on /open/ one question about the size of that file, never the file (#840)', async () => {
        assert.match(LIVE.clientId, /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/); assert.match(LIVE.apiKey, /^AIza[\w-]{35}$/); assert.match(await readFile(path.join(CODE, 'app/google-config.js'), 'utf8'), /^    everybody: true,/m)
        const v = await visitor(null), { page } = v, ready = () => page.waitForFunction(() => document.querySelector('#vault-pick').options.length > 0)
        for (const at of ['/send/', '/send/#try-drive']) { await page.goto('about:blank'); await page.goto(origin + at); await ready(); assert.equal(new URL(page.url()).hash, ''); assert.ok(await page.isEnabled('input[name=where][value=google]')); assert.equal(await page.locator('#try-google.hidden').count(), 0, 'the offer is there for when a key is missing'); assert.equal(await page.locator('#to-notice:not(.hidden)').count(), 0) }
        await page.setInputFiles('#file', fileOf(5)); await page.check('input[name=via][value=google]'); assert.equal(await page.innerText('#go'), 'Sign in with Google and send'); assert.doesNotMatch(await page.innerText('main'), /coming/)      // Google is a card in the box, after a file (#385)
        assert.deepEqual(elsewhere(v), [], 'nothing on /send/'); assert.deepEqual(v.faults, [])
        const asked = []; await v.context.route('https://www.googleapis.com/**', r => { asked.push([r.request().method(), r.request().url(), Object.keys(r.request().headers()).filter(k => /^(authorization|cookie)$/i.test(k))]); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"size":"1000"}' }) })
        await page.goto('about:blank'); await page.goto(`${origin}/open/#g.${'1'.repeat(33)}/${'A'.repeat(43)}`); await says(page, '#link-words', /in the sender's own Google Drive/); await says(page, '#get', /^Download, 1000 B$/); await page.waitForTimeout(500)
        assert.deepEqual(asked, [['GET', `https://www.googleapis.com/drive/v3/files/${'1'.repeat(33)}?fields=size,properties&key=${LIVE.apiKey}`, []]], 'its size and where its preview is, with the public key alone: no sign-in, no bytes, and not the key of the file'); assert.deepEqual([...new Set(elsewhere(v))], ['https://www.googleapis.com']); assert.deepEqual(v.faults, [])
    })
    /** A folder on the disk of this machine: { 'a/b.txt': bytes }. A new Chromium needs a locale to read names with accents, see LC_ALL above. */
    async function folderOf(name, files) { const at = path.join(await mkdtemp(path.join(tmpdir(), 'send-')), name); for (const [f, bytes] of Object.entries(files)) { await mkdir(path.dirname(path.join(at, f)), { recursive: true }); await writeFile(path.join(at, f), bytes) } await mkdir(at, { recursive: true }); cleanup.push(() => rm(path.dirname(at), { recursive: true, force: true })); return at }
    /** What a person drops, folders too: the browser itself makes the entries of it. */
    async function dropPaths(v, files, at = '#drop') { await v.page.evaluate(() => scrollTo(0, 0)); const cdp = await v.context.newCDPSession(v.page), b = await v.page.locator(at).boundingBox(), to = { x: b.x + b.width / 2, y: b.y + Math.min(b.height / 2, 60), data: { items: [], files, dragOperationsMask: 1 } }; for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, ...to }) }
    const zipSize = v => v.context.addInitScript(() => { const F = window.File; window.File = class extends F { constructor(...a) { super(...a); if (/\.zip$/.test(a[1])) window.zipSize = this.size } } }), picked = (page, want) => says(page, '#picked', want), told = page => page.innerText('#several')
    test('a folder that is dropped goes as one zip through Google, and opens as a list: subfolders, a photo, an empty file, a name with accents, more than a hundred files, byte for byte (issue 406)', async () => {
        const photo = await readFile(path.join(ROOT, 'tests/old-pictures/secret-open-saturn.jpg')).catch(() => readFile(path.join(ROOT, 'tests/old-pictures/key-public.jpg'))), files = { 'photo.jpg': photo, 'empty.txt': Buffer.alloc(0), 'São João/é ñ.txt': Buffer.from('made up, é'), 'São João/deep/er/plan.txt': Buffer.from('a plan\n'.repeat(500)), ...Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`many/${i}.txt`, Buffer.from(String(i))])) }
        const at = await folderOf('Beach 2026', { ...files, '.DS_Store': Buffer.from('names of other files'), 'many/._1.txt': Buffer.from('x') }), g = await pretendGoogle({}), a = await visitor(g), { page } = a; await zipSize(a); const zipAsked = []; page.on('request', r => { if (/\/(several|zip)\.js/.test(r.url())) zipAsked.push(r.url()) })
        await countSteps(a.context)
        await page.goto(origin + '/'); await page.waitForSelector('#vault-pick option', { state: 'attached' }); await page.waitForTimeout(300); assert.deepEqual(zipAsked, [], 'the code of the zip comes when it is needed'); await dropPaths(a, [at], 'h1'); await picked(page, /Beach 2026\.zip 134 files, /); assert.ok(await page.evaluate(() => { const r = document.querySelector('#picked').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }), 'dropped on the headline, and what came of it is in sight'); assert.match(await page.locator('#several li').first().textContent(), /Beach 2026\//); assert.ok(!/DS_Store|\._1/.test(await page.locator('#several').textContent())); await look(page, 'home-folder')
        g.o.size = 0; const zip = await page.evaluate(() => window.zipSize); g.o.size = lockedSize({ buffer: { length: zip }, name: 'Beach 2026.zip' }); const p = await popup(a, '#go'); await p.click('#yes'); const link = await oldLink(page); assert.deepEqual(await stepsNow(page, 5), [['file.chosen'], ['file.sent'], ['file.size', 'u1m'], ['file.type', 'archive'], ['file.way', 'drive']], 'the zip is one file, an archive: no names and not how many')
        const b = await visitor(g); await b.page.goto(link); const d = await openAndSave(b.page); assert.equal(d.name, 'Beach 2026.zip'); assert.ok(await b.page.isVisible('#zip')); assert.match(await b.page.innerText('#open-box'), /134 files/)
        const got = await b.page.evaluate(async b64 => { const { readZip, unpack } = await import('/assets/app/zip.js'), bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), out = {}; for (const f of readZip(bytes).files) out[f.path] = btoa(Array.from(await unpack(bytes, f), c => String.fromCharCode(c)).join('')); return out }, (d.body).toString('base64'))
        assert.deepEqual(Object.keys(got).sort(), Object.keys(files).map(f => 'Beach 2026/' + f).sort()); for (const [f, bytes] of Object.entries(files)) assert.ok(Buffer.from(got['Beach 2026/' + f], 'base64').equals(bytes), f)
        for (const secret of ['Beach', 'plan.txt', 'photo.jpg']) for (const s of [...a.sent, ...b.sent]) assert.ok(!s.includes(secret), secret); assert.deepEqual(a.faults, []); assert.deepEqual(b.faults, [])
    })
    test('several loose files are files.zip, one file stays as it is, a folder beside files goes along, and a chosen folder too; a phone is not offered one (issue 406)', async () => {
        const v = await visitor(await pretendGoogle({})), { page } = v, at = await folderOf('Papers', { 'a.txt': 'a', 'b/c.txt': 'c' }), one = path.join(at, 'a.txt'); await ready(v); assert.ok(await page.isVisible('#choose-folder')); await dropPaths(v, [one]); await picked(page, /^a\.txt/); assert.ok(await page.isHidden('#several')); assert.ok(await page.isChecked('input[name=where][value=google]'))
        await page.click('#start-again'); await dropPaths(v, [one, path.join(at, 'b')]); await picked(page, /files\.zip 2 files/); assert.deepEqual((await page.locator('#several li .mono').allTextContents()).sort(), ['a.txt', 'b/c.txt']); await page.click('#start-again'); assert.ok(await page.isHidden('#several'))
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#choose-folder')]); await chooser.setFiles(at); await picked(page, /Papers\.zip 2 files, 2 B/); await page.click('#start-again'); await page.setInputFiles('#file', [fileOf(5), { ...fileOf(6), name: 'two.bin' }]); await picked(page, /files\.zip 2 files/); assert.ok(await page.isEnabled('#go')); await page.setInputFiles('#file', fileOf(5)); await picked(page, /quarterly-tulips\.bin/); assert.ok(await page.isHidden('#several')); assert.ok(await page.isHidden('#token-notice'))
        const phone = await visitor(null, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await phone.page.goto(origin + '/send/'); await phone.page.waitForSelector('#vault-pick option', { state: 'attached' }); assert.ok(await phone.page.isHidden('#choose-folder')); assert.deepEqual(v.faults, [])
    })
    test('an empty folder, too many files, one that is too large, a zip that is too large for the way, and a browser that cannot open a folder: said before anything is sent; Stop stops (issue 406)', async () => {
        const g = await pretendGoogle({}), v = await visitor(g), { page } = v; await ready(v); await dropPaths(v, [await folderOf('Nothing', { '.DS_Store': 'x' })]); await says(page, '#several', /There are no files in this folder/); assert.ok(await page.isDisabled('#go'))
        const many = n => page.evaluate(n => { const d = new DataTransfer(); for (let i = 0; i < n; i++) d.items.add(new File(['x'], i + '.txt')); const f = document.querySelector('#file'); f.files = d.files; f.dispatchEvent(new Event('change', { bubbles: true })) }, n); await many(2001); await says(page, '#several', /These are 2,001 files\. 2,000 can go together at most/); assert.ok(await page.isDisabled('#go'))
        await page.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'a.txt')); const big = new File(['x'], 'film.mov'); Object.defineProperty(big, 'size', { value: 101 * 1024 * 1024 }); const f = document.querySelector('#file'); Object.defineProperty(f, 'files', { configurable: true, get: () => [d.files[0], big] }); f.dispatchEvent(new Event('change', { bubbles: true })); delete f.files }); await says(page, '#several', /film\.mov is 101\.00 MB\. One file can have 100\.00 MB at most/); assert.ok(await page.isDisabled('#go'))
        const heavy = (name, mb) => ({ name, mimeType: 'video/mp4', buffer: randomBytes(mb * 1024 * 1024) }); await page.setInputFiles('#file', [heavy('one.mp4', 3), heavy('two.mp4', 3)]); await picked(page, /files\.zip 2 files, 6\.00 MB/); assert.ok(await page.isHidden('#many-note'), 'Google takes it'); await choice(page, 'input[name=where][value=transfer]'); assert.match(await page.innerText('#many-note'), /^The zip of them is 6\.00 MB\. A link takes less than 4 MB\. Your own Google Drive takes 100 MB/)
        await page.evaluate(() => { const read = Blob.prototype.stream; Blob.prototype.stream = function () { return this.size > 1e6 ? new ReadableStream({ start() {} }) : read.call(this) } }); await page.setInputFiles('#file', [heavy('one.mp4', 3), heavy('two.mp4', 3)]); await page.waitForSelector('#stop-zip'); assert.match(await told(page), /Making one zip of 2 files, 6\.00 MB/); assert.ok(await page.isDisabled('#go')); await page.click('#stop-zip'); assert.ok(await page.isHidden('#several')); assert.equal(await page.getAttribute('#send-form', 'data-stage'), 'start'); assert.equal(g.log.length, 0, 'nothing was sent')
        const old = await visitor(g); await old.context.addInitScript(() => { delete DataTransferItem.prototype.webkitGetAsEntry }); await ready(old); await dropPaths(old, [await folderOf('Older', { 'a.txt': 'a' })]); await says(old.page, '#several', /This browser cannot open a dropped folder\. Choose the files instead/); assert.deepEqual(v.faults, []); assert.deepEqual(old.faults, [])
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`the pages, ${colorScheme}, ${width} px: no sideways scroll, axe clean`, async () => {
        const file = fileOf(3000), at = `${width}-${colorScheme}`, options = { colorScheme, viewport: { width, height: 844 } }, g = await pretendGoogle({ size: lockedSize(file) }), a = await visitor(g, options), b = await visitor(g, options), c = await visitor(null, options)
        await c.page.goto(origin + '/send/'); await look(c.page, `coming-${at}`); await c.page.goto(origin + '/google/'); await look(c.page, `back-${at}`)
        await ready(a, file); await look(a.page, `send-${at}`); await signIn(a); await send(a); await look(a.page, `sent-${at}`); const key = await a.page.innerText('#key-apart'), link = await a.page.textContent('#address-link')
        await b.page.goto(link); await asText(b.page); await look(b.page, `asks-${at}`); await b.page.fill('#key', key); await openAndSave(b.page); await look(b.page, `opened-${at}`)
        await a.page.click('.take-back > summary').then(() => a.page.click('#take-back')); await says(a.page, '#result', /Taken back/); await look(a.page, `taken-back-${at}`)
    })
})
