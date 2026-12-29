/* test_briefing_page.mjs: a picture with signed files in it, given to /open/, to the box of the home page and to /briefing/ (Issues__Send #857). SHOTS and AXE as in browser.mjs.
 *
 *   node --test tests/test_briefing_page.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, start, end, visitor, go, look, noFault, saved, picture } from './browser.mjs'
import { parcel, te } from './parcel.mjs'

before(start, { timeout: WAIT }); after(end)
const D = { format: 'debrief/1', from: 'cl-1.send.crm@dinis', number: 7, version: '1.0', at: '2026-12-29T16:00:00Z', status_says: 'Going well.', headline: 'Seven things <b>stand</b>', needs: [{ title: 'A name', text: 'See https://example.com/x', link: 'https://example.com/y', options: ['I agree', 'I want changes'] }], blockers: [{ what: 'The key', who: 'Mira', says: 'Not here yet.' }], next: [], slides: [{ file: 's/1.png', title: 'One' }, { file: 's/2.png', title: 'Two' }, { file: 's/bad.svg', title: 'Three' }], since_last: [{ when: 'Monday', what: 'It began' }] }
const slide = page => page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }), x = c.getContext('2d'); x.fillStyle = '#5CD6C4'; x.fillRect(0, 0, 640, 360); return c.toDataURL('image/png').split(',')[1] }).then(b => Buffer.from(b, 'base64'))
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" onload="parent.EVIL=1"><script>parent.EVIL=1</script></svg>', HTML = '<script>parent.EVIL=1;fetch("https://example.com/")</script>'
async function made(page, opts) { const p = await slide(page); return Buffer.from(await parcel({ 'debrief.json': JSON.stringify(D), 'read.md': '# Hello', 's/1.png': p, 's/2.png': p, 's/bad.svg': SVG, 'evil.png': SVG, 'page.html': HTML, 'film.mp4': 'xxxx' }, opts)) }
const drop = async (page, at, body) => { const dt = await page.evaluateHandle(b => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'seven.png', { type: 'image/png' })); return d }, body.toString('base64')); for (const t of ['dragenter', 'dragover', 'drop']) await page.dispatchEvent(at, t, { dataTransfer: dt }) }
const inside = async page => { const f = await (await page.waitForSelector('.briefing-frame', { timeout: WAIT })).contentFrame(); await f.waitForSelector('#b-view h1', { timeout: WAIT }); return f }

describe('a picture with a briefing in it (#857)', { concurrency: 3 }, () => {
    for (const [where, at, zone] of [['open', '/open/', '.o-drop'], ['home', '/', '#drop'], ['send', '/send/', '#drop']]) for (const width of [390, 1280]) test(`${where}, ${width} px: dropped there, it opens there, on a page that can talk to nobody`, async () => {
        const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await go(page, at); await page.waitForLoadState('networkidle'); const body = await made(page), asked = []
        await drop(page, zone, body); page.on('request', r => asked.push(r.url())); const f = await inside(page)
        assert.equal(await f.innerText('#b-view h1'), 'Seven things <b>stand</b>'); assert.match(await f.innerText('#b-who'), /^Signed with a key that we do not know: ([0-9a-f]{4} ){4}[0-9a-f]{4}\./); assert.equal(await f.locator('#b-view a').count(), 0)
        assert.ok(await f.isHidden('.sg-header')); for (const p of [page, f]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'wider than the window')
        await f.click('text=Choose 2'); await f.click('.b-answers summary'); assert.match(await f.innerText('.b-answers pre'), /debrief 7 of cl-1\.send\.crm@dinis[^]*1\. A name: I want changes/)
        await look(page, `briefing-${where}-${width}`); assert.deepEqual(asked.filter(u => !/^(blob:|http:\/\/127\.0\.0\.1)/.test(u)), []); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('what is inside is text, a picture or a file to save; no HTML, no SVG; the arrows; axe', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 844 }, acceptDownloads: true }), { page } = v; await go(page, '/open/'); await page.setInputFiles('#open-picture', picture(await made(page))); const f = await inside(page); await noFault(page, 'briefing-now')
        await f.click('#t-slides'); assert.match(await f.innerText('#p-slides [role=status]'), /^1 of 2/); assert.ok(await f.isHidden('.b-arrow.left')); await page.keyboard.press('ArrowRight'); assert.match(await f.innerText('#p-slides [role=status]'), /^2 of 2/); assert.ok(await f.isHidden('.b-arrow.right')); await noFault(page, 'briefing-slides')
        await f.click('#t-files'); for (const n of ['page.html', 'evil.png', 's/bad.svg', 'film.mp4']) { assert.equal(await f.locator(`[aria-label="Look at ${n}"]`).count(), 0, n); assert.equal(await f.locator(`[aria-label="Save it: ${n}"]`).count(), 1, n) }
        await f.click('[aria-label="Look at read.md"]'); assert.equal(await f.innerText('#p-files pre'), '# Hello'); const got = await saved(page, () => f.click('[aria-label="Save it: page.html"]')); assert.equal(String(got.body), HTML); await noFault(page, 'briefing-files')
        assert.equal(await f.evaluate(() => globalThis.EVIL), undefined); assert.equal(await f.evaluate(() => fetch('https://example.com/').then(() => 'out', () => 'shut')), 'shut')
        assert.deepEqual(await f.evaluate(() => { const no = g => { try { g(); return 'open' } catch { return 'shut' } }; return [self.origin, no(() => localStorage.length), no(() => indexedDB.open('x')), no(() => parent.document.body), no(() => document.cookie)] }), ['null', 'shut', 'shut', 'shut', 'shut']); await v.context.close()
    })
    test('the frame is dark or light as the page around it, by the choice of the person', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 844 }, colorScheme: 'light' }), { page } = v; await go(page, '/open/'); await page.evaluate(() => { document.documentElement.dataset.theme = 'night' }); await page.setInputFiles('#open-picture', picture(await made(page))); const f = await inside(page); assert.equal(await f.evaluate(() => document.documentElement.dataset.theme), 'night'); await noFault(page, 'briefing-dark'); await v.context.close()
    })
    test('changed after it was signed: one sentence, and nothing of it is shown, on /open/ too', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/open/'); const bad = await made(page, { entries: e => e.map(x => x[0] === 'files/read.md' ? [x[0], te('# Other')] : x) })
        await page.setInputFiles('#open-picture', picture(bad)); const f = await (await page.waitForSelector('.briefing-frame', { timeout: WAIT })).contentFrame(); await f.waitForSelector('#b-says.error', { timeout: WAIT }); assert.match(await f.innerText('#b-says'), /changed after it was signed\. Nothing was opened/); assert.ok(await f.isHidden('#b-view')); await v.context.close()
    })
    test('by itself /briefing/ opens nothing, and says where to go; another page of the same site cannot hand it a reply form either', async () => {
        const v = await visitor(), { page } = v; await go(page, '/briefing/'); const b = [...await made(page)]; await page.evaluate(b => postMessage({ what: 'send.sgit.ai/briefing/take', bytes: Uint8Array.from(b).buffer }, '*'), b); await page.waitForTimeout(600); assert.ok(await page.isHidden('#b-view')); assert.equal(await page.locator('input[type=file]').count(), 0); assert.equal(await page.getAttribute('#b-door a.btn', 'href'), '/open/'); await noFault(page, 'briefing-alone'); await v.context.close()
    })
    test('in Portuguese: every word of ours, and none of the sender', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/open/?lang=pt'); await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); const theirs = { ...D, status_says: 'Files', headline: 'Slides', needs: [{ title: 'Now', text: 'Save', why: 'Look', options: ['Finished', 'Later'] }], blockers: [{ what: 'Live', who: 'Blocked', says: 'Files' }], work: [{ name: 'Waits', state: 'live', says: 'Slides' }], next: [{ what: 'Files', who: 'Now' }], since_last: [{ when: 'Now', what: 'Slides' }], know: ['Save'] }, p = await slide(page)
        await page.setInputFiles('#open-picture', picture(Buffer.from(await parcel({ 'debrief.json': JSON.stringify(theirs), 'Save': 'Files', 's/1.png': p, 's/2.png': p })))); const f = await inside(page); await f.waitForFunction(() => document.documentElement.lang === 'pt-PT' && /Agora/.test(document.querySelector('#t-now')?.textContent), null, { timeout: WAIT }); await f.locator('.b-note summary').first().click(); await f.locator('.b-choices button').first().click()
        assert.match(await page.innerText('#link-title'), /Uma imagem com vários ficheiros/); const seen = []; for (const t of ['now', 'since', 'slides', 'files']) { await f.click(`#t-${t}`); seen.push(...await f.evaluate(() => { const w = document.createTreeWalker(document.querySelector('#b-view'), 4), out = []; while (w.nextNode()) { const e = w.currentNode.parentElement; if (e.getClientRects().length && w.currentNode.data.trim()) out.push([!!e.closest('[translate=no], pre, textarea'), w.currentNode.data.trim()]) } return out })) }
        const english = /\b(the|is|are|and|you|your|this|what|with|file|files|slide|slides|save|look|choose|note|answer|signed|nothing|now|next|waits|live|later|finished|working|blocked)\b/i, ours = seen.filter(([own]) => !own).map(([, t]) => t); assert.deepEqual([...new Set(ours.filter(t => english.test(t)))], []); for (const w of ['Slides', 'Now', 'Save', 'Live', 'Files', 'Finished']) assert.ok(seen.some(([own, t]) => own && t.includes(w)), `${w}, of the sender, is as it was`)
        await look(page, 'briefing-pt-390'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a page that takes a reply gets it as data, in the form, once for each press, and nobody else can give it one', async () => {
        const v = await visitor({ viewport: { width: 390, height: 844 } }), { page } = v; await go(page, '/open/'); const body = [...await made(page)], base = await page.evaluate(() => (document.querySelector('script[type=module][src*="/assets/"]')?.getAttribute('src') ?? '').replace(/\/assets\/.*/, ''))
        await page.evaluate(async ([b, base]) => { const m = await import(`${base}/assets/briefing/in-frame.mjs`); window.got = []; await m.inFrame(document.querySelector('#open-box'), new Blob([Uint8Array.from(b)]), { onReply: r => window.got.push(r) }) }, [body, base]); const f = await inside(page), go2 = f.locator('.b-answers > button')
        assert.equal(await go2.innerText(), 'I have seen it'); await go2.click(); await f.click('text=Choose 2'); await f.locator('.b-note summary').first().click(); await f.click('.b-note[open] button:has-text("Tell me more")'); await f.fill('.b-note[open] textarea', 'Which key?'); assert.equal(await go2.innerText(), 'Send my answers'); await go2.click()
        await page.evaluate(() => postMessage({ what: 'send.sgit.ai/briefing/reply', reply: { seen: true, picks: [], notes: [] } }, '*')); await page.waitForTimeout(300)
        assert.deepEqual(await page.evaluate(() => window.got), [{ seen: true, picks: [], notes: [] }, { seen: true, picks: [{ id: 'needs/0', pick: 1 }], notes: [{ on: 'blockers/0', asks: [1], text: 'Which key?' }] }]); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('on the home page it can still be sent on as a file', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 844 } }), { page } = v; await go(page, '/'); await page.waitForLoadState('networkidle'); await drop(page, '#drop', await made(page)); await inside(page); await page.getByRole('button', { name: 'Send it on as a file', exact: true }).click(); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); assert.equal(await page.locator('.briefing-frame').count(), 0); assert.match(await page.innerText('#picked'), /seven\.png/); await v.context.close()
    })
})
