/* test_demo.mjs: "Open it as Crumb", for a demo (issue 331): both sides of Send in one browser, and no way in for any other private key.
 *
 *   node --test tests/test_demo.mjs          PART=send, open or keys runs one part. The settings are those of browser.mjs: SEND_API, AXE, SHOTS */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, says, saved, look, go, toSend, toOpen, openText, lockSecret, lockedText, picture, give, agents, send, asFile } from './browser.mjs'
import { oldLink } from './old-link.mjs'
import { parts } from './stop.mjs'

const TEXT = 'Bread at noon. Made up.', crumb = agents.find(a => a.id === 'crumb'), KEYS = /test-private-keys\.js/, { skip } = parts('send', 'open', 'keys')
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' }
before(start, { timeout: WAIT }); after(end)
const loaded = v => v.sent.filter(r => KEYS.test(r)).length
const toAgent = async (page, agent) => { await toSend(page, '#' + agent.publicKey); await page.waitForSelector('#their-print', { timeout: WAIT }) }
const sendFile = async (page, file) => { await toAgent(page, crumb); await asFile(page); await page.setInputFiles('#file', file); await page.click('#go'); await page.waitForSelector('#both-sides', { timeout: WAIT }) }
const kept = page => page.evaluate(async () => { const { myKeys } = await import('/assets/app/keystore.js'); return myKeys.list() })
/** Both sides are on the screen together, under the bar at the top. */
const oneGlance = async page => { await page.waitForTimeout(300); assert.ok(await page.evaluate(() => { const r = document.querySelector('.sides').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height < innerHeight - 70 }), 'both sides at one glance') }

describe('/send/ and a use case', { concurrency: 2, skip: skip('send') }, () => {
    for (const [i, agent] of agents.entries()) test(`a secret for ${agent.name} opens beside what others have, with one press and one browser`, async () => {
        const v = await visitor(i ? {} : PHONE), { page } = v; await toAgent(page, agent); await lockSecret(page, TEXT)
        await says(page, '#others-side', /They can read it too\. The key of a test agent is public/); assert.match(await page.innerText('#side-others'), /Everybody else\s+has the key too/); assert.doesNotMatch(await page.innerText('main'), /cannot read it/, 'a test agent: nothing says it cannot be read (#950)'); assert.match(await page.innerText('#goes'), /is a test agent, and its key is public: everybody can read it/); assert.equal(await page.locator('#others-side canvas').count(), 1); assert.equal(loaded(v), 0, 'the keys load only after the press')
        const go = page.locator('#open-as'); assert.equal(await go.innerText(), `Open it as ${agent.name}`); await go.click(); await page.waitForSelector('#agent-text', { timeout: WAIT }); await oneGlance(page)
        assert.equal(await page.innerText('#agent-text'), TEXT); await says(page, '#agent-side', /Read from the picture/); assert.equal(await page.evaluate(() => document.activeElement.id), 'agent-text'); assert.equal(loaded(v), 1); await look(page, 'demo-send-' + agent.id)
        assert.deepEqual(await kept(page), [], 'the key is not kept'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('another drawing is the one that others have, and the one that Crumb reads', async () => {
        const v = await visitor(), { page } = v; await toAgent(page, crumb); await lockSecret(page, TEXT); const small = () => page.evaluate(() => document.querySelector('.small-picture').toDataURL()), was = await small()
        await page.click('#drawings summary'); await page.locator('#drawings [name=artwork]').nth(1).check({ timeout: WAIT }); await says(page, '#picture-says', /other drawing now/); assert.notEqual(await small(), was)
        await page.click('#open-as'); await says(page, '#agent-text', /Bread at noon/); assert.deepEqual(v.faults, [])
    })
    test('a file: its name and what is in it on one side, an encrypted file on the other, and no download is counted', async () => {
        const v = await visitor({ token: true }), { page } = v; await sendFile(page, { name: 'menu <b>.txt', mimeType: 'text/plain', buffer: Buffer.from(TEXT) }); await says(page, '#others-side', /They can open it too\. The key of a test agent is public\.[\s\S]*Not its name/); assert.doesNotMatch(await page.innerText('#others-side'), /cannot/); assert.ok(!(await page.innerText('#others-side')).includes('menu'))
        const before = v.sent.length; await page.click('#open-as'); await says(page, '#agent-side', /menu <b>\.txt[\s\S]*Bread at noon/); await oneGlance(page); const got = await saved(page, () => page.click('#save-agent-file')); assert.equal(String(got.body), TEXT)
        assert.ok(v.sent.slice(before).filter(r => !r.includes(' blob:') && !/^GET \S+\/assets\/app\/badge[\w-]*\.js /.test(r)).every(r => KEYS.test(r)), `only the keys were asked for, and the badges of our own page, which may come late: ${v.sent.slice(before).map(r => r.slice(0, 120)).join('; ')}`); await look(page, 'demo-file')
        await page.click('#again'); await sendFile(page, { name: 'photo.webp', mimeType: 'image/webp', buffer: await readFile(path.join(ROOT, 'website/assets/designs/1.webp')) }); await page.click('#open-as'); await page.waitForSelector('.agent-picture', { timeout: WAIT }); assert.deepEqual(v.faults, [])
    })
    test('the page for one person shows both sides too', async () => {
        const v = await visitor(PHONE), { page } = v; await go(page, '/use-cases/for-one-person/#' + crumb.publicKey); await page.waitForSelector('#their-print', { timeout: WAIT }); await page.fill('#secret-text', TEXT); await lockedText(page); await page.click('#open-as'); await says(page, '#agent-text', /Bread at noon/); await oneGlance(page); await look(page, 'demo-case'); assert.deepEqual(v.faults, [])
    })
})
describe('/open/', { concurrency: 2, skip: skip('open') }, () => {
    test('a picture and the encrypted text for Crumb offer it, and the answer says whose key it was', async () => {
        const a = await visitor(); await toAgent(a.page, crumb); const text = await lockSecret(a.page, TEXT), { body } = await saved(a.page, () => a.page.click('#save-picture'))
        for (const way of ['picture', 'text']) {
            const v = await visitor(way === 'text' ? PHONE : {}), { page } = v; if (way === 'text') await openText(page, text); else { await toOpen(page); await give(page, 'drop', picture(body)) }
            await page.waitForSelector('#open-as', { timeout: WAIT }); assert.equal(loaded(v), 0); await says(page, '#others-side', /can read it too/); assert.doesNotMatch(await page.innerText('#others-side'), /cannot/); assert.equal(await page.locator('#backup-file').count(), 0, 'a test agent has no backup'); await look(page, 'demo-asks-' + way); await page.click('#open-as'); await page.waitForSelector('#reveal', { timeout: WAIT }); assert.match(await page.innerText('#open-box'), /The key of Crumb opened it, a test agent\. Everybody has that key/)
            assert.equal(await page.innerText('#secret-text'), TEXT); await page.click('#reveal'); assert.equal(await page.innerText('#secret-text'), 'Hidden'); await look(page, 'demo-open-' + way); await page.click('#close-secret'); assert.ok(!(await page.innerText('main')).includes(TEXT))
            assert.deepEqual(await kept(page), []); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('a file for Crumb opens too, and both sides are there', async () => {
        const a = await visitor({ token: true }); await sendFile(a.page, { name: 'menu.txt', mimeType: 'text/plain', buffer: Buffer.from(TEXT) }); const link = new URL(await oldLink(a.page)), v = await visitor(PHONE), { page } = v; await go(page, link.pathname + link.hash); await page.waitForSelector('#open-as', { timeout: WAIT })
        await page.click('#open-as'); await says(page, '#agent-text, #file-text', /Bread/); const got = await saved(page, () => page.click('#save-agent-file')); assert.equal(got.name, 'menu.txt'); assert.equal(String(got.body), TEXT); await says(page, '#agent-side', /menu\.txt[\s\S]*Bread/); await says(page, '#others-side', /an encrypted file of/); await oneGlance(page); await look(page, 'demo-open-file'); assert.deepEqual(v.faults, [])
    })
    test('#882: signed for a test agent whose key card is a contact, it opens as that agent, here and in another browser', async () => {
        const card = picture(await readFile(path.join(ROOT, 'website/static/agents/read/pictures/p07.png'))), a = await visitor(), { page } = a, contact = async p => { await toOpen(p); await give(p, 'drop', card); await p.waitForSelector('#swap-my-name', { timeout: WAIT }); await p.fill('#swap-my-name', 'Ada Made-Up'); await p.click('#swap-answer'); await p.waitForSelector('#save-answer', { timeout: WAIT }) }
        await contact(page); const pictureOf = async way => { await toSend(page); if (way === 'file') { await page.setInputFiles('#file', { name: 'menu.txt', mimeType: 'text/plain', buffer: Buffer.from(TEXT) }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]') } else await page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) })
            await page.evaluate(() => { document.querySelector('#more').open = true }); await page.check('input[name=who][value=person]'); await page.selectOption('#contact', { index: 1 }); if (way === 'file') { await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); return (await saved(page, () => page.click('#give-save'))).body } await lockSecret(page, TEXT); return (await saved(page, () => page.click('#save-picture'))).body }
        for (const way of ['file', 'words']) { const body = await pictureOf(way), b = await visitor()
            for (const p of [page, b.page]) { await toOpen(p); await give(p, 'drop', picture(body)); await p.waitForSelector('#open-as', { timeout: WAIT }); await p.click('#open-as'); await says(p, '#file-text, #agent-text, #secret-text', /Bread at noon/); assert.equal(await p.locator('#signed-by').count(), 0, 'whose key signed it is not known here, and nothing says that it was changed') } assert.deepEqual(b.faults, []); await b.context.close() }
        assert.deepEqual(a.faults, [])
    })
})
describe('the keys', { concurrency: 2, skip: skip('keys') }, () => {
    test('no other private key can be used: not for a real person, not by asking the module, and a pasted one is refused', async () => {
        const pair = await send.keys.makeKeyPair(), print = await send.keys.fingerprint(pair.publicKey), to = await send.keys.publicKeyText(pair.publicKey), v = await visitor(), { page } = v
        await toSend(page, '#' + to); await page.waitForSelector('#their-print', { timeout: WAIT }); const text = await lockSecret(page, TEXT); assert.equal(await page.locator('#open-as, .demo').count(), 0)
        await openText(page, text); await page.waitForSelector('#no-key', { timeout: WAIT }); assert.equal(await page.locator('#open-as, .demo').count(), 0); assert.equal(await page.locator('#backup-file').count(), 1); assert.equal(loaded(v), 0)
        const answers = await page.evaluate(async ([print, mine]) => { const { agentKey } = await import('/assets/app/as-agent.js'), { TEST_PRIVATE_KEYS } = await import('/assets/app/test-private-keys.js'), send = await (await import('/assets/app/api.js')).loadApi()
            const no = []; for (const p of [print, '', undefined, 'constructor', '__proto__', mine]) no.push(await agentKey(send, p).then(() => 'opened', e => e.code)); return { no, has: Object.keys(TEST_PRIVATE_KEYS) } }, [print, await send.keys.privateKeyText(pair.privateKey)])
        assert.deepEqual(answers.no, Array(6).fill('EPERSON')); assert.deepEqual(answers.has.sort(), agents.map(a => a.fingerprint).sort())
        await page.fill('#manual', await send.keys.privateKeyText(pair.privateKey)); await page.click('#open-it'); await says(page, '#open-box', /That was a private key/); assert.deepEqual(v.faults, [])
    })
    test('when the keys do not load, it says so, and a second press can work', async () => {
        const v = await visitor(), { page } = v; await toAgent(page, crumb); await lockSecret(page, TEXT)
        await v.context.route('**/test-private-keys.js', r => r.abort()); await page.click('#open-as'); await says(page, '#agent-side [role=alert]', /did not load/); assert.ok(await page.isEnabled('#open-as'))
    })
})
describe('in Portuguese', { skip: skip('send') }, () => {
    test('the two sides for a test agent are all in Portuguese, the heading of everybody else too (Issues__Send #950)', async () => {
        const v = await visitor(), { page } = v; await go(page, '/pt/send/#' + crumb.publicKey); await page.waitForSelector('#their-print', { timeout: WAIT })
        await page.fill('#secret-text', TEXT); await page.click('#go'); await page.waitForSelector('#both-sides', { timeout: WAIT })
        const heading = await page.innerText('#side-others'); assert.ok(await page.isVisible('#side-others')); const PT = JSON.parse(await readFile(path.join(ROOT, 'website/lang/pt/shared.json'), 'utf8')); assert.equal(heading.replace(/\s+/g, ' '), `${PT['Everybody else']} ${PT['has the key too']}`); assert.doesNotMatch(await page.innerText('#both-sides'), /Everybody|They can|has the key/)
        await v.context.close()
    })
})
