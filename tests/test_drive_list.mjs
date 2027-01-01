/* test_drive_list.mjs: the files of one Google Drive as a list (Issues__Send #657), on /admin/drive-check/, with the pretend Google. Every name is made up.
 *
 *   node --test tests/test_drive_list.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { pretend } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor as someone, origin, look } from './browser.mjs'
import { join, canOpen, realName } from '../website/assets/app/drive-list.mjs'

const cleanup = [], T = { timeout: 15000 }, KEY = 'k'.repeat(43), id = n => '1' + String(n).padStart(32, 'a')
before(start)
after(async () => { for (const f of cleanup) f(); await end() })
const says = (page, words) => page.waitForFunction(w => new RegExp(w).test(document.querySelector('#trial-says')?.textContent), words.source, T)
const put = (g, n, name, more = {}) => g.files.set(id(n), { id: id(n), name, data: Buffer.alloc(more.size ?? 2048), permissions: [{ id: 'owner1', type: 'user' }, ...more.shared === false ? [] : [{ id: 'anyoneWithLink', type: 'anyone' }]], trashed: false, createdTime: `2026-12-${String(more.day ?? 10).padStart(2, '0')}T10:00:00.000Z`, ...(more.kind && { appProperties: { kind: more.kind, v: '1' } }) })
const entry = (n, label, more = {}) => ({ id: 'e' + n, kind: 'send-transfer', label: `${label} (in your Google Drive)`, value: `g.${id(n)}/${KEY}`, where: 'google-drive', fileId: id(n), link: `https://send.sgit.ai/open/#g.${id(n)}`, endpoint: 'https://send.sgraph.ai', created: `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`, ...more })
/** A Drive with a file of each sort, and a persona that knows two of them and one that is not there. */
async function full(o = {}) {
    const g = await pretend(o, { origin, cleanup })
    put(g, 1, 'Send, encrypted file, 2026-12-11', { kind: 'send-file', day: 11 }); put(g, 2, 'Send, encrypted file, 2026-12-12', { day: 12, shared: false }); put(g, 3, 'Send, encrypted file, 2026-12-13', { kind: 'send-file', day: 13 })
    put(g, 4, 'Send, encrypted file, 2026-12-09', { day: 9 }); put(g, 5, 'made-up-rowing-plan.json', { day: 14 }); put(g, 6, 'send-identity-Made-Up.txt', { kind: 'send-identity', day: 8 })
    return g
}
const RING = { version: 1, entries: [entry(1, 'made-up tulips.pdf'), entry(2, 'made-up <b>plan</b>.txt'), entry(7, 'made-up gone.txt'), entry(8, 'made-up stopped.txt', { revoked: '2026-12-20T10:00:00.000Z' })] }
async function visit(g, { ring = RING, width = 1280, ...more } = {}) {
    const v = await someone({ server: false, lost: true, accept: true, viewport: { width, height: 900 }, ...more }), { page } = v
    await v.context.addInitScript(([s, r]) => { try { localStorage.setItem('send.sgit.ai.google-test', s); if (r && !localStorage.getItem('send.sgit.ai.keyring.v1')) localStorage.setItem('send.sgit.ai.keyring.v1', r) } catch { /* the pretend Google's own page */ } }, [JSON.stringify(g.settings), ring && JSON.stringify(ring)])
    await page.goto(origin + '/admin/drive-check/'); await page.waitForSelector('#trial-sign-in:enabled'); const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#trial-sign-in')]); await p.click('#yes'); return v
}

describe('drive_list: the files of one Google Drive (#657)', { concurrency: 4, skip: parts('all').skip('all') }, () => {
    test('the two lists as one: by the id alone, the mark, the name as a sign, a persona, a file of somebody else, and what is not there', () => {
        const file = (n, more) => ({ id: id(n), name: 'Send, encrypted file, 2026-12-11', createdTime: '2026-12-11T10:00:00.000Z', shared: true, ...more })
        const { ours, others, identities, missing } = join([file(1), file(2, { appProperties: { kind: 'send-file' } }), file(3), file(4, { name: 'other.json' }), file(5, { appProperties: { kind: 'send-identity' } }), file(6, { appProperties: { kind: 'something' } })], [entry(1, 'a.txt'), entry(9, 'b.txt'), { ...entry(4, 'not in Drive'), where: undefined }])
        assert.deepEqual(ours.map(x => [x.file.id, realName(x), x.sure]), [[id(1), 'a.txt', true], [id(2), null, true], [id(3), null, false]]); assert.deepEqual(others.map(f => f.id), [id(4), id(6)], 'a file with the mark of another site is not ours, whatever its name'); assert.equal(identities, 1); assert.deepEqual(missing.map(e => e.fileId), [id(9)])
        const more = join([file(1), file(2, { appProperties: { kind: 'send-kept' } })], []); assert.deepEqual([more.kept.map(f => f.id), more.ours.map(x => x.file.id), more.others], [[id(2)], [id(1)], []], 'a file that somebody keeps (#508) was not sent, and is not of another site')
        const x = { file: file(1), entry: entry(1, 'a') }; assert.equal(canOpen(x), true)
        for (const no of [{ entry: null }, { file: file(1, { shared: false }) }, { entry: entry(1, 'a', { revoked: 'x' }) }, { entry: entry(1, 'a', { value: `g.${id(1)}/p.${KEY}` }) }, { entry: entry(1, 'a', { value: `g.${id(2)}/${KEY}` }) }]) assert.equal(canOpen({ ...x, ...no }), false, JSON.stringify(no))
        const odd = '.'.repeat(33); assert.equal(canOpen({ file: file(1, { id: odd }), entry: entry(1, 'a') }), false, 'an id is text, and no pattern: dots do not stand for any letter'); assert.equal(canOpen({ file: file(1, { id: '(' }), entry: entry(1, 'a') }), false)
    })
    test('on the page: the real names that this persona knows, the newest first; a file without its key says so; others are apart, with no button; nothing in Drive changes', async () => {
        const g = await full(), v = await visit(g), { page } = v; await says(page, /^4 files that Send made in this Drive\.$/)
        assert.deepEqual(await page.locator('#trial-ours h3').allInnerTexts(), ['An encrypted file', 'made-up <b>plan</b>.txt', 'made-up tulips.pdf', 'An encrypted file'])
        const rows = await page.locator('#trial-ours > li').allInnerTexts(); assert.match(rows[0], /no key for it\. Another persona or another device sent it/); assert.match(rows[1], /Not shared/); assert.match(rows[2], /Whoever has its picture or link can open it/); assert.match(rows[3], /looks like a file of Send/); assert.match(rows[2], /2\.0 KB|2 KB/)
        assert.deepEqual(await page.locator('[data-open]').evaluateAll(l => l.map(b => b.dataset.open)), [id(1)], 'Open only where it is shared and its key is here')
        assert.match(await page.textContent('#trial-identities'), /^One persona of Send is kept/); assert.match(await page.textContent('#trial-missing'), /made-up gone\.txt/); assert.doesNotMatch(await page.textContent('#trial-files'), /stopped\.txt/)
        assert.equal(await page.locator('#trial-others').evaluate(d => d.open), false); assert.match(await page.textContent('#trial-others'), /made-up-rowing-plan\.json/); assert.equal(await page.locator('#trial-others button, #trial-others a').count(), 0)
        assert.deepEqual([...new Set(g.log.filter(r => r.url.startsWith('/drive') || r.url.startsWith('/upload')).filter(r => r.method !== 'OPTIONS').map(r => r.method))], ['GET']); assert.equal(g.log.filter(r => r.method === 'GET' && r.url.startsWith('/drive/files')).length, 1, 'one request for the whole list')
        for (const secret of [KEY, 'tulips', 'rowing']) for (const s of [...v.sent, ...g.log.map(r => r.url + r.body)]) assert.ok(!s.includes(secret), secret); assert.deepEqual(v.faults, [])
    })
    test('files that somebody keeps are named apart, and not as files of another site (#508)', async () => {
        const g = await full(); put(g, 9, 'Send, encrypted file, 2026-12-15', { kind: 'send-kept', day: 15, shared: false }); const { page } = await visit(g); await says(page, /^4 files that Send made/); assert.match(await page.textContent('#trial-kept'), /Kept with Send: 1/); assert.match(await page.textContent('#trial-others'), /Not made by Send: 1/)
    })
    test('more than one page of Google: all of them are listed, and the number is true', async () => {
        const g = await pretend({ page: 40 }, { origin, cleanup }); for (let n = 1; n <= 130; n++) put(g, n, 'Send, encrypted file, 2026-12-10', { kind: 'send-file' })
        const { page } = await visit(g, { ring: null }); await says(page, /^130 files that Send made/); assert.equal(await page.locator('#trial-ours > li').count(), 130)
    })
    test('Open hands the file to the page that opens it, with its key in no address', async () => {
        const g = await full(), v = await visit(g), { page } = v; await says(page, /4 files/); await page.click('[data-open]'); await page.waitForURL(origin + '/open/', T); await page.waitForFunction(() => /Google Drive/.test(document.querySelector('main').textContent)); assert.ok(!page.url().includes(KEY)); for (const s of v.sent) assert.ok(!s.includes(KEY))
    })
    test('when another tab disconnects, the names go from this page too', async () => {
        const g = await full(), v = await visit(g), { page } = v; await says(page, /4 files/); const two = await v.context.newPage(); await two.goto(origin + '/admin/drive-check/'); await says(two, /4 files/)
        await two.evaluate(async () => { const at = performance.getEntriesByType('resource').find(r => /\/app\/google\.js/.test(r.name)).name; (await import(at)).signOut() }); await page.waitForFunction(() => !document.querySelector('#trial-files').textContent, null, T); assert.equal(await page.textContent('#trial-says'), '')
    })
    for (const [width, scheme] of [[320, 'dark'], [390, 'light'], [1280, 'light']]) test(`it fits, ${width} px, ${scheme}, also with double text; the keyboard reaches Open`, async () => {
        const g = await full(); put(g, 9, 'Send, encrypted file, 2026-12-15', { kind: 'send-file', day: 15 }); const v = await visit(g, { width, colorScheme: scheme, ring: { version: 1, entries: [...RING.entries, entry(9, 'made-up-' + 'very-long-name-'.repeat(9) + '.txt')] } }), { page } = v; await says(page, /5 files/); await look(page, `drive-list-${width}`)
        const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(await wide() <= 0); await page.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await wide() <= 0, 'double text')
        await page.focus('#trial-sign-in'); await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => document.activeElement.matches('[data-open]')))
    })
})
