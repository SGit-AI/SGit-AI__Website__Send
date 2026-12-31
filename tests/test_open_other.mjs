/* test_open_other.mjs: somebody tries Send alone, with two personas in one browser (Issues__Send #844, from #966). What was made for the one is opened in a tab of the other: Open says whose it is, and one press
 * goes on as them. A message to a person is called a message, on the way out and on the way in.
 *   SEND_API=<checkout> node --test tests/test_open_other.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, go, saved, picture, says, look, WAIT, toOpen, give, toSend } from './browser.mjs'
import { pt } from './lang.mjs'

const TEXT = 'Made up: dinner at eight on Friday'
const chip = page => page.evaluate(async () => (await import('/assets/app/accounts.mjs')).current()?.name ?? null)
const persona = async (page, ends = 'never') => { await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); if (ends !== 'never') { await page.click('#how-long summary'); await page.check(`input[name=ends][value=${ends}]`) } await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); return chip(page) }
const cardOf = async page => { await go(page, '/keys/'); await page.waitForSelector('#my-key', { timeout: WAIT }); return (await saved(page, () => page.getByRole('button', { name: 'Save the picture' }).first().click())).body }
const know = async (page, card, name) => { await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#key-picture', picture(card)); await page.waitForSelector('main input[type=text]:visible', { timeout: WAIT }); await page.locator('main input[type=text]:visible').first().fill(name); await page.getByRole('button', { name: /^Save this contact/ }).click(); await page.getByText(`Write to ${name}`).first().click(); await page.waitForURL('**/send/**'); await page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT }) }

describe('for another persona of this browser', () => {
    let v, page, ana, bruno, message, words
    before(async () => { await start(); v = await visitor(); page = v.page; ana = await persona(page); const card = await cardOf(page); bruno = await persona(page); assert.notEqual(ana, bruno); await know(page, card, 'Ana Made-Up') }, { timeout: 2 * WAIT }); after(end)

    test('on the way out it is a message, and with nobody chosen the words of the page come back', async () => {
        assert.match(await page.innerText('#to-notice'), /Write a message or choose a file/); assert.equal(await page.innerText('#stage-title'), 'Write to Ana Made-Up'); assert.equal(await page.getAttribute('#start-text', 'placeholder'), 'or write a message')
        await page.fill('#start-text', TEXT); await page.waitForSelector('#send-form[data-stage="secret"]', { timeout: WAIT }); assert.equal(await page.innerText('label[for=secret-text]'), 'Your message'); await page.waitForSelector('#live-save:visible', { timeout: WAIT }); await page.waitForTimeout(500)
        message = (await saved(page, () => page.click('#live-save'))).body; await page.waitForSelector('#sent-name', { timeout: WAIT }); assert.match(await page.innerText('#sent-name'), /^Your message is encrypted/); words = await page.inputValue('#locked-text'); assert.match(await page.inputValue('#message'), /^I sent you a message as a picture/); await look(page, 'other-sent')
        await page.evaluate(() => location.assign('/send/')); await page.waitForSelector('#start-text', { timeout: WAIT }); await page.waitForLoadState('networkidle'); assert.equal(await page.getAttribute('#start-text', 'placeholder'), 'or type a secret')
    })
    test('a message in a picture: whose it is, by name, and after one press it is open, in this tab as them', async () => {
        await toOpen(page); await page.setInputFiles('#open-picture', picture(message)); await says(page, '#other-persona', new RegExp(`This is for ${ana}, another persona of this browser`)); assert.equal(await page.locator('#no-key').count(), 0); assert.match(await page.innerText('main'), /Somebody sent you a message/)
        assert.ok(!(await page.innerText('main')).includes(TEXT), 'nothing is opened before the change'); await look(page, 'other-open')
        await page.click('#go-on-as'); await page.waitForSelector('#secret-text', { timeout: WAIT }); assert.equal(await page.innerText('#secret-text'), TEXT); assert.equal(await chip(page), ana); assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'the note is gone')
    })
    test('signed out: the same, for a persona of this browser', async () => {
        await page.evaluate(async () => { const a = await import('/assets/app/accounts.mjs'); a.leave(a.current().id) }); await toOpen(page); await page.setInputFiles('#open-picture', picture(message)); await says(page, '#other-persona', new RegExp(`This is for ${ana}, a persona of this browser`)); await page.click('#go-on-as'); await page.waitForSelector('#secret-text', { timeout: WAIT }); assert.equal(await chip(page), ana)
    })
    test('given to Send, in a picture or as text: it opens with no second press when its key is in this browser, and is asked about when not', async () => {
        const as = name => page.evaluate(b => import('/assets/app/accounts.mjs').then(a => a.use(a.list().find(x => x.name === b).id)), name)
        for (const [who, what, at] of [[ana, message, '#secret-text'], [ana, words, '#secret-text'], [bruno, message, '#other-persona'], [bruno, words, '#other-persona']]) {
            await as(who); await toSend(page); if (typeof what === 'string') await give(page, 'paste', what); else await page.setInputFiles('#file', picture(what)); await page.waitForURL('**/open/', { timeout: WAIT }); await page.waitForSelector(at, { timeout: WAIT })
        }
        const s = await visitor(); await toSend(s.page); await s.page.setInputFiles('#file', picture(message)); await says(s.page, '#picture', /This is one of our pictures[^]*Open it/); await s.page.waitForTimeout(800); assert.equal(new URL(s.page.url()).pathname, '/send/', 'it may be one to send on'); await toSend(s.page); await give(s.page, 'paste', words); await says(s.page, '#open-card', /This is an encrypted text of Send/); await s.page.waitForTimeout(800); assert.equal(new URL(s.page.url()).pathname, '/send/'); await s.context.close()
    })
    test('a file for the other persona, whole in its picture: the change, and the picture once more', async () => {
        await page.evaluate(b => import('/assets/app/accounts.mjs').then(a => a.use(a.list().find(x => x.name === b).id)), bruno); await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); await page.evaluate(() => { for (const d of document.querySelectorAll('main details')) d.open = true }); await page.click('main button[aria-label="Send to Ana Made-Up"]'); await page.waitForSelector('#to-notice:not(.hidden)', { timeout: WAIT })
        await page.setInputFiles('#file', { name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up list') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.waitForSelector('#go:visible:not([disabled])', { timeout: WAIT }); await page.click('#go'); await page.waitForSelector('#file-picture', { timeout: WAIT }); const file = (await saved(page, () => page.click('#give-save'))).body
        await toOpen(page); await page.setInputFiles('#open-picture', picture(file)); await says(page, '#other-persona', new RegExp(`This is for ${ana}[^]*give the picture again`)); await page.click('#go-on-as'); await page.waitForLoadState('networkidle'); await page.waitForFunction(() => !document.querySelector('#other-persona'), null, { timeout: WAIT }); assert.equal(await chip(page), ana)
        await page.setInputFiles('#open-picture', picture(file)); await says(page, 'main', /list\.txt/)
    })
    test('a persona of one tab keeps its tab: the other opens in a new one, and nothing of it ends', async () => {
        const t = await v.context.newPage(), cleo = await persona(t, 'tab'); await toOpen(t); await t.setInputFiles('#open-picture', picture(message)); await says(t, '#other-persona', /It opens in a new tab, because the persona of this tab would end/)
        const [next] = await Promise.all([v.context.waitForEvent('page'), t.click('#go-on-as')]); await next.waitForLoadState('networkidle'); assert.equal(await chip(next), ana); assert.equal(await chip(t), cleo); await next.setInputFiles('#open-picture', picture(message)); await next.waitForSelector('#secret-text', { timeout: WAIT }); await next.close(); await t.close()
    })
    test('in Portuguese too, and a stranger still reads that the key is not in this browser', async () => {
        await page.evaluate(b => import('/assets/app/accounts.mjs').then(a => a.use(a.list().find(x => x.name === b).id)), bruno); await go(page, '/open/?lang=pt'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#open-picture', picture(message)); await says(page, '#other-persona', new RegExp(`${pt('This is for {}, another persona of this browser.', ana)}[^]*${pt('Go on as {}', ana)}`)); await look(page, 'other-pt')
        const s = await visitor(); await toOpen(s.page); await s.page.setInputFiles('#open-picture', picture(message)); await says(s.page, '#no-key', /This message is encrypted for one person, and their key is not in this browser/); assert.equal(await s.page.locator('#other-persona').count(), 0)
        assert.deepEqual([...v.faults, ...s.faults], []); await s.context.close()
    })
})
