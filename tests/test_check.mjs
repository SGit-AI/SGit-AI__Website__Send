/* test_check.mjs: /check/ and /pt/check/ (Issues__Send #528, point 5). A good build says that every file is the one we published, with the SHA-256 of the list. An old
 * file in place of a new one is named by its path, and Repair, only after a press, loads that file again past the browser's store and makes it right. At 390 and 1280
 * pixels with nothing sideways and axe clean, in English and in Portuguese.
 *
 * How an old file is made here: the browser asks for it as any page does, and gets an older copy, as from its own store. When the page asks past its store (cache: 'reload'),
 * it gets the file of the site, and from then on that one, as its store would then keep it. Playwright does not show the cache mode of a request, so the browser of the
 * test writes it in a header of its own (x-test-cache), as the page asked for it: the code of the page is not changed.
 *
 *   node --test tests/test_check.mjs          See browser.mjs for what it needs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { WWW, WAIT, origin, start, end, visitor, go, look } from './browser.mjs'
import { english, pt } from './lang.mjs'

before(start); after(end)
const current = JSON.parse(await readFile(path.join(WWW, 'files.json'), 'utf8')), list = JSON.parse(await readFile(path.join(WWW, current.list.slice(1)), 'utf8'))
const N = list.files.length, NOTE = 'https://dev.send.sgraph.ai/api/vault/append/write/'
const OK = `Every file that this browser has for ${current.version} is the one we published (${N} files).`, BAD = 'This browser has an old or changed file:'
const ONE = 'Repair loads only this file again, from the site and not from what this browser keeps, and then loads this page again.', MORE = 'Repair loads only these {} files again, from the site and not from what this browser keeps, and then loads this page again.'
/** Two files of the build that /check/ does not load itself. */
const OLD = list.files.map(f => f.path).filter(p => /\/assets\/app\/(api|ui)\.js$/.test(p)).sort(); assert.equal(OLD.length, 2)

/** These paths come as an older copy until the browser asks for them past its store. Gives what was asked past the store. */
async function stale(context, paths) {
    const fresh = new Set(), past = []
    for (const p of paths) await context.route(origin + p, async r => {
        if (r.request().headers()['x-test-cache'] === 'reload') { fresh.add(p); past.push(p) }
        if (fresh.has(p)) return r.continue()
        return r.fulfill({ contentType: 'text/javascript', body: '/* an older copy */\n' + await readFile(path.join(WWW, p), 'utf8') })
    })
    return past
}
/** A browser of the tests, with the two files that browser.mjs changes for other tests as they are published: here a changed file is what the page looks for. */
async function plain(options) {
    const v = await visitor(options); for (const f of ['**/assets/secret/drawn/engine.mjs', '**/assets/secret/strip.mjs']) await v.context.unroute(f)
    await v.context.addInitScript(() => { const real = window.fetch; window.fetch = (what, how = {}) => real(what, how.cache ? { ...how, headers: { ...how.headers, 'x-test-cache': how.cache } } : how) })
    return v
}
const result = page => page.locator('#result').innerText()
const waitFor = (page, words) => page.waitForFunction(w => document.querySelector('#result')?.innerText.startsWith(w), words, { timeout: WAIT })
const shown = page => page.locator('#result .c-files code').allTextContents()

test('a good build: every file is the one we published, with the SHA-256 of the list, no Repair, and nothing sent but GETs of our own files', async () => {
    const v = await plain({ viewport: { width: 1280, height: 900 } }), { page } = v
    await go(page, '/check/'); await page.waitForSelector('#check:not([hidden])', { timeout: WAIT }); assert.equal(await page.locator('#repair-box').isVisible(), false); assert.equal(await result(page), '')
    const from = v.sent.length; await page.click('#check'); await waitFor(page, OK)
    assert.equal((await result(page)).split('\n')[0], OK); assert.equal(await page.locator('#result code').innerText(), current.sha256); assert.equal(await page.locator('#repair-box').isVisible(), false)
    const sum = async where => createHash('sha256').update(await readFile(path.join(WWW, new URL(where, origin).pathname.slice(1)))).digest('hex')
    assert.equal(await sum(await page.locator('#result a.c-at').getAttribute('href')), current.sha256, 'the number shown is the SHA-256 of the file it names')
    assert.equal(await sum(await page.locator('#list-file').getAttribute('href')), current.sha256, 'the sentence of the fold names the same file')
    const asked = v.sent.slice(from).filter(s => !s.includes(NOTE)), ours = new Set(['/files.json', current.list, ...list.files.map(f => f.path)])
    for (const s of asked) {
        const [method, url] = s.split(' '), where = new URL(url).pathname, mode = JSON.parse(s.slice(method.length + url.length + 2, s.indexOf('}') + 1))['x-test-cache']
        assert.equal(method, 'GET', s.slice(0, 120)); assert.ok(url.startsWith(origin + '/'), url); assert.ok(ours.has(where), url); assert.equal(mode, where.endsWith('files.json') ? 'no-store' : 'default', url)
    }
    assert.equal(new Set(asked.map(s => new URL(s.split(' ')[1]).pathname)).size, N + 2, 'the two lists and each file once'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('an old file in place of a new one: named by its path, Repair says what it loads and does nothing before the press, and after it all is right', async () => {
    const v = await plain({ viewport: { width: 1280, height: 900 } }), { page } = v, past = await stale(v.context, [OLD[0]])
    await go(page, '/check/'); await page.click('#check', { timeout: WAIT }); await waitFor(page, BAD)
    assert.deepEqual(await shown(page), [OLD[0]]); assert.equal(await page.locator('#repair-says').innerText(), ONE); assert.ok(await page.locator('#repair').isVisible())
    assert.deepEqual(past, [], 'nothing is loaded again before the press'); await page.waitForTimeout(300); assert.deepEqual(past, [])
    await Promise.all([page.waitForEvent('load', { timeout: WAIT }), page.click('#repair')]); await waitFor(page, OK)
    assert.deepEqual(past, [OLD[0]], 'only that file, past the store'); assert.equal(await page.locator('#repair-box').isVisible(), false); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a file that could not be read is said apart, not as old or changed, and has no Repair', async () => {
    const v = await plain({ lost: true, viewport: { width: 1280, height: 900 } }), { page } = v
    await v.context.route(origin + OLD[0], r => r.abort())
    await go(page, '/check/'); await page.click('#check', { timeout: WAIT }); await waitFor(page, 'One file could not be read just now. Press again:')
    assert.deepEqual(await page.locator('#result .c-unread code').allTextContents(), [OLD[0]]); assert.deepEqual(await shown(page), [])
    assert.equal(await page.locator('#repair-box').isVisible(), false); await v.context.close()
})
test('when a new version came while the page stood open: it says that it is from the version before, and names no file for it', async () => {
    const v = await plain({ viewport: { width: 1280, height: 900 } }), { page } = v, NEW = 'ffffffffff', from = `/r/${list.build}/`, to = `/r/${NEW}/`
    const next = JSON.stringify({ ...list, build: NEW, files: list.files.map(f => ({ ...f, path: f.path.replace(from, to) })) })
    const named = { ...current, build: NEW, list: `${to}files.json`, sha256: createHash('sha256').update(next).digest('hex') }
    await v.context.route(origin + '/files.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(named) }))
    await v.context.route(origin + to + '**', async r => { const where = new URL(r.request().url()).pathname; return where === named.list ? r.fulfill({ contentType: 'application/json', body: next }) : r.fulfill({ body: await readFile(path.join(WWW, where.replace(to, from).slice(1))) }) })
    await go(page, '/check/'); await page.click('#check', { timeout: WAIT }); await waitFor(page, 'This page is from the version before. Load it again, and press again.')
    assert.deepEqual(await shown(page), [], 'no file is called old or changed'); assert.equal(await page.locator('#repair-box').isVisible(), false); assert.deepEqual(v.faults, []); await v.context.close()
})
/* The next three are by cl-2.send.qa, 31 December 2026: found by hand on the join of v0.2.80. */
test('a list that is not the one that /files.json names, as in the first minutes after a release: it says to try again in ten minutes, and never that all is well', async () => {
    for (const at of ['/check/', '/pt/check/']) {
        const v = await visitor(), { page } = v; await v.context.route('**' + current.list, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...list, version: 'v0.0.1' }) })); await go(page, at); await page.click('#check'); await page.waitForSelector('#result .c-bad', { timeout: WAIT })
        assert.match(await page.innerText('#result'), at === '/check/' ? /does not match its SHA-256\. A new version may just have come out, so try again in ten minutes\. If this stays, please tell us\./ : /tenta de novo daqui a dez minutos/); assert.equal(await page.locator('#result .c-ok').count(), 0); assert.ok(await page.isHidden('#repair-box')); assert.ok(await page.isEnabled('#check')); await v.context.close()
    }
})
test('a connection that hangs in the middle has an end: the files are said as not read, the button works again, and one more press makes it right', async () => {
    const v = await plain({ lost: true, viewport: { width: 390, height: 844 } }), { page } = v; let hangs = true, asked = 0; await page.clock.install()
    await v.context.route(u => u.origin === origin && u.pathname.startsWith(`/r/${list.build}/`) && !u.pathname.endsWith('files.json'), r => hangs && r.request().headers()['x-test-cache'] === 'default' && ++asked > 40 ? undefined : r.fallback())
    await go(page, '/check/'); await page.click('#check', { timeout: WAIT }); await waitFor(page, 'Checking'); for (let i = 0; i < 100 && asked < 46; i++) await new Promise(ok => setTimeout(ok, 100)); assert.ok(asked >= 46, 'six files wait')
    await page.clock.runFor(14000); assert.ok(await page.locator('#check').isDisabled(), 'a slow connection is not cut off at once'); await page.clock.runFor(2000)
    await page.waitForFunction(() => /files could not be read just now\. Press again:/.test(document.querySelector('#result').innerText), null, { timeout: WAIT, polling: 100 }); assert.ok(await page.locator('#check').isEnabled()); assert.equal(asked, 46, 'the others are not asked for: each would wait as long'); assert.deepEqual(await shown(page), [], 'no file is called old or changed')
    hangs = false; await page.click('#check'); await waitFor(page, OK); await v.context.close()
})
test('Repair with no connection: the page stays, says why, and one more press with a connection makes it right', async () => {
    const v = await plain({ lost: true, viewport: { width: 390, height: 844 } }), { page } = v; await stale(v.context, [OLD[0]]); let down = true
    await v.context.route(origin + '/**', r => down && r.request().headers()['x-test-cache'] === 'reload' ? r.abort('internetdisconnected') : r.fallback())
    await go(page, '/check/'); await page.click('#check', { timeout: WAIT }); await waitFor(page, BAD); let loads = 0; page.on('load', () => loads++)
    await page.click('#repair'); await waitFor(page, 'The files could not be loaded again just now.'); await page.waitForTimeout(500); assert.equal(loads, 0, 'the page is not loaded again'); assert.ok(await page.locator('#repair').isEnabled())
    down = false; await Promise.all([page.waitForEvent('load', { timeout: WAIT }), page.click('#repair')]); await waitFor(page, OK); await v.context.close()
})
test('after a break in the middle: the number of files, ten of them by name and how many more, in English and in Portuguese', async () => {
    for (const [at, options, more] of [['/check/', {}, n => `There are ${n} more.`], ['/pt/check/', { locale: 'pt-PT' }, n => pt('There are {} more.', String(n))]]) {
        const v = await plain({ lost: true, viewport: { width: 390, height: 844 }, ...options }), { page } = v
        await v.context.route(u => u.origin === origin && u.pathname.startsWith(`/r/${list.build}/`) && !u.pathname.endsWith('files.json'), r => r.request().headers()['x-test-cache'] === 'default' ? r.abort() : r.fallback())
        await go(page, at); await page.click('#check', { timeout: WAIT }); await page.waitForSelector('#result .c-unread', { timeout: WAIT }); assert.equal(await page.locator('#result .c-unread code').count(), 10); assert.ok((await result(page)).includes(more(N - 10)), await result(page)); assert.ok((await result(page)).includes(String(N))); await look(page, `check-break-${at.slice(1, 3)}`); await v.context.close()
    }
})
for (const width of [390, 1280]) test(`at ${width} pixels: nothing sideways and axe clean, before, with an old file, with the fold open, and after Repair`, async () => {
    const v = await plain({ viewport: { width, height: 844 } }), { page } = v; await stale(v.context, OLD)
    await go(page, '/check/'); await page.waitForSelector('#check:not([hidden])', { timeout: WAIT }); await look(page, `check-${width}`)
    await page.click('#check'); await waitFor(page, BAD); assert.deepEqual(await shown(page), OLD); await look(page, `check-${width}-old`)
    await page.locator('details.c-more > summary').click(); await look(page, `check-${width}-fold`)
    await Promise.all([page.waitForEvent('load', { timeout: WAIT }), page.click('#repair')]); await waitFor(page, OK); await look(page, `check-${width}-good`); assert.deepEqual(v.faults, []); await v.context.close()
})
test('in Portuguese: no English word on the way, two old files said in Portuguese, and Repair makes it right', async () => {
    const v = await plain({ locale: 'pt-PT', viewport: { width: 390, height: 844 } }), { page } = v, past = await stale(v.context, OLD)
    await go(page, '/pt/check/'); await page.waitForSelector('#check:not([hidden])', { timeout: WAIT }); assert.deepEqual(await english(page), [])
    await page.locator('details.c-more > summary').click(); assert.deepEqual(await english(page), [], 'with the fold open')
    await page.click('#check'); await waitFor(page, pt(BAD)); assert.deepEqual(await shown(page), OLD); assert.equal(await page.locator('#repair-says').innerText(), pt(MORE, '2')); assert.deepEqual(await english(page), [], 'with two old files')
    assert.equal(await page.locator('#repair').innerText(), pt('Repair')); await look(page, 'check-pt-old')
    await Promise.all([page.waitForEvent('load', { timeout: WAIT }), page.click('#repair')]); const good = pt('Every file that this browser has for {} is the one we published ({} files).', current.version, String(N)); await waitFor(page, good)
    assert.equal((await result(page)).split('\n')[0], good); assert.deepEqual(await english(page), [], 'when all is right'); assert.deepEqual(past.sort(), OLD); await look(page, 'check-pt-good'); await page.setViewportSize({ width: 1280, height: 900 }); await look(page, 'check-pt-1280'); assert.deepEqual(v.faults, []); await v.context.close()
})
