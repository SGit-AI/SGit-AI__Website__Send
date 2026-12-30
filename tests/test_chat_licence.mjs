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
