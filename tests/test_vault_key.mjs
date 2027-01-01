#!/usr/bin/env node
/* test_vault_key.mjs: a vault key in a secret (Issues__Send #538 step 4a, #536). A secret with the template SAYS whose text is a vault key, sgit.vault-key/1 with
 * key, server, name and note, opens on /open/ (in the frame of the page for secrets) and on /secret/ as a card: what it is, its name, server and note as text,
 * the key out of sight until "Show the key", "Copy the key", and one line that anybody who has the picture has the key too. Any other secret has no card.
 * Every key here is made up and opens nothing: it is put together from parts, so that the gate's leak scan sees no key.
 *
 *   node --test tests/test_vault_key.mjs          See browser.mjs for what it needs; AXE adds the accessibility check */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, send, origin, go, toOpen, give, picture, look, WAIT } from './browser.mjs'
import { english, pt } from './lang.mjs'

const { seal, toText } = send.secret, DAY = 86400000, PHRASE = 'maple otter lemon ridge cobalt wind'
const SECRET = ['madeupnotarealkey', 'atall00'].join(''), KEY = ['sgit', 'private', 'vault', SECRET].join('_') + ':fakevault04'          // 24 letters and digits after the prefix, as the site makes them
const READ = 'c'.repeat(64) + ':fakevault05', SERVER = 'https://send.example.test'
const LINES = { title: 'A vault key', change: 'It can read and change this vault.', read: 'It can only read this vault.', show: 'Show the key', cover: 'Cover the text', copy: 'Copy the key',
    picture: 'Anybody who has this picture has the key too.', text: 'Anybody who has this text has the key too.', words: 'Anybody who has it and the passphrase has the key too.', copied: 'Copied. It stays on your clipboard until you copy something else.' }
/** The text of a vault key, as says.mjs writes it: schema first, then the fields in the order of its table. */
const vaultText = ({ key = KEY, server = SERVER, name, note } = {}) => JSON.stringify({ schema: 'sgit.vault-key/1', key, server, ...(name === undefined ? {} : { name }), ...(note === undefined ? {} : { note }) })
const sealed = ({ text = vaultText(), template = 'says', words = false, endsAt = new Date(Date.now() + DAY) } = {}) => seal({ text, template, opens: words ? 'passphrase' : 'open', passphrase: words ? PHRASE : undefined, endsAt })

before(start); after(end)

/** A picture of a secret, drawn by the page's own code, as /secret/share/ draws one: no mark in front, so it is a secret. */
async function pictureOf(page, bytes) {
    if (!page.url().startsWith('http')) await go(page, '/404.html')
    return picture(Buffer.from(await page.evaluate(async b => {
        const { drawCard } = await import('/assets/secret/drawn/engine.mjs'), { toPng } = await import('/assets/secret/drawn/png.mjs'), c = document.createElement('canvas')
        drawCard(c, { bytes: Uint8Array.from(b), words: { title: 'A secret for you', who: '', how: '', note: '', until: '' } })
        let s = ''; for (const x of new Uint8Array(await (await toPng(c)).arrayBuffer())) s += String.fromCharCode(x); return btoa(s)
    }, [...bytes]), 'base64'))
}
/** Where /open/ shows what opened: the frame of the page for secrets, once it is in sight, or /secret/ itself. */
async function opened(page) {
    const until = Date.now() + WAIT
    while (Date.now() < until) {
        if (new URL(page.url()).pathname === '/secret/') { await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); return page.mainFrame() }
        if (await page.locator('#secret-frame.shown').count().catch(() => 0)) { assert.ok(await page.locator('#secret-frame').isVisible(), 'the frame is in sight'); const f = await (await page.locator('#secret-frame').elementHandle()).contentFrame(); await f.waitForSelector('#read:not([hidden])', { timeout: WAIT }); return f }
        await page.waitForTimeout(100)
    }
    throw new Error('nothing opened on /open/')
}
/** Gives /open/ a picture, or the encrypted text, and gives back where it opened. */
async function onOpen(v, how, bytes) {
    const file = how === 'picture' ? await pictureOf(v.page, bytes) : null
    await toOpen(v.page)
    if (file) await v.page.setInputFiles('#open-picture', file); else await give(v.page, 'paste', toText(bytes))
    return opened(v.page)
}
const inSight = (f, at) => f.locator(at).isVisible()
const textOf = (f, at) => f.locator(at).textContent()
/** Everything that this browser keeps for the page and its frame: storage, cookies and every IndexedDB, as one text. */
const kept = f => f.evaluate(async () => {
    const out = [document.cookie, JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage })]
    for (const { name } of await indexedDB.databases()) {
        const db = await new Promise((ok, no) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
        for (const store of db.objectStoreNames) out.push(JSON.stringify(await new Promise(ok => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null) })))
        db.close()
    }
    return out.join('\n')
})

test('a vault key in a picture on /open/: the card says what it is, its name, server and note as text, the key is out of sight until Show the key, and the line for whoever has the picture is in sight', async () => {
    const v = await visitor(), name = 'The Ferncombe drafts', note = 'Made-up people only \u2764\uFE0F'
    const f = await onOpen(v, 'picture', await sealed({ text: vaultText({ name, note }) }))
    await f.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT })
    assert.equal(await textOf(f, '#vault-key-title'), LINES.title); assert.ok(await inSight(f, '#vault-key-title'))
    assert.equal(await textOf(f, '#vault-key-can'), LINES.change); assert.ok(await inSight(f, '#vault-key-can'))
    for (const [at, want] of [['#vault-key-name', name], ['#vault-key-server', SERVER], ['#vault-key-note', note]]) { assert.equal(await textOf(f, at), want, at); assert.ok(await inSight(f, at), at) }
    assert.equal(await textOf(f, '#vault-key-anyone'), LINES.picture); assert.ok(await inSight(f, '#vault-key-anyone'), 'the line for whoever has the picture is in sight')
    assert.equal(await f.locator('#vault-key-anyone').count(), 1, 'one sentence')
    assert.ok(!(await inSight(f, '#vault-key-text')), 'the key is out of sight at first'); assert.equal(await textOf(f, '#vault-key-text'), '')
    assert.ok(!(await f.innerText('body')).includes(SECRET), 'no part of the key stands anywhere in sight'); assert.ok(!(await f.content()).includes(SECRET), 'nor in the page at all')
    assert.equal(await textOf(f, '#vault-key-show'), LINES.show); assert.equal(await textOf(f, '#vault-key-copy'), LINES.copy)
    await look(f, 'vault key, opened on /open/')
    await f.click('#vault-key-show')
    assert.ok(await inSight(f, '#vault-key-text'), 'Show the key: in sight'); assert.equal(await textOf(f, '#vault-key-text'), KEY); assert.equal(await textOf(f, '#vault-key-show'), LINES.cover)
    assert.equal(await f.getAttribute('#vault-key-show', 'aria-expanded'), 'true')
    await f.click('#vault-key-show')
    assert.ok(!(await inSight(f, '#vault-key-text'))); assert.equal(await textOf(f, '#vault-key-text'), ''); assert.equal(await textOf(f, '#vault-key-show'), LINES.show)
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('the key is not in the address after Show, not in the title, nothing keeps it, and no request carries it', async () => {
    const v = await visitor(), f = await onOpen(v, 'picture', await sealed())
    await f.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT }); await f.click('#vault-key-show'); await f.click('#vault-key-copy'); await v.page.waitForTimeout(500)
    for (const at of [v.page.mainFrame(), f]) {
        assert.ok(!at.url().includes(SECRET), 'not in the address'); assert.ok(!(await at.evaluate(() => location.href + document.title)).includes(SECRET), 'not in the address or the title')
        assert.ok(!(await kept(at)).includes(SECRET), 'nothing is stored')
    }
    assert.ok(!(await v.page.title()).includes(SECRET))
    assert.deepEqual(v.sent.filter(r => r.includes(SECRET)), [], 'no request has it, counting included')
    await v.context.close()
})

test('Copy the key copies the key, and the key stays out of sight', async () => {
    const v = await visitor({ clipboard: true }), f = await onOpen(v, 'picture', await sealed())
    await f.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT }); await f.click('#vault-key-copy')
    await f.waitForFunction(w => document.querySelector('#vault-key-status').textContent === w, LINES.copied, { timeout: WAIT }); assert.ok(await inSight(f, '#vault-key-status'))
    assert.equal(await v.page.evaluate(() => navigator.clipboard.readText()), KEY)
    assert.ok(!(await inSight(f, '#vault-key-text')), 'copied without being shown'); assert.ok(!(await f.innerText('body')).includes(SECRET))
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a read key, pasted as text, with no name and no note: it says that it only reads, and the line says "this text"', async () => {
    const v = await visitor(), f = await onOpen(v, 'text', await sealed({ text: vaultText({ key: READ }) }))
    await f.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT })
    assert.equal(await textOf(f, '#vault-key-can'), LINES.read); assert.equal(await textOf(f, '#vault-key-anyone'), LINES.text); assert.ok(await inSight(f, '#vault-key-anyone'))
    assert.equal(await f.locator('#vault-key-name, #vault-key-note').count(), 0, 'what was not sent is not there'); assert.equal(await textOf(f, '#vault-key-server'), SERVER)
    assert.ok(!(await f.innerText('body')).includes(READ.slice(0, 20)))
    await f.click('#vault-key-show'); assert.equal(await textOf(f, '#vault-key-text'), READ)
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a server such as https://example.test is plain text and not a link, and markup in the name and the note shows as text', async () => {
    const v = await visitor(), name = '<b>Ferns</b>', note = '<img src=x onerror="document.title=1"> <a href="https://example.test">here</a>', server = 'https://example.test'
    const f = await onOpen(v, 'picture', await sealed({ text: vaultText({ name, note, server }) }))
    await f.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT })
    assert.equal(await textOf(f, '#vault-key-server'), server); assert.equal(await textOf(f, '#vault-key-name'), name); assert.equal(await textOf(f, '#vault-key-note'), note)
    assert.equal(await f.locator('#vault-key a, #vault-key img, #vault-key b, #vault-key [href], #vault-key [src]').count(), 0, 'nothing in the card is a link, a picture or markup')
    assert.equal(await f.locator('#vault-key-server').evaluate(e => e.children.length + (e.closest('a') ? 1 : 0)), 0, 'the server is text in no link')
    assert.notEqual(await f.evaluate(() => document.title), '1'); assert.deepEqual(v.faults, []); await v.context.close()
})

test('no card for any other secret: a plain secret with the same text, a SAYS text that is not a vault key, and a plain note', async () => {
    const others = [
        { text: vaultText(), template: '' },                                                         // the same text, sent as a plain secret: shown as text, as today
        { text: JSON.stringify({ schema: 'sgit.vault-key/1', key: KEY, server: SERVER, colour: 'blue' }) },    // a field that the kind does not have
        { text: JSON.stringify({ schema: 'sgit.vault-key/2', key: KEY, server: SERVER }) },          // newer
        { text: JSON.stringify({ schema: 'sgit.vault-key/1', credential: KEY, server: SERVER }) },  // the old name of the field
        { text: 'A made-up note', template: 'says' },
        { text: 'A made-up note', template: '' },
    ]
    const v = await visitor()
    for (const o of others) {
        const f = await onOpen(v, 'text', await sealed(o))
        await f.waitForFunction(t => document.querySelector('#read-text')?.textContent === t, o.text, { timeout: WAIT })
        await f.waitForSelector('#read-text', { state: 'visible', timeout: WAIT })          // the text stands there first, and comes in sight when the page knows that it is no vault key. To look once was red 3 times in 75 (1 January 2027)
        assert.equal(await f.locator('#vault-key').count(), 0, o.text)
    }
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('on /secret/ with a passphrase: the card, and the line says that whoever has it and the passphrase has the key', async () => {
    const v = await visitor(), { page } = v
    await go(page, `${origin}/secret/#${toText(await sealed({ words: true }))}`); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT })
    await page.fill('#phrase', PHRASE); await page.click('#ask-button'); await page.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT })
    assert.equal(await textOf(page, '#vault-key-anyone'), LINES.words); assert.ok(await inSight(page, '#vault-key-anyone'))
    assert.ok(!(await inSight(page, '#vault-key-text'))); assert.ok(!(await page.innerText('body')).includes(SECRET)); assert.ok(!page.url().includes(SECRET))
    await look(page, 'vault key, opened on /secret/')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('in Portuguese, on a phone: the card has no English word, and the name, the server and the note are as they were sent', async () => {
    const v = await visitor({ locale: 'pt-PT', viewport: { width: 390, height: 844 } }), name = 'Os rascunhos', note = 'Only made-up people'
    const f = await onOpen(v, 'picture', await sealed({ text: vaultText({ name, note }), endsAt: null }))          // with no end date, as the card in test_lang
    await f.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT })
    assert.deepEqual(await english(f, name, note, SERVER), [])
    assert.equal(await textOf(f, '#vault-key-title'), pt(LINES.title)); assert.equal(await textOf(f, '#vault-key-anyone'), pt(LINES.picture)); assert.equal(await textOf(f, '#vault-key-note'), note)
    await f.click('#vault-key-show'); assert.equal(await textOf(f, '#vault-key-show'), pt(LINES.cover)); assert.equal(await textOf(f, '#vault-key-text'), KEY)
    await f.click('#vault-key-show'); await look(f, 'vault key, in Portuguese, 390 px')
    assert.deepEqual(v.faults, []); await v.context.close()
})

const MINE_WORDS = 'harbour violet pencil meadow copper drift'
let mine
before(async () => {
    const { publicKey, privateKey } = await send.keys.makeKeyPair()
    mine = { publicKey, backup: Buffer.from(await send.keys.backupKey({ privateKey, passphrase: MINE_WORDS })) }
}, { timeout: WAIT })
/** A secret sealed for one person, opened on /open/ in a browser where that person's key is brought back from its backup. */
async function forMe(v, text) {
    const sealedForMe = await seal({ text, template: 'says', opens: 'person', to: mine.publicKey, endsAt: new Date(Date.now() + DAY) })
    await toOpen(v.page); await give(v.page, 'paste', toText(sealedForMe))
    await v.page.waitForSelector('#no-key', { timeout: WAIT })
    await v.page.setInputFiles('#backup-file', { name: 'backup.txt', mimeType: 'text/plain', buffer: mine.backup })
    await v.page.fill('#backup-phrase', MINE_WORDS); await v.page.click('.ask button[type=submit]')
    await v.page.waitForSelector('#vault-key', { state: 'visible', timeout: WAIT })
    return v.page
}

test('a vault key for one person, opened on /open/ with this browser\'s key: the card, the key out of sight until Show the key, no line about others, and Close it', async () => {
    const v = await visitor(), name = 'The Ferncombe drafts', note = 'For you alone'
    const page = await forMe(v, vaultText({ name, note }))
    assert.equal(new URL(page.url()).pathname, '/open/')
    assert.equal(await textOf(page, '#vault-key-title'), LINES.title); assert.ok(await inSight(page, '#vault-key-title'))
    assert.equal(await textOf(page, '#vault-key-can'), LINES.change); assert.ok(await inSight(page, '#vault-key-can'))
    for (const [at, want] of [['#vault-key-name', name], ['#vault-key-server', SERVER], ['#vault-key-note', note]]) { assert.equal(await textOf(page, at), want, at); assert.ok(await inSight(page, at), at) }
    assert.equal(await page.locator('#vault-key-anyone').count(), 0, 'no line about others')
    assert.ok(!(await page.innerText('body')).includes('Anybody who has'), 'no line about whoever has the picture')
    assert.ok(!(await inSight(page, '#vault-key-text')), 'the key is out of sight at first'); assert.equal(await textOf(page, '#vault-key-text'), '')
    assert.ok(!(await page.innerText('body')).includes(SECRET)); assert.ok(!(await page.content()).includes(SECRET))
    assert.equal(await textOf(page, '#vault-key-show'), LINES.show); assert.ok(await inSight(page, '#close-secret'))
    await look(page, 'vault key for one person, opened on /open/')
    await page.click('#vault-key-show')
    assert.ok(await inSight(page, '#vault-key-text'), 'Show the key: in sight'); assert.equal(await textOf(page, '#vault-key-text'), KEY); assert.equal(await textOf(page, '#vault-key-show'), LINES.cover)
    assert.ok(!page.url().includes(SECRET), 'not in the address'); assert.ok(!(await page.title()).includes(SECRET), 'not in the title')
    assert.ok(!(await kept(page.mainFrame())).includes(SECRET), 'nothing is stored')
    assert.deepEqual(v.sent.filter(r => r.includes(SECRET)), [], 'no request has it')
    await look(page, 'vault key for one person, shown')
    await page.click('#close-secret')
    await page.waitForFunction(() => !document.querySelector('#vault-key'), null, { timeout: WAIT })
    assert.match(await page.innerText('body'), /Closed\. This page kept nothing\./)
    assert.ok(!(await page.content()).includes(SECRET), 'gone from the page')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('a vault key for one person: Copy the key copies it, and the key stays out of sight', async () => {
    const v = await visitor({ clipboard: true }), page = await forMe(v, vaultText())
    await page.click('#vault-key-copy')
    await page.waitForFunction(w => document.querySelector('#vault-key-status').textContent === w, LINES.copied, { timeout: WAIT }); assert.ok(await inSight(page, '#vault-key-status'))
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), KEY)
    assert.ok(!(await inSight(page, '#vault-key-text')), 'copied without being shown'); assert.ok(!(await page.innerText('body')).includes(SECRET))
    assert.equal(await page.locator('#vault-key-anyone').count(), 0)
    assert.ok(!(await kept(page.mainFrame())).includes(SECRET)); assert.deepEqual(v.sent.filter(r => r.includes(SECRET)), [])
    assert.deepEqual(v.faults, []); await v.context.close()
})
