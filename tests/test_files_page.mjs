/* test_files_page.mjs: /files/, "Your files" (Issues__Send #1119, step 1), with the pretend Google. One list of what was sent and of what lies in one Google Drive. Every name and every key is made up.
 *
 *   node --test tests/test_files_page.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { pretend } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor, origin, look, pin, api } from './browser.mjs'
import { english, pt } from './lang.mjs'
import { lines, short, matching } from '../website/assets/app/files-list.mjs'

const cleanup = [], T = { timeout: 15000 }, id = n => '1' + String(n).padStart(32, 'a'), KEY = 'k'.repeat(43), NOW = Date.parse('2026-12-31T12:00:00Z')
before(start); after(async () => { for (const f of cleanup) f(); await end() })
const day = n => new Date(NOW - n * 86400e3).toISOString()
const onServer = (n, label, more = {}) => ({ id: 's' + n, kind: 'send-transfer', label, value: `t${n}/${KEY}`, transferId: 't' + n, endpoint: 'https://api.send.sgit.ai', size: 2048, created: day(n), ends: NOW + 400 * 86400e3, ...more })
const inDrive = (n, label, more = {}) => ({ id: 'e' + n, kind: 'send-transfer', label: `${label} (in your Google Drive)`, value: `g.${id(n)}/${KEY}`, where: 'google-drive', fileId: id(n), size: 2048, created: day(n), ...more })
const file = (n, more = {}) => ({ id: id(n), name: 'Send, encrypted file, 2026-12-20', data: Buffer.alloc(64), permissions: [], trashed: false, appProperties: { kind: 'send-file', v: '1' }, createdTime: day(n), ...more })
const FEW = [onServer(1, 'harbour.jpg'), inDrive(2, 'lease.pdf'), onServer(3, '<img src=x>.txt (for the key sha256:made-up)'), onServer(5, 'old song.m4a', { ends: NOW - 86400e3 }), onServer(6, 'plan.png', { revoked: day(1) })]
async function visit({ entries = FEW, files = [file(2), file(4)], google = {}, options = {}, at = '/files/' } = {}) {
    const g = await pretend(google, { origin, cleanup }), v = await visitor({ server: false, lost: true, ...options }), { page } = v; for (const f of files) g.files.set(f.id, f)
    await v.context.addInitScript(([s, r, at]) => { if (location.origin !== at) return; localStorage.setItem('send.sgit.ai.google-test', s); if (!localStorage.getItem('send.sgit.ai.keyring.v1')) localStorage.setItem('send.sgit.ai.keyring.v1', r) }, [JSON.stringify(g.settings), JSON.stringify({ version: 1, entries }), origin])
    await page.goto(origin + at); await page.waitForSelector('#fs-google:not([hidden])', T); return { g, v, page }
}
const names = page => page.$$eval('.fs-row b', l => l.map(b => b.textContent)), says = (page, re) => page.waitForFunction(([s]) => new RegExp(s).test(document.querySelector('#fs-says').textContent), [re.source], T)
const signIn = async page => { await page.click('#fs-google'); await page.waitForSelector('#fs-sign-in', T); const [p] = await Promise.all([page.waitForEvent('popup'), page.click('#fs-sign-in')]); await p.waitForSelector('#yes'); await p.click('#yes') }
const wider = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

describe('files: one list of your files', { concurrency: 3, skip: parts('all').skip('all') }, () => {
    test('the list by itself: no file twice, two entries for one file in Drive are one line, and one that is not in this Drive says so', () => {
        const twice = [...FEW, inDrive(2, 'lease.pdf', { id: 'e2b', created: day(2.5) })], before = lines(twice, { now: NOW }), after = lines(twice, { now: NOW, drive: [file(2), file(4), file(7, { trashed: true }), file(8, { appProperties: { kind: 'send-preview' } }), file(9, { appProperties: undefined, name: 'x.json' })] })
        assert.deepEqual(before.map(l => l.id), ['s1', 'e2', 's3', 's5', 's6']); assert.deepEqual(after.map(l => l.id), ['s1', 'e2', 's3', 'g.' + id(4), 's5', 's6']); assert.deepEqual(before.map(l => l.state), ['on', 'on', 'on', 'ended', 'stopped'])
        const gone = lines(twice, { now: NOW, drive: [] }).find(l => l.id === 'e2'); assert.equal(gone.state, 'lost'); assert.match(gone.says, /not in the Google Drive that is signed in/); assert.equal(lines([inDrive(2, 'x', { revoked: day(1) })], { now: NOW, drive: [] })[0].state, 'stopped')
        assert.deepEqual(after.map(short).slice(1, 4), ['Works until you take it back', 'Should work until 4 February 2028', 'Not known here']); assert.equal(short(lines([onServer(1, 'a', { ends: 0 })])[0]), 'Should work, no end date'); assert.equal(short(lines([onServer(1, 'a', { ends: undefined })])[0]), 'Not checked')
        assert.deepEqual(matching(after, { text: 'LEASE' }).map(l => l.id), ['e2']); assert.deepEqual(matching(after, { place: 'drive' }).map(l => l.id), ['e2', 'g.' + id(4)]); assert.deepEqual(matching(after, { text: 'made-up' }).map(l => l.id), ['s3'])
    })
    test('nobody is asked before a press; then the file that this persona does not know comes in, and a name is only text', async () => {
        const { g, v, page } = await visit(); assert.deepEqual(await names(page), ['harbour.jpg', 'lease.pdf', '<img src=x>.txt', 'old song.m4a', 'plan.png']); assert.equal(g.log.length, 0); assert.equal(await page.locator('#fs-list img').count(), 0)
        await signIn(page); await says(page, /has one file more\./); assert.deepEqual(await names(page), ['harbour.jpg', 'lease.pdf', '<img src=x>.txt', 'A file from 27 December 2026', 'old song.m4a', 'plan.png']); assert.ok(g.log.every(r => ['GET', 'OPTIONS'].includes(r.method)), 'it only reads')
        await page.click(`[data-id="g.${id(4)}"] .fs-row`); assert.match(await page.innerText('.fs-more'), /this persona does not know it/); assert.equal(await page.getAttribute('.fs-more a', 'href'), '/drive/'); await look(page, 'files-drive')
        assert.ok(!v.sent.some(s => s.includes(pin.host)), 'no Send server is asked'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('while somebody reads, nothing moves: the new files come in with a press, once, and the line stays open', async () => {
        const { v, page } = await visit(); await page.click('[data-id=s5] .fs-row'); const was = await names(page); await signIn(page); await page.waitForSelector('#fs-take', T); assert.deepEqual(await names(page), was)
        await page.click('#fs-take'); assert.equal((await names(page)).length, 6); assert.equal(await page.getAttribute('[data-id=s5] .fs-row', 'aria-expanded'), 'true'); assert.equal(await page.evaluate(() => document.activeElement.closest('li')?.dataset.id), 's5'); assert.equal(await page.locator('#fs-take').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
    })
    for (const count of [50, 100]) test('two newer files arrive with row ' + count + ' open: keep it open and continue from there', async () => {
        const entries = Array.from({ length: 170 }, (_, i) => onServer(5 + i / 50, `paper ${i + 1}.pdf`, { id: 'm' + i }))
        const { v, page } = await visit({ entries, files: [file(2), file(4)] })
        try {
            if (count === 100) await page.click('#fs-more')
            const last = 'm' + (count - 1), row = page.locator(`[data-id="${last}"] .fs-row`)
            const focused = () => page.evaluate(() => document.activeElement.closest('li')?.dataset.id)
            await row.click(); await signIn(page); await page.waitForSelector('#fs-take', T)
            assert.equal(await page.locator('.fs-row').count(), count)
            await page.click('#fs-take')
            assert.equal(await focused(), last)
            assert.equal(await row.getAttribute('aria-expanded'), 'true')
            assert.equal(await page.locator('.fs-row').count(), count + 2)
            await page.click('#fs-more')
            assert.equal(await focused(), 'm' + count)
            assert.equal(await page.locator('.fs-row').count(), count + 52)
            assert.deepEqual(v.faults, [])
        } finally { await v.context.close() }
    })
    // cl-2.send.qa found these three on #1252. A persona keeps its list under a name of its own, and the page listened for the bare one.
    for (const at of ['/files/', '/sent/']) test(at + ' with a persona and two tabs: what the other tab sends, stops or forgets is there with no loading again, and the line that one reads stays in its place', async () => {
        const acct = 'A'.repeat(22), name = `send.sgit.ai.acct.${acct}/send.sgit.ai.keyring.v1`, many = Array.from({ length: 30 }, (_, i) => onServer(2 + i / 10, `paper ${i + 1}.pdf`, { id: 'm' + i })), v = await visitor({ server: false, lost: true, viewport: { width: 390, height: 664 } }), { page } = v
        try {
            await page.goto(origin + '/404.html'); await page.evaluate(([acct, name, entries]) => { localStorage.setItem('send.sgit.ai.accts', JSON.stringify([{ id: acct, name: 'Made-up', ends: 0, created: Date.now() }])); localStorage.setItem('send.sgit.ai.acct.here', acct); localStorage.setItem(name, JSON.stringify({ version: 1, entries })) }, [acct, name, many])
            const list = at === '/files/' ? '.fs-row b' : '#sent li h3', texts = () => page.$$eval(list, l => l.map(b => b.textContent)), first = t => page.waitForFunction(([list, t]) => document.querySelector(list)?.textContent === t, [list, t], T)
            await page.goto(origin + at); await first('paper 1.pdf'); const other = await v.context.newPage(); await other.goto(origin + '/404.html')
            const change = (how, x) => other.evaluate(([name, how, x]) => { const d = JSON.parse(localStorage.getItem(name)); if (how === 'send') d.entries.push(x); else if (how === 'stop') d.entries.find(e => e.id === x).revoked = new Date().toISOString(); else d.entries = d.entries.filter(e => e.id !== x); localStorage.setItem(name, JSON.stringify(d)) }, [name, how, x])
            await change('send', onServer(1, 'from the other tab.txt', { id: 'new' })); await first('from the other tab.txt')
            if (at === '/files/') {
                await page.click('[data-id=m9] .fs-row'); const top = () => page.evaluate(() => Math.round(document.querySelector('[data-id=m9] .fs-row').getBoundingClientRect().top)), was = await top()
                await change('send', onServer(0.5, 'one more.txt', { id: 'new2' })); await first('one more.txt'); assert.ok(Math.abs(await top() - was) <= 1, `the open line moved from ${was} to ${await top()}`); assert.equal(await page.evaluate(() => document.activeElement.closest('li')?.dataset.id), 'm9'); assert.equal(await page.getAttribute('[data-id=m9] .fs-row', 'aria-expanded'), 'true')
                await change('stop', 'm9'); await page.waitForSelector('[data-id=m9][data-state=stopped]', T); assert.match(await page.innerText('[data-id=m9] .fs-state'), /Stopped/)
            }
            await change('forget', 'new'); await page.waitForFunction(list => ![...document.querySelectorAll(list)].some(b => b.textContent === 'from the other tab.txt'), list, T); assert.ok((await texts()).length); assert.deepEqual(v.faults, [])
        } finally { await v.context.close() }
    })
    test('an entry with no address that can be read takes no other file away, here and on /sent/', async () => {
        const { v, page } = await visit({ entries: [...FEW, onServer(7, 'no address.txt', { endpoint: undefined }), onServer(8, 'wrong address.txt', { endpoint: 'nowhere' })] })
        assert.equal((await names(page)).length, 7); await page.click('[data-id=s8] .fs-row'); assert.match(await page.innerText('[data-id=s8]'), /On a server/); await page.goto(origin + '/sent/'); await page.waitForFunction(() => document.querySelectorAll('#sent li h3').length === 7, null, T); assert.deepEqual(v.faults, []); await v.context.close()
    })
    for (const [width, height, at] of [[320, 640, '/pt/files/'], [390, 664, '/files/'], [1280, 800, '/files/']]) test(`${at} at ${width}, far down the list: that Google has answered is in sight, nothing moves, not even at the press, and no line that the keyboard reaches is covered`, async () => {
        const many = Array.from({ length: 40 }, (_, i) => onServer(5 + i / 50, `paper ${i + 1}.pdf`, { id: 'm' + i })), { v, page } = await visit({ entries: many, at, options: { viewport: { width, height }, locale: at === '/files/' ? 'en-GB' : 'pt-PT' } })
        try {
            let go; const wait = new Promise(ok => { go = ok }); await v.context.route(u => u.href.includes('/files?'), async r => { await wait; await r.fallback() }); await signIn(page); await page.waitForFunction(() => document.querySelector('#fs-says').textContent, null, T)
            const top = () => page.evaluate(() => Math.round(document.querySelector('[data-id=m25]').getBoundingClientRect().top)), seen = () => page.evaluate(() => { const b = document.querySelector('#fs-take').getBoundingClientRect(), x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.top >= 0 && b.bottom <= innerHeight && x?.id === 'fs-take' })
            await page.evaluate(() => { document.activeElement.blur(); scrollBy({ top: document.querySelector('[data-id=m25]').getBoundingClientRect().top - innerHeight / 2, behavior: 'instant' }) }); const was = await top(); go(); await page.waitForSelector('#fs-take', T); assert.ok(Math.abs(await top() - was) <= 1, `moved from ${was} to ${await top()}`); assert.ok(await seen(), 'the button is in sight'); await look(page, `files-far-${width}`)
            const covered = () => page.evaluate(() => { const b = document.activeElement.getBoundingClientRect(), x = document.elementFromPoint(b.left + 40, b.top + 4); return !document.activeElement.contains(x) && document.activeElement !== x })
            await page.focus('[data-id=m27] .fs-row'); for (let n = 0; n < 12; n++) { await page.keyboard.press('Shift+Tab'); assert.equal(await covered(), false, `Shift+Tab ${n + 1}`) }
            await page.evaluate(() => { document.activeElement.blur(); scrollBy({ top: document.querySelector('[data-id=m25]').getBoundingClientRect().top - innerHeight / 2, behavior: 'instant' }) }); const then = await top(); await page.click('#fs-take'); assert.equal((await names(page)).length, 42); assert.ok(Math.abs(await top() - then) <= 1, `at the press from ${then} to ${await top()}`); assert.ok(await page.evaluate(() => document.activeElement.classList.contains('fs-row'))); assert.ok(await wider(page) <= 0); assert.deepEqual(v.faults, [])
        } finally { await v.context.close() }
    })
    test('Google does not answer: the list is there all the same, and one can try again', async () => {
        const { g, v, page } = await visit(); await v.context.route(u => u.href.includes('/files?'), r => r.abort()); await signIn(page); await page.waitForSelector('#fs-again', T); assert.equal((await names(page)).length, 5); assert.match(await page.innerText('#fs-says'), /here all the same/)
        await v.context.unroute(u => u.href.includes('/files?')).catch(() => {}); await v.context.unrouteAll({ behavior: 'ignoreErrors' }); assert.ok(g); await v.context.close()
    })
    test('find and filter, 50 at a time of 500, and nothing at all', async () => {
        const many = Array.from({ length: 500 }, (_, i) => onServer(i / 50, `paper ${i + 1}.pdf`, { id: 'm' + i })), { v, page } = await visit({ entries: many }); assert.equal(await page.innerText('#fs-count'), '500 files, the newest first'); assert.equal(await page.locator('.fs-row').count(), 50)
        await page.click('#fs-more'); assert.equal(await page.locator('.fs-row').count(), 100); assert.equal(await page.evaluate(() => [...document.querySelectorAll('.fs-row')].indexOf(document.activeElement)), 50, 'the keyboard goes on at the first new one')
        await page.fill('#fs-words', 'PDF 477'); assert.deepEqual(await names(page), ['paper 477.pdf']); assert.equal(await page.innerText('#fs-count'), '1 of 500 files'); await page.fill('#fs-words', 'zzz'); await page.click('#fs-all'); assert.equal(await page.locator('.fs-row').count(), 50)
        await page.click('[data-place=drive]'); assert.equal(await page.locator('.fs-row').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
        const none = await visit({ entries: [] }); assert.match(await none.page.innerText('#fs-end'), /Nothing here yet/); assert.ok(await none.page.isHidden('#fs-find')); assert.ok(await none.page.isHidden('#fs-panel')); await none.v.context.close()
    })
    test('from a line to that file on /sent/, also far down the list there', async () => {
        const many = Array.from({ length: 30 }, (_, i) => onServer(i / 10, `paper ${i + 1}.pdf`, { id: 'm' + i })), { v, page } = await visit({ entries: many }); await page.click('[data-id=m27] .fs-row'); await page.click('.fs-more a'); await page.waitForFunction(() => document.activeElement?.textContent === 'paper 28.pdf', null, T); assert.equal(new URL(page.url()).pathname, '/sent/')
        assert.ok(await page.evaluate(() => { const b = document.activeElement.getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight })); assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.sent.at')), null, 'for one visit'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    for (const [width, height, colorScheme] of [[320, 640, 'light'], [390, 664, 'dark'], [1280, 800, 'light']]) test(`in Portuguese, at ${width}: two files on the first screen, no English word, and nothing wider than the screen`, async () => {
        const { v, page } = await visit({ at: '/pt/files/', options: { locale: 'pt-PT', viewport: { width, height }, colorScheme } }); assert.ok(await page.evaluate(() => { const b = document.querySelectorAll('.fs-row')[1].getBoundingClientRect(); return b.bottom <= innerHeight }), 'the second file is on the first screen'); assert.ok(await wider(page) <= 0)
        const ours = async () => english(page, ...await page.locator('[translate=no]').allTextContents()); assert.deepEqual(await ours(), []); await look(page, `files-pt-${width}`)
        if (width < 700) { await page.click('#fs-find'); assert.equal(await page.evaluate(() => document.activeElement.id), 'fs-words'); assert.deepEqual(await ours(), []); assert.ok(await wider(page) <= 0) }
        for (const x of ['s1', 'e2', 's3', 's5', 's6']) { await page.click(`[data-id=${x}] .fs-row`); assert.deepEqual(await ours(), [], x) } assert.ok(await wider(page) <= 0); assert.equal(await page.getAttribute('.fs-more a', 'href'), '/pt/sent/')
        await signIn(page); await page.click('#fs-take', T); await page.click(`[data-id="g.${id(4)}"] .fs-row`); assert.deepEqual(await ours(), []); assert.equal(await page.innerText('[data-state=unknown] .fs-row b'), pt('A file from {}', '27 de dezembro de 2026')); await look(page, `files-pt-${width}-drive`); assert.deepEqual(v.faults, []); await v.context.close()
    })
})
