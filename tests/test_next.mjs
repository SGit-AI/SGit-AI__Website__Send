#!/usr/bin/env node
/* test_next.mjs: one next step after something opened, and one line for somebody who came with nothing to open (Issues__Send #606,
 * with the four conditions of cl-1.send.conductor). The button stands in the first screen of a phone, under what was opened and not
 * over it, in English and in Portuguese, also when the picture opened with words. It is not there after wrong words or after the end
 * date, and the old step of a card is gone, so that there is one next step and not two. Every secret here is made up.
 *   node --test tests/test_next.mjs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, start, end, visitor, send, api, origin, go, countSteps, WAIT } from './browser.mjs'
import { pt } from './lang.mjs'

const { seal, toText } = send.secret, PHRASE = 'maple otter lemon ridge cobalt wind', DAY = 86400000
before(start); after(end)

/** An old link to /secret/, as the page made them once: the quickest way to give that page a secret, with words or without. */
const link = async ({ template = '', words = true, now = Date.now() } = {}) => `${origin}/secret/#${toText(await seal({ text: 'A made-up note', template, opens: words ? 'passphrase' : 'open', passphrase: words ? PHRASE : undefined, endsAt: new Date(now + 7 * DAY), now }))}`          // made 10 days ago: it ended 3 days ago
const on = (page, id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: WAIT })
/** /open/ when its code runs: open.js then takes the early button away, and hears a press. A page can be there before that, on a slow line. */
const running = page => page.waitForSelector('#early', { state: 'detached', timeout: WAIT })
const PT = { locale: 'pt-PT' }, WORDS = { secret: 'Send them something back', card: 'Make one back' }

for (const [lang, options] of [['English', {}], ['Portuguese', PT]]) for (const kind of ['secret', 'card']) test(`${lang}, 390 px: after a ${kind} opened${kind === 'secret' ? ' with words' : ''}, one button, under it and in the first screen; the old step of a card is gone`, async () => {
    const v = await visitor({ ...options, viewport: { width: 390, height: 844 } }), { page } = v
    await go(page, await link(kind === 'card' ? { template: 'card', words: false } : {}))
    if (kind === 'secret') { await on(page, 'ask'); await page.fill('#phrase', PHRASE); await page.click('#ask-button') }
    await on(page, 'read'); await on(page, 'read-next')
    const next = page.locator('#read-next-link')
    const words = lang === 'English' ? WORDS[kind] : pt(WORDS[kind]); await page.waitForFunction(t => document.querySelector('#read-next-link')?.innerText === t, words, { timeout: 15000 }).catch(() => {})          // Portuguese comes a moment after the page
    const [b, text] = await Promise.all([next.boundingBox(), page.locator('#read-text').boundingBox()])
    assert.equal(await next.innerText(), words); assert.equal(await next.getAttribute('href'), kind === 'card' ? (lang === 'English' ? '/tools/cards/' : '/pt/tools/cards/') : '/secret/share/')          // the page in the language of this one (#291)
    if (kind === 'card') assert.equal((await page.request.get(new URL(await next.getAttribute('href'), page.url()).href)).status(), 200, 'and it is there')
    // its words stand in the middle of it, and it is no further from the two buttons above than they are high (issue 606)
    const at = await page.evaluate(() => { const a = document.querySelector('#read-next-link'), r = document.createRange(); r.selectNodeContents(a); const w = r.getBoundingClientRect(), b = a.getBoundingClientRect(), up = document.querySelector('#copy-secret').getBoundingClientRect(), card = up.top > b.top; return { card, second: a.classList.contains('second'), above: w.top - b.top, below: b.bottom - w.bottom, left: w.left - b.left, right: b.right - w.right, gap: card ? up.top - b.bottom : b.top - up.bottom } })
    assert.equal(at.card, kind === 'card', 'under a card it comes before Copy (#1103)'); assert.equal(at.second, kind !== 'card', 'and is the one large button')
    assert.ok(Math.abs(at.above - at.below) <= 2 && Math.abs(at.left - at.right) <= 2, JSON.stringify(at)); assert.ok(at.gap >= 8 && at.gap <= 24, `the gap above it: ${at.gap}`)
    assert.ok(b.y + b.height <= 844, `in the first screen: ${Math.round(b.y + b.height)}`); assert.ok(b.y >= text.y + text.height, 'under what was opened, not over it')
    // what Copy says stands right under Copy, and the next step after it
    await page.evaluate(() => { navigator.clipboard.writeText = navigator.clipboard.write = async () => { throw new Error('no') } }); await page.click('#copy-secret'); await page.waitForFunction(() => document.querySelector('#read-status').textContent)
    const [copy, says, then] = await Promise.all(['#copy-secret', '#read-status', '#read-next-link'].map(s => page.locator(s).boundingBox())); assert.ok(says.y - copy.y - copy.height < 20, `beside Copy: ${says.y - copy.y - copy.height}`); if (kind !== 'card') assert.ok(then.y - says.y - says.height >= 8, `the next step after it: ${then.y - says.y - says.height}`)
    assert.ok(await page.locator('#read-steps').isHidden(), 'no second next step'); assert.deepEqual(v.faults, []); await v.context.close()
})

test('no button after wrong words, and none for a picture whose end date has passed', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
    await go(page, await link()); await on(page, 'ask'); await page.fill('#phrase', 'other made up words'); await page.click('#ask-button'); await on(page, 'ask-error'); assert.ok(await page.locator('#read-next').isHidden(), 'wrong words')
    await go(page, await link({ now: Date.now() - 10 * DAY })); await on(page, 'ended'); assert.ok(await page.locator('#read-next').isHidden(), 'ended')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('/open/: with nothing to open, one line to make a card; after a file opened, one button to send something back, in the first screen', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
    await go(page, '/open/'); const line = page.locator('#no-picture'); await line.waitFor({ timeout: WAIT }); assert.equal(await line.getAttribute('href'), '/tools/cards/'); assert.ok(await page.locator('#next-back').isHidden(), 'nothing opened yet')
    const r = await new send.SendTransfers({ endpoint: api.base, accessToken: api.token }).send({ bytes: new TextEncoder().encode('A made-up note'), filename: 'note.txt' })
    await go(page, `/open/#${r.transferId}/${r.keyString}`); await page.click('#get', { timeout: WAIT }); await on(page, 'next-back')
    const b = await page.locator('#next-back a').boundingBox(); assert.ok(b.y + b.height <= 844, `in the first screen: ${Math.round(b.y + b.height)}`)
    assert.equal(await page.getAttribute('#next-back a', 'href'), '/send/'); assert.ok(await line.isHidden(), 'the line for nothing to open is gone once something is open')
    assert.deepEqual(v.faults, []); await v.context.close()
})

test('/open/: a press of the next step is counted as next.pressed and nothing more; on /secret/ it is not counted', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await countSteps(v.context)
    await go(page, '/open/'); await running(page); await page.evaluate(() => { document.querySelector('#no-picture').addEventListener('click', e => e.preventDefault()) }); await page.locator('#no-picture').click(); assert.deepEqual(await page.evaluate(() => window.__steps), [['next.pressed']], 'one step, with no band and no kind')
    await go(page, await link({ template: 'card', words: false })); await on(page, 'read-next'); await page.evaluate(() => { document.querySelector('#read-next-link').addEventListener('click', e => e.preventDefault()) }); await page.locator('#read-next-link').click(); assert.equal(await page.evaluate(() => window.__steps ?? null), null, '/secret/ counts nothing')
    assert.deepEqual(v.faults, []); await v.context.close()
})

/** Each of them has the one next step that does the job of its question. A new short answer without one is found below. */
const FROM_A_SEARCH = [['/learn/problems/', '/open/'], ['/use/pricing/', '/send/'], ['/answers/can-google-read-my-drive/', '/send/'], ['/answers/password-on-whatsapp/', '/use-cases/for-one-person/'], ['/answers/photo-location/', '/tools/photo-data/'],
    ['/answers/photos-without-losing-quality/', '/use-cases/send-pictures/'], ['/answers/send-an-api-key/', '/use-cases/for-one-person/'], ['/learn/what-a-letter-proves/', '/use-cases/write-to-each-other/']]
test('every short answer has its next step', async () => { for (const d of (await readdir(path.join(ROOT, 'website/pages/answers'), { withFileTypes: true })).filter(d => d.isDirectory())) assert.ok(FROM_A_SEARCH.some(([at]) => at === `/answers/${d.name}/`), d.name) })
test('the pages where many come in from a search: one button, right under the answer, on the first screen of a phone, in the same language, and a press is counted and nothing more', async () => {
    for (const lang of ['', '/pt']) for (const [at, to] of FROM_A_SEARCH) {
        const v = await visitor({ viewport: { width: 390, height: 844 }, locale: lang ? 'pt-PT' : 'en-GB' }), { page } = v; await countSteps(v.context); await go(page, lang + at); await page.waitForLoadState('networkidle')
        const a = page.locator('main [data-next]'); assert.equal(await a.count(), 1); const b = await a.boundingBox(); assert.ok(b.y + b.height <= 844 && b.height >= 44, `${lang}${at}: ${Math.round(b.y + b.height)}, ${Math.round(b.height)} high`)
        await page.evaluate(() => document.querySelector('main [data-next]').addEventListener('click', e => e.preventDefault(), { once: true })); await a.click(); assert.deepEqual(await page.evaluate(() => window.__steps), [['next.pressed']], 'no band, no kind, no page')
        await a.click(); await page.waitForURL(u => new URL(u).pathname.replace(/^\/pt/, '') === to, { timeout: WAIT }); await page.waitForFunction(l => document.documentElement.lang.startsWith(l), lang ? 'pt' : 'en', { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
    }
})

test('read in Portuguese in an English browser (?lang=pt), the next step leads to the Portuguese page where there is one', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v
    await page.goto(`${(await link({ template: 'card', words: false })).replace('/secret/#', '/secret/?lang=pt#')}`); await on(page, 'read-next'); await page.waitForFunction(() => /^pt/.test(document.documentElement.lang), null, { timeout: WAIT })
    await page.click('#read-next-link'); await page.waitForURL(u => new URL(u).pathname === '/pt/tools/cards/', { timeout: WAIT })
    await go(page, '/open/?lang=pt'); await page.waitForFunction(() => /^pt/.test(document.documentElement.lang), null, { timeout: WAIT }); await page.click('#no-picture'); await page.waitForURL(u => new URL(u).pathname === '/pt/tools/cards/', { timeout: WAIT })
    assert.deepEqual(v.faults, []); await v.context.close()
})

/** The two main ways into the site (#749): one next step where the reading ends, below every heading of the page, and not on the first screen of the home page. */
const WAYS_IN = [['/', '/send/'], ['/skills/', '/keys/']]
test('the home page and /skills/: one next step where the reading ends, in both languages, on a phone and a laptop, counted, and it leads where it says (#749)', async () => {
    for (const lang of ['', '/pt']) for (const width of [390, 1280]) for (const [at, to] of WAYS_IN) {
        const height = width === 390 ? 844 : 900, v = await visitor({ viewport: { width, height }, locale: lang ? 'pt-PT' : 'en-GB' }), { page } = v; await countSteps(v.context); await go(page, (lang + at).replace('//', '/')); await page.waitForLoadState('networkidle')
        const a = page.locator('main [data-next]'); assert.equal(await a.count(), 1, `${lang}${at}: one step`); assert.ok(await a.isVisible(), `${lang}${at}: it is seen`)
        const [stepAt, lastHeading, fromTop] = await page.evaluate(() => { const s = document.querySelector('main [data-next]'), top = e => e.getBoundingClientRect().top + scrollY, h = [...document.querySelectorAll('main h2')].map(top); return [top(s), Math.max(...h), top(s)] })
        assert.ok(stepAt > lastHeading, `${lang}${at} at ${width}: the step comes after the last heading`); assert.ok(fromTop > height, `${lang}${at} at ${width}: not on the first screen`)
        await page.evaluate(() => document.querySelector('main [data-next]').addEventListener('click', e => e.preventDefault(), { once: true })); await a.scrollIntoViewIfNeeded(); await a.click(); assert.deepEqual(await page.evaluate(() => window.__steps), [['next.pressed']], 'no band, no kind, no page')
        await a.click(); await page.waitForURL(u => new URL(u).pathname === (lang + to), { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
    }
})

/** From an opened card to the three finished ones (#1103), with a menu of the phone that answers when the test says so. */
async function oneBack(options = {}) {
    const v = await visitor({ viewport: { width: 390, height: 664 }, ...options }), { page } = v
    await page.addInitScript(() => { navigator.canShare = () => true; window.menus = []; navigator.share = what => new Promise((ok, no) => { window.menus.push({ ok, no, what }) }) })
    await go(page, await link({ template: 'card', words: false })); await on(page, 'read-next'); await page.click('#read-next-link'); await page.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await ready(page); return v
}
const ready = page => page.waitForFunction(() => document.querySelector('#save') && !document.querySelector('#save').disabled, null, { timeout: WAIT })
const shown = (page, hidden) => page.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }, hidden)
for (const [lang, options] of [['English', {}], ['Portuguese', PT]]) test(`${lang}: "Make one back" begins with three finished cards, each ready to send; nothing of the opened card comes along; it stays so after a reload, and a new visit has every occasion (#1103)`, async () => {
    const v = await oneBack(options), { page } = v, at = lang === 'English' ? t => t : pt
    assert.equal(await page.innerText('h1'), at('One back')); assert.equal(await page.locator('#events input').count(), 3); const seen = new Set()
    for (let i = 0; i < 3; i++) { await page.locator('#events input').nth(i).check(); await ready(page); const t = await page.inputValue('#text'); assert.ok(t.length > 10); assert.doesNotMatch(t, /made-up note/); seen.add(t + await page.inputValue('#title')); if (lang !== 'English') assert.doesNotMatch(t, /\b(you|your|the)\b/i) }
    assert.equal(seen.size, 3); assert.doesNotMatch(await page.content(), /A made-up note/); assert.deepEqual(await page.evaluate(() => [Object.keys(sessionStorage), location.search + location.hash, document.documentElement.scrollWidth - innerWidth]), [[], '', 0])
    await page.reload(); await ready(page); assert.equal(await page.locator('#events input').count(), 3, 'after a reload')
    await page.click('#all-cards'); await page.waitForFunction(() => document.querySelectorAll('#events input').length === 6, null, { timeout: WAIT }); assert.equal(await page.locator('#did-it-go').count(), 0); assert.deepEqual(v.faults, []); await v.context.close()
})
test('"Did it go?" comes only when the page was left while the menu was open; the card is still there, and a second menu opens only when asked for (#1103)', async () => {
    const v = await oneBack(), { page } = v, text = () => page.innerText('#did-it-go'), menus = () => page.evaluate(() => window.menus.length)
    await page.click('#share'); await page.evaluate(() => window.menus[0].no(new DOMException('closed', 'AbortError'))); await page.waitForTimeout(300); assert.ok(await page.isHidden('#did-it-go'), 'the menu was only closed')
    await page.click('#share'); await shown(page, true); await shown(page, false); await page.waitForSelector('#it-went', { timeout: WAIT }); assert.match(await text(), /^Did it go\?/); assert.ok(await page.isVisible('#card')); assert.ok(await page.isHidden('#share')); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Did it go?')
    assert.equal(await menus(), 2); await page.click('#it-did-not'); await page.waitForFunction(() => window.menus.length === 3, null, { timeout: WAIT }); assert.ok(await page.isHidden('#did-it-go')); assert.equal(await page.evaluate(() => window.menus[2].what.files.length), 1)
    await shown(page, true); await page.evaluate(() => window.menus[2].no(new DOMException('closed', 'AbortError'))); await page.waitForSelector('#it-went', { timeout: WAIT }); await shown(page, false); await page.click('#it-went'); assert.match(await text(), /^It is on its way\n+We do not see it, and we do not know when it is opened\./)
    await page.click('#go-again'); assert.ok(await page.isVisible('#share')); assert.equal(await menus(), 3, 'no menu by itself')
    await page.click('#share'); await shown(page, true); await page.evaluate(() => window.menus[3].ok()); await shown(page, false); await page.waitForFunction(() => /^Shared\. We do not see it/.test(document.querySelector('#says').textContent), null, { timeout: WAIT }); await page.waitForTimeout(1200); assert.ok(await page.isHidden('#did-it-go'), 'the menu said that it went'); assert.deepEqual(v.faults, []); await v.context.close()
})
