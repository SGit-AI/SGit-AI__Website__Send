/* test_kept.mjs: /kept/, what Send keeps for a person, and where (Issues__Send #509), with the pretend Google and a vault on this machine. Every name is made up.
 * Something new is written into each kind of place, and the page has to show it: nothing is ever there without being listed. And every name in our own code has its words.
 *
 *   node --test tests/test_kept.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readdirSync, readFileSync } from 'node:fs'
import { pretend } from './pretend-google.mjs'
import { start, end, visitor, origin, api, go, look, noFault, pin, send, ROOT, WAIT } from './browser.mjs'
import { pt } from './lang.mjs'
import { known, about, database, showable, GROUPS, OTHER } from '../website/assets/app/kept-names.mjs'
import { grouped, inBrowser } from '../website/assets/app/kept.mjs'

const cleanup = [], T = { timeout: WAIT }, id = n => '1' + String(n).padStart(32, 'a'), KEY = 'k'.repeat(43); let made = null
before(async () => {
    await start(); const lib = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'tests/_lib.mjs')
    ;(await import(lib)).loadVaultLibrary(); await send.vault.ready(); made = await send.vault.createVault(send.vault.client({ endpoint: api.base, accessToken: api.token }), { name: 'made up' })
    await send.vault.writeFile(made.vault, '/', 'made-up-one.bin', new Uint8Array(3000)); await send.vault.writeFile(made.vault, '/boats', 'made-up-two.bin', new Uint8Array(2120)); await send.vault.publish(made.vault)
})
after(async () => { for (const f of cleanup) f(); await end() })
const ring = (list, more = {}) => [JSON.stringify({ version: 1, entries: list, ...more })]
async function visit({ entries = [], google = null, at = '/kept/', options = {} } = {}) {
    const g = google && await pretend(google, { origin, cleanup }), v = await visitor(options), { page } = v
    await v.context.addInitScript(([s, [r], n, at]) => { if (location.origin !== at || sessionStorage.getItem('made-up-begun')) return; sessionStorage.setItem('made-up-begun', '1'); if (s) localStorage.setItem('send.sgit.ai.google-test', s); if (n) localStorage.setItem('send.sgit.ai.keyring.v1', r) }, [g && JSON.stringify(g.settings), ring(entries), entries.length, origin])
    await go(page, at); await page.waitForSelector('#kp-browser details', T); return { g, v, page }
}
const words = (page, at) => page.locator(at).innerText(), again = async page => { await page.evaluate(() => { document.querySelector('#kp-browser-says').textContent = '' }); await page.click('#kp-again'); await page.waitForFunction(() => /just now|agora mesmo/.test(document.querySelector('#kp-browser-says').textContent), null, T) }
const openAll = page => page.evaluate(() => document.querySelectorAll('#kp-browser details').forEach(d => { d.open = true }))

describe('kept: what Send keeps, and where', { concurrency: 3 }, () => {
    test('every name that our code keeps something under has its words, and a group that is on the page', () => {
        const NOT = new Set(['send.sgit.ai.google-test', 'send.sgit.ai.first.test',          // the tests alone write these two
            'send.sgit.ai.messages', 'send.sgit.ai.acct', 'send.sgit.ai.used', 'send.sgit.ai.whole-key', 'send.sgit.ai.move', 'send.sgit.ai.first-persona'])          // names of a channel between tabs or of a lock, and the start of others: nothing is kept under them
        const files = ['website/assets', `website/static/api/${pin.release}/send`].flatMap(d => readdirSync(path.join(ROOT, d), { recursive: true, withFileTypes: true })).filter(f => f.isFile() && /\.m?js$/.test(f.name) && !/^kept/.test(f.name)).map(f => path.join(f.parentPath, f.name)), found = new Set(), bare = []
        for (const f of files) for (const [, n] of readFileSync(f, 'utf8').matchAll(/['"`]((?:send\.sgit\.ai|sgit\.send\.ui|send\.secret|sg\.obs)\.[a-z0-9.-]*[a-z0-9])['"`]/g)) if (!/^send\.sgit\.ai\/|\.json$/.test(n)) found.add(n)
        assert.deepEqual(['send.sgit.ai.keys.made-up', 'send.sgit.ai.keys.made-up.feedback', 'send.sgit.ai.files.made-up'].map(n => database(n).group), ['own', 'messages', 'files'], 'what Messages keeps is not called the keys of a person')
        assert.ok(found.size > 60, `${found.size} names`); for (const n of found) if (!NOT.has(n) && about(n).group === 'other' && database(n).group === 'other') bare.push(n)
        assert.deepEqual(bare, [], 'write what it is into kept-names.mjs'); for (const { group, label } of known.values()) assert.ok(GROUPS.includes(group) && label && label !== OTHER)
    })
    test('a name that is not ours, or holds the id of a persona, is never shown; the same words for a thing of a persona', () => {
        const p = 'send.sgit.ai.acct.' + 'a'.repeat(22) + '/'; assert.deepEqual([showable('send.sgit.ai.lang'), showable(p + 'send.sgit.ai.lang'), showable('made-up'), showable('look')], [true, false, false, false])
        assert.deepEqual(about(p + 'look'), { label: 'Colours of a persona', group: 'persona', persona: true }); assert.equal(about('look').label, OTHER); assert.equal(about(p + 'made-up').group, 'other'); assert.equal(about('constructor').label, OTHER)
        assert.deepEqual(grouped([{ group: 'other', size: null }, { group: 'keys', size: 2 }, { group: 'keys', size: 3 }]).map(g => [g.group, g.size, g.unsized]), [['keys', 5, 0], ['other', 0, 1]])
    })
    test('a browser that lets us look at nothing says so, and nothing is thrown', async () => {
        const no = () => { throw new Error('no') }, r = await inBrowser({ local: no, session: no, idb: { databases: no, open: no }, store: no, cookie: no }); assert.deepEqual(r.entries, []); assert.deepEqual(r.blocked, ['browser', 'tab', 'databases', 'pieces', 'cookies'])
    })
    for (const lang of ['', '/pt']) test(`${lang}/kept/: something new in each kind of storage of this browser is on the page, with its size, and no value and no unfamiliar name; nobody is asked, and nothing is changed`, async () => {
        const tr = lang ? pt : s => s, { v, page } = await visit({ at: lang + '/kept/' }); await openAll(page)
        const other = () => page.evaluate(() => [...document.querySelectorAll('[data-group=other] li')].map(l => l.innerText.replace(/\s+/g, ' ').trim())), was = (await other()).length
        await page.evaluate(async () => {
            localStorage.setItem('made-up-new-one', 'x'.repeat(2985)); sessionStorage.setItem('made-up-new-two', 'maré'); document.cookie = 'made-up-cookie=1; path=/'          // 5 bytes and not 4
            await new Promise((ok, no) => { const r = indexedDB.open('made-up-database', 3); r.onupgradeneeded = () => { r.result.createObjectStore('made-up-store').put('made-up-value', 1); r.result.createObjectStore('empty') }; r.onsuccess = () => { r.result.close(); ok() }; r.onerror = no })
            await (await caches.open('made-up-cache')).put('/made-up-address', new Response(new Uint8Array(777)))
        }); v.sent.length = 0
        const state = () => page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, (await indexedDB.databases()).sort((a, b) => a.name < b.name ? -1 : 1), await caches.keys()])), before = await state()
        await again(page); const now = await other(); assert.equal(now.length, was + 5, now.join('\n')); for (const s of ['2.9 KB', '5 B', '16 B', '777 B']) assert.ok(now.some(l => l.includes(s)), s); assert.ok(now.some(l => l.includes(tr('In this tab only'))))
        assert.match(now.join(' '), lang ? /0 entradas · 1 entrada/ : /0 entries · 1 entry/); assert.doesNotMatch(await page.content(), /made-up-/); assert.equal(await state(), before, 'it only looks'); assert.deepEqual(v.sent, [], 'nobody is asked')
        assert.equal(await page.evaluate(() => new Promise(ok => { const r = indexedDB.deleteDatabase('made-up-database'); r.onsuccess = () => ok('gone'); r.onblocked = () => ok('blocked') })), 'gone', 'the page holds no database open')
        await again(page); assert.equal((await other()).length, was + 4); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file that somebody keeps in this browser (#508) counts among the kept files, whatever its database is called', async () => {
        const { v, page } = await visit(); await page.evaluate(async () => { const { browserPlace } = await import('/assets/app/place-browser.mjs'); const p = browserPlace({ db: 'send.sgit.ai.made-up-place', sealed: () => true }); await p.write(new Blob([new Uint8Array(4096)])); const { filesDb } = await import('/assets/app/accounts.mjs'), own = browserPlace({ db: filesDb('made-up-persona-id-22xx'), sealed: () => true }); await own.write(new Blob([new Uint8Array(2048)])) })
        await again(page); await openAll(page); const l = await words(page, '[data-group=files]'); assert.match(l, /Files that you keep here\s*6\.0 KB/); assert.match(l, /1 file\b/); assert.equal(l.split('Of one persona').length, 2, 'the one of accounts.mjs belongs to a persona'); assert.doesNotMatch(await page.content(), /made-up-p/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('Google is asked only after a press; each file there is counted once, also of a kind that nobody knows yet, and a persona is said to be not encrypted', async () => {
        const { g, v, page } = await visit({ google: {}, options: { server: false, lost: true } }), put = (n, kind, size, more = {}) => g.files.set(id(n), { id: id(n), name: `made-up ${n}`, data: Buffer.alloc(size), permissions: [], trashed: false, ...kind && { appProperties: { kind, v: '1' } }, createdTime: '2026-12-30T10:00:00.000Z', ...more })
        put(1, 'send-file', 2048); put(2, 'send-file', 1024); put(3, 'send-kept', 5120); put(4, 'send-identity', 900); put(5, 'send-preview', 512); put(6, 'send-something-new', 7168); put(7, null, 100); put(8, 'send-file', 300, { trashed: true })
        assert.equal(g.log.length, 0); const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#kp-sign-in')]); await p.waitForSelector('#yes'); await p.click('#yes'); await page.waitForSelector('#kp-drive [data-kind]', T)
        const lines = await page.locator('#kp-drive [data-kind]').evaluateAll(l => l.map(x => [x.dataset.kind, x.querySelector('strong').textContent, x.querySelector('b').textContent])); assert.deepEqual(lines, [['file', '2 files that you sent', '3.0 KB'], ['kept', 'One file that you keep', '5.0 KB'], ['persona', 'One persona', '900 B'], ['preview', 'One preview', '512 B'], ['other', '2 files that Send did not make', '7.1 KB'], ['bin', 'One file in the bin', '300 B']])
        assert.equal(await words(page, '#kp-of-drive'), '16.8 KB', 'all of it, the bin too')
        assert.match(await words(page, '[data-kind=persona]'), /Not encrypted/); assert.doesNotMatch(await page.innerText('#kp-drive'), /made-up/); assert.ok(g.log.every(r => ['GET', 'OPTIONS'].includes(r.method))); put(9, 'send-file', 1024)
        await page.click('#kp-look'); await page.waitForFunction(() => /^3 /.test(document.querySelector('[data-kind=file] strong')?.textContent), null, T); await look(page, 'kept-drive'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a vault: its name and what its key can do, no server asked before the press; then how large it is, with a read key and with a vault key, and its pieces are on the page too', async () => {
        const entry = (n, kind, value, label, more = {}) => ({ id: 'e' + n, kind, label, value, vaultId: made.vaultId, endpoint: api.base, ...more }), K = send.KEYRING_KINDS
        const { v, page } = await visit({ entries: [entry(1, K.VAULT_KEY, made.vaultKey, 'made-up garden'), entry(2, K.READ_KEY, made.readKey, 'made-up boat'), entry(3, K.READ_KEY, made.readKey, 'made-up far', { endpoint: 'https://send.example.test', vaultId: 'madeupvault3' })], options: { lost: true } })          // lost: the server has no branch of this browser, and says 404
        const at = n => page.locator('#kp-vaults > li').nth(n); assert.equal(await page.locator('[data-vault]').count(), 3); assert.match(await at(0).innerText(), /made-up garden[\s\S]*Read and change/); assert.match(await at(1).innerText(), /made-up boat[\s\S]*Only read/); assert.match(await at(2).innerText(), /another server/); assert.equal(await at(2).locator('button').count(), 0)
        assert.deepEqual(v.sent.filter(s => s.includes(api.base)), []); assert.equal(await page.locator('[data-group=vaults]').count(), 0); const html = await page.content(); for (const k of [made.vaultKey, made.readKey]) assert.ok(!html.includes(k), 'no key is on the page')
        for (const n of [0, 1]) { await at(n).locator('button').click(); await page.waitForFunction(n => /^2 files, 5\.0 KB\./.test(document.querySelectorAll('#kp-vaults [role=status]')[n].textContent), n, T) }
        const asked = v.sent.filter(s => s.includes(api.base)); assert.ok(asked.length && !asked.some(s => s.includes(made.vaultKey) || s.includes(made.readKey.split(':')[0]) || /^(PUT|DELETE|PATCH) /.test(s)), 'it only reads, and no key goes out')
        await page.waitForSelector('[data-group=vaults]', T); assert.equal(await page.evaluate(() => localStorage.getItem('send.sgit.ai.clone-branch')), null, 'no name of a branch is written'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('320, 390 and 1280 pixels, English and Portuguese, light and dark: nothing is wider than the page, each line opens with the keyboard, and it has no fault for a reader of the screen', async () => {
        const entries = [{ id: 'e1', kind: send.KEYRING_KINDS.VAULT_KEY, label: 'made-up vault with a very long name that has to go to the next line', value: made.vaultKey, vaultId: made.vaultId, endpoint: api.base }]
        for (const [width, colorScheme, at] of [[320, 'light', '/pt/kept/'], [390, 'dark', '/kept/'], [1280, 'light', '/kept/'], [1280, 'dark', '/pt/kept/']]) {
            const { v, page } = await visit({ entries, google: {}, at, options: { viewport: { width, height: 900 }, colorScheme } }); await page.locator('#kp-browser summary').first().press('Enter'); assert.equal(await page.locator('#kp-browser details').first().getAttribute('open'), ''); await openAll(page)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at} ${width}`); if (at.startsWith('/pt')) assert.deepEqual((await page.innerText('main')).split('\n').filter(l => /\b(the|this|your|what|and|files?|entries)\b/i.test(l) && !/made-up/.test(l)), [], 'all of it in Portuguese')
            await look(page, `kept-${width}-${colorScheme}`); await noFault(page, `kept-${width}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
})
test('the three lines at the top answer at once, and each leads to its part', async () => {
    const { v, page } = await visit({ google: {} }), top = (await page.locator('#kp-sum li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim())
    assert.match(top[0], /^This browser (\d|Nothing yet)/); assert.equal(top[1], 'Google Drive Not asked yet'); assert.equal(top[2], 'Vaults None here')
    assert.deepEqual(await page.locator('#kp-sum a').evaluateAll(l => l.map(x => !!document.querySelector(x.getAttribute('href')))), [true, true, true]); assert.deepEqual(v.faults, []); await v.context.close()
})
