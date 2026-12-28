/* test_board.mjs: the game of /use-cases/brief-a-board/, played from the first level to the last. The keys and the encryption in it are real, so a level that ends shows that the right
 * person opened a picture, and the wrong one could not. SHOTS keeps pictures, and AXE adds the accessibility check: browser.mjs.
 *
 *   node --test tests/test_board.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, go, look } from './browser.mjs'
import { readFileSync } from 'node:fs'
import { PEOPLE, OWEN, BRIEFINGS, PRIVATE, PRIVATE_FOR, PRIVATE_WHY, ANSWERS, BUDGET, OPTIONS, LEVELS } from '../website/assets/app/board/story.mjs'

const AT = '/use-cases/brief-a-board/', IDS = Object.keys(PEOPLE)
before(start, { timeout: WAIT }); after(end)

describe('the Boardroom', { concurrency: 2 }, () => {
    for (const [name, viewport, drag] of [['dragging, 1280 px', { width: 1280, height: 900 }, true], ['pressing, 390 px', { width: 390, height: 844 }, false]]) test(`${name}: all five levels; nothing is sent, and nothing is kept`, async () => {
        const v = await visitor({ viewport }), { page } = v, id = name.split(' ')[1], says = (re, what) => page.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector('#b-says').textContent), [re.source, re.flags], { timeout: WAIT }).catch(async () => assert.fail(`${what ?? re}: ${await page.textContent('#b-says')}`))
        const give = async (thing, to) => { const a = page.locator('#thing-' + thing), b = page.locator(to === 'screen' ? '#b-screen' : '#seat-' + to); await a.waitFor({ timeout: WAIT }); if (drag) await a.dragTo(b); else { await a.click(); await b.click() } }
        const next = async n => { await page.waitForSelector('#b-learn:not([hidden])', { timeout: WAIT }); await fits(n); if (n < 5) await page.click('#b-next') }, fits = async n => { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `level ${n} is wider than the window`); await look(page, `board-${id}-${n}`) }
        await go(page, AT); await page.waitForSelector('#b-start', { timeout: WAIT }); await fits(0); v.sent.length = 0; await page.click('#b-start')

        // 1: a card for each, and two that say Tom. The first wrong answer on the call is a slip
        await page.waitForSelector('#thing-stranger', { timeout: WAIT }); await give('stranger', 'rui'); await says(/that is not Rui/)
        await give('stranger', 'tom'); await page.waitForSelector('#b-screen .b-call', { timeout: WAIT }); assert.notEqual(...await page.locator('.b-digits').allTextContents()); await page.locator('#b-screen button', { hasText: 'It is not the same' }).click(); await says(/goes in the bin/)
        for (const who of IDS) { await give(who, who); if (who === 'tom') { await page.waitForSelector('#b-screen .b-call', { timeout: WAIT }); assert.equal(...await page.locator('.b-digits').allTextContents()); await page.locator('#b-screen button', { hasText: 'It is the same' }).click() } await page.waitForSelector(`#seat-${who}[data-state=ok]`, { timeout: WAIT }) }
        await next(1)
        // 2: the briefing that fits
        await page.waitForSelector('#thing-tom'); await page.click('#seat-rui'); await says(/português|Portuguese/); await give('tom', 'margaret'); await says(/Margaret puts it down/)
        for (const who of IDS) { await give(who, who); await page.waitForSelector(`#seat-${who}[data-state=ok]`, { timeout: WAIT }) }
        await next(2)
        // 3: who carries it, and the wrong person, cannot open it
        await page.waitForSelector('#thing-amara', { timeout: WAIT }); await give('amara', 'owen'); await page.waitForSelector('#seat-owen[data-state=no]', { timeout: WAIT }); await give('amara', 'tom'); await says(/does not open for Tom/)
        for (const who of IDS) { await give(who, who); await page.waitForSelector(`#seat-${who}[data-state=ok]`, { timeout: WAIT }) }
        await next(3)
        // 4: only two of them, in front of everybody
        await page.waitForSelector('#b-wall'); await page.click('#seat-tom'); await page.click('#b-wall'); await says(/Not Tom/); await page.click('#seat-tom'); for (const who of PRIVATE_FOR) await page.click('#seat-' + who); await page.click('#b-wall')
        await page.waitForSelector('#b-learn:not([hidden])', { timeout: WAIT }); for (const who of IDS) assert.equal(await page.getAttribute('#seat-' + who, 'data-state'), PRIVATE_FOR.includes(who) ? 'ok' : 'no', who)
        await next(4)
        // 5: the four answers, and the money
        for (const who of IDS) { await page.locator('#thing-' + who).click({ timeout: WAIT }); await page.waitForFunction(w => document.querySelector(`#seat-${w} .b-line`).textContent === 'read', who, { timeout: WAIT }) }
        await page.locator('#b-screen button', { hasText: 'Decide' }).click(); await page.check('input[value=logs]'); await page.check('input[value=aware]'); assert.ok(await page.locator('#b-screen button').isDisabled(), 'more than there is'); await page.uncheck('input[value=logs]'); await page.uncheck('input[value=aware]')
        const best = OPTIONS.filter(o => ['keys', 'backup', 'pay'].includes(o.id)); assert.equal(best.reduce((n, o) => n + o.cost, 0), BUDGET); for (const o of best) await page.check(`input[value=${o.id}]`); await page.locator('#b-screen button').click(); await says(/The board has decided/); await next(5)
        assert.equal(await page.locator('#b-screen a[href="/use-cases/write-to-each-other/"]').count(), 1)

        assert.deepEqual(v.sent.filter(s => !/^GET (blob:|http:\/\/127\.0\.0\.1:\d+\/)/.test(s)), [], 'only files of this site were asked for'); assert.deepEqual(v.faults, []); assert.equal(await page.evaluate(async () => (await indexedDB.databases()).length + sessionStorage.length), 0); assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['send.sgit.ai.endpoint'], 'only what browser.mjs put there')
    })
    test('no key is made before Start; with double text, and in the light theme and the dark one, nothing is wider than the window', async () => {
        for (const colorScheme of ['light', 'dark']) for (const width of [320, 768]) {
            const v = await visitor({ colorScheme, viewport: { width, height: 800 } }), { page } = v; await page.addInitScript(() => { window.made = 0; if (!crypto.subtle) return; const g = crypto.subtle.generateKey.bind(crypto.subtle); crypto.subtle.generateKey = (...a) => { window.made++; return g(...a) } })
            await go(page, AT); await page.waitForSelector('#b-start', { timeout: WAIT }); assert.equal(await page.evaluate(() => window.made), 0); await look(page, `board-start-${width}-${colorScheme}`)
            await page.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} ${colorScheme}, double text`); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
})

for (const lang of ['', '/pt']) test(`${lang || 'English'}, 390 px, with the keyboard: from the fourth answer to the decision (issue 624), and the last link in the language of the page (issue 625)`, async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), { page } = v          // an English browser, also on the Portuguese page
    await go(page, lang + AT); await page.click('#b-start', { timeout: WAIT }); await page.locator('#b-levels button').nth(4).click(); await page.waitForSelector('#thing-margaret', { timeout: WAIT })
    for (const who of IDS) { await page.focus('#thing-' + who); await page.keyboard.press('Enter'); await page.waitForFunction(w => document.querySelector(`#thing-${w}.b-read`), who, { timeout: WAIT }) }
    assert.ok(await page.evaluate(() => document.activeElement.matches('#b-screen .b-go')), 'the keyboard is on the decision')
    await page.keyboard.press('Enter'); await page.waitForSelector('#b-screen .b-budget', { timeout: WAIT }); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.type), 'checkbox', 'Tab reaches the first choice')
    for (const o of OPTIONS.filter(o => ['keys', 'backup', 'pay'].includes(o.id))) await page.check(`input[value=${o.id}]`)
    await page.locator('#b-screen .b-budget button').click(); const link = page.locator('#b-screen .b-end a.b-go'); await link.waitFor({ timeout: WAIT }); assert.equal(await link.getAttribute('href'), lang + '/use-cases/write-to-each-other/')
    await link.focus(); await page.keyboard.press('Enter'); await page.waitForURL('**' + lang + '/use-cases/write-to-each-other/', { timeout: WAIT }); assert.equal((await page.evaluate(() => document.documentElement.lang)).slice(0, 2), lang ? 'pt' : 'en'); assert.deepEqual(v.faults, [])
})

test('every word of the story is there in Portuguese too, and what Rui reads stays as it is (issue 581)', () => {
    const read = f => JSON.parse(readFileSync(new URL(`../website/lang/pt/use-board-${f}.json`, import.meta.url), 'utf8')), have = { ...read('game'), ...read('story') }, need = [], note = n => n.lang || need.push(n.card, n.title, n.lead, n.ask, ...(n.points ?? []), ...(n.bars ?? []).map(b => b[0]))
    for (const [i, l] of LEVELS.entries()) need.push(`${i + 1}. ${l.name}`, i && l.name, l.title, l.text, l.hint, l.learn); [...Object.values(BRIEFINGS), ...Object.values(ANSWERS), PRIVATE].forEach(note); need.push(...OPTIONS.map(o => o.name), OWEN.wants)
    for (const p of [...Object.values(PEOPLE), OWEN]) need.push(p.role, `"${p.wantsEn ?? p.wants}"`, `${p.name}: "${p.wantsEn ?? p.wants}"`); for (const [id, why] of Object.entries(PRIVATE_WHY)) need.push(`Not ${PEOPLE[id].name}: ${why}`); for (const id of PRIVATE_FOR) need.push(`Somebody is missing: ${PEOPLE[id].name}, ${PEOPLE[id].role}.`)
    const everywhere = JSON.parse(readFileSync(new URL('../website/lang/pt/every-words.json', import.meta.url), 'utf8')), page = JSON.parse(readFileSync(new URL('../website/lang/pt/use-board.json', import.meta.url), 'utf8')); assert.deepEqual(need.filter(t => t && !have[t] && !everywhere[t] && !page[t]), [])
})
