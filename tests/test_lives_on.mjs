/* test_lives_on.mjs: a browser that lives on (Issues__Send #848). Every other test begins with a new browser, one key and one day. Here it is the same browser from day to day: another key comes in, the keys
 * change their order, files end, the storage is full. What was kept yesterday has to be there today: in Messages, What you sent, Contacts and Keys. The date moves in the pages, and nothing else is changed.
 *   SEND_API=<checkout> node --test tests/test_lives_on.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import * as M from './browser.mjs'
import { readBy } from './reader.mjs'
import { pt } from './lang.mjs'
const { go, WAIT, says, saved, picture, look, visitor } = M

const T = await import(path.join(M.ROOT, 'tools/feedback.mjs')), U = await import(path.join(M.ROOT, 'website/assets/feedback/setup.mjs')), LANE = 'https://dev.send.sgraph.ai/api/vault/append/write/lryfuxhaazw6', RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
const spki = async key => Buffer.from(await crypto.subtle.exportKey('spki', key)), pem = async key => `-----BEGIN PUBLIC KEY-----\n${(await spki(key)).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`, fp = async key => 'sha256:' + Buffer.from(await crypto.subtle.digest('SHA-256', await spki(key))).subarray(0, 8).toString('hex')
const store = (page, list, field) => page.evaluate(async ([list, field]) => { await (await import('/assets/app/api.js')).loadApi(); return (await (await import('/assets/app/keystore.js'))[list].list()).map(x => x[field]).sort() }, [list, field]), keysOf = page => store(page, 'myKeys', 'fingerprint'), peopleOf = page => store(page, 'contacts', 'name')
/** The browser of somebody who has come back `days` later: every page is closed, and a new one is opened on that day. */
async function come(v, days) { for (const p of v.context.pages()) await p.close(); await v.context.addInitScript(ms => { const D = globalThis.__D ??= Date, now = D.now; if (globalThis.__days === undefined) { globalThis.__days = ms; globalThis.Date = class extends D { constructor(...a) { super(...a.length ? a : [now.call(D) + globalThis.__days]) } static now() { return now.call(D) + globalThis.__days } } } else globalThis.__days = ms }, days * 86400e3); return v.context.newPage() }
const file = (name, words = 'made up') => ({ name, mimeType: 'text/plain', buffer: Buffer.from(words) })
async function sendFile(page, name) { await M.toSend(page); await page.setInputFiles('#file', file(name)); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=transfer]'); await page.waitForSelector('#go:not([disabled])', { timeout: WAIT }); await page.click('#go'); await page.waitForSelector('#sent-note', { state: 'attached', timeout: WAIT }) }
/** Until localStorage takes not one letter more. */
const fill = page => page.evaluate(() => { let n = 0; for (let k = 1 << 20; k >= 1; k >>= 1) for (;;) try { localStorage.setItem(`made-up.${n}`, 'x'.repeat(k)); n++ } catch { break } }), empty = page => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('made-up.')) localStorage.removeItem(k) })

describe('one browser, day after day', () => {
    let v, page, friend, card, posted = 0; const wrote = [], files = [], keys = []
    const write = async (page, words) => { await go(page, '/feedback/'); await page.waitForSelector('#fb-text', { timeout: WAIT }); await page.fill('#fb-text', words); await page.click('#fb-send'); await page.waitForFunction(w => [...document.querySelectorAll('.fb-message')].some(m => m.textContent.includes(w) && (m.matches('[data-state=server]') || m.querySelector('[data-state=server]'))), words, { timeout: WAIT }); wrote.push(words) }
    /** Everything of the days before, on the four pages where a person looks for it. */
    async function allThere(page, day) {
        await go(page, '/feedback/'); await page.waitForSelector('#fb-text', { timeout: WAIT }); await page.waitForFunction(n => document.querySelectorAll('.fb-message').length >= n, wrote.length, { timeout: 20000 }).catch(() => {}); const log = await page.innerText('#feedback'); for (const w of wrote) assert.ok(log.includes(w), `${day}: Messages has lost "${w}"`)
        await go(page, '/sent/'); await page.waitForSelector('#sent', { timeout: WAIT }); await page.waitForLoadState('networkidle'); const list = await page.innerText('main'); for (const f of files) assert.ok(list.includes(f), `${day}: What you sent has lost ${f}`)
        assert.deepEqual(await peopleOf(page), ['Ben of the choir'], `${day}: Contacts`); await go(page, '/contacts/'); await says(page, 'main', /Ben of the choir/); const now = await keysOf(page); for (const k of keys) assert.ok(now.includes(k), `${day}: Keys has lost ${k}`)
    }
    before(async () => {
        await M.start(); const reader = await crypto.subtle.generateKey(RSA, true, ['encrypt', 'decrypt']), sign = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), bundle = { label: 'Made-up Reader', encrypt: await pem(reader.publicKey), sign: await pem(sign.publicKey), fingerprint: await fp(reader.publicKey), signing_fingerprint: await fp(sign.publicKey) }
        const setup = await T.drawSetup(U.text({ endpoint: 'https://dev.send.sgraph.ai', vault: 'lryfuxhaazw6', token: 'made-up-append-token-0123456789abcdef', bundle }), M.WWW)
        friend = await visitor(); await go(friend.page, '/login/?new'); await friend.page.waitForSelector('#start', { timeout: WAIT }); await friend.page.click('#start'); await friend.page.waitForSelector('#mine', { timeout: WAIT }); await go(friend.page, '/keys/'); await friend.page.waitForSelector('#my-key', { timeout: WAIT }); card = (await saved(friend.page, () => friend.page.getByRole('button', { name: 'Save the picture' }).first().click())).body
        v = await visitor({ token: true }); page = v.page; await readBy(v.context, bundle); await v.context.route(LANE, r => { posted++; return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
        await go(page, '/login/'); await page.waitForSelector('#welcome-back', { timeout: WAIT }); await page.click('#bring-in'); await says(page, '#progress', /Brought in/)
        await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: setup }); await page.click('#to-feedback', { timeout: WAIT }); await page.waitForURL('**/feedback/', { timeout: WAIT }); await page.click('#fb-yes', { timeout: WAIT }); await page.waitForSelector('#fb-text', { timeout: WAIT })
    }, { timeout: 4 * WAIT }); after(M.end)

    test('the first day: a message, a file, a contact and a key', async () => {
        await write(page, 'The first made-up words'); await sendFile(page, 'plan-one.txt'); files.push('plan-one.txt')
        await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#key-picture', picture(card)); await page.waitForSelector('main input[type=text]:visible', { timeout: WAIT }); await page.locator('main input[type=text]:visible').first().fill('Ben of the choir'); await page.getByRole('button', { name: /^Save this contact/ }).click(); await page.getByText('Write to Ben of the choir').first().waitFor({ timeout: WAIT })
        keys.push(...await keysOf(page)); assert.equal(keys.length, 1); await allThere(page, 'the same day')
    })
    test('the next day another key comes in from its backup, and stands before the first one: nothing of yesterday is lost, and what is written now is there the day after', async () => {
        page = await come(v, 1); await allThere(page, 'day 1'); const { words, backup, print } = await M.backupOf(); await go(page, '/keys/'); await page.waitForSelector('#my-key', { timeout: WAIT }); await page.evaluate(() => { for (const d of document.querySelectorAll('main details')) d.open = true })
        await page.locator('#backup-file').first().setInputFiles({ name: 'backup.txt', mimeType: 'text/plain', buffer: backup }); await page.fill('#backup-phrase', words); await page.click('.ask button[type=submit]'); for (let i = 0; i < 100 && !(await keysOf(page)).includes(print); i++) await page.waitForTimeout(100); keys.push(print); assert.deepEqual(await keysOf(page).then(l => l.length), 2)
        await allThere(page, 'day 1, with another key'); await write(page, 'The second made-up words'); await sendFile(page, 'plan-two.txt'); files.push('plan-two.txt'); page = await come(v, 2); await allThere(page, 'day 2')
    })
    test('two tabs on the same day: what each of them writes is there, in both and the day after', async () => {
        const other = await v.context.newPage(); await go(other, '/feedback/'); await other.waitForSelector('#fb-text', { timeout: WAIT }); await write(page, 'The third, in one tab'); await other.fill('#fb-text', 'The fourth, in the other'); await other.click('#fb-send'); await other.waitForFunction(() => [...document.querySelectorAll('.fb-message')].some(m => m.textContent.includes('The fourth, in the other') && (m.matches('[data-state=server]') || m.querySelector('[data-state=server]'))), null, { timeout: WAIT }); wrote.push('The fourth, in the other')
        page = await come(v, 3); await allThere(page, 'day 3')
    })
    test('after eight days a file has ended, and the list says so; the file, the messages and the people are still in their lists', async () => {
        page = await come(v, 9); await allThere(page, 'day 9'); await go(page, '/sent/'); await page.waitForLoadState('networkidle'); assert.doesNotMatch(await page.innerText('main'), /It should work until/, 'both files have ended: seven days'); await look(page, 'lives-ended')
    })
    test('after forty days and after four hundred: nothing has gone by itself', async () => { for (const d of [40, 400]) { page = await come(v, d); await allThere(page, `day ${d}`) } })
    test('a full browser: a file that is sent has its picture, the page says that it is in no list, and what was kept before is not touched', async () => {
        page = await come(v, 401); await go(page, '/sent/'); await fill(page); await sendFile(page, 'plan-full.txt'); await says(page, '#no-room', /no room left for what Send keeps/); assert.ok(await page.isVisible('#no-room')); assert.doesNotMatch(await page.innerText('main'), /setItem|quota/i); assert.match(await page.innerText('#sent-note'), /It is in no list here/); assert.doesNotMatch(await page.innerText('#result'), /list of what you sent/)
        await page.waitForSelector('#key-picture, #secret-picture, #result canvas, #result img', { timeout: WAIT }); const save = page.getByRole('button', { name: 'Save the picture' }).first(); await save.waitFor({ timeout: WAIT }); const got = await saved(page, () => save.click()); await look(page, 'lives-full')
        const o = await visitor(); await go(o.page, '/open/'); await o.page.waitForLoadState('networkidle'); await o.page.setInputFiles('#open-picture', picture(got.body)); await says(o.page, 'main', /plan-full\.txt/); await o.context.close()
        await go(page, '/feedback/'); await page.waitForSelector('#fb-text', { timeout: WAIT }); await page.fill('#fb-text', 'Words with no room'); await page.click('#fb-send'); await says(page, '#no-room', /no room left/); await allThere(page, 'full'); assert.ok(!(await page.innerText('main')).includes('plan-full.txt'))
        await go(page, '/pt/sent/'); await empty(page); await allThere(page, 'with room again'); await write(page, 'The fifth, with room again'); await sendFile(page, 'plan-three.txt'); files.push('plan-three.txt'); assert.equal(await page.locator('#no-room').count(), 0); page = await come(v, 402); await allThere(page, 'day 402'); assert.ok(posted >= 5)
    })
    test('what the page says then is there in Portuguese too', async () => { await go(page, '/pt/send/'); await page.waitForLoadState('networkidle'); await page.evaluate(() => import('/assets/app/no-room.js').then(m => m.tell())); await says(page, '#no-room', new RegExp(pt('This browser has no room left for what Send keeps.').replace(/[.?]/g, '\\$&'))); assert.deepEqual([...v.faults, ...friend.faults].filter(f => !/quota/i.test(f)), []) })
})
