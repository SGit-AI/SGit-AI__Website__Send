/* test_lock.mjs: who can open it. A file and a secret, for whoever has the link, for a passphrase, and for one person's key,
 * made in one browser and opened in another; and the person's own key on /keys/. Every name, secret and key here is made up.
 *
 *   node --test tests/test_lock.mjs
 *
 * Serves www/ on a local port, and the SG/Send API in memory. Requests for https://api.send.sgit.ai/<release>/ are answered from
 * the pinned release in SEND_API=<checkout>, or ../SGit-AI__Website__Send__API, as in test_app.mjs. A key of 4096 bits is slow to
 * make, so one is made in the browser and one here. AXE=/path/to/axe-core adds the accessibility check. SHOTS=/some/folder keeps
 * pictures. When the release, Playwright, Chromium or www/ is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execSync, spawnSync } from 'node:child_process'
import path from 'node:path'
import { forThisMachine } from '../tools/serve.mjs'
import { oldLink } from './old-link.mjs'
import { stop } from './stop.mjs'
import { apart } from './code.mjs'
/** "Who can open it" and "Where" are under "More choices" (Issues__Send #385): open it, then choose. */
const choice = async (page, selector) => { const more = page.locator('#more'); if (await more.count() && !(await more.evaluate(d => d.open))) await page.click('#more summary'); await page.check(selector) }
/** One box (Issues__Send #385): a secret begins when something is typed in it, and its field is then empty again for the test; a file
 *  begins when one is given, after "Start again" if something else was there. */
async function asSecret(page) {
    if (await page.locator('#send-form[data-stage="secret"]').count()) return
    if (await page.locator('#start-again').isVisible()) await page.click('#start-again')
    await page.fill('#start-text', 'x'); await page.waitForSelector('#send-form[data-stage="secret"]'); await page.fill('#secret-text', '')
}
async function asFile(page) { if (await page.locator('#start-again').isVisible()) await page.click('#start-again') }

const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www')
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
if (!existsSync(path.join(RELEASE, 'send/send-keys.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
if (!existsSync(path.join(WWW, 'send/index.html'))) stop('www/ is not built; run python3 tools/build.py')
const send = await import(path.join(RELEASE, 'send/send-api.js')), { startServer } = await import(path.join(RELEASE, 'tests/server.mjs'))
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' }
const WAIT = Number(process.env.WAIT) || 60000, axe = process.env.AXE && await readFile(path.join(process.env.AXE, 'axe.min.js'), 'utf8')
const NAME = 'plan-for-maren.bin', TEXT = 'tulip-ladder-42 <b>&\nsecond line', BYTES = Buffer.from(Uint8Array.from({ length: 5000 }, (_, i) => i * 7 % 251)), PHRASE = 'Maple otter lemon ridge cobalt wind'
const file = { name: NAME, mimeType: 'application/octet-stream', buffer: BYTES }
let api, server, origin, browser, owner, mine, other                    // owner: the browser that has the key. mine: that key, from its backup. other: another key

/** One browser of its own, and everything that it sent. The pages have their own strict policy, and what it refuses is an error in the console, so it is in faults. */
async function visitor({ token = false, accept = true, clipboard = false, ...options } = {}) {
    const context = await (clipboard ? await apart(browser) : browser).newContext({ locale: 'en-GB', timezoneId: 'Europe/London', viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true, ...options })
    const v = { context, sent: [], faults: [], said: [] }
    context.on('request', r => v.sent.push(`${r.method()} ${r.url()} ${JSON.stringify(r.headers())} ${r.postDataBuffer()?.toString('latin1') ?? ''}`))
    context.on('page', p => {
        p.on('pageerror', e => v.faults.push(String(e))); p.on('console', m => { v.said.push(m.text()); if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) v.faults.push(m.text()) })
        p.on('dialog', d => { v.asked = d.message(); return accept ? d.accept() : d.dismiss() })
    })
    await context.route(`${pin.host}/**`, async route => {
        const f = path.join(RELEASE, new URL(route.request().url()).pathname.replace(`/${pin.release}/`, ''))
        return f.startsWith(RELEASE) && existsSync(f) ? route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(f) }) : route.fulfill({ status: 404 })
    })
    await context.addInitScript(([base, token]) => {
        if (location.protocol !== 'http:' || localStorage.getItem('send.sgit.ai.endpoint')) return
        localStorage.setItem('send.sgit.ai.endpoint', base)
        if (token) localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value: token, endpoint: base }] }))
    }, [api.base, token && api.token])
    v.page = await context.newPage()
    return v
}
const stored = page => page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie)
/** Nothing of `hidden` is in a request, in storage as text, in the console or in the link, in any of the usual forms. */
async function quiet(v, link, ...hidden) {
    const where = { sent: v.sent.join('\n'), stored: await stored(v.page), said: v.said.join('\n'), link: link ?? '' }
    for (const h of hidden) for (const [at, all] of Object.entries(where)) for (const form of [h, encodeURIComponent(h), h.replace(/ /g, '+'), Buffer.from(h).toString('base64').replace(/=+$/, '').slice(0, -1), Buffer.from(h).toString('base64url').slice(0, -1)])
        assert.ok(!all.includes(form), `"${h.slice(0, 12)}…" is in ${at}`)
    assert.deepEqual(v.faults, [])
}
/** The keyring of the sender has the name of the file and how it is locked. Nothing that was sent has the name, and the bare key is nowhere. */
async function onlySender(v, link, how, opener) {
    const bare = await send.secret.openKey(link.slice(link.indexOf('/s.') + 1), opener); assert.match(bare, /^[\w-]{43}$/); await quiet(v, link, bare)
    const [e] = JSON.parse(await v.page.evaluate(() => localStorage.getItem('send.sgit.ai.keyring.v1'))).entries; assert.equal(e.label, `${NAME} (${how})`)
    for (const all of [v.sent.join(), v.said.join(), link]) assert.ok(!all.includes(NAME))
}
const result = async page => oldLink(page)
/** The locked text beside the picture of a secret. A secret has no link (issue 299); the pictures are in test_pictures.mjs. */
const textOf = async page => { await page.waitForSelector('#result:not(.hidden) #locked-text', { state: 'attached', timeout: WAIT }); assert.equal(await page.locator('#result .link').count(), 0); return page.inputValue('#locked-text') }
/** Gives the text to /open/ or /secret/, pasted anywhere on the page. */
const paste = async (page, text, to = '/open/') => { await go(page, origin + to); await page.waitForLoadState('networkidle'); await page.evaluate(t => { const d = new DataTransfer(); d.setData('text/plain', t); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }, text) }
const ready = page => page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0 && document.querySelector('#ask-text').value, null, { timeout: WAIT })
const toSend = async (page, hash = '') => { await page.goto('about:blank'); await page.goto(`${origin}/send/${hash}`); await ready(page) }
const says = (page, id) => page.waitForFunction(i => { const t = document.querySelector(i).textContent; return t && t !== 'Opening the backup' }, id, { timeout: WAIT }).then(() => page.innerText(id))

/** Sends TEXT or the file, the way a person does. how: 'open', 'passphrase', or a key for one person. Gives { link, words }: for a secret, link is its locked text. */
async function make(v, what, how, { days, own } = {}) {
    const { page } = v
    await toSend(page)
    if (what === 'secret') { await asSecret(page); await page.fill('#secret-text', TEXT); if (days) await page.evaluate(() => { document.querySelector('#more').open = true }).then(() => page.selectOption('#secret-days', days)) }
    else await page.setInputFiles('#file', file)
    let words = null
    if (how === 'open') await choice(page, 'input[name=who][value=open]')      // a secret has six words unless chosen otherwise (#385)
    else if (how === 'passphrase') { await choice(page, 'input[name=who][value=passphrase]'); if (own) await page.fill('#phrase', own); words = await page.inputValue('#phrase') }
    else if (how !== 'open') { await choice(page, 'input[name=who][value=person]'); await page.fill('#their-key', how); await page.waitForSelector('#their-print', { timeout: WAIT }) }
    await page.click('#go')
    const link = await (what === 'secret' ? textOf : result)(page)
    assert.equal(await page.inputValue('#secret-text'), '')
    return { link, words }
}
const go = async (page, link) => { await page.goto('about:blank'); await page.goto(link) }
/** On /open/: presses, waits until the file is shown, and saves it. Nothing may be saved before (issue 393). */
async function openAndSave(page, press = () => page.click('#get')) {
    let early = 0; const count = () => { early++ }; page.on('download', count); await press(); await page.waitForSelector('#save-file', { timeout: WAIT }); await page.waitForTimeout(200); page.off('download', count); assert.equal(early, 0, 'nothing is saved before Save')
    return saved(page, () => page.click('#save-file'))
}
/** The file as it is saved, by pressing `press`. */
async function saved(page, press) {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), press()])
    assert.equal(d.suggestedFilename(), NAME); assert.ok((await readFile(await d.path())).equals(BYTES), 'the bytes are the original')
}
/** The secret is there at once, with a button that hides it (issue 406). */
const shown = async page => { await page.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await page.innerText('#reveal'), 'Hide'); return page.innerText('#secret-text') }
const has = (page, id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: WAIT })
const restore = async (page, buffer, words) => { await page.setInputFiles('#backup-file', { name: 'backup.txt', mimeType: 'text/plain', buffer }); await page.fill('#backup-phrase', words); await page.click('.ask button[type=submit]') }

before(async () => {
    api = await startServer()
    server = http.createServer(async (q, r) => {
        const f = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
        try { if (!f.startsWith(WWW)) throw 0; const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'text/plain' }); r.end(f.endsWith('.html') ? forThisMachine(String(b)) : b) } catch { r.writeHead(404); r.end() }
    })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); origin = `http://127.0.0.1:${server.address().port}`
    browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })).catch(() => stop('chromium is not available'))
    const pair = send.keys.makeKeyPair()
    // The owner makes a key in the browser, and saves the backup.
    owner = await visitor({ clipboard: true }); const { page } = owner
    await page.goto(origin + '/keys/'); await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#backup-words', { timeout: WAIT })
    const words = await page.innerText('#backup-words')
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save-backup')])
    const backup = await readFile(await d.path()); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT })
    const whole = await send.keys.restoreKey(send.link.findSecret(backup.toString()), { passphrase: words, extractable: true })
    mine = { words, backup, name: d.suggestedFilename(), link: `${origin}/send/#${await page.textContent('#receive-key')}`, print: whole.fingerprint, privateKey: whole.privateKey, short: await send.keys.privateKeyText(whole.privateKey), pem: await send.keys.privateKeyPem(whole.privateKey) }
    const o = await pair
    other = { privateKey: o.privateKey, print: await send.keys.fingerprint(o.publicKey), pem: await send.keys.publicKeyPem(o.publicKey), text: await send.keys.publicKeyText(o.publicKey), backup: Buffer.from(await send.keys.backupKey({ privateKey: o.privateKey, passphrase: PHRASE })) }
}, { timeout: WAIT })
after(async () => { await browser?.close(); server?.close(); await api?.close() })

describe('who can open it', { concurrency: 4 }, () => {
    test('a file that is chosen before the code has loaded is not forgotten', async () => {
        const { page, context } = await visitor({ token: true }); let go, seen; const held = new Promise(ok => { go = ok }), asked = new Promise(ok => { seen = ok })
        await context.route('**/send-api.js', async route => { seen(); await held; return route.fallback() })          // wherever it comes from: since v0.2.20 from this site
        await page.goto(origin + '/send/', { waitUntil: 'commit' }); await page.setInputFiles('#file', { name: 'early.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); assert.ok(await page.isDisabled('#go'))
        await asked; assert.ok(await page.isDisabled('#go'), 'the code is held back')
        go(); await page.waitForSelector('#go:enabled'); assert.match(await page.innerText('#picked'), /early\.txt/)
    })
    test('the simplest path is there first: a file, for whoever has the link, and no other choice is asked for', async () => {
        const { page } = await visitor(); await toSend(page)
        assert.deepEqual(await page.evaluate(() => ['what', 'who', 'where'].map(n => document.querySelector(`input[name=${n}]:checked`).value)), ['file', 'open', 'transfer'])
        for (const id of ['#a-secret', '#who-passphrase', '#who-person', '#secret-options', '#where-box', '#vault-options']) assert.ok(!await page.locator(id).first().isVisible(), id)
        assert.ok(!await page.isVisible('#token-notice'), 'the key is asked for after the file (#385)'); await page.setInputFiles('#file', file); assert.ok(await page.isChecked('input[name=via][value=google]'), 'no key: Google is chosen (#385)'); assert.ok(!await page.isVisible('input[name=via][value=transfer]') && await page.isVisible('#have-key'), 'no key: Send is no card, only a small line (#280)'); await page.click('#more summary'); await page.check('input[name=where][value=transfer]'); assert.ok(await page.isVisible('#token-notice')); assert.ok(await page.isDisabled('#go'))
        assert.match(await page.innerText('#token-notice'), /you need an access key[\s\S]*Share a secret instead/); assert.ok(await page.isVisible('#try-google')); await page.click('#try-secret'); assert.ok(await page.isVisible('#secret-text'))      // one sentence, then what works now (#385)
        assert.ok(!await page.isVisible('#token-notice')); assert.ok(!await page.isVisible('#where-box')); assert.ok(await page.isEnabled('#go'))
    })
    test('the six words are on this page only: the browser asks before they are gone, until the person says that they told them; a link that carries its key asks nothing', async () => {
        const v = await visitor({ accept: false, viewport: { width: 390, height: 844 } }), { page } = v; let asked = 0; page.on('dialog', d => { if (d.type() === 'beforeunload') asked++ })
        await page.goto(origin + '/404.html'); await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.click('#start-text'); await page.keyboard.type('made-up'); await page.click('#go', { timeout: WAIT }); await page.waitForSelector('#told-them', { timeout: WAIT })
        const words = await page.innerText('.words'); await page.goBack({ timeout: 3000 }).catch(() => {}); assert.equal(asked, 1); assert.equal(await page.innerText('.words'), words, 'who says no still has them')
        await page.click('#told-them'); await says(page, '#result', /You can close this page/); assert.equal(await page.locator('#told-them').count(), 0); await page.goBack(); await page.waitForURL('**/404.html'); assert.equal(asked, 1); await v.context.close()
    })
    test('a file, whoever has the picture, and the link from before (#418)', async () => {
        const a = await visitor({ token: true }), { link } = await make(a, 'file', 'open'), b = await visitor()
        assert.match(link, /\/open\/#[a-z0-9]{12}\/[\w-]{43}$/); assert.match(await a.page.innerText('#result'), /Whoever has this picture can open the file/)
        await go(b.page, link); await b.page.waitForSelector('#get', { timeout: WAIT }); await openAndSave(b.page)
        for (const v of [a, b]) { for (const h of [NAME, link.slice(-43)]) assert.ok(!v.sent.join().includes(h)); assert.deepEqual(v.faults, []) }
    })
    test('no new links in the form word-word-1234, and one that was made before still opens: with its link, and typed in (issue 281)', async () => {
        const a = await visitor({ token: true }), { page } = a; await toSend(page); assert.equal(await page.locator('input[name=how]').count(), 0, 'how it is handed over is chosen after the sending (#418)')
        const old = 'river-cloud-3847', b = await visitor(); { const { payload } = await send.lockFile({ bytes: new Uint8Array(BYTES), filename: NAME, friendlyToken: old }); await new send.SendTransfers({ endpoint: api.base, accessToken: api.token }).store({ payload, fileSizeBytes: BYTES.length, friendlyToken: old, maxDownloads: 0 }) }
        await go(b.page, `${origin}/open/#${old}`); await b.page.waitForSelector('#get', { timeout: WAIT }); await openAndSave(b.page)
        await go(b.page, `${origin}/open/`); await b.page.fill('#manual', old); await b.page.click('#manual-form [type=submit]'); await b.page.waitForSelector('#get', { timeout: WAIT }); await openAndSave(b.page)
        for (const p of ['/', '/send/', '/for/ai-agents/']) { await page.goto(origin + p); assert.doesNotMatch(await page.evaluate(() => document.body.textContent + document.querySelector('meta[name=description]').content), /river-cloud|on the phone|words (that )?you can say|words to say/, p) }
    })
    test('a file, with a passphrase: opens in another browser, a wrong one is asked for again and uses up no download', async () => {
        const a = await visitor({ token: true }), { link, words } = await make(a, 'file', 'passphrase'), b = await visitor(), { page } = b
        assert.match(link, /\/open\/#[a-z0-9]{12}\/s\.[\w-]+$/); assert.equal(words.split(' ').length, 6)
        assert.match(await a.page.innerText('#result'), /Now tell them the passphrase, another way/); assert.equal(await a.page.innerText('#result .words'), words)
        await quiet(a, link, words, words.split(' ').slice(0, 3).join(' ')); await onlySender(a, link, 'with a passphrase', { passphrase: words })
        const id = link.split('#')[1].split('/')[0]
        await go(page, link); await page.waitForSelector('#unlock-phrase', { timeout: WAIT }); assert.ok(!await page.isVisible('#get'))
        await page.click('#unlock button'); assert.match(await page.innerText('#unlock-says'), /Type the passphrase/)
        await page.fill('#unlock-phrase', 'maple otter'); await page.click('#unlock button'); await page.waitForFunction(() => /did not open/.test(document.querySelector('#unlock-says').textContent), null, { timeout: WAIT })
        assert.ok(!api.log.some(l => l.includes(`/download/${id}`)), 'nothing was downloaded')
        await page.fill('#unlock-phrase', ` ${words[0].toUpperCase()}${words.slice(1).replace(' ', ',  ')} `); await openAndSave(page, () => page.click('#unlock button'))
        await quiet(b, null, NAME, words, words.split(' ').slice(0, 3).join(' '))
    })
    test('a file, for one person: opens where the key is, and nowhere else until the backup is brought back', async () => {
        const a = await visitor({ token: true }), { link } = await make(a, 'file', mine.link)
        assert.match(await a.page.innerText('#result'), new RegExp(`Only the owner of the key ${mine.print} can open it`)); assert.ok(await a.page.isVisible('#result .qr--large svg'))
        await quiet(a, link); await onlySender(a, link, `for the key ${mine.print}`, { privateKey: mine.privateKey })
        const p = await owner.context.newPage(); await go(p, link); await p.waitForSelector('#get-row:not(.hidden)', { timeout: WAIT }); await openAndSave(p); await p.close()
        const b = await visitor(), { page } = b
        await go(page, link); await page.waitForSelector('#no-key', { timeout: WAIT }); assert.match(await page.innerText('#no-key'), new RegExp(`not in this browser[\\s\\S]*${mine.print}`)); assert.ok(!await page.isVisible('#get'))
        await restore(page, Buffer.from('hello'), 'x'); assert.match(await says(page, '#backup-says'), /not a backup/)
        await restore(page, mine.backup, 'six other words'); await page.waitForFunction(() => /did not open/.test(document.querySelector('#backup-says').textContent), null, { timeout: WAIT })
        await restore(page, mine.backup.subarray(0, 2000), mine.words); await page.waitForFunction(() => /damaged/.test(document.querySelector('#backup-says').textContent), null, { timeout: WAIT })
        await restore(page, other.backup, PHRASE); await page.waitForFunction(() => /another key/.test(document.querySelector('#backup-says').textContent), null, { timeout: WAIT })
        await openAndSave(page, () => restore(page, mine.backup, mine.words))
        await quiet(b, null, NAME, mine.words, mine.short.slice(8, 200))
        await go(page, link); await page.waitForSelector('#get-row:not(.hidden)', { timeout: WAIT })                    // and now the key is in this browser too
    })
    test('a secret, whoever has the link and with a passphrase: opens on /secret/, and no server and no storage has any of it', async () => {
        for (const how of ['open', 'passphrase']) {
            const a = await visitor({ token: true }), before = await a.page.goto(origin + '/404.html').then(() => stored(a.page)), { link, words } = await make(a, 'secret', how)
            assert.match(link, /^s\.[\w-]+$/); assert.ok(a.sent.every(s => s.startsWith('GET ')))
            await a.page.waitForFunction(() => localStorage.getItem('send.sgit.ai.badges')); const badge = await a.page.evaluate(k => { const b = localStorage.getItem(k); localStorage.removeItem(k); return b }, 'send.sgit.ai.badges')
            assert.match(badge, /^\{"earned":\{"first-secret":"20\d\d-\d\d-\d\d"\},"secrets":\{"count":1,"first":\d{13}\}\}$/); assert.equal(await stored(a.page), before, 'beside the badge, the page that made it keeps nothing')
            await quiet(a, link, TEXT, 'tulip-ladder-42', ...(words ? [words] : [])); assert.ok(!(await a.page.content()).includes('tulip-ladder'))
            const b = await visitor(), { page } = b
            await paste(page, link, '/secret/'); if (words) { await has(page, 'ask'); await page.fill('#phrase', words); await page.click('#ask-button') } await has(page, 'read'); assert.equal(await page.innerText('#read-text'), TEXT)
            await quiet(b, null, 'tulip-ladder-42', ...(words ? [words] : []))
        }
    })
    test('a secret, for one person: opens on /open/ with the key, at once, Hide hides it, and a new visit shows nothing of it', async () => {
        const a = await visitor(), { link } = await make(a, 'secret', mine.link)
        assert.match(link, /^s\.[\w-]+$/); assert.ok(a.sent.every(s => s.startsWith('GET '))); await quiet(a, link, TEXT, 'tulip-ladder-42')
        const p = await owner.context.newPage(); await paste(p, link)
        assert.equal(await shown(p), TEXT); assert.equal(await p.evaluate(() => document.querySelectorAll('#secret-text *').length), 0, 'text, and not markup')
        await p.click('#copy-secret'); await p.waitForFunction(() => document.querySelector('#copy-secret').textContent === 'Copied', null, { timeout: WAIT }); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), TEXT)
        await p.click('#reveal'); assert.equal(await p.innerText('#secret-text'), 'Hidden')
        await p.click('#close-secret'); assert.ok(!(await p.content()).includes('tulip-ladder')); await quiet({ ...owner, page: p }, null, 'tulip-ladder-42')
        await paste(p, link); await shown(p); await p.evaluate(() => dispatchEvent(new Event('pagehide'))); assert.ok(!(await p.content()).includes('tulip-ladder')); await p.close()
        const b = await visitor(); await paste(b.page, link); await b.page.waitForSelector('#no-key', { timeout: WAIT }); assert.match(await b.page.innerText('#no-key'), /not for you, and we cannot open it either/)
        await restore(b.page, mine.backup, mine.words); assert.equal(await shown(b.page), TEXT)
    })
    test('a damaged link, a secret that ended, and a key that was changed: a clear message each time', async () => {
        const { page } = await visitor(), to = (await send.keys.readPublicKey(mine.link)).publicKey, box = '#progress', open = `${origin}/open/`
        const told = async (link, want) => { await go(page, link); await page.waitForFunction(w => new RegExp(w).test(document.querySelector('#progress').textContent), want.source, { timeout: WAIT }) }
        const t = new send.SendTransfers({ endpoint: api.base, accessToken: api.token }), { payload, keyString } = await send.lockFile({ bytes: BYTES, filename: NAME }), { transferId } = await t.store({ payload })
        const key = await send.secret.sealKey({ keyString, opens: 'person', to })
        await told(`${open}#${transferId}/${key.slice(0, -9)}`, /The key in this link is damaged or incomplete/)
        await told(`${open}#${transferId}/${send.secret.toText(await send.secret.seal({ text: 'x', opens: 'open', endsAt: null }))}`, /does not hold the key of a file/)
        const old = await send.secret.seal({ text: TEXT, opens: 'person', to, endsAt: new Date(1e12), now: 1e12 - 1 })
        await told(`${open}#${send.secret.toText(old)}`, /This secret ended on 2001/)
        // changed on the way, with the checksum made right again: only the encryption can notice
        const b = await send.secret.seal({ text: TEXT, opens: 'person', to, endsAt: null }); b[300] ^= 1; b.set(send.secret.checksum(b.subarray(0, -2)), b.length - 2)
        const p = await owner.context.newPage(); await go(p, `${open}#${send.secret.toText(b)}`); await p.waitForFunction(() => /did not open/.test(document.querySelector('#progress').textContent), null, { timeout: WAIT }); await p.close()
        assert.ok(await page.locator(box).count())
    })
    test('what a person pastes as a key: PEM, a bundle and a link are taken, and everything else gets an answer', async () => {
        const v = await visitor({ clipboard: true }), { page } = v; await toSend(page); await choice(page, 'input[name=who][value=person]')
        const otherLong = await send.keys.compareText((await send.keys.readPublicKey(other.text)).publicKey); assert.match(otherLong, /^([0-9a-f]{4} ){7}[0-9a-f]{4}$/)
        const give = async x => { await page.fill('#their-key', ''); await page.fill('#their-key', x); return (await says(page, '#their-key-says')).replace(/\s+/g, ' ') }
        for (const x of [other.pem, JSON.stringify({ agent: 'made up', bundle: { v: 1, encrypt: other.pem, fingerprint: other.print, label: '<img src=x>' } }), other.text, `${origin}/send/#${other.text}`]) assert.match(await give(x), new RegExp(`This is the key ${other.print}\\. Compare this: ${otherLong} ?Ask the person to read theirs`))
        assert.match(await give('hello'), /no public key/); assert.match(await give(other.text.slice(0, 300)), /damaged/); assert.equal(await page.getAttribute('#their-key', 'aria-invalid'), 'true')
        for (const x of [mine.pem, mine.short, `${origin}/send/#${mine.short}`]) { assert.match(await give(x), /That was a private key[\s\S]*kept nothing/); assert.equal(await page.inputValue('#their-key'), '') }
        await asSecret(page); await page.fill('#secret-text', 'x'); await page.click('#go'); await page.waitForTimeout(200); assert.ok(!await page.isVisible('#result'))
        await give('hello'); await page.fill('#their-key', ''); await page.click('#go'); assert.match(await says(page, '#their-key-says'), /Give this page the picture with their public key first/)
        await page.click('#who-person summary'); await page.click('#ask-copy'); assert.match(await page.evaluate(() => navigator.clipboard.readText()), /\/keys\/ and make your key there/)
        await quiet(v, null, mine.short.slice(8, 200), mine.pem.slice(40, 90))
    })
    test('an old link to receive still opens the send page with them in it; damaged or private, it says so', async () => {
        const v = await visitor(), { page } = v
        await go(page, mine.link); await page.waitForSelector('#their-print', { timeout: WAIT }); assert.equal(await page.innerText('#their-print'), mine.print)
        assert.match(await page.innerText('#to-notice'), /can be opened only by them/); assert.ok(await page.isChecked('input[name=who][value=person]'))
        await go(page, mine.link.slice(0, -5)); assert.match(await says(page, '#to-notice'), /This link is damaged or incomplete/)
        await toSend(page, `#${mine.short}`); assert.match(await says(page, '#to-notice'), /private key in it/); assert.ok(!page.url().includes('#'))
        await go(page, `${origin}/open/#${mine.short}`); assert.match(await says(page, '#open-box'), /That was a private key/); assert.ok(!page.url().includes('#')); assert.ok(!(await page.content()).includes(mine.short.slice(0, 60)))
        await go(page, `${origin}/open/#some.thing/that-holds-a-key-perhaps`); assert.match(await says(page, '#open-box'), /does not know that link/); assert.ok(!(await page.innerText('main')).includes('that-holds'), 'no part of the link is shown')
        await go(page, mine.link.replace('/send/', '/open/')); await page.click('#send-to-them'); await page.waitForSelector('#their-print', { timeout: WAIT }); assert.equal(page.url(), origin + '/send/', 'the key goes on as a note, and not in the address')
        await quiet(v, null, mine.short.slice(8, 200))
    })
    test('a passphrase that is easy to guess is refused, one of your own is taken, and it is not repeated on the page', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await asSecret(page); await page.fill('#secret-text', 'x'); await choice(page, 'input[name=who][value=passphrase]')
        const first = await page.inputValue('#phrase'); await page.click('#phrase-make'); assert.notEqual(await page.inputValue('#phrase'), first)
        await page.click('#phrase-show'); assert.equal(await page.getAttribute('#phrase', 'type'), 'password')
        for (const [w, say] of [['hello', /too easy to guess/], ['', /Type a passphrase/]]) { await page.fill('#phrase', w); await page.click('#go'); await page.waitForFunction(s => new RegExp(s).test(document.querySelector('#phrase-note').textContent), say.source, { timeout: WAIT }); assert.ok(!await page.isVisible('#result')) }
        const { link } = await make(v, 'secret', 'passphrase', { own: PHRASE }); assert.ok(!(await page.innerText('#result')).includes(PHRASE)); assert.match(await page.innerText('#result'), /that you typed/); await quiet(v, link, PHRASE)
    })
    test('a secret with no end date says so, and an empty one is refused. How long it can be is in test_pictures.mjs', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await asSecret(page)
        await page.click('#go'); assert.match(await page.innerText('#secret-says'), /Type or paste your secret first/); assert.equal(await page.getAttribute('#secret-text', 'aria-invalid'), 'true')
        await page.fill('#secret-text', 'x'); await choice(page, 'input[name=who][value=open]'); await page.selectOption('#secret-days', '0'); await page.click('#go'); const text = await textOf(page)
        assert.match(await page.textContent('#result'), /no end date/); assert.equal((await send.secret.open(send.secret.fromText(text))).endsAt, null)
    })
    test('several files are one zip for every way to open it; a vault goes with a link only, and is left when another way is chosen', async () => {
        const { page } = await visitor({ token: true }); await toSend(page); await page.setInputFiles('#file', [file, { ...file, name: 'two.bin' }])
        await page.waitForFunction(() => /files\.zip/.test(document.querySelector('#picked').textContent)); assert.ok(await page.isEnabled('#go')); await choice(page, 'input[name=where][value=vault]'); assert.match(await page.innerText('#many-note'), /go into the vault one by one/); assert.ok(await page.isEnabled('#go'))
        await choice(page, 'input[name=who][value=passphrase]'); assert.ok(await page.isChecked('input[name=where][value=transfer]')); assert.ok(await page.isDisabled('input[name=where][value=vault]')); assert.ok(await page.isEnabled('#go')); assert.ok(await page.isHidden('#many-note'))
    })
    test('a folder can still go into a vault, file by file and with its subfolders, for somebody with an access key who chooses that', async () => {
        const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), top = await mkdtemp(path.join(tmpdir(), 'send-')), at = path.join(top, 'Papers'); await mkdir(path.join(at, 'b/deep'), { recursive: true }); await writeFile(path.join(at, 'a.txt'), 'a'); await writeFile(path.join(at, 'b/deep/c.txt'), 'made up')
        const { page } = await visitor({ token: true }), b = await visitor(); await toSend(page); await page.setInputFiles('#folder', at); await page.waitForFunction(() => /Papers\.zip 2 files/.test(document.querySelector('#picked').textContent)); await choice(page, 'input[name=where][value=vault]'); await page.click('#go'); await oldLink(page)
        await b.page.goto(await oldLink(page)); await b.page.click('#get'); await b.page.waitForSelector('#files li', { timeout: 60000 }); const list = await b.page.innerText('#files'); assert.match(list, /Papers\/a\.txt/); assert.match(list, /Papers\/b\/deep\/c\.txt/); await rm(top, { recursive: true })
    })
    test('a key that sgit made is the recipient, and the file opens with it', { skip: spawnSync('python3', ['-c', 'from sgit_ai.crypto.PKI__Crypto import PKI__Crypto']).status === 0 ? false : 'sgit is not installed' }, async () => {
        const r = spawnSync('python3', ['-c', 'import json\nfrom sgit_ai.crypto.PKI__Crypto import PKI__Crypto as P\np = P(); k, u = p.generate_encryption_key_pair()\nprint(json.dumps(dict(private=p.export_private_key_pem(k), bundle=dict(v=1, encrypt=p.export_public_key_pem(u), fingerprint=p.compute_fingerprint(u)))))'], { encoding: 'utf8' }), sgit = JSON.parse(r.stdout)
        const a = await visitor({ token: true }), { link } = await make(a, 'file', JSON.stringify(sgit.bundle)), part = send.link.parseFragment(link), { privateKey } = await send.keys.importPrivateKey(sgit.private)
        assert.match(await a.page.innerText('#result'), new RegExp(sgit.bundle.fingerprint))
        const got = await new send.SendTransfers({ endpoint: api.base }).receive({ transferId: part.transferId, keyString: await send.secret.openKey(part.sealedKey, { privateKey }) })
        assert.equal(got.filename, NAME); assert.ok(BYTES.equals(Buffer.from(got.bytes)))
    })
})

describe('your key, on /keys/', { concurrency: 4 }, () => {
    test('the private half is kept in a form that nothing can take out, the backup is encrypted, and nothing was sent', async () => {
        const { page } = owner
        assert.match(mine.name, /^send-key-backup-[0-9a-f]{16}\.txt$/); assert.equal(await page.locator('#my-key a[href*="#"], #my-key .qr').count(), 0)
        assert.equal((await send.keys.readPublicKey(mine.link)).fingerprint, mine.print); assert.ok((await page.innerText('#my-key')).includes(mine.print))
        assert.ok((await page.innerText('#my-key')).includes('Compare this: ' + await send.keys.compareText((await send.keys.readPublicKey(mine.link)).publicKey))); assert.match(await page.innerText('#my-key'), /Safari does it when you do not use a site for 7 days/)
        const kept = await page.evaluate(async () => {
            const db = await new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys'); r.onsuccess = () => ok(r.result); r.onerror = no })
            const [e] = await new Promise(ok => { const r = db.transaction('mine').objectStore('mine').getAll(); r.onsuccess = () => ok(r.result) }); db.close()
            const out = []; for (const f of ['pkcs8', 'jwk']) out.push(await crypto.subtle.exportKey(f, e.privateKey).then(() => 'taken', () => 'refused'))
            return { fields: Object.keys(e).sort(), extractable: e.privateKey.extractable, out }
        })
        assert.deepEqual(kept, { fields: ['backup', 'created', 'fingerprint', 'privateKey', 'publicText'], extractable: false, out: ['refused', 'refused'] })
        const text = mine.backup.toString(); for (const h of [mine.words, 'PRIVATE', mine.short.slice(8, 60)]) assert.ok(!text.includes(h)); assert.ok(text.length < 6000)
        assert.ok(owner.sent.every(s => s.startsWith('GET '))); await quiet(owner, mine.link, mine.words, mine.short.slice(8, 200), mine.pem.slice(40, 90)); assert.ok(!(await page.content()).includes(mine.words))
    })
    test('bring it back in another browser, delete it with a confirm, and saying no keeps it', async () => {
        const v = await visitor({ accept: false }), { page } = v; await page.goto(origin + '/keys/'); await page.click('#my-key summary', { timeout: WAIT })
        await restore(page, mine.backup, mine.words); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); assert.equal(await page.textContent('#receive-key'), mine.link.split('#')[1])
        await page.click('[data-delete]'); await page.waitForFunction(() => document.querySelector('#receive-key')); assert.match(v.asked, new RegExp(mine.print))
        await page.reload(); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT })
        page.removeAllListeners('dialog'); page.on('dialog', d => d.accept()); await page.click('[data-delete]'); await page.waitForSelector('#make-key', { timeout: WAIT })
        await page.reload(); await page.waitForSelector('#make-key', { timeout: WAIT }); await quiet(v, null, mine.words)
    })
    test('with nothing kept, the page says so first, and offers nothing to forget or to save; with something kept it does', async () => {
        const empty = await visitor(), { page } = empty; await page.goto(origin + '/keys/'); await page.waitForSelector('#make-key', { timeout: WAIT }); assert.equal(await page.innerText('#kept'), 'This browser keeps no keys for you yet.')
        assert.ok((await page.locator('#kept').boundingBox()).y < (await page.locator('#yours').boundingBox()).y); for (const hidden of ['#clear', '#export', '#about-ring', '#keys h3']) assert.equal(await page.locator(hidden + ':visible').count(), 0, hidden)
        assert.doesNotMatch(await page.innerText('main'), /Forget|\(0\)|none/); assert.match(await page.innerText('#keys'), /The keyring is empty/); assert.ok(await page.isVisible('label[for=import]'))
        await page.click('#my-key summary'); await restore(page, mine.backup, mine.words); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); assert.ok(await page.isHidden('#kept')); assert.ok(await page.isHidden('#clear'), 'a key of your own is not in the keyring')
        const full = (await visitor({ token: true })).page; await full.goto(origin + '/keys/'); await full.waitForSelector('#make-key', { timeout: WAIT }); assert.ok(await full.isHidden('#kept')); for (const shown of ['#clear', '#export', '#about-ring']) assert.ok(await full.isVisible(shown), shown)
        assert.deepEqual(await full.locator('#keys h3').allInnerTexts(), ['Access keys (1)']); await full.click('#clear'); await full.waitForSelector('#kept:not(.hidden)'); assert.ok(await full.isHidden('#clear')); assert.deepEqual([...empty.faults], [])
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`${colorScheme}, ${width} px: no sideways scroll, and the accessibility check`, async () => {
        const v = await visitor({ token: true, colorScheme, viewport: { width, height: 844 } }), { page } = v
        const look = async name => {
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' scrolls sideways')
            if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `lock-${colorScheme}-${width}-${name}.png`), fullPage: true })
            if (!axe) return
            const r = await page.evaluate(`${axe}; axe.run()`)
            assert.deepEqual(r.violations.map(x => `${name}: ${x.id} ${x.nodes.map(n => n.target + ' ' + n.any.map(a => a.message)).join(' | ')}`), [])
        }
        await toSend(page); await look('1-send'); await asSecret(page); await look('2-secret')
        await page.fill('#secret-text', TEXT); await choice(page, 'input[name=who][value=passphrase]'); await look('3-passphrase'); await page.fill('#phrase', 'x'); await page.click('#go'); await look('3-easy'); await page.click('#phrase-make'); await page.click('#go'); await textOf(page); await look('4-passphrase-result')
        await make(v, 'file', mine.link); await look('5-person-result'); await toSend(page, '#' + mine.link.split('#')[1]); await page.waitForSelector('#their-print'); await page.click('#who-person summary'); await look('6-person')
        const to = (await send.keys.readPublicKey(mine.link)).publicKey, link = `${origin}/open/#${send.secret.toText(await send.secret.seal({ text: TEXT, opens: 'person', to, endsAt: null }))}`
        await go(page, link); await page.waitForSelector('#no-key', { timeout: WAIT }); await look('7-no-key')
        await page.goto(origin + '/keys/'); await page.waitForSelector('#make-key', { timeout: WAIT }); await look('8-keys'); await page.click('#my-key summary'); await restore(page, mine.backup, mine.words); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); await look('9-my-key')
        await go(page, link); await shown(page); await look('10-open')
        const { link: locked } = await make(v, 'file', 'passphrase'); await go(page, locked); await page.waitForSelector('#unlock-phrase', { timeout: WAIT }); await look('11-ask')
        if (width === 390) { const k = await visitor({ colorScheme, viewport: { width, height: 844 } }); await k.page.goto(origin + '/keys/'); await k.page.click('#make-key'); await k.page.waitForSelector('#backup-words', { timeout: WAIT }); if (process.env.SHOTS) await k.page.screenshot({ path: path.join(process.env.SHOTS, `lock-${colorScheme}-${width}-12-backup.png`), fullPage: true }) }
    })
})
