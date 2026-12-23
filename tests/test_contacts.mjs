/* test_contacts.mjs: the contacts (issue 241), on /contacts/ and on /send/. Every name, secret and key here is made up.
 *
 *   node --test tests/test_contacts.mjs
 *
 * See browser.mjs for what it needs. It prints SKIP when that is missing, and CI treats a skip as a failure. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, says, picture, agentFile, saved, look, go, toSend, lockSecret, send, agents, origin, api, WAIT } from './browser.mjs'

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
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`${colorScheme}, ${width} px: no sideways scroll, and the accessibility check`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), { page } = v, shot = n => look(page, `contacts-${colorScheme}-${width}-${n}`)
        await open(v); await shot('1-empty'); await added(page, maren.text, NAME); await page.fill('#key-text', lamp.publicKey); await page.waitForSelector('#new-name', { timeout: WAIT }); await shot('2-agent'); await page.click('#keep'); await says(page, '#count', /\(2\)/)
        await add(page, second.text, NAME); await says(page, '#new-says', /another key/); await shot('3-changed'); await page.fill('#key-text', maren.short); await says(page, '#add-says', /private key/); await page.click(card(maren.print) + ' button:text("Rename")'); await shot('4-private-and-rename')
        await toSend(page); await page.check('input[name=who][value=person]'); await page.selectOption('#contact', maren.print); await says(page, '#their-key-says', /not compared/); await shot('5-send'); await page.fill('#their-key', second.text); await says(page, '#their-key-says', new RegExp(second.print)); await shot('6-keep'); await page.selectOption('#contact', lamp.fingerprint); await says(page, '#their-key-says', /Everybody can read this/); await shot('7-agent')
        await lockSecret(page, 'made up'); await shot('8-agent-result'); clean(v)
    })
})
