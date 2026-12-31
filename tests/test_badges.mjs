/* test_badges.mjs: the badges (issue 316). Each one is earned by really doing the thing, in the way of a person. After each step the whole storage
 * of the browser is read and compared, so nothing private can hide there. Every name, secret and key here is made up.
 *
 *   node --test tests/test_badges.mjs
 *
 * PART=earn, keep or looks runs one part. AXE=/path/to/axe-core adds the accessibility check. SHOTS=/some/folder keeps pictures. See browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, says, saved, look, go, toSend, toOpen, openText, lockSecret, send, agents, origin, choice, asSecret, ready, takePicture, intoVault, oldLock, backupOf } from './browser.mjs'
import { oldLink } from './old-link.mjs'
import { parts } from './stop.mjs'

const { skip } = parts('earn', 'keep', 'looks'), KEY = 'send.sgit.ai.badges', LINE = '.badge-line', SECRET = 'tulip-ladder-42', FILE = 'quarterly-tulips.txt', NAME = 'Maren Tulipfield'
const IDS = ['first-secret', 'opened-one', 'five-secrets', 'key-holder', 'for-one-person', 'contact'], crumb = agents.find(a => a.id === 'crumb')
let maren, today
before(async () => {
    await start(); const { publicKey } = await send.keys.makeKeyPair(); maren = { text: await send.keys.publicKeyText(publicKey), print: await send.keys.fingerprint(publicKey), compare: await send.keys.compareText(publicKey) }
}, { timeout: WAIT }); after(end)

/** Every place where a page can keep something, as it is. */
const storage = page => page.evaluate(async () => {
    const all = { local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie, name, caches: await caches.keys(), db: {} }
    for (const { name: n } of await indexedDB.databases()) {
        const db = await new Promise((ok, no) => { const r = indexedDB.open(n); r.onsuccess = () => ok(r.result); r.onerror = no })
        for (const s of db.objectStoreNames) all.db[`${n}/${s}`] = await new Promise(ok => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result.map(x => Object.keys(x).sort().join())) })
        db.close()
    }
    return all
})
const badges = async page => JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY))
/** What is kept beside the badges. It has to be the same with badges and without. */
const besides = async page => { const all = await storage(page), credit = all.local['send.sgit.ai.credit']; delete all.local[KEY]
    if (credit) { assert.match(credit, /^\{"v":1,"left":-?\d+,"list":\[(\{"kind":"(file|drive|secret)","pence":\d+,"at":"20\d\d-\d\d-\d\d"\},?)+\]\}$/, 'the number at the top (82): kinds and days alone'); delete all.local['send.sgit.ai.credit'] }
    return all }
const day = page => page.evaluate(() => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) })
const earned = async (page, ...ids) => { today ??= await day(page); return Object.fromEntries(ids.map(i => [i, today])) }
// /open/ asks for its own icon with the time as the only thing after ?, so that no cache answers for the host (Issues__Send #749): the request says no more than itself
const only = v => { for (const s of v.sent) { assert.match(s, /^GET (http:\/\/localhost:\d+\/|https:\/\/api\.send\.sgit\.ai\/|blob:)/); for (const w of [SECRET, FILE, KEY, maren.print.slice(7)]) assert.ok(!s.includes(w), `${w} was sent`); assert.doesNotMatch(s.split(' ')[1].replace(/\/assets\/icon\.svg\?\d+$/, ''), /[?#]/, 'nothing goes along in an address'); assert.match(s, / $/, 'and nothing in a body') } assert.deepEqual(v.faults, []) }
/** Chooses Maren, or somebody else, on /send/. */
const forKey = async (page, text, print) => { await choice(page, 'input[name=who][value=person]'); await page.fill('#their-key', text); await says(page, '#their-key-says', new RegExp(print)) }
const again = async (page, text) => { await page.click('#again'); return lockSecret(page, text) }
const later = async (page, ms) => page.clock.setFixedTime(await page.evaluate(() => Date.now()) + ms)
/** A file on the server in memory, sent by somebody else on /send/. */
async function sendFile(v) {
    const { page } = v; await toSend(page); await page.setInputFiles('#file', { name: FILE, mimeType: 'text/plain', buffer: Buffer.from(SECRET) }); await page.click('#go'); await oldLink(page)
    return oldLink(page)
}
/** A first key, which starts the persona (#843 c), and the persona saved as a file: then the key would outlive this browser, which is the badge Key holder. */
const makeKey = async page => { await page.click('#make-key', { timeout: WAIT }); await page.waitForSelector('#file-offer, #backup-offer', { timeout: WAIT }); const persona = await page.locator('#file-offer').count() > 0          // with things from before, or no storage, the key is made as before (#843 c)
    await page.click(persona ? '#file-offer summary' : '#backup-offer summary'); return { file: await saved(page, () => page.click(persona ? '#save-persona-file' : '#save-backup')) } }
const shelf = async (page, id) => { await go(page, '/keys/'); await page.waitForSelector('#badges-have', { timeout: WAIT }); return page.locator(`[data-badge="${id}"]`).innerText() }

describe('each badge is earned by doing it', { concurrency: 2, skip: skip('earn') }, () => {
    test('first secret: after the picture is there, one quiet line below it, once; and only the badge and the day are kept', async () => {
        const v = await visitor(), { page } = v; await toSend(page); assert.equal(await badges(page), null, 'a visit leaves nothing'); const before = await besides(page)
        assert.equal(await page.locator(LINE).getAttribute('role'), 'status'); assert.equal(await page.innerText(LINE), '', 'the place is there before the words, so that a screen reader says them')
        await asSecret(page); await page.click('#go'); await says(page, '#secret-says', /Type or paste/); assert.equal(await badges(page), null, 'a try that failed')
        await page.fill('#secret-text', 'x'.repeat(1501)); await page.click('#go'); assert.equal(await badges(page), null, 'too long')
        await page.fill('#secret-text', SECRET); await choice(page, 'input[name=who][value=passphrase]'); await page.fill('#phrase', 'easy'); await page.click('#go'); await says(page, '#phrase-note', /too easy/); assert.equal(await badges(page), null, 'a passphrase that we refuse')
        await choice(page, 'input[name=who][value=open]'); await lockSecret(page, SECRET); assert.match(await says(page, LINE, /New badge/), /^New badge: First secret\. You encrypted a secret\. See your badges$/)
        const kept = await badges(page), { first } = kept.secrets; assert.ok(Math.abs(first - Date.now()) < WAIT); assert.deepEqual(kept, { earned: await earned(page, 'first-secret'), secrets: { count: 1, first } }); assert.deepEqual(await besides(page), before)
        const [pic, line] = await Promise.all(['#result', LINE].map(s => page.locator(s).boundingBox())); assert.ok(line.y >= pic.y + pic.height, 'below the result'); assert.ok(await page.isVisible('#secret-picture')); assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H2', 'the focus is on the result')
        assert.deepEqual([await page.getAttribute(LINE + ' a', 'href'), await page.getAttribute(LINE + ' a', 'target')], ['/keys/#badges', '_blank'], 'the picture is not lost')
        await page.click('#again'); assert.equal(await page.innerText(LINE), ''); await lockSecret(page, 'another'); await page.waitForTimeout(300); assert.equal(await page.innerText(LINE), '', 'once'); assert.equal((await badges(page)).secrets.count, 2); only(v)
        assert.match(await shelf(page, 'first-secret'), /First secret\s+You encrypted a secret\.\s+Earned on \d+ \w+ 20\d\d/); assert.match(await page.locator('[data-badge="five-secrets"]').innerText(), /You have two so far/)
    })
    test('five secrets: not five in one minute; one more a little later is enough, and then the count and its time are gone', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await page.clock.setFixedTime(Date.now()); await lockSecret(page, SECRET); const { first } = (await badges(page)).secrets; assert.equal(first % 60000, 0, 'a minute, and not a moment')
        for (let i = 2; i <= 6; i++) { await later(page, 9000); await again(page, `${SECRET} ${i}`) }
        assert.deepEqual(await badges(page), { earned: await earned(page, 'first-secret'), secrets: { count: 5, first } }, 'six in 45 seconds'); await go(page, '/keys/'); await says(page, '[data-badge="five-secrets"]', /all in one minute. Encrypt one more a little later/)
        await toSend(page); await page.clock.setFixedTime(first + 61000); await lockSecret(page, SECRET); await says(page, LINE, /New badge: Five secrets/); assert.deepEqual(await badges(page), { earned: await earned(page, 'first-secret', 'five-secrets') })
        await again(page, SECRET); assert.deepEqual(await badges(page), { earned: await earned(page, 'first-secret', 'five-secrets') }, 'nothing is counted any more'); only(v)
    })
    test('five secrets, slowly: the time of the first goes with the second, and four are not enough', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await page.clock.setFixedTime(Date.now()); await lockSecret(page, SECRET)
        for (let i = 2; i <= 4; i++) { await later(page, 121000); await again(page, SECRET); await page.waitForTimeout(100); assert.deepEqual((await badges(page)).secrets, { count: i }) }
        await again(page, SECRET); await says(page, LINE, /Five secrets/); only(v)
    })
    test('for one person: a secret and a file for the key of somebody, and not for your own key', async () => {
        const v = await visitor({ token: true }), { page } = v; await go(page, '/keys/'); await makeKey(page); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); const mine = await page.textContent('#receive-key')
        await toSend(page); await choice(page, 'input[name=who][value=person]'); await page.fill('#their-key', mine); await page.waitForSelector('#their-print', { timeout: WAIT }); await lockSecret(page, SECRET); await says(page, LINE, /First secret/); assert.ok(!(await badges(page)).earned['for-one-person'], 'your own key')
        const other = await visitor({ token: true }), p = other.page; await toSend(p); await forKey(p, maren.text, maren.print); await p.setInputFiles('#file', { name: FILE, mimeType: 'text/plain', buffer: Buffer.from(SECRET) }); await p.click('#go'); await oldLink(p)
        await says(p, LINE, /^New badge: For one person/); assert.deepEqual(await badges(p), { earned: await earned(p, 'for-one-person') }, 'a file is no secret')
        const third = await visitor(), q = third.page; await toSend(q); await asSecret(q); await q.fill('#secret-text', SECRET); await forKey(q, maren.text, maren.print); await lockSecret(q, SECRET); assert.match(await says(q, LINE, /new badges/), /^Two new badges: First secret and For one person\./)
        const all = JSON.stringify((await storage(q)).local); for (const w of [SECRET, maren.print, maren.print.slice(7), maren.text.slice(3, 40)]) assert.ok(!all.includes(w), w); only(third)
    })
    test('key holder: with the backup, and not before it; and bringing a key back counts, a wrong backup does not', async () => {
        const v = await visitor(), { page } = v; await go(page, '/keys/'); await page.click('#make-key', { timeout: WAIT }); await page.click('#file-offer summary', { timeout: WAIT }); assert.equal(await badges(page), null, 'a key, and no file of its persona yet')
        await saved(page, () => page.click('#save-persona-file')); await says(page, LINE, /^New badge: Key holder\. You have your own key, and it would outlive this browser/);          // the file of the persona (#843 c, the conductor)
        const { words, backup: body } = await backupOf(), file = { body }; assert.deepEqual(await badges(page), { earned: await earned(page, 'key-holder') }); assert.equal(await page.getAttribute(LINE + ' a', 'href'), '#badges'); await says(page, '#badges-have', /Key holder/)
        const { local } = await storage(page), rest = JSON.stringify((await besides(page)).local); assert.ok(!local[KEY].includes('sha256')); assert.ok(!rest.includes('sha256')); only(v)          // beside our own entry, compared whole above: its name holds "badge", which is also a word for a phrase
        const b = await visitor(), p = b.page, back = async w => { await p.setInputFiles('#backup-file', { name: 'b.txt', mimeType: 'text/plain', buffer: file.body }); await p.fill('#backup-phrase', w); await p.click('#my-key .ask button') }
        await go(p, '/keys/'); await p.click('#my-key summary', { timeout: WAIT }); await back('other words'); await says(p, '#backup-says', /did not open/); assert.equal(await badges(p), null); await back(words); await says(p, LINE, /Key holder/); only(b)
    })
    test('opened one: a file of somebody else that was really opened; not your own, not with a wrong key, and not by coming with a link', async () => {
        const a = await visitor({ token: true }), link = await sendFile(a); assert.equal(await badges(a.page), null, 'a file with a plain link gives none')
        await go(a.page, link); await a.page.click('#get', { timeout: WAIT }); await says(a.page, '#progress', /It is open/); assert.equal(await badges(a.page), null, 'what this browser sent itself')
        const b = await visitor(), { page } = b, bad = link.slice(0, -4) + (link.endsWith('AAAA') ? 'BBBA' : 'AAAA'); await go(page, bad); await page.click('#get', { timeout: WAIT }); await says(page, '#progress', /EDECRYPT|does not open|damaged/); assert.equal(await badges(page), null, 'a wrong key')
        await go(page, link); await page.waitForSelector('#get', { timeout: WAIT }); assert.equal(await badges(page), null, 'only looking'); const before = await besides(page)
        await page.click('#get'); await says(page, LINE, /^New badge: Opened one\. You opened a file that somebody sent you/); assert.deepEqual(await badges(page), { earned: await earned(page, 'opened-one') }); assert.deepEqual(await besides(page), before)
        await page.evaluate(() => { location.hash = '#hello' }); await says(page, '#open-box', /does not know/); assert.ok(await page.isVisible('#manual')); assert.equal(await page.innerText(LINE), '')
    })
    test('opened one: a file out of a vault that somebody shared, when it was really read; not your own vault', async () => {
        const a = await visitor({ token: true }), { page } = a; await toSend(page); await page.setInputFiles('#file', ['a.txt', 'b.txt'].map(name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(SECRET) }))); await intoVault(page); await page.click('#go'); const link = await oldLink(page)
        const take = async p => { await go(p, link); await p.click('#get', { timeout: WAIT }); await p.waitForSelector('#files .btn', { timeout: WAIT }); assert.equal(await badges(p), null, 'only looking'); await saved(p, () => p.locator('#files .btn').first().click()) }
        await take(page); await page.waitForTimeout(300); assert.equal(await badges(page), null); const b = await visitor(); await take(b.page); await says(b.page, LINE, /Opened one/); assert.deepEqual(await badges(b.page), { earned: await earned(b.page, 'opened-one') })
    })
    test('contact: when you say that you compared; not by keeping one, not after "Cancel", and not from a file', async () => {
        const all = p => p.context().addInitScript(() => { if (location.pathname === '/contacts/') new MutationObserver(() => { for (const d of document.querySelectorAll('main details:not([open])')) d.open = true }).observe(document, { childList: true, subtree: true }) }), v = await visitor({ accept: false }), { page } = v, open = async p => { await all(p); await go(p, '/contacts/'); await p.waitForSelector('#people > *', { timeout: WAIT }) }, add = async (p, compared) => { await p.fill('#key-text', maren.text); await p.fill('#new-name', NAME, { timeout: WAIT }); await p.click('#keep'); await says(p, '#list-says', /in your contacts now/); await p.click('#saved-all'); if (compared) await p.click('button:text("We compared it")') }
        await open(page); await add(page); assert.equal(await badges(page), null); await page.click('button:text("We compared it")'); assert.match(v.asked, /read this to you/); assert.equal(await badges(page), null, 'Cancel')
        v.accept = true; const file = await saved(page, () => page.click('#export')); await page.click('button:text("We compared it")'); await says(page, LINE, /^New badge: Contact\. You compared a key with somebody/); assert.deepEqual(await badges(page), { earned: await earned(page, 'contact') }); assert.ok(!JSON.stringify((await storage(page)).local).includes(NAME)); only(v)
        const b = await visitor(); await open(b.page); await add(b.page, true); await says(b.page, LINE, /Contact/); const c = await visitor(); await open(c.page); await c.page.setInputFiles('#import-file', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(file.body.toString().replace('{', '{"compared":"2026-01-01",')) }); await says(c.page, '#file-says', /Brought back 1/); assert.equal(await badges(c.page), null)
    })
})

describe('what is kept, and what is not', { concurrency: 2, skip: skip('keep') }, () => {
    test('the pages that say they keep nothing keep nothing: /secret/, a password from its use case, and a secret on /open/', async () => {
        for (const to of ['/secret/share/', '/use-cases/send-a-password/']) {
            const v = await visitor(), { page } = v, on = id => page.waitForSelector(`#${id}:not([hidden])`, { timeout: WAIT }); await go(page, to); await on('make'); await oldLock(page); const before = await storage(page), words = await page.inputValue('#words')
            await page.fill('#secret', SECRET); await ready(page); await page.click('#block-box summary'); await page.waitForFunction(() => document.querySelector('#block').value); const text = await page.inputValue('#block'); await takePicture(page); assert.match(await page.innerText('#say'), /The words are only in this tab/); await page.click('#told'); assert.match(await page.innerText('#done'), /kept nothing/)
            assert.deepEqual(await storage(page), before, to); await go(page, '/secret/'); await page.click('#have-one'); await page.fill('#pasted', text); await page.click('#paste-form button'); await on('ask'); await page.fill('#phrase', words); await page.click('#ask-button'); await on('read'); assert.deepEqual(await storage(page), before)
            await openText(page, text); await page.waitForURL('**/secret/'); await on('ask'); await page.fill('#phrase', words); await page.click('#ask-button'); await on('read'); await page.waitForTimeout(200); assert.deepEqual(await storage(page), before, 'given to /open/, opened by /secret/, and the note is gone')
            assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage).filter(k => /pass-on|badge/.test(k))), []); only(v)
        }
    })
    test('the other use cases give none, and the code of the badges is not on a page that keeps nothing', async () => {
        const v = await visitor(), { page } = v; await go(page, '/use-cases/for-one-person/#' + maren.text); await page.waitForSelector('#their-print', { timeout: WAIT }); await page.fill('#secret-text', SECRET); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #locked-text', { state: 'attached', timeout: WAIT }); await page.waitForTimeout(300)
        assert.equal(await badges(page), null); await go(page, '/use-cases/ask-for-a-secret/'); await makeKey(page); await page.waitForSelector('#ask-message', { timeout: WAIT }); assert.equal(await badges(page), null); only(v)
        const uses = []; for (const d of ['app', 'secret', 'secret/kinds', 'tools', 'designs', 'for']) for (const f of await readdir(path.join(ROOT, 'website/assets', d))) if (/\.m?js$/.test(f) && !f.startsWith('badge') && /badge-(keep|shelf)|send\.sgit\.ai\.badges/.test(await readFile(path.join(ROOT, 'website/assets', d, f), 'utf8'))) uses.push(`${d}/${f}`)
        assert.deepEqual(uses.sort(), ['app/contacts.js', 'app/device.js', 'app/kept-names.mjs', 'app/keys.js', 'app/login-drive.js', 'app/login.js', 'app/open.js', 'app/send.js'], 'a new page that gives a badge: read its promises first')          // /login/ and /login/drive/: Key holder, with the file of the persona or Drive (#843 B, the conductor); both keep things by their nature. kept-names.mjs only says in words what that name in the storage is, for /kept/ and /keys/, and gives none (#509)
    })
    test('no address can give, show or change a badge, on any page, with one there or without', async () => {
        const v = await visitor(), { page } = v, one = JSON.stringify({ earned: { contact: '2026-12-01' } })
        for (const have of [null, one]) for (const at of ['/keys/', '/send/', '/open/', '/contacts/', '/settings/']) for (const tail of ['#badges', '#badge=first-secret', '?badge=first-secret&earned=all', '#first-secret', `#${encodeURIComponent(`{"earned":{"key-holder":"2026-12-23"}}`)}`, `?${KEY}={"earned":{"key-holder":"2026-12-23"}}#off`]) {
            await page.goto('about:blank'); await page.goto(origin + '/404.html'); await page.evaluate(([k, x]) => x ? localStorage.setItem(k, x) : localStorage.removeItem(k), [KEY, have]); await page.goto(origin + at + tail); await page.waitForLoadState('networkidle')
            assert.equal(await page.evaluate(k => localStorage.getItem(k), KEY), have, at + tail); assert.equal(await page.locator(LINE).allInnerTexts().then(t => t.join('')), '')
            if (at === '/keys/') assert.equal(await page.locator('#badges-have li').count(), have ? 1 : 0, tail)
        }
        await toSend(page, '#' + maren.text); await page.waitForSelector('#their-print', { timeout: WAIT }); assert.equal(await page.evaluate(k => localStorage.getItem(k), KEY), one, 'the link to receive of somebody')
        for (const f of ['badges.js', 'badge-keep.js', 'badge-shelf.js']) assert.doesNotMatch((await readFile(path.join(ROOT, 'website/assets/app', f), 'utf8')).replace(/\/\*[^]*?\*\//g, ''), /\blocation\b|\bhash\b|\bfetch\b|sendBeacon|XMLHttp|WebSocket|postMessage|referrer|\bURL/, f)
    })
    test('off means off: nothing is noted and no line comes; on again goes on; what was there stays until it is removed', async () => {
        const v = await visitor(), { page } = v; await shelf(page, 'contact'); assert.ok(await page.isChecked('#badges-on')); assert.ok(await page.isHidden('#remove-badges'), 'nothing to remove'); await page.uncheck('#badges-on'); await says(page, '#badges-off', /Badges are off/); assert.equal(await page.locator('.badge').count(), 0); assert.deepEqual(await badges(page), { earned: {}, off: true })
        await toSend(page); await forKey(page, maren.text, maren.print); await lockSecret(page, SECRET); await page.waitForTimeout(300); assert.equal(await page.innerText(LINE), ''); assert.deepEqual(await badges(page), { earned: {}, off: true })
        await go(page, '/keys/'); assert.ok(!await page.isChecked('#badges-on')); await page.check('#badges-on'); assert.equal(await badges(page), null, 'on is how it starts, so there is no entry'); await toSend(page); await lockSecret(page, SECRET); await says(page, LINE, /First secret/)
        await go(page, '/keys/'); await page.uncheck('#badges-on'); await says(page, '#badges-off', /still here, until you remove it/); assert.ok((await badges(page)).earned['first-secret']); await page.click('#remove-badges'); await says(page, '#badge-says', /Removed/); assert.deepEqual(await badges(page), { earned: {}, off: true }, 'the wish stays'); only(v)
    })
    test('remove removes: it asks first, then no trace is left, and keys and contacts stay; the function for "This device" takes the switch too', async () => {
        const v = await visitor({ accept: false, token: true }), { page } = v; await go(page, '/keys/'); await makeKey(page); await says(page, '#badges-have', /Key holder/); const before = await besides(page), all = await badges(page)
        await page.click('#remove-badges'); assert.match(v.asked, /Your keys and your contacts stay/); assert.deepEqual(await badges(page), all, 'Cancel'); v.accept = true; await page.click('#remove-badges'); await says(page, '#badge-says', /Removed/); await says(page, '#badges-have', /None yet/); assert.deepEqual(await storage(page), before, 'no entry at all')
        assert.equal(await page.evaluate(() => document.activeElement.id), 'badges-on'); await page.uncheck('#badges-on'); assert.equal(await page.evaluate(async () => (await import('/assets/app/badge-keep.js')).forgetEverything()), true); assert.deepEqual(await storage(page), before)
        const other = await v.context.newPage(); await other.goto(origin + '/keys/'); await other.waitForSelector('#badges-have'); await page.reload(); await page.waitForSelector('#badges-have'); await page.uncheck('#badges-on'); await says(other, '#badges-off', /off/)       // another tab
    })
    test('a browser that keeps nothing: every page works, and says nothing about badges', async () => {
        const refused = async refuse => {
            const v = await visitor(); await v.context.addInitScript(refuse => { const no = () => { throw new DOMException('no storage', 'SecurityError') }; if (refuse === 'read') Object.defineProperty(window, 'localStorage', { get: no }); else Storage.prototype.setItem = no }, refuse); return v
        }
        const v = await refused('write'), { page } = v; await toSend(page); await lockSecret(page, SECRET); await page.waitForTimeout(300); assert.ok(await page.isVisible('#secret-picture')); assert.equal(await page.innerText(LINE), '')
        await go(page, '/keys/'); await page.waitForSelector('#make-key', { timeout: WAIT }); await makeKey(page); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); assert.equal(await page.innerText(LINE), ''); await page.click('#badges-on'); assert.ok(await page.isChecked('#badges-on'), 'it could not be kept, so the switch goes back'); assert.deepEqual(v.faults, [])
        // With no storage at all, the keyring of the pinned release stops /send/, /open/ and /keys/, as it did before there were badges. /contacts/ works without it.
        const w = await refused('read'), p = w.page; await go(p, '/contacts/'); await p.click('#by-text summary'); await p.fill('#key-text', maren.text); await p.fill('#new-name', NAME, { timeout: WAIT }); await p.click('#keep'); await says(p, '#list-says', /in your contacts now/); await p.click('#saved-all'); await p.click('.person summary'); await p.click('button:text("We compared it")'); await says(p, '#list-says', /Noted/); await p.waitForTimeout(300); assert.equal(await p.innerText(LINE), '')
        assert.deepEqual(await p.evaluate(async () => { const k = await import('/assets/app/badge-keep.js'), { shelf } = await import('/assets/app/badge-shelf.js'), box = document.createElement('div'), section = document.createElement('div'); shelf(box, section); return [k.kept(), k.earn('contact'), k.lockedSecret(), k.turn(false), k.removeBadges(), k.forgetEverything(), section.className] }), [null, [], [], false, false, false, 'hidden']); assert.deepEqual(w.faults, [])
    })
    test('damaged or strange text in the storage breaks nothing and shows nothing of it', async () => {
        const v = await visitor(), { page } = v
        for (const x of ['', '{', 'null', '7', '"a"', '[]', '{"earned":7}', '{"earned":null,"secrets":"x"}', '{"earned":{"__proto__":"2026-12-23","constructor":"2026-12-23","nobody":"2026-12-23","contact":"<b>x</b>","key-holder":7}}', '{"secrets":{"count":-4,"first":"x"}}']) { await go(page, '/404.html'); await page.evaluate(([k, x]) => localStorage.setItem(k, x), [KEY, x]); await go(page, '/keys/'); await says(page, '#badges-have', /None yet/); assert.equal(await page.locator('[data-badge]').count(), IDS.length, x) }
        assert.deepEqual(v.faults, [])
    })
})

describe('how it looks', { concurrency: 2, skip: skip('looks') }, () => {
    const STATES = { empty: null, some: { earned: { 'first-secret': '2026-12-21', 'key-holder': '2026-12-23' }, secrets: { count: 3 } }, all: { earned: Object.fromEntries(IDS.map(i => [i, '2026-12-23'])) }, off: { earned: { contact: '2026-12-23' }, off: true } }
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 1280]) test(`${colorScheme}, ${width} px: the shelf and the line, normal and double text, wide letters, no sideways scroll, axe clean`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 }, reducedMotion: 'reduce' }), { page } = v
        const wide = async (n, inside) => { for (const [size, font] of [['200%', ''], ['', '"DejaVu Sans"'], ['200%', '"DejaVu Sans"']]) {
            await page.evaluate(([s, f]) => { document.documentElement.style.fontSize = s; document.body.style.fontFamily = f }, [size, font]); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} ${size} ${font}`)
            assert.deepEqual(await page.evaluate(i => [...document.querySelectorAll(`${i} *`)].filter(e => e.checkVisibility() && (e.getBoundingClientRect().right > innerWidth || e.scrollWidth > e.clientWidth + 1 && e.clientWidth)).map(e => e.outerHTML.slice(0, 80)), inside), [], `${n} ${size} ${font}`)
        } await page.evaluate(() => { document.documentElement.style.fontSize = ''; document.body.style.fontFamily = '' }) }
        for (const [n, s] of Object.entries(STATES)) { await go(page, '/404.html'); await page.evaluate(([k, x]) => x ? localStorage.setItem(k, JSON.stringify(x)) : localStorage.removeItem(k), [KEY, s]); await go(page, '/keys/#badges'); await page.waitForSelector('#make-key', { timeout: WAIT }); await page.waitForSelector('#badges-on'); for (const d of await page.locator('#badge-part details').all()) await d.evaluate(x => { x.open = true })
            await look(page, `badges-${n}-${width}-${colorScheme}`); await wide(n, '#badge-part') }
        assert.deepEqual(await page.$$eval('#badge-part :is(button, label)', b => b.filter(x => x.checkVisibility()).map(x => x.getBoundingClientRect().height >= 24)), [true, true]); assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
        await go(page, '/404.html'); await page.evaluate(k => localStorage.removeItem(k), KEY); await toSend(page); await asSecret(page); await forKey(page, crumb.publicKey, crumb.fingerprint); await lockSecret(page, SECRET); await says(page, LINE, /Two new badges/); await look(page, `badges-line-${width}-${colorScheme}`); await wide('line', LINE); assert.equal(await page.evaluate(() => document.getAnimations().length), 0); assert.deepEqual(v.faults, [])
    })
    test('with the keyboard: the switch and the button; and the words say it without the colours', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html'); await page.evaluate(([k, x]) => localStorage.setItem(k, x), [KEY, JSON.stringify(STATES.some)]); await go(page, '/keys/'); await page.waitForSelector('#badges-on'); const text = await page.innerText('#badge-part')
        assert.match(text, /You have\s+First secret[\s\S]*Earned on 21 December 2026[\s\S]*You can still get\s+Opened one[\s\S]*You have three so far/); assert.doesNotMatch(await page.innerText('main'), /unlock (a|more|large)|points|streak|level|reward/i)
        await page.focus('#badges-on'); await page.keyboard.press('Space'); await says(page, '#badges-off', /off/); await page.keyboard.press('Space'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'remove-badges'); await page.keyboard.press('Enter'); await says(page, '#badge-says', /Removed/); assert.equal(await badges(page), null)
    })
})
