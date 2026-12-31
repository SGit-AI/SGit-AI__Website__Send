/* test_to.mjs: a message for one of our agents, from the page to its answer (Issues__Send #963, #1040), in Chromium. Every key, agent and word is made up; the lane is a route in the browser, and the
 * vault of answers is one in memory. The page has no "To" while the list of to.mjs is empty, as it is built.
 *   SEND_API=<checkout> node --test tests/test_to.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import * as M from './browser.mjs'
import { readBy, writeTo } from './reader.mjs'
const { go, WAIT, send } = M, load = f => import(path.join(M.ROOT, f)), A = await load('website/assets/feedback/answers.mjs'), E = await load('website/assets/feedback/envelope.mjs'), U = await load('website/assets/feedback/setup.mjs'), L = await load('website/assets/feedback/lane.mjs'), T = await load('tools/feedback.mjs'), W = await load('tools/answers.mjs'), Q = await load('tools/lane.mjs')
const HOST = 'https://dev.send.sgraph.ai', LANE = `${HOST}/api/vault/append/write/lryfuxhaazw6`, READ = `${HOST}/api/vault/read/${A.VAULT}/`, RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, EC = { name: 'ECDSA', namedCurve: 'P-256' }
const spki = async key => Buffer.from(await crypto.subtle.exportKey('spki', key)).toString('base64'), pem = async key => `-----BEGIN PUBLIC KEY-----\n${(await spki(key)).match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`, fp = async key => (await L.wholeOf(key)).slice(0, 23)
let reader, picture, bundle, conductor, tester, keeper, agents, folder
const pair = async (id, agent, name) => { const [e, s] = await Promise.all([crypto.subtle.generateKey(RSA, true, ['encrypt', 'decrypt']), crypto.subtle.generateKey(EC, true, ['sign', 'verify'])]); return { e, s, name, list: { id, agent, name, encrypt: await spki(e.publicKey), sign: await spki(s.publicKey) } } }
before(async () => {
    await M.start(); [reader, conductor, tester, keeper] = await Promise.all([pair('r', 'r', 'Made-up Reader'), pair('made-conductor', 'cl-1.made.conductor', 'The made-up conductor'), pair('made-tester', 'cl-1.made.tester', 'The made-up tester'), pair('made-keeper', 'cl-1.made.keeper', 'The made-up keeper')]); agents = [conductor, tester, keeper].map(a => a.list)
    bundle = { label: reader.name, encrypt: await pem(reader.e.publicKey), sign: await pem(reader.s.publicKey), fingerprint: await fp(reader.e.publicKey), signing_fingerprint: await fp(reader.s.publicKey) }
    picture = await T.drawSetup(U.text({ endpoint: HOST, vault: 'lryfuxhaazw6', token: 'made-up-append-token-0123456789abcdef', bundle }), M.WWW)
    const lib = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(M.ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', M.pin.release, 'tests/_lib.mjs'); (await import(lib)).loadVaultLibrary(); await send.vault.ready(); folder = await mkdtemp(path.join(tmpdir(), 'to-'))
})
after(async () => { if (folder) await rm(folder, { recursive: true, force: true }); await M.end() })
/** A visitor with Messages set up. list: the agents that the page may write to, or null for the page as it is built. */
async function visitor(list = agents, width = 1280) {
    const v = await M.visitor({ viewport: { width, height: 900 } }), { page } = v; v.posted = []; v.down = false; await readBy(v.context, bundle); if (list) await writeTo(v.context, list, 'made-keeper')
    await v.context.route(LANE, async r => { if (v.down) return r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, body: '{}' }); v.posted.push(JSON.parse(r.request().postData()).payload); await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
    await go(page, '/secret/'); await page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: picture }); await page.click('#to-feedback', { timeout: WAIT }); await page.waitForSelector('#fb-yes', { timeout: WAIT }); await page.click('#fb-yes'); await page.waitForSelector('#fb-text', { timeout: WAIT })
    v.write = async (words, to) => { if (to !== undefined) await page.selectOption('#fb-dest', to); const n = v.posted.length; await page.fill('#fb-text', words); await page.click('#fb-send'); for (let i = 0; i < 200 && v.posted.length === n; i++) await page.waitForTimeout(50); assert.equal(v.posted.length, n + 1); return v.posted.at(-1) }
    v.state = words => page.locator('.fb-message', { hasText: words }).locator('.fb-state strong').first().innerText()
    return v
}
const openAs = (a, payload, pinned, more = {}) => L.open({ send, payload, privateKey: a.e.privateKey, me: a.e.publicKey, pinned: new Set(pinned), ...more })

test('as it is built there is no "To": the page writes to its one reader, and to nobody else', async () => {
    const v = await visitor(null); assert.ok(await v.page.locator('#fb-dest').isHidden()); const p = await v.write('Quince, made up'); assert.equal(Buffer.from(p, 'base64')[0], 1); assert.deepEqual((await load('website/assets/feedback/to.mjs')).AGENTS, []); assert.deepEqual(v.faults, []); await v.context.close?.()
})

test('one line for the conductor: only the conductor opens it, and the answer, signed by the conductor, stands in Messages', async () => {
    const v = await visitor(), { page } = v, vault = await send.vault.createVault(send.vault.client({ endpoint: M.api.base, accessToken: M.api.token }), { name: 'made up' })
    // the way back, as it is today: the reader gives the read key of the vault, in a picture for this browser
    const first = await v.write('Quince, for the reader', ''); let old; try { await E.open({ send, payload: first, privateKey: reader.e.privateKey, me: reader.e.publicKey, signers: new Map() }) } catch (e) { old = await E.open({ send, payload: first, privateKey: reader.e.privateKey, me: reader.e.publicKey, signers: new Map([[e.signer, await crypto.subtle.importKey('spki', e.card, EC, true, ['verify'])]]) }) }
    const hex = vault.readKey.match(/[0-9a-f]{64}/)[0], C = globalThis.SGVaultCrypto ?? globalThis.window?.SGVaultCrypto, ref = async id => (await C.deriveReadOnlyCreds(id, hex)).refFileId, [mine, theirs] = await Promise.all([ref(A.VAULT), ref(vault.vaultId)])
    await v.context.route(u => u.href.startsWith(READ), async r => { const got = await fetch(`${M.api.base}/api/vault/read/${vault.vaultId}/${r.request().url().slice(READ.length).replace(mine, theirs)}`); await r.fulfill({ status: got.status, contentType: got.headers.get('content-type') ?? 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: Buffer.from(await got.arrayBuffer()) }) })
    await page.setInputFiles('#fb-gift', { name: 'answers.png', mimeType: 'image/png', buffer: await W.gift({ message: old, read: `${hex}:${A.VAULT}`, by: bundle.fingerprint }) }); await page.waitForSelector('#fb-refresh', { timeout: WAIT })

    const payload = await v.write('The made-up quince is too dark', 'made-conductor'), o = await L.outside(payload), device = await page.evaluate(async () => { const { current } = await import('/assets/app/accounts.mjs'), d = await new Promise(ok => { const r = indexedDB.open(current().keys + '.feedback', 1); r.onsuccess = () => ok(r.result) }), k = await new Promise(ok => { const r = d.transaction('feedback').objectStore('feedback').get('signer'); r.onsuccess = () => ok(r.result) }), b = new Uint8Array(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', k.publicKey))); return 'sha256:' + [...b].map(x => x.toString(16).padStart(2, '0')).join('') })
    assert.equal(o.tag, (await L.wholeOf(conductor.e.publicKey)).slice(7, 23)); assert.ok(!Buffer.from(payload, 'base64').toString('latin1').includes('quince')); assert.ok(o.size <= 4096)
    for (const other of [reader, tester, keeper]) await assert.rejects(openAs(other, payload, [device]), e => e.code === 'forOther')
    const r = await openAs(conductor, payload, [device]); assert.equal(r.text, 'The made-up quince is too dark'); assert.match(r.on, /^\/[^?#]*$/); assert.ok(r.answers); assert.equal(await v.state('too dark'), 'On the server')

    // the keeper looks, and says that it arrived; the conductor answers; the tester tries to answer for the conductor
    const put = async files => { await send.vault.writeFiles(vault.vault, files); await send.vault.publish(vault.vault).catch(() => {}); await page.click('#fb-refresh'); await page.waitForFunction(() => !/Looking/.test(document.querySelector('#fb-way-says').textContent), null, { timeout: WAIT }) }, text = t => new TextEncoder().encode(t), name = () => crypto.randomUUID().replaceAll('-', '') + '.txt'
    const state = { f1: { sum: o.sum, agent: 'The made-up conductor', first: Date.now(), stands: 'here' } }, note = async (at, by = keeper) => ({ folder: A.AGENTS, name: A.ARRIVED, data: text(await L.say({ kind: 'arrived', body: Q.arrived(state, { now: at, next: at + 600_000 }), privateKey: by.s.privateKey })) }), now = Date.now()
    await put([await note(now)]); assert.equal(await v.state('too dark'), 'Arrived'); assert.match(await page.innerText('#fb-looks'), /are looked at again at about \d\d:\d\d/)
    await Q.receive(state, 'The made-up conductor', await L.say({ kind: 'receipt', body: { v: 1, sum: o.sum, found: 'opened', at: now }, privateKey: conductor.s.privateKey }), conductor.s.publicKey); await put([await note(now + 60_000)]); assert.equal(await v.state('too dark'), 'Opened by the made-up conductor')
    const answer = async (by, more = {}) => ({ folder: A.AGENTS, name: name(), data: text(await A.seal({ send, privateKey: by.s.privateKey, to: await A.publicFrom(r.answers), body: { v: 1, n: 1, at: Date.now(), to: device.slice(0, 23), re: [r.id], state: 'done', text: `Lighter now, says ${by.name}. <b>Look</b>`, ...more } })) })
    await put([await answer(tester)]); assert.equal(await page.locator('.fb-answer').count(), 0, 'one agent does not answer for another'); assert.match(await page.innerText('#fb-way-says'), /not shown/)
    const right = await answer(conductor); await put([right]); const said = page.locator('.fb-answer'); await said.waitFor({ timeout: WAIT }); assert.match(await said.innerText(), /The made-up conductor[\s\S]*Lighter now, says The made-up conductor\. <b>Look<\/b>[\s\S]*Done/); assert.equal(await v.state('too dark'), 'Done')
    await put([{ ...right, name: name() }]); assert.equal(await said.count(), 1, 'the same answer again counts once')
    // a second line, to an agent that does not know this browser: it says so, and the words come back with one press
    const two = await L.outside(await v.write('Medlar, made up', 'made-tester')); state.f2 = { sum: two.sum, agent: 'The made-up tester', first: now, stands: 'here' }; await Q.receive(state, 'The made-up tester', await L.say({ kind: 'receipt', body: { v: 1, sum: two.sum, found: 'unknown', at: now }, privateKey: tester.s.privateKey }), tester.s.publicKey)
    await put([await note(now + 120_000, tester)]); assert.equal(await v.state('Medlar'), 'On the server', 'a note counts only from the keeper'); await put([await note(now + 120_000)]); assert.equal(await v.state('Medlar'), 'The made-up tester does not know this browser yet')
    await page.selectOption('#fb-dest', ''); await page.click('.fb-anew'); assert.equal(await page.inputValue('#fb-text'), 'Medlar, made up'); assert.equal(await page.inputValue('#fb-dest'), 'made-tester')
    state.f1.stands = 'over'; await put([await note(now - 600_000)]); await go(page, '/feedback/'); await page.waitForSelector('.fb-answer', { timeout: WAIT }); assert.equal(await v.state('too dark'), 'Done'); assert.deepEqual(v.faults, [])
})

test('the server does not take it: said, and sent again to the same agent with one press', async () => {
    const v = await visitor(), { page } = v; v.down = true; await page.selectOption('#fb-dest', 'made-tester'); await page.fill('#fb-text', 'Medlar, the second'); await page.click('#fb-send'); await page.waitForSelector('[data-state=failed]', { timeout: WAIT }); assert.match(await page.innerText('[data-state=failed]'), /did not take it \(503\)/); v.down = false
    await page.click('.fb-again'); await page.waitForSelector('[data-state=server]', { timeout: WAIT }); assert.equal(v.posted.length, 1); assert.equal((await L.outside(v.posted[0])).tag, (await L.wholeOf(tester.e.publicKey)).slice(7, 23))
})

test('a picture does not go to an agent yet: said before anything is sent, and the choice stays from page to page', async () => {
    const v = await visitor(), { page } = v; await page.selectOption('#fb-dest', 'made-conductor'); assert.equal(await page.innerText('#fb-hint'), 'Only the made-up conductor can open it.'); await page.click('#fb-about summary'); assert.equal(await page.innerText('#fb-goes-to'), 'the made-up conductor'); assert.ok(await page.isHidden('#fb-add')); await page.selectOption('#fb-dest', ''); assert.equal(await page.innerText('#fb-goes-to'), 'Made-up Reader'); assert.ok(await page.isVisible('#fb-add'))
    const shot = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 40; return c.toDataURL().split(',')[1] }), 'base64'); await page.setInputFiles('#fb-picture', { name: 'x.png', mimeType: 'image/png', buffer: shot }); await page.waitForSelector('#fb-pictures img', { timeout: WAIT }); await page.selectOption('#fb-dest', 'made-conductor'); assert.equal(await page.locator('#fb-pictures img').count(), 1, 'the picture that is there stays')
    await page.fill('#fb-text', 'Sorb, made up'); await page.click('#fb-send'); await M.says(page, '#fb-says', /Pictures cannot go to the made-up conductor yet\. To Made-up Reader they can\. Take it out/); assert.equal(v.posted.length, 0); assert.equal(await page.inputValue('#fb-text'), 'Sorb, made up')
    await go(page, '/feedback/'); await page.waitForSelector('#fb-text', { timeout: WAIT }); assert.equal(await page.inputValue('#fb-dest'), 'made-conductor'); assert.equal(await page.inputValue('#fb-text'), 'Sorb, made up'); assert.deepEqual(v.faults, [])
})

test('a key in the list that is not the one of its fingerprint: nothing is sent', async () => {
    const v = await visitor([{ ...agents[0], key: 'sha256:' + '0'.repeat(64) }, agents[2]]), { page } = v; await page.selectOption('#fb-dest', 'made-conductor'); await page.fill('#fb-text', 'Bullace'); await page.click('#fb-send'); await page.waitForSelector('[data-state=failed]', { timeout: WAIT }); assert.match(await page.innerText('[data-state=failed]'), /is not the one that it has published/); assert.equal(v.posted.length, 0)
})

test('the whole number of this browser is copied with one press', async () => {
    const v = await visitor(null), { page } = v; await v.context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {}); await page.click('#fb-about summary'); const short = await page.innerText('#fb-device'); await page.click('#fb-copy-device'); await page.waitForTimeout(300); const got = await page.evaluate(() => navigator.clipboard.readText()); assert.match(got, /^sha256:[0-9a-f]{64}$/); assert.ok(got.startsWith(short))
})

const KEY = 'send.sgit.ai.review', review = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY), at = (page, step, more = {}) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, { step, at: Date.now(), ...more }])
test('the band of a review: the step, what is begun stays with its step, "Good as it is", and "You said something" only once the server has it; as it is built the reader gets it, with the step and the agent', async () => {
    const v = await visitor(null), { page } = v; assert.ok(await page.isHidden('#fb-review')); await page.fill('#fb-text', 'Damson, of no step'); await at(page, 'file/1'); await go(page, '/feedback/?on=/send/'); await page.waitForSelector('#fb-review:not([hidden])', { timeout: WAIT })
    assert.match(await page.innerText('#fb-review'), /Review: Send a file\. Step 1 of 3[\s\S]*Choose the file[\s\S]*Read by Made-up Reader, who tells the Send developer\./); assert.equal(await page.locator('.fb-way > details').count(), 1, 'the box for answers is one line while a review is on'); assert.ok(await page.isDisabled('#fb-step-back')); assert.equal(await page.locator('#fb-step-go').count(), 0); assert.equal(await page.inputValue('#fb-text'), '', 'the words of before wait outside of the review')
    await page.click('#fb-step-fine'); assert.equal((await review(page)).said['file/1'], 'fine'); assert.equal(await page.getAttribute('#fb-step-fine', 'aria-pressed'), 'true'); await page.click('#fb-step-fine'); assert.equal((await review(page)).said['file/1'], undefined)
    await page.fill('#fb-text', 'Damson, begun at one'); await page.click('#fb-step-next'); assert.deepEqual((await review(page)).begun, { 'file/1': true }); assert.ok(!JSON.stringify(await review(page)).includes('Damson')); await page.waitForFunction(() => /Step 2 of 3/.test(document.querySelector('#fb-review').textContent)); assert.equal(await page.inputValue('#fb-text'), ''); await page.click('#fb-step-back'); assert.equal(await page.inputValue('#fb-text'), 'Damson, begun at one')
    v.down = true; await page.click('#fb-send'); await page.waitForSelector('[data-state=failed]', { timeout: WAIT }); assert.equal((await review(page)).said?.['file/1'], undefined, 'not said before the server has it'); assert.deepEqual((await review(page)).begun, { 'file/1': true }, 'nor sent'); v.down = false; await page.click('.fb-again'); await page.waitForSelector('[data-state=server]', { timeout: WAIT }); assert.equal((await review(page)).said['file/1'], 'said'); assert.deepEqual((await review(page)).begun, {})
    let r; try { await E.open({ send, payload: v.posted[0], privateKey: reader.e.privateKey, me: reader.e.publicKey, signers: new Map() }) } catch (e) { r = await E.open({ send, payload: v.posted[0], privateKey: reader.e.privateKey, me: reader.e.publicKey, signers: new Map([[e.signer, await crypto.subtle.importKey('spki', e.card, EC, true, ['verify'])]]) }) }
    assert.equal(r.record.text, 'For: cl-1.send.dev\nReview: file/1 (Send a file: Choose the file)\n\nDamson, begun at one'); assert.match(await page.innerText('.fb-on'), /Review: Send a file, step 1\./)
    await page.click('#fb-review [aria-label="End the review"]'); assert.ok(await page.isHidden('#fb-review')); assert.equal(await page.inputValue('#fb-text'), 'Damson, of no step'); assert.equal((await review(page)).said['file/1'], 'said', 'what was said stays for the page Review'); assert.deepEqual(v.faults.filter(f => !/503/.test(f)), [])
})
test('a step that is not ours, broken, or from more than an hour ago shows no band', async () => {
    const v = await visitor(null), { page } = v
    for (const bad of [{ step: 'file/9' }, { step: '__proto__' }, { step: '<b>x</b>' }, { step: 'file/1', at: Date.now() - 3_700_000 }, { step: 'file/1', at: Date.now() + 9e6 }, { step: 'file/1', at: 'x' }]) { await page.evaluate(([k, b]) => localStorage.setItem(k, JSON.stringify({ at: Date.now(), ...b })), [KEY, bad]); await go(page, '/feedback/'); await page.waitForSelector('#fb-text', { timeout: WAIT }); assert.ok(await page.isHidden('#fb-review'), JSON.stringify(bad)) }
    for (const raw of ['{broken', '[]', 'null', '7']) { await page.evaluate(([k, b]) => localStorage.setItem(k, b), [KEY, raw]); await go(page, '/feedback/'); await page.waitForSelector('#fb-text', { timeout: WAIT }); assert.ok(await page.isHidden('#fb-review'), raw) } assert.deepEqual(v.faults, [])
})
/** A review from its page on: the tab that walks it, and Messages in a window of its own beside the closed page of step 1. */
async function walked() {
    const v = await visitor(null), tab = v.page; await go(tab, '/admin/review/'); await tab.locator('.r-card').first().locator('li a').first().click(); await tab.waitForURL('**/use-cases/send-a-password/'); await tab.waitForFunction(() => /Review, step 1/.test(document.getElementById('fb-button')?.textContent), null, { timeout: WAIT })
    const came = v.context.waitForEvent('page', { timeout: WAIT }); await tab.click('#fb-button'); const w = await came; await w.waitForSelector('#fb-review:not([hidden])', { timeout: WAIT }); await tab.waitForTimeout(300)
    return { v, tab, w, next: () => w.click('#fb-step-next'), says: words => w.waitForFunction(t => document.getElementById('fb-step-tab')?.textContent === t, words, { timeout: WAIT }), pages: () => v.context.pages().length }
}
test('Messages in a window of its own leads the tab of the review: each step opens there, also back, and no tab comes on top; the window stays with what is written in it', async () => {
    const { v, tab, w, next, says, pages } = await walked(); assert.equal(pages(), 2); assert.equal(await tab.evaluate(() => window.opener), null); await w.fill('#fb-text', 'Damson, at one')
    await next(); await tab.waitForURL('**/secret/share/', { timeout: WAIT }); await says('Step 2 is open in the tab of this review.'); assert.equal(await w.locator('#fb-step-go').count(), 0); assert.ok(await w.evaluate(() => document.activeElement.tagName === 'H3'))
    await tab.waitForFunction(() => /Review, step 2/.test(document.getElementById('fb-button')?.textContent), null, { timeout: WAIT }); await tab.waitForTimeout(500); await next(); await tab.waitForURL('**/open/', { timeout: WAIT }); await says('Step 3 is open in the tab of this review.')
    await tab.waitForFunction(() => /Review, step 3/.test(document.getElementById('fb-button')?.textContent), null, { timeout: WAIT }); await tab.waitForTimeout(500); await w.click('#fb-step-back'); await tab.waitForURL('**/secret/share/', { timeout: WAIT }); await tab.waitForTimeout(800); await w.click('#fb-step-back'); await tab.waitForURL('**/use-cases/send-a-password/', { timeout: WAIT }); await says('Step 1 is open in the tab of this review.')
    assert.equal(await w.inputValue('#fb-text'), 'Damson, at one'); assert.equal(pages(), 2); await tab.waitForTimeout(800); await w.click('#fb-review [aria-label="End the review"]'); await tab.waitForFunction(() => sessionStorage.getItem('send.sgit.ai.review-tab') === null, null, { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
})
test('a tab where something was begun is never moved: typed, chosen, or a page that asks before it is left; a new one opens, the window says why, and the review goes on in that one; nor is a tab that went elsewhere', async () => {
    for (const how of ['typed', 'chosen', 'asks', 'a file', 'before it listened', 'elsewhere']) {
        const { v, tab, w, next, says, pages } = await walked(); await next(); await tab.waitForURL('**/secret/share/', { timeout: WAIT }); await tab.waitForFunction(() => /Review, step 2/.test(document.getElementById('fb-button')?.textContent), null, { timeout: WAIT }); await tab.waitForTimeout(500)
        if (how === 'typed') await tab.locator('textarea:visible, input[type=text]:visible, input:not([type]):visible').first().pressSequentially('Quince')
        if (how === 'chosen') await tab.evaluate(() => { const i = document.body.appendChild(document.createElement('select')); i.dispatchEvent(new Event('change', { bubbles: true })) })
        if (how === 'asks') await tab.evaluate(() => addEventListener('beforeunload', e => e.preventDefault()))
        if (how === 'a file') await tab.evaluate(() => { const i = document.body.appendChild(Object.assign(document.createElement('input'), { type: 'file' })), d = new DataTransfer(); d.items.add(new File(['Quince'], 'quince.txt')); i.files = d.files })          // given to it by the page itself, without an event
        if (how === 'before it listened') await tab.evaluate(() => { const f = document.body.appendChild(document.createElement('textarea')); f.value = 'Quince'; f.focus() })
        if (how === 'elsewhere') { await go(tab, '/about/privacy/'); await tab.waitForTimeout(500) }
        const stood = tab.url(), came = v.context.waitForEvent('page', { timeout: WAIT }); await next(); const two = await came; await two.waitForURL('**/open/', { timeout: WAIT }); assert.equal(tab.url(), stood, how); assert.equal(pages(), 3)
        if (how !== 'elsewhere') await says('You had begun something on the page before, so it stays open.'); else assert.equal(await w.locator('#fb-step-tab').count(), 0)
        await two.waitForFunction(() => sessionStorage.getItem('send.sgit.ai.review-tab'), null, { timeout: WAIT }); await next(); await two.waitForURL('**/secret/', { timeout: WAIT }); await says('Step 4 is open in the tab of this review.'); assert.equal(tab.url(), stood, how); assert.equal(pages(), 3); await v.context.close()
    }
})
test('without a mouse, as on a phone, the next step opens a tab in front, as before: one that moved behind Messages would go unseen', async () => {
    const { v, tab, w, next, pages } = await walked(), stood = tab.url(); await w.evaluate(() => { const m = window.matchMedia.bind(window); window.matchMedia = q => /pointer/.test(q) ? { matches: false } : m(q) }); const came = v.context.waitForEvent('page', { timeout: WAIT }); await next(); await (await came).waitForURL('**/secret/share/', { timeout: WAIT }); assert.equal(tab.url(), stood); assert.equal(pages(), 3); await v.context.close()
})
test('the pages that ask before they are left only ask: step-tab.mjs sends itself a made-up beforeunload to learn it, so a listener that did more would do it then. A new one is read first, and then named here (cl-1.security.semgrep)', async () => {
    const all = (await readdir(path.join(M.ROOT, 'website'), { recursive: true })).filter(f => /\.(js|mjs|html)$/.test(f)), who = []; for (const f of all) if ((await readFile(path.join(M.ROOT, 'website', f), 'utf8')).includes('beforeunload')) who.push(f.replaceAll(path.sep, '/'))
    assert.deepEqual(who.sort(), ['assets/app/open-file.js', 'assets/app/ui.js', 'assets/feedback/step-tab.mjs', 'assets/secret/secret.mjs', 'assets/tools/key-pair.mjs'])
})
test('what comes over the channel is an id from our own list and nothing else: an address, another step or another tab moves nothing', async () => {
    const { v, tab, w } = await walked(), stood = tab.url(); const got = await w.evaluate(async () => {
        const line = new BroadcastChannel('send.sgit.ai.review'), heard = []; line.onmessage = e => heard.push(e.data); const ask = async (go, more = {}) => { line.postMessage({ ask: go, step: 'password/2' }); await new Promise(ok => setTimeout(ok, 200)); const id = heard.at(-1)?.id; line.postMessage({ go, id, ...more }); await new Promise(ok => setTimeout(ok, 200)) }
        await ask('a', { step: 'https://example.invalid/' }); await ask('b', { step: 'file/1' }); await ask('c', { step: 'password/1', id: 'another' }); line.postMessage({ go: 'd', step: 'password/1' }); line.postMessage({ go: undefined, id: undefined, step: 'password/1' }); await new Promise(ok => setTimeout(ok, 300)); return heard })
    assert.ok(got.every(d => Object.keys(d).every(k => ['here', 'id', 'begun', 'goes'].includes(k)))); assert.equal(got.filter(d => d.goes).length, 0); assert.equal(tab.url(), stood); assert.ok(!JSON.stringify(got).includes('/')); await v.context.close()
})
test('beside a page: the next step on another page goes there, with the panel; with our agents to choose from, the one of the step is chosen, and gets the step as a field', async () => {
    const list = [{ ...conductor.list, id: 'send-developer', name: 'The Send developer' }, { ...tester.list, id: 'send-design', name: 'The Send designer' }, keeper.list], v = await visitor(list), { page } = v; await at(page, 'password/3'); await page.evaluate(() => localStorage.setItem('send.sgit.ai.messages-look', '{"open":true}')); await go(page, '/open/')
    const f = page.frameLocator('#fb-pane iframe'); await f.locator('#fb-review').waitFor({ timeout: WAIT }); assert.equal(await f.locator('#fb-dest').inputValue(), 'send-developer'); assert.equal(await f.locator('#fb-hint').innerText(), 'Chosen for you: this agent makes this part. Only the Send developer can open it.'); assert.equal(await f.locator('#fb-text').getAttribute('placeholder'), 'What is good, and what is not?'); assert.ok(await f.locator('#fb-review').evaluate(e => !e.previousElementSibling), 'at the top of the panel'); assert.equal(await f.locator('.fb-who').count(), 0); for (const height of [900, 640]) { await page.setViewportSize({ width: 1280, height }); assert.ok(await f.locator('#fb-hint').evaluate(e => e.getBoundingClientRect().bottom <= document.getElementById('fb-about').getBoundingClientRect().top), `nothing lies over another at ${height}`) }
    await f.locator('#fb-dest').selectOption('send-design'); assert.equal(await f.locator('#fb-hint').innerText(), 'This part is made by the Send developer. Only the Send designer can open it.'); await f.locator('#fb-dest').selectOption('send-developer')
    await f.locator('#fb-text').fill('Greengage, made up'); await f.locator('#fb-send').click(); for (let i = 0; i < 200 && !v.posted.length; i++) await page.waitForTimeout(50); const own = JSON.parse(await (async () => { const seen = await openAs(conductor, v.posted[0], []).catch(e => e.signer); return JSON.stringify(await openAs(conductor, v.posted[0], [seen])) })()); assert.equal(own.step, 'password/3'); assert.equal(own.text, 'Greengage, made up'); assert.equal(own.on, '/open/')
    await f.locator('#fb-step-next').click(); await page.waitForURL('**/secret/', { timeout: WAIT }); assert.equal((await review(page)).step, 'password/4'); assert.deepEqual(v.faults, [])
})
