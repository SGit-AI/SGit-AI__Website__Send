/* test_says_inside.mjs: the picture of a file that was sent says what is inside (Issues__Send #935). Each shape holds the encrypted bytes, also after a chat made it smaller and a JPEG of it; on the page
 * the sender decides what stands on it; and what is printed by default is what Dinis Cruz and cl-1.security.semgrep decided on 30 December 2026. Every file and name is made up.
 *   PART=shapes or page    AXE and SHOTS as in browser.mjs */
import test, { after, before, describe } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, go, toSend, look, saved, picture, says, choice, WAIT } from './browser.mjs'
import { parts } from './stop.mjs'

const { run: part } = parts('shapes', 'page')
before(async () => { await start() }); after(async () => { await end() })

if (part('shapes')) describe('the shapes', { concurrency: 1 }, () => {
    test('each one is read again, byte for byte: whole, and at 900 and 600 pixels as a JPEG; two files have two different pictures', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html')
        const out = await page.evaluate(async () => {
            const [I, E, S] = await Promise.all(['says-inside', 'drawn/engine', 'drawn/softly'].map(n => import(`/assets/secret/${n}.mjs`))), out = {}
            const still = colour => { const c = Object.assign(document.createElement('canvas'), { width: 420, height: 420 }), x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, 420, 420); return c }, stills = ['#204060', '#f0e0c0', '#a04020'].map(still)
            const all = [...['film', 'sound', 'photos', 'report', 'file', 'person', 'password'].map(thing => [thing, { thing }]), ['film with stills', { thing: 'film', stills }]]; let dress = 0
            for (const [name, more] of all) for (const n of name === 'person' ? [300, 1400] : [300, 700]) {
                const c = document.createElement('canvas'), bytes = crypto.getRandomValues(new Uint8Array(n)); S.atOnce(I.inside(c, { bytes, lines: { dress: dress++, title: '', what: 'A film for you', from: 'Ana', when: 'Wednesday 30 December 2026', facts: '86 MB', length: '12:04', place: 'In Google Drive, encrypted', open: 'Anyone with this picture can open it, at send.sgit.ai', drive: true, stills: null, ...more } }))
                for (const [w, q] of [[1200, 0], [900, .72], [600, .72]]) {
                    if (w === 600 && n > 700) continue          // 1,400 bytes are for one person with a signature: marks of 3 pixels at this size
                    const d = Object.assign(document.createElement('canvas'), { width: w, height: w * 1.25 }), x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, w * 1.25)
                    if (q) x.drawImage(await createImageBitmap(await new Promise(ok => d.toBlob(ok, 'image/jpeg', q))), 0, 0)
                    const got = E.readCards(x.getImageData(0, 0, w, w * 1.25), { milliseconds: 60000 }), b = got.found[0]; out[`${name}, ${n} bytes, ${w}`] = b?.length === n && b.every((y, i) => y === bytes[i]) ? 'read' : got.status
                }
            }
            return out
        })
        assert.deepEqual(Object.entries(out).filter(([, x]) => x !== 'read'), []); assert.equal(Object.keys(out).length, 47); assert.deepEqual(v.faults, [])
    })
})

const clip = async (page, ms = 1600) => Buffer.from(await page.evaluate(async ms => { const c = Object.assign(document.createElement('canvas'), { width: 320, height: 180 }), x = c.getContext('2d'), r = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm;codecs=vp8' }), parts = []; r.ondataavailable = e => parts.push(e.data); let n = 0; const t = setInterval(() => { x.fillStyle = '#17806f'; x.fillRect(0, 0, 320, 180); x.fillStyle = '#fff'; x.fillRect(n++ * 3, 40, 40, 40) }, 40); r.start(); await new Promise(ok => setTimeout(ok, ms)); clearInterval(t); await new Promise(ok => { r.onstop = ok; r.stop() }); return [...new Uint8Array(await new Blob(parts).arrayBuffer())] }, ms))
const card = page => page.waitForSelector('#file-card[data-state=ready]', { state: 'attached', timeout: WAIT }), alt = page => page.getAttribute('#file-card', 'alt'), src = page => page.getAttribute('#file-card', 'src')
/** After something changed: the next picture, and what it says. */
const next = async (page, act) => { const was = await src(page); await act(); await page.waitForFunction(was => { const i = document.querySelector('#file-card'); return i.dataset.state === 'ready' && i.getAttribute('src') && i.getAttribute('src') !== was }, was, { timeout: WAIT }); return alt(page) }
const sent = async (page, file) => { await toSend(page); await page.setInputFiles('#file', file); await page.waitForSelector('#go:enabled'); await page.click('#go'); await card(page) }

if (part('page')) describe('on the page', { concurrency: 1 }, () => {
    test('a film: what it is, the name of the persona, the day and the size; the name comes off with one press; a title, the time and stills only when the sender adds them; never the name of the file; and it opens', async () => {
        const v = await visitor({ token: true }), { page } = v; await go(page, '/404.html'); await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.bringIn(A.start('never', { name: 'Gentle Otter' }).id) }); const film = await clip(page)
        await sent(page, { name: 'evening-secret-name.webm', mimeType: 'video/webm', buffer: film }); const first = await alt(page)
        assert.match(first, /^The picture to send\. It says: A film for you from Gentle Otter\. \w+day,? \d{1,2} \w+ 20\d\d\. (0:0\d\. )?\d+ KB\. At Send, encrypted\. It works until .*\. Anyone with this picture can open it, at send\.sgit\.ai\.$/); assert.doesNotMatch(first, /evening|\d\d:\d\d [A-Z]/)
        assert.deepEqual(await page.$$eval('.says-picture .chip[aria-pressed]', all => all.filter(b => !b.hidden).map(b => [b.id, b.getAttribute('aria-pressed')])), [['says-name', 'true'], ['says-day', 'true'], ['says-time', 'false'], ['says-size', 'true'], ['says-stills', 'false']]); await look(page, 'says-inside-film')
        assert.doesNotMatch(await next(page, () => page.click('#says-name')), /Gentle Otter/); assert.match(await next(page, () => page.fill('#says-title', 'Evening, made up')), /It says: Evening, made up\. A film for you\. /); assert.match(await next(page, () => page.click('#says-time')), /20\d\d, \d\d:\d\d /); assert.doesNotMatch(await next(page, () => page.click('#says-size')), / KB/); assert.doesNotMatch(await next(page, () => page.click('#says-day')), / 20\d\d,/)
        await next(page, () => page.click('#says-stills')); assert.equal(await page.getAttribute('#says-stills', 'aria-pressed'), 'true'); await next(page, () => page.click('#says-colour')); await look(page, 'says-inside-stills')
        const given = await saved(page, () => page.click('#give-save')), other = await visitor(); await go(other.page, '/open/'); await other.page.setInputFiles('#open-picture', picture(given.body, given.name)); await other.page.waitForSelector('#save-file', { timeout: WAIT }); const back = await saved(other.page, () => other.page.click('#save-file')); assert.equal(back.name, 'evening-secret-name.webm'); assert.ok(back.body.equals(film), 'byte for byte')
        assert.deepEqual(v.faults, []); assert.deepEqual(other.faults, [])
    })
    test('for one person: that it is, and the day; nothing of the file, and the name only when it is turned on; a test agent, whose key everybody has, is named', async () => {
        const v = await visitor(), { page } = v; await go(page, '/404.html'); await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.start('never', { name: 'Gentle Otter' }) }); await go(page, '/404.html')
        const out = await page.evaluate(async () => {
            await (await import('/assets/app/api.js')).loadApi(); const { pictureSays } = await import('/assets/app/says-picture.js'), says = await pictureSays({ file: new File(['%PDF-1.7 made up'], 'plan-secret-name.pdf'), size: '16 KB', drive: true, until: 'It works until the sender takes it back', seed: 'for.1a2b', changed() {} }), of = more => says.card({ opens: 'person', ...more }).alt(), out = [of(), says.node.querySelector('#says-size').hidden]
            document.body.append(says.node); says.node.querySelector('#says-name').click(); out.push(of(), of({ agent: 'Lamp' }), says.card({ opens: 'open' }).alt()); return out
        })
        assert.match(out[0], /^The picture to send\. It says: A file for one person\. \w+day,? [^.]* 20\d\d\. In Google Drive, encrypted\. Only their own key opens it, at send\.sgit\.ai\.$/); assert.equal(out[1], true, 'the size is not on it, so there is no button for it'); assert.match(out[2], /A file for one person from Gentle Otter\./); assert.match(out[3], /For Lamp, a test agent\. Everybody can open it\./); assert.match(out[4], /A document for you from Gentle Otter\. .* PDF, 16 KB\./)
        for (const x of out.filter(x => typeof x === 'string')) assert.doesNotMatch(x, /plan-|@/); assert.deepEqual(v.faults, [])
    })
    test('no persona: no name and no button for it; a passphrase is said; one of the drawings in its place, and back', async () => {
        const v = await visitor({ token: true }), { page } = v; await sent(page, { name: 'plan-secret-name.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 made up') })
        const first = await alt(page); assert.match(first, /It says: A document for you\. .* PDF, \d+ bytes\. /); assert.ok(await page.isHidden('#says-name')); assert.ok(await page.isHidden('#says-stills')); assert.doesNotMatch(first, /from|plan-/)
        await page.evaluate(() => { for (const id of ['who-more', 'more-ways', 'drawings']) document.getElementById(id).open = true }); await page.waitForSelector('.art-picker input[name=artwork]', { timeout: WAIT })
        assert.match(await next(page, () => page.click('.art-picker input[name=artwork][value="0"]')), /A file for you, .* a planet|A file for you, /); assert.ok(await page.isHidden('#says-picture')); assert.match(await next(page, () => page.click('#as-inside')), /A document for you/); assert.ok(await page.isVisible('#says-picture'))
        assert.match(await next(page, () => choice(page, 'input[name=who][value=passphrase]')), /It asks for the words\.$/)
        await page.check('input[name=hand][value=two]'); await card(page); assert.ok(await page.isHidden('#says-picture'), 'the key picture of two chats stays what it was'); assert.deepEqual(v.faults, [])
    })
})
