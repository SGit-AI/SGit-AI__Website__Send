/* test_used.mjs: /sent/used/, what somebody used and what is left (Issues__Send #490), with the pretend Google. Every name is made up.
 *
 *   node --test tests/test_used.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { pretend } from './pretend-google.mjs'
import { readFileSync } from 'node:fs'
import { parts } from './stop.mjs'
import { start, end, visitor, origin, look, pin } from './browser.mjs'
import { ofFiles, ofDrive, ofRoom } from '../website/assets/app/used-sum.mjs'

const PT = JSON.parse(readFileSync(new URL('../website/lang/pt/sent-used.json', import.meta.url), 'utf8'))          // the Portuguese words from their one place
const cleanup = [], T = { timeout: 15000 }, DAY = 86400000, now = Date.now(), id = n => '1' + String(n).padStart(32, 'a'), KEY = 'k'.repeat(43)
before(start); after(async () => { for (const f of cleanup) f(); await end() })
const entry = (n, label, more = {}) => ({ id: 'e' + n, kind: 'send-transfer', label, value: `t${n}/${KEY}`, transferId: 't' + n, endpoint: 'https://send.sgraph.ai', size: 1048576, created: new Date(now - n * DAY).toISOString(), ends: now + 30 * DAY, ...more })
const drive = (n, label, more = {}) => entry(n, `${label} (in your Google Drive)`, { value: `g.${id(n)}/${KEY}`, where: 'google-drive', fileId: id(n), transferId: undefined, endpoint: undefined, ends: undefined, size: 2097152, ...more })
const LIST = [entry(1, 'made-up tulips.pdf', { ends: now + 2 * DAY }), entry(2, 'made-up <b>plan</b>.txt', { ends: now + 6 * DAY, size: undefined }), entry(3, 'made-up later.txt'), entry(4, 'made-up ended.txt', { ends: now - DAY }), entry(5, 'made-up stopped.txt', { revoked: new Date(now - DAY).toISOString() }), drive(6, 'made-up trip.mp4')]
const KEYS = [{ id: 'k1', kind: 'send-access-token', label: 'made-up key', value: 'made-up-value-of-a-key', endpoint: 'https://send.sgraph.ai' }]
async function visit({ list = [...LIST, ...KEYS], google = {}, options = {}, at = '/sent/used/' } = {}) {
    const g = await pretend(google, { origin, cleanup }), v = await visitor({ server: false, lost: true, accept: true, ...options }), { page } = v
    await v.context.addInitScript(([s, r, at]) => { if (location.origin !== at) return; localStorage.setItem('send.sgit.ai.google-test', s); if (!localStorage.getItem('send.sgit.ai.keyring.v1')) localStorage.setItem('send.sgit.ai.keyring.v1', r) }, [JSON.stringify(g.settings), JSON.stringify({ version: 1, entries: list }), origin])
    const put = (n, more = {}) => g.files.set(id(n), { id: id(n), name: 'Send, encrypted file, 2026-12-11', data: Buffer.alloc(more.size ?? 3145728), permissions: [], trashed: false, appProperties: { kind: more.kind ?? 'send-file', v: '1' }, createdTime: '2026-12-11T10:00:00.000Z', ...more.name && { name: more.name, appProperties: undefined } })
    await page.goto(origin + at); await page.waitForSelector('#used-files dl, #used-send', T); return { g, v, page, put }
}
const text = (page, at) => page.innerText(at), row = (page, words) => page.evaluate(w => [...document.querySelectorAll('dl > div')].find(d => d.querySelector('dt span').textContent === w)?.querySelector('dd').textContent, words)
const signIn = async page => { const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#used-sign-in')]); await p.waitForSelector('#yes'); await p.click('#yes'); await page.waitForSelector('#used-drive dl', T) }

describe('used: what you used, and what is left', { concurrency: 4, skip: parts('all').skip('all') }, () => {
    test('the numbers: what works, ends this week, has ended; what is not known is counted as not known; Google\'s numbers are text, and anything else is no number', () => {
        const u = ofFiles(LIST, now); assert.deepEqual([u.works.length, u.room, u.unsized, u.noEnd, u.over.map(e => e.id), u.soon.map(s => s.name)], [4, 2 * 1048576 + 2097152, 1, 1, ['e4', 'e5'], ['made-up tulips.pdf', 'made-up <b>plan</b>.txt']])
        const f = (n, kind, size, name = 'Send, encrypted file, 2026-12-11') => ({ id: id(n), name, size, appProperties: kind && { kind }, createdTime: '2026-12-11T10:00:00.000Z' })
        assert.deepEqual(ofDrive([f(6, 'send-file', '100'), f(7, 'send-preview', '10'), f(8, 'send-identity', '5'), f(9, null, '7', 'made-up.json'), f(10, 'send-file', 'x')], LIST), { made: 2, room: 110, personas: 1, others: 1, othersRoom: 7 }); assert.deepEqual(ofDrive([f(6, 'send-file', '100'), f(7, 'send-kept', '30')], LIST), { made: 2, room: 130, personas: 0, others: 0, othersRoom: 0 }, 'a file that somebody keeps is of Send (#508)')
        assert.deepEqual(ofRoom({ limit: '100', usage: '30', usageInDriveTrash: '4' }), { used: 30, limit: 100, left: 70, bin: 4 }); assert.equal(ofRoom({ usage: '30' }).left, null); assert.equal(ofRoom({ limit: '10', usage: '30' }).left, 0); for (const no of [null, {}, { usage: '-1' }, { usage: '1e9' }, { usage: 5 }]) assert.equal(ofRoom(no), null)
    })
    test('on the page: this browser first, and nobody is asked; Google only after a press; each number says where it is from, and what we do not know says so', async () => {
        const { g, v, page, put } = await visit(); put(6); put(7); put(8, { kind: 'send-identity', size: 900 }); put(9, { name: 'made-up-rowing.json', size: 2048 })
        assert.equal(await text(page, '#used-now'), '4'); assert.equal(await row(page, 'The room they take'), '4 MB'); assert.equal(await row(page, 'Ended, or stopped by you'), '2'); assert.equal(await row(page, 'No end date'), '1'); assert.equal(await page.locator('#used-send').count(), 0); assert.match(await text(page, '#used-files'), /For one of them we do not know the size[\s\S]*2 files end this week[\s\S]*made-up tulips\.pdf[\s\S]*made-up <b>plan<\/b>\.txt/)
        assert.doesNotMatch(await page.content(), /made-up-value-of-a-key|made-up key/, 'no access key, and no name of one'); assert.match(await text(page, '#used-credit'), /£5\.00 left/); assert.equal(g.log.length, 0, 'Google is asked nothing before the press'); await look(page, 'used-1')
        await signIn(page); assert.equal(await row(page, '2 files that Send made'), '6 MB'); assert.equal(await row(page, 'Personas of Send'), '1'); assert.equal(await row(page, 'One file of another site of ours'), '2 KB'); assert.equal(await row(page, 'Room left in your Google account'), '11.3 GB'); assert.equal(await row(page, 'In the bin of your Drive'), '1 MB'); await look(page, 'used-2')
        assert.ok(g.log.every(r => r.method === 'GET' || r.path?.startsWith('/auth')), 'it only reads'); const out = v.sent.filter(s => !s.includes(origin) && !s.includes(g.base)); assert.ok(!out.some(s => s.includes(pin.host)) , 'no Send server is asked'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('nobody is told: whatever leaves this browser has no name, number, key or address of this page\'s list in it', async () => {
        const { g, v, page, put } = await visit(), said = []; page.on('request', r => { const u = new URL(r.url()); if (u.origin !== origin && u.origin !== g.base) said.push(r.url() + ' ' + (r.postData() ?? '')) }); put(6); await signIn(page); await page.click('#used-clear'); await page.waitForTimeout(500)
        for (const s of said) assert.doesNotMatch(s, /tulips|plan|trip|made-up|kkkk|1aaaa|11\.3|GB/); await v.context.close()
    })
    test('Clear away what has ended: a question that names them, no keeps them, yes takes only those off, and a file in Drive stays', async () => {
        const { v, page, g, put } = await visit(); put(6); const left = () => page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')).entries.map(e => e.id))
        v.accept = false; await page.click('#used-clear'); assert.match(v.asked, /Take these 2 files off your list\?[\s\S]*- made-up ended\.txt[\s\S]*- made-up stopped\.txt[\s\S]*Nothing is deleted anywhere else/); assert.equal((await left()).length, 7)
        v.accept = true; await page.click('#used-clear'); await page.waitForFunction(() => /2 files are off your list/.test(document.querySelector('#used-files-says').textContent), null, T); assert.deepEqual(await left(), ['e1', 'e2', 'e3', 'e6', 'k1']); assert.equal(await page.locator('#used-clear').count(), 0); assert.equal(g.files.size, 1); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('nothing yet, no limit, and Google does not say: plain words, never a made-up number; in Portuguese too', async () => {
        const a = await visit({ list: [], google: { room: { usage: '100' } } }); assert.equal(await a.page.isVisible('#used-now'), false, 'no large 0 for somebody who may just have sent a file inside a picture (cl-1.send.design)'); assert.equal(await text(a.page, '#used-says'), 'Nothing on the list yet.'); assert.match(await text(a.page, '#used-inside'), /^Files inside a picture are not on this list/); assert.equal(await a.page.getAttribute('#used-send', 'href'), '/send/'); assert.equal(await a.page.locator('#used-files dl').count(), 0); await look(a.page, 'used-none'); await signIn(a.page); assert.equal(await row(a.page, 'Room left in your Google account'), 'No limit'); assert.equal(await a.page.locator('meter').count(), 0); await a.v.context.close()
        const b = await visit({ google: { noRoom: true } }); await signIn(b.page); assert.equal(await row(b.page, 'Room left in your Google account'), 'We do not know'); await b.v.context.close()
        const c = await visit({ at: '/pt/sent/used/', options: { locale: 'pt-PT' } }); await c.page.waitForFunction(words => document.querySelector('#used-says').textContent.includes(words), PT['files of yours should still work'], T); assert.ok((await text(c.page, '#used-files')).includes(PT['{} files end this week'].replace('{}', '2'))); await look(c.page, 'used-pt'); await c.v.context.close()
    })
})
