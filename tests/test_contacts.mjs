/* test_contacts.mjs: the contacts (issue 241), on /contacts/ and on /send/. Every name, secret and key here is made up.
 *
 *   node --test tests/test_contacts.mjs
 *
 * See browser.mjs for what it needs. It prints SKIP when that is missing, and CI treats a skip as a failure. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { start, end, visitor, says, picture, agentFile, saved, look, go, toSend, lockSecret, send, agents, origin, api, WAIT, ROOT, WWW } from './browser.mjs'

const NAME = 'Maren Tulipfield', [lamp, crumb] = agents, all = JSON.stringify
let maren, second                                                       // two keys that are not of a test agent
const key = async () => { const { publicKey, privateKey } = await send.keys.makeKeyPair(); return { publicKey, print: await send.keys.fingerprint(publicKey), text: await send.keys.publicKeyText(publicKey), pem: await send.keys.publicKeyPem(publicKey), compare: await send.keys.compareText(publicKey), privatePem: await send.keys.privateKeyPem(privateKey), short: await send.keys.privateKeyText(privateKey), privateKey } }
before(async () => { [maren, second] = await Promise.all([key(), key(), start()]) }, { timeout: WAIT })
after(end)

const open = async v => { await go(v.page, '/contacts/'); await v.page.waitForSelector('#people > *', { timeout: WAIT }) }
/** Adds a contact the way a person does. */
async function add(page, text, name, compared = false) {
    await page.fill('#key-text', text); await page.waitForSelector('#new-name', { timeout: WAIT }); await page.fill('#new-name', name)
    if (compared) await page.check('#new-compared')
    await page.click('#keep')
}
const added = async (page, ...a) => { await add(page, ...a); await says(page, '#list-says', /in your contacts now/) }
const card = print => `[data-contact="${print}"]`
/** What the browser really keeps. */
const kept = page => page.evaluate(async () => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open('send.sgit.ai.keys'); r.onsuccess = () => ok(r.result); r.onerror = no })
    const got = await new Promise(ok => { const r = db.transaction('contacts').objectStore('contacts').getAll(); r.onsuccess = () => ok(r.result) }); db.close(); return got
})
const clean = v => assert.deepEqual(v.faults, [])
/** The people and agents that the page offers, as the data says it. */
const DATA = path.join(ROOT, 'website/data/people.json'), people = await readFile(DATA, 'utf8').then(t => JSON.parse(t).people, () => []), offered = people.filter(p => p.key), hidden = people.filter(p => !p.key), [conductor] = offered
const offer = p => `[data-ready="${p.fingerprint}"]`

describe('contacts', { concurrency: 3 }, () => {
    test('add one from a link, a pasted key, a bundle of sgit and a picture; each has a name, both fingerprints, where it came from, the date, and whether it was compared', async () => {
        const v = await visitor(), { page } = v; await open(v); assert.match(await page.innerText('#people'), /Nobody yet/); assert.ok(await page.isDisabled('#export'))
        await page.fill('#key-text', `${origin}/send/#${maren.text}`); await says(page, '#new-one', new RegExp(`${maren.print}[\\s\\S]*${maren.compare}`))
        await page.click('#keep'); await says(page, '#new-says', /Type a name first/)
        await page.fill('#new-name', ` ${NAME}\u202e  `); await page.keyboard.press('Enter'); await says(page, '#list-says', /Maren Tulipfield is in your contacts now/)
        assert.match(await says(page, card(maren.print), /Maren/), new RegExp(`${NAME}\\n[\\s\\S]*${maren.print}[\\s\\S]*${maren.compare}[\\s\\S]*their link to receive, 20\\d\\d-\\d\\d-\\d\\d[\\s\\S]*You have not compared this key with them yet`))
        assert.equal(await page.inputValue('#key-text'), ''); assert.ok(await page.isHidden('#new-one'))
        await added(page, all({ bundle: { v: 1, encrypt: second.pem, fingerprint: second.print } }), 'Otis', true); assert.match(await page.innerText(card(second.print)), /a pasted key[\s\S]*Yes, on 20/); assert.equal(await page.locator(card(second.print) + ' .not-compared').count(), 0)
        await page.setInputFiles('#key-picture', picture(await agentFile('lamp/public-key.png'))); await says(page, '#new-one', new RegExp(`Everybody can read this. Made-up content only[\\s\\S]*${lamp.fingerprint}`)); assert.equal(await page.inputValue('#new-name'), 'Lamp'); await page.click('#keep'); await says(page, '#list-says', /Lamp is in/)
        assert.match(await page.innerText(card(lamp.fingerprint)), /Everybody can read this. Made-up content only[\s\S]*a picture/)
        assert.deepEqual((await kept(page)).map(c => [c.name, c.fingerprint, c.publicText, Object.keys(c).sort().join()]).sort(), [['Lamp', lamp.fingerprint, lamp.publicKey], [NAME, maren.print, maren.text], ['Otis', second.print, second.text]].map(c => [...c, 'compared,created,fingerprint,from,name,publicText']).sort())
        await add(page, maren.pem, 'Somebody'); await says(page, '#new-says', /You have this key already. It is the key of Maren Tulipfield/)
        await page.fill('#key-text', maren.text.slice(0, 400)); await says(page, '#add-says', /damaged or incomplete/); await page.fill('#key-text', 'hello'); await says(page, '#add-says', /no public key/); assert.ok(await page.isHidden('#new-one'))
        await page.reload(); await says(page, '#count', /\(3\)/); clean(v)
    })
    test('a private key is refused, as text, as a link and as a picture, and nothing of it is kept', async () => {
        const v = await visitor(), { page } = v; await open(v)
        for (const x of [maren.short, maren.privatePem, `${origin}/send/#${maren.short}`]) { await page.fill('#key-text', ''); await page.fill('#key-text', x); await says(page, '#add-says', /That was a private key[\s\S]*kept nothing/); assert.equal(await page.inputValue('#key-text'), ''); assert.ok(await page.isHidden('#new-one')) }
        await page.fill('#key-text', 'x'); await page.setInputFiles('#key-picture', picture(await agentFile('crumb/private-key.png'))); await says(page, '#add-says', /That was a private key/)
        await toSend(page); await page.check('input[name=who][value=person]'); await page.setInputFiles('#their-picture', picture(await agentFile('crumb/private-key.png'))); await says(page, '#their-key-says', /picture of a private key[\s\S]*kept nothing/); assert.equal(await page.inputValue('#their-key'), '')
        await page.setInputFiles('#file', picture(await agentFile('crumb/private-key.png'))); await says(page, '#picture', /PRIVATE key. We did not keep it/); assert.ok(!(await page.innerText('#picture')).includes('as a file'))
        await open(v); assert.deepEqual(await kept(page), []); const everywhere = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.documentElement.outerHTML + location.href)
        for (const h of [maren.short.slice(8, 60), crumb.privateKey.slice(8, 60), maren.privatePem.slice(40, 90)]) for (const where of [everywhere, v.sent.join(), v.said.join()]) assert.ok(!where.includes(h)); clean(v)
    })
    test('another key for a name that is there is a warning: nothing changes until the person says so', async () => {
        const v = await visitor({ accept: false }), { page } = v; await open(v); await added(page, maren.text, NAME, true)
        await add(page, second.text, NAME.toUpperCase()); const text = await says(page, '#new-says', /You have another key for Maren Tulipfield already/); for (const w of [maren.print, second.print, /We changed nothing/, /somebody else wants to read what you send/]) assert.match(text, new RegExp(w))
        await page.click('#replace'); assert.match(v.asked, new RegExp(`Old: ${maren.print}\\nNew: ${second.print}`)); assert.deepEqual((await kept(page)).map(c => c.fingerprint), [maren.print], 'no: the old one stays')
        await page.fill('#new-name', 'Maren, new laptop'); await page.click('#keep'); await says(page, '#count', /\(2\)/)
        await page.click(card(second.print) + ' button:text("Rename")'); await page.fill(card(second.print) + ' input', NAME); await page.keyboard.press('Enter'); await says(page, card(second.print), /another key for Maren Tulipfield already/); await page.click('button:text("Leave it")')
        v.accept = true; await page.click(card(second.print) + ' button:text("Remove")'); await says(page, '#count', /\(1\)/)
        await add(page, second.text, NAME); await says(page, '#new-says', /another key/); await page.click('#replace'); await says(page, '#list-says', /in your contacts now/)
        assert.deepEqual((await kept(page)).map(c => [c.fingerprint, c.compared]), [[second.print, null]], 'and the new one was not compared'); clean(v)
    })
    test('a name that only looks the same is a warning, on every page: both keys are shown, nothing is replaced, and the person can keep both', async () => {
        const v = await visitor(), { page } = v, third = await key(); await open(v); await added(page, maren.text, 'Ana Lopez', true)
        const names = () => kept(page).then(l => l.map(c => c.name).sort())
        for (const name of ['\u0410na Lopez', 'ANA L\u043epez', 'Ana Lop\u0435z', '\uff21na Lopez', 'Ana L0pez']) { await add(page, second.text, name); const t = await says(page, '#new-says', /This name looks like Ana Lopez, who is in your contacts already|You have another key for Ana Lopez already/); for (const w of [maren.print, second.print, /We changed nothing/]) assert.match(t, new RegExp(w)) }
        for (const c of ['\u200b', '\u200c', '\u200d', '\u2060', '\ufeff', '\u00ad', '\u3164', '\u{e0041}', '\ufe0f']) { await add(page, second.text, `An${c}a Lopez`); await says(page, '#new-says', /You have another key for Ana Lopez already/); await page.fill('#key-text', '') }
        assert.deepEqual(await names(), ['Ana Lopez']); await add(page, second.text, '\u0410na Lopez'); await says(page, '#new-says', /looks like/); assert.equal(await page.locator('#replace').count(), 0, 'another name is never replaced')
        await page.click('#new-says button:text("Keep both")'); await says(page, '#count', /\(2\)/); for (const [a, b] of [[maren, second], [second, maren]]) assert.match(await page.innerText(card(a.print) + ' .alike'), new RegExp(`This one is ${a.print}[\\s\\S]*${b.print}`)); assert.ok((await kept(page)).find(c => c.fingerprint === maren.print).compared, 'the first one is as it was')
        await add(page, third.text, 'Ana Lopez'); await says(page, '#new-says', /You have another key for Ana Lopez already/); await page.click('#new-says button:text("Keep both")'); await says(page, '#count', /\(3\)/); assert.deepEqual(await names(), ['Ana Lopez', 'Ana Lopez', '\u0410na Lopez'], 'two real people with one name')
        await toSend(page); await page.check('input[name=who][value=person]'); await page.waitForSelector('#contact-row:not(.hidden)'); const shown = await page.locator('#contact option').allInnerTexts(); for (const k of [maren, second, third]) assert.ok(shown.some(t => t.includes(k.print))); await page.selectOption('#contact', second.print); await says(page, '#their-key-says', /Look twice: you have more than one contact with a name like this/)
        const fourth = await key(); await page.fill('#their-key', fourth.text); await says(page, '#their-key-says', new RegExp(fourth.print)); await page.fill('#keep-name', 'An\u0430 Lopez'); await page.click('#keep-button'); await says(page, '#keep-says', /looks like Ana Lopez[\s\S]*We did not keep it/); await page.click('#keep-says button:text("Keep both")'); await says(page, '#their-key-says', /Look twice/); assert.equal((await kept(page)).length, 4); clean(v)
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
        await open(b); await bring(b.page, String(file.body)); await says(b.page, '#file-says', /Brought back 2 contacts[\s\S]*count as not compared/); const sort = x => x.sort((p, q) => p.name.localeCompare(q.name)), was = sort(await kept(a.page)); assert.ok(was.some(c => c.compared)); assert.deepEqual(sort(await kept(b.page)), was.map(c => ({ ...c, compared: null })), 'the same, with the dates, and not compared')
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
        await go(page, '/keys/'); await page.waitForSelector('#receive-link', { timeout: WAIT }); assert.equal(await page.innerText('#receive-link'), `${origin}/send/#${maren.text}`)
        const link = `${origin}/open/#${send.secret.toText(await send.secret.seal({ text: 'tulip-ladder-42', opens: 'person', to: maren.publicKey, endsAt: null }))}`
        await go(page, link); await page.click('#reveal', { timeout: WAIT }); assert.equal(await page.innerText('#secret-text'), 'tulip-ladder-42'); clean(v)
    })
    test('the send page offers the contacts first, says for whom it is locked before and after, and when it was not compared', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await page.check('input[name=who][value=person]'); assert.ok(await page.isHidden('#contact-row')); assert.match(await page.innerText('#no-contacts'), /no contacts yet/)
        await page.fill('#their-key', maren.text); await says(page, '#their-key-says', /Ask the person to read theirs/); assert.ok(!(await page.innerText('#their-key-says')).includes('not compared'))
        await page.click('#keep-button'); await says(page, '#keep-says', /Type a name first/); await page.fill('#keep-name', NAME); await page.keyboard.press('Enter'); await says(page, '#their-key-says', new RegExp(`${maren.print} of ${NAME}\\. ?You have not compared this key with them yet`)); assert.ok(await page.isHidden('#keep-them')); assert.match((await page.innerText('#their-key-says')).replace(/\s+/g, ' '), new RegExp(`yet\\. Compare this: ${maren.compare} Ask the person`)); assert.equal(await page.inputValue('#contact'), maren.print); assert.ok(await page.isHidden('#result'), 'Enter keeps the contact and does not send')
        await lockSecret(page, 'made up'); assert.match(await page.innerText('#result'), new RegExp(`not compared this key with them yet[\\s\\S]*Only the owner of the key ${maren.print} \\(${NAME}\\) can open it`))
        await page.fill('#their-key', second.text); await says(page, '#their-key-says', new RegExp(second.print)); assert.equal(await page.inputValue('#contact'), ''); await page.fill('#keep-name', NAME); await page.click('#keep-button'); await says(page, '#keep-says', /another key for Maren Tulipfield already[\s\S]*We did not keep it/)
        await page.fill('#their-key', maren.pem); await says(page, '#their-key-says', new RegExp(`of ${NAME}`))                     // a pasted key of a contact is known
        await open(v); await page.click('button:text("We compared it")'); await says(page, '.person', /Yes, on/); await page.click('.person button:text("Send to them")'); await says(page, '#their-key-says', new RegExp(`of ${NAME}[\\s\\S]*You compared it with them`)); assert.equal(page.url(), origin + '/send/', 'nothing about them is in the address'); assert.ok(await page.isChecked('input[name=who][value=person]')); assert.ok(!(await page.innerText('#their-key-says')).includes('not compared'))
        const link = await lockSecret(page, 'made up'); assert.ok(!(await page.innerText('#result')).includes('not compared')); assert.equal((await send.secret.open(send.secret.fromText(link), { privateKey: maren.privateKey })).text, 'made up')
        assert.deepEqual(await page.locator('#contact option').allInnerTexts(), ['Choose somebody', NAME]); await page.selectOption('#contact', ''); await page.check('input[name=what][value=secret]'); await page.fill('#secret-text', 'x'); await page.click('#go'); await says(page, '#their-key-says', /Paste their key or their link first/)
        await page.reload(); await page.waitForFunction(() => document.querySelector('#ask-text').value, null, { timeout: WAIT }); assert.ok(await page.isChecked('input[name=who][value=open]'), 'only once'); clean(v)
    })
    test('no name and no key of a contact is in any request, in the address, in storage as text or in the console; and /contacts/ can make no request at all', async () => {
        const v = await visitor({ token: true }), { page } = v; await open(v); await added(page, maren.text, NAME); await added(page, second.text, 'Otis Lanternby', true)
        await saved(page, () => page.click('#export')); await page.click('button:text("Rename") >> nth=0'); await page.fill('.person input', 'Maren Quillfeather'); await page.keyboard.press('Enter'); await says(page, '#people', /Quillfeather/)
        assert.equal(await page.evaluate(u => fetch(u).then(() => 'taken', () => 'refused'), origin + '/version.json'), 'refused'); assert.ok(v.faults.length && v.faults.every(f => /connect-src|default-src|Refused to connect|violates/.test(f))); v.faults.length = 0
        await page.click(card(maren.print) + ' button:text("Send to them")'); await says(page, '#their-key-says', /Quillfeather/)
        await page.setInputFiles('#file', { name: 'plan-for-maren.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.click('#go'); await page.waitForSelector('#result .link a', { timeout: WAIT }); const file = await page.getAttribute('#result .link a', 'href')
        const secret = await lockSecret(page, 'made up'); await page.click('#make-picture'); await page.waitForSelector('[data-save]', { timeout: WAIT })
        assert.ok(v.sent.some(s => s.startsWith('POST ') || s.startsWith('PUT ')), 'the file did go to the server'); assert.ok(v.sent.length > 40)
        const stored = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.cookie), where = { sent: v.sent.join('\n'), said: v.said.join('\n'), stored, links: file + secret, address: page.url() }
        for (const h of [NAME, 'Tulipfield', 'Quillfeather', 'Lanternby', ...[maren, second].flatMap(k => [k.text, k.text.slice(60, 120), k.pem.slice(100, 150), k.compare, k.compare.replace(/ /g, '')])]) for (const [at, text] of Object.entries(where)) for (const form of [h, encodeURIComponent(h), h.replace(/ /g, '+'), Buffer.from(h).toString('base64').replace(/=+$/, '').slice(0, -1), Buffer.from(h).toString('hex')]) assert.ok(!text.includes(form), `"${h.slice(0, 20)}" is in ${at}`)
        for (const k of [maren, second]) assert.ok(!where.sent.includes(k.print.slice(7)), 'and no fingerprint is in a request')
        assert.deepEqual(v.sent.filter(s => /\/contacts\//.test(s.split(' ')[1])).map(s => s.split(' ').slice(0, 2).join(' ')), [`GET ${origin}/contacts/`]); clean(v)
    })
    test('the page offers the agents of the data and the test agents, each with its line, its fingerprint and where its key is; nobody is added without a press', async () => {
        const v = await visitor(), { page } = v; await open(v); assert.ok(offered.length >= 5)
        assert.deepEqual(await page.locator('#ready-people .card').evaluateAll(l => l.map(c => c.dataset.ready)), offered.map(p => p.fingerprint)); assert.deepEqual(await page.locator('#ready-tests .card').evaluateAll(l => l.map(c => c.dataset.ready)), agents.map(a => a.fingerprint))
        for (const p of offered) { const t = await page.innerText(offer(p)); for (const w of [p.name, p.agent, p.line, p.fingerprint, 'Add to my contacts']) assert.ok(t.includes(w), w); assert.equal(await page.getAttribute(offer(p) + ' a', 'href'), `https://github.com/${p.published.repository}/blob/dev/${p.published.path}`) }
        const all = await page.innerText('#ready'); for (const w of [/Nothing arrives by itself/, /Everybody can read the comment, and only the owner of the key can open/, /This key can end. If nobody answers, ask for the new one/, /Test agents[\s\S]*Everybody can read this. Made-up content only[\s\S]*Lamp/]) assert.match(all, w)
        await page.reload(); await page.waitForSelector(offer(conductor)); assert.deepEqual(await kept(page), []); assert.deepEqual(v.sent.filter(s => !s.startsWith('GET ')), []); assert.ok(!v.sent.some(s => /github/.test(s.split(' ')[1])), 'nothing is asked from GitHub'); clean(v)
    })
    test('one press adds an agent as every other contact, not compared; then a secret is locked for exactly that key', async () => {
        const v = await visitor(), { page } = v; await open(v); const at = offer(conductor); await page.waitForSelector(at); const before = v.sent.length
        await page.focus(at + ' button'); await page.keyboard.press('Enter'); await says(page, at, /In your contacts[\s\S]*Send something/); assert.equal(await page.locator(at + ' button').count(), 1); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Send something', 'the keyboard goes on from there'); assert.equal(v.sent.length, before, 'no request')
        assert.deepEqual((await kept(page)).map(({ created, ...c }) => c), [{ fingerprint: conductor.fingerprint, publicText: conductor.key, name: conductor.name, from: 'send.sgit.ai, their key as published on GitHub', compared: null }])
        assert.match(await page.innerText(card(conductor.fingerprint)), /From\s+send\.sgit\.ai, their key as published on GitHub, 20[\s\S]*You have not compared this key with them yet/)
        await page.keyboard.press('Enter'); await says(page, '#their-key-says', new RegExp(`${conductor.fingerprint} of ${conductor.name}[\\s\\S]*not compared`)); assert.equal(page.url(), origin + '/send/')
        const link = await lockSecret(page, 'made up'); assert.match(await page.innerText('#result'), new RegExp(`Only the owner of the key ${conductor.fingerprint} \\(${conductor.name}\\) can open it`))
        await assert.rejects(send.secret.open(send.secret.fromText(link), { privateKey: maren.privateKey }), e => e.message.includes(`It needs the key ${conductor.fingerprint}`)); clean(v)
    })
    test('the second press, also in another tab, adds nothing twice; a new name shows, and after Remove it can be added again', async () => {
        const v = await visitor(), { page } = v, at = offer(conductor); await open(v); const other = await v.context.newPage(); await go(other, '/contacts/'); await other.waitForSelector(at)
        await page.locator(at + ' button').scrollIntoViewIfNeeded(); const press = await page.locator(at + ' button').boundingBox(), spot = [press.x + 60, press.y + press.height / 2]; await page.mouse.click(...spot); await says(page, at, /In your contacts/); await page.mouse.click(...spot); await page.waitForTimeout(700); assert.equal(page.url(), origin + '/contacts/', 'a double click does not leave the page'); await go(page, '/contacts/'); await says(page, '#count', /\(1\)/); assert.equal(await page.getAttribute('#ready', 'open'), null, 'whoever has contacts sees them first')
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
        await page.click(offer(lamp) + ' button'); await says(page, '#their-key-says', /Everybody can read this/); clean(v)
    })
    test('somebody who waits for a key is prepared, and is nowhere on the page or in what it loads', async () => {
        assert.deepEqual(hidden.map(p => p.name).sort(), ['Dinis Cruz', 'send.sgit.ai']); for (const p of hidden) assert.deepEqual([p.key, !!p.waits, 'fingerprint' in p], [null, true, false])
        const module = await readFile(path.join(WWW, 'assets/app/people-to-add.js'), 'utf8'); for (const w of ['Dinis Cruz', 'null', 'waits', 'private.', ...hidden.map(p => p.waits)]) assert.ok(!module.includes(w), w); assert.equal(module.match(/"key": "to\./g).length, offered.length + agents.length)
        const v = await visitor(), { page } = v; await open(v); const names = await page.locator('#ready h3, #ready h4').allInnerTexts(); for (const p of hidden) assert.ok(!names.includes(p.name)); assert.ok(!(await page.innerText('main')).includes('Dinis Cruz')); clean(v)
    })
    test('with no contacts, the send page leads to them', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await page.check('input[name=who][value=person]'); await page.click('#no-contacts a'); await page.waitForSelector(offer(conductor)); assert.equal(page.url(), origin + '/contacts/#ready'); assert.ok(await page.isVisible(offer(conductor)))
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
            ['the same twice', l => { l.push(structuredClone(l[0])) }, /the same key as send-conductor/], ['the same name', l => { l[1].name = l[0].name.toUpperCase() }, /the same name as/], ['a test agent', l => { l[0].key = lamp.publicKey; l[0].fingerprint = lamp.fingerprint }, /the same key as the test agent Lamp/],
            ['a fingerprint with no key', l => { l[last(l)].fingerprint = maren.print }, /the fields are not/], ['nobody says for what it waits', l => { delete l[last(l)].waits }, /the fields are not/], ['a file somewhere else', l => { l[0].published.repository = 'somebody/else' }, /published does not name/]]) { const [code, says] = await check(change); assert.equal(code, 1, what); assert.match(says, want, what) }
        const read = (text, agent) => spawnSync('python3', ['-c', 'import sys, json; sys.path.insert(0, sys.argv[1]); import people; print(people.key_from(sys.stdin.read(), sys.argv[2])[1])', path.join(ROOT, 'tools'), agent], { input: all(text), encoding: 'utf8' }), whole = { agent: 'made@up', status: 'active', fingerprint: maren.print, bundle: { encrypt: maren.pem, fingerprint: maren.print } }
        assert.equal(read(whole, 'made@up').stdout.trim(), maren.print); for (const [change, want] of [[{ status: 'retired' }, /its status is retired/], [{ agent: 'x@y' }, /the file is for x@y/], [{ fingerprint: second.print }, /the file says another one/]]) assert.match(read({ ...whole, ...change }, 'made@up').stderr, want)
        await rm(folder, { recursive: true })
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
        await open(v); await shot('1-empty'); await added(page, maren.text, NAME); await page.fill('#key-text', lamp.publicKey); await page.waitForSelector('#new-name', { timeout: WAIT }); await shot('2-agent'); await page.click('#keep'); await says(page, '#count', /\(2\)/)
        await add(page, second.text, NAME); await says(page, '#new-says', /another key/); await shot('3-changed'); await page.fill('#key-text', maren.short); await says(page, '#add-says', /private key/); await page.click(card(maren.print) + ' button:text("Rename")'); await shot('4-private-and-rename')
        await toSend(page); await page.check('input[name=who][value=person]'); await page.selectOption('#contact', maren.print); await says(page, '#their-key-says', /not compared/); await shot('5-send'); await page.fill('#their-key', second.text); await says(page, '#their-key-says', new RegExp(second.print)); await shot('6-keep'); await page.selectOption('#contact', lamp.fingerprint); await says(page, '#their-key-says', /Everybody can read this/); await shot('7-agent')
        await lockSecret(page, 'made up'); await shot('8-agent-result'); clean(v)
    })
})
