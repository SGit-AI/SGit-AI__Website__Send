/* test_open_letter.mjs: "Write a letter" on /use-cases/write-to-each-other/ (Issues__Send #1127). Somebody new writes at once and has a picture to send, with no
 * wait for anybody. The page says in one line that whoever has the picture can open it, and never says "alone" of it. The draft stays in the tab after a reload. The picture
 * opens on /open/ as "A letter for you", with one next step, "Write one back". In English and in Portuguese, at 390 pixels. Every word in it is made up.
 *   node --test tests/test_open_letter.mjs   (see browser.mjs) */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, go, saved } from './browser.mjs'
import { english, pt } from './lang.mjs'

before(start); after(end)
const PHONE = { width: 390, height: 844 }, LETTER = 'Dear Maren,\nThe spare key is with the neighbour.\nSee you on Friday.'
const ready = page => page.waitForSelector('#lo-pic[data-state=ready]', { timeout: WAIT })

for (const [lang, at, options] of [['English', '', {}], ['Portuguese', '/pt', { locale: 'pt-PT' }]]) test(`${lang}, 390 px: write a letter at once, see who can open it, keep the draft over a reload, and the picture opens as a letter with "Write one back"`, async () => {
    const v = await visitor({ ...options, viewport: PHONE }), { page } = v
    await go(page, `${at}/use-cases/write-to-each-other/`)
    for (const id of ['#letter-new', '#letter-start', '#letter-open']) { const b = await page.locator(id).boundingBox(); assert.ok(b && b.y >= 0 && b.y + b.height <= PHONE.height && b.x + b.width <= PHONE.width, `${id} in the first screen: ${JSON.stringify(b)}`) }
    await page.click('#letter-new'); await page.waitForSelector('#lo-text', { timeout: WAIT }); await page.fill('#lo-text', LETTER); await ready(page)
    const who = 'Whoever has the picture can open it'
    assert.equal(await page.locator('#lo-who strong').textContent(), lang === 'English' ? who : pt(who))
    if (lang === 'English') assert.doesNotMatch(await page.locator('body').innerText(), /\balone\b/i, 'never "alone" on a page with a letter that others can open')
    else assert.deepEqual(await english(page), [], 'no English word with the letter written')
    const file = await saved(page, () => page.click('#lo-save')); assert.equal(file.name, 'a-letter-for-you.png')
    await page.reload(); await page.waitForSelector('#lo-text', { timeout: WAIT }); assert.equal(await page.inputValue('#lo-text'), LETTER, 'the draft stays in this tab')
    await page.click('#lo-clear'); assert.equal(await page.inputValue('#lo-text'), ''); await page.reload(); await page.waitForSelector('#letter-new', { timeout: WAIT }); assert.equal(await page.locator('#lo-text').count(), 0, 'an empty draft is not kept')
    const b = await visitor({ ...options, viewport: PHONE }); await go(b.page, "/open/"); await b.page.setInputFiles('#open-picture', { name: 'letter.png', mimeType: 'image/png', buffer: file.body })
    await b.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await b.page.locator('#read-text').textContent(), LETTER)
    const back = b.page.locator('#read-next-link'), words = 'Write one back'; await back.waitFor({ timeout: WAIT })
    assert.equal(await back.innerText(), lang === 'English' ? words : pt(words)); assert.equal(await back.getAttribute('href'), `${at}/use-cases/write-to-each-other/`)
    assert.equal(await b.page.locator('#read-label').textContent(), lang === 'English' ? 'A letter for you' : pt('A letter for you'))
    await Promise.all([b.page.waitForURL(`**${at}/use-cases/write-to-each-other/`, { timeout: WAIT }), back.click()]); await b.page.waitForSelector('#lo-text', { timeout: WAIT })
    await v.context.close(); await b.context.close()
})

for (const [lang, at, options] of [['English', '', {}], ['Portuguese', '/pt', { locale: 'pt-PT' }]]) test(`${lang}: the length under "How long can a letter be?" is the one that the box takes, and the longest letter opens`, async () => {
    const v = await visitor({ ...options, viewport: PHONE }), { page } = v
    await go(page, `${at}/use-cases/write-to-each-other/`)
    const said = (await page.locator('#help details').allTextContents()).filter(t => /800 bytes/.test(t)); assert.equal(said.length, 1, 'one answer names the lengths')
    const [most, one] = [...said[0].matchAll(/(\d[\d,\s]*) bytes/g)].map(m => Number(m[1].replace(/\D/g, ''))); assert.deepEqual([most, one], [1400, 800])
    const longest = 'á'.repeat(100) + 'word '.repeat(240).trimEnd() + '.'; assert.equal(Buffer.byteLength(longest), most)
    await page.click('#letter-new'); await page.waitForSelector('#lo-text', { timeout: WAIT }); await page.fill('#lo-text', longest); await ready(page)
    const file = await saved(page, () => page.click('#lo-save'))
    await page.fill('#lo-text', longest + '!'); await page.waitForFunction(() => document.querySelector('#lo-save').disabled && document.querySelector('#lo-says').textContent, null, { timeout: WAIT })
    const b = await visitor({ ...options, viewport: PHONE }); await go(b.page, '/open/'); await b.page.setInputFiles('#open-picture', { name: 'letter.png', mimeType: 'image/png', buffer: file.body })
    await b.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await b.page.locator('#read-text').textContent(), longest)
    await v.context.close(); await b.context.close()
})
