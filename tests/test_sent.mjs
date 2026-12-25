/* test_sent.mjs: /sent/, the files that this browser sent (Issues__Send #448, point 4). The list with no key in it, "Share again", why it
 * cannot, "Forget it here" against "Stop it for everybody", and that the page asks nobody anything before a press. Every name is made up.
 *
 *   SEND_API=<checkout> node --test tests/test_sent.mjs         AXE=<axe-core> adds the accessibility check, SHOTS=<folder> keeps pictures */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import * as M from './browser.mjs'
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

describe('what this browser sent', () => {
    test('nothing sent: it says so, offers one thing, and asks nobody', async () => {
        const v = await visitor(), { page } = v; await go(page, '/sent/'); await says(page, '#sent', /sent no files yet/)
        assert.equal(await page.locator('#ask-all').isVisible(), false); assert.equal(await page.locator('#sent a[href="/send/"]').count(), 1); assert.deepEqual(toServer(v), []); await look(page, 'sent-none'); clean(v); await v.context.close()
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
    test('forget it here: the question says that it stops nothing, and the file still opens; no leaves it there', async () => {
        const v = await visitor({ token: true }), { page } = v; await sendOne(page, 'forget.txt', 'made-up'); await go(page, '/sent/'); await says(page, '#sent', /forget\.txt/)
        const [e] = (await kept(page)).filter(x => x.kind === 'send-transfer')
        v.accept = false; await page.click('[data-forget]'); assert.match(v.asked, /stops nothing/); assert.equal((await kept(page)).length, 2)
        v.accept = true; await page.click('[data-forget]'); await says(page, '#progress', /Forgotten here: forget\.txt\. The file itself still works/); assert.deepEqual((await kept(page)).map(x => x.kind), ['send-access-token'])
        assert.equal((await fetch(`${M.api.base}/api/transfers/info/${e.transferId}`)).status, 200, 'the server has it'); clean(v); await v.context.close()
    })
    test('stop it for everybody: the server deletes it, the list says so, and only "Forget it here" is left', async () => {
        const v = await visitor({ token: true }), { page } = v; await sendOne(page, 'stop.txt', 'made-up'); await go(page, '/sent/'); await says(page, '#sent', /stop\.txt/)
        const [e] = (await kept(page)).filter(x => x.kind === 'send-transfer'), there = async () => { const r = await fetch(`${M.api.base}/api/transfers/info/${e.transferId}`); return r.ok && (await r.json()).status !== 'deleted' }
        v.accept = false; await page.click('[data-stop]'); assert.match(v.asked, /^Stop "stop\.txt", sent on [\s\S]*cannot undo/); assert.equal(await there(), true)
        v.accept = true; await page.click('[data-stop]'); await says(page, '#progress', /Stopped for everybody: stop\.txt/); assert.equal(await there(), false)
        assert.match(await item(page, 'stop.txt').innerText(), /You stopped it on /); assert.deepEqual(await item(page, 'stop.txt').getByRole('button').allInnerTexts(), ['Forget it here']); await look(page, 'sent-stopped'); clean(v); await v.context.close()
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
            assert.match(await all('drive.pdf'), /your Google Drive[\s\S]*until you take it back[\s\S]*open it in your Google Drive/); assert.equal(await has('drive.pdf', '[data-again]'), 1); assert.equal(await has('drive.pdf', `a[href="https://drive.google.com/file/d/${FID}/view"][rel~=noreferrer]`), 1)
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
            for (const [b, t] of [[older, told[0]], [newer, told[1]]]) { assert.match(await b.getAttribute('aria-label'), /^Forget it here: photo\.jpg, sent on 24 December 2026/); assert.match(await b.getAttribute('aria-label'), t); v.accept = false; await b.focus(); await page.keyboard.press('Enter'); assert.match(v.asked, t); assert.equal((await kept(page)).length, 2) }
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
