/* test_make.mjs: the top of the home page (Issues__Send #1102): what do you want to make, what do you have already, and your key. In English and in Portuguese.
 *
 *   SEND_API=<checkout> node --test tests/test_make.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { pt } from './lang.mjs'
import * as M from './browser.mjs'
const { go, visitor, look, WAIT } = M
before(M.start); after(M.end)
const ASK = 'What do you want to make?', READY = 'Your card is ready.'
const BOTH = [['/', ASK, READY], ['/pt/', pt(ASK), pt(READY)]]

test('whoever has a file already: one press opens the choice of a file, on the first screen, and the file is in the box that sends and in sight', async () => {
    for (const [at] of BOTH) for (const [width, height] of [[1280, 800], [390, 844]]) {
        const v = await visitor({ viewport: { width, height } }), { page } = v; await go(page, at)
        const all = await page.locator('.m-have').boundingBox(); assert.ok(all.y + all.height <= height, `${at} ${width}: ${JSON.stringify(all)}`)
        const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: WAIT }), page.click('#m-file')]); await chooser.setFiles({ name: 'made-up plan.txt', mimeType: 'text/plain', buffer: Buffer.from('Saturday at ten') })
        await page.waitForFunction(() => document.querySelector('#send-form').innerText.includes('made-up plan.txt'), null, { timeout: WAIT }); await page.waitForFunction(() => { const r = document.getElementById('start').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 }, null, { timeout: WAIT })
        assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('a card is made on the home page itself: its code comes with the press and not before, the card is ready, "Something else" goes back to the three, and nothing leaves the page', async () => {
    for (const [at, title, ready] of BOTH) for (const [width, colorScheme] of [[1280, 'light'], [390, 'dark'], [320, 'light']]) {
        const v = await visitor({ viewport: { width, height: 844 }, colorScheme }), { page } = v, asked = []; page.on('request', r => { if (!r.url().startsWith('blob:') && !r.url().startsWith('data:')) asked.push(`${r.method()} ${new URL(r.url()).pathname}`) }); await go(page, at); await page.waitForLoadState('load')
        assert.equal(await page.innerText('h1'), title); assert.equal(await page.locator('h1').count(), 1); assert.ok(!asked.some(a => /tools\/(cards\.(mjs|css)|occasions\.webp)/.test(a)), 'not before the press'); await look(page, `make-${at === '/' ? 'en' : 'pt'}-${width}`)
        await page.click('[data-make=card]'); await page.waitForFunction(w => document.getElementById('says').textContent === w, ready, { timeout: WAIT }); assert.ok(await page.isHidden('.m-tiles')); assert.equal(await page.evaluate(() => document.activeElement.id), 'm-card-h'); assert.ok(await page.isVisible('#events')); assert.ok(await page.isHidden('#drawings')); await look(page, `make-card-${at === '/' ? 'en' : 'pt'}-${width}`)
        await page.fill('#text', 'A made-up greeting'); await page.waitForFunction(w => !document.getElementById('save').disabled && document.getElementById('says').textContent === w, ready, { timeout: WAIT }); const d = await M.saved(page, () => page.click('#save')); assert.match(d.name, /\.png$/)
        assert.deepEqual(asked.filter(a => !a.startsWith('GET ')), [], 'nothing is sent'); assert.ok(!asked.some(a => a.includes('greeting')))
        await page.click('#m-back'); assert.ok(await page.isVisible('.m-tiles')); assert.ok(await page.isHidden('#m-card')); assert.equal(await page.evaluate(() => document.activeElement.dataset.make), 'card'); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('when the code of the card does not come, the press leads to the page of the card creator', async () => {
    const v = await visitor(), { page } = v; await page.route('**/tools/cards.mjs', r => page.url().includes('/tools/cards/') ? r.continue() : r.abort()); await go(page, '/'); await page.click('[data-make=card]'); await page.waitForURL('**/tools/cards/', { timeout: WAIT }); await v.context.close()
})
test('the key stands on the home page, below what one makes and above the examples, and leads to Keys', async () => {
    for (const [at] of BOTH) { const v = await visitor(), { page } = v; await go(page, at); const y = await page.evaluate(() => ['#make', '#your-key', '#x-car', '#start'].map(s => document.querySelector(s).getBoundingClientRect().top)); assert.deepEqual([...y].sort((a, b) => a - b), y); assert.match(await page.getAttribute('#k-give', 'href'), /^(\/pt)?\/keys\/$/); await v.context.close() }
})
test('the place of the key does not grow when the key comes, and nothing below it moves', async () => {
    for (const [at] of BOTH) for (const width of [1280, 390]) {
        const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await v.context.addInitScript(() => { try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ } }); await go(page, at)
        const high = () => page.evaluate(() => document.getElementById('your-key').offsetHeight), before = await page.evaluate(() => document.getElementById('your-key').dataset.state) === 'waiting' ? await high() : null
        await page.waitForSelector('#your-key[data-state=ready]', { timeout: WAIT }); if (before) assert.ok(Math.abs(await high() - before) <= 40, `${at} ${width}: ${before}, then ${await high()}`); assert.ok(await page.isVisible('#k-pic')); await look(page, `make-key-${at === '/' ? 'en' : 'pt'}-${width}`); await v.context.close()
    }
})
test('the back button from the card goes back to the three, and not out of the page; the words that were typed are there when the card is opened again (cl-1.send.qa, 31 December 2026)', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v, words = 'Made up: tea on Sunday', open = async () => { await page.click('[data-make=card]'); await page.waitForSelector('#m-card #text', { timeout: WAIT }) }
    await go(page, '/learn/'); await page.evaluate(() => { location.href = '/' }); await page.waitForSelector('[data-make=card]', { timeout: WAIT }); await page.waitForLoadState('networkidle'); await open(); await page.fill('#m-card #text', words); await page.goBack(); await page.waitForTimeout(500)
    assert.equal(await page.evaluate(() => location.pathname), '/', 'still on the home page'); assert.ok(await page.isVisible('.m-tiles')); await open(); assert.equal(await page.inputValue('#m-card #text'), words)
    await page.reload(); await page.waitForSelector('#m-card #text', { timeout: WAIT }); assert.ok(await page.isHidden('.m-tiles'), 'after a reload the card is still open'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('the card on the home page in Portuguese has no sentence in English (cl-1.send.qa, 31 December 2026)', async () => {
    const v = await visitor({ locale: 'pt-PT', viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/pt/'); await page.waitForLoadState('networkidle'); await page.click('[data-make=card]'); await page.waitForSelector('#m-card #text', { timeout: WAIT }); await page.waitForTimeout(800)
    assert.doesNotMatch(await page.innerText('#m-card'), /\b(the|you|your|before|with|paste)\b/i); await v.context.close()
})
test('no way on the first screen is a dead end for somebody who has the key of nobody: the letter can be written at once, and the recording says that it opens another page and leads to the recorder itself (#1127, #1129)', async () => {
    for (const [at] of BOTH) { const v = await visitor(), { page } = v; await go(page, at); assert.deepEqual(await page.$$eval('.m-tiles a', l => l.map(a => a.getAttribute('href').replace('/pt/', '/'))), ['/tools/cards/', '/use-cases/write-to-each-other/', 'https://video-recorder.tool.sovereignweb.site/v0.2.2/']); { const says = 'Yourself or your screen, on another page of ours'; assert.equal(await page.innerText('.m-tiles li:last-child span'), at === '/' ? says : pt(says)) }; assert.doesNotMatch(await page.innerText('.m-top'), /free|grátis/i)
        await page.click('.m-tiles a[href*=write-to-each-other]'); await page.click('#letter-new'); await page.waitForSelector('#lo-text', { timeout: WAIT }); assert.ok(await page.isEditable('#lo-text'), 'no name and no key first'); await v.context.close() }
})
test('while a card is open, the question and "I already have something" are out of the way, and come back with the three; the page keeps its one large heading', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/'); await page.click('[data-make=card]'); await page.waitForSelector('#m-card #text', { timeout: WAIT }); assert.ok(await page.isHidden('.m-have')); assert.equal(await page.locator('h1').count(), 1); assert.ok((await page.locator('.m-top h1').boundingBox()).height <= 1)
    await page.click('#m-back'); await page.waitForSelector('.m-tiles', { timeout: WAIT }); assert.ok(await page.isVisible('.m-have')); assert.ok((await page.locator('.m-top h1').boundingBox()).height > 20); assert.deepEqual(v.faults, []); await v.context.close()
})
test('where no key is offered, the place of the key keeps its height too, and what stands below stays where it is; at another width it is measured anew (cl-1.send.qa, 31 December 2026)', async () => {
    for (const [at] of BOTH) for (const width of [1280, 390]) {
        const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; let free; const held = new Promise(ok => { free = ok }); await page.route('**/your-key.mjs', async r => { await held; await r.continue() })
        await go(page, at); const y = () => page.evaluate(() => Math.round(document.getElementById('start').getBoundingClientRect().top + scrollY)), before = await y(); assert.equal(await page.getAttribute('#your-key', 'data-state'), 'waiting'); free()
        await page.waitForSelector('#your-key[data-state=link]', { timeout: WAIT }); assert.equal(await y(), before, `${at} ${width}`); await page.setViewportSize({ width: width - 40, height: 844 }); await page.waitForFunction(() => document.getElementById('your-key').style.minHeight === '', null, { timeout: WAIT }); await v.context.close()
    }
})
test('on a phone the line to send with the card is seen to its end, with the address, and its button does not touch it', async () => {
    for (const [at,, ready] of BOTH) for (const width of [390, 320]) {
        const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await go(page, at); await page.click('[data-make=card]'); await page.waitForFunction(w => document.getElementById('says').textContent === w, ready, { timeout: WAIT })
        const r = await page.evaluate(() => { const l = document.getElementById('line'), b = document.getElementById('copy-line').getBoundingClientRect(); return { cut: l.scrollHeight - l.clientHeight, gap: b.top - l.getBoundingClientRect().bottom } }); assert.ok(r.cut <= 1 && r.gap >= 8, `${at} ${width}: ${JSON.stringify(r)}`); await v.context.close()
    }
})
test('a ready card dragged away counts only after an accepted drop (#1165)', async () => {
    const { page, context } = await visitor()
    try {
        await go(page, '/')
        await page.click('[data-make=card]')
        await page.waitForSelector('#m-card #text', { timeout: WAIT })
        await page.fill('#text', 'Made up for the drop test')
        await page.waitForFunction(w => !document.getElementById('save').disabled && document.getElementById('says').textContent === w, READY, { timeout: WAIT })
        const observed = await page.evaluate(() => {
            const card = document.getElementById('card'), seen = []
            document.addEventListener('send-job', e => seen.push(e.detail))
            const drag = (type, effect) => {
                const e = new DragEvent(type)          // a DataTransfer that a script makes stays at 'none' in Chromium, so the event is given its own
                Object.defineProperty(e, 'dataTransfer', { value: { dropEffect: effect } })
                card.dispatchEvent(e)
            }
            drag('dragstart', 'none')
            drag('dragend', 'none')
            const cancelled = seen.length
            drag('dragstart', 'none')
            drag('dragend', 'copy')
            drag('dragend', 'copy')
            return { cancelled, seen }
        })
        assert.deepEqual(observed, { cancelled: 0, seen: [['make-a-card', 'hand-over']] })
        const real = await page.evaluate(() => {          // and a real drag of the mouse, onto a place that takes it and onto one that does not
            window.seenDrops = []; document.addEventListener('send-job', e => window.seenDrops.push(e.detail))
            for (const [id, left] of [['takes', 0], ['refuses', 130]]) {
                const d = document.createElement('div'); d.id = id; d.style.cssText = `position:fixed;top:0;left:${left}px;width:120px;height:90px;background:#ccc;z-index:99`
                if (id === 'takes') { d.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }); d.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation() }) }
                else d.addEventListener('dragover', e => { e.stopPropagation(); e.dataTransfer.dropEffect = 'none' })
                document.body.append(d)
            }
            return true
        })
        assert.ok(real)
        await page.locator('#card').dragTo(page.locator('#refuses')); assert.deepEqual(await page.evaluate(() => window.seenDrops), [])
        await page.locator('#card').dragTo(page.locator('#takes')); await page.waitForFunction(() => window.seenDrops.length > 0, null, { timeout: WAIT }); assert.deepEqual(await page.evaluate(() => window.seenDrops), [['make-a-card', 'hand-over']])
    } finally { await context.close() }
})

test('for the count, a card says two steps by name and nothing else: the first letter that somebody types, and that it was taken along; an occasion, a colour and a copy that fails are none', async () => {
    const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await page.addInitScript(() => { window.steps = []; document.addEventListener('send-job', e => steps.push(JSON.stringify(e.detail))) }); await go(page, '/'); await page.click('[data-make=card]'); const ready = () => page.waitForFunction(w => !document.getElementById('save').disabled && document.getElementById('says').textContent === w, READY, { timeout: WAIT }), steps = () => page.evaluate(() => window.steps)
    await ready(); await page.locator('#events input').nth(1).check(); await ready(); await page.evaluate(() => { navigator.clipboard.write = () => Promise.reject(new Error('made up')) }); if (await page.isVisible('#copy')) { await page.click('#copy'); await page.waitForTimeout(300) } assert.deepEqual(await steps(), [])
    await page.fill('#text', 'A made-up secret greeting'); assert.deepEqual(await steps(), ['["make-a-card","write"]']); await ready(); await M.saved(page, () => page.click('#save')); await page.waitForFunction(() => steps.length === 2, null, { timeout: WAIT }); assert.deepEqual(await steps(), ['["make-a-card","write"]', '["make-a-card","hand-over"]']); assert.deepEqual(v.faults, []); await v.context.close()
})

test('on a small phone what one can make comes first, side by side, and "Choose a file" is on the first screen (#1165)', async () => {
    for (const [at] of BOTH) for (const [width, height] of [[390, 664], [360, 640], [320, 640], [320, 568]]) {
        const { page, context } = await visitor({ viewport: { width, height }, hasTouch: true })
        try {
            await go(page, at); await page.evaluate(() => document.fonts.ready)
            const tiles = await page.locator('.m-tiles > li').evaluateAll(all => all.map(x => { const r = x.getBoundingClientRect(), b = x.querySelector('b'); return { top: r.top, bottom: r.bottom, cut: b.scrollWidth > b.clientWidth } })), file = await page.locator('#m-file').boundingBox()
            const say = JSON.stringify({ at, width, height, tiles, file })
            assert.equal(tiles.length, 3); assert.equal(new Set(tiles.map(t => t.top)).size, 1, say); assert.ok(!tiles.some(t => t.cut), say)
            assert.ok(tiles[0].bottom <= file.y && file.y + file.height <= height, say)
            assert.match(await page.locator('.m-tiles a').last().ariaSnapshot(), at === '/' ? /on another page of ours/ : /./)
        } finally { await context.close() }
    }
})
