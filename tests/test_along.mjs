/* test_along.mjs: "Your key goes with it, so they can answer", for a contact with a key card (Issues__Send #844, on the terms of cl-1.security.semgrep). Two people with a browser each, and two personas in one.
 *   SEND_API=<checkout> node --test tests/test_along.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { start, end, visitor, go, saved, picture, says, look, WAIT, ROOT, origin, send, toOpen, give, toSend } from './browser.mjs'
import { pt } from './lang.mjs'

const TEXT = 'Made up: dinner at eight on Friday', BACK = 'Made up: yes, at eight'
const persona = async (page, name) => { await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); await page.evaluate(n => import('/assets/app/accounts.mjs').then(a => a.rename(a.current().id, n)), name); return page.evaluate(() => import('/assets/app/accounts.mjs').then(a => a.current().name)) }
const cardOf = async page => { await go(page, '/keys/'); await page.waitForSelector('#my-key', { timeout: WAIT }); return (await saved(page, () => page.getByRole('button', { name: 'Save the picture' }).first().click())).body }
const know = async (page, card, name) => { await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#key-picture', picture(card)); await page.waitForSelector('main input[type=text]:visible', { timeout: WAIT }); await page.locator('main input[type=text]:visible').first().fill(name); await page.getByRole('button', { name: /^Save this contact/ }).click(); await page.getByText(`Write to ${name}`).first().waitFor({ timeout: WAIT }) }
const people = page => page.evaluate(() => import('/assets/app/keystore.js').then(k => k.contacts.list())), keys = page => page.evaluate(() => import('/assets/app/keystore.js').then(k => k.myKeys.list()).then(l => l.filter(x => x.card).length))          // a persona has a key from the start; the card and the key that signs come when they are needed
/** To Send with this contact chosen, and a message typed. */
async function write(page, name, text = TEXT) {
    await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); await page.evaluate(() => { for (const d of document.querySelectorAll('main details')) d.open = true }); await page.click(`main button[aria-label="Send to ${name}"]`); await page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT })
    if (text !== null) { await page.fill('#start-text', text); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT }) }
    await page.waitForSelector('#along', { state: 'attached', timeout: WAIT })
}
const out = async page => { await page.waitForSelector('#live-save:visible', { timeout: WAIT }); await page.waitForTimeout(500); const got = (await saved(page, () => page.click('#live-save'))).body; await page.waitForSelector('#sent-name', { timeout: WAIT }); return got }
const open = async (page, png) => { await toOpen(page); await page.setInputFiles('#open-picture', picture(png)) }
const A_PERSON = /They will also know a later message from this persona by it\. How long they keep it is up to them\./

describe('a message to a contact, and an answer to it', () => {
    let a, b, ana, ben, quiet, loud
    before(async () => { await start(); a = await visitor(); b = await visitor(); ana = await persona(a.page, 'Ana Made-Up'); ben = await persona(b.page, 'Ben Made-Up'); await know(a.page, await cardOf(b.page), 'Ben of the choir') }, { timeout: 3 * WAIT }); after(end)

    test('for a person the tick starts off, in sight beside the button that sends, and promises nothing on how long they keep it', async () => {
        const { page } = a; await write(page, 'Ben of the choir'); await page.waitForSelector('#card-along', { timeout: WAIT }); assert.equal(await page.isChecked('#card-along'), false)
        assert.equal(await page.evaluate(() => { const box = document.querySelector('#along'); return box.nextElementSibling.id === 'go-row' && !box.closest('details') }), true); assert.ok(await page.isVisible('#card-along'))
        assert.match(await page.innerText('#along-note'), A_PERSON); assert.doesNotMatch(await page.innerText('#along'), /30 days|until your conversation/); assert.match(await page.innerText('#along-without'), /^Without it, they cannot answer/); assert.equal(await keys(page), 0, 'no card is made for a look'); await look(page, 'along-off')
        quiet = await out(page); assert.equal(await keys(page), 0, 'and none for a message without it'); assert.equal((await people(page))[0].gave, undefined)
        await open(b.page, quiet); await b.page.waitForSelector('#secret-text', { timeout: WAIT }); assert.equal(await b.page.innerText('#secret-text'), TEXT); assert.equal(await b.page.locator('#brought').count(), 0)
    })
    test('with the tick: a card is made at the press and goes with it, and the next time the tick starts on', async () => {
        const { page } = a; await write(page, 'Ben of the choir'); await page.check('#card-along'); assert.equal(await page.innerText('#along-without'), ''); assert.equal(await keys(page), 0); assert.equal((await people(page))[0].gave, undefined, 'a tick is not a sending')
        loud = await out(page); assert.equal(await keys(page), 1); await page.waitForFunction(() => import('/assets/app/keystore.js').then(k => k.contacts.list()).then(l => !!l[0].gave), null, { timeout: WAIT })
        await write(page, 'Ben of the choir'); await page.waitForSelector('#card-along', { timeout: WAIT }); assert.equal(await page.isChecked('#card-along'), true); await page.uncheck('#card-along'); assert.equal(await page.innerText('#along-without'), '', 'they have it already')
    })
    test('on Open: what they call themselves, not compared yet; nothing is kept before a press', async () => {
        const { page } = b; await open(page, loud); await says(page, '#signed-by', new RegExp(`^From somebody who calls themselves ${ana}, not compared yet\\.`)); assert.equal(await page.innerText('#secret-text'), TEXT); assert.equal(await page.getAttribute('#signed-by', 'data-state'), 'brought'); assert.ok((await page.getAttribute('#signed-by', 'class')).includes('sg-warn'))
        assert.match(await page.innerText('#brought'), /Their key came with it, so you can answer/); assert.equal((await people(page)).length, 0); await look(page, 'along-open')
    })
    test('"Write back" keeps them, not compared, and their answer opens where it began, as an answer of a contact', async () => {
        const { page } = b; await page.click('#brought-back'); await page.waitForSelector('#letter-write', { timeout: WAIT }); await says(page, '#brought-says', new RegExp(`Kept in your contacts as ${ana}, not compared yet`)); const [c] = await people(page); assert.equal(c.name, ana); assert.equal(c.compared, null); assert.ok(c.card && c.echo && c.mineCard); assert.match(await page.innerText('#letter-not-compared'), /You have not checked with them that it is theirs/)
        await page.fill('#letter-write', BACK); await page.click('#letter-make'); await page.waitForSelector('#letter-save', { timeout: WAIT }); const letter = (await saved(page, () => page.click('#letter-save'))).body
        await open(a.page, letter); await says(a.page, 'main', new RegExp(BACK)); assert.match(await a.page.innerText('main'), /You know this key: Ben of the choir/)
        await open(page, loud); await says(page, '#signed-by', /You opened this same message before/); assert.equal(await page.locator('#brought').count(), 0, 'a contact now: the way of a contact'); assert.ok(await page.isVisible('#secret-back'))
    })
    test('a file in its picture: the card goes along, and "Save as a contact" keeps them and no more', async () => {
        const c = await visitor(), name = await persona(c.page, 'Caro Made-Up'); await know(a.page, await cardOf(c.page), 'Caro'); const { page } = a; await write(page, 'Caro', null); assert.equal(await page.isVisible('#along'), false, 'nothing is chosen yet')
        await page.setInputFiles('#file', { name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up list') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.waitForSelector('#card-along:visible', { timeout: WAIT }); assert.equal(await page.isChecked('#card-along'), false, 'another person: off again'); await page.check('#card-along')
        await page.waitForSelector('#go:visible:not([disabled])', { timeout: WAIT }); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const gave = () => people(page).then(l => l.find(x => x.name === 'Caro').gave); assert.equal(await gave(), undefined, 'made, and not out yet')
        const file = (await saved(page, () => page.click('#give-save'))).body; await page.waitForTimeout(500); assert.ok(await gave()); await open(c.page, file); await says(c.page, 'main', /list\.txt/); await says(c.page, '#signed-by', new RegExp(`calls themselves ${ana}, not compared yet`)); await look(c.page, 'along-file')
        await c.page.click('#brought-save'); await says(c.page, '#brought-says', /Kept in your contacts/); assert.equal((await people(c.page)).length, 1); assert.equal(await c.page.locator('#letter-write').count(), 0); assert.ok(name); assert.deepEqual(c.faults, []); await c.context.close()
    })
    test('two personas of one browser: the other one can answer too', async () => {
        const v = await visitor(), { page } = v, first = await persona(page, 'Fern Made-Up'), card = await cardOf(page), second = await persona(page, 'Gale Made-Up'); await know(page, card, 'Fern'); await write(page, 'Fern'); await page.check('#card-along'); const png = await out(page)
        await open(page, png); await page.click('#go-on-as', { timeout: WAIT }); await page.waitForSelector('#secret-text', { timeout: WAIT }); assert.match(await page.innerText('#signed-by'), new RegExp(`Signed by ${second}, another persona of this browser`)); await page.click('#brought-back'); await page.waitForSelector('#letter-write', { timeout: WAIT }); assert.equal((await people(page))[0].name, second); assert.ok(first); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a card proves nothing on its own: another card beside the signature, or a broken one, is not taken; and a name that is here already keeps its key', async () => {
        const { page } = b; await go(page, '/open/')
        const got = await page.evaluate(async () => {
            const S = await import('/assets/app/signed.js'), K = await import('/assets/app/keystore.js'), kc = await import('/assets/secret/key-card.mjs'), send = await (await import('/assets/app/api.js')).loadApi()
            const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
            const person = async name => { const pair = await send.keys.makeKeyPair(), signing = await kc.makeSigningKey(), card = await kc.makeCard({ encryptKey: pair.publicKey, signing, name }); return { card, signing, read: await kc.readCard(card) } }
            const me = (await K.myKeys.list())[0], to = await kc.readCard(un(me.card)), eve = await person('Eve Made-Up'), dan = await person('Dan Made-Up'), text = 'made up', out = {}
            const make = async (who, card) => { const { bytes } = await kc.signRecord({ send, signer: who.signing, from: who.read, to, content: new TextEncoder().encode(`\n${text}`), purpose: 'secret' }); return `${b64(bytes)}\n${card}\n\n${text}` }
            const see = async (sealed, outer = S.WITH_CARD) => { const s = await S.unwrap(send, sealed, null, outer); return { state: s.state, text: s.text, name: s.name ?? null, brought: s.brought?.card.name ?? null } }
            const broken = eve.card.slice(); broken[broken.length - 3] ^= 1
            out.right = await see(await make(eve, b64(eve.card))); out.other = await see(await make(eve, b64(dan.card))); out.broken = await see(await make(eve, b64(broken))); out.none = await see(await make(eve, 'x')); out.short = await see('abc')
            const changed = (await make(eve, b64(eve.card))).replace('made up', 'made app'); out.changed = await see(changed)
            const box = await (await import('/assets/app/brought.js')).box(send, { card: (await person((await K.contacts.list())[0].name)).read, bytes: new Uint8Array(), extra: {} }); out.same = box.textContent; return out
        })
        assert.deepEqual(got.right, { state: 'brought', text: 'made up', name: 'Eve Made-Up', brought: 'Eve Made-Up' }); for (const k of ['other', 'broken', 'none']) assert.deepEqual(got[k], { state: 'unknown', text: 'made up', name: null, brought: null }, k); assert.equal(got.changed.state, 'bad'); assert.equal(got.changed.brought, null); assert.equal(got.short.state, 'bad'); assert.match(got.same, /with different keys|with another key/)
    })
    test('a pasted key: it is said that they cannot answer; an agent of ours: on, with its own promise', async () => {
        const v = await visitor(), { page } = v, pair = await send.keys.makeKeyPair(), text = await send.keys.publicKeyText(pair.publicKey), secret = async () => { await toSend(page); await page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true }); await page.check('input[name=who][value=person]') }
        await secret(); await page.fill('#their-key', text); await says(page, '#along-without', /^They cannot answer this: it goes without your signature and without your key\.$/); assert.equal(await page.locator('#card-along').count(), 0); await page.check('input[name=who][value=open]'); assert.equal(await page.isVisible('#along'), false, 'nothing for whoever has the picture')
        const list = JSON.parse(await readFile(path.join(ROOT, 'website/data/people.json'), 'utf8')).people, ours = list.find(p => p.team === 'Send' && p.kind === 'agent' && p.card); await secret(); await page.waitForSelector('#our-agents:not(.hidden)', { timeout: WAIT }); await page.evaluate(() => { document.querySelector('#our-agents').open = true }); await page.click(`[data-agent="${ours.fingerprint}"]`)
        await page.waitForSelector('#card-along', { timeout: WAIT }); assert.equal(await page.isChecked('#card-along'), true); assert.match(await page.innerText('#along-note'), /^They keep it until your conversation is over, at most 30 days/); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('our small programs for agents show the message, and not the card', async () => {
        const v = await visitor(); await v.page.goto(origin + '/404.html'); const pair = await send.keys.makeKeyPair({ extractable: true }), dir = await mkdtemp(path.join(tmpdir(), 'along-')), key = path.join(dir, 'key.pem'), at = path.join(dir, 'm.txt'); await writeFile(key, await send.keys.privateKeyPem(pair.privateKey), { mode: 0o600 })
        await writeFile(at, send.secret.toText(await send.secret.seal({ text: 'cmVjb3Jk\nY2FyZA\n\nOne line,\nand more', template: 'signed-card', opens: 'person', to: pair.publicKey, endsAt: null })))
        for (const [program, file] of [['node', 'agent.mjs'], ['python3', 'agent.py']]) { const said = execFileSync(program, [path.join(ROOT, 'website/static/test-agents', file), 'open', 'm.txt', 'key.pem'], { cwd: dir, encoding: 'utf8' }); assert.match(said, /One line,\nand more/, file); assert.doesNotMatch(said, /Y2FyZA/, file) }
        await v.context.close()
    })
    test('in Portuguese too', async () => {
        const { page } = a; await write(page, 'Ben of the choir', null); await go(page, '/pt/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0 && document.querySelector('#ask-text').value, null, { timeout: WAIT }); await page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true }); await page.check('input[name=who][value=person]'); await page.waitForSelector('#contact-row:not(.hidden)', { timeout: WAIT }); await page.selectOption('#contact', (await people(page)).find(c => c.name === 'Ben of the choir').fingerprint)
        await page.waitForSelector('#card-along', { timeout: WAIT }); assert.ok((await page.innerText('#along')).includes(pt('They will also know a later message from this persona by it. How long they keep it is up to them. With a text of more than 800 bytes it does not fit.'))); await look(page, 'along-pt')
        const c = await visitor(); const name = await persona(c.page, 'Hal Made-Up'); assert.ok(name); assert.deepEqual([...a.faults, ...b.faults, ...c.faults], []); await c.context.close()
    })
})
