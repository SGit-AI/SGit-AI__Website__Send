/* test_your_key.mjs: the key on the home page (Issues__Send #1063): your-key.mjs in the place that the page gives it.
 *   SEND_API=<checkout> node --test tests/test_your_key.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, go, says, saved, onClipboard, picture, WAIT } from './browser.mjs'
import { pt } from './lang.mjs'

/** The place, with the ids of the page. When the home page has it itself, that one is used. */
const PLACE = [['img', { id: 'k-pic', alt: '', width: 320, height: 400 }], ['label', { for: 'k-name' }, 'Your name on it'], ['input', { id: 'k-name', maxlength: 40 }], ['a', { id: 'k-give', class: 'btn', href: '/keys/' }, 'Your key'], ['button', { type: 'button', id: 'k-beside' }, 'They are beside me'], ['button', { type: 'button', id: 'k-got' }, 'I got a key from somebody'], ['button', { type: 'button', id: 'k-no' }, 'I do not want it'], ['p', { id: 'k-says', role: 'status' }]]
const asTest = v => v.context.addInitScript(place => {
    if (self.origin === 'null') return          // a sandboxed frame has no storage
    try { localStorage.setItem('send.sgit.ai.first.test', '1') } catch { /* none */ }
    if (/^(\/pt)?\/$/.test(location.pathname)) addEventListener('DOMContentLoaded', () => { if (document.getElementById('your-key')) return; const s = document.createElement('section'); s.id = 'your-key'; for (const [tag, set, text = ''] of place) { const e = document.createElement(tag); for (const [k, x] of Object.entries(set)) e.setAttribute(k, x); e.textContent = text; s.append(e) } document.querySelector('main').prepend(s); import('/assets/app/your-key.mjs') })
}, PLACE)
const ready = page => page.waitForSelector('#your-key[data-state=ready]', { timeout: WAIT }), name = page => page.inputValue('#k-name')
const kept = page => page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'), S = await import('/assets/app/identity-store.mjs'), a = A.current(), k = a ? await S.keysIn(a.keys) : []; return { personas: A.list().map(x => [x.name, !!x.unnamed]), keys: k.map(x => [x.name, x.card]), dbs: (await indexedDB.databases()).map(d => d.name).filter(n => n.startsWith('send.sgit.ai.keys')), no: localStorage.getItem('send.sgit.ai.first.no') } })
/** The card in a picture, as the page of whoever gets it reads it. */
const inside = (page, png) => page.evaluate(async b => { const f = new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'k.png', { type: 'image/png' }), found = await (await import('/assets/app/picture.js')).look(f), kc = await import('/assets/secret/key-card.mjs'), c = await kc.readCard(found.card); return { kind: found.kind, name: c.name, card: btoa(String.fromCharCode(...found.card)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') } }, png.toString('base64'))
const phone = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }
/** The sharing menu of a phone: what it was given, and what it answers. */
const menu = (v, answers = []) => v.context.addInitScript(answers => { globalThis.gave = []; navigator.canShare = d => !!d.files; navigator.share = async d => { const a = answers.shift(); globalThis.active = navigator.userActivation?.isActive; if (a) throw Object.assign(new Error('made up'), { name: a }); const b = new Uint8Array(await d.files[0].arrayBuffer()); globalThis.gave.push({ name: d.files[0].name, text: d.text, png: btoa(Array.from(b, c => String.fromCharCode(c)).join('')) }) } }, answers)

describe('the key on the home page (#1063)', { concurrency: 2 }, () => {
    before(start, { timeout: WAIT }); after(end)

    test('the line under the button can be read on the dark ground, by day and by night: what went well, what did not, and while it works (#1324)', async () => {
        const v = await visitor(phone), { page } = v; await go(page, '/')
        const low = await page.evaluate(() => {
            const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] }
            const over = (top, below) => below.map((x, i) => top[i] * top[3] / 255 + x * (1 - top[3] / 255)), light = a => { const [r, g, b] = a.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
            const line = document.querySelector('#k-says'), bad = []; line.textContent = 'Made up'
            for (const theme of ['day', 'night']) for (const kind of ['', 'ok', 'error']) {
                document.documentElement.dataset.theme = theme; line.className = `progress ${kind}`.trim(); const all = []; for (let e = line; e; e = e.parentElement) all.unshift(rgb(getComputedStyle(e).backgroundColor))
                const ground = all.reduce((below, top) => over(top, below), [255, 255, 255]), [x, y] = [light(ground), light(over(rgb(getComputedStyle(line).color), ground))].sort((a, b) => b - a), r = (x + .05) / (y + .05); if (!(r >= 4.5)) bad.push(`${theme} ${kind}: ${r.toFixed(2)}`)
            }
            return bad
        })
        assert.deepEqual(low, []); await v.context.close()
    })
    test('a look keeps nothing; one press on a computer keeps the persona, and the picture in the clipboard is its card', async () => {
        const v = await visitor({ clipboard: true }); await asTest(v); const { page } = v; await go(page, '/'); await ready(page); const n = await name(page); assert.match(n, /^[A-Z][a-z]+ [A-Z][a-z]+$/)
        assert.equal(await page.innerText('#k-give'), `Give the key of ${n}`); assert.ok(await page.evaluate(() => { const i = document.querySelector('#k-pic'); return i.complete && i.naturalWidth > 600 && !!i.alt })); assert.equal(await page.locator('#first-line').count(), 0, 'the page shows the key: no line beside it'); assert.equal(await page.isVisible('#k-beside'), false)
        const none = await kept(page); assert.deepEqual([none.personas, none.dbs, none.no], [[], [], null], 'nothing before the press'); assert.ok(!v.sent.some(r => r.includes(n)))
        await page.click('#k-give'); await says(page, '#k-says', /^The picture is copied\. Paste it in your chat\./); const c = await onClipboard(page), got = await inside(page, c.png), k = await kept(page)
        assert.equal(got.kind, 'card'); assert.equal(got.name, n); assert.deepEqual(k.keys, [[n, got.card]], 'the card that was given is the one that is kept'); assert.deepEqual(k.personas, [[n, true]]); assert.equal(new URL(page.url()).pathname, '/', 'not to Keys')
        await go(page, '/'); await ready(page); assert.equal(await name(page), n, 'and the next time it is the same one'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('another name: on the picture before the press, in memory and later; an empty field leaves it', async () => {
        const v = await visitor(phone); await asTest(v); await menu(v); const { page } = v; await go(page, '/'); await ready(page); await page.fill('#k-name', 'Ana Made-Up'); await says(page, '#k-give', /^Give the key of Ana Made-Up$/); assert.deepEqual((await kept(page)).personas, [], 'a name typed keeps nothing')
        await page.click('#k-give'); await says(page, '#k-says', /^Shared\. We cannot see whether it arrived/); let g = await page.evaluate(() => gave), got = await inside(page, Buffer.from(g[0].png, 'base64')), k = await kept(page)
        assert.equal(g[0].name, 'public-key-of-ana-made-up.png'); assert.match(g[0].text, /^This is my key for SGit Send\./); assert.equal(await page.evaluate(() => active), true, 'the menu opens within the press'); assert.equal(got.name, 'Ana Made-Up'); assert.deepEqual(k.keys, [['Ana Made-Up', got.card]]); assert.deepEqual(k.personas, [['Ana Made-Up', false]], 'a name that was chosen')
        await page.fill('#k-name', ''); await page.locator('#k-name').blur(); await page.waitForTimeout(700); assert.equal((await kept(page)).personas[0][0], 'Ana Made-Up')
        await page.evaluate(() => { const f = document.querySelector('#k-name'); f.value = 'Ana B.'; f.dispatchEvent(new Event('input')); document.querySelector('#k-give').click() }); await page.waitForFunction(() => gave.length === 2, null, { timeout: WAIT })          // the press in the same moment as the last letter
        g = await page.evaluate(() => gave); got = await inside(page, Buffer.from(g[1].png, 'base64')); assert.equal(got.name, 'Ana B.', 'never a picture with the name of before'); assert.deepEqual((await kept(page)).keys, [['Ana B.', got.card]]); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('the menu is closed: no word of failure; the browser refuses it: a second press opens it; it cannot share: the picture is saved', async () => {
        const v = await visitor(phone); await asTest(v); await menu(v, ['AbortError', 'NotAllowedError', null, 'DataError']); const { page } = v; await go(page, '/'); await ready(page)
        await page.click('#k-give'); await page.waitForFunction(() => 'active' in globalThis, null, { timeout: WAIT }); await page.waitForTimeout(200); assert.equal(await page.innerText('#k-says'), '')
        await page.click('#k-give'); await says(page, '#k-says', /^Your key is ready\. Press once more to share it\.$/); await page.click('#k-give'); await says(page, '#k-says', /^Shared\./)
        const f = await saved(page, () => page.click('#k-give')); assert.match(f.name, /^public-key-of-/); assert.equal((await inside(page, f.body)).kind, 'card'); assert.match(await page.innerText('#k-says'), /^Your browser did not share it/); assert.equal((await kept(page)).keys.length, 1); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a key that this browser cannot keep is given to nobody', async () => {
        for (const o of [phone, { clipboard: true }]) {
            const v = await visitor(o); await asTest(v); if (o === phone) await menu(v); const { page } = v; await go(page, '/'); await ready(page); if (o !== phone) await page.evaluate(() => navigator.clipboard.writeText('before'))
            await page.evaluate(() => { const was = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { throw new Error('made up: no room') } }); await page.click('#k-give'); await page.waitForFunction(() => document.querySelector('#k-says').textContent, null, { timeout: WAIT }); assert.doesNotMatch(await page.innerText('#k-says'), /copied|Shared|saved/i)
            if (o === phone) assert.deepEqual(await page.evaluate(() => gave), []); else assert.equal((await onClipboard(page)).png.length, 0); await v.context.close()
        }
    })
    test('"I do not want it": in memory it is dropped and stays away; "Make my key" brings another; a kept one goes after a question, and one with something in it is left to the user area', async () => {
        const v = await visitor(phone); await asTest(v); await menu(v); const { page } = v; await go(page, '/'); await ready(page); const card = () => page.evaluate(() => sendFirst.card().join()), one = await card(); assert.ok(one.length > 100); await page.click('#k-no'); await says(page, '#k-says', /^Deleted\. No key is kept here\.$/); assert.equal((await kept(page)).no, '1'); assert.deepEqual((await kept(page)).personas, [])
        await go(page, '/'); await page.waitForSelector('#your-key[data-state=none]', { timeout: WAIT }); await page.waitForTimeout(1500); assert.equal(await page.getAttribute('#your-key', 'data-state'), 'none', 'it stays away'); assert.equal(await page.isVisible('#k-no'), false); assert.equal(await page.innerText('#your-key h2'), 'Your key: make it, and give it away'); assert.equal(await page.innerText('#k-give'), 'Make my key'); await page.click('#k-give'); await ready(page); assert.equal(await page.innerText('#your-key h2'), 'This is your key. Give it away.'); assert.notEqual(await card(), one, 'another key: two made-up names can be the same by chance (cl-1.send.qa)')
        await page.click('#k-give'); await says(page, '#k-says', /^Shared\./); v.accept = false; await page.click('#k-no'); await page.waitForTimeout(500); assert.match(v.asked, /^Delete this key from this browser\?/); assert.equal((await kept(page)).personas.length, 1, 'no, after all'); v.accept = true; await page.click('#k-no'); await says(page, '#k-says', /^Deleted\./); assert.deepEqual((await kept(page)).personas, [])
        await page.click('#k-give'); await ready(page); await page.click('#k-give'); await says(page, '#k-says', /^Shared\./); await page.evaluate(() => import('/assets/app/accounts.mjs').then(A => A.current().storage.setItem('made-up', '1'))); await page.click('#k-no'); await page.waitForURL('**/login/', { timeout: WAIT }); assert.equal((await kept(page)).personas.length, 1); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('theirs: the picture of a key goes to the box that sends; any other picture is told apart; and another persona in this tab is never given by an old picture', async () => {
        const a = await visitor(phone), b = await visitor(phone); await asTest(a); await asTest(b); await menu(a); await menu(b); await go(a.page, '/'); await ready(a.page); await a.page.click('#k-give'); await says(a.page, '#k-says', /^Shared\./); const theirs = Buffer.from(await a.page.evaluate(() => gave[0].png), 'base64'), from = await name(a.page), { page } = b
        await go(page, '/'); await ready(page); const choose = async f => { const [c] = await Promise.all([page.waitForEvent('filechooser', { timeout: WAIT }), page.click('#k-got')]); await c.setFiles(f) }
        await choose({ name: 'dot.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }); await says(page, '#k-says', /^This is not the picture of a key\./)
        await page.click('#k-give'); await says(page, '#k-says', /^Shared\./); const mine = await name(page); await page.evaluate(async () => { (await import('/assets/app/accounts.mjs')).start('never', { name: 'Other Made-Up' }); const api = await import('/assets/app/api.js'); await api.rebind(); (await import('/assets/app/keystore.js')).reopen(); await (await import('/assets/app/swap.js')).mine(await api.loadApi()) }); await page.click('#k-give'); await says(page, '#k-says', /^You are somebody else here by now/); const g = await page.evaluate(() => gave); assert.equal(g.length, 1, 'not given'); assert.notEqual(mine, 'Other Made-Up')
        await choose(picture(theirs)); await page.waitForURL('**/send/', { timeout: WAIT }); await says(page, 'main', new RegExp(`Somebody who calls themselves ${from}`)); assert.deepEqual([...a.faults, ...b.faults], []); await a.context.close(); await b.context.close()
    })
    test('a press before the key is there: it waits, and gives it; nothing is given twice', async () => {
        const v = await visitor(phone); await asTest(v); await menu(v); const { page } = v; await page.goto((await import('./browser.mjs')).origin + '/'); await page.waitForSelector('#k-give[role=button]', { timeout: WAIT }); await page.evaluate(() => { const g = document.querySelector('#k-give'); g.click(); g.click() }); await says(page, '#k-says', /^Shared\./); assert.equal(await page.evaluate(() => gave.length), 1); assert.equal((await kept(page)).keys.length, 1); assert.deepEqual(v.faults, []); await v.context.close()
    })
    // cl-1.send.qa, 31 December 2026: what somebody has already
    const all = page => page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'), S = await import('/assets/app/identity-store.mjs'), a = A.current(); return a ? (await S.keysIn(a.keys)).map(k => ({ print: k.fingerprint, card: k.card ?? null })) : [] })
    test('"Not here" with two keys in the persona: neither goes after a question about one of them; the user area says what goes', async () => {
        const v = await visitor({ accept: true }); await asTest(v); const { page } = v; await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT })
        await page.evaluate(async () => { const api = await import('/assets/app/api.js'), send = await api.loadApi(), { myKeys } = await import('/assets/app/keystore.js'), pair = await send.keys.makeKeyPair(), k = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable: true }); await myKeys.put({ fingerprint: k.fingerprint, privateKey: k.privateKey, publicText: await send.keys.publicKeyText(k.publicKey), created: '2026-12-01T10:00:00.000Z', backup: true }) })
        assert.equal((await all(page)).length, 2); await go(page, '/'); await ready(page); await page.click('#k-no'); await page.waitForTimeout(1200); assert.equal((await all(page)).length, 2, 'both keys are there'); assert.match(new URL(page.url()).pathname, /\/login\/$/); await v.context.close()
    })
    test('a look at the home page makes no card for a persona that is in Google Drive and has half a key here: the other half may lie there', async () => {
        const v = await visitor(); await asTest(v); const { page } = v; await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); await page.evaluate(async () => { const A = await import('/assets/app/accounts.mjs'); A.setDrive(A.current().id, { fileId: 'made-up-file', revision: '1' }) })
        assert.equal((await all(page))[0].card, null); await go(page, '/'); await page.locator('#your-key').scrollIntoViewIfNeeded(); await page.waitForTimeout(2500); assert.equal((await all(page))[0].card, null, 'only looked at'); await v.context.close()
    })
    test('two tabs, each with a key in memory: when one was given, the other gives that one too, and never a key that no persona holds', async () => {
        const v = await visitor({ clipboard: true }); await asTest(v); const { page } = v, other = await v.context.newPage(); await go(page, '/'); await ready(page); await go(other, '/'); await ready(other); await page.bringToFront(); await page.click('#k-give'); await says(page, '#k-says', /^The picture is copied/); await other.bringToFront()
        for (let i = 0; i < 2; i++) { await other.click('#k-give'); await other.waitForTimeout(1800) } await says(other, '#k-says', /^The picture is copied/); const got = await inside(other, (await onClipboard(other)).png); assert.ok((await all(other)).some(k => k.card === got.card), `${got.name} is given, and no persona here has it`); assert.equal(await other.evaluate(async () => (await indexedDB.databases()).filter(d => d.name === 'send.sgit.ai.keys').length), 0, 'no key outside of a persona'); await v.context.close()
    })
    test('in Portuguese; a persona that is there already is shown; and with no key here the button leads to Keys', async () => {
        const v = await visitor(); await asTest(v); const { page } = v; await go(page, '/login/?new'); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); const n = await page.innerText('#mine'); await go(page, '/pt/'); await ready(page); assert.equal(await name(page), n); await says(page, '#k-give', new RegExp(`^${pt('Give the key of {}', n)}$`)); assert.ok(pt('Deleted. No key is kept here.'))
        const make = 'Your key: make it, and give it away', yours = 'This is your key. Give it away.', state = p => p.waitForSelector('#your-key[data-state=link]', { timeout: WAIT }), head = p => p.innerText('#your-key h2')
        const w = await visitor(); await asTest(w); await go(w.page, '/404.html'); await w.page.evaluate(() => import('/assets/app/accounts.mjs').then(A => A.start('never', { name: 'No Key Made-Up' }))); await go(w.page, '/'); await state(w.page); await w.page.waitForTimeout(500); assert.deepEqual((await kept(w.page)).keys, [], 'none is made by a look'); assert.equal(await head(w.page), make); assert.equal(await w.page.innerText('#k-give'), 'Make my key'); await go(w.page, '/pt/'); await state(w.page); await says(w.page, '#your-key h2', new RegExp(`^${pt(make)}$`)); await w.page.click('#k-give'); await w.page.waitForURL('**/keys/', { timeout: WAIT }); await w.context.close()
        const o = await visitor(); await go(o.page, '/404.html'); await o.page.evaluate(async () => { const send = await (await import('/assets/app/api.js')).loadApi(); await (await import('/assets/app/swap.js')).mine(send, 'Before Made-Up', true) }); await asTest(o); await go(o.page, '/'); await state(o.page); assert.equal(await head(o.page), yours, 'a key from before, and no persona: it is on Keys'); await o.page.click('#k-give'); await o.page.waitForURL('**/keys/', { timeout: WAIT }); assert.deepEqual([...v.faults, ...w.faults, ...o.faults], []); await v.context.close(); await o.context.close()
    })
})
