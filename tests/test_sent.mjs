/* test_sent.mjs: /sent/, the files that this browser sent (Issues__Send #448, point 4). The list with no key in it, "Share again", why it
 * cannot, "Take it off this list" against "Stop it for everybody", and that the page asks nobody anything before a press. Every name is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_sent.mjs         AXE=<axe-core> adds the accessibility check, SHOTS=<folder> keeps pictures */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
import { pt } from './lang.mjs'
const { visitor, go, says, look, saved, picture, WAIT } = M
before(M.start); after(M.end)

const KEY = 'send.sgit.ai.keyring.v1', A = 'A'.repeat(43), FID = 'made-up-drive-file-0123456789abc'
const kept = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)).entries, KEY)
const item = (page, name) => page.locator('#sent li', { hasText: name })
const toServer = v => v.sent.filter(s => s.includes(M.api.base))
const clean = v => assert.deepEqual(v.faults, [])
/** Sends one file through our server, as a person does. */
async function sendOne(page, name, body, words = false) {
    await M.toSend(page); await page.setInputFiles('#file', { name, mimeType: 'text/plain', buffer: Buffer.from(body) })
    if (words) await M.choice(page, 'input[name=who][value=words]')
    await page.click('#go'); await page.waitForSelector('#sent-note', { timeout: WAIT })
}
/** Puts entries in the list, as an earlier sending left them. */
async function have(page, list) {
    await page.goto(M.origin + '/sent/')
    await page.evaluate(([k, base, list]) => { const d = JSON.parse(localStorage.getItem(k)) ?? { version: 1, entries: [] }; d.entries.push(...list.map((e, i) => ({ id: 't' + i, kind: 'send-transfer', endpoint: base, created: '2026-12-01T10:00:00.000Z', size: 2048, link: 'https://send.sgit.ai/open/', ...e }))); localStorage.setItem(k, JSON.stringify(d)) }, [KEY, M.api.base, list])
    await page.reload(); await page.waitForSelector('#sent li')
}

// #1046. The lead can change with the persona. Keep the scope above the controls and outside the list.
for (const [path, scope, empty] of [
    ['/sent/', /Send server or Google Drive.*“In a picture”.*messages to contacts/, /This list is empty\./],
    ['/pt/sent/', /servidor do Send ou pelo Google Drive.*«Numa imagem».*mensagens.*contactos/, /A lista está vazia\./]
]) test(path + ' explains missing pictures and messages even with no files', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
    try {
        for (const populated of [false, true]) {
            if (populated) await have(page, [{ label: 'sample.txt', value: 'sample/' + A, transferId: 'sample' }])
            await go(page, path)
            if (populated) await says(page, '#sent li', /sample\.txt/)
            else await says(page, '#none', empty)
            await says(page, '#sent-scope', scope)
            assert.ok(await page.locator('#sent-scope').isVisible())
            assert.equal(await page.locator('.sg-lead ~ #sent-scope ~ #ask-row ~ #sent').count(), 1)
        }
        assert.deepEqual(toServer(v), [])
        clean(v)
    } finally { await v.context.close() }
})

// #487. Hold the first simulated response until the keyboard has moved on.
for (const path of ['/sent/', '/pt/sent/']) test(path + ' keep keyboard focus during a slow status check', async () => {
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    let release, calls = 0
    const hold = new Promise(resolve => { release = resolve })
    try {
        await have(page, ['fern', 'reed'].map(id => ({ label: id + '.txt', value: id + '/' + A, transferId: id })))
        await go(page, path)
        const url = M.api.base + '/api/transfers/info/**'
        await page.route(url, async route => {
            calls++
            await hold
            await route.fulfill({ json: { status: 'completed', download_count: 0 } })
        })
        const check = page.locator('#ask-all')
        await check.waitFor({ state: 'visible', timeout: WAIT })
        const first = page.waitForRequest(url, { timeout: WAIT })
        await check.press('Enter')
        await first
        assert.equal(await page.locator('#ask-all:focus').count(), 1)
        assert.equal(await check.getAttribute('aria-disabled'), 'true')
        await page.keyboard.press('Space')
        await page.keyboard.press('Tab')
        assert.equal(await page.locator('#find-text:focus').count(), 1)
        await page.keyboard.type('fern')
        release()
        await says(page, '#progress', path === '/sent/' ? /^2 work\./ : /^2 funcionam\./)
        assert.equal(calls, 2)
        assert.equal(await page.locator('#find-text:focus').count(), 1)
        assert.deepEqual(await page.locator('#sent li h3').allInnerTexts(), ['fern.txt'])
        await check.press('Space')
        await page.waitForSelector('#ask-all:not([aria-disabled])', { timeout: WAIT })
        assert.equal(calls, 4)
        assert.equal(await page.locator('#ask-all:focus').count(), 1)
        clean(v)
    } finally { release(); await v.context.close() }
})

// #1046. Visiting again shows history, never another request or a new verdict.
for (const [path, past] of [['/sent/', /^Worked today at \d\d:\d\d$/], ['/pt/sent/', new RegExp('^' + pt('Worked today at {}', '\\d\\d:\\d\\d') + '$')]]) {
    test(path + ' remembers a success here and drops it on a later negative reply', async () => {
        const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
        let calls = 0
        try {
            await page.clock.setFixedTime(new Date(2027, 0, 2, 11, 45))
            await have(page, [{ label: 'fern.txt', transferId: 'fern', value: 'fern/' + A }])
            const before = await kept(page)
            await page.route(M.api.base + '/api/transfers/info/**', route =>
                route.fulfill({ json: { status: ++calls === 1 ? 'completed' : 'deleted', download_count: 0 } }))
            await go(page, path)
            assert.equal(calls, 0)
            await page.click('#ask-all')
            await page.waitForSelector('#sent [data-state=works]')
            assert.deepEqual(await kept(page), before)
            await page.reload()
            await says(page, '#sent [data-state=open] .sg-status', past)
            assert.equal(calls, 1)
            await page.click('#ask-all')
            await page.waitForSelector('#sent [data-state=gone]')
            await page.reload()
            await page.waitForSelector('#sent [data-state=open]')
            assert.doesNotMatch(await page.innerText('#sent .sg-status'), past)
            assert.equal(calls, 2)
            clean(v)
        } finally { await v.context.close() }
    })
}

// The user area and What you sent speak of the same files: they never disagree (cl-1.send.qa, 31 December 2026).
test('the user area says of each file what What you sent says of it, after a check that worked and after one that did not, and asks nobody by itself', async () => {
    const v = await visitor(), { page } = v
    let calls = 0, status = 'completed'
    try {
        await go(page, '/login/'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
        await page.evaluate(async ([ring, base, secret]) => {
            const { current } = await import('/assets/app/accounts.mjs'), created = new Date(Date.now() - 60000).toISOString()
            current().storage.setItem(ring, JSON.stringify({ version: 1, entries: ['fern', 'reed'].map(id => ({ id, kind: 'send-transfer', endpoint: base, created, size: 2048, link: 'https://send.sgit.ai/open/', label: `${id}.txt`, value: `${id}/${secret}`, transferId: id })) }))
        }, [KEY, M.api.base, A])
        await page.route(M.api.base + '/api/transfers/info/**', route => { calls++; return route.fulfill({ json: { status: route.request().url().includes('fern') ? status : 'deleted', download_count: 0 } }) })
        const list = async () => { await go(page, '/sent/'); await page.waitForSelector('#sent li', { timeout: WAIT }); return Object.fromEntries(await page.locator('#sent li').evaluateAll(l => l.map(x => [x.querySelector('h3').innerText, x.querySelector('.sg-status').innerText]))) }
        const area = async () => { await go(page, '/login/'); await page.waitForFunction(() => /fern\.txt/.test(document.querySelector('main').innerText), null, { timeout: WAIT }); const text = await page.innerText('main'); return Object.fromEntries(['fern.txt', 'reed.txt'].map(n => [n, new RegExp(`^${n}: (.*)$`, 'm').exec(text)?.[1]])) }
        const same = async (what, fern) => { const said = await list(), n = calls; assert.match(said['fern.txt'], fern, what); assert.deepEqual(await area(), said, `${what}: the user area says the same`); assert.equal(calls, n, 'and it asked nobody') }
        await same('before a check', /^Not checked$/)
        await go(page, '/sent/'); await page.click('#ask-all'); await page.waitForSelector('#sent [data-state=works]', { timeout: WAIT }); await same('after a check that worked', /^Worked today at \d\d:\d\d$/)
        status = 'deleted'; await go(page, '/sent/'); await page.click('#ask-all'); await page.waitForFunction(() => document.querySelectorAll('#sent [data-state=gone]').length === 2, null, { timeout: WAIT }); await same('after a check that did not', /^(?!Worked)/)
        clean(v)
    } finally { await v.context.close() }
})

/* #487 and #605 F. Local simulation, two independent browser contexts.
 * Use the recognised local address in the identity file. Route only that address
 * to the in-memory API on its temporary port. No Drive and no external service. */
async function prepareMove(v) {
    const local = 'http://localhost:8787'
    await v.context.route(local + '/**', route => {
        const { pathname, search } = new URL(route.request().url())
        return route.continue({ url: M.api.base + pathname + search })
    })
    await go(v.page, '/login/')
    await v.page.evaluate(base => {
        localStorage.setItem('send.sgit.ai.endpoint', base)
        const key = 'send.sgit.ai.keyring.v1', ring = JSON.parse(localStorage.getItem(key))
        if (ring) {
            for (const entry of ring.entries) entry.endpoint = base
            localStorage.setItem(key, JSON.stringify(ring))
        }
    }, local)
    await v.page.reload()
}

test('a file sent on a phone can be stopped on a computer after moving the persona', async () => {
    const phone = await visitor({ token: true, viewport: { width: 320, height: 640 }, hasTouch: true })
    const desk = await visitor({ viewport: { width: 1280, height: 800 } })
    const a = phone.page, b = desk.page
    try {
        await prepareMove(phone)
        await prepareMove(desk)
        await a.waitForSelector('#welcome-back', { timeout: WAIT })          // an access key from before, no persona: "Welcome back" (#843)
        await a.click('#bring-in')
        await a.waitForSelector('#mine', { timeout: WAIT })
        await sendOne(a, 'harbour.txt', 'Two fictional boats')
        await go(b, '/sent/')
        await b.waitForSelector('#none', { timeout: WAIT })
        await go(b, '/login/')

        // Keep the simulated identity in memory only. Use the page's own save event.
        await go(a, '/login/')
        await a.evaluate(() => {
            document.addEventListener('click', e => { if (e.target.matches('a[download]')) e.preventDefault() }, true)
            document.addEventListener('saved', e => { window.sample = e.detail.blob }, { once: true })
        })
        await a.click('#take-file')
        await a.waitForFunction(() => window.sample instanceof Blob, null, { timeout: WAIT })
        const buffer = Buffer.from(await a.evaluate(() => window.sample.text()))
        try { await b.setInputFiles('#from-file-input', { name: 'sample.txt', mimeType: 'text/plain', buffer }) }
        finally { buffer.fill(0) }
        await b.waitForSelector('#mine', { timeout: WAIT })
        await go(a, '/sent/')
        await go(b, '/sent/')
        const file = p => p.locator('#sent li').filter({ hasText: 'harbour.txt' })
        for (const p of [a, b]) await file(p).locator('[data-stop]').waitFor({ timeout: WAIT })

        desk.accept = false
        await file(b).locator('[data-stop]').press('Enter')
        assert.ok(desk.asked.includes('harbour.txt'))
        assert.equal(desk.sent.filter(r => r.startsWith('DELETE ')).length, 0)
        await a.locator('#ask-all').press('Enter')
        await a.waitForSelector('#sent li[data-state=works]', { timeout: WAIT })
        desk.accept = true
        await file(b).locator('[data-stop]').press('Enter')
        await b.waitForSelector('#sent li[data-state=stopped]', { timeout: WAIT })
        assert.equal(desk.sent.filter(r => r.startsWith('DELETE ')).length, 1)
        assert.equal(phone.faults.length + desk.faults.length, 0)
        const result = a.waitForResponse(r => new URL(r.url()).pathname.startsWith('/api/transfers/info/'), { timeout: WAIT })
        await a.locator('#ask-all').press('Enter')
        assert.equal((await result).status(), 404)
        await a.waitForSelector('#sent li[data-state=gone]', { timeout: WAIT })
        for (const p of [a, b]) assert.equal(await file(p).locator('[data-stop], [data-open], [data-again]').count(), 0)
        // Chromium may report the expected missing transfer in the console.
        assert.ok(phone.faults.every(f => /Failed to load resource.*404/.test(f)))
        assert.equal(desk.faults.length, 0)
    } finally { await phone.context.close(); await desk.context.close() }
})

describe('what this browser sent', () => {
    test('nothing sent: it says so, offers one thing, and asks nobody', async () => {
        const v = await visitor(), { page } = v; await go(page, '/sent/'); await says(page, '#sent', /This list is empty\./)
        assert.equal(await page.locator('#ask-all').isVisible(), false); assert.equal(await page.locator('#find').isVisible(), false, 'no search for an empty list'); assert.equal(await page.locator('#sent a[href="/send/"]').count(), 1); assert.deepEqual(toServer(v), []); await look(page, 'sent-none'); clean(v); await v.context.close()
    })
    test('a sent file: from the page after the sending to the list; no key is shown; "Share again" gives the picture that opens it, byte for byte', async () => {
        const v = await visitor({ token: true }), { page } = v, body = 'A made-up plan.\n'.repeat(30); await sendOne(page, 'plan.txt', body)
        await page.click('#sent-note a[href="/sent/"]'); await says(page, '#sent', /plan\.txt/)
        const [e] = (await kept(page)).filter(x => x.kind === 'send-transfer'), [, key] = e.value.split('/'); assert.match(key, /^[\w-]{43}$/)
        const html = await page.content(); for (const x of [key, e.deleteSecret, M.api.token]) assert.ok(!html.includes(x), 'no key and no secret is in the page')
        assert.match(await item(page, 'plan.txt').innerText(), /Not checked[\s\S]*Sent on [\s\S]*It should work until /)
        v.sent.length = 0; await page.reload(); await says(page, '#sent', /plan\.txt/); assert.deepEqual(toServer(v), [], 'the server is not asked before the press')
        await item(page, 'plan.txt').getByRole('button', { name: 'Share again' }).click(); await says(page, '.keys-picture-box .progress', /Ready/); await look(page, 'sent-again')
        const file = await saved(page, () => page.click('button[id^=save-picture-]')), w = await visitor(); await go(w.page, '/open/'); await w.page.setInputFiles('#open-picture', picture(file.body, 'send-file.png'))
        assert.equal(String((await saved(w.page, () => w.page.click('#save-file', { timeout: WAIT }))).body), body)
        assert.match(await page.innerText('#ask-row'), /our server sees that one browser asks about all of these files/); await page.click('#ask-all'); await says(page, '#progress', /^1 works\./); assert.match(await item(page, 'plan.txt').innerText(), /It works until [\s\S]*Opened once/)
        assert.ok(!toServer(v).some(s => s.includes(key)), 'the key goes to no server'); clean(v); clean(w); await w.context.close(); await v.context.close()
    })
    test('open a sent file from the keyboard without using a download until asked', async () => {
        const v = await visitor({ token: true, viewport: { width: 320, height: 640 } }), { page } = v
        try {
            const name = 'blue boat.txt', body = 'A made-up sailing plan.'
            await sendOne(page, name, body)
            v.sent.length = 0
            await go(page, '/sent/')
            const open = page.getByRole('button', { name: /^Open: blue boat[.]txt, sent on / })
            await open.focus()
            assert.equal(toServer(v).length, 0)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            await look(page, 'sent-open-phone')
            await page.keyboard.press('Enter')
            await page.waitForSelector('#get', { timeout: WAIT })
            assert.ok(page.url() === M.origin + '/open/')
            assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on') === null), true)
            assert.ok(!toServer(v).some(s => s.includes('/download/')))
            assert.equal(String((await M.openAndSave(page)).body), body)
            assert.ok(!v.sent.some(s => s.includes(encodeURIComponent(name)) || s.includes(name)))
            clean(v)
        } finally { await v.context.close() }
    })
    test('open only eligible rows and stay on the list if the tab cannot pass the file', async () => {
        const v = await visitor(), { page } = v
        try {
            const entry = { value: 'mock/' + A, transferId: 'mock' }
            await have(page, [
                { ...entry, label: 'past', ends: Date.now() - 1000 },
                { ...entry, label: 'stopped', revoked: new Date().toISOString() },
                { ...entry, label: 'another server', endpoint: 'https://example.invalid' },
                { ...entry, label: 'other address', transferId: 'other' },
                { ...entry, label: 'protected', value: 'mock/s.' + A },
                { ...entry, label: 'no link', link: null },
                { ...entry, label: 'current' }
            ])
            assert.equal(await page.locator('[data-open]').count(), 1)
            await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('storage unavailable') } })
            await item(page, 'current').locator('[data-open]').click()
            await says(page, '#sent [role=alert]', /Use Share again/)
            await item(page, 'current').locator('[data-again]').click()
            await says(page, '.keys-picture-box .progress', /Ready/)
            assert.equal(await page.locator('#sent [role=alert]').count(), 0)
            assert.ok(page.url() === M.origin + '/sent/')
            assert.ok(!toServer(v).length)
            clean(v)
        } finally { await v.context.close() }
    })
    test('forget it here: the question says that it stops nothing, and the file still opens; no leaves it there', async () => {
        const v = await visitor({ token: true }), { page } = v; await sendOne(page, 'forget.txt', 'made-up'); await go(page, '/sent/'); await says(page, '#sent', /forget\.txt/)
        const [e] = (await kept(page)).filter(x => x.kind === 'send-transfer')
        v.accept = false; await page.click('[data-forget]'); assert.match(v.asked, /stops nothing/); assert.equal((await kept(page)).length, 2)
        v.accept = true; await page.click('[data-forget]'); await says(page, '#progress', /Off this list: forget\.txt\. The file itself still works/); assert.deepEqual((await kept(page)).map(x => x.kind), ['send-access-token'])
        assert.equal((await fetch(`${M.api.base}/api/transfers/info/${e.transferId}`)).status, 200, 'the server has it'); clean(v); await v.context.close()
    })
    test('stop it for everybody: the server deletes it, the list says so, and only "Take it off this list" is left', async () => {
        const v = await visitor({ token: true }), { page } = v; await sendOne(page, 'stop.txt', 'made-up'); await go(page, '/sent/'); await says(page, '#sent', /stop\.txt/)
        const [e] = (await kept(page)).filter(x => x.kind === 'send-transfer'), there = async () => { const r = await fetch(`${M.api.base}/api/transfers/info/${e.transferId}`); return r.ok && (await r.json()).status !== 'deleted' }
        v.accept = false; await page.click('[data-stop]'); assert.match(v.asked, /^Stop "stop\.txt", sent on [\s\S]*cannot undo/); assert.equal(await there(), true)
        v.accept = true; await page.click('[data-stop]'); await says(page, '#progress', /Stopped for everybody: stop\.txt/); assert.equal(await there(), false)
        assert.match(await item(page, 'stop.txt').innerText(), /You stopped it on /); assert.deepEqual(await item(page, 'stop.txt').getByRole('button').allInnerTexts(), ['Take it off this list']); await look(page, 'sent-stopped'); clean(v); await v.context.close()
    })
    test('stopped somewhere else: "Check if they still work" says that it is gone, and it cannot be shared again', async () => {
        const v = await visitor({ token: true }), { page } = v; await sendOne(page, 'else.txt', 'made-up'); await go(page, '/sent/'); await says(page, '#sent', /else\.txt/); const [e] = (await kept(page)).filter(x => x.kind === 'send-transfer')
        await fetch(`${M.api.base}/api/transfers/delete/${e.transferId}`, { method: 'DELETE', headers: { 'x-sgraph-access-token': M.api.token, 'x-sgraph-transfer-delete-auth': e.deleteSecret } })
        await page.click('#ask-all'); await says(page, '#progress', /0 work\. 1 does not work any more/); assert.match(await item(page, 'else.txt').innerText(), /Gone/); assert.equal(await page.locator('[data-again], [data-stop]').count(), 0); await v.context.close()
    })
    test('why not: six words, one person, a Google Drive, no access key, an end that is over, an old entry with no end noted', async () => {
        for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 640 }]) {
            const v = await visitor({ viewport }), { page } = v, soon = Date.now() + 5 * 86400e3
            await have(page, [
                { label: 'words.pdf (with a passphrase)', value: `id1/s.${A}`, transferId: 'id1', deleteSecret: 'd', ends: soon, most: 1 },
                { label: 'person.pdf (for the key sha256:0011223344556677)', value: `id2/s.${A}`, transferId: 'id2', deleteSecret: 'd', ends: 0 },
                { label: 'drive.pdf (in your Google Drive)', value: `g.${FID}/${A}`, where: 'google-drive', fileId: FID, endpoint: undefined },
                { label: 'back.pdf (taken back)', value: `g.${FID}/${A}`, where: 'google-drive', fileId: FID, endpoint: undefined, link: null, revoked: '2026-12-02T10:00:00.000Z' },
                { label: 'over.pdf', value: `id3/${A}`, transferId: 'id3', deleteSecret: 'd', ends: Date.now() - 86400e3 },
                { label: 'a very long name of a made-up file that somebody gave no thought to (final) (2).pdf', value: `id4/${A}`, transferId: 'id4', deleteSecret: 'd' }])
            const all = n => item(page, n).innerText(), has = (n, at) => item(page, n).locator(at).count()
            assert.match(await all('words.pdf'), /^words\.pdf\n[\s\S]*or until it was opened once[\s\S]*cannot share it again[\s\S]*you need an access key for [\s\S]*it ends by itself/); assert.equal(await has('words.pdf', '[data-again], [data-stop]'), 0)
            assert.match(await all('person.pdf'), /^person\.pdf\n[\s\S]*with no end date[\s\S]*for one person/)
            assert.match(await all('drive.pdf'), /your Google Drive[\s\S]*until you take it back[\s\S]*stop sharing it in your Google Drive[\s\S]*Stop it in your Google Drive/); assert.equal(await has('drive.pdf', '[data-again]'), 1); assert.deepEqual(await item(page, 'drive.pdf').locator('.row-actions .btn').evaluateAll(all => all.slice(-2).map(b => b.dataset.drive ? 'stop' : b.dataset.forget ? 'list' : b.textContent)), ['stop', 'list'], 'what stops it stands first (#1324)')
            assert.equal(await has('drive.pdf', '[data-open]'), 1); assert.equal(await has('drive.pdf', `a[href="https://drive.google.com/file/d/${FID}/view"][rel~=noreferrer]`), 1)
            assert.match(await all('back.pdf'), /You stopped it on 2 December 2026/); assert.match(await all('over.pdf'), /It ended on /); assert.equal(await has('over.pdf', '[data-again]'), 0)
            assert.match(await all('(final) (2).pdf'), /We do not know its end date here/); assert.equal(await has('(final) (2).pdf', '[data-again]'), 1)
            await look(page, 'sent-why-' + viewport.width); clean(v); await v.context.close()
        }
    })
    test('two files with the same name on the same day: the time tells them apart in the list, in the questions and in the names of the buttons; the same minute is counted (#458)', async () => {
        const two = (a, b) => [{ label: 'photo.jpg', value: `id1/${A}`, transferId: 'id1', created: a }, { label: 'photo.jpg', value: `id2/${A}`, transferId: 'id2', created: b }]
        for (const width of [320, 390, 1280]) for (const [list, told] of [[two('2026-12-24T09:10:00.000Z', '2026-12-24T14:20:00.000Z'), [/09:10/, /14:20/]], [two('2026-12-24T09:10:05.000Z', '2026-12-24T09:10:40.000Z'), [/09:10, number 1 of 2/, /09:10, number 2 of 2/]]]) {
            const v = await visitor({ viewport: { width, height: 640 }, timezoneId: 'UTC' }), { page } = v; await have(page, list)
            const older = page.locator('[data-forget="t0"]'), newer = page.locator('[data-forget="t1"]'), texts = await page.locator('#sent li').allInnerTexts(); assert.notEqual(texts[0], texts[1])
            for (const [b, t] of [[older, told[0]], [newer, told[1]]]) { assert.match(await b.getAttribute('aria-label'), /^Take it off this list: photo\.jpg, sent on 24 December 2026/); assert.match(await b.getAttribute('aria-label'), t); v.accept = false; await b.focus(); await page.keyboard.press('Enter'); assert.match(v.asked, t); assert.equal((await kept(page)).length, 2) }
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no scrolling sideways at ${width}`)
            v.accept = true; await older.click(); await says(page, '#how-many', /One file/); assert.deepEqual((await kept(page)).map(e => e.id), ['t1']); assert.equal(await page.evaluate(() => document.activeElement.dataset.forget), 't1', 'the keyboard is on the one that is left'); clean(v); await v.context.close()
        }
    })
    test('many files: twenty first, and all with one press; a file that another tab removes goes here too', async () => {
        const v = await visitor(), { page } = v; await have(page, Array.from({ length: 23 }, (_, i) => ({ label: `made-up-${i}.txt`, value: `id${i}/${A}`, transferId: `id${i}` })))
        assert.equal(await page.locator('#sent li').count(), 20); await page.click('#show-all'); assert.equal(await page.locator('#sent li').count(), 23)
        const other = await v.context.newPage(); await other.goto(M.origin + '/sent/'); await other.click('[data-forget] >> nth=0'); await says(page, '#how-many', /22 files/); clean(v); await v.context.close()
    })
    test('on a phone "Share the picture" comes first, and gives the picture to the sheet of the phone', async () => {
        const v = await visitor({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } }), { page } = v; await v.context.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window.shared = [d.files[0].name, d.files[0].type] } })
        await have(page, [{ label: 'phone.txt', value: `id1/${A}`, transferId: 'id1' }]); await page.click('[data-again]'); await says(page, '.keys-picture-box .progress', /Ready/)
        assert.deepEqual(await page.locator('.keys-picture-box button').allInnerTexts(), ['Share the picture', 'Copy the picture', 'Save the picture'])
        await page.click('button[id^=share-picture-]'); await says(page, '.keys-picture-box', /Picture shared/); assert.deepEqual(await page.evaluate(() => window.shared), ['send-file.png', 'image/png']); clean(v); await v.context.close()
    })
    test('a name that is HTML stays a name', async () => {
        const v = await visitor(), { page } = v; await have(page, [{ label: '<img src=x onerror=alert(1)>.txt', value: `id1/${A}`, transferId: 'id1' }])
        assert.equal(await page.locator('#sent img').count(), 0); assert.match(await page.innerText('#sent'), /<img src=x/); clean(v); await v.context.close()
    })
})

describe('find, which ones, and stop several (#487)', () => {
    const mixed = () => [
        { label: 'garden plan.pdf', value: `id1/${A}`, transferId: 'id1', created: '2026-12-01T10:00:00.000Z' },
        { label: 'Garden photos.zip (for the key sha256:aabbccddeeff0011)', value: `id2/s.${A}`, transferId: 'id2', created: '2026-12-02T10:00:00.000Z' },
        { label: 'invoice.pdf', value: `id3/${A}`, transferId: 'id3', ends: Date.now() - 86400e3, created: '2026-12-03T10:00:00.000Z' },
        { label: 'café menu.txt', value: `id4/${A}`, transferId: 'id4', revoked: '2026-12-05T10:00:00.000Z', created: '2026-12-04T10:00:00.000Z' }]
    test('Portuguese search keeps literal names and stable copy numbers across filters (#487, #598)', async () => {
        const { pt } = await import('./lang.mjs')
        for (const width of [320, 390, 1280]) {
            const v = await visitor({ viewport: { width, height: 640 }, timezoneId: 'UTC', locale: 'pt-PT' }), { page } = v
            try {
                const entry = (label, id, seconds) => ({ label, value: `${id}/${A}`, transferId: id, created: `2026-12-01T10:00:${seconds}.000Z` })
                await have(page, [entry('Open', 'id1', 10), entry('Maré.txt', 'id2', 20),
                    { ...entry('Maré.txt', 'id3', 30), ends: Date.now() - 86400e3 }])
                await go(page, '/pt/sent/')
                await page.waitForFunction(() => document.documentElement.lang === 'pt-PT')
                const names = () => page.locator('#sent li h3').allInnerTexts()
                const find = page.locator('#find-text')
                const check = async (id, name, detail = '') => {
                    const button = page.locator(`[data-forget="t${id}"]`)
                    if (detail) {
                        const line = page.locator('#sent li', { has: button }).locator('.sent-line')
                        assert.ok((await line.innerText()).includes(detail), detail)
                    }
                    const label = await button.getAttribute('aria-label')
                    assert.ok(label.includes(pt('Take it off this list')) && label.includes(name) && label.includes(detail), label)
                    v.accept = false
                    v.asked = ''
                    await button.press('Enter')
                    assert.ok(v.asked.includes('"' + name + '"') && v.asked.includes(detail), v.asked)
                }
                await find.fill('Open')
                assert.deepEqual(await names(), ['Open'])
                await check(0, 'Open')
                await page.click('[data-show=works]')
                assert.deepEqual(await names(), ['Open'])
                await check(0, 'Open')
                await find.press('Escape')
                assert.deepEqual(await names(), ['Maré.txt', 'Open'])
                await find.fill('mare')
                const number = n => pt('{}, number {} of {}', '10:00', n, 2)
                for (const [group, id] of [['works', 1], ['ended', 2]]) {
                    await page.click(`[data-show=${group}]`)
                    assert.deepEqual(await names(), ['Maré.txt'])
                    await check(id, 'Maré.txt', number(id))
                }
                await page.click('[data-show=all]')
                assert.deepEqual(await names(), ['Maré.txt', 'Maré.txt'])
                for (const id of [1, 2]) await check(id, 'Maré.txt', number(id))
                assert.equal((await kept(page)).length, 3)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                assert.deepEqual(toServer(v), [])
                clean(v)
            } finally { await v.context.close() }
        }
    })
    test('search by name or person, with no accents needed; the groups show their counts; Escape clears; all with the keyboard', async () => {
        const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v; await have(page, mixed())
        const names = () => page.locator('#sent li h3').allInnerTexts()
        assert.equal(await page.locator('#find').isVisible(), true)
        assert.deepEqual(await page.locator('[data-show]').allInnerTexts(), ['All (4)', 'May still work (2)', 'Ended (1)', 'Stopped (1)'])
        await page.focus('#find-text'); await page.keyboard.type('garden')
        await says(page, '#how-many', /2 files match/); assert.deepEqual(await names(), ['Garden photos.zip', 'garden plan.pdf'])
        await page.keyboard.type(' aabbcc'); await says(page, '#how-many', /One file matches/); assert.deepEqual(await names(), ['Garden photos.zip'])
        assert.match(await item(page, 'Garden photos.zip').innerText(), /For sha256:aabbccddeeff0011\./)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'find-text', 'the keyboard stays in the box while the list changes')
        await page.keyboard.press('Escape'); assert.equal(await page.inputValue('#find-text'), ''); await says(page, '#how-many', /^4 files/)
        await page.keyboard.type('cafe'); await says(page, '#how-many', /One file matches/); assert.deepEqual(await names(), ['café menu.txt']); await page.keyboard.press('Escape')
        await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.dataset.show), 'all')
        await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
        await says(page, '#how-many', /One file matches/); assert.deepEqual(await names(), ['invoice.pdf'])
        assert.equal(await page.getAttribute('[data-show=ended]', 'aria-pressed'), 'true'); assert.equal(await page.getAttribute('[data-show=all]', 'aria-pressed'), 'false')
        assert.equal(await page.evaluate(() => document.activeElement.dataset.show), 'ended', 'the keyboard stays on the button')
        await page.keyboard.press('Tab'); await page.keyboard.press('Space'); await says(page, '#how-many', /One file matches/); assert.deepEqual(await names(), ['café menu.txt'])
        await page.focus('#find-text'); await page.keyboard.type('nothing like it'); await says(page, '#how-many', /No file matches/)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no scrolling sideways at 320'); assert.deepEqual(toServer(v), []); await look(page, 'sent-find-320'); clean(v); await v.context.close()
    })
    test('choose several and stop them all with one question; no stops nothing; the one not chosen still works', async () => {
        const v = await visitor({ token: true }), { page } = v
        for (const n of ['one.txt', 'two.txt', 'three.txt']) await sendOne(page, n, `made-up ${n}`)
        await go(page, '/sent/'); await says(page, '#how-many', /3 files/)
        await item(page, 'one.txt').locator('[data-pick]').check(); await says(page, '#chosen', /One file chosen/)
        await item(page, 'three.txt').locator('[data-pick]').focus(); await page.keyboard.press('Space'); await says(page, '#chosen', /2 files chosen/)
        assert.equal(await page.evaluate(() => document.activeElement.dataset.pick !== undefined), true, 'the keyboard stays on the box that was ticked')
        assert.equal(await page.innerText('#stop-chosen'), 'Stop all 2 for everybody')
        v.accept = false; await page.click('#stop-chosen'); assert.match(v.asked, /Stop these 2 files for everybody\?\n\n- [\s\S]+\n- [\s\S]+cannot undo/); assert.equal((await kept(page)).filter(e => e.revoked).length, 0)
        v.accept = true; await page.click('#stop-chosen'); await says(page, '#progress', /Stopped for everybody: 2 files\. The server deleted them\./)
        assert.equal(await page.locator('#chosen').count(), 0); assert.deepEqual((await kept(page)).filter(e => e.revoked).map(e => e.label).sort(), ['one.txt', 'three.txt'])
        await page.click('[data-show=stopped]'); await says(page, '#how-many', /2 files match/)
        await page.click('[data-show=all]'); await page.click('#ask-all'); await says(page, '#progress', /^1 works\./); assert.match(await item(page, 'two.txt').innerText(), /It works until/); clean(v); await v.context.close()
    })
    test('300 files: the list is there in under one second at 320 pixels, and a search over all of them is quick', async () => {
        const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
        await v.context.addInitScript(() => { new MutationObserver((_, o) => { if (document.querySelector('#how-many')) { window.drawnAt = performance.now(); o.disconnect() } }).observe(document, { childList: true, subtree: true }) })
        await have(page, Array.from({ length: 300 }, (_, i) => ({ label: `made-up report ${i}.pdf`, value: `id${i}/${A}`, transferId: `id${i}`, created: new Date(Date.UTC(2026, 10, 1) + i * 3600e3).toISOString() })))
        await says(page, '#how-many', /300 files/); const at = await page.evaluate(() => window.drawnAt); assert.ok(at < 1000, `the list is there after ${Math.round(at)} ms`)
        assert.equal(await page.locator('#sent li').count(), 20)
        const took = await page.evaluate(() => { const i = document.querySelector('#find-text'), t = performance.now(); i.value = 'report 29'; i.dispatchEvent(new Event('input')); return performance.now() - t })
        assert.ok(took < 200, `a search took ${Math.round(took)} ms`); await says(page, '#how-many', /13 files match/)
        assert.equal(await page.locator('#sent li').count(), 13); clean(v); await v.context.close()
    })
})

// #487. Only made-up local entries. Forgetting one must not hide the other.
for (const path of ['/sent/', '/pt/sent/']) {
    const entry = i => ({ label: `sample-${i}.txt`, value: `id${i}/${A}`, transferId: `id${i}` })
    test(path + ' keyboard after forgetting the only match', async () => {
        const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
        try {
            await have(page, [entry(1), { ...entry(2), ends: Date.now() - 60000 }])
            await go(page, path)
            await page.locator('#find-text').fill('sample-2')
            await page.locator('[data-show=ended]').press('Enter')
            assert.equal(await page.locator('#sent li').count(), 1)
            await page.locator('[data-forget]').press('Enter')
            assert.equal((await kept(page)).length, 1)
            assert.deepEqual(await page.locator('#sent li h3').allInnerTexts(), ['sample-1.txt'])
            assert.equal(await page.inputValue('#find-text'), '')
            assert.equal(await page.locator('[data-show=all]').getAttribute('aria-pressed'), 'true')
            assert.ok(await page.locator('[data-forget]').evaluate(b => b === document.activeElement))
            assert.deepEqual(toServer(v), [])
            clean(v)
        } finally { await v.context.close() }
    })
    test(path + ' keyboard after showing all files', async () => {
        const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
        try {
            await have(page, Array.from({ length: 23 }, (_, i) => entry(i)))
            await go(page, path)
            await page.locator('#show-all').waitFor()
            const titles = page.locator('#sent li h3'), firstNew = await titles.count()
            assert.equal(firstNew, 20)
            await page.locator('#show-all').press('Enter')
            assert.equal(await titles.count(), 23)
            assert.ok(await titles.nth(firstNew).evaluate(h => h === document.activeElement))
            await page.keyboard.press('Tab')
            assert.ok(await titles.nth(firstNew).evaluate(h => h.closest('li').contains(document.activeElement)))
            assert.deepEqual(toServer(v), [])
            clean(v)
        } finally { await v.context.close() }
    })
}

test('keyboard after a file ends just before Show all', async () => {
    const v = await visitor(), { page } = v
    try {
        const ends = Date.now() + 3600000
        await have(page, Array.from({ length: 21 }, (_, i) => ({
            label: `report-${i}.txt`, value: `id${i}/${A}`, transferId: `id${i}`, ends: i ? 0 : ends
        })))
        await page.locator('[data-show=works]').press('Enter')
        await page.evaluate(t => { Date.now = () => t }, ends + 1)
        await page.locator('#show-all').press('Space')
        assert.equal(await page.locator('#sent li').count(), 20)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'find-text')
        assert.deepEqual(toServer(v), [])
        clean(v)
    } finally { await v.context.close() }
})

// #487. Simulated files and the local in-memory service only.
for (const path of ['/sent/', '/pt/sent/']) {
    const small = { viewport: { width: 320, height: 640 } }
    const focused = page => page.evaluate(() => document.activeElement.id)
    test(path + ' keyboard recovery after the last name match goes', async () => {
        const v = await visitor(small), { page } = v
        try {
            await have(page, ['lake', 'river', 'pond'].map((name, i) => ({
                label: name + '.txt', transferId: 'id' + i, value: 'id' + i + '/' + A
            })))
            await go(page, path)
            await page.locator('#find-text').fill('river')
            await page.locator('[data-forget]').press('Enter')
            assert.equal(await page.locator('#sent li').count(), 0)
            assert.equal(await focused(page), 'find-text')
            assert.equal(await page.inputValue('#find-text'), 'river')
            await page.keyboard.press('Escape')
            assert.equal(await page.locator('#sent li').count(), 2)
            assert.equal(toServer(v).length, 0)
            clean(v)
        } finally { await v.context.close() }
    })
    test(path + ' keyboard recovery after stopping the only active file', async () => {
        const v = await visitor({ ...small, token: true }), { page } = v
        try {
            await sendOne(page, 'trail.txt', 'A fictional walk')
            await have(page, [{ label: 'past.txt', transferId: 'old', value: 'old/' + A, ends: Date.now() - 60000 }])
            await go(page, path)
            await page.locator('[data-show=works]').press('Enter')
            await page.locator('[data-stop]').press('Enter')
            await page.waitForSelector('#sent li', { state: 'detached' })
            assert.equal(await page.evaluate(() => document.activeElement.dataset.show), 'all')
            await page.keyboard.press('Space')
            assert.equal(await page.locator('#sent li').count(), 2)
            assert.equal(await page.locator('[data-stop]').count(), 0)
            clean(v)
        } finally { await v.context.close() }
    })
    test(path + ' keyboard recovery when the finder is hidden', async () => {
        const v = await visitor({ ...small, token: true }), { page } = v
        try {
            await sendOne(page, 'map.txt', 'A fictional map')
            await go(page, path)
            const pick = page.locator('[data-pick]')
            await pick.press('Space')
            await page.locator('#choose-none').press('Enter')
            assert.ok(await pick.evaluate(b => b === document.activeElement && !b.checked))
            await page.keyboard.press('Space')
            await page.locator('#stop-chosen').press('Enter')
            await pick.waitFor({ state: 'detached' })
            assert.ok(await page.locator('[data-forget]').evaluate(b => b === document.activeElement))
            clean(v)
        } finally { await v.context.close() }
    })
}

// #487. Simulated transfers on the in-memory service. Never print request contents.
for (const path of ['/sent/', '/pt/sent/']) test(path + ' names stay local when a chosen file is hidden by search', async () => {
    const v = await visitor({ token: true, viewport: { width: 320, height: 640 } }), { page } = v
    const names = ['Harbour731 blue.txt', 'Meadow852 café.txt', 'Island963 plan.txt']
    const query = 'Sailboat547'
    // Distinct ASCII parts survive both URL escaping and UTF-8 form submission.
    const markers = [...names.map(name => name.split(' ')[0]), query].map(s => s.toLowerCase())
    const hasMarker = request => markers.some(marker => request.toLowerCase().includes(marker))
    const calls = (method, action) => toServer(v).filter(r => r.startsWith(`${method} ${M.api.base}/api/transfers/${action}/`)).length
    try {
        page.setDefaultTimeout(WAIT)
        for (const name of names) await sendOne(page, name, 'A fictional route.')
        v.sent.length = 0
        await go(page, path)
        const find = page.locator('#find-text'), stop = page.locator('#stop-chosen')
        await find.fill(query)
        assert.equal(await page.locator('#sent li').count(), 0)
        await find.press('Escape')
        for (const name of names.slice(0, 2)) await item(page, name).locator('[data-pick]').press('Space')
        await find.fill('meadow852')
        assert.deepEqual(await page.locator('#sent li h3').allInnerTexts(), [names[1]])
        assert.equal(toServer(v).length, 0)
        await page.locator('#ask-all').press('Enter')
        await page.waitForSelector('#ask-all:not([aria-disabled])', { timeout: WAIT })
        assert.equal(calls('GET', 'info'), 3)
        v.accept = false
        await stop.press('Enter')
        assert.ok(v.asked.includes(names[0]) && v.asked.includes(names[1]) && !v.asked.includes(names[2]))
        assert.equal(calls('DELETE', 'delete'), 0)
        v.accept = true
        await stop.press('Enter')
        await stop.waitFor({ state: 'detached', timeout: WAIT })
        assert.equal(calls('DELETE', 'delete'), 2)
        assert.deepEqual((await kept(page)).filter(e => e.revoked).map(e => e.label).sort(), names.slice(0, 2))
        await page.waitForLoadState('networkidle')
        assert.ok(!v.sent.some(hasMarker), 'a request contained a filename marker or search term')
        clean(v)
    } finally { await v.context.close() }
})

// #487. Two local tabs, fictional files and no server actions.
for (const path of ['/sent/', '/pt/sent/']) test(path + ' keep the keyboard on the same file when another tab forgets one', async () => {
    const v = await visitor({ viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await have(page, Array.from({ length: 5 }, (_, i) => ({
            label: 'sample.txt', value: `id${i}/${A}`, transferId: `id${i}`
        })))
        await go(page, path)
        const other = await v.context.newPage()
        await go(other, path)
        const remove = async (id, left) => {
            await other.locator(`[data-forget="${id}"]`).press('Enter')
            await page.waitForFunction(n => document.querySelectorAll('#sent li').length === n, left, { timeout: WAIT })
        }
        const search = page.locator('#find-text')
        await search.fill('sample')
        await remove('t4', 4)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'find-text')
        assert.equal(await search.inputValue(), 'sample')
        await page.locator('[data-again="t2"]').focus()
        await remove('t0', 3)
        assert.equal(await page.evaluate(() => document.activeElement.dataset.again), 't2')
        await remove('t2', 2)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'how-many')
        await search.focus()
        await remove('t1', 1)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'how-many')
        await page.locator('[data-forget]').focus()
        await remove('t3', 0)
        assert.ok(await page.locator('#sent a.btn').evaluate(a => a === document.activeElement))
        assert.equal(toServer(v).length, 0)
        clean(v)
    } finally { await v.context.close() }
})

// #487. Simulate a lost connection to the in-memory server, then a partial retry.
for (const path of ['/sent/', '/pt/sent/']) test(path + ' retry only the files that did not stop', async () => {
    const v = await visitor({ token: true, lost: true, viewport: { width: 320, height: 640 } }), { page } = v
    const pt = path.startsWith('/pt/'), names = ['fern.txt', 'reed.txt', 'pond.txt']
    try {
        for (const name of names) await sendOne(page, name, 'Fictional pond notes.')
        await go(page, path)
        for (const name of names.slice(0, 2)) await item(page, name).locator('[data-pick]').press('Space')
        let calls = 0
        await page.route(M.api.base + '/api/transfers/delete/**', route => {
            if (route.request().method() !== 'DELETE') return route.continue()
            calls++
            return calls <= 2 || calls === 4 ? route.abort('internetdisconnected') : route.continue()
        })
        const retry = page.locator('#stop-chosen'), stopped = async () => (await kept(page)).filter(e => e.revoked).map(e => e.label)
        await retry.press('Enter')
        await says(page, '#progress', pt ? /Não foi possível confirmar/ : /We could not confirm/)
        assert.equal(calls, 2)
        assert.deepEqual(await stopped(), [])
        assert.equal(await page.locator('[data-pick]:checked').count(), 2)
        assert.equal(await page.locator('#stop-chosen:focus').count(), 1)
        assert.doesNotMatch(await page.innerText('#progress'), /server deleted|servidor apagou/i)

        await page.locator('#ask-all').press('Enter')
        await says(page, '#progress', pt ? /^3 funcionam/ : /^3 work/)
        assert.equal(await page.locator('[data-pick]:checked').count(), 2)
        await retry.press('Enter')
        await says(page, '#progress', pt ? /continua escolhido/ : /it is still chosen/)
        assert.equal(calls, 4)
        const done = await stopped()
        assert.equal(done.length, 1)
        assert.ok(names.slice(0, 2).includes(done[0]))
        const remaining = names.slice(0, 2).find(n => n !== done[0])
        assert.equal(await page.locator('[data-pick]:checked').count(), 1)
        assert.ok(await item(page, remaining).locator('[data-pick]').isChecked())
        assert.equal(await page.locator('#stop-chosen:focus').count(), 1)

        await page.keyboard.press('Enter')
        await retry.waitFor({ state: 'detached' })
        assert.equal(calls, 5)
        assert.deepEqual(names.filter(n => v.asked.includes(n)), [remaining])
        assert.deepEqual((await stopped()).sort(), names.slice(0, 2))
        assert.equal(await page.locator('#find-text:focus').count(), 1)
        clean(v)
    } finally { await v.context.close() }
})

test('the user area reads the last check that What you sent keeps, so both say the same; a time that cannot be right is left out (cl-1.send.qa, #1046)', async () => {
    const L = await import(M.ROOT + '/website/assets/app/sent-list.mjs'), now = new Date(2027, 0, 2, 11, 45).getTime(), at = new Date(2027, 0, 2, 9, 30).getTime()
    const entries = [{ id: 'a', kind: 'send-transfer', label: 'fern.txt', created: '2026-12-01T10:00:00.000Z', transferId: 'fern' }, { id: 'b', kind: 'send-transfer', label: 'moss.txt', created: '2026-12-01T10:00:00.000Z', transferId: 'moss' }, { id: 'c', kind: 'send-transfer', label: 'reed.txt', created: '2027-01-02T10:00:00.000Z', transferId: 'reed' }]
    const store = { getItem: k => k === L.CHECKS ? JSON.stringify([['a', at], ['b', now + 60e3], ['c', at]]) : null }, told = L.checked(store, entries, now)
    assert.deepEqual([...told.keys()], ['a'], 'not one in the future, nor one before its file was made')
    const words = Object.fromEntries(L.rows(entries, { told, now }).map(r => [r.name, r.word])); assert.match(words['fern.txt'], /^Worked today at \d\d:\d\d$/); assert.equal(words['moss.txt'], 'Not checked')
    assert.deepEqual([...L.checked({ getItem: () => 'not json' }, entries, now)], [], 'a damaged store gives nothing')
})
