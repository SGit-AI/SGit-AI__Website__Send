/* test_drive_page.mjs: /drive/, what lies in somebody's Google Drive and in the hidden folder of our apps (Issues__Send #509, #74), with the pretend Google. Every name and every key is made up.
 *
 *   node --test tests/test_drive_page.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pretend, SCOPE, HIDDEN } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor, origin, look, pin } from './browser.mjs'
import { rows, groups, pick, covered, hex, asText, Cover } from '../website/assets/app/drive-view.mjs'

const PT = JSON.parse(readFileSync(new URL('../website/lang/pt/drive-page.json', import.meta.url), 'utf8'))
const cleanup = [], T = { timeout: 15000 }, id = n => '1' + String(n).padStart(32, 'a'), KEY = 'k'.repeat(43), ANY = [{ id: 'anyoneWithLink', type: 'anyone' }]
before(start); after(async () => { for (const f of cleanup) f(); await end() })
const entry = (n, label) => ({ id: 'e' + n, kind: 'send-transfer', label: `${label} (in your Google Drive)`, value: `g.${id(n)}/${KEY}`, where: 'google-drive', fileId: id(n), size: 2048, created: '2026-12-20T10:00:00.000Z' })
const PERSONA = { about: 'This file is a Send identity with its private keys.', format: 'send.sgit.ai identity', version: 1, made: '2026-12-28T10:00:00.000Z', identity: { name: 'Quiet Heron', ends: 'never', until: null, look: { colour: 'teal' } },
    keys: [{ fingerprint: 'sha256:made-up', created: null, encrypt: { private: 'MADE-UP-PRIVATE-HALF', public: 'made-up' }, sign: { private: 'MADE-UP-SIGNING-HALF', public: 'made-up' }, card: null }], contacts: [{ name: '<img src=x onerror=alert(1)>', fingerprint: 'sha256:other', publicText: 'made-up', later: 'A-FIELD-OF-LATER' }], sent: [{ id: 'x', kind: 'send-transfer', label: 'made-up.txt', value: 'g.x/MADE-UP-FILE-KEY' }], other: [], removed: [] }
const file = (n, more = {}) => ({ id: id(n), name: 'Send, encrypted file, 2026-12-2' + n, data: Buffer.alloc(1024 * n, 200 + n), permissions: [], trashed: false, appProperties: { kind: 'send-file', v: '1' }, createdTime: `2026-12-2${n}T10:00:00.000Z`, ...more })
const DRIVE = () => [file(1, { permissions: ANY, properties: { preview: id(3) } }), file(2), file(3, { name: 'Send, preview, 2026-12-21', appProperties: { kind: 'send-preview', v: '1' } }), file(4, { name: 'Send, persona', appProperties: { kind: 'send-identity', v: '1' }, data: Buffer.from('This file is a Send identity\nsha256: made-up\n\n' + JSON.stringify(PERSONA, null, 2)) }),
    file(5, { name: 'made-up <b>rowing</b>.json', appProperties: undefined, mimeType: 'application/json', data: Buffer.from(JSON.stringify({ week: 3, api_token: 'MADE-UP-TOKEN', rows: [{ metres: 2000 }] })) }), file(6, { name: 'made-up old.bin', appProperties: undefined, trashed: true })]
async function visit({ files = DRIVE(), hidden = [], google = {}, options = {}, at = '/drive/' } = {}) {
    const g = await pretend(google, { origin, cleanup }), v = await visitor({ server: false, lost: true, accept: true, ...options }), { page } = v; for (const f of files) g.files.set(f.id, f); for (const f of hidden) g.hidden.set(f.id, f)
    await v.context.addInitScript(([s, r, at]) => { if (location.origin !== at) return; localStorage.setItem('send.sgit.ai.google-test', s); if (!localStorage.getItem('send.sgit.ai.keyring.v1')) localStorage.setItem('send.sgit.ai.keyring.v1', r) }, [JSON.stringify(g.settings), JSON.stringify({ version: 1, entries: [entry(1, 'made-up tulips.pdf')] }), origin])
    await page.goto(origin + at); await page.waitForSelector('#dv-hidden-in', T); return { g, v, page }
}
const agree = async (page, on, no = false) => { const [p] = await Promise.all([page.waitForEvent('popup'), page.click(on)]); await p.waitForSelector('#yes'); await p.click(no ? '#no' : '#yes') }
const signIn = async page => { await agree(page, '#dv-sign-in'); await page.waitForSelector('.dv-row', T) }, inHidden = async page => { await agree(page, '#dv-hidden-in'); await page.waitForSelector('#dv-kinds [data-kind=hidden]', T) }
const names = page => page.$$eval('.dv-row b', l => l.map(b => b.textContent)), one = (page, n) => page.click(`[data-file="${id(n)}"] .dv-row`), inside = async page => { await page.click('#dv-look'); await page.waitForSelector('#dv-inside > *', T); return page.innerText('#dv-inside') }
const says = (page, at, re) => page.waitForFunction(([at, s, f]) => new RegExp(s, f).test(document.querySelector(at)?.textContent ?? ''), [at, re.source, re.flags], T), NOTE = { name: 'made-up settings.json', mimeType: 'application/json', data: Buffer.from('{"theme":"night","openrouter_key":"MADE-UP-KEY"}') }

describe('drive: what is in your Google Drive', { concurrency: 3, skip: parts('all').skip('all') }, () => {
    test('the sums and the order: each file is of one kind, a preview knows its file, the bin is apart, and what is not on the list of a persona is covered, also a field that comes later', () => {
        const as = f => ({ ...f, size: String(f.data.length), shared: f.permissions.length > 0 }), all = rows(DRIVE().map(as), [entry(1, 'made-up tulips.pdf')], [{ id: id(9), name: 'x', size: '7' }]), kinds = Object.fromEntries(all.map(r => [r.file.id, r.kind]))
        assert.deepEqual(Object.values(kinds).sort(), ['bin', 'file', 'file', 'hidden', 'other', 'persona', 'preview']); assert.equal(all.find(r => r.kind === 'preview').of.file.id, id(1)); assert.deepEqual(groups(all).map(g => [g.kind, g.n]), [['all', 6], ['file', 2], ['persona', 1], ['preview', 1], ['other', 1], ['hidden', 1], ['bin', 1]])
        assert.deepEqual(pick(all, { words: 'TULIPS' }).map(r => r.kind).sort(), ['file', 'preview']); assert.equal(pick(all, { order: 'large' })[0].file.id, id(3)); assert.equal(pick(all, { kind: 'bin' }).length, 1); assert.deepEqual(groups([], ['hidden']).map(g => g.kind), ['all', 'hidden'])
        const c = covered(PERSONA, 'persona'), text = JSON.stringify(c); assert.ok(c.keys[0].encrypt instanceof Cover); assert.doesNotMatch(text, /PRIVATE-HALF|SIGNING-HALF|FILE-KEY|OF-LATER/); assert.match(text, /Quiet Heron/); assert.equal(c.sent[0].value.may, false); assert.equal('value' in c.sent[0].value, false, 'what is covered is not even there')
        assert.equal(covered({ a: { Password: 'p' }, monkey: 1 }, 'other').a.Password.value, 'p'); assert.deepEqual(covered([1, 'x', null], 'other'), [1, 'x', null]); assert.deepEqual(hex(new Uint8Array([72, 105, 0])), [{ at: '0000', bytes: '48 69 00', text: 'Hi·' }]); assert.equal(asText(new Uint8Array([72, 0])), null); assert.equal(asText(new Uint8Array([195])), null); assert.equal(asText(new Uint8Array([72, 195]), true), 'H')
    })
    test('the list: nothing is asked of Google before the press; then every file with its kind, find, order and kinds; and all of it only reads', async () => {
        const { g, v, page } = await visit(); assert.equal(g.log.length, 0); await signIn(page); assert.equal(g.ask.get('scope'), SCOPE); assert.equal(g.ask.get('include_granted_scopes'), 'false')
        assert.deepEqual(await names(page), ['made-up <b>rowing</b>.json', 'Send, persona', 'made-up tulips.pdf', 'An encrypted file', 'made-up tulips.pdf']); assert.equal(await page.innerText('#dv-count'), '5 files'); assert.deepEqual(await page.$$eval('#dv-kinds button', l => l.map(b => b.dataset.kind)), ['all', 'file', 'persona', 'preview', 'other', 'bin']); await look(page, 'drive-1')
        await page.fill('#dv-words', 'rowing'); assert.deepEqual(await names(page), ['made-up <b>rowing</b>.json']); await page.fill('#dv-words', 'zzz'); assert.equal(await page.innerText('#dv-none'), 'Nothing here has those words.'); await page.fill('#dv-words', ''); await page.click('[data-kind=file]'); assert.equal((await names(page)).length, 2)
        await one(page, 1); assert.equal(await page.evaluate(() => document.activeElement.id), 'dv-one'); assert.match(await inside(page), /This is what Google has: encrypted[\s\S]*c9 c9 c9/); assert.equal(g.log.at(-1).headers.range, 'bytes=0-255', 'no more is fetched than is shown'); assert.ok(await page.isVisible('#dv-open')); await look(page, 'drive-2')
        assert.ok(g.log.every(r => ['GET', 'OPTIONS'].includes(r.method)), 'it only reads'); assert.ok(!v.sent.some(s => s.includes(pin.host)), 'no Send server is asked'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a persona: what is in it, and never a private key or the key of a file, in no part of the page; a name in it is only text', async () => {
        const { v, page } = await visit(); await signIn(page); await one(page, 4); assert.equal(await page.locator('#dv-save, #dv-away').count(), 0, 'its own page is the place for that'); assert.match(await page.innerText('#dv-whose'), /not the persona of this tab\. You can bring it/); assert.equal(await page.getAttribute('#dv-side .row-actions a', 'href'), '/login/'); assert.match(await inside(page), /Private keys[\s\S]*are not shown here/)
        for (let n = 0; n < 6; n++) await page.$$eval('.dv-tree details:not([open]) > summary', l => l.forEach(s => s.click())); await page.waitForFunction(() => /Quiet Heron/.test(document.querySelector('.dv-tree').textContent) && /onerror/.test(document.querySelector('.dv-tree').textContent), null, T)
        assert.doesNotMatch(await page.content(), /PRIVATE-HALF|SIGNING-HALF|FILE-KEY|OF-LATER/); assert.equal(await page.locator('.dv-tree img, .dv-tree button').count(), 0); await look(page, 'drive-persona'); assert.deepEqual(v.faults, []); await v.context.close()
        const w = await visit({ files: [file(4, { appProperties: { kind: 'send-identity', v: '1' }, data: Buffer.from('damaged {"private":"MADE-UP-PRIVATE-HALF"') })] }); await signIn(w.page); await one(w.page, 4); assert.match(await inside(w.page), /cannot be read as a persona/); assert.doesNotMatch(await w.page.content(), /PRIVATE-HALF/); await w.v.context.close()
    })
    test('two personas in one Drive: only the one of this tab leads to its own page; of another one of this browser it is said where to change (cl-1.send.persona)', async () => {
        const { v, page } = await visit({ files: [file(4, { appProperties: { kind: 'send-identity', v: '1' } }), file(7, { appProperties: { kind: 'send-identity', v: '1' } })] }); await page.evaluate(([a, b]) => { const p = (id, fileId) => ({ id, name: 'Made-up ' + id, ends: 'never', made: '2026-12-28T10:00:00.000Z', until: null, look: { colour: 'teal', mode: '', band: 'hills', tab: '' }, drive: { fileId, revision: 'r0' } }); localStorage.setItem('send.sgit.ai.accts', JSON.stringify([p('One_1', a), p('Two_2', b)])); localStorage.setItem('send.sgit.ai.acct.here', 'One_1') }, [id(4), id(7)])
        await page.reload(); await page.waitForSelector('#dv-sign-in', T); await signIn(page); await one(page, 4); assert.equal(await page.locator('#dv-whose').count(), 0); assert.equal(await page.getAttribute('#dv-side .row-actions a', 'href'), '/login/drive/'); await one(page, 7); assert.match(await page.innerText('#dv-whose'), /in this browser too: change to it/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file of another site: a field that sounds like a secret is covered until a press; into the bin and back, each after its question', async () => {
        const { g, v, page } = await visit({ google: { noRange: true } }); await signIn(page); await one(page, 5); assert.match(await inside(page), /week 3/); assert.doesNotMatch(await page.innerText('#dv-inside'), /MADE-UP-TOKEN/); await page.click('button.dv-cover'); assert.match(await page.innerText('#dv-inside'), /MADE-UP-TOKEN/)
        v.accept = false; await page.click('#dv-away'); assert.match(v.asked, /Another site of ours made it, and may need it/); assert.equal(g.files.get(id(5)).trashed, false, 'no is no'); v.accept = true; await page.click('#dv-away'); await says(page, '#dv-says', /in the bin of your Google Drive/); assert.equal(g.files.get(id(5)).trashed, true)
        await page.click('[data-kind=bin]'); await one(page, 5); await page.click('#dv-away'); await says(page, '#dv-says', /back in your Google Drive/); assert.equal(g.files.get(id(5)).trashed, false); assert.equal(g.deleted, 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a file of Send: stopped for everybody first, then in the bin with its preview, and What you sent knows it', async () => {
        const { g, v, page } = await visit(); await signIn(page); await one(page, 1); await page.click('#dv-away'); assert.match(v.asked, /Stop "made-up tulips\.pdf" for everybody/); await says(page, '#dv-says', /It is stopped/); const f = g.files.get(id(1)); assert.deepEqual([f.trashed, f.permissions.filter(p => p.type === 'anyone').length, g.files.get(id(3)).trashed], [true, 0, true])
        assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries[0].revoked)); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the hidden folder: its own permission and no other, asked for alone; see it, uncover, delete one for good after a question; the sign-in for files is untouched and nothing of this one is kept', async () => {
        const { g, v, page } = await visit({ hidden: [{ id: id(7), ...NOTE }, { id: id(8), name: 'made-up state', data: Buffer.from([0, 1, 2, 250]) }] }); await signIn(page); const first = g.token
        await inHidden(page); assert.equal(g.ask.get('scope'), HIDDEN, 'that one alone'); assert.deepEqual((await names(page)).sort(), ['made-up settings.json', 'made-up state']); await look(page, 'drive-hidden')
        await one(page, 7); assert.match(await inside(page), /theme night/); assert.doesNotMatch(await page.innerText('#dv-inside'), /MADE-UP-KEY/); await page.click('button.dv-cover'); assert.match(await page.innerText('#dv-inside'), /MADE-UP-KEY/); await one(page, 8); assert.match(await inside(page), /00 01 02 fa/)
        v.accept = false; await page.click('#dv-away'); assert.match(v.asked, /Google has no bin for this folder[\s\S]*nobody can bring it back/); assert.equal(g.hidden.size, 2); v.accept = true; await page.click('#dv-away'); await says(page, '#dv-says', /deleted from the hidden folder/); assert.deepEqual([...g.hidden.keys()], [id(7)])
        const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])); assert.ok(!kept.includes(g.token) && !kept.includes(first)); assert.deepEqual(g.revoked, [], 'nothing is taken back at Google')
        await page.reload(); await page.waitForSelector('.dv-row', T); assert.equal(await page.locator('[data-kind=hidden]').count(), 0, 'closed again after a reload'); assert.ok(g.tokens.has(first)); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the hidden folder alone, with no other sign-in; empty; another account; a no; and more than was asked for is refused', async () => {
        const a = await visit(); await inHidden(a.page); assert.match(await a.page.innerText('#dv-none'), /hidden folder is empty/); assert.equal(await a.page.isVisible('#dv-sign-in'), true, 'the list of the Drive is still offered'); await a.v.context.close()
        const b = await visit({ hidden: [{ id: id(7), ...NOTE }] }); await signIn(b.page); b.g.o.account = { displayName: 'Other', emailAddress: 'other@example.org' }; await inHidden(b.page); await says(b.page, '#dv-hidden-says', /o…@example\.org, another account/); await b.v.context.close()
        const c = await visit(); await agree(c.page, '#dv-hidden-in', true); await says(c.page, '#dv-hidden-says', /You did not agree/); c.g.o.scope = `${HIDDEN} ${SCOPE}`; await agree(c.page, '#dv-hidden-in'); await says(c.page, '#dv-hidden-says', /did not give this page what it asked for/); assert.ok(!c.g.log.some(r => r.url.startsWith('/drive/files')), 'and it did not look'); await c.v.context.close()
    })
    test('a file of JSON that is too deep, too large or damaged is never shown uncovered (security), a plain text is, and each can be saved; what is in the bin is named in the sum (cl-1.send.design)', async () => {
        const { v, page } = await visit({ files: [file(5, { name: 'made-up deep.json', appProperties: undefined, data: Buffer.from('['.repeat(60000) + '{"token":"MADE-UP-TOKEN"}' + ']'.repeat(60000)) }), file(6, { trashed: true }), file(7, { name: 'made-up large.json', appProperties: undefined, data: Buffer.from('{"token":"MADE-UP-TOKEN","x":"' + 'x'.repeat(1100000) + '"}') }), file(8, { name: 'made-up damaged.json', appProperties: undefined, data: Buffer.from(' {"token":"MADE-UP-TOKEN",') }), file(9, { name: 'made-up note.txt', appProperties: undefined, data: Buffer.from('a made-up note') })] }); await signIn(page); assert.equal(await page.innerText('#dv-binned'), 'And 6.0 KB in the bin'); await one(page, 5); assert.match(await inside(page), /Too deep/); assert.ok(await page.isVisible('#dv-save')); await one(page, 7); assert.match(await inside(page), /Too large/); await one(page, 8); assert.match(await inside(page), /or damaged/); assert.ok(!(await page.content()).includes('MADE-UP-TOKEN')); await one(page, 9); assert.match(await inside(page), /cannot tell if there is a secret/); assert.ok(!(await page.content()).includes('a made-up note')); await page.click('#dv-text'); assert.match(await page.innerText('#dv-inside'), /a made-up note/); assert.equal(await page.innerText('#dv-one-says'), ''); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('320, 390 and 1280 pixels, in Portuguese too: nothing is wider than the page, and what a file is stands under its row or beside the list', async () => {
        for (const [width, colorScheme, at] of [[320, 'dark', '/pt/drive/'], [390, 'light', '/drive/'], [1280, 'dark', '/drive/'], [1280, 'light', '/pt/drive/']]) {
            const { v, page } = await visit({ at, options: { colorScheme, viewport: { width, height: 800 }, ...at.startsWith('/pt') && { locale: 'pt-PT' } } }); await signIn(page); await one(page, 5); await inside(page); assert.equal(await page.evaluate(() => !!document.querySelector('li #dv-side')), width < 900)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); if (at.startsWith('/pt')) assert.equal(await page.innerText('#dv-look'), PT['Look inside']); await look(page, `drive-${width}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    /** Google answers these requests with a no, after a while: rule(request) -> undefined | { status, wait } */
    const refuses = (page, g, rule) => page.route(u => u.href.startsWith(g.base), async r => { const x = rule(r.request()); if (!x) return r.continue(); await new Promise(ok => setTimeout(ok, x.wait ?? 0)); return r.fulfill({ status: x.status, headers: { 'access-control-allow-origin': origin, 'content-type': 'application/json' }, body: JSON.stringify({ error: { code: x.status, message: 'no', errors: [{ reason: 'insufficientFilePermissions' }] } }) }) })
    const mainSays = (page, re) => page.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector('main').innerText), [re.source, re.flags], { timeout: 4000 }).then(() => true, () => false)
    test('the page before a sign-in and after one that ended in another tab: no list, no search, and no name in it', async () => {
        const { v, page } = await visit({ hidden: [{ id: id(7), ...NOTE }] }); assert.equal(await page.isVisible('#dv-in'), false); await signIn(page); await inHidden(page); assert.equal(await page.isVisible('#dv-in'), true)
        const other = await v.context.newPage(); await other.goto(origin + '/drive/'); await other.waitForSelector('.dv-row', T); await other.evaluate(async () => { const at = document.querySelector('script[src*="drive-page"]').src, g = await import(new URL('google.js', at).href); g.signOut() })
        await page.waitForSelector('#dv-sign-in', T); assert.equal(await page.isVisible('#dv-in'), false); assert.doesNotMatch(await page.content(), /tulips|rowing|made-up settings/); await v.context.close()
    })
    test('the preview that could not be stopped is said, and can be stopped by itself', async () => {
        const { g, v, page } = await visit(); await signIn(page); let no = true; await refuses(page, g, q => no && q.url().includes(id(3)) && { status: 403 }); await one(page, 1); await page.click('#dv-away'); assert.ok(await mainSays(page, /Its preview, a small picture of it, is not/)); no = false
        await page.click('[data-kind=preview]'); await one(page, 3); await page.click('#dv-away'); await says(page, '#dv-says', /It is stopped, and in the bin/); assert.equal(g.files.get(id(3)).trashed, true); await v.context.close()
    })
    // From the round before v0.2.76 (cl-1.send.qa): what somebody meets when Google says no in the middle, and when a file is odd
    test('a no of Google is said also when another file was pressed in the meantime: else somebody thinks that the file is stopped', async () => {
        const { g, v, page } = await visit(); await signIn(page); await refuses(page, g, q => q.method() === 'DELETE' && { status: 403, wait: 700 }); await one(page, 1); await page.click('#dv-away'); await one(page, 2)
        assert.ok(await mainSays(page, /403/), 'nothing was said, and the file is still shared'); assert.equal(g.files.get(id(1)).permissions.length, 1); await v.context.close()
    })
    test('stopped, but not in the bin: the file no longer says that whoever has its link can get it', async () => {
        const { g, v, page } = await visit(); await signIn(page); await refuses(page, g, q => q.method() === 'PATCH' && { status: 403 }); await one(page, 1); await page.click('#dv-away'); assert.ok(await mainSays(page, /It is stopped, but Google did not put it in the bin/)); assert.equal(g.files.get(id(1)).permissions.length, 0)
        await page.waitForFunction(() => !/Whoever has its link/.test(document.querySelector('main').innerText), null, { timeout: 4000 }); await v.context.close()
    })
    test('it is in the bin, and then the new list does not come: the page says that it is in the bin', async () => {
        const { g, v, page } = await visit(); await signIn(page); let done = false; await refuses(page, g, q => { if (q.method() === 'PATCH') done = true; return done && q.method() === 'GET' && /files\?/.test(q.url()) && { status: 403 } }); await one(page, 5); await page.click('#dv-away')
        assert.ok(await mainSays(page, /It is in the bin of your Google Drive/)); assert.equal(g.files.get(id(5)).trashed, true); await v.context.close()
    })
    test('the sign-in ended: where the page says "Sign in again" there is a button for it, for the Drive and for the hidden folder', async () => {
        const a = await visit(); await signIn(a.page); await one(a.page, 1); a.g.tokens.clear(); await a.page.click('#dv-look'); assert.ok(await mainSays(a.page, /Sign in again/)); await a.page.waitForSelector('#dv-sign-in', { timeout: 4000 }); await a.v.context.close()
        const b = await visit({ hidden: [{ id: id(7), ...NOTE }] }); await inHidden(b.page); await one(b.page, 7); b.g.tokens.clear(); await b.page.click('#dv-look'); assert.ok(await mainSays(b.page, /Sign in again/)); await b.page.waitForSelector('#dv-hidden-in', { timeout: 4000 }); await b.v.context.close()
    })
    test('a file that is JSON and very deep: the page says so in its own words, or shows it, and never the words of the machine', async () => {
        const n = 5000, { v, page } = await visit({ files: [file(5, { name: 'made-up deep.json', appProperties: undefined, mimeType: 'application/json', data: Buffer.from('{"a":'.repeat(n) + '1' + '}'.repeat(n)) })] }); await signIn(page); await one(page, 5); await page.click('#dv-look')
        await page.waitForFunction(() => !/Getting it/.test(document.querySelector('#dv-one-says').textContent), null, T); const words = await page.innerText('#dv-side'); assert.doesNotMatch(words, /call stack/i); await v.context.close()
    })
    test('one file, or none: "Look again" is there too', async () => {
        for (const files of [[file(2)], []]) { const { v, page } = await visit({ files }); await agree(page, '#dv-sign-in'); await page.waitForFunction(() => /\d|One|nothing/.test(document.querySelector('#dv-count').textContent), null, T); assert.ok(await page.isVisible('#dv-again'), `${files.length}`); await v.context.close() }
    })
})
