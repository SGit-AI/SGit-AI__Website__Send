#!/usr/bin/env node
/* test_open.mjs: /open/ asks the server once for one link, a slow answer for an earlier link says nothing any more, and an opened
 * secret goes away. By cl-2.send.conductor, for issue 314, and fitted to v0.1.26: a secret comes as a picture or as text there.
 *   node --test tests/test_open.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { start, end, visitor, says, send, api, origin, go, toOpen, openText, openAndSave, saved, look, picture, WAIT, asSecret, agentFile, pin } from './browser.mjs'
import { pt } from './lang.mjs'

let first, second, vault
const asked = (v, what) => v.sent.filter(r => r.startsWith('GET ') && r.includes(what) && !/\/api\/v\d+\.\d+\.\d+\//.test(r)).length          // the server's API, not the code of the pinned release that this site serves
/** A link, pasted into the box of the page, or into the address when the page is about a link already and has no box. */
const paste = async (page, link) => { if (await page.isVisible('#manual')) { await page.fill('#manual', link); await page.click('#open-it') } else await page.evaluate(h => { location.hash = h }, new URL(link.includes('#') ? link : `${origin}/open/#${link}`).hash) }
const title = page => page.innerText('#link-title')

before(async () => {
    await start()
    const box = new send.SendTransfers({ endpoint: api.base, accessToken: api.token })
    const link = r => `${origin}/open/#${r.transferId}/${r.keyString}`
    first = link(await box.send({ bytes: new Uint8Array(20).fill(1), filename: 'first.txt' })); second = link(await box.send({ bytes: new Uint8Array(20).fill(2), filename: 'second.txt' }))
    const v = await visitor()                              // a vault with one file, made with the same code as the page
    await toOpen(v.page)
    vault = await v.page.evaluate(async ([endpoint, accessToken]) => {
        const { loadApi } = await import('/assets/app/api.js'), { vault } = await loadApi()
        await vault.ready()
        const { vault: made, readKey } = await vault.createVault(vault.client({ endpoint, accessToken }), { name: 'Slow vault' })
        await vault.writeFiles(made, [{ folder: '/', name: 'in-the-vault.txt', data: 'made up' }]); await vault.publish(made)
        return readKey
    }, [api.base, api.token])
    await v.context.close()
})
after(end)

test('an agent that comes by the address on a picture finds the way to read it: a link near the top of /open/, and in its markdown, to /agents/read/ (Issues__Send #683, part 6)', async () => {
    const v = await visitor(), page = await v.context.newPage(); await go(page, '/open/')
    const link = page.locator('#for-agents'); assert.equal(await link.getAttribute('href'), '/agents/read/'); assert.ok(await link.isVisible()); assert.match(await link.innerText(), /^Are you an agent\? How to read this picture$/)
    assert.ok(await page.evaluate(() => document.querySelector('#for-agents').compareDocumentPosition(document.querySelector('#manual-form')) & Node.DOCUMENT_POSITION_FOLLOWING), 'before the box')
    const md = await readFile(new URL('../www/open/index.md', import.meta.url), 'utf8'); assert.ok(md.indexOf('(/agents/read/)') > 0 && md.indexOf('(/agents/read/)') < 2000, 'near the top of the markdown too')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a link that is pasted is asked for once, after the press and not before', async () => {
    const v = await visitor(); await toOpen(v.page)
    await paste(v.page, first); await v.page.waitForSelector('#get', { timeout: WAIT })
    await v.page.waitForTimeout(500); assert.equal(asked(v, '/api/'), 0)
    await v.page.click('#get'); await v.page.waitForSelector('#save-file', { timeout: WAIT }); assert.deepEqual([asked(v, '/api/transfers/info/'), asked(v, '/download/')], [1, 1])
    await toOpen(v.page); await paste(v.page, first); await v.page.click('#get'); await v.page.waitForSelector('#save-file', { timeout: WAIT })          // the same link again: asked for once more
    assert.equal(asked(v, '/api/transfers/info/'), 2); assert.equal(await v.page.locator('#save-file').count(), 1)
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a vault that is slow does not take the place of the link after it', async () => {
    const v = await visitor(); let slow = true, let_go; const gate = new Promise(ok => { let_go = ok })
    await v.context.route(`${api.base}/api/vault/**`, async r => { if (slow) await gate; await r.continue().catch(() => {}) })
    await toOpen(v.page)
    const wanted = v.page.waitForRequest(r => r.url().includes('/api/vault/'), { timeout: WAIT })
    await paste(v.page, vault); await wanted
    await paste(v.page, second); await v.page.waitForSelector('#get', { timeout: WAIT })
    slow = false; let_go(); await v.page.waitForTimeout(2500)
    assert.equal(await title(v.page), 'Somebody sent you a file'); assert.equal(await v.page.locator('#files').count(), 0)
    assert.equal(await v.page.locator('#progress').innerText(), '')
    await toOpen(v.page); await paste(v.page, vault); await v.page.waitForSelector('#files', { timeout: WAIT })       // and by itself it opens
    assert.match(await v.page.locator('#files').innerText(), /in-the-vault\.txt/)
    await v.context.close()
})

test('a download that is slow says nothing about the link after it', async () => {
    const v = await visitor(); let let_go; const gate = new Promise(ok => { let_go = ok })
    await v.context.route(`${api.base}/api/transfers/download/**`, async r => { await gate; await r.continue().catch(() => {}) })
    await v.page.goto(first); await v.page.waitForSelector('#get', { timeout: WAIT })
    const asks = v.page.waitForRequest(r => r.url().includes('/download/'), { timeout: WAIT }); await v.page.click('#get'); await asks
    let saves = 0; v.page.on('download', () => { saves++ }); await paste(v.page, second); await v.page.waitForSelector('#get:enabled', { timeout: WAIT }); let_go()
    await v.page.waitForTimeout(1000); assert.equal(saves, 0); assert.equal(await v.page.locator('#save-file').count(), 0)            // the first file is not shown over the second link
    assert.equal(await v.page.locator('#progress').innerText(), '')
    await v.context.close()
})

test('a secret that is open goes away with the next thing that is opened, and when the page is left', async () => {
    const v = await visitor(), { page } = v, words = 'the made-up words', pair = await send.keys.makeKeyPair(); await go(page, '/404.html')
    await page.evaluate(async ([pem, fingerprint, publicText]) => {                 // a browser that has my key, as /keys/ keeps it
        const { myKeys } = await import('/assets/app/keystore.js'), der = Uint8Array.from(atob(pem.replace(/-----.*?-----|\s/g, '')), c => c.charCodeAt(0))
        await myKeys.put({ fingerprint, publicText, created: new Date().toISOString(), backup: true, privateKey: await crypto.subtle.importKey('pkcs8', der, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']) })
    }, [await send.keys.privateKeyPem(pair.privateKey), await send.keys.fingerprint(pair.publicKey), await send.keys.publicKeyText(pair.publicKey)])
    const sealed = async text => send.secret.toText(await send.secret.seal({ text, opens: 'person', to: pair.publicKey, endsAt: null })), one = await sealed(words), two = await sealed('other made-up words')
    const open = async () => {
        await openText(page, one); await page.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await page.locator('#secret-text').innerText(), words); assert.equal(await page.innerText('#reveal'), 'Hide')
        await page.click('#reveal'); assert.equal(await page.locator('#secret-text').innerText(), 'Hidden'); await page.click('#reveal'); await page.evaluate(() => { window.kept = document.querySelector('#secret-text') })
    }
    const gone = async after => assert.equal(await page.evaluate(() => window.kept.textContent), '', after)
    await open(); await paste(page, first); await page.waitForSelector('#get', { timeout: WAIT }); await gone('a link')
    await open(); await paste(page, two); await page.waitForFunction(() => { const now = document.querySelector('#secret-text'); return now && now !== window.kept }, null, { timeout: WAIT }); await gone('another secret, as text')
    await open(); await page.setInputFiles('#open-picture', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await says(page, '#progress', /no message from Send in this file/); await gone('a file')
    await open(); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide'))); await gone('leaving'); assert.match(await page.innerText('#open-box'), /^Closed\. This page kept nothing/)
    await page.fill('#manual', ''); await page.click('#open-it'); assert.match(await page.innerText('#open-box'), /^Closed/)
    // until when: the day that stands on the picture, and not one day later; within a day the time (#749, part 3, seen again by two played visitors)
    const { lastDay } = await import('../website/assets/secret/carry.mjs')
    for (const hours of [7 * 24, 20]) {
        const sealed = await send.secret.seal({ text: `${hours} hours`, opens: 'person', to: pair.publicKey, endsAt: new Date(Date.now() + hours * 3600000) }), { endsAt } = send.secret.inspect(sealed), text = await send.secret.toText(sealed);          // the end as it was sealed: rounded up to a quarter of an hour. lastDay() turns at 12:00 UTC, so from 11:45 that is one day more
        await go(page, '/open/'); await openText(page, text); await page.waitForSelector('#reveal', { timeout: WAIT })
        const box = await page.innerText('#open-box'); if (hours > 25) assert.ok(box.includes(`Our page opens it until ${lastDay(endsAt)}, and may open it up to two days longer.`), box); else assert.match(box, /Our page opens it until \d+ \w+ \d{4} at \d\d:\d\d, by the clock of your device\./)
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})

// ---------- issue 393: one press, and the file is there. A file can lie about itself ----------
const PHRASE = 'maple otter lemon ridge cobalt wind'
/** A file on the server. Gives its id, its key and its link. */
async function store(bytes, filename, more = {}) {
    const { payload, keyString } = await send.lockFile({ bytes, filename }), { transferId } = await new send.SendTransfers({ endpoint: api.base, accessToken: api.token }).store({ payload, fileSizeBytes: bytes.length, ...more })
    return { id: transferId, key: keyString, link: `${origin}/open/#${transferId}/${keyString}` }
}
/** A made-up picture of each kind that Chromium can make, and a GIF of one pixel. */
async function pictures(page) {
    await go(page, '/404.html'); const made = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 640; c.height = 400; const x = c.getContext('2d'); x.fillStyle = 'teal'; x.fillRect(0, 0, 640, 400); x.fillStyle = 'gold'; x.fillRect(80, 60, 200, 200); return ['image/png', 'image/jpeg', 'image/webp'].map(t => c.toDataURL(t).split(',')[1]) })
    return Object.fromEntries([...made, 'R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='].map((b, i) => [['png', 'jpg', 'webp', 'gif'][i], Buffer.from(b, 'base64')]))
}
/** What the browser fetched for a page or a file, and not for the code of the site. */
const outside = v => v.sent.filter(r => !r.split(' ')[1].startsWith(origin) && !r.split(' ')[1].startsWith('https://api.send.sgit.ai/') && !r.split(' ')[1].startsWith('blob:') && !r.split(' ')[1].startsWith('https://dev.send.sgraph.ai/api/vault/append/'))
const open = async (page, link) => { await go(page, link); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#save-file', { timeout: WAIT }) }

test('with a link the page is one card; one press shows the picture; nothing is asked before it, and nothing is saved before Save', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, all = await pictures(page)
    for (const [end, bytes] of Object.entries(all)) {
        const { link, key } = await store(bytes, end === 'png' ? 'boat.png' : 'no ending'), from = v.sent.length; let saves = 0; const count = () => { saves++ }; page.on('download', count)
        await go(page, link); await page.waitForSelector('#get', { timeout: WAIT }); await page.waitForTimeout(300); assert.deepEqual(outside(v), [], end + ': no request before the press'); assert.equal(await title(page), 'Somebody sent you a file')
        assert.deepEqual(await page.locator('main :is(button, input, a, summary, table):visible').evaluateAll(all => all.map(x => x.textContent)), ['Download']); assert.equal(await page.locator('h1:visible').count(), 1)
        await page.click('#get'); await page.waitForSelector('img.file-picture', { timeout: WAIT }); assert.ok(await page.$eval('img.file-picture', i => i.naturalWidth > 0 && i.src.startsWith('blob:')))
        assert.match(await page.innerText('#got'), new RegExp(`${{ png: 'PNG', jpg: 'JPEG', webp: 'WebP', gif: 'GIF' }[end]} picture`)); assert.equal(await page.evaluate(() => document.activeElement.id), 'link-title'); assert.equal(await page.getAttribute('#progress', 'role'), 'status'); assert.match(await page.innerText('#progress'), /^It is open/)
        await page.waitForTimeout(300); assert.equal(saves, 0, 'nothing is saved before Save'); page.off('download', count)
        const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save-file')]); assert.ok((await readFile(await d.path())).equals(bytes)); assert.match(await page.innerText('#progress'), /^Saved as/)
        assert.equal(await page.getAttribute('.send-one a', 'href'), '/send/'); assert.ok(v.sent.slice(from).every(r => !r.includes(key)) && v.said.every(s => !s.includes(key)), 'the key is in no request and in no log')
        const blob = await page.$eval('img.file-picture', i => i.src), taken = () => page.evaluate(u => new Promise(ok => { const i = new Image(); i.onload = () => ok('there'); i.onerror = () => ok('gone'); i.src = u }), blob); assert.equal(await taken(), 'there'); v.sent.length = 0
        await page.evaluate(() => { location.hash = '#aaaaaaaaaaaa' }); await page.waitForSelector('#key', { state: 'attached' }); assert.equal(await taken(), 'gone', 'the address of the picture is given back'); v.faults.length = 0
    }
    await v.context.close()
})

test('a file that lies: HTML and SVG are only characters, PDF and the rest are only a name, whatever they are called', async () => {
    const v = await visitor(), { page } = v, evil = '<script>window.ran = 1</script><img src=x onerror="window.ran = 1"><b>bold</b>', svg = `<svg xmlns="http://www.w3.org/2000/svg" onload="window.ran = 1"><script>window.ran = 1</script></svg>`
    const show = async (bytes, name) => { await open(page, (await store(Buffer.from(bytes, 'latin1'), name)).link); assert.equal(await page.evaluate(() => window.ran), undefined, name); assert.equal(await page.locator('#open-box :is(img, svg, iframe, object, embed, script)').count(), 0, name); return page.locator('#file-text').count() }
    for (const [text, name] of [[evil, 'holiday.jpg'], [evil, 'page.html'], [svg, 'drawing.svg'], [svg, 'drawing.png']]) {
        assert.equal(await show(text, name), 1); assert.equal(await page.$eval('#file-text', x => x.textContent), text); assert.equal(await page.locator('#file-text *').count(), 0); assert.equal(await page.locator('#lies').count(), /jpg|png/.test(name) ? 1 : 0, name)
    }
    for (const [bytes, name, kind] of [['%PDF-1.7\n1 0 obj', 'letter.pdf', 'PDF document'], ['%PDF-1.7\n\0', 'letter.jpg', 'PDF document'], ['PK\x03\x04\0\0', 'plans.docx', 'Word document'], ['MZ\x90\0', 'boat.png', 'Windows program'], ['\0\x01\x02', 'thing', 'Unknown kind'], ['a\0b', 'x.txt', '.txt file'], ['\xff\xfe\xfd', 'y.csv', '.csv file'], ['', 'empty.txt', 'Empty file']]) {
        const text = await show(bytes, name); assert.equal(text, 0, name)
        assert.match(await page.innerText('#got'), new RegExp(`${name.replace('.', '\\.')}\\s+${kind.replace('.', '\\.')}, ${bytes.length} B`)); assert.match(await page.innerText('#open-box'), /only when you know who sent it/)
    }
    // only the first bytes of a picture, and then nothing: the page says so, and it can still be saved
    assert.equal(await show('\x89PNG\r\n\x1a\nnothing', 'broken.png'), 0); assert.match(await page.innerText('#got'), /PNG picture, damaged or too large to show/)
    // a name that turns its letters round is written without that sign
    await show('MZ\0', 'photo'); await open(page, (await store(Buffer.from('MZ\0'), 'photo\u202egpj.exe')).link); assert.match(await page.innerText('#got'), /^photogpj\.exe/)
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a text is shown as it is, and of a long one the beginning; Share is there only where the browser can share files', async () => {
    const v = await visitor(), { page } = v, words = 'Hello Maren,\n\n\t<b>4071</b> & é 🙂\r\nSee you.', long = 'é🙂'.repeat(20_000)
    await open(page, (await store(Buffer.from(words), 'note.txt')).link); assert.equal(await page.$eval('#file-text', x => x.textContent), words); assert.match(await page.innerText('#got'), /note\.txt\s+Text, /); assert.equal(await page.locator('#share-file').count(), 0)
    assert.match(await page.innerText('#open-box'), /The sender wrote this text, not us\./)
    await open(page, (await store(Buffer.from('<h1>Hello</h1>'), 'page.html')).link); assert.match(await page.innerText('#got'), /page\.html\s+\.html file, shown as text, /)
    await open(page, (await store(Buffer.from(words), '')).link); assert.match(await page.innerText('#got'), /\.txt\s+Text, /, 'a text with no name')
    const { link } = await store(Buffer.from(long), 'long.txt'); await open(page, link); const some = await page.$eval('#file-text', x => x.textContent); assert.ok(some.length <= 20_000 && some.length > 19_990 && long.startsWith(some)); assert.match(await page.innerText('#open-box'), /only the beginning/)
    assert.equal((await openAndSave(page, async () => { await go(page, link); await page.click('#get', { timeout: WAIT }) })).body.toString(), long, 'all of it is saved')
    await v.context.addInitScript(() => { navigator.canShare = d => d.files?.length === 1; navigator.share = async d => { window.shared = [d.files[0].name, d.files[0].type, await d.files[0].text()] } })
    await open(page, (await store(Buffer.from(words), 'note.txt')).link); assert.equal(await page.evaluate(() => window.shared), undefined); await page.click('#share-file'); await page.waitForFunction(() => window.shared); assert.deepEqual(await page.evaluate(() => window.shared), ['note.txt', 'text/plain', words])
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('every kind of link: nothing is asked before the press, and then the file is there', async () => {
    const pair = await send.keys.makeKeyPair(), bytes = Buffer.from('made-up words'), a = await store(bytes, 'plan.txt'), v = await visitor(), { page } = v, word = 'river-cloud-3847'; await go(page, '/404.html')
    await page.evaluate(async ([pem, fingerprint, publicText]) => { const { myKeys } = await import('/assets/app/keystore.js'), der = Uint8Array.from(atob(pem.replace(/-----.*?-----|\s/g, '')), c => c.charCodeAt(0)); await myKeys.put({ fingerprint, publicText, created: new Date().toISOString(), backup: true, privateKey: await crypto.subtle.importKey('pkcs8', der, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']) }) }, [await send.keys.privateKeyPem(pair.privateKey), await send.keys.fingerprint(pair.publicKey), await send.keys.publicKeyText(pair.publicKey)])
    { const { payload } = await send.lockFile({ bytes, filename: 'plan.txt', friendlyToken: word }); await new send.SendTransfers({ endpoint: api.base, accessToken: api.token }).store({ payload, fileSizeBytes: bytes.length, friendlyToken: word, maxDownloads: 0 }) }
    const sealed = how => send.secret.sealKey({ keyString: a.key, ...how }), press = () => page.click('#get', { timeout: WAIT })
    for (const [hash, how] of Object.entries({
        [`${a.id}/${a.key}`]: press, [word]: press, [`${a.id}/${await sealed({ opens: 'person', to: pair.publicKey })}`]: press,
        [`${a.id}/${await sealed({ opens: 'passphrase', passphrase: PHRASE })}`]: async () => { await page.fill('#unlock-phrase', PHRASE); await page.keyboard.press('Enter') },
        [a.id]: async () => { await page.click('#key-as-text > summary'); await page.fill('#key', a.key); await page.keyboard.press('Enter') } })) {
        await go(page, '/open/#' + hash); await page.waitForSelector('#get:visible, #unlock-phrase, #ask-state', { timeout: WAIT }); await page.waitForTimeout(300); assert.deepEqual(outside(v), [], hash.slice(0, 20)); assert.equal(await title(page), hash === a.id ? 'Now drop the picture with the key here' : 'Somebody sent you a file'); assert.ok(await page.isHidden('#manual'))
        const got = await openAndSave(page, how); assert.equal(got.name, 'plan.txt'); assert.ok(got.body.equals(bytes)); assert.equal(await page.innerText('#file-text'), 'made-up words'); v.sent.length = 0
    }
    await go(page, '/open/#' + vault); await page.waitForSelector('#get', { timeout: WAIT }); await page.waitForTimeout(300); assert.deepEqual(outside(v), []); await page.click('#get'); await page.waitForSelector('#files li', { timeout: WAIT }); assert.match(await page.innerText('#files'), /in-the-vault\.txt/)
    assert.equal(await page.locator('#how-often').count(), 0)
    // a link for one opening: a wrong key does not use it up, because what was fetched is kept for the next try
    const once = await store(bytes, 'once.txt', { maxDownloads: 1 }); await go(page, '/open/#' + once.id); await page.click('#key-as-text > summary', { timeout: WAIT }); await page.fill('#key', 'A'.repeat(43), { timeout: WAIT }); await page.click('#get'); await says(page, '#progress', /does not open the file/); await page.fill('#key', once.key); await page.click('#get'); await says(page, '#last-time', /does not open again/)
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('without a link: the picture that was given stands there until something else is opened; a damaged link brings the box back', async () => {
    const v = await visitor(), { page } = v, pair = await send.keys.makeKeyPair(), one = await pictures(page); await toOpen(page); assert.ok(await page.isVisible('#choose-picture')); assert.ok(await page.isHidden('#link-title'))
    const q = await visitor(); await q.page.goto(`${origin}/send/#${await send.keys.publicKeyText(pair.publicKey)}`); await q.page.waitForSelector('#their-print', { timeout: WAIT }); await asSecret(q.page); await q.page.fill('#secret-text', 'made up'); await q.page.click('#go'); await q.page.waitForSelector('#save-picture', { timeout: WAIT })
    const [d] = await Promise.all([q.page.waitForEvent('download'), q.page.click('#save-picture')]); await page.setInputFiles('#open-picture', picture(await readFile(await d.path()))); await says(page, '#no-key', /not in this browser/); assert.ok(await page.isVisible('#given')); assert.ok(await page.isHidden('#choose-picture')); await look(page, 'open-given')
    await page.click('#another'); assert.ok(await page.isHidden('#given')); assert.equal(await page.innerText('#open-box'), ''); assert.equal(await page.evaluate(() => document.activeElement.id), 'open-picture')
    await page.setInputFiles('#open-picture', picture(one.png)); await page.waitForSelector('#progress.error', { timeout: WAIT }); assert.ok(await page.isHidden('#given')); assert.ok(await page.isVisible('#choose-picture'))
    await go(page, '/open/#hello'); await says(page, '#open-box', /does not know that link/); assert.ok(await page.isVisible('#manual')); assert.deepEqual(v.faults, []); await v.context.close(); await q.context.close()
})

for (const colorScheme of ['light', 'dark']) for (const width of [320, 1280]) test(`the card before and after the press, ${colorScheme}, ${width} px, normal and double text: no sideways scroll, axe clean`, async () => {
    const v = await visitor({ colorScheme, viewport: { width, height: 700 } }), { page } = v, { jpg } = await pictures(page), at = `open-${colorScheme}-${width}`, name = 'a-rather-long-name-of-a-picture-of-a-boat-at-the-beach.jpg'
    const links = { picture: (await store(jpg, name)).link, text: (await store(Buffer.from('word '.repeat(300) + 'x'.repeat(300)), 'note.txt', { maxDownloads: 1 })).link, other: (await store(Buffer.from('MZ\0'), 'boat.jpg')).link }
    for (const size of [100, 200]) {
        const large = () => page.evaluate(s => { document.documentElement.style.fontSize = s + '%' }, size)
        for (const [kind, link] of Object.entries(links)) { if (kind === 'text' && size === 200) continue; await go(page, link); await page.waitForSelector('#get', { timeout: WAIT }); await large(); if (kind === 'picture') await look(page, `${at}-${size}-before`); await page.focus('#get'); await page.keyboard.press('Enter'); await page.waitForSelector('#save-file', { timeout: WAIT }); await look(page, `${at}-${size}-${kind}`) }
        const a = await store(jpg, name); await go(page, `/open/#${a.id}/${await send.secret.sealKey({ keyString: a.key, opens: 'passphrase', passphrase: PHRASE })}`); await page.waitForSelector('#unlock-phrase', { timeout: WAIT }); await large(); await look(page, `${at}-${size}-words`)
        await go(page, '/open/#' + vault); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#files li', { timeout: WAIT }); await large(); await look(page, `${at}-${size}-vault`)
        await toOpen(page); await large(); await page.click('#can-open summary'); await look(page, `${at}-${size}-no-link`)
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('as people really do it: a link with a full stop or words around it, a whole link as the key, a picture of a phone made larger, and a link that opens once and breaks', async () => {
    const box = new send.SendTransfers({ endpoint: api.base, accessToken: api.token }), put = (bytes, filename, more = {}) => box.send({ bytes, filename, ...more }), link = r => `${origin}/open/#${r.transferId}/${r.keyString}`
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, r = await put(new TextEncoder().encode('made up'), 'a.txt'), opens = async () => { await page.click('#get'); await page.waitForSelector('#save-file', { timeout: WAIT }) }
    for (const end of ['.', ',', ')', '>', '\u2026', '%20']) { await go(page, link(r) + end); await opens() }
    await go(page, '/open/'); await page.fill('#manual', `Here is the file: ${link(r)}. See you!`); await page.click('#open-it'); await page.waitForSelector('#save-file, #get', { timeout: WAIT }); if (await page.locator('#get').count()) await opens()
    for (const key of [link(r), ` /${r.keyString} `, r.keyString]) { await go(page, `${origin}/open/#${r.transferId}`); await page.click('#key-as-text > summary', { timeout: WAIT }); await page.fill('#key', key); await opens() }
    const tall = Uint8Array.from(atob(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1170; c.height = 2532; c.getContext('2d').fillRect(9, 9, 99, 99); return c.toDataURL('image/png').split(',')[1] })), c => c.charCodeAt(0))
    await go(page, link(await put(tall, 'screen.png'))); await opens(); const wide = () => page.locator('.file-picture').evaluate(e => e.getBoundingClientRect().width), before = await wide()
    await page.locator('.file-larger').focus(); await page.keyboard.press('Enter'); assert.ok(await wide() > before * 1.3, `${before} is not made larger`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await page.click('.file-larger'); assert.equal(await wide(), before)
    let first = true; await v.context.route('**/api/transfers/download/**', async q => { if (first) { first = false; await q.fetch(); return q.abort() } return q.continue() })
    await go(page, link(await put(new Uint8Array(3), 'b.bin', { maxDownloads: 1 }))); await page.click('#get'); await says(page, '#progress', /opens only once, so it may be used up now/)
    await v.context.close()
})

test('a link that opens once: the browser asks before the only copy is gone, until it is saved. For any other link it never asks', async () => {
    const box = new send.SendTransfers({ endpoint: api.base, accessToken: api.token }), bytes = new Uint8Array(20).fill(3), { payload, keyString } = await send.lockFile({ bytes, filename: 'once.txt' }), asks = []
    for (const [most, save] of [[1, false], [1, true], [0, false]]) {
        const v = await visitor(), { page } = v, r = await box.store({ payload, fileSizeBytes: bytes.length, ...(most ? { maxDownloads: most } : {}) }); let n = 0; page.on('dialog', d => { if (d.type() === 'beforeunload') n++ })
        await page.goto(origin + '/404.html'); await page.goto(`${origin}/open/#${r.transferId}/${keyString}`); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#save-file', { timeout: WAIT })
        if (save) await saved(page, () => page.click('#save-file'))
        await page.goBack(); await page.waitForURL('**/404.html'); asks.push(n); await v.context.close()
    }
    assert.deepEqual(asks, [1, 0, 0])
})

for (const how of ['drop', 'paste']) test(`a picture that comes before the code of the page (${how}): it stays, the page says so at once, and it is read once when the code is there (#541, with boot.js)`, async () => {
    const v = await visitor(), { page } = v; let go1; const wait = new Promise(ok => { go1 = ok })
    for (const at of ['https://api.send.sgit.ai/**', '**/api/v0.1.3/**']) await v.context.route(at, async r => { await wait; await r.fallback() })
    await page.goto(origin + '/open/', { waitUntil: 'commit' }); await page.waitForSelector('footer', { state: 'attached', timeout: WAIT })
    await page.evaluate(() => { window.reads = 0; new MutationObserver(() => { if (/^Reading/.test(document.querySelector('#progress')?.textContent)) window.reads++ }).observe(document.querySelector('#progress'), { childList: true, characterData: true, subtree: true }) })
    const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex').toString('base64')
    const taken = await page.evaluate(([b64, how]) => { const d = new DataTransfer(), at = document.querySelector('h1'); d.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'made-up.png', { type: 'image/png' })); if (how === 'paste') return !at.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: d })); at.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: d })); return !at.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })) }, [png, how])
    assert.ok(taken, 'the browser does not show the picture in place of the page'); assert.match(await page.innerText('#progress') + ' ' + (await page.locator('#boot-say').count() ? await page.innerText('#boot-say') : ''), /One moment|Got it/)
    go1(); await page.waitForFunction(() => window.reads > 0, null, { timeout: WAIT }); await page.waitForTimeout(1500); assert.equal(await page.evaluate(() => window.reads), 1); assert.equal(page.url(), origin + '/open/'); await v.context.close()
})


for (const [lang, options] of [['English', {}], ['Portuguese', { locale: 'pt-PT' }]]) test(`${lang}: a file inside a picture, for one person, opens on /open/ with "Not signed", because such a file is not signed`, async () => {
    const v = await visitor(options), { page } = v; await go(page, '/404.html')
    const png = await page.evaluate(async () => {          // my key, kept as /keys/ keeps it, and a made-up file locked for it, inside a picture
        const send = await (await import('/assets/app/api.js')).loadApi(), pair = await send.keys.makeKeyPair(), fingerprint = await send.keys.fingerprint(pair.publicKey)
        const { myKeys } = await import('/assets/app/keystore.js'); await myKeys.put({ fingerprint, publicText: await send.keys.publicKeyText(pair.publicKey), created: new Date().toISOString(), backup: true, privateKey: await crypto.subtle.importKey('pkcs8', await crypto.subtle.exportKey('pkcs8', pair.privateKey), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']) })          // kept as it cannot be taken out, as /keys/ keeps it
        const { lockFile } = await import('/assets/app/lock.js'), { makePicture } = await import('/assets/secret/file-picture.mjs')
        const locked = await lockFile(send, new File(['A made-up note'], 'note.txt', { type: 'text/plain' }), { opens: 'person', to: { publicKey: pair.publicKey, fingerprint, label: 'me' } })
        return Array.from(new Uint8Array(await new Blob([await makePicture({ keyPart: locked.keyPart, payload: locked.payload })]).arrayBuffer()))
    })
    await go(page, '/open/'); await page.setInputFiles('#open-picture', picture(Buffer.from(png), 'file.png'))
    const line = page.locator('#signed-by[data-state=none]'); await line.waitFor({ timeout: WAIT })
    assert.equal(await line.innerText(), lang === 'English' ? 'Encrypted for your key. It is not signed, so it does not prove who sent it.' : pt('Encrypted for your key. It is not signed, so it does not prove who sent it.'))
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('the swap page no longer says that a file inside a picture is signed, in either language', async () => {
    const swap = await readFile(new URL('../website/assets/app/swap.js', import.meta.url), 'utf8'), words = JSON.parse(await readFile(new URL('../website/lang/pt/open-swap.json', import.meta.url), 'utf8'))
    assert.ok(swap.includes('What you send them now is encrypted for them. A secret is signed by you too.')); assert.doesNotMatch(swap, /a file as one picture, are signed/)
    assert.ok(Object.keys(words).every(k => !/a file as one picture/.test(k)) && Object.values(words).every(t => !/ficheiro numa só imagem, vão também assinados/.test(t)))
})
for (const [lang, options] of [['English', {}], ['Portuguese', { locale: 'pt-PT' }]]) test(`${lang}: a card that lies: "for one person" is printed on it, and whoever has it can open it. The page says what is in it, and that printed words can be wrong (Issues__Send #722)`, async () => {
    const LINE = lang === 'English' ? /words printed on (a|the) picture can be wrong/ : new RegExp(['The words printed on a picture can be wrong. What this page says comes from what is inside it.', 'The words printed on the picture can be wrong.'].map(t => pt(t).split('.')[0]).join('|')), seen = page => page.locator('#print-note').evaluate(e => e.checkVisibility())
    const v = await visitor({ viewport: { width: 390, height: 844 }, ...options }), { page } = v; await toOpen(page); assert.equal(await seen(page), false, 'not before there is a picture'); assert.match(await page.innerText('.o-safe'), /https:\/\/send\.sgit\.ai\/$/, 'with the slash: send.sgit.ai.example.com is not ours')
    const fake = await page.evaluate(async api => {
        const [sec, { drawMessage }] = await Promise.all([import(`/api/${api}/send/send-secret.js`), import('/assets/secret/message-card.mjs')]), bytes = await sec.seal({ text: 'made-up words', opens: 'open', endsAt: null }), c = document.createElement('canvas')
        drawMessage(c, { bytes, opens: 'person', print: 'sha256:0123456789abcdef', until: 'It has no end date', artwork: { drawing: 1, mood: 0 } }); return { first: bytes[0], png: c.toDataURL('image/png').split(',')[1] }
    }, pin.release); assert.equal(fake.first, 17)
    await page.setInputFiles('#open-picture', { name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(fake.png, 'base64') }); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT })
    assert.equal(await page.textContent('#read-text'), 'made-up words'); assert.match(await page.innerText('#read'), lang === 'English' ? /Anyone else who has this picture can read it too/ : /também/); assert.doesNotMatch(await page.innerText('body'), /[Ff]or one person|uma só pessoa/, 'the page does not repeat what is printed')
    assert.equal(await seen(page), true); assert.match(await page.innerText('#print-note'), LINE); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await look(page, `card-that-lies-${lang}`)
    // on /open/ itself: a card of somebody's key is answered there
    await toOpen(page); await page.setInputFiles('#open-picture', { name: 'key.png', mimeType: 'image/png', buffer: await agentFile('crumb/public-key.png') }); await page.waitForFunction(() => document.querySelector('#open-box').children.length && !document.querySelector('#given').hidden, null, { timeout: WAIT }); assert.equal(await seen(page), true); assert.match(await page.innerText('#print-note'), LINE)
    await page.click('#another'); assert.equal(await seen(page), false); assert.deepEqual(v.faults, [])
})

// ---------- with no connection (Issues__Send #749): a page that is open already reads a secret, shown in its hidden frame of the page for secrets ----------
const old = async name => ({ name, mimeType: 'image/jpeg', buffer: await readFile(new URL(`./old-pictures/${name}`, import.meta.url)) })
test('with no connection, a secret opens in the frame of the page for secrets, which asked nothing before it was shown; the text is never on /open/ itself, and it is in sight on a phone', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, early = []
    page.on('request', r => { if (r.frame()?.name() !== '' || r.frame() !== page.mainFrame()) early.push(r.url().replace(origin, '')) })
    await page.goto(origin + '/open/'); await page.waitForSelector('html[data-ready=pictures]', { timeout: WAIT }); assert.match(await page.innerText('#offline-ready'), /with no connection too/)
    assert.ok(early.every(u => u.startsWith('/')), `the hidden frame asks only our own host: ${early.filter(u => !u.startsWith('/')).join(' ')}`); assert.ok(!early.some(u => u.includes('/count/')), 'it counts nothing')
    await v.context.setOffline(true); await page.setInputFiles('#open-picture', await old('secret-open-alpine.jpg'))
    await page.waitForSelector('#secret-frame.shown', { timeout: WAIT }); const inside = page.frameLocator('#secret-frame')
    await inside.locator('#read-text').waitFor({ timeout: WAIT }); assert.equal(await inside.locator('.sg-header').isVisible(), false, 'one bar of the site, not two'); const [box, text] = [await page.locator('#secret-frame').boundingBox(), await inside.locator('#read-text').boundingBox()]; assert.ok(box.y <= 100 && text.y + 20 < page.viewportSize().height, `what was opened is in sight: frame at ${box.y}, text at ${text.y}`)
    await inside.locator('#read-text').waitFor({ timeout: WAIT }); assert.match(await inside.locator('#read-text').inputValue().catch(() => inside.locator('#read-text').innerText()), /An old picture, made up/)
    assert.doesNotMatch(await page.locator('main').evaluate(m => [...m.childNodes].filter(n => n.id !== 'secret-frame').map(n => n.textContent).join(' ')), /An old picture, made up/, 'not on /open/ itself')
    assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'the note is gone from the tab')
    await v.context.setOffline(false); await v.context.close()
})
test('with no connection and no frame yet, the note waits and the person is told to open it again once online', async () => {
    const v = await visitor(), { page } = v; await v.context.route('**/secret/', r => r.abort())          // the frame never comes
    await page.goto(origin + '/open/'); await page.waitForSelector('html[data-readers]', { timeout: WAIT }); await page.waitForTimeout(500); assert.equal(await page.locator('#offline-ready').count(), 0, 'it does not say that it is ready'); await v.context.setOffline(true)
    await page.setInputFiles('#open-picture', await old('secret-open-alpine.jpg'))
    await page.waitForFunction(() => /Open this picture again once you are online/.test(document.querySelector('#progress')?.innerText ?? ''), null, { timeout: WAIT })
    assert.doesNotMatch(await page.innerText('main'), /An old picture, made up/); assert.notEqual(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'the note waits in the tab')
    await v.context.setOffline(false); await v.context.close()
})
test('with the connection gone while the frame gets its code, the page never says that it is ready, and says what to do; when only that code is slow, it is ready a moment later', async () => {
    const v = await visitor(), { page } = v; await v.context.route('**/assets/secret/secret.mjs', r => r.abort())          // the page of the frame is there, and its code is not
    await page.goto(origin + '/open/'); await page.waitForSelector('html[data-readers]', { timeout: WAIT }); await page.waitForTimeout(3000); assert.equal(await page.locator('#offline-ready').count(), 0, 'it does not say that it is ready'); await v.context.setOffline(true)
    await page.setInputFiles('#open-picture', await old('secret-open-alpine.jpg')); await page.waitForFunction(() => /Open this picture again once you are online/.test(document.querySelector('#progress')?.innerText ?? ''), null, { timeout: WAIT }); assert.equal(await page.locator('#secret-frame.shown').count(), 0)
    await v.context.setOffline(false); await v.context.close()
    const w = await visitor(); let slow = true; await w.context.route('**/assets/secret/secret.mjs', async r => { await new Promise(ok => setTimeout(ok, 2500)); slow = false; await r.fallback() })
    await w.page.goto(origin + '/open/'); await w.page.waitForSelector('#offline-ready', { timeout: WAIT }); assert.equal(slow, false, 'ready after its code, and not before'); await w.context.close()
})
test('the frame of the page for secrets acts on one signal from its parent only: a message with data, or from another origin, does nothing, and framed by another site it refuses', async () => {
    const v = await visitor(), { page } = v; await page.goto(origin + '/open/'); await page.waitForSelector('html[data-ready=pictures]', { timeout: WAIT })
    await page.evaluate(() => sessionStorage.setItem('send.sgit.ai.pass-on', JSON.stringify({ sealed: 's.made-up', noun: 'text', at: Date.now() })))
    const frame = page.frames().find(f => f.url().endsWith('/secret/')); assert.ok(frame, 'the hidden frame is there')
    await page.evaluate(() => { const f = document.getElementById('secret-frame').contentWindow; f.postMessage({ take: 'send.sgit.ai/take-the-note' }, location.origin); f.postMessage('send.sgit.ai/take-the-note ', location.origin); f.postMessage('take', location.origin) })
    await page.waitForTimeout(500); assert.notEqual(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'nothing was taken')
    const other = await v.context.newPage(); await other.setContent(`<iframe src="${origin}/secret/" style="width:600px;height:400px"></iframe>`); const f2 = other.frames()[1]; await f2.waitForLoadState('load')
    await f2.waitForSelector('#framed', { state: 'visible', timeout: WAIT }).catch(() => assert.fail('framed by another site, it refuses')); await other.evaluate(() => document.querySelector('iframe').contentWindow.postMessage('send.sgit.ai/take-the-note', '*'))
    await other.waitForTimeout(300); assert.equal(await f2.evaluate(() => document.querySelector('#read:not([hidden])')), null)
    await v.context.close()
})
test('a phone that says it is online and is not: a secret that opens with nothing is shown in the frame, online or not, with no change of page', async () => {
    const v = await visitor(), { page } = v; await page.goto(origin + '/open/'); await page.waitForSelector('html[data-ready=pictures]', { timeout: WAIT })
    await v.context.route('**/*', r => r.abort()); assert.equal(await page.evaluate(() => navigator.onLine), true)          // every request refused, and the browser still says online
    await page.setInputFiles('#open-picture', await old('secret-open-alpine.jpg')); await page.waitForSelector('#secret-frame.shown', { timeout: WAIT })
    await page.frameLocator('#secret-frame').locator('#read-text').waitFor({ timeout: WAIT }); assert.ok(page.url().endsWith('/open/'), 'no change of page'); await v.context.close()
})
test('a secret with a passphrase goes to /secret/ itself when our host answers, and takes the frame only when it does not (security, 29 Dec)', async () => {
    const lake = await old('secret-passphrase-lake.jpg')
    const a = await visitor(); await a.page.goto(origin + '/open/'); await a.page.waitForSelector('html[data-ready=pictures]', { timeout: WAIT })
    await a.page.setInputFiles('#open-picture', lake); await a.page.waitForURL('**/secret/', { timeout: WAIT }); await a.page.waitForSelector('#phrase', { timeout: WAIT }); await a.context.close()
    const b = await visitor(), { page } = b; await page.goto(origin + '/open/'); await page.waitForSelector('html[data-ready=pictures]', { timeout: WAIT })
    await b.context.route('**/*', r => r.abort()); await page.setInputFiles('#open-picture', lake); await page.waitForSelector('#secret-frame.shown', { timeout: WAIT })
    await page.frameLocator('#secret-frame').locator('#phrase').waitFor({ timeout: WAIT }); assert.ok(page.url().endsWith('/open/')); await b.context.close()
})
test('online on a slow line: a picture that anybody may open waits for the page that shows it, says so, and is shown; nobody who is online is told to come back online', async () => {
    for (const quiet of [0, 4500]) {          // given at once, and when the readers of a picture are there already and the frame is on its way
        const v = await visitor(), { page } = v, said = []; await page.exposeFunction('heard', x => { said.push(x) })
        await page.goto(origin + '/open/'); await page.waitForLoadState('networkidle')
        await v.context.route('**/*', async r => { await new Promise(ok => setTimeout(ok, 2600)); await r.fallback().catch(() => {}) })          // each new answer comes after more than the 2 s that the page gives our host
        await page.evaluate(() => { const p = document.querySelector('#progress'); new MutationObserver(() => window.heard(p.innerText)).observe(p, { childList: true, subtree: true, characterData: true }) }); await page.waitForTimeout(quiet)
        await page.setInputFiles('#open-picture', await old('secret-open-alpine.jpg'))
        await Promise.race([page.waitForURL('**/secret/', { timeout: 60000 }), page.waitForSelector('#secret-frame.shown', { timeout: 60000 })]); const there = page.url().endsWith('/secret/') ? page : page.frameLocator('#secret-frame')
        await there.locator('#read-text').waitFor({ timeout: 60000 }); assert.equal(said.some(x => /once you are online|did not come/.test(x)), false, said.join(' | ')); assert.ok(said.some(x => /Your connection is slow/.test(x)), said.join(' | ')); await v.context.close()
    }
})
test('with no connection before the page has what it needs, it says so, and does not blame the picture', async () => {
    const v = await visitor(), { page } = v; await page.goto(origin + '/open/'); await page.waitForLoadState('networkidle'); assert.equal(await page.locator('html[data-readers]').count(), 0, 'the readers are not here yet'); await v.context.setOffline(true)          // the page works; what reads a picture comes 3 s later
    await page.setInputFiles('#open-picture', await old('secret-open-alpine.jpg'))
    await page.waitForFunction(() => /There is no connection, and this page has not got what it needs/.test(document.body.innerText), null, { timeout: WAIT }); assert.doesNotMatch(await page.innerText('main'), /Is it the right one/)
    await v.context.setOffline(false); await v.context.close()
})
