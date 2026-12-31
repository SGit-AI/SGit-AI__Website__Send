/* test_contacts.mjs: the contacts (issue 241), on /contacts/ and on /send/. Every name, secret and key here is made up.
 *
 *   node --test tests/test_contacts.mjs
 *
 * See browser.mjs for what it needs. When that is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { noFault, start, end, visitor, says, picture, agentFile, saved, look, go, toSend, lockSecret, send, agents, origin, api, WAIT, ROOT, WWW, choice, another, asSecret } from './browser.mjs'
import { oldLink } from './old-link.mjs'
import { CODE } from './code.mjs'
import { pt } from './lang.mjs'
import { readBy } from './reader.mjs'
/** A made-up picture that sets up Messages, and the made-up reader that it names (as in test_feedback_page). */
async function setupPicture() {
    const T = await import(path.join(ROOT, 'tools/feedback.mjs')), U = await import(path.join(ROOT, 'website/assets/feedback/setup.mjs'))
    const pem = async k => `-----BEGIN PUBLIC KEY-----\n${Buffer.from(await crypto.subtle.exportKey('spki', k)).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`, fp = async k => 'sha256:' + Buffer.from(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', k))).subarray(0, 8).toString('hex')
    const reader = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']), sign = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const bundle = { label: 'Made-up Reader', encrypt: await pem(reader.publicKey), sign: await pem(sign.publicKey), fingerprint: await fp(reader.publicKey), signing_fingerprint: await fp(sign.publicKey) }
    return { bundle, picture: await T.drawSetup(U.text({ endpoint: 'https://dev.send.sgraph.ai', vault: 'lryfuxhaazw6', token: 'made-up-append-token-0123456789abcdef', bundle }), WWW) }
}

const NAME = 'Maren Tulipfield', [lamp, crumb] = agents, all = JSON.stringify
let maren, second                                                       // two keys that are not of a test agent
const key = async () => { const { publicKey, privateKey } = await send.keys.makeKeyPair(); return { publicKey, print: await send.keys.fingerprint(publicKey), text: await send.keys.publicKeyText(publicKey), pem: await send.keys.publicKeyPem(publicKey), compare: await send.keys.compareText(publicKey), privatePem: await send.keys.privateKeyPem(privateKey), short: await send.keys.privateKeyText(privateKey), privateKey } }
before(async () => { [maren, second] = await Promise.all([key(), key(), start()]) }, { timeout: WAIT })
after(end)

/** Somebody who opens every fold of /contacts/, also those of a contact that is drawn later. What is folded for everybody else has a test of its own below (issue 649). */
const unfold = () => { if (location.pathname !== '/contacts/') return; const all = () => { for (const d of document.querySelectorAll('main details:not([open])')) d.open = true }; new MutationObserver(all).observe(document, { childList: true, subtree: true }) }
/** After Save there is the contact alone (#844): this shows the whole page again, as somebody who goes on with the list. */
const list = async page => { await page.waitForSelector('#saved-all', { timeout: WAIT }); await page.click('#saved-all') }
const open = async v => { if (!v.unfolds) { v.unfolds = true; await v.context.addInitScript(unfold) } await go(v.page, '/contacts/'); await v.page.waitForSelector('#people > *', { timeout: WAIT }) }
/** Adds a contact the way a person does. */
async function add(page, text, name, compared = false) {
    if (await page.isVisible('#not-now')) await page.click('#not-now')          // a key that came before has the page
    await page.fill('#key-text', text); await page.waitForSelector('#new-name', { timeout: WAIT }); await page.fill('#new-name', name)
    await page.click('#keep')
    if (compared) { await says(page, '#list-says', /in your contacts now/); await list(page); await page.locator('.person', { hasText: name }).locator('button:text("We compared it")').click(); await says(page, '#list-says', /Noted/) }
}
const added = async (page, ...a) => { await add(page, ...a); await says(page, '#list-says', a[2] ? /Noted/ : /in your contacts now/); if (!a[2]) await list(page) }
const card = print => `[data-contact="${print}"]`
/** A chosen contact closes the question (Issues__Send #844): "Change" brings the box for a key back. */
const unchoose = async page => { if (await page.isVisible('#to-change')) await page.click('#to-change') }
/** What the browser really keeps. */
const kept = page => page.evaluate(async () => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys'); r.onsuccess = () => ok(r.result); r.onerror = no })
    const got = await new Promise(ok => { const r = db.transaction('contacts').objectStore('contacts').getAll(); r.onsuccess = () => ok(r.result) }); db.close(); return got
})
const clean = v => assert.deepEqual(v.faults, [])
/** The people and agents that the page offers, as the data says it. */
const DATA = path.join(ROOT, 'website/data/people.json'), people = await readFile(DATA, 'utf8').then(t => JSON.parse(t).people, () => []), offered = people.filter(p => p.key), hidden = people.filter(p => !p.key), [conductor] = offered
const offer = p => `[data-ready="${p.fingerprint}"]`

/** Two made-up entries of two other teams: a person with a plain text file, and an agent with a key file. */
const others = () => [{ id: 'otis', name: 'Otis Lanternby', kind: 'person', team: 'Lantern & <b>Sons</b>', line: 'Folds lanterns, and tests them in the rain.', published: { repository: 'made-up-lantern/keys', branch: 'main', path: 'keys/otis.txt', commit: 'a'.repeat(40) }, fingerprint: maren.print, key: maren.text },
    { id: 'relay', name: 'The relay', kind: 'agent', team: 'Paper Boats', agent: 'relay@made-up', line: 'Carries paper boats from one pond to the next.', published: { repository: 'made-up-boats/agents', branch: 'main', path: 'relay.json', commit: 'c'.repeat(40) }, fingerprint: second.print, key: second.text }]
/** The page as it will be when they are in the data. The module is made by the same function that the build uses. */
async function withOthers(v) {
    const list = others(), made = spawnSync('python3', ['-c', 'import sys, json; sys.path.insert(0, sys.argv[1]); import people; print(json.dumps(people.shown(json.load(sys.stdin))))', path.join(ROOT, 'tools')], { input: all({ people: [...people, ...list] }), encoding: 'utf8' }).stdout
    const now = await readFile(path.join(CODE, 'app/people-to-add.js'), 'utf8'), body = `export const PEOPLE = ${made}\n${now.slice(now.indexOf('export const TESTS'))}`
    await v.context.route('**/assets/app/people-to-add.js', r => r.fulfill({ contentType: 'text/javascript', body })); return list
}
/** One contact as the export writes it, and a file with a list of them, given to "Add a team from a file". */
const entry = (k, name) => ({ name, from: 'a pasted key', created: '2026-12-01T00:00:00.000Z', fingerprint: k.print ?? k.fingerprint, key: k.text ?? k.publicKey })
const teamFile = (page, contacts) => page.setInputFiles('#team-file', { name: 'team.json', mimeType: 'application/json', buffer: Buffer.from(all({ kind: 'send.sgit.ai contacts', version: 1, contacts })) })
const inFile = print => `[data-in-file="${print}"]`

describe('contacts', { concurrency: 3 }, () => {
    test('"We compared it" counts only for the card that stood on the page: when a newer one has come in, nothing is noted, and the page shows the newer one (cl-1.send.qa, 31 December 2026)', async () => {
        const v = await visitor(), { page } = v; await open(v); await added(page, maren.text, 'Otis Lanternby')
        const two = await v.context.newPage(), at = page.locator(card(maren.print)), number = () => at.locator('.about-key .compare').innerText(); await go(two, '/contacts/'); await two.waitForSelector('.person', { timeout: WAIT })
        const arrives = () => two.evaluate(async ([print, text]) => { const send = await (await import('/assets/app/api.js')).loadApi(), kc = await import('/assets/secret/key-card.mjs'), { contacts } = await import('/assets/app/keystore.js'); const made = btoa(String.fromCharCode(...await kc.makeCard({ encryptKey: (await send.keys.readPublicKey(text)).publicKey, signing: await kc.makeSigningKey(), name: 'Otis' }))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); await contacts.put({ ...await contacts.get(print), card: made }); return made }, [maren.print, maren.text])
        const kept = () => page.evaluate(async print => { const c = await (await import('/assets/app/keystore.js')).contacts.get(print); return { card: c.card, compared: !!c.compared } }, maren.print)
        await arrives(); await go(page, '/contacts/'); await at.waitFor({ timeout: WAIT }); const was = await number(), newer = await arrives()
        await at.locator('button:text-is("We compared it")').click(); await page.waitForFunction(([at, was]) => { const n = document.querySelector(at + ' .about-key .compare')?.innerText; return n && n !== was }, [card(maren.print), was], { timeout: 10000 }).catch(() => {})
        assert.deepEqual(await kept(), { card: newer, compared: false }, 'the newer card is there, and nobody compared it'); assert.notEqual(await number(), was, 'the page shows the number of the newer card'); assert.ok(await at.locator('button:text-is("We compared it")').isVisible(), 'and asks again')
        await at.locator('button:text-is("We compared it")').click(); await says(page, '#list-says', /Noted/); assert.deepEqual(await kept(), { card: newer, compared: true }, 'now it was the one on the page'); clean(v); await v.context.close()
    })
    test('two tabs with the contacts open: the newer card of somebody, and what was opened from them, stay when the other tab gives them a name or notes that they compared (cl-1.send.qa, 31 December 2026)', async () => {
        const v = await visitor(), { page } = v; await open(v); await added(page, maren.text, 'Otis Lanternby'); await added(page, second.text, 'Petra Millpond')
        const two = await v.context.newPage(), at = k => page.locator(card(k.print)); await go(two, '/contacts/'); await two.waitForSelector('.person', { timeout: WAIT })
        const make = name => two.evaluate(async ([text, name]) => { const send = await (await import('/assets/app/api.js')).loadApi(), kc = await import('/assets/secret/key-card.mjs'); return btoa(String.fromCharCode(...await kc.makeCard({ encryptKey: (await send.keys.readPublicKey(text)).publicKey, signing: await kc.makeSigningKey(), name }))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }, [name === 'Otis' ? maren.text : second.text, name])
        const put = (print, more) => two.evaluate(async ([print, more]) => { const { contacts } = await import('/assets/app/keystore.js'); await contacts.put({ ...await contacts.get(print), ...more }) }, [print, more]), held = print => page.evaluate(async print => { const { card, seen, last } = await (await import('/assets/app/keystore.js')).contacts.get(print); return { card, seen, last } }, print)
        const first = {}; for (const [k, name] of [[maren, 'Otis'], [second, 'Petra']]) await put(k.print, { card: first[name] = await make(name), seen: ['first'], last: 1000 })
        await go(page, '/contacts/'); await at(second).waitFor({ timeout: WAIT })          // this tab knows the first card
        const newer = { otis: { card: await make('Otis'), seen: ['first', 'second'], last: 2000 }, petra: { card: first.Petra, seen: ['first', 'second'], last: 2000 } }; await put(maren.print, newer.otis); await put(second.print, newer.petra)
        await at(maren).locator('button:text-is("Rename")').click(); await at(maren).locator('input.short').fill('Otto Lanternby'); await at(maren).locator('button:text-is("Save the name")').click(); await says(page, '#list-says', /The name is changed/); assert.deepEqual(await held(maren.print), newer.otis, 'after a new name')
        await at(second).locator('button:text-is("We compared it")').click(); await says(page, '#list-says', /Noted/); assert.deepEqual(await held(second.print), newer.petra, 'after they compared'); clean(v); await v.context.close()
    })
    test('two tabs with the contacts open: what one changes about somebody stays when the other changes something else about them (cl-1.send.qa, 31 December 2026)', async () => {
        const v = await visitor(), { page } = v; await open(v); await added(page, maren.text, 'Otis Lanternby'); await added(page, second.text, 'Petra Millpond')
        const two = await v.context.newPage(), at = (p, k) => p.locator(card(k.print)), stored = () => page.evaluate(async () => (await (await import('/assets/app/keystore.js')).contacts.list()).map(c => [c.name, !!c.compared]).sort()); await go(two, '/contacts/'); await at(two, second).waitFor({ timeout: WAIT })
        const rename = async (p, k, name) => { await at(p, k).locator('button:text-is("Rename")').click(); await at(p, k).locator('input.short').fill(name); await at(p, k).locator('button:text-is("Save the name")').click(); await says(p, '#list-says', /The name is changed/) }, compared = async (p, k) => { await at(p, k).locator('button:text-is("We compared it")').click(); await says(p, '#list-says', /Noted/) }
        await rename(page, maren, 'Otto Lanternby'); await compared(two, maren); assert.deepEqual((await stored())[0], ['Otto Lanternby', true], 'the new name stays')
        await compared(page, second); await rename(two, second, 'Petra Weir'); assert.deepEqual((await stored())[1], ['Petra Weir', true], 'that it was compared stays'); clean(v); await v.context.close()
    })
    test('add one from a link, a pasted key, a bundle of sgit and a picture; each has a name, both fingerprints, where it came from, the date, and whether it was compared', async () => {
        const v = await visitor(), { page } = v; await open(v); assert.match(await page.innerText('#people'), /Nobody yet/); assert.ok(await page.isDisabled('#export'))
        await page.fill('#key-text', `${origin}/send/#${maren.text}`); await says(page, '#new-one', new RegExp(`${maren.print}[\\s\\S]*${maren.compare}`))
        await page.click('#keep'); await says(page, '#new-says', /Type a name first/)
        await page.fill('#new-name', ` ${NAME}\u202e  `); await page.keyboard.press('Enter'); await says(page, '#list-says', /Maren Tulipfield is in your contacts now/); await list(page)
        assert.match(await says(page, card(maren.print), /Maren/), new RegExp(`${NAME}\\n[\\s\\S]*${maren.print}[\\s\\S]*${maren.compare}[\\s\\S]*their link to receive, 20\\d\\d-\\d\\d-\\d\\d[\\s\\S]*You have not compared this key with them yet`))
        assert.equal(await page.inputValue('#key-text'), ''); assert.ok(await page.isHidden('#new-one'))
        await added(page, all({ bundle: { v: 1, encrypt: second.pem, fingerprint: second.print } }), 'Otis', true); assert.match(await page.innerText(card(second.print)), /a pasted key[\s\S]*Yes, on 20/); assert.equal(await page.locator(card(second.print) + ' .not-compared').count(), 0)
        await page.setInputFiles('#key-picture', picture(await agentFile('lamp/public-key.png'))); await says(page, '#new-one', new RegExp(`Everybody can read this. Made-up content only[\\s\\S]*${lamp.fingerprint}`)); assert.equal(await page.inputValue('#new-name'), 'Lamp'); await page.click('#keep'); await says(page, '#list-says', /Lamp is in/); await list(page)
        assert.match(await page.innerText(card(lamp.fingerprint)), /Everybody can read this. Made-up content only[\s\S]*a picture/)
        assert.deepEqual((await kept(page)).map(c => [c.name, c.fingerprint, c.publicText, Object.keys(c).sort().join()]).sort(), [['Lamp', lamp.fingerprint, lamp.publicKey], [NAME, maren.print, maren.text], ['Otis', second.print, second.text]].map(c => [...c, 'compared,created,early,fingerprint,from,name,publicText']).sort())
        await add(page, maren.pem, 'Somebody'); await says(page, '#new-says', /You have this key already. It is the key of Maren Tulipfield/)
        await page.click('#not-now'); await page.fill('#key-text', maren.text.slice(0, 400)); await says(page, '#add-says', /damaged or incomplete/); await page.fill('#key-text', 'hello'); await says(page, '#add-says', /no public key/); assert.ok(await page.isHidden('#new-one'))
        await page.reload(); await says(page, '#count', /\(3\)/); clean(v)
    })
    for (const path of ['/contacts/', '/pt/contacts/']) test(path + ' saved contacts come first until the last is removed (#1046)', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
        const order = async populated => {
            const first = populated ? '#list' : '#add', second = populated ? '#add' : '#list'
            const a = page.locator(first), b = page.locator(second)
            assert.ok(await a.evaluate((node, selector) => !!(node.compareDocumentPosition(document.querySelector(selector)) & Node.DOCUMENT_POSITION_FOLLOWING), second))
            assert.ok((await a.boundingBox()).y < (await b.boundingBox()).y)
            assert.equal(await page.isVisible('#jump-add a[href="#add"]'), populated)
            if (populated) {
                assert.equal(await page.innerText('#jump-add a'), await page.innerText('#add'))
                assert.ok((await page.locator('#people').boundingBox()).y < (await b.boundingBox()).y)
            }
        }
        try {
            await go(page, path); await page.waitForSelector('#people > p', { timeout: WAIT })
            await order(false)
            await page.click('#by-text summary'); await add(page, maren.text, NAME); await list(page)
            await order(true)
            await page.reload(); await page.waitForSelector(card(maren.print), { timeout: WAIT })
            await order(true)
            await page.click(card(maren.print) + ' button.danger')
            await page.waitForSelector('#people > p', { timeout: WAIT })
            await order(false)
            clean(v)
        } finally { await v.context.close() }
    })
    test('the page is one job: a place for the picture, a name and one press; the rest is folded, asks nothing, and opens for whoever comes to it (issue 649)', async () => {
        const v = await visitor(), { page } = v; await go(page, '/contacts/'); await says(page, '#people', /Nobody yet/); assert.deepEqual(await page.locator('main details[open]').count(), 0)
        for (const at of ['#key-choose', '#key-paste']) assert.ok(await page.isVisible(at), at); assert.ok(await page.isHidden('#key-text')); assert.doesNotMatch(await page.innerText('#add-form'), /compare/i)
        await page.click('#by-text summary'); await page.fill('#key-text', maren.text); await page.waitForSelector('#new-name', { timeout: WAIT }); assert.doesNotMatch(await page.innerText('#add-form'), /compare|sha256/i, 'no number, and no question about one'); assert.equal(await page.locator('#new-one input').count(), 1, 'a name, and nothing to tick')
        await page.fill('#new-name', NAME); await page.keyboard.press('Enter'); await says(page, '#list-says', /in your contacts now/); await page.keyboard.press('Enter'); await page.waitForTimeout(200); assert.equal(page.url(), origin + '/contacts/', 'a second Enter does not leave the page'); await list(page)
        assert.equal(await page.evaluate(() => document.activeElement.textContent), NAME); assert.doesNotMatch(await page.innerText(card(maren.print)), /compare|sha256/i); await page.click(card(maren.print) + ' summary'); assert.match(await page.innerText(card(maren.print)), new RegExp(`${maren.print}[\\s\\S]*${maren.compare}[\\s\\S]*You have not compared`))
        await page.reload(); await says(page, '#count', /\(1\)/); assert.equal(await page.locator('main details[open]').count(), 0, 'whoever has contacts sees them first')
        for (const id of ['ready', 'team', 'file', 'compare', 'be-here']) { await page.goto('about:blank'); await go(page, `/contacts/#${id}`); await page.waitForFunction(i => document.getElementById(i)?.open, id, { timeout: WAIT }) } clean(v)
    })
    test('one number for one card (Issues__Send #833): the number that Rui is asked to compare stands on the page Keys of Ana, letter for letter, also for a contact kept before', async () => {
        const a = await visitor(), b = await visitor(), ana = a.page, rui = b.page
        await go(ana, '/login/'); await ana.click('#start'); await ana.waitForSelector('#mine', { timeout: WAIT }); await go(ana, '/keys/'); await ana.waitForSelector('#named-picture img', { timeout: WAIT })
        const html = await ana.evaluate(() => { const d = new DataTransfer(); document.querySelector('#named-picture img').dispatchEvent(new DragEvent('dragstart', { dataTransfer: d, bubbles: true, cancelable: true })); return d.getData('text/html') })
        const onKeys = async () => { await go(ana, '/keys/'); await ana.waitForSelector('#my-key .compare', { state: 'attached', timeout: WAIT }); return (await ana.locator('#my-key .compare').first().textContent()).trim() }
        await go(rui, '/contacts/'); await rui.waitForSelector('#people > *', { timeout: WAIT })
        await rui.evaluate(html => { const d = new DataTransfer(); d.setData('text/html', html); document.querySelector('#key-drop').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) }, html)
        await rui.waitForFunction(() => document.querySelector('#new-name')?.value, null, { timeout: WAIT }); await rui.click('#keep'); await list(rui); await rui.waitForSelector('.person .compare', { state: 'attached', timeout: WAIT })
        const asked = (await rui.locator('.person .compare').first().textContent()).trim(); assert.match(asked, /^([0-9a-f]{4} ){7}[0-9a-f]{4}$/, '128 bits'); assert.equal(await onKeys(), asked, 'the same number on both sides')
        await rui.reload(); await rui.waitForSelector('.person .compare', { state: 'attached', timeout: WAIT }); assert.equal((await rui.locator('.person .compare').first().textContent()).trim(), asked, 'and after a reload, for the contact that is kept')
        a.context.close(); b.context.close()
    })
    test('one number for one card, at the moment the key is made (Issues__Send #833, #210): Keys says at once what the other person sees on Open and on Contacts, before and after it is kept; and Ask for a secret, whose picture is the key alone, says the number of the key', async () => {
        const NUMBER = '([0-9a-f]{4} ){7}[0-9a-f]{4}', numberIn = async (p, at) => { await p.waitForFunction(([at, n]) => new RegExp(n).test(document.querySelector(at)?.textContent ?? ''), [at, NUMBER], { timeout: WAIT }); return (await p.locator(at).first().textContent()).match(new RegExp(NUMBER))[0] }
        const picture = async (p, at) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: WAIT }), p.locator(at).first().click()]); const { readFile } = await import('node:fs/promises'); return { name: 'key.png', mimeType: 'image/png', buffer: await readFile(await d.path()) } }
        const a = await visitor(), ana = a.page; await go(ana, '/login/'); await ana.click('#start'); await ana.waitForSelector('#mine', { timeout: WAIT })
        await go(ana, '/keys/'); await ana.waitForSelector('#save-card', { timeout: WAIT }); const said = await numberIn(ana, '#my-key .compare'), card = await picture(ana, '#save-card')          // with no reload: the page as it stands when somebody reads it out
        const b = await visitor(), rui = b.page; await go(rui, '/open/'); await rui.setInputFiles('#open-picture', card); assert.equal(await numberIn(rui, 'main'), said, 'on Open')
        const c = await visitor(), eva = c.page; await go(eva, '/contacts/'); await eva.setInputFiles('#key-picture', card); assert.equal(await numberIn(eva, '#new-key .compare'), said, 'on Contacts, before it is kept'); await eva.click('#keep'); assert.equal(await numberIn(eva, '.person .compare'), said, 'and after')
        await go(ana, '/use-cases/ask-for-a-secret/'); const asked = await numberIn(ana, '#my-key .compare, .my-key .compare'), key = await picture(ana, '.my-key button:text-is("Save the picture")'); assert.equal(await ana.locator('#swapped-compare').count(), 0, 'it speaks of the card, and this picture is none')
        const d = await visitor(), max = d.page; await go(max, '/contacts/'); await max.setInputFiles('#key-picture', key); assert.equal(await numberIn(max, '#new-key .compare'), asked, 'the key alone has its own number, the same on both sides')
        for (const v of [a, b, c, d]) { assert.deepEqual(v.faults, []); await v.context.close() }
    })
    test('pasted anywhere on the page, or dropped beside the box: a picture and a key are read, and text for a box goes into that box (issue 649)', async () => {
        const v = await visitor(), { page } = v, png = Buffer.from(await agentFile('lamp/public-key.png')).toString('base64'); await go(page, '/contacts/'); await says(page, '#people', /Nobody yet/)
        const give = (kind, at, what) => page.evaluate(([kind, at, { file, html, text }]) => { const d = new DataTransfer(); if (file) d.items.add(new File([Uint8Array.from(atob(file), c => c.charCodeAt(0))], 'k.png', { type: 'image/png' })); if (html) d.setData('text/html', html); if (text) d.setData('text/plain', text); const more = { bubbles: true, cancelable: true }, e = kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: d, ...more }) : new DragEvent('drop', { dataTransfer: d, ...more }); document.querySelector(at).dispatchEvent(e); return e.defaultPrevented }, [kind, at, what])
        const html = `<img src="data:image/png;base64,${png}">`, lampRead = async how => { await page.waitForFunction(() => document.querySelector('#new-name')?.value === 'Lamp', null, { timeout: WAIT }).catch(() => assert.fail(how)); await page.click('#not-now'); await page.waitForSelector('#new-one', { state: 'hidden' }) }
        for (const [kind, at] of [['paste', 'body'], ['drop', 'h1'], ['drop', '#key-drop']]) for (const what of [{ file: png }, { html }]) { assert.equal(await give(kind, at, what), true); await lampRead(`${kind} ${at} ${Object.keys(what)}`) }
        assert.equal(await give('paste', 'body', { text: maren.text }), true); await page.waitForSelector('#new-name', { timeout: WAIT }); assert.equal(await give('paste', '#new-name', { text: 'Maren' }), false, 'the browser puts it into the box'); assert.ok(await page.isVisible('#new-name'))
        await give('paste', 'body', { html: '<img src="https://elsewhere.example/k.png">', text: '' }); await says(page, '#add-says', /address of the picture/); assert.ok(!v.sent.some(s => /elsewhere/.test(s)))
        await give('paste', 'body', { file: Buffer.from('not a picture').toString('base64') }); await says(page, '#add-says', /We cannot look|could not|found no key in this picture/)
    })
    test('a contact that was not compared has one quiet line: it asks nothing, a press opens the number, and it goes when they compared (issue 649)', async () => {
        for (const lang of ['', '/pt']) { const v = await visitor({ viewport: { width: 320, height: 700 } }), { page } = v, line = page.locator('.quiet-line'); await go(page, lang + '/contacts/'); await page.waitForSelector('#people > *', { timeout: WAIT }); await page.click('#by-text summary'); await page.fill('#key-text', maren.text); await page.fill('#new-name', NAME, { timeout: WAIT }); await page.click('#keep'); await list(page); await line.waitFor({ timeout: WAIT })
            assert.equal(await line.innerText(), lang ? pt("Sending something important? Check on a call that it's really their key.") : "Sending something important? Check on a call that it's really their key."); assert.equal(await page.locator(card(maren.print) + ' input').count(), 0); assert.ok(await page.isHidden(card(maren.print) + ' .compare'))
            await page.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'double text'); await page.evaluate(() => { document.documentElement.style.fontSize = '' })
            await line.focus(); await page.keyboard.press('Enter'); assert.ok(await page.isVisible(card(maren.print) + ' .compare')); assert.equal(await page.evaluate(() => document.activeElement.textContent), maren.compare)
            await page.locator(card(maren.print) + ' .about-key button').click(); await line.waitFor({ state: 'detached', timeout: WAIT }); await page.reload(); await page.waitForSelector(card(maren.print), { timeout: WAIT }); assert.equal(await line.count(), 0); clean(v) }
    })
    test('a private key is refused, as text, as a link and as a picture, and nothing of it is kept', async () => {
        const v = await visitor(), { page } = v; await open(v)
        for (const x of [maren.short, maren.privatePem, `${origin}/send/#${maren.short}`]) { await page.fill('#key-text', ''); await page.fill('#key-text', x); await says(page, '#add-says', /That was a private key[\s\S]*kept nothing/); assert.equal(await page.inputValue('#key-text'), ''); assert.ok(await page.isHidden('#new-one')) }
        await page.fill('#key-text', 'x'); await page.setInputFiles('#key-picture', picture(await agentFile('crumb/private-key.png'))); await says(page, '#add-says', /That was a private key/)
        await toSend(page); await choice(page, 'input[name=who][value=person]'); await page.setInputFiles('#their-picture', picture(await agentFile('crumb/private-key.png'))); await says(page, '#their-key-says', /picture of a private key[\s\S]*kept nothing/); assert.equal(await page.inputValue('#their-key'), '')
        await page.setInputFiles('#file', picture(await agentFile('crumb/private-key.png'))); await says(page, '#picture', /PRIVATE key. We did not keep it/); assert.ok(!(await page.innerText('#picture')).includes('as a file'))
        await open(v); assert.deepEqual(await kept(page), []); const everywhere = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.documentElement.outerHTML + location.href)
        for (const h of [maren.short.slice(8, 60), crumb.privateKey.slice(8, 60), maren.privatePem.slice(40, 90)]) for (const where of [everywhere, v.sent.join(), v.said.join()]) assert.ok(!where.includes(h)); clean(v)
    })
    test('after Save the count and the list change together: never "(1)" over "Nobody yet." (Issues__Send #844, fault 2)', async () => {
        const v = await visitor(), { page } = v
        await v.context.addInitScript(() => { window.__both = 0; addEventListener('DOMContentLoaded', () => new MutationObserver(() => { if (/\(\d+\)/.test(document.querySelector('#count')?.textContent ?? '') && /Nobody yet/.test(document.querySelector('#people')?.textContent ?? '')) window.__both++ }).observe(document.body, { childList: true, subtree: true, characterData: true })) })
        await open(v); await says(page, '#people', /Nobody yet/); await added(page, maren.text, NAME); await page.waitForSelector(card(maren.print), { timeout: WAIT })
        assert.equal(await page.evaluate(() => window.__both), 0, 'a moment with the count of one and the list of none'); clean(v)
    })
    test('from their key to the message, one thing at a time, as it was approved (Issues__Send #844): the key takes the page, then the contact with one large button, then who gets it, and at the end their name; "Not now" keeps nothing; axe', async () => {
        for (const width of [1280, 390]) {
            const v = await visitor({ viewport: { width, height: 844 } }), { page } = v, seen = () => page.evaluate(() => [...document.querySelector('main').children].filter(e => e.checkVisibility()).map(e => e.id || e.tagName)); await go(page, '/contacts/'); await page.waitForSelector('#people > *', { timeout: WAIT })
            const give = async () => { await page.evaluate(() => { document.querySelector('#by-text').open = true }); await page.fill('#key-text', maren.text); await page.waitForSelector('#new-name', { timeout: WAIT }) }
            await give(); assert.deepEqual(await seen(), ['add-form'], 'nothing else asks'); assert.ok(await page.isHidden('#key-text')); assert.ok(await page.isHidden('#key-drop')); assert.equal(await page.locator('h1:visible').count(), 1); assert.equal(await page.evaluate(() => document.activeElement.id), 'new-name'); await noFault(page, `one-key-${width}`)
            await page.click('#not-now'); assert.ok(await page.isVisible('#key-drop')); assert.equal((await kept(page)).length, 0, '"Not now" keeps nothing'); assert.equal(await page.inputValue('#key-text'), '')
            await give(); await page.fill('#new-name', NAME); await page.click('#keep'); await page.waitForSelector('#saved-title', { timeout: WAIT }); assert.deepEqual(await seen(), ['saved']); assert.equal(await page.innerText('#saved-title'), `${NAME} is in your contacts`); assert.match(await page.innerText('#saved-says'), /only for this key\. Compare the number/, 'not compared yet, and the page does not say more than it knows'); assert.equal(await page.evaluate(() => document.activeElement.id), 'saved-title', 'on the name, and not on a button'); await noFault(page, `one-saved-${width}`); await look(page, `one-saved-${width}`)
            await page.click('#saved-number'); assert.ok(await page.locator(card(maren.print) + ' .about-key').evaluate(d => d.open)); assert.ok(await page.isVisible('#key-drop'), 'the whole page again')
            await page.click(card(maren.print) + ' button:text("Send to them")'); await page.waitForSelector('#for-change', { timeout: WAIT }); assert.equal(await page.getAttribute('#to-notice', 'data-letter'), 'M'); for (const s of ['#examples', '#swap-line', '.sg-lead', '#their-key']) assert.ok(await page.isHidden(s), `nothing beside the message: ${s}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await noFault(page, `one-write-${width}`)
            await page.keyboard.type('the made-up code'); await page.waitForSelector('#live-card[data-state=ready]', { timeout: WAIT }); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); if (await page.isVisible('#save-picture')) await page.click('#save-picture'); await page.waitForFunction(n => document.querySelector('#result h2').textContent.endsWith(`in your chat with ${n}`), NAME, { timeout: WAIT }); assert.ok(await page.isHidden('#to-notice')); clean(v); await v.context.close()
        }
    })
    test('a chosen contact closes the question; a message typed into the box for a key, or before Start again, is never lost; and from them to everybody there is a question that names them (Issues__Send #844)', async () => {
        const v = await visitor(), { page } = v, TEXT = 'Hello Maren, the made-up code is 4071.'; await open(v); await added(page, maren.text, NAME)
        await page.click(card(maren.print) + ' button:text("Send to them")'); await page.waitForSelector('#for-change', { timeout: WAIT })
        assert.match(await page.innerText('#to-notice'), new RegExp(`^For ${NAME} \\(not compared\\)\\. Write a message or choose a file\\. Only they can open it\\.`), 'a key never compared says so beside the name (security, #844, #867)'); assert.equal(await page.innerText('#stage-title'), `Write to ${NAME}`)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'start-text', 'one can write at once'); assert.ok(await page.evaluate(() => { const b = document.querySelector('#start-text').getBoundingClientRect(); return scrollY === 0 && b.top > 0 && b.bottom < innerHeight }), 'the box to write in is on the first screen, and the page is at its top (fault 3)')
        for (const s of ['#who-box', '#where-box', '#token-notice', '#go-row']) assert.ok(await page.isHidden(s), `nothing else is asked yet: ${s}`)
        assert.equal(await page.textContent('#to-name'), NAME); for (const s of ['#their-key', '#their-picture-button', '#contact', '#ask-text']) assert.ok(await page.isHidden(s), `no box for a key while a contact is chosen: ${s}`)
        await page.click('#for-change'); await page.waitForSelector('#their-key', { state: 'visible' }); assert.ok(await page.isHidden('#to-notice'), 'the line goes with the person'); assert.ok(await page.isHidden('#to-chosen'))
        await unchoose(page); await page.fill('#their-key', TEXT); await page.waitForSelector('#move-message', { timeout: WAIT }); await page.click('#move-message')
        assert.equal(await page.inputValue('#secret-text'), TEXT, 'the message typed into the box for a key goes to the message'); assert.equal(await page.inputValue('#their-key'), '')
        await unchoose(page); await page.fill('#their-key', TEXT + ' Again.'); await page.selectOption('#contact', maren.print); await page.waitForSelector('#to-chosen:not(.hidden)', { timeout: WAIT })
        assert.equal(await page.inputValue('#secret-text'), TEXT + '\n' + TEXT + ' Again.', 'choosing the contact after it keeps that text too')
        const typed = await page.inputValue('#secret-text')
        await choice(page, 'input[name=who][value=open]'); await page.waitForSelector('#for-whom:not(.hidden)', { timeout: WAIT })
        assert.match(await page.innerText('#for-whom'), new RegExp(`This was for ${NAME} only`)); assert.equal(await page.inputValue('#secret-text'), typed)
        assert.ok(await page.isHidden('#live'), 'no picture for everybody stands there to be dragged away while the question stands')
        await page.click('#go'); assert.ok(await page.isHidden('#result'), 'nothing is made while the question stands'); await page.click('#keep-for'); await page.waitForSelector('#live', { state: 'visible', timeout: WAIT }); await choice(page, 'input[name=who][value=open]'); await page.waitForSelector('#for-whom:not(.hidden)', { timeout: WAIT })
        await page.click('#keep-for'); assert.ok(await page.isChecked('input[name=who][value=person]')); assert.equal(await page.innerText('#to-name'), NAME)
        await page.click('#start-again'); await page.waitForSelector('#kept-text:not(.hidden)', { timeout: WAIT }); await page.click('#kept-back')
        assert.equal(await page.inputValue('#secret-text'), typed, 'after Start again the text comes back'); assert.ok(await page.isChecked('input[name=who][value=person]'))
        await choice(page, 'input[name=who][value=open]'); await page.click('#for-anybody'); assert.ok(await page.isChecked('input[name=who][value=open]')); assert.ok(await page.isHidden('#for-whom')); assert.equal(await page.inputValue('#secret-text'), typed)
        clean(v)
    })
    test('a private key in the box for a key is never moved to the message, also as JSON with spaces, when a contact is chosen at once (Issues__Send #844, security)', async () => {
        const v = await visitor(), { page } = v; await open(v); await added(page, maren.text, NAME)
        await page.click(card(maren.print) + ' button:text("Send to them")'); await page.click('#for-change', { timeout: WAIT })
        const jwk = '{ "kty" : "RSA", "n" : "made up", "e" : "AQAB", "d" : "made up too" }', escaped = JSON.stringify(jwk)
        for (const text of [jwk, escaped, maren.short + ' and some words']) {
            await page.evaluate(([text, print]) => { const box = document.querySelector('#their-key'), pick = document.querySelector('#contact'); box.value = text; box.dispatchEvent(new Event('input', { bubbles: true })); pick.value = print; pick.dispatchEvent(new Event('change', { bubbles: true })) }, [text, maren.print])
            await page.waitForSelector('#to-chosen:not(.hidden)', { timeout: WAIT })
            assert.ok(!(await page.inputValue('#secret-text')).includes('kty') && !(await page.inputValue('#secret-text')).includes('private'), 'nothing of it in the message'); assert.equal(await page.inputValue('#their-key'), '')
            await page.click('#to-change')
        }
        clean(v)
    })
    test('another key for a name that is there is a warning: nothing changes until the person says so', async () => {
        const v = await visitor({ accept: false }), { page } = v; await open(v); v.accept = true; await added(page, maren.text, NAME, true); v.accept = false
        await add(page, second.text, NAME.toUpperCase()); const text = await says(page, '#new-says', /You have another key for Maren Tulipfield already/); for (const w of [maren.print, second.print, /We changed nothing/, /somebody else wants to read what you send/]) assert.match(text, new RegExp(w))
        await page.click('#replace'); assert.match(v.asked, new RegExp(`Old: ${maren.print}\\nNew: ${second.print}`)); assert.deepEqual((await kept(page)).map(c => c.fingerprint), [maren.print], 'no: the old one stays')
        await page.fill('#new-name', 'Maren, new laptop'); await page.click('#keep'); await says(page, '#count', /\(2\)/); await list(page)
        await page.click(card(second.print) + ' button:text("Rename")'); await page.fill(card(second.print) + ' input', NAME); await page.keyboard.press('Enter'); await says(page, card(second.print), /another key for Maren Tulipfield already/); await page.click('button:text("Leave it")')
        v.accept = true; await page.click(card(second.print) + ' button:text("Remove")'); await says(page, '#count', /\(1\)/)
        await add(page, second.text, NAME); await says(page, '#new-says', /another key/); await page.click('#replace'); await says(page, '#list-says', /in your contacts now/); await list(page)
        assert.deepEqual((await kept(page)).map(c => [c.fingerprint, c.compared]), [[second.print, null]], 'and the new one was not compared'); clean(v)
    })
    test('a name that only looks the same is a warning, on every page: both keys are shown, nothing is replaced, and the person can keep both', async () => {
        const v = await visitor(), { page } = v, third = await key(); await open(v); await added(page, maren.text, 'Ana Lopez', true)
        const names = () => kept(page).then(l => l.map(c => c.name).sort())
        for (const name of ['\u0410na Lopez', 'ANA L\u043epez', 'Ana Lop\u0435z', '\uff21na Lopez', 'Ana L0pez']) { await add(page, second.text, name); const t = await says(page, '#new-says', /This name looks like Ana Lopez, who is in your contacts already|You have another key for Ana Lopez already/); for (const w of [maren.print, second.print, /We changed nothing/]) assert.match(t, new RegExp(w)) }
        for (const c of ['\u200b', '\u200c', '\u200d', '\u2060', '\ufeff', '\u00ad', '\u3164', '\u{e0041}', '\ufe0f']) { await add(page, second.text, `An${c}a Lopez`); await says(page, '#new-says', /You have another key for Ana Lopez already/) }
        assert.deepEqual(await names(), ['Ana Lopez']); await add(page, second.text, '\u0410na Lopez'); await says(page, '#new-says', /looks like/); assert.equal(await page.locator('#replace').count(), 0, 'another name is never replaced')
        await page.click('#new-says button:text("Keep both")'); await says(page, '#count', /\(2\)/); assert.match(await page.innerText('#saved .alike'), new RegExp(`This one is ${second.print}[\\s\\S]*${maren.print}`), 'said before anything is written'); await list(page); for (const [a, b] of [[maren, second], [second, maren]]) assert.match(await page.innerText(card(a.print) + ' .alike'), new RegExp(`This one is ${a.print}[\\s\\S]*${b.print}`)); assert.ok((await kept(page)).find(c => c.fingerprint === maren.print).compared, 'the first one is as it was')
        await add(page, third.text, 'Ana Lopez'); await says(page, '#new-says', /You have another key for Ana Lopez already/); await page.click('#new-says button:text("Keep both")'); await says(page, '#count', /\(3\)/); await list(page); assert.deepEqual(await names(), ['Ana Lopez', 'Ana Lopez', '\u0410na Lopez'], 'two real people with one name')
        await toSend(page); await choice(page, 'input[name=who][value=person]'); await page.waitForSelector('#contact-row:not(.hidden)'); const shown = await page.locator('#contact option').allInnerTexts(); for (const k of [maren, second, third]) assert.ok(shown.some(t => t.includes(k.print))); await page.selectOption('#contact', second.print); await says(page, '#their-key-says', /Look twice: you have more than one contact with a name like this/)
        const fourth = await key(); await unchoose(page); await page.fill('#their-key', fourth.text); await says(page, '#their-key-says', new RegExp(fourth.print)); await page.fill('#keep-name', 'An\u0430 Lopez'); await page.click('#keep-button'); await says(page, '#keep-says', /looks like Ana Lopez[\s\S]*We did not keep it/); await page.click('#keep-says button:text("Keep both")'); await says(page, '#their-key-says', /Look twice/); assert.equal((await kept(page)).length, 4); clean(v)
    })
    test('names that need joiners, emoji and marks keep them, and other names give no warning', async () => {
        const v = await visitor(), { page } = v; await open(v); const names = ['\u0645\u06cc\u200c\u0646\u0627', '\u0dc1\u0dca\u200d\u0dbb\u0dd3', '\ud83d\udc69\u200d\ud83d\udc67 Ana', '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}', '\u845b\u{e0100}\u57ce', 'Jos\u00e9']
        await added(page, maren.text, 'Jose'); await added(page, second.text, 'x')
        for (const name of names) { await page.click(card(second.print) + ' button:text("Rename")'); await page.fill(card(second.print) + ' input', name); await page.keyboard.press('Enter'); await page.waitForFunction(([at, n]) => document.querySelector(at + ' h3')?.textContent === n, [card(second.print), name], { timeout: WAIT / 2 }); assert.equal(await page.locator('.alike').count(), 0) }
        await page.click(card(second.print) + ' button:text("Rename")'); await page.fill(card(second.print) + ' input', 'J\u043ese'); await page.keyboard.press('Enter'); await says(page, card(second.print), /looks like Jose[\s\S]*We changed nothing/); await page.click('button:text("Keep both")'); await says(page, '#list-says', /name is changed/); await page.waitForFunction(() => document.querySelectorAll('.alike').length === 2, null, { timeout: WAIT / 2 }); clean(v)      // the words are there from the renames before, so they do not say that this one is done
    })
    test('a file with a name that looks like one that is here: shown with both keys, not added by itself, and one press adds it', async () => {
        const v = await visitor(), { page } = v; await open(v); await added(page, maren.text, 'Ana', true); const body = list => ({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(all({ kind: 'send.sgit.ai contacts', version: 1, contacts: list })) })
        await page.setInputFiles('#import-file', body([{ name: '\u0410na', key: second.text, fingerprint: second.print }])); const t = await says(page, '#file-says', /this name looks like Ana, who is in your contacts already/); for (const k of [maren, second]) assert.ok(t.includes(k.print)); assert.deepEqual((await kept(page)).map(c => c.fingerprint), [maren.print])
        await page.click('#file-says button:text("Keep both")'); await says(page, '#file-says', /you have both now/); const got = await kept(page); assert.equal(got.length, 2); assert.ok(got.find(c => c.fingerprint === maren.print).compared); assert.equal(got.find(c => c.fingerprint === second.print).compared, null)
        const file = await saved(page, () => page.click('#export')), w = await visitor(); await open(w); await w.page.setInputFiles('#import-file', { name: 'c.json', mimeType: 'application/json', buffer: file.body }); await says(w.page, '#file-says', /Brought back 2 contacts/); assert.equal(await w.page.locator('.alike').count(), 2, 'both come back, and each says so'); clean(v); clean(w)
    })
    test('rename, compare and remove; saying no changes nothing', async () => {
        const v = await visitor({ accept: false }), { page } = v; await open(v); await added(page, maren.text, 'Maren')
        await page.click('button:text("We compared it")'); assert.match(v.asked, new RegExp(maren.compare)); await page.click('button:text("Remove")'); assert.match(v.asked, /Remove Maren/); assert.deepEqual((await kept(page)).map(c => c.compared), [null])
        v.accept = true; await page.click('button:text("We compared it")'); await says(page, card(maren.print), /Yes, on 20/)
        await page.click('button:text("Rename")'); await page.fill('.person input', '   '); await page.click('button:text("Save the name")'); await says(page, '.person .field-says', /Type a name first/); await page.fill('.person input', '<b>Marie</b>'); await page.click('button:text("Save the name")'); await says(page, '.person h3', /^<b>Marie<\/b>$/); assert.ok((await kept(page))[0].compared)
        await page.click('button:text("Remove")'); await says(page, '#people', /Nobody yet/); assert.deepEqual(await kept(page), []); clean(v)
    })
    test('all of them as one file, and back in another browser; a file never changes a key that is there', async () => {
        const a = await visitor(), b = await visitor(); await open(a); await added(a.page, maren.text, NAME, true); await added(a.page, lamp.publicKey, 'Lamp')
        const file = await saved(a.page, () => a.page.click('#export')), data = JSON.parse(file.body); assert.match(file.name, /^send\.sgit\.ai-contacts-20\d\d-\d\d-\d\d\.json$/); assert.equal(data.contacts.length, 2); assert.ok(!/privateKey|private\.|compared/.test(file.body))
        const bring = async (page, body) => { await page.setInputFiles('#import-file', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(typeof body === 'string' ? body : all(body)) }) }
        await open(b); await bring(b.page, String(file.body)); await says(b.page, '#file-says', /Brought back 2 contacts[\s\S]*count as not compared/); const sort = x => x.sort((p, q) => p.name.localeCompare(q.name)), was = sort(await kept(a.page)); assert.ok(was.some(c => c.compared)); const plain = ({ early, ...c }) => c, there = sort(await kept(b.page)); assert.deepEqual(there.map(plain), was.map(c => ({ ...plain(c), compared: null })), 'the same, with the dates, and not compared'); assert.ok(there.every(c => typeof c.early === 'number'), 'each kept outside a persona in this browser, now (#843)')
        const other = await visitor(); await open(other); await bring(other.page, { ...data, contacts: data.contacts.map(c => ({ ...c, compared: '2026-12-01T00:00:00.000Z' })) }); await says(other.page, '#file-says', /Brought back 2/); assert.deepEqual((await kept(other.page)).map(c => c.compared), [null, null], 'also when the file claims it')
        await bring(b.page, String(file.body)); await says(b.page, '#file-says', /0 contacts[\s\S]*2 were here already/)
        await bring(b.page, { ...data, contacts: [{ ...data.contacts[1], key: second.text, fingerprint: second.print }, { name: 'Broken', key: maren.text, fingerprint: second.print }, null, { name: 'Cut', key: maren.text.slice(0, 99), fingerprint: maren.print }] })
        await says(b.page, '#file-says', /3 could not be read[\s\S]*Maren Tulipfield: the file has another key than you have. We kept yours/); assert.equal((await kept(b.page)).find(c => c.name === NAME).fingerprint, maren.print)
        for (const [x, want] of [['hello', /not a file of contacts/], [{ kind: 'other' }, /not a file of contacts/], [{ ...data, version: 9 }, /newer version/], [all({ ...data, more: maren.short }), /private key in this file. We kept nothing/]]) { await bring(b.page, x); await says(b.page, '#file-says', want) }
        assert.equal((await kept(b.page)).length, 2); clean(a); clean(b)
    })
    test('a browser that has a key from the version before keeps it, and the contacts come beside it', async () => {
        const v = await visitor(), { page } = v; await page.goto(origin + '/404.html')
        await page.evaluate(async ([pem, print, text]) => {                  // exactly what v0.1.11 made: version 1, with one store
            const db = await new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('mine', { keyPath: 'fingerprint' }); r.onsuccess = () => ok(r.result); r.onerror = no })
            const der = Uint8Array.from(atob(pem.replace(/-----.*?-----|\s/g, '')), c => c.charCodeAt(0)), privateKey = await crypto.subtle.importKey('pkcs8', der, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt'])
            await new Promise(ok => { const t = db.transaction('mine', 'readwrite'); t.objectStore('mine').put({ fingerprint: print, privateKey, publicText: text, created: '2026-12-22T10:00:00.000Z', backup: true }); t.oncomplete = ok }); db.close()
        }, [maren.privatePem, maren.print, maren.text])
        await open(v); await added(page, second.text, 'Otis'); assert.equal(await page.evaluate(async () => (await indexedDB.databases())[0].version), 2)
        await go(page, '/keys/'); await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); assert.equal(await page.textContent('#receive-key'), maren.text)
        const link = `${origin}/open/#${send.secret.toText(await send.secret.seal({ text: 'tulip-ladder-42', opens: 'person', to: maren.publicKey, endsAt: null }))}`
        await go(page, link); await page.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await page.innerText('#secret-text'), 'tulip-ladder-42'); clean(v)
    })
    test('the send page offers the contacts first, says for whom it is encrypted before and after, and when it was not compared', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await choice(page, 'input[name=who][value=person]'); assert.ok(await page.isHidden('#contact-row')); assert.match(await page.innerText('#no-contacts'), /no contacts yet/)
        await unchoose(page); await page.fill('#their-key', maren.text); await says(page, '#their-key-says', /Ask the person to read theirs/); assert.ok(!(await page.innerText('#their-key-says')).includes('not compared'))
        await page.click('#keep-button'); await says(page, '#keep-says', /Type a name first/); await page.fill('#keep-name', NAME); await page.keyboard.press('Enter'); await says(page, '#their-key-says', new RegExp(`${maren.print} of ${NAME}\\. ?You have not compared this key with them yet`)); assert.ok(await page.isHidden('#keep-them')); assert.match((await page.innerText('#their-key-says')).replace(/\s+/g, ' '), new RegExp(`yet\\. Compare this: ${maren.compare} Ask the person`)); assert.equal(await page.inputValue('#contact'), maren.print); assert.ok(await page.isHidden('#result'), 'Enter keeps the contact and does not send')
        await lockSecret(page, 'made up'); assert.match(await page.innerText('#result'), new RegExp(`not compared this key with them yet[\\s\\S]*Only the owner of the key ${maren.print} \\(${NAME}\\) can open it`))
        await another(page); await unchoose(page); await page.fill('#their-key', second.text); await says(page, '#their-key-says', new RegExp(second.print)); assert.equal(await page.inputValue('#contact'), ''); await page.fill('#keep-name', NAME); await page.click('#keep-button'); await says(page, '#keep-says', /another key for Maren Tulipfield already[\s\S]*We did not keep it/)
        await unchoose(page); await page.fill('#their-key', maren.pem); await says(page, '#their-key-says', new RegExp(`of ${NAME}`))                     // a pasted key of a contact is known
        await open(v); await page.click('button:text("We compared it")'); await says(page, '.person', /Yes, on/); await page.click('.person button:text("Send to them")'); await page.waitForSelector('#for-change', { timeout: WAIT }); assert.match(await page.innerText('#to-notice'), new RegExp(`^For ${NAME}\\. `), 'compared: no two words'); await page.locator('#more > summary').press('Enter'); await says(page, '#their-key-says', new RegExp(`of ${NAME}[\\s\\S]*You compared it with them`)); assert.equal(page.url(), origin + '/send/', 'nothing about them is in the address'); assert.ok(await page.isChecked('input[name=who][value=person]')); assert.ok(!(await page.innerText('#their-key-says')).includes('not compared'))
        const link = await lockSecret(page, 'made up'); assert.ok(!(await page.innerText('#result')).includes('not compared')); assert.equal((await send.secret.open(send.secret.fromText(link), { privateKey: maren.privateKey })).text, 'made up')
        await another(page); await unchoose(page); assert.deepEqual(await page.locator('#contact option').allInnerTexts(), ['Choose somebody', NAME]); await page.selectOption('#contact', ''); await asSecret(page); await page.fill('#secret-text', 'x'); await page.click('#go'); await says(page, '#their-key-says', /Give this page the picture with their public key first/)
        await page.reload(); await page.waitForFunction(() => document.querySelector('#ask-text').value, null, { timeout: WAIT }); assert.ok(await page.isChecked('input[name=who][value=open]'), 'only once'); clean(v)
    })
    test('no name and no key of a contact is in any request, in the address, in storage as text or in the console; and /contacts/ can make no request at all', async () => {
        const v = await visitor({ token: true }), { page } = v; await open(v); await added(page, maren.text, NAME); await added(page, second.text, 'Otis Lanternby', true)
        await saved(page, () => page.click('#export')); await page.click('button:text("Rename") >> nth=0'); await page.fill('.person input', 'Maren Quillfeather'); await page.keyboard.press('Enter'); await says(page, '#people', /Quillfeather/)
        v.refuses = /\/version\.json/; assert.equal(await page.evaluate(u => fetch(u).then(() => 'taken', () => 'refused'), origin + '/version.json'), 'refused'); assert.ok(v.faults.length && v.faults.every(f => /connect-src|default-src|Refused to connect|violates/.test(f))); v.faults.length = 0
        await page.click(card(maren.print) + ' button:text("Send to them")'); await page.waitForSelector('#for-change', { timeout: WAIT }); await page.locator('#more > summary').press('Enter'); await says(page, '#their-key-says', /Quillfeather/)
        await page.setInputFiles('#file', { name: 'plan-for-maren.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.click('#go'); const file = await oldLink(page)
        const secret = await lockSecret(page, 'made up') + await page.inputValue('#message') + await page.getAttribute('#secret-picture', 'aria-label')
        assert.ok(v.sent.some(s => s.startsWith('POST ') || s.startsWith('PUT ')), 'the file did go to the server'); assert.ok(v.sent.length > 40)
        const stored = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.cookie), where = { sent: v.sent.join('\n'), said: v.said.join('\n'), stored, links: file + secret, address: page.url() }
        for (const h of [NAME, 'Tulipfield', 'Quillfeather', 'Lanternby', ...[maren, second].flatMap(k => [k.text, k.text.slice(60, 120), k.pem.slice(100, 150), k.compare, k.compare.replace(/ /g, '')])]) for (const [at, text] of Object.entries(where)) for (const form of [h, encodeURIComponent(h), h.replace(/ /g, '+'), Buffer.from(h).toString('base64').replace(/=+$/, '').slice(0, -1), Buffer.from(h).toString('hex')]) assert.ok(!text.includes(form), `"${h.slice(0, 20)}" is in ${at}`)
        for (const k of [maren, second]) assert.ok(!where.sent.includes(k.print.slice(7)), 'and no fingerprint is in a request')
        assert.deepEqual(v.sent.filter(s => /\/contacts\//.test(s.split(' ')[1])).map(s => s.split(' ').slice(0, 2).join(' ')), [`GET ${origin}/contacts/`]); clean(v)
    })
    test('the page offers the agents of the data and the test agents, each with its line, its fingerprint and where its key is; nobody is added without a press', async () => {
        const v = await visitor(), { page } = v; await open(v); assert.ok(offered.length >= 5); const ours = offered.filter(p => p.team === 'Send')
        assert.deepEqual(await page.locator('#ready-ours .card').evaluateAll(l => l.map(c => c.dataset.ready)), ours.map(p => p.fingerprint)); assert.deepEqual(await page.locator('#ready .card').evaluateAll(l => l.map(c => c.dataset.ready)), [...agents, ...ours, ...offered.filter(p => p.team !== 'Send')].map(p => p.fingerprint), 'the test agents come first'); assert.deepEqual(await page.locator('#ready-tests .card').evaluateAll(l => l.map(c => c.dataset.ready)), agents.map(a => a.fingerprint))
        for (const p of offered) { const t = await page.innerText(offer(p)); for (const w of [p.name, p.kind === 'person' ? 'A person' : 'An agent', p.agent ?? '', p.line, p.fingerprint, 'Add to my contacts']) assert.ok(t.includes(w), w); assert.equal(await page.getAttribute(offer(p) + ' a', 'href'), `https://github.com/${p.published.repository}/blob/${p.published.branch}/${p.published.path}`) }
        const all = await page.innerText('#ready'); for (const w of [/For demos and for trying[\s\S]*public on purpose[\s\S]*whoever shows Send can also open what was sent[\s\S]*Everybody can read what you encrypt for them. Made-up content only[\s\S]*Lamp[\s\S]*Team Send: our working agents[\s\S]*Nobody opens by itself what you encrypt for them[\s\S]*stays in its working session/]) assert.match(all, w); assert.ok(!/issue|comment/.test(all), 'nobody is told to bring it to an issue'); assert.ok(ours.length >= 11, `${ours.length}`)
        if (ours.length === offered.length) assert.equal(await page.innerText('#ready-others'), '', 'no other team yet: no title of an empty group')
        const ask = page.locator('main a[href^="https://github.com/SovereignWebsite/Issues__Send/"]'); assert.deepEqual(await ask.evaluateAll(l => l.map(a => a.getAttribute('href'))), ['https://github.com/SovereignWebsite/Issues__Send/issues/new?template=contact.yml']); assert.match(await page.innerText('main'), /Never put a private key in it, and no email address or phone number[\s\S]*We check where the key is published. We do not check who the person is[\s\S]*Do you want to leave/)
        await page.reload(); await page.waitForSelector(offer(conductor)); assert.deepEqual(await kept(page), []); assert.deepEqual(v.sent.filter(s => !s.startsWith('GET ')), []); assert.ok(!v.sent.some(s => /github/.test(s.split(' ')[1].replace('/assets/github.svg', ''))), 'nothing is asked from GitHub'); clean(v)
    })
    test('#950: on the send box, "agents that you can add now" opens in a new tab; back here, the one added is in the list, and what was typed is still there', async () => {
        const v = await visitor(), { page } = v; await v.context.addInitScript(unfold); v.unfolds = true; await toSend(page)
        await page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true })
        const typed = 'a made-up password, typed first'; await page.fill('#secret-text', typed)
        await page.check('input[name=who][value=person]'); await page.waitForSelector('#our-agents:not(.hidden)', { timeout: WAIT }); await page.evaluate(() => document.querySelector('#no-contacts').classList.remove('hidden'))          // hidden while our agents stand there (#963); the way back still has to keep the text
        const link = page.locator('#no-contacts a[href="/contacts/#ready"]'); assert.equal(await link.getAttribute('target'), '_blank'); assert.match(await page.innerText('#no-contacts'), /in a new tab: what you typed stays here/)
        const [tab] = await Promise.all([v.context.waitForEvent('page'), link.click()])
        await tab.waitForSelector(offer(conductor) + ' button', { timeout: WAIT }); await tab.click(offer(conductor) + ' button'); await says(tab, offer(conductor), /In your contacts/)
        await page.bringToFront(); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
        await page.waitForSelector('#contact-row:not(.hidden)', { timeout: WAIT }); assert.equal(await page.locator(`#contact option[value="${conductor.fingerprint}"]`).count(), 1, 'the one added is in the list')
        assert.equal(await page.inputValue('#secret-text'), typed, 'what was typed is still there')
        assert.deepEqual(v.faults, []); await v.context.close()
    })

    test('#963: "One person" in the box that sends offers our agents with no need to add them; one press chooses one, and the secret is for its published key; one already in the contacts stands in the list instead', async () => {
        const ours = people.filter(p => p.team === 'Send' && p.key), v = await visitor(), { page } = v; await toSend(page)
        await page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true })
        await page.check('input[name=who][value=person]'); await page.waitForSelector('#our-agents:not(.hidden)', { timeout: WAIT })
        assert.equal(await page.innerText('#our-agents-label'), 'Write to one of our agents'); assert.equal(await page.evaluate(() => document.querySelector('#our-agents').open), false, 'closed where Messages is not set up (cl-1.send.design)')
        assert.ok(await page.isHidden('#no-contacts'), 'not said twice'); await page.click('#our-agents-label')
        assert.deepEqual(await page.locator('#our-agents-list button').allTextContents(), ours.map(p => p.name.replace(/^The (Send )?(agent for )?/, '').replace(/ agent$/, '').replace(/^./, c => c.toUpperCase())), 'Conductor, Developer ...')
        await page.click(`[data-agent="${conductor.fingerprint}"]`); await page.waitForSelector('#to-chosen:not(.hidden)', { timeout: WAIT })
        assert.equal(await page.innerText('#to-name'), conductor.name); assert.equal(await page.textContent('#their-print'), conductor.fingerprint, 'its published key, in one press'); assert.match(await page.innerText('main'), /Our agent published this key itself, on GitHub/); assert.doesNotMatch(await page.innerText('main'), /Ask the person to read theirs/); assert.equal(await page.inputValue('#keep-name'), conductor.name, 'its name is there already'); assert.equal((await kept(page)).length, 0, 'nothing kept for it')
        await page.waitForSelector('#along-place', { timeout: WAIT }); assert.equal(await page.innerText('#along-place'), 'They get it only when you give it to them. We do not deliver it, and our agents do not look for it: choose one that you already talk to.', 'said before anything is made, where there is no Messages: Contacts says it too'); await page.click('#to-change'); assert.equal(await page.locator('#along-place').count(), 0, 'and gone with the choice'); await page.click(`[data-agent="${conductor.fingerprint}"]`); await page.waitForSelector('#along-place', { timeout: WAIT }); assert.equal(await page.locator('#along-place').count(), 1)
        await page.click('#to-change'); await open(v); await page.click(offer(conductor) + ' button'); await says(page, offer(conductor), /In your contacts/)
        await toSend(page); await page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true }); await page.check('input[name=who][value=person]')
        await page.waitForSelector('#contact-row:not(.hidden)', { timeout: WAIT }); assert.equal(await page.locator(`[data-agent="${conductor.fingerprint}"]`).count(), 0, 'a contact now: in the list, not twice')
        assert.equal(await page.locator(`#contact option[value="${conductor.fingerprint}"]`).count(), 1)
        assert.deepEqual(v.faults, []); await v.context.close()
        const m = await visitor(), F = await setupPicture(); await readBy(m.context, F.bundle); await m.context.route('https://dev.send.sgraph.ai/**', r => r.abort())         // Messages set up as people do it: its picture, given to /secret/, and "Set it up" (cl-1.send.design)
        await go(m.page, '/secret/'); await m.page.locator('input[type=file]').first().setInputFiles({ name: 'setup.png', mimeType: 'image/png', buffer: F.picture }); await m.page.click('#to-feedback', { timeout: WAIT }); await m.page.waitForURL('**/feedback/', { timeout: WAIT })
        await m.page.click('#fb-yes', { timeout: WAIT }); await m.page.waitForSelector('#fb-text', { timeout: WAIT })
        assert.equal(await m.page.evaluate(() => localStorage.getItem('send.sgit.ai.feedback')), null, 'kept in the persona, not in the browser: what was looked at before'); await toSend(m.page)
        await m.page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true }); await m.page.check('input[name=who][value=person]')
        await m.page.waitForSelector('#our-agents:not(.hidden)', { timeout: WAIT }); assert.equal(await m.page.evaluate(() => document.querySelector('#our-agents').open), true, 'open where Messages is set up'); await m.page.click(`[data-agent="${conductor.fingerprint}"]`); await m.page.waitForSelector('#to-chosen:not(.hidden)', { timeout: WAIT }); await m.page.waitForTimeout(800); assert.equal(await m.page.locator('#along-place').count(), 0, 'with Messages there is a way to them'); await m.context.close()
    })

    test('one press adds an agent as every other contact, not compared; then a secret is encrypted for exactly that key', async () => {
        const v = await visitor(), { page } = v; await open(v); const at = offer(conductor); await page.waitForSelector(at); const before = v.sent.length
        await page.focus(at + ' button'); await page.keyboard.press('Enter'); await says(page, at, /In your contacts[\s\S]*Send something/); assert.equal(await page.locator(at + ' button').count(), 1); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Send something', 'the keyboard goes on from there'); assert.equal(v.sent.length, before, 'no request'); await page.waitForTimeout(600)          // half a second in which the second press of a double click is not taken
        assert.deepEqual((await kept(page)).map(({ created, ...c }) => c), [{ fingerprint: conductor.fingerprint, publicText: conductor.key, name: conductor.name, from: 'send.sgit.ai, their key as published on GitHub', compared: null, early: (await kept(page))[0].early }]); assert.equal(typeof (await kept(page))[0].early, 'number', 'the time it was kept outside a persona (#843)')
        assert.match(await page.innerText(card(conductor.fingerprint)), /From\s+send\.sgit\.ai, their key as published on GitHub, 20[\s\S]*You have not compared this key with them yet/)
        await page.keyboard.press('Enter'); await page.waitForSelector('#for-change', { timeout: WAIT }); await page.locator('#more > summary').press('Enter'); await says(page, '#their-key-says', new RegExp(`${conductor.fingerprint} of ${conductor.name}[\\s\\S]*not compared`)); assert.equal(page.url(), origin + '/send/')
        const link = await lockSecret(page, 'made up'); assert.match(await page.innerText('#result'), new RegExp(`Only the owner of the key ${conductor.fingerprint} \\(${conductor.name}\\) can open it`))
        await assert.rejects(send.secret.open(send.secret.fromText(link), { privateKey: maren.privateKey }), e => e.message.includes(`It needs the key ${conductor.fingerprint}`)); clean(v)
    })
    test('the second press, also in another tab, adds nothing twice; a new name shows, and after Remove it can be added again', async () => {
        const v = await visitor(), { page } = v, at = offer(conductor); await open(v); const other = await v.context.newPage(); await go(other, '/contacts/'); await other.waitForSelector(at)
        await page.locator(at + ' button').scrollIntoViewIfNeeded(); const press = await page.locator(at + ' button').boundingBox(), spot = [press.x + 60, press.y + press.height / 2]; await page.mouse.click(...spot); await says(page, at, /In your contacts/); await page.mouse.click(...spot); await page.waitForTimeout(700); assert.equal(page.url(), origin + '/contacts/', 'a double click does not leave the page'); await go(page, '/contacts/'); await says(page, '#count', /\(1\)/)
        await other.click(at + ' button'); await says(other, at, /In your contacts/); assert.equal((await kept(page)).length, 1)
        await page.click('a[href="#ready"]'); assert.ok(await page.isVisible(at)); await page.click(card(conductor.fingerprint) + ' button:text("Rename")'); await page.fill('.person input', 'Our boss'); await page.keyboard.press('Enter'); await says(page, at, /In your contacts, as Our boss/)
        await page.click(card(conductor.fingerprint) + ' button:text("Remove")'); await says(page, at, /Add to my contacts/); assert.deepEqual(await kept(page), []); clean(v)
    })
    test('another key with the name of an agent is a warning with both keys, and nothing changes until the person says so', async () => {
        const v = await visitor({ accept: false }), { page } = v, at = offer(conductor); await open(v); await added(page, maren.text, conductor.name)
        await page.click(at + ' button'); const t = await says(page, at, /You have another key for The Send conductor already/); for (const w of [maren.print, conductor.fingerprint, 'We changed nothing', 'look at its key on GitHub first']) assert.ok(t.includes(w), w); assert.deepEqual((await kept(page)).map(c => c.fingerprint), [maren.print])
        await page.click(at + ' button:text("Replace the old key")'); assert.match(v.asked, new RegExp(`Old: ${maren.print}\\nNew: ${conductor.fingerprint}`)); assert.equal((await kept(page)).length, 1, 'no: nothing changes')
        await page.click(at + ' button:text("Keep both")'); await says(page, '#count', /\(2\)/); assert.equal(await page.locator('.alike').count(), 2)
        v.accept = true; await page.click(card(conductor.fingerprint) + ' button:text("Remove")'); await says(page, '#count', /\(1\)/); await page.click(at + ' button'); await page.click(at + ' button:text("Replace the old key")'); await says(page, at, /In your contacts/); assert.deepEqual((await kept(page)).map(c => c.fingerprint), [conductor.fingerprint]); clean(v)
    })
    test('a test agent from there keeps its warning on every page', async () => {
        const v = await visitor(), { page } = v; await open(v); await page.click(offer(lamp) + ' button'); await says(page, offer(lamp), /In your contacts/); assert.match(await page.innerText(card(lamp.fingerprint)), /Everybody can read this. Made-up content only[\s\S]*the key of a test agent/)
        await page.waitForTimeout(600); await page.click(offer(lamp) + ' button'); await says(page, '#their-key-says', /Everybody can read this/); clean(v)
    })
    test('somebody who waits for a key is prepared, and is nowhere on the page or in what it loads', async () => {
        assert.deepEqual(hidden.map(p => p.name).sort(), ['Dinis Cruz', 'send.sgit.ai']); for (const p of hidden) assert.deepEqual([p.key, !!p.waits, 'fingerprint' in p], [null, true, false])
        const module = await readFile(path.join(CODE, 'app/people-to-add.js'), 'utf8'); for (const w of ['Dinis Cruz', 'null', 'waits', 'private.', ...hidden.map(p => p.waits)]) assert.ok(!module.includes(w), w); assert.equal(module.match(/"key": "to\./g).length, offered.length + agents.length)
        const v = await visitor(), { page } = v; await open(v); const names = await page.locator('#ready h3, #ready h4').allInnerTexts(); for (const p of hidden) assert.ok(!names.includes(p.name)); assert.ok(!(await page.innerText('main')).includes('Dinis Cruz')); clean(v)
    })
    test('with no contacts, the send page leads to them', async () => {
        const v = await visitor(), { page: sender } = v; await toSend(sender); await choice(sender, 'input[name=who][value=person]'); await sender.waitForSelector('#our-agents:not(.hidden)', { timeout: WAIT })
        assert.ok(await sender.isHidden('#no-contacts'), 'our agents stand there instead (#963)'); assert.ok(await sender.locator(`[data-agent="${conductor.fingerprint}"]`).count())
        const page = sender; await open(v); assert.ok(await page.isVisible(offer(conductor)))
        await page.click(offer(conductor) + ' button'); await says(page, '#count', /\(1\)/); await page.reload(); await says(page, '#count', /\(1\)/); assert.ok(await page.isVisible(offer(conductor)), 'and it is open when somebody was sent there'); clean(v)
    })
    test('the check of the data refuses a private key, a wrong fingerprint, a key for signing, two that are the same, and a made-up one that waits', async () => {
        const folder = await mkdtemp(path.join(tmpdir(), 'people-')), file = path.join(folder, 'people.json'), sign = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), spki = Buffer.from(await crypto.subtle.exportKey('spki', sign.publicKey)).toString('base64url')
        const check = async change => { const d = structuredClone({ people }); change(d.people); await writeFile(file, all(d)); const r = spawnSync('python3', [path.join(ROOT, 'tools/people.py'), '--check', file], { encoding: 'utf8' }); return [r.status, r.stdout + r.stderr] }
        assert.equal((await check(() => {}))[0], 0); assert.equal(spawnSync('python3', [path.join(ROOT, 'tools/people.py'), '--check'], { encoding: 'utf8' }).status, 0)
        const last = l => l.length - 1
        for (const [what, change, want] of [
            ['a private key as a key', l => { l[0].key = maren.short }, /a private key, sha256:/], ['a private key in the words', l => { l[1].line += maren.privatePem }, /a private key, sha256:/], ['the private key of a test agent', l => { l[1].line = crumb.privateKey }, /a private key, sha256:/],
            ['a wrong fingerprint', l => { l[0].fingerprint = maren.print }, /the fingerprint is/], ['the key of somebody else', l => { l[0].key = maren.text }, /the fingerprint is/], ['a cut key', l => { l[0].key = l[0].key.slice(0, 500) }, /not a whole public key/], ['a key for signing', l => { l[0].key = 'to.' + spki }, /not a whole public key/],
            ['the same twice', l => { l.push(structuredClone(l[0])) }, /the same key as send-conductor/], ['the same name', l => { l[1].name = l[0].name.toUpperCase() }, /the same name as/], ['the name of a test agent', l => { l[0].name = 'LAMP' }, /the same name as the test agent Lamp/], ['a test agent', l => { l[0].key = lamp.publicKey; l[0].fingerprint = lamp.fingerprint }, /the same key as the test agent Lamp/],
            ['a fingerprint with no key', l => { l[last(l)].fingerprint = maren.print }, /the fields are not/], ['nobody says for what it waits', l => { delete l[last(l)].waits }, /the fields are not/], ['our team from somewhere else', l => { l[0].published.repository = 'somebody/else' }, /the team Send is ours/], ['our team from another branch', l => { l[0].published.branch = 'mine' }, /the team Send is ours/], ['our team in other letters', l => { l[0].team = 'SEND' }, /the team Send is ours/],
            ['no kind', l => { delete l[0].kind }, /the fields are not/], ['another kind', l => { l[0].kind = 'robot' }, /kind is not/], ['no team', l => { l[0].team = '' }, /an empty field/], ['a number as a team', l => { l[0].team = 7 }, /an empty field/], ['a long name', l => { l[0].name = 'x'.repeat(61) }, /longer than 60/], ['a character that nobody sees', l => { l[0].name = 'Ot\u202eis' }, /that nobody sees/],
            ['an email address', l => { l[0].line = 'Write to otis@example.com' }, /an address or a telephone number in the line/], ['a telephone number', l => { l[0].line = 'Call +44 (0)20 7946 0000' }, /an address or a telephone number in the line/], ['a link', l => { l[0].team = 'https://example.com' }, /an address or a telephone number in the team/],
            ['a repository that is an option', l => { l[0].published.repository = '--upload-pack=x/y' }, /owner\/name/], ['a branch that is an option', l => { l[0].published.branch = '--x' }, /does not name a branch/], ['a path that climbs', l => { l[0].published.path = 'a/../b.json' }, /does not name a file/], ['no commit', l => { delete l[0].published.commit }, /does not name the commit/], ['a short commit', l => { l[0].published.commit = '5194d6f' }, /does not name the commit/],
            ['a key file with no name in it', l => { delete l[0].agent }, /needs the field agent/], ['plain text with one', l => { l[0].published.path = 'key.txt' }, /plain text has none/], ['not an object', l => { l[0] = 7 }, /not a list of people/], ['nowhere', l => { l[0].published = 'github' }, /published does not name/]]) { const [code, says] = await check(change); assert.equal(code, 1, what); assert.match(says, want, what) }
        const read = (text, agent) => spawnSync('python3', ['-c', 'import sys, json; sys.path.insert(0, sys.argv[1]); import people; print(people.key_from(sys.stdin.read(), sys.argv[2])[1])', path.join(ROOT, 'tools'), agent], { input: all(text), encoding: 'utf8' }), whole = { agent: 'made@up', status: 'active', fingerprint: maren.print, bundle: { encrypt: maren.pem, fingerprint: maren.print } }
        assert.equal(read(whole, 'made@up').stdout.trim(), maren.print); for (const [change, want] of [[{ status: 'retired' }, /its status is retired/], [{ agent: 'x@y' }, /the file is for x@y/], [{ fingerprint: second.print }, /the file says another one/]]) assert.match(read({ ...whole, ...change }, 'made@up').stderr, want)
        await rm(folder, { recursive: true })
    })
    test('the check takes a person with a plain key and an agent of another team from their own repositories, and reading again stops when a key changed, ended or is gone', async () => {
        const list = others(), py = (code, input) => { const r = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, sys.argv[1]); import people\n${code}`, path.join(ROOT, 'tools')], { input: all(input), encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim() }
        assert.equal(py('print(people.problems(sys.stdin.buffer.read()))', { people: [...people, ...list] }), '[]')
        const plain = 'print(people.key_from(json.loads(sys.stdin.read()))[1])', refused = 'try: people.key_from(json.loads(sys.stdin.read())); print("taken")\nexcept ValueError as e: print(e)'
        for (const t of [maren.text, ` ${maren.text}\n`, `https://send.sgit.ai/send/#${maren.text}\n`]) assert.equal(py(plain, t), maren.print)
        for (const t of ['', `my key: ${maren.text}`, `${maren.text}\n${second.text}`, `https://example.com/#${maren.text}`, maren.short, maren.pem]) assert.match(py(refused, t), /not the text of one public key/); assert.match(py(refused, maren.text.slice(0, 500)), /not a whole public key/)
        // Two entries as somebody writes them, with no key yet, and files that say what they say: nothing is asked from the network here.
        const again = (entries, files, id = null) => JSON.parse(py(`d = json.load(sys.stdin)\ndef read(at, folder):\n    t = d['files'][at['path']]\n    if t is None: raise ValueError('there is no such file')\n    return t, 'b' * 40\nimport io, contextlib\nwith contextlib.redirect_stdout(io.StringIO()): stops = people.refresh(d, d['id'], read)\nprint(json.dumps([stops, d['people']]))`, { people: entries, files, id }))
        const fresh = list.map(({ key, fingerprint, published: { commit, ...at }, ...p }) => ({ ...p, published: at })), file = (status, k) => all({ agent: 'relay@made-up', status, fingerprint: k.print, bundle: { encrypt: k.pem, fingerprint: k.print } }), good = { 'keys/otis.txt': maren.text, 'relay.json': file('active', second) }
        const [none, done] = again(fresh, good); assert.deepEqual(none, []); assert.deepEqual(done.map(p => [p.fingerprint, p.key, p.published.commit]), [maren, second].map(k => [k.print, k.text, 'b'.repeat(40)]))
        assert.deepEqual(again(list, good)[0], []); const third = await key()
        for (const [files, want] of [[{ ...good, 'keys/otis.txt': third.text }, new RegExp(`^otis: the key changed, from ${maren.print} to ${third.print}. Ask its owner, and then run this with --new-key otis$`)], [{ ...good, 'keys/otis.txt': null }, /^otis: there is no such file$/], [{ ...good, 'relay.json': file('retired', second) }, /^relay: its status is retired/], [{ ...good, 'relay.json': '[]' }, /^relay: /]]) { const [stops] = again(list, files); assert.equal(stops.length, 1); assert.match(stops[0], want) }
        assert.deepEqual(again(list, { ...good, 'keys/otis.txt': third.text }, 'otis')[1][0].fingerprint, third.print); assert.equal(again(list, { ...good, 'relay.json': file('active', third) }, 'otis')[0].length, 1, 'only for the one that is named')
    })
    test('people and agents of other teams stand under their team, with what we checked and what we did not; adding a person works as for an agent', async () => {
        const v = await visitor(), { page } = v, [otis, relay] = await withOthers(v); await open(v)
        assert.deepEqual(await page.locator('#ready h3').allInnerTexts(), ['For demos and for trying: three test agents', 'Team Send: our working agents', 'Team Lantern & <b>Sons</b>', 'Team Paper Boats'])
        assert.deepEqual(await page.locator('#ready-others .ready-list').evaluateAll(l => l.map(d => [d.dataset.team, [...d.children].map(c => c.dataset.ready)])), [[otis.team, [otis.fingerprint]], [relay.team, [relay.fingerprint]]])
        assert.match(await page.innerText('#ready-others'), /We checked where each key is published, and not who they are/); assert.match(await page.innerText(offer(otis)), /Otis Lanternby\n+A person\n[\s\S]*Their key on GitHub/); assert.match(await page.innerText(offer(relay)), /An agent: relay@made-up/)
        assert.equal(await page.getAttribute(offer(otis) + ' a', 'href'), 'https://github.com/made-up-lantern/keys/blob/main/keys/otis.txt')
        await page.click(offer(otis) + ' button'); await says(page, offer(otis), /In your contacts/); assert.deepEqual((await kept(page)).map(c => [c.name, c.publicText, c.compared]), [[otis.name, maren.text, null]])
        await added(page, (await key()).text, relay.name); await page.click(offer(relay) + ' button'); await says(page, offer(relay), /You have another key for The relay already/); assert.equal((await kept(page)).length, 2); clean(v)
    })
    test('a team from a file: everybody is shown with the fingerprint, nobody is ticked, and only the chosen ones are added, not compared', async () => {
        const v = await visitor(), { page } = v, third = await key(); await open(v); const before = v.sent.length
        await teamFile(page, [{ ...entry(maren, 'Maren'), compared: '2026-12-01T00:00:00.000Z', from: 'your bank' }, entry(second, '<img src=x onerror=alert(1)>'), entry(third, 'Relay'), entry(lamp, 'Lamp')]); await says(page, '#team-says', /There are 4 in this file. We added nobody yet/)
        assert.deepEqual(await page.locator('#team-list li').evaluateAll(l => l.map(e => [e.querySelector('strong').textContent, e.querySelector('.mono').textContent, e.querySelector('input').checked])), [['Maren', maren.print, false], ['<img src=x onerror=alert(1)>', second.print, false], ['Relay', third.print, false], ['Lamp', lamp.fingerprint, false]]); assert.equal(await page.locator('#team-list img').count(), 0)
        assert.match(await page.innerText(inFile(lamp.fingerprint)), /Everybody can read this. Made-up content only/); assert.deepEqual(await kept(page), [])
        await page.click('#team-add'); await says(page, '#team-says', /Tick somebody first/); assert.deepEqual(await kept(page), [])
        await page.focus(inFile(maren.print) + ' input'); await page.keyboard.press('Space'); await page.check(inFile(second.print) + ' input'); await page.focus('#team-add'); await page.keyboard.press('Enter'); await says(page, '#team-says', /Added 2.[\s\S]*They count as not compared/); assert.equal(await page.evaluate(() => document.activeElement.id), 'team-add')
        assert.deepEqual((await kept(page)).map(c => [c.fingerprint, c.from, c.compared]).sort(), [maren, second].map(k => [k.print, 'the file of a team', null]).sort()); await says(page, inFile(maren.print), /In your contacts/); assert.equal(await page.locator('#team-list input').count(), 2); assert.equal(v.sent.length, before, 'no request')
        await page.click(card(maren.print) + ' button:text("Send to them")'); await page.waitForSelector('#for-change', { timeout: WAIT }); await page.locator('#more > summary').press('Enter'); await says(page, '#their-key-says', /not compared this key with them yet/); assert.match(await lockSecret(page, 'made up'), /^s\./); clean(v)
    })
    test('a team from a file: a name that looks like one that is here is stopped, also when it is in the same file, and so is a name of this page', async () => {
        const v = await visitor(), { page } = v, third = await key(), fourth = await key(); await open(v); await added(page, maren.text, 'Ana Lopez', true)
        await teamFile(page, [entry(maren, 'Somebody'), entry(second, '\u0410na Lopez'), entry(third, 'Otis'), entry(fourth, 'OTIS')]); await says(page, inFile(maren.print), /In your contacts, as Ana Lopez/); assert.equal(await page.locator(inFile(maren.print) + ' input').count(), 0)
        for (const k of [second, third, fourth]) await page.check(inFile(k.print) + ' input'); await page.click('#team-add'); await says(page, '#team-says', /Added 1[\s\S]*2 were not added, because of their names/)
        const t = await says(page, inFile(second.print), /This name looks like Ana Lopez, who is in your contacts already/); for (const w of [maren.print, second.print, 'We did not add this one']) assert.ok(t.includes(w)); await says(page, inFile(fourth.print), /You have another key for Otis already/)
        assert.deepEqual((await kept(page)).map(c => c.fingerprint).sort(), [maren.print, third.print].sort()); assert.ok((await kept(page)).find(c => c.fingerprint === maren.print).compared, 'the one that was here is as it was')
        await page.click(inFile(second.print) + ' button:text("Keep both")'); await says(page, inFile(second.print), /In your contacts/); assert.equal((await kept(page)).length, 3); assert.equal(await page.locator('.alike').count(), 2)
        await teamFile(page, [entry(fourth, conductor.name)]); await says(page, inFile(fourth.print), new RegExp(`looks like ${conductor.name}, who is on this page with another key[\\s\\S]*${conductor.fingerprint}`))
        const was = (await kept(page)).length; await page.check(inFile(fourth.print) + ' input'); await page.click('#team-add'); await says(page, inFile(fourth.print), /We did not add this one/); await says(page, '#team-says', /Added 0[\s\S]*1 was not added/); assert.equal((await kept(page)).length, was, 'a name of this page is not added by the tick alone')
        await page.click(inFile(fourth.print) + ' button:text("Keep both")'); await says(page, '#team-says', /Added 1/); assert.equal((await kept(page)).length, was + 1); assert.ok((await kept(page)).every(c => c.fingerprint !== fourth.print || c.compared === null))
        await page.click('#team-close'); assert.ok(await page.isHidden('#team-list')); assert.equal(await page.evaluate(() => document.activeElement.id), 'team-choose'); clean(v)
    })
    test('a team from a file: what is not such a file, is too much, or has a private key in it, is refused, and what cannot be read is left out', async () => {
        const v = await visitor(), { page } = v; await open(v); const bring = body => page.setInputFiles('#team-file', { name: 't.json', mimeType: 'application/json', buffer: Buffer.from(body) }), one = entry(maren, 'Maren'), whole = list => all({ kind: 'send.sgit.ai contacts', version: 1, contacts: list }), PRIVATE = /There is a private key in this file. We kept nothing/
        for (const [what, body, want] of [['no JSON', 'hello', /not a file of contacts/], ['null', 'null', /not a file of contacts/], ['another file', '{"kind":"x"}', /not a file of contacts/], ['a newer one', whole([one]).replace('"version":1', '"version":2'), /newer version/], ['101', whole(Array(101).fill(one)), /more than 100 contacts/], ['too large', whole([one]) + ' '.repeat(500001), /too large/],
            ['a private key as a key', whole([one, { ...one, key: maren.short }]), PRIVATE], ['in a name', whole([{ ...one, name: maren.short }]), PRIVATE], ['as PEM', whole([{ ...one, key: maren.privatePem }]), PRIVATE], ['hidden in the escapes of JSON', whole([{ ...one, key: maren.short }]).replace('private.', 'pr\\u0069vate\\u002e'), PRIVATE], ['as a JWK', whole([{ ...one, more: { kty: 'RSA', d: 'x' } }]), PRIVATE],
            ['nobody', whole([]), /nobody in this file/], ['only broken ones', whole([null, 7, [], { ...one, key: 7 }, { ...one, key: maren.text.slice(0, 300) }, { ...one, fingerprint: second.print }, { ...one, name: ' \u202e ' }, { ...one, name: { a: 1 } }]), /nobody in this file[\s\S]*8 were left out/]]) { await bring(body); await says(page, '#team-says', want); assert.ok(await page.isHidden('#team-list'), what) }
        await bring(whole([one, { ...one, name: 'The same key again' }, { ...one, key: 'x' }])); await says(page, '#team-says', /There is 1 in this file[\s\S]*2 were left out/); assert.equal(await page.locator('#team-list li').count(), 1)
        assert.deepEqual(await kept(page), []); const page_ = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.documentElement.outerHTML); assert.ok(!page_.includes(maren.short.slice(8, 60))); clean(v)
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 1280]) test(`the other teams and a team from a file, ${colorScheme}, ${width} px`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), { page } = v, long = 'Otis'.padEnd(60, 'w'); await withOthers(v); await open(v); await added(page, maren.text, 'Ana')
        await teamFile(page, [entry(second, '\u0410na'), entry(await key(), long), entry(lamp, 'Lamp'), entry(await key(), conductor.name)]); await says(page, '#team-says', /There are 4/); await page.check(inFile(second.print) + ' input'); await page.click('#team-add'); await says(page, inFile(second.print), /looks like Ana/); await look(page, `team-${colorScheme}-${width}`)
        const wide = await page.locator('#team-list *, #ready *').evaluateAll(l => l.filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className || e.tagName)); assert.deepEqual(wide, []); clean(v)
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 1280]) test(`the agents to add, ${colorScheme}, ${width} px, also with text twice as large and another font`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), { page } = v, shot = n => look(page, `people-${colorScheme}-${width}-${n}`)
        await open(v); await shot('1-empty'); await added(page, maren.text, conductor.name); await page.click(offer(offered[1]) + ' button'); await says(page, offer(offered[1]), /In your contacts/); await page.click(offer(conductor) + ' button'); await says(page, offer(conductor), /another key/); await shot('2-added-and-warning')
        const cdp = await v.context.newCDPSession(page); await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } }); await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
        const { frameTree } = await cdp.send('Page.getFrameTree'), { styleSheetId } = await cdp.send('CSS.createStyleSheet', { frameId: frameTree.frame.id }); await cdp.send('CSS.setStyleSheetText', { styleSheetId, text: 'body, body *:not(.mono) { font-family: "DejaVu Sans" !important }' })
        await page.waitForFunction(() => parseFloat(getComputedStyle(document.documentElement).fontSize) >= 30); await shot('3-large')
        const wide = await page.locator('#ready *').evaluateAll(l => l.filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className || e.tagName)); assert.deepEqual(wide, []); clean(v)
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`${colorScheme}, ${width} px: no sideways scroll, and the accessibility check`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), { page } = v, shot = n => look(page, `contacts-${colorScheme}-${width}-${n}`)
        await open(v); await shot('1-empty'); await added(page, maren.text, NAME); await page.fill('#key-text', lamp.publicKey); await page.waitForSelector('#new-name', { timeout: WAIT }); await shot('2-agent'); await page.click('#keep'); await says(page, '#count', /\(2\)/); await list(page)
        await add(page, second.text, NAME); await says(page, '#new-says', /another key/); await shot('3-changed'); await page.click('#not-now'); await page.fill('#key-text', maren.short); await says(page, '#add-says', /private key/); await page.click(card(maren.print) + ' button:text("Rename")'); await shot('4-private-and-rename')
        await toSend(page); await choice(page, 'input[name=who][value=person]'); await page.selectOption('#contact', maren.print); await says(page, '#their-key-says', /not compared/); await shot('5-send'); await unchoose(page); await page.fill('#their-key', second.text); await says(page, '#their-key-says', new RegExp(second.print)); await shot('6-keep'); await page.selectOption('#contact', lamp.fingerprint); await says(page, '#their-key-says', /Everybody can read this/); await shot('7-agent')
        await lockSecret(page, 'made up'); await shot('8-agent-result'); clean(v)
    })
})
