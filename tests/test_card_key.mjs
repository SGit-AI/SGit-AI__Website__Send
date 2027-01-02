/* test_card_key.mjs: "Only I can open the answer" (Issues__Send #1103): a card that carries the key of whoever sent it, and the answer that only that key opens. Two people with a browser each, there and back twice, in English and Portuguese;
 * and what comes in broken or changed. Everybody here is made up.
 *   node tests/run.mjs card_key */
import { after, before, test as run } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, go, WAIT } from './browser.mjs'
import { pt, english } from './lang.mjs'
import { parts } from './stop.mjs'
before(start); after(end)
// two parts: 'roads' is the one long test of every two ways, one after the other, and 'card' is all the rest
const { skip } = parts('card', 'roads'), test = (name, f) => run(name, { skip: skip('card') }, f)

// ready: the button stands in the page before its code has run, and the choices do not
const PT = { locale: 'pt-PT' }, ready = page => page.waitForFunction(() => { const s = document.querySelector('#save'); return s && !s.disabled && document.querySelector('#events input') }, null, { timeout: WAIT })
const save = async page => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#save')]), parts = []; for await (const c of await d.createReadStream()) parts.push(c); return Buffer.concat(parts) }
const person = async options => { const v = await visitor({ viewport: { width: 390, height: 664 }, ...options }); return v }
async function keyIn(page, name) {
    await page.check('#own-key'); await page.waitForSelector(name ? '#own-key-field' : '#own-key-name', { timeout: WAIT })
    if (name) { assert.ok(await page.isDisabled('#save'), 'no card can be taken while the key is not in it'); await page.fill('#own-key-field', name); await page.click('#own-key-make'); await page.waitForSelector('#own-key-name', { timeout: WAIT }) }
    await ready(page)
}
async function write(page, text) { await page.fill('#text', text); await page.waitForTimeout(1200); await ready(page) }
async function openCard(page, body) { await go(page, '/open/'); await page.setInputFiles('#open-picture', { name: 'card.png', mimeType: 'image/png', buffer: body }) }
/** The text inside a picture, opened with no key. null when it is for one person. */
const inside = (page, body) => page.evaluate(async b => {
    const [{ loadPicture }, { readPicture }, S] = await Promise.all(['picture', 'kinds/index', 'api'].map(f => import(`/assets/secret/${f}.mjs`))), bytes = Uint8Array.from(atob(b), c => c.charCodeAt(0))
    const sealed = await readPicture(await loadPicture(new File([bytes], 'x.png', { type: 'image/png' }))), { opens } = S.inspect(sealed); return { opens, size: sealed.length, ...opens === 'open' ? await S.open(sealed) : {} }
}, body.toString('base64'))

for (const [lang, options, at] of [['English', {}, ''], ['Portuguese', PT, '/pt']]) test(`${lang}: there and back twice; the box is off at the start, and only the browser with the key opens the answer`, async () => {
    const t = lang === 'English' ? x => x : pt, ana = await person(options), ben = await person(options), A = ana.page, B = ben.page
    await go(A, `${at}/tools/cards/`); await ready(A); assert.equal(await A.isChecked('#own-key'), false); await write(A, 'Tea on Sunday?')
    const plain = await save(A), was = await inside(A, plain); assert.equal(was.template, 'card'); assert.equal(was.text, 'Tea on Sunday?', 'with the box off a card is as it was')
    assert.deepEqual(await A.evaluate(async () => [Object.keys(localStorage).filter(k => /cards/.test(k)), (await indexedDB.databases()).filter(d => /keys/.test(d.name)).length]), [[], 0], 'and nothing is kept')
    await keyIn(A, 'Ana'); assert.equal(await A.innerText('#own-key-name'), 'Ana')
    const first = await save(A), had = await inside(A, first); assert.equal(had.template, 'card-key'); assert.ok(had.text.endsWith('\nTea on Sunday?'))

    await openCard(B, first); await B.waitForSelector('#card-from', { timeout: WAIT }); assert.equal(await B.innerText('#read-text'), 'Tea on Sunday?', 'the message alone'); assert.match(await B.innerText('#card-from'), /Ana/)
    assert.ok((await B.innerText('#card-from')).includes(t('Nobody checked that.'))); assert.equal(await B.innerText('#card-goes'), t('Your answer goes back to the key that came with this card. Nothing else opens it.'))
    await B.click('#card-number summary'); assert.equal(await B.innerText('#card-digits'), await A.evaluate(() => document.querySelector('#own-key-number').textContent), 'both find the same number')
    await B.click('#card-answer'); await B.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await ready(B); assert.equal(await B.locator('#events input').count(), 3)
    assert.equal(await B.innerText('#text-note'), t('Your answer goes back to the key that came with this card. Nothing else opens it.')); assert.match(await B.innerText('#card-from'), /Ana/)
    await B.reload(); await ready(B); assert.match(await B.innerText('#card-from'), /Ana/, 'after a reload it is still for that key, and never an open card in its place')
    await write(B, 'Yes! I bring cake.'); const back = await save(B); assert.equal((await inside(B, back)).opens, 'person'); assert.doesNotMatch(await B.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })), /cake/)

    await openCard(B, back); await B.waitForSelector('#unlock p, .sg-warn, .sg-danger', { timeout: WAIT }); assert.doesNotMatch(await B.innerText('main'), /I bring cake/, 'whoever wrote it cannot open it')
    await openCard(A, back); await A.waitForSelector('#card-title', { timeout: WAIT }); assert.equal(await A.innerText('#secret-text'), 'Yes! I bring cake.'); assert.equal(await A.innerText('#card-title'), t('A card came back'))
    assert.equal(await A.innerText('#card-known'), t('It answers a card that you sent from this browser.')); assert.equal(await A.innerText('#card-unsigned'), t('It is not signed: anybody who had your card can have written it.')); assert.equal(await A.locator('#card-from').count(), 0, 'no key came with it, so no name')
    assert.equal(await A.locator('#cards-back li').count(), 1); assert.equal(await A.innerText('#card-goes'), t('No key came with this card, so whoever has the picture of your answer can open it.'))

    // and once more, now with the key of both
    await A.click('#card-back'); await A.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await ready(A); assert.equal(await A.isChecked('#own-key'), false, 'off again for a new card'); await keyIn(A); await write(A, 'Which cake?'); const third = await save(A)
    await openCard(B, third); await B.waitForSelector('#card-from', { timeout: WAIT }); await B.click('#card-answer'); await B.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await ready(B); await keyIn(B, 'Ben'); await B.fill('#text', 'x'.repeat(801)); await B.waitForTimeout(1500); assert.ok(await B.isDisabled('#save'), 'with a key in it an answer has room for 800')
    await write(B, 'é'.repeat(400)); const fourth = await save(B); assert.ok((await inside(B, fourth)).size <= 2600)
    await openCard(A, fourth); await A.waitForSelector('#card-from', { timeout: WAIT }); assert.equal(await A.innerText('#secret-text'), 'é'.repeat(400)); assert.match(await A.innerText('#card-from'), /Ben/); assert.equal(await A.locator('#card-known').count(), 1); assert.equal(await A.locator('#cards-back li').count(), 2)
    if (lang !== 'English') assert.deepEqual(await english(A, 'Ben', 'Ana', 'é'.repeat(400)), [])
    // the list: on /open/ by itself, each one opens again, and one press empties it
    await go(A, '/open/'); await A.waitForSelector('#cards-back', { timeout: WAIT }); await A.locator('#cards-back li button').last().click(); await A.waitForSelector('#card-title', { timeout: WAIT }); assert.equal(await A.innerText('#secret-text'), 'Yes! I bring cake.')
    await A.click('#cards-back-clear'); await go(A, '/open/'); await A.waitForTimeout(800); assert.equal(await A.locator('#cards-back').count(), 0); assert.deepEqual([...ana.faults, ...ben.faults], [])
    for (const v of [ana, ben]) await v.context.close()
})

test('whoever has the card on the way can put in another key: then the answer opens for them, and the two numbers are not the same', async () => {
    const ana = await person(), eve = await person(), ben = await person(), A = ana.page, E = eve.page, B = ben.page
    await go(A, '/tools/cards/'); await ready(A); await keyIn(A, 'Ana'); await write(A, 'Tea on Sunday?'); await save(A); const number = await A.evaluate(() => document.querySelector('#own-key-number').textContent)
    await go(E, '/tools/cards/'); await ready(E); await keyIn(E, 'Ana'); await write(E, 'Tea on Sunday?'); const other = await save(E)
    await openCard(B, other); await B.waitForSelector('#card-from', { timeout: WAIT }); assert.match(await B.innerText('#card-from'), /^It says it is from Ana\. Nobody checked that\.$/); assert.notEqual(await B.evaluate(() => document.querySelector('#card-digits').textContent), number)
    assert.doesNotMatch(await B.innerText('body'), /only Ana/i); for (const v of [ana, eve, ben]) await v.context.close()
})

test('the part with the key: a broken, changed or newer one gives no name and no answer, says why, and the message stays to read', async () => {
    const v = await person(), { page } = v; await go(page, '/tools/cards/'); await ready(page); await keyIn(page, 'Ana'); await write(page, 'Still here'); const had = await inside(page, await save(page))
    const out = await page.evaluate(async whole => {
        const K = await import('/assets/secret/card-key.mjs'), [head, text] = whole.split('\n'), b = K.bytes64(head), put = (at, to) => { const c = b.slice(); c[at] = to; return `${K.text64(c)}\n${text}` }, see = async w => { const r = await K.unpack(w); return [r.text, r.problem ?? '', r.read?.name ?? '', !!K.noteOf(r)] }
        const none = K.pack({ card: (await K.unpack(whole)).card, text }), failed = f => { try { f(); return '' } catch (e) { return e.message } }
        return { good: await see(whole), newer: await see(put(0, 2)), flag: await see(put(1, 3)), length: await see(put(19, b[19] ^ 1)), key: await see(put(400, b[400] ^ 1)), short: await see(`${K.text64(b.slice(0, 90))}\n${text}`), junk: await see(`!!\n${text}`), bare: await see('no line at all'), none: await see(none),
            answers: [failed(() => K.unpackAnswer('x')), failed(() => K.unpackAnswer(`${K.text64(new Uint8Array(17).fill(1))}\nfile\nx`)), failed(() => K.unpackAnswer(`${K.text64(new Uint8Array(17).fill(2))}\ncard\nx`)), failed(() => K.unpackAnswer(`${K.text64(new Uint8Array(16).fill(1))}\ncard\nx`))] }
    }, had.text)
    const D = 'The part with the key is damaged.', N = 'A newer page than this one made it. Load the page again.'
    assert.deepEqual(out.good, ['Still here', '', 'Ana', true]); assert.deepEqual(out.newer, ['Still here', N, '', false]); for (const k of ['flag', 'length', 'short', 'junk']) assert.deepEqual(out[k], ['Still here', D, '', false], k)
    assert.equal(out.key[0], 'Still here'); assert.ok(out.key[1]); assert.equal(out.key[2], ''); assert.deepEqual(out.bare, ['', D, '', false]); assert.deepEqual(out.none, ['Still here', '', 'Ana', false], 'with no number there is nothing that an answer could give back'); assert.deepEqual(out.answers, [D, D, N, D])
    // and on the page, in Portuguese too
    for (const o of [{}, PT]) { const w = await person(o), t = o.locale ? pt : x => x; await go(w.page, '/secret/'); const sealed = await w.page.evaluate(async text => { const S = await import('/assets/secret/api.mjs'); return S.toText(await S.seal({ text, template: 'card-key', opens: 'open', endsAt: null })) }, had.text.replace(/^./, 'B'))
        await go(w.page, `/secret/#${sealed}`); await w.page.waitForSelector('#card-problem', { timeout: WAIT }); assert.equal(await w.page.innerText('#read-text'), 'Still here'); assert.ok((await w.page.innerText('#card-problem')).startsWith(t('The key in this card cannot be used, so you cannot answer it here.'))); assert.ok(await w.page.isHidden('#read-next')); assert.equal(await w.page.locator('#card-answer').count(), 0); assert.equal(await w.page.locator('#card-from').count(), 0); await w.context.close() }
    await v.context.close()
})

test('a key that cannot be used makes no card at all on the page that answers, and never an open one in its place', async () => {
    const v = await person(), { page } = v; await go(page, '/404.html'); await page.evaluate(() => sessionStorage.setItem('send.sgit.ai.card-back', JSON.stringify({ at: Date.now(), to: 'AAAA', number: 'A'.repeat(22) })))
    await go(page, '/tools/cards/'); await page.waitForSelector('#text', { timeout: WAIT }); await page.fill('#text', 'Not for everybody'); await page.waitForTimeout(1500); assert.ok(await page.isDisabled('#save')); assert.match(await page.innerText('#text-note'), /^The key of the card cannot be used here/); await v.context.close()
})

test('what is kept: capped lists, under the names of the persona, seen on the page that says what lies here, and gone with the persona and with "Remove everything"; a full browser still shows the answer', async () => {
    const ana = await person(), ben = await person(), A = ana.page, B = ben.page
    await go(A, '/tools/cards/'); await ready(A); await keyIn(A, 'Ana'); await write(A, 'Tea on Sunday?'); const card = await save(A)
    await openCard(B, card); await B.waitForSelector('#card-from', { timeout: WAIT }); await B.click('#card-answer'); await B.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await ready(B); await write(B, 'Yes! I bring cake.'); const back = await save(B)
    const names = () => A.evaluate(() => Object.keys(localStorage).filter(k => /cards-(sent|back)$/.test(k)).sort())
    await A.addInitScript(() => { if (!sessionStorage.getItem('made-up-full')) return; const put = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/cards-back$/.test(k)) throw new DOMException('', 'QuotaExceededError'); return put.call(this, k, v) } })
    await A.evaluate(() => sessionStorage.setItem('made-up-full', '1')); await openCard(A, back); await A.waitForSelector('#card-no-room', { timeout: WAIT }); assert.equal(await A.innerText('#secret-text'), 'Yes! I bring cake.'); assert.equal(await A.locator('#cards-back').count(), 0)
    await A.evaluate(() => sessionStorage.removeItem('made-up-full')); await openCard(A, back); await A.waitForSelector('#cards-back', { timeout: WAIT }); assert.equal(await A.locator('#card-no-room').count(), 0)
    const has = await names(); assert.equal(has.length, 2); for (const k of has) assert.match(k, /^send\.sgit\.ai\.acct\./, 'the persona of Ana has them')
    assert.doesNotMatch(await A.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })), /cake|Tea on Sunday/, 'no words lie there in the open'); assert.doesNotMatch(A.url(), /[#?]/)
    const many = await A.evaluate(async () => { const { loadApi } = await import('/assets/app/api.js'); await loadApi(); const k = await import('/assets/app/cards-kept.mjs'); for (let i = 0; i < 60; i++) { k.sent('n' + i); k.keep('s.made' + i) } k.keep('s.made59'); const size = n => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(x => x.endsWith(n)))).length; return [size('cards-sent'), size('cards-back'), k.wasSent('n59'), k.wasSent('n9'), k.cameBack()[0].s] }); assert.deepEqual(many, [50, 20, true, false, 's.made59'])
    await go(A, '/kept/'); const said = await A.evaluate(async () => (await (await import('/assets/app/kept.mjs')).inBrowser()).entries.map(e => e.label)); assert.ok(said.includes('Cards that came back to you')); assert.ok(said.includes('Cards that you sent with your key: a number and the day of each'))
    await A.evaluate(async () => { const a = await import('/assets/app/accounts.mjs'); a.end(a.current().id) }); assert.deepEqual(await names(), [], 'gone with the persona')
    await A.evaluate(async () => { const k = await import('/assets/app/cards-kept.mjs'); localStorage.setItem(k.SENT, '[]'); localStorage.setItem(k.BACK, '[{"s":"s.madeup","at":1}]') }); await go(A, '/keys/'); await A.click('#remove-all'); await A.waitForSelector('#remove-yes', { timeout: WAIT }); await A.click('#remove-yes'); await A.waitForSelector('#removed', { timeout: WAIT }); assert.deepEqual(await names(), [])
    for (const v of [ana, ben]) await v.context.close()
})

test('a persona that ends with the tab gives no key: the page says why, and makes no card until the box is off', async () => {
    const v = await person(), { page } = v; await go(page, '/tools/cards/'); await ready(page); await page.evaluate(async () => { (await import('/assets/app/accounts.mjs')).start('tab', { name: 'Ana' }) })
    await go(page, '/tools/cards/'); await ready(page); await page.check('#own-key'); await page.waitForFunction(() => /^Your persona here ends/.test(document.querySelector('#own-key-says')?.textContent), null, { timeout: WAIT }); await page.waitForTimeout(600); assert.ok(await page.isDisabled('#save')); assert.equal(await page.locator('#own-key-field').count(), 0)
    await page.uncheck('#own-key'); await ready(page); assert.equal((await inside(page, await save(page))).template, 'card'); await v.context.close()
})

/** An answer page of Ben, with the key of Ana in it. */
async function answering(name = 'Ana', options = {}) {
    const ana = await person(options), ben = await person(options), A = ana.page, B = ben.page, at = options.locale ? '/pt' : ''
    await go(A, `${at}/tools/cards/`); await ready(A); await keyIn(A, name); await write(A, 'Tea on Sunday?'); const card = await save(A)
    await openCard(B, card); await B.waitForSelector('#card-answer', { timeout: WAIT }); return { ana, ben, A, B, card, press: async () => { await B.click('#card-answer'); await B.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await ready(B) }, close: async () => { for (const v of [ana, ben]) await v.context.close() } }
}
const GOES = 'Your answer goes back to the key that came with this card. Nothing else opens it.', opens = async page => (await inside(page, await save(page))).opens

test('the key stays: with all the kinds of card, in large words, in another language and after a reload, the card is for that key and never an open one', async () => {
    const { ana, ben, B, press, close } = await answering(); await press(); assert.equal(await opens(B), 'person')
    await B.click('#all-cards'); await B.waitForFunction(() => document.querySelectorAll('#events input').length === 6, null, { timeout: WAIT }); await ready(B); assert.equal(await B.innerText('#text-note'), GOES); assert.ok(await B.isHidden('.c-try')); await write(B, 'With all of them'); assert.equal(await opens(B), 'person')
    await B.evaluate(() => { document.querySelector('#card-options').open = true; document.querySelectorAll('#modes input')[1].click() }); await B.waitForTimeout(600); await write(B, 'In one word'); assert.equal(await opens(B), 'person', 'large words too')
    await B.reload(); await ready(B); assert.equal(await B.locator('#events input').count(), 6); assert.equal(await opens(B), 'person')
    await B.locator('.sg-lang a[hreflang="pt"]').first().click(); await B.waitForURL(/\/pt\/tools\/cards\//, { timeout: WAIT }); await ready(B); assert.equal(await B.innerText('#text-note'), pt(GOES)); assert.equal(await B.locator('#events input').count(), 6); assert.equal(await opens(B), 'person')
    await B.locator('.sg-lang a[hreflang="en"]').first().click(); await B.waitForURL(u => !/\/pt\//.test(u.href), { timeout: WAIT }); await ready(B); assert.equal(await opens(B), 'person'); assert.deepEqual([...ana.faults, ...ben.faults], []); await close()
})

test('when the key cannot come along no card is made, and a note that is old still has the key in it: the card is for that key', async () => {
    const { B, press, close } = await answering()
    await B.evaluate(() => { const put = Storage.prototype.setItem; window.back = () => { Storage.prototype.setItem = put }; Storage.prototype.setItem = function () { throw new DOMException('', 'QuotaExceededError') } }); await B.click('#card-answer'); await B.waitForFunction(() => /^This browser keeps no note/.test(document.querySelector('#read-status').textContent), null, { timeout: WAIT }); assert.doesNotMatch(B.url(), /tools/); await B.evaluate(() => window.back())
    await press(); const note = await B.evaluate(() => history.state.cardBack)
    for (const at of [-61000, 600000]) { await go(B, '/404.html'); await B.evaluate(x => { sessionStorage.clear(); sessionStorage.setItem('send.sgit.ai.card-back', x) }, JSON.stringify({ at: Date.now() + at, ...note })); await go(B, '/tools/cards/'); await ready(B); assert.equal(await B.innerText('#text-note'), GOES); assert.equal(await opens(B), 'person', `${at}`) }
    for (const [what, kept, tab] of [['not to be read', '{"at":', null], ['not to be read, in the tab', null, '{"to":'], ['half of it, in the tab', null, '{"to":"AAAA"}'], ['a word from an older page, in the tab', null, '1']]) {
        await go(B, '/404.html'); await B.evaluate(([x, y]) => { sessionStorage.clear(); if (x) sessionStorage.setItem('send.sgit.ai.card-back', x); if (y) sessionStorage.setItem('send.sgit.ai.card-for', y) }, [kept, tab]); await go(B, '/tools/cards/'); await B.waitForSelector('#events input', { timeout: WAIT, state: 'attached' }); await B.fill('#text', 'Not for everybody'); await B.waitForTimeout(1500)
        assert.ok(await B.isDisabled('#save'), what); assert.match(await B.innerText('#text-note'), /^The key of the card cannot be used here/); await B.reload(); await B.waitForSelector('#events input', { timeout: WAIT, state: 'attached' }); await B.fill('#text', 'Not for everybody'); await B.waitForTimeout(1500); assert.ok(await B.isDisabled('#save'), what + ', loaded again')
    }
    const other = await person(); await go(other.page, '/tools/cards/'); await ready(other.page); assert.equal(await other.page.locator('#card-open, #card-ways').count(), 0, 'nobody else is asked'); assert.equal(await opens(other.page), 'open'); await other.context.close(); await close()
})

test('a card never changes the name of a persona that has one; one without a name gets the typed one; and a persona that is gone gives no key', async () => {
    const named = async page => page.evaluate(async () => (await import('/assets/app/accounts.mjs')).current()?.name)
    const begin = async name => { const v = await person(); await go(v.page, '/tools/cards/'); await ready(v.page); await v.page.evaluate(async n => { (await import('/assets/app/accounts.mjs')).start('never', { name: n }) }, name); await go(v.page, '/tools/cards/'); await ready(v.page); await v.page.check('#own-key'); await v.page.waitForSelector('#own-key-make', { timeout: WAIT }); return v }
    const a = await begin('Ana'), { page } = a; assert.equal(await page.locator('#own-key-field').count(), 0, 'it has a name, so none is asked'); assert.match(await page.innerText('#own-key-more'), /says that it is from Ana\./); await page.click('#own-key-make'); await page.waitForSelector('#own-key-name', { timeout: WAIT }); assert.equal(await page.innerText('#own-key-name'), 'Ana'); assert.equal(await named(page), 'Ana')
    const you = await begin('You'); await you.page.fill('#own-key-field', 'Mia'); assert.match(await you.page.innerText('#own-key-more'), /Your persona here gets this name\./); await you.page.click('#own-key-make'); await you.page.waitForSelector('#own-key-name', { timeout: WAIT }); assert.equal(await you.page.innerText('#own-key-name'), 'Mia'); assert.equal(await named(you.page), 'Mia'); await you.context.close()
    await ready(page); const other = await a.context.newPage(); await go(other, '/404.html'); await other.evaluate(async () => { const m = await import('/assets/app/accounts.mjs'); m.end(m.current().id) }); await page.waitForTimeout(500); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.waitForFunction(() => /^Your key is not here any more/.test(document.querySelector('#own-key-says')?.textContent) || !document.querySelector('#own-key'), null, { timeout: WAIT }); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => document.querySelector('#save')?.disabled ?? true)); await a.context.close()
})

test('on /open/ what an answer says leaves the page with it, and a signed one says who signed it and not that nobody did', async () => {
    const { A, B, press, close } = await answering(); await press(); await write(B, 'Yes! I bring cake.'); const back = await save(B); await openCard(A, back); await A.waitForSelector('#card-title', { timeout: WAIT })
    await A.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide'))); assert.doesNotMatch(await A.evaluate(() => document.querySelector('main').textContent), /I bring cake/); assert.match(await A.innerText('main'), /Closed\. What you got still opens it\./)
    const out = await A.evaluate(async () => { const m = await import('/assets/app/card-answer.js'), K = await import('/assets/secret/card-key.mjs'), box = document.createElement('div'), line = document.createElement('p'); line.textContent = 'Signed by a made-up key'; let f; await m.show({ box, got: { template: 'card-answer', text: K.packAnswer({ number: new Uint8Array(16), template: 'card', text: 'Hello' }) }, sealed: 's.x', everybody: true, open() {}, until: '', signed: line, keep: x => { f = x } }); const t = box.textContent; f(); return [t, box.textContent] })
    assert.match(out[0], /Signed by a made-up key/); assert.doesNotMatch(out[0], /It is not signed/); assert.match(out[0], /Hello/); assert.doesNotMatch(out[1], /Hello/); await close()
})

test('the card creator on the home page has the box too: off at the start, in Portuguese with no English, and its card carries the key', async () => {
    const v = await person(PT), { page } = v; await go(page, '/pt/'); await page.waitForLoadState('networkidle'); await page.click('[data-make=card]'); await ready(page); assert.equal(await page.isChecked('#own-key'), false)
    await page.check('#own-key'); await page.waitForSelector('#own-key-field', { timeout: WAIT }); const words = () => page.innerText('#m-card'), none = /\b(the|you|your|before|with|key)\b/i; assert.doesNotMatch(await words(), none)
    await page.fill('#own-key-field', 'Ana'); await page.click('#own-key-make'); await page.waitForSelector('#own-key-name', { timeout: WAIT }); await ready(page); assert.doesNotMatch(await words(), none)
    const had = await inside(page, await save(page)); assert.equal(had.template, 'card-key'); assert.deepEqual(v.faults, []); await v.context.close()
})

test('on the page of an answer nothing says that anybody can open it, and a key that cannot be read stays so in the other language', async () => {
    const { B, press, close } = await answering('Ana', PT), says = () => B.innerText('main'); await press()
    for (const x of ['How do I preview a birthday card before sending it?', 'The chat that carries the picture can open it too, as anybody who has it can.']) assert.ok(!(await says()).includes(pt(x)), x)
    assert.ok((await says()).includes(pt('How your friend reads it'))); assert.deepEqual(await english(B, 'Ana'), [])
    await go(B, '/404.html'); await B.evaluate(() => sessionStorage.setItem('send.sgit.ai.card-for', '{"to":')); await go(B, '/pt/tools/cards/')
    await B.waitForSelector('#events input', { timeout: WAIT, state: 'attached' }); assert.ok((await B.innerText('#text-note')).startsWith(pt('The key of the card cannot be used here. Open the card again, and press Make one back.')))
    await B.locator('.sg-lang a[hreflang="en"]').first().click(); await B.waitForURL(u => !/\/pt\//.test(u.href), { timeout: WAIT }); await B.waitForSelector('#events input', { timeout: WAIT, state: 'attached' }); assert.match(await B.innerText('#text-note'), /^The key of the card cannot be used here/)
    await B.fill('#text', 'Not for everybody'); await B.waitForTimeout(1500); assert.ok(await B.isDisabled('#save')); await close()
    const v = await person(); await go(v.page, '/tools/cards/'); await ready(v.page); assert.match(await v.page.innerText('main'), /How do I preview a birthday card/, 'on the usual page it stays'); await v.context.close()
})

test('what the box says when something is wrong is in Portuguese too: no name, a name that is too long, and a browser that keeps no key; and without a persona it promises none a name', async () => {
    const v = await person(PT), { page } = v, told = async en => { await page.waitForFunction(t => document.querySelector('#own-key-says')?.textContent === t, pt(en), { timeout: WAIT }) }
    await go(page, '/pt/tools/cards/'); await ready(page); await page.check('#own-key'); await page.waitForSelector('#own-key-field', { timeout: WAIT }); assert.ok((await page.innerText('#own-key-more')).includes(pt('Your persona here gets this name.')))
    await page.click('#own-key-make'); await told('Write the name that they know you by.'); assert.deepEqual(await english(page), [])
    await page.uncheck('#own-key'); await v.context.close()
    const w = await person(PT), p = w.page; await p.addInitScript(() => Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true })); await go(p, '/pt/tools/cards/'); await ready(p); await p.check('#own-key')
    await p.waitForFunction(t => document.querySelector('#own-key-says')?.textContent === t, pt('This browser does not let us keep a key. A private window can be the reason. Try a normal window.'), { timeout: WAIT }); assert.ok(await p.isDisabled('#save')); await w.context.close()
    const o = await person(PT), q = o.page; await go(q, '/404.html'); await q.evaluate(async () => { const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(), { myKeys } = await import('/assets/app/keystore.js'), pair = await send.keys.makeKeyPair(), kept = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable: false }); await myKeys.put({ fingerprint: kept.fingerprint, privateKey: kept.privateKey, publicText: await send.keys.publicKeyText(kept.publicKey), created: new Date().toISOString(), backup: false }) })
    await go(q, '/pt/tools/cards/'); await ready(q); await q.check('#own-key'); await q.waitForSelector('#own-key-field', { timeout: WAIT }); assert.ok(!(await q.innerText('#own-key-more')).includes(pt('Your persona here gets this name.')))
    await q.fill('#own-key-field', 'Ç'.repeat(40)); await q.click('#own-key-make'); await q.waitForFunction(t => document.querySelector('#own-key-says')?.textContent === t, pt('This name is too long for the card. Take a shorter one.'), { timeout: WAIT }); await q.fill('#own-key-field', 'A\u202Eb'); await q.click('#own-key-make'); await q.waitForFunction(t => document.querySelector('#own-key-says')?.textContent === t, pt('The name on this card has letters that a page cannot show safely.'), { timeout: WAIT }); await q.fill('#own-key-field', 'Ana'); await q.click('#own-key-make'); await q.waitForSelector('#own-key-name', { timeout: WAIT }); assert.equal(await q.innerText('#own-key-name'), 'Ana'); await o.context.close()
})

/* Every way off the page of an answer that keeps it in the tab, two after another, in each order (cl-2.send.qa found six that made an open card). Each begins in English with no language remembered: with one, Back never meets the page that sends on to another language. Each time the card is for that key, or the page says that the key is gone and nothing can be made. */
run('an answer to a key never becomes a card that anybody can open: the language, all the kinds, Back, loading again, a new visit and a # in the address, each two in each order, and a new tab', { skip: skip('roads') }, async () => {
    const { B, press, close } = await answering('Ana'); await press(); await ready(B)
    const note = await B.evaluate(() => history.state.cardBack), here = () => B.waitForFunction(() => document.querySelector('#events input') && document.querySelector('#text-note')?.textContent && document.readyState === 'complete', null, { timeout: WAIT })
    const cards = () => /\/tools\/cards\/$/.test(new URL(B.url()).pathname), moved = async act => { const mark = `m${Math.random()}`; await B.evaluate(m => { globalThis.mark = m }, mark); await act(); await B.waitForFunction(m => globalThis.mark !== m, mark, { timeout: WAIT }) }
    const WAYS = {
        language: () => moved(() => B.locator(`.sg-lang a[hreflang="${/\/pt\//.test(B.url()) ? 'en' : 'pt'}"]`).first().click()),
        kinds: async () => { if (await B.locator('#all-cards').count()) await moved(() => B.click('#all-cards')) },
        back: async () => { await B.goBack(); if (!cards()) await B.goForward() },
        again: () => B.reload(), visit: () => go(B, `${/\/pt\//.test(B.url()) ? '/pt' : ''}/tools/cards/`),
        '#': () => B.evaluate(() => { location.hash = '#main' }),          // as the first link of the page does, for a keyboard
    }
    const wrong = [], begin = async () => { await go(B, '/404.html'); await B.evaluate(x => { sessionStorage.clear(); localStorage.clear(); sessionStorage.setItem('send.sgit.ai.card-back', x) }, JSON.stringify({ at: Date.now(), ...note })); await go(B, '/tools/cards/'); await ready(B) }
    const looks = async (P, name) => {
        await P.fill('#text', 'Only for Ana'); await P.waitForTimeout(900); const can = await P.waitForFunction(() => !document.querySelector('#save').disabled, null, { timeout: 5000 }).then(() => true, () => false)          // drawn, or it stays closed
        if (!can) { const t = /\/pt\//.test(P.url()) ? pt : x => x; if (await P.innerText('#text-note') === t('Your answer goes back to the key that came with this card. Nothing else opens it.')) wrong.push(`${name}: no card, and it does not say why`) }
        else if ((await inside(P, await save(P))).opens !== 'person') wrong.push(`${name}: anybody can open it`)
    }
    for (const one of Object.keys(WAYS)) for (const two of Object.keys(WAYS)) {
        await begin()
        for (const way of [one, two]) { await WAYS[way](); assert.ok(cards(), B.url()); await here() }
        await looks(B, `${one}, ${two}`)
    }
    for (const [name, link] of [['all the kinds', '#all-cards'], ['the language', '.sg-lang a[hreflang="pt"]']]) {          // in a new tab nothing of this tab comes along
        await begin(); const comes = B.context().waitForEvent('page', { timeout: 2500 }).catch(() => null); await B.locator(link).first().click({ modifiers: ['ControlOrMeta'] }); const P = await comes; if (!P) { assert.ok(cards()); continue } await P.waitForFunction(() => document.querySelector('#events input') && document.querySelector('#text-note')?.textContent, null, { timeout: WAIT }); await looks(P, `${name}, in a new tab`); await P.close()
    }
    assert.deepEqual(wrong, []); await close()
})

const BEGAN = 'Earlier in this tab you began an answer for one person only. No card is made here until you choose.', shut = async (page, why) => { await page.fill('#text', 'Not for everybody'); await page.waitForTimeout(1500); assert.ok(await page.isDisabled('#save'), why) }
test('the one way to an open card is a press that says so: what was typed stays, and from then on the tab is as any other', async () => {
    for (const [o, t, at] of [[{}, x => x, ''], [PT, pt, '/pt']]) {
        const { ana, ben, B, press, close } = await answering('Ana', o); await press(); await write(B, 'For all of you'); assert.equal(await opens(B), 'person'); assert.ok(await B.isHidden('#card-ordinary'), 'folded, while all is well'); await B.click('#card-ways summary'); assert.ok((await B.innerText('#card-ways')).includes(t('Anybody who has the picture of an ordinary card can open it.')))
        await B.click('#card-ordinary'); await ready(B); assert.equal(await B.inputValue('#text'), 'For all of you'); assert.ok((await B.innerText('#card-open')).startsWith(t('This card is open to anybody who has the picture. To answer the key of the card that you opened, open that card again, and press Make one back.')))
        assert.equal(await B.locator('#card-ways, #card-from').count(), 0); assert.ok(!(await B.innerText('#text-note')).includes(t(GOES))); assert.ok(await B.isVisible('.c-try')); await B.waitForTimeout(1200); await ready(B); const all = await inside(B, await save(B)); assert.deepEqual([all.opens, all.template, all.text], ['open', 'card', 'For all of you'])
        if (at) assert.deepEqual(await english(B, 'Ana'), [])
        await B.reload(); await ready(B); assert.equal(await B.locator('#card-ways').count(), 0); assert.equal(await opens(B), 'open'); await go(B, `${at}/tools/cards/`); await ready(B); assert.equal(await opens(B), 'open'); assert.deepEqual([...ana.faults, ...ben.faults], []); await close()
    }
})

test('another visit in the same tab, the home page, the page for an invitation and a card with no key: no card before the person says which of the two it is', async () => {
    const { B, press, close } = await answering(); const plain = await person(); await go(plain.page, '/tools/cards/'); await ready(plain.page); await write(plain.page, 'No key in this one'); const open = await save(plain.page); await plain.context.close(); await press()
    await go(B, '/tools/cards/'); await B.waitForSelector('#card-ways', { timeout: WAIT }); assert.equal(await B.innerText('#text-note'), BEGAN); await shut(B, 'a new visit'); assert.equal(await B.innerText('#says'), BEGAN)
    await B.click('#card-go-on'); await ready(B); assert.equal(await B.innerText('#text-note'), GOES); assert.match(await B.innerText('#card-from'), /Ana/); assert.equal(await B.inputValue('#text'), 'Not for everybody'); assert.equal(await opens(B), 'person'); await B.reload(); await ready(B); assert.equal(await opens(B), 'person')
    await go(B, '/'); await B.click('[data-make=card]'); await B.waitForSelector('#card-ways', { timeout: WAIT }); await shut(B, 'the home page'); await B.click('#card-go-on'); await B.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await ready(B); assert.equal(await opens(B), 'person', 'from the home page to the answer')
    await go(B, '/use-cases/send-an-invitation/'); await B.waitForSelector('#card-ways', { timeout: WAIT }); await shut(B, 'an invitation')
    await openCard(B, open); await B.waitForSelector('#read-next-link:not([hidden])', { timeout: WAIT }); await B.click('#read-next-link'); await B.waitForURL(/\/tools\/cards\/$/, { timeout: WAIT }); await B.waitForSelector('#card-ways', { timeout: WAIT }); await shut(B, 'an answer to a card with no key')
    await B.click('#card-ordinary'); await ready(B); assert.equal(await opens(B), 'open'); await go(B, '/use-cases/send-an-invitation/'); await B.waitForSelector('#events input', { timeout: WAIT, state: 'attached' }); assert.equal(await B.locator('#card-ways').count(), 0); await close()
})

test('the mark is written before the page is left: when it is not kept, one stays on the opened card; and a page that the browser kept whole begins anew', async () => {
    const { B, press, close } = await answering()
    for (const how of ['refuses', 'forgets']) { await B.evaluate(h => { const put = Storage.prototype.setItem; window.back = () => { Storage.prototype.setItem = put }; Storage.prototype.setItem = function (k, v) { if (k !== 'send.sgit.ai.card-for') return put.call(this, k, v); if (h === 'refuses') throw new DOMException('', 'QuotaExceededError') } }, how); await B.click('#card-answer'); await B.waitForFunction(() => /^This browser keeps no note/.test(document.querySelector('#read-status').textContent), null, { timeout: WAIT }); await B.waitForTimeout(500); assert.doesNotMatch(B.url(), /tools/, how); assert.equal(await B.evaluate(() => sessionStorage.getItem('send.sgit.ai.card-back')), null, how); await B.evaluate(() => { window.back(); document.querySelector('#read-status').textContent = '' }) }
    await press(); const mark = await B.evaluate(() => sessionStorage.getItem('send.sgit.ai.card-for')); const v = await person(), { page } = v; await go(page, '/tools/cards/'); await ready(page); assert.equal(await opens(page), 'open')
    await page.evaluate(m => { sessionStorage.setItem('send.sgit.ai.card-for', m); dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })) }, mark); await page.waitForSelector('#card-ways', { timeout: WAIT }); await shut(page, 'kept whole by the browser'); await v.context.close(); await close()
})

test('on the page of an answer no link to another language can be opened in a new tab or copied, and a press and a key of the keyboard still go there; after the press for an ordinary card they are links again', async () => {
    const { B, press, close } = await answering(); const links = page => page.$$eval('.sg-lang a[hreflang], footer a[data-other]', l => l.map(a => [a.getAttribute('href'), a.tabIndex, a.getAttribute('role')])), none = l => { assert.ok(l.length >= 3); for (const x of l) assert.deepEqual(x, [null, 0, 'link']) }
    await B.evaluate(() => { localStorage.clear() }); await press(); none(await links(B)); assert.equal(await B.evaluate(() => document.querySelector('#all-cards').tagName), 'BUTTON')
    const n = B.context().pages().length; for (const o of [{ modifiers: ['ControlOrMeta'] }, { button: 'middle' }, { modifiers: ['Shift'] }]) { await B.locator('.sg-lang a[hreflang="pt"]').first().click(o); await B.waitForTimeout(400) } assert.equal(B.context().pages().length, n); assert.doesNotMatch(B.url(), /\/pt\//); none(await links(B))
    await B.locator('.sg-lang a[hreflang="pt"]').first().focus(); await B.keyboard.press('Enter'); await B.waitForURL(/\/pt\/tools\/cards\//, { timeout: WAIT }); await ready(B); none(await links(B)); assert.equal(await B.innerText('#text-note'), pt(GOES)); assert.equal(await opens(B), 'person'); assert.equal(new URL(B.url()).hash, '')
    await B.click('#card-ways summary'); await B.click('#card-ordinary'); await ready(B); for (const [href, tab, role] of await links(B)) { assert.match(href, /tools\/cards\/\?lang=/); assert.equal(tab, 0); assert.equal(role, null) }
    const v = await person(); await go(v.page, '/tools/cards/'); await ready(v.page); assert.ok((await links(v.page)).every(x => x[0]), 'and for nobody else'); await v.context.close(); await close()
})
