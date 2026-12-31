/* test_chat_licence.mjs: /use/chat-licence/, a licence for an AI chat in one picture (Issues__Send #978): four steps with real screens, and the five things that have to stay true, on the page where somebody reads them.
 *   node --test tests/test_chat_licence.mjs          See browser.mjs for what it needs. */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, go, look } from './browser.mjs'
before(start, { timeout: WAIT }); after(end)
const TRUE = {          // each of them in both languages. Asked for on #978: none may get lost when somebody shortens the page
    '': [/The picture switches nothing off\. An AI can forget it, or be tricked\./, /The list is what the AI says about itself\. It can miss something\./, /When you copy and paste a picture, the files behind it are usually lost\. The words on it stay\./, /We have seen first answers only\. Not yet, in the two apps, a closed thing that was opened, an order that hides in a text, or a long talk\./, /one yes to a PDF was taken for a second PDF too/, /What ChatGPT says about its own tools is no real check/, /It is a try of our own, and not of a customer\./],
    '/pt': [/A imagem não desliga nada\. Uma IA pode esquecer-se dela, ou ser enganada\./, /A lista é o que a IA diz de si própria\. Pode faltar alguma coisa\./, /os ficheiros atrás dela costumam perder-se\. As palavras que estão nela ficam\./, /Só vimos primeiras respostas\./, /um sim a um PDF valeu também para um segundo PDF/, /não é uma verificação/, /É uma experiência nossa, e não de um cliente\./] }
for (const [lang, all] of Object.entries(TRUE)) test(`${lang || 'English'}: four steps, each with a screen that loads and is described, and what has to stay true`, async () => {
    for (const options of [{ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { colorScheme: 'dark' }]) {
        const v = await visitor(options), { page } = v; await go(page, `${lang}/use/chat-licence/`); const text = (await page.innerText('main')).replace(/\s+/g, ' '); for (const t of all) assert.match(text, t)
        assert.doesNotMatch(text, /\bcheck proposes|\bdone tells|check propõe|done conta/, 'nobody has seen these two words at work with this version')
        assert.doesNotMatch(text, /\b(un)?lock(s|ed)?\b|cadeado|trancad/i, 'nothing on it promises a lock'); if (lang) assert.equal(await page.locator('main').getByText('Copy the words').count(), 0, 'the button is in Portuguese too'); assert.equal(await page.locator('main h2[id] + figure img[alt]').count(), 4)
        for (const img of await page.locator('main figure img').all()) { await img.scrollIntoViewIfNeeded(); const n = await img.evaluate(async i => { await i.decode(); return [i.naturalWidth, i.naturalHeight, +i.getAttribute('width'), +i.getAttribute('height'), i.alt.length] }); assert.deepEqual(n.slice(0, 2), n.slice(2, 4)); assert.ok(n[4] > 100, 'it says what is on the screen') }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); assert.ok(await page.locator('main a[href="https://riskmandate.ai/"]').count() === 1, 'one way to riskmandate.ai'); await look(page, `chat-licence${lang.replace('/', '-')}`); assert.deepEqual(v.faults, []); await v.context.close()
    }
})

test('"On this page": the whole of an entry is the link, the space between its two lines too, by mouse and keyboard, in both languages (#1012)', async () => {
    for (const [at, width] of [['/use/chat-licence/', 1363], ['/pt/use/chat-licence/', 1363], ['/use/chat-licence/', 390]]) {
        const v = await visitor({ viewport: { width, height: 936 } }), { page } = v; await go(page, at)
        const links = await page.locator('nav.sg-toc a').evaluateAll(all => all.map(a => { const r = document.createRange(); r.selectNodeContents(a); const b = a.getBoundingClientRect(), lines = [...r.getClientRects()]; return { href: a.getAttribute('href'), top: b.top, bottom: b.bottom, x: lines[0].left + 20, ys: lines.length > 1 ? [lines[0].top + 4, (lines[0].bottom + lines[1].top) / 2, lines[1].bottom - 4] : [(b.top + b.bottom) / 2] } }))
        if (width > 900) assert.ok(links.some(l => l.ys.length > 1), `an entry of two lines, ${at}`)
        links.forEach((l, i) => { if (i) assert.ok(l.top >= links[i - 1].bottom, 'two entries stay apart') })
        for (const l of links) for (const y of l.ys) {
            const up = await page.evaluate(y => { history.replaceState(null, '', location.pathname); scrollTo({ top: Math.max(0, y - innerHeight / 2), behavior: 'instant' }); return scrollY }, y); await page.mouse.click(l.x, y - up)          // on a phone the list stands under the text
            assert.ok(await page.waitForFunction(h => location.hash === h, l.href, { timeout: 3000 }).then(() => true, () => false), `${at} at ${width}: ${l.href}, pressed at ${y}`)
        }
        const last = page.locator('nav.sg-toc a').last(); await page.evaluate(() => history.replaceState(null, '', location.pathname)); await page.locator('nav.sg-toc a').nth(-2).focus(); await page.keyboard.press('Tab'); assert.ok(await last.evaluate(a => a === document.activeElement && getComputedStyle(a).outlineStyle !== 'none'), 'the frame around the entry shows'); await page.keyboard.press('Enter')
        await page.waitForFunction(h => location.hash === h, await last.getAttribute('href'), { timeout: WAIT }); await page.waitForTimeout(600); assert.ok(await page.evaluate(() => { const h = document.getElementById(location.hash.slice(1)).getBoundingClientRect(), bar = document.querySelector('nav.site, .sg-header').getBoundingClientRect(); return h.top >= bar.bottom - 1 || h.top >= 0 && getComputedStyle(document.querySelector('nav.site, .sg-header')).position === 'static' }), 'the heading stands below the bar')
        assert.deepEqual(v.faults, []); await v.context.close()
    }
})
