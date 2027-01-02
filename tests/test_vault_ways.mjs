#!/usr/bin/env node
/* test_vault_ways.mjs: a vault key for one person (Issues__Send #536): sent from /send/ as a vault key, and opened on /open/, where the vault opens in the page or in a new window.
 * The vaults are made up: they are made here, in the API in memory, and are gone with it. That API has the address https://vaults.example.test in these tests, because the kind
 * sgit.vault-key/1 takes an https address only.
 *
 *   node --test tests/test_vault_ways.mjs          See browser.mjs for what it needs; AXE adds the accessibility check */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, start, end, visitor, send, api, go, toOpen, toSend, asSecret, choice, give, look, saved, agents, WAIT } from './browser.mjs'
import { english, pt } from './lang.mjs'

const { seal, toText } = send.secret, HOST = 'https://vaults.example.test', AT = 'send.sgit.ai.vault-to-open', WORDS = 'harbour violet pencil meadow copper drift', FILE = 'plan <b>one</b>.txt'
let full, read, mine
before(async () => {
    await start()
    const v = await visitor({ token: true }), p = v.page; await go(p, '/vaults/'); await p.fill('#new-name', 'Garden'); await p.click('#create'); await p.waitForSelector('#vault-box .link a', { state: 'attached', timeout: WAIT })
    await p.setInputFiles('#add-files', { name: FILE, mimeType: 'text/plain', buffer: Buffer.from('made up') }); await p.click('#add'); await p.waitForFunction(() => document.querySelector('#files')?.textContent.includes('plan'), null, { timeout: WAIT })
    read = new URL(await p.$eval('#vault-box .link a', a => a.href)).hash.slice(1); full = await p.evaluate(() => Object.values(localStorage).map(x => /sgit_private_vault_[^"\\]+/.exec(x)?.[0]).find(Boolean)); assert.ok(read && full); await v.context.close()
    const { publicKey, privateKey } = await send.keys.makeKeyPair(); mine = { publicKey, text: await send.keys.publicKeyText(publicKey), backup: Buffer.from(await send.keys.backupKey({ privateKey, passphrase: WORDS })) }
}, { timeout: WAIT * 2 }); after(end)

/** A vault key that this browser never used has no branch of its own on the server yet, and the vault library asks for it once: the browser writes that 404 in its console, and nothing else may stand there. */
const calm = v => assert.deepEqual(v.faults.filter(f => !/status of 404/.test(f)), []), firstOnly = v => assert.ok(v.missing.length <= 2 && v.missing.every(p => /\/bare\/refs\/ref-pid-/.test(p)), v.missing.join())
/** A visitor whose server is `host`. Each request to HOST goes to the API in memory; the list of them is v.asked536. */
async function guest(options = {}, host = HOST) {
    const v = await visitor({ clipboard: true, ...options }); v.asked536 = []; v.missing = []
    v.context.setDefaultTimeout(WAIT); await v.context.addInitScript(h => { if (location.protocol === 'http:') localStorage.setItem('send.sgit.ai.endpoint', h) }, host)
    await v.context.route(`${HOST}/**`, async r => { const q = r.request(); v.asked536.push(`${q.method()} ${new URL(q.url()).pathname} ${JSON.stringify(q.headers())}`); const response = await r.fetch({ url: q.url().replace(HOST, api.base) }); if (response.status() === 404) v.missing.push(new URL(q.url()).pathname); await r.fulfill({ response }) })
    return v
}
const vaultText = (key, more = {}) => JSON.stringify({ schema: 'sgit.vault-key/1', key, server: HOST, ...more })
const locked = (text, to = mine.publicKey) => seal({ text, template: 'says', opens: 'person', to, endsAt: new Date(Date.now() + 86400000) }).then(toText)
/** Opens it on /open/ with the key of this person, brought back from its backup. */
async function openIt(v, sealed, lang = '') {
    const p = v.page; if (lang) { await go(p, `/open/?lang=${lang}`); await p.waitForLoadState('networkidle') } else await toOpen(p)
    await give(p, 'paste', sealed); await p.waitForSelector('#no-key', { timeout: WAIT }); await p.setInputFiles('#backup-file', { name: 'backup.txt', mimeType: 'text/plain', buffer: mine.backup }); await p.fill('#backup-phrase', WORDS); await p.click('.ask button[type=submit]')
    await p.waitForSelector('#vault-key', { timeout: WAIT }); return p
}
const secretOf = key => key.replace(/^sgit_[a-z]+_[a-z]+_/, '').split(':')[0]
/** The secret part of the key is on no part of the page, in no address, in no storage and in no request. */
async function nowhere(v, p, key) {
    const s = secretOf(key); assert.ok(!(await p.content()).includes(s), 'on the page'); assert.ok(!p.url().includes(s), 'in the address')
    assert.ok(!await p.evaluate(x => (JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).includes(x), s), 'in the storage'); assert.deepEqual(v.sent.filter(r => r.includes(s)), [], 'in a request')
}
const listed = p => p.waitForSelector('#vault-files li', { timeout: WAIT })

for (const [what, key] of [['a vault key', () => full], ['a read key', () => read]]) test(`${what} for one person: the vault opens here after a press, a file is saved, and the key is on no part of the page`, async () => {
    const v = await guest(), p = await openIt(v, await locked(vaultText(key(), { name: 'The garden' })))
    assert.deepEqual(v.asked536, [], 'no server is asked before the press'); await nowhere(v, p, key()); await look(p, `${what}, two ways to open the vault`)
    await p.click('#vault-open-here'); await listed(p)
    assert.match(await p.innerText('#vault-files'), /plan <b>one<\/b>\.txt/, 'the name of a file is text'); assert.equal(await p.locator('#vault-files b').count(), 0)
    assert.equal(await p.evaluate(() => document.activeElement.id), 'vault-here-title'); assert.ok(v.asked536.length && v.asked536.every(r => !/x-sgraph-access-token":"[^"]/.test(r) && !/write-key/.test(r)), 'only read, with no access key'); assert.equal(await p.evaluate(() => localStorage.getItem('send.sgit.ai.clone-branch')), null, 'no name of a branch is written')
    const got = await saved(p, () => p.click('#vault-files button')); assert.equal(got.body.toString(), 'made up'); await nowhere(v, p, key()); await look(p, `${what}, the vault is open here`)
    await p.click('#close-secret'); await p.waitForFunction(() => !document.querySelector('#vault-ways'), null, { timeout: WAIT }); assert.ok(!(await p.innerText('body')).includes('plan <b>'), 'the list goes with Close it')
    calm(v); firstOnly(v); await v.context.close()
})

test('in a new window: /vaults/ shows that vault, the key is in no address, and it stays in no storage of either page', async () => {
    const v = await guest(), p = await openIt(v, await locked(vaultText(full)))
    const [w] = await Promise.all([v.context.waitForEvent('page', { timeout: WAIT }), p.click('#vault-open-window')])
    await w.waitForFunction(() => document.querySelector('#vault-box #files')?.textContent.includes('plan'), null, { timeout: WAIT })
    assert.equal(new URL(w.url()).pathname + new URL(w.url()).hash, '/vaults/'); assert.equal(await w.evaluate(() => window.opener), null)
    for (const q of [p, w]) { assert.equal(await q.evaluate(at => sessionStorage.getItem(at), AT), null); await nowhere(v, q, full) }
    assert.match(await p.innerText('#vault-ways-says'), /only if you say so there/)
    await w.reload(); await w.waitForFunction(() => /No vaults on this device yet/.test(document.querySelector('#vault-list')?.textContent), null, { timeout: WAIT })
    calm(v); firstOnly(v); await v.context.close()
})

test('a browser that opens no window: the page says so, and keeps nothing', async () => {
    const v = await guest(), p = await openIt(v, await locked(vaultText(full))); await p.evaluate(() => { window.open = () => null }); await p.click('#vault-open-window')
    assert.match(await p.innerText('#vault-ways-says'), /did not open a new window/); await nowhere(v, p, full); assert.deepEqual(v.faults, []); await v.context.close()
})

test('a vault on another server: no button, no request to it, only the key and the way to Settings', async () => {
    const v = await guest(), p = await openIt(v, await locked(vaultText(full).replace(HOST, 'https://elsewhere.example.test')))
    assert.ok(await p.isVisible('#vault-elsewhere')); assert.equal(await p.locator('#vault-open-here, #vault-open-window').count(), 0); assert.ok(await p.isVisible('#vault-key-copy'))
    assert.equal(await p.locator('#open-box a[href*="example.test"]').count(), 0, 'the server is no link'); assert.deepEqual(v.sent.filter(r => r.includes('elsewhere')), []); assert.deepEqual(v.faults, []); await v.context.close()
})

test('a key that opens nothing: the page says so, and one can press again', async () => {
    const v = await guest({ lost: true }), wrong = 'madeupnotarealkeyatall00' + ':fakevault04', p = await openIt(v, await locked(vaultText('sgit_private_vault_' + wrong)))
    await p.click('#vault-open-here'); await p.waitForFunction(() => document.querySelector('#vault-ways-says.error, #vault-ways-says .error, #vault-ways-says')?.textContent.length > 25, null, { timeout: WAIT }); await p.waitForFunction(() => !document.querySelector('#vault-open-here').disabled, null, { timeout: WAIT }); assert.equal(await p.locator('#vault-files').count(), 0); await v.context.close()
})

test('a newer version, an unknown field and a kind that nobody knows: the text as it is, with no way to open a vault', async () => {
    for (const text of [vaultText(full).replace('key/1', 'key/2'), vaultText(full, { open: 'https://elsewhere.example.test' }), vaultText(full).replace('sgit.vault-key', 'sgit.door')]) {
        const v = await guest(), p = v.page; await toOpen(p); await give(p, 'paste', await locked(text)); await p.waitForSelector('#no-key', { timeout: WAIT }); await p.setInputFiles('#backup-file', { name: 'backup.txt', mimeType: 'text/plain', buffer: mine.backup }); await p.fill('#backup-phrase', WORDS); await p.click('.ask button[type=submit]')
        await p.waitForSelector('#secret-text', { timeout: WAIT }); assert.equal(await p.locator('#vault-key, #vault-ways').count(), 0); await v.context.close()
    }
})

test('the key of a test agent opened it: everybody has that key, so there is no way to open the vault', async () => {
    const v = await guest(), p = v.page
    await toOpen(p); await give(p, 'paste', await locked(vaultText(full), (await send.keys.readPublicKey(agents[0].publicKey)).publicKey)); await p.locator('#open-as, .ask button').first().click({ timeout: WAIT }); await p.waitForSelector('#vault-key', { timeout: WAIT })
    assert.equal(await p.locator('#vault-ways').count(), 0); assert.ok(await p.isVisible('#vault-key-anyone')); await v.context.close()
})

/** /send/, with this text in the box, for one person. */
async function toOne(v, text, to = mine.text) { const p = v.page; await toSend(p); await asSecret(p); await p.fill('#secret-text', text); if (to) { await choice(p, 'input[name=who][value=person]'); await p.fill('#their-key', to); await p.waitForSelector('#their-print', { timeout: WAIT }) } return p }
const lockedText = async p => { await p.waitForSelector('#result:not(.hidden) #locked-text', { state: 'attached', timeout: WAIT }); return p.inputValue('#locked-text') }

test('sent as a vault key: offered for one person, the picture says so, and it opens as a card with the vault', async () => {
    const v = await guest(), p = await toOne(v, `  ${full}\n`); await p.waitForSelector('#as-vault-key', { state: 'visible', timeout: WAIT }); assert.ok(!await p.isChecked('#as-vault-key'), 'only when the person says so'); assert.ok(!await p.isVisible('#vault-key-server'))
    await p.check('#as-vault-key'); assert.equal(await p.inputValue('#vault-key-server'), HOST); assert.ok(await p.isVisible('#vault-key-reads')); await p.fill('#vault-key-name', 'The <i>garden</i>'); await look(p, 'send it as a vault key')
    await p.waitForFunction(() => /A vault key for you/.test(document.querySelector('#live-card').alt) && document.querySelector('#live-card').dataset.state === 'ready', null, { timeout: WAIT })
    await p.click('#go'); const sealed = await lockedText(p), { bytes } = await p.evaluate(async () => ({ bytes: document.querySelector('#secret-picture').getAttribute('aria-label') ?? '' })); assert.match(bytes, /A vault key for you/); await nowhere(v, p, full); assert.deepEqual(v.faults, [])
    const w = await guest(), q = await openIt(w, sealed); assert.equal(await q.textContent('#vault-key-name'), 'The <i>garden</i>'); assert.equal(await q.textContent('#vault-key-server'), HOST); await q.click('#vault-open-here'); await listed(q)
    await q.click('#vault-key-show'); assert.equal(await q.textContent('#vault-key-text'), full, 'the key as it was, with no space around it'); calm(w); firstOnly(w); await v.context.close(); await w.context.close()
})

for (const remembers of [false, true]) test(`the connection is gone for a moment while the key is put in${remembers ? ', in a browser that never asks again for a module that failed once, as Chromium 153' : ''}: the offer comes by itself when it is back`, async () => {
    const v = await guest({ lost: true }), p = await toOne(v, 'made up'), dead = new Set(); let gone = false
    if (remembers) await v.context.route(u => /\.m?js$/.test(u.pathname), r => { const q = r.request(), at = q.url(), script = q.resourceType() === 'script'; if (script && gone) dead.add(at); return gone || script && dead.has(at) ? r.abort('internetdisconnected') : r.fallback() })          // an import that fails is remembered, a prefetch is not
    gone = true; await v.context.setOffline(true); await p.fill('#secret-text', full); await p.waitForTimeout(300); assert.equal(await p.locator('#as-vault-key').count(), 0)
    gone = false; await v.context.setOffline(false); await p.waitForSelector('#as-vault-key', { state: 'visible', timeout: WAIT }); await v.context.close()
})

test('without the tick it goes as before: the plain key, and the picture says what it always said', async () => {
    const v = await guest(), p = await toOne(v, full); await p.waitForSelector('#as-vault-key', { state: 'visible', timeout: WAIT }); await p.waitForFunction(() => document.querySelector('#live-card').dataset.state === 'ready', null, { timeout: WAIT })
    assert.match(await p.getAttribute('#live-card', 'alt'), /An encrypted message/); await v.context.close()
})

test('never for whoever has the picture, for a test agent, or for a text that is more than a key; and the tick does not come back unseen', async () => {
    const v = await guest(), p = await toOne(v, full, null), gone = async () => { await p.waitForTimeout(400); assert.ok(!await p.locator('#as-vault-key').isVisible()) }; await gone()
    await choice(p, 'input[name=who][value=person]'); await p.fill('#their-key', mine.text); await p.waitForSelector('#as-vault-key', { state: 'visible', timeout: WAIT }); await p.check('#as-vault-key')
    await p.fill('#secret-text', `Here it is: ${full}`); await gone(); await p.fill('#secret-text', full); await p.waitForSelector('#as-vault-key', { state: 'visible', timeout: WAIT }); assert.ok(!await p.isChecked('#as-vault-key'))
    await p.fill('#their-key', agents[0].publicKey); await gone(); assert.deepEqual(v.faults, []); await v.context.close()
})

test('a read key: no word about changing the vault', async () => { const v = await guest(), p = await toOne(v, read); await p.waitForSelector('#as-vault-key', { state: 'visible', timeout: WAIT }); await p.check('#as-vault-key'); assert.ok(!await p.isVisible('#vault-key-reads')); await v.context.close() })

test('in Portuguese, on a phone: no English word, here and on the way out', async () => {
    const phone = { locale: 'pt-PT', viewport: { width: 390, height: 844 } }, v = await guest(phone), p = await openIt(v, await locked(vaultText(full)), 'pt'); await p.click('#vault-open-here'); await listed(p); assert.deepEqual(await english(p, FILE, '/' + FILE, HOST, new URL(HOST).host), []); assert.equal(await p.textContent('#vault-open-window'), pt('Open it in a new window')); await look(p, 'the vault is open here, in Portuguese, 390 px')
    const [w] = await Promise.all([v.context.waitForEvent('page', { timeout: WAIT }), p.click('#vault-open-window')]); await w.waitForURL(/\/pt\/vaults\//, { timeout: WAIT }); await v.context.close()
    const s = await guest(phone), q = await toOne(s, full); await q.waitForSelector('#as-vault-key', { state: 'visible', timeout: WAIT }); await q.check('#as-vault-key'); const left = await english(q, HOST, new URL(HOST).host); assert.deepEqual(left.filter(t => /vault|server|picture says/i.test(t)), []); await look(q, 'send it as a vault key, in Portuguese, 390 px'); await s.context.close()
})

test('in Portuguese, on a phone: a vault on another server is explained with no English word', async () => {
    const v = await guest({ locale: 'pt-PT', viewport: { width: 390, height: 844 } }), p = await openIt(v, await locked(vaultText(full).replace(HOST, 'https://elsewhere.example.test')), 'pt'); await p.waitForSelector('#vault-elsewhere', { timeout: WAIT })
    assert.deepEqual(await english(p, 'https://elsewhere.example.test', 'elsewhere.example.test'), []); assert.ok((await p.textContent('#vault-elsewhere')).startsWith(pt('This vault is on another server than the one that this browser uses, so this page does not open it. Copy the key, or choose the server in') + ' '), 'and the space before the link stays'); await v.context.close()
})

test('the code: no frame, no address with a key, and nothing but the note for the new window is stored', async () => {
    const ways = await readFile(path.join(ROOT, 'website/assets/app/vault-ways.mjs'), 'utf8'), out = await readFile(path.join(ROOT, 'website/assets/app/send-vault-key.mjs'), 'utf8')
    for (const code of [ways, out]) assert.ok(!/iframe|innerHTML|outerHTML|insertAdjacentHTML|localStorage|indexedDB|cookie|location\b|\.href\s*=/.test(code)); assert.equal(ways.match(/sessionStorage\.\w+/g).join(), 'sessionStorage.setItem,sessionStorage.removeItem'); assert.ok(!/sessionStorage|fetch\(/.test(out))
})
