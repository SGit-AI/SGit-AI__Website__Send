/* test_home.mjs: the home page, /send/, /admin/, the menu, every link and every preview, in Chromium.
 *
 *   node --test tests/test_home.mjs
 *
 * The pages are as they are published, and there is no server for them. See browser.mjs for SEND_API, AXE and SHOTS.
 * PART=home, look or size runs one part. When something it needs is missing it says SKIP and fails: stop.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { start, end, visitor as someone, saved, look, countSteps, pin, origin, ROOT, WWW, WAIT, onClipboard } from './browser.mjs'
import { parts } from './stop.mjs'
import { pt } from './lang.mjs'
import { WIDE } from './page-kinds.mjs'

const json = async f => JSON.parse(await readFile(path.join(ROOT, f), 'utf8'))
const site = await json('website/site.json'), admin = await json('website/data/admin.json'), { version } = await json('tools/version.json'), FREE = !!(await json('website/data/free.json')).key      // the words differ while the site has a free access key
const { skip } = parts('home', 'look', 'size')
let ours, six

const visitor = options => someone({ server: false, accept: null, ...options })
/** What the foot of a page has to say, in its language (#581): the English words, or what website/lang/ has for them. A page of a language that has not all of them is an error. */
const FOOT = ['Nothing illegal, please.', 'On our pages, what encrypts and decrypts is release {} of the Send API from', ', served from here byte for byte and checked by your browser against', '; the pages themselves are from send.sgit.ai.']
async function foot(f) {
    const code = f.split(path.sep)[0], at = path.join(ROOT, 'website/lang', code); if (!existsSync(path.join(at, 'settings.json'))) return { please: FOOT[0], from: /On our pages, what encrypts and decrypts is release v[\d.]+ of the Send API from api\.send\.sgit\.ai, served from here byte for byte and checked by your browser against its manifest; the pages themselves are from send\.sgit\.ai\./ }
    const words = Object.assign({}, ...await Promise.all((await readdir(at)).filter(x => x.startsWith('every-')).map(x => json(path.join('website/lang', code, x))))), has = s => { const en = Object.keys(words).find(k => k.includes(s)); assert.ok(en, `${code} has no words for: ${s}`); return words[en] }, plain = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const please = has(FOOT[0]).split('.')[0] + '.', [before, after] = has(FOOT[1]).split('{}'); assert.ok(after && before.startsWith(please))
    return { please, from: new RegExp(plain(before) + 'v[\\d.]+' + plain(after) + ' api\\.send\\.sgit\\.ai' + plain(has(FOOT[2])) + ' [^;]{3,40}' + plain(has(FOOT[3])) ) }
}
/** The home page, when its code runs. */
async function open(options) { const v = await visitor(options); await v.page.goto(origin + '/'); await v.page.waitForSelector('#choose:not([hidden])', { timeout: WAIT }); return v }
/** In sight where a person looks (#212): shown, not see-through, of a size, on the screen after a scroll, and what is at its middle is itself, not something that lies over it. */
async function inSight(page, at) {
    const e = page.locator(at).first(); await e.scrollIntoViewIfNeeded(); assert.ok(await e.isVisible(), at + ' is shown')
    const seen = await e.evaluate(n => { const b = n.getBoundingClientRect(), top = document.elementFromPoint(b.left + Math.min(b.width / 2, 20), b.top + b.height / 2), dim = []; for (let x = n; x; x = x.parentElement) dim.push(+getComputedStyle(x).opacity)
        return { shown: n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }), big: b.width > 20 && b.height > 8, onScreen: b.top >= -1 && b.bottom <= innerHeight + 1 && b.left >= -1 && b.right <= innerWidth + 1, own: !!top && (n === top || n.contains(top) || top.contains(n)), clear: dim.every(o => o > 0.5) } })
    assert.deepEqual(seen, { shown: true, big: true, onScreen: true, own: true, clear: true }, at)
}
const answered = (page, at = '#got-picture') => page.waitForSelector(`${at} button`, { timeout: WAIT })      // #got-picture: the box "Did somebody send you something?"; #picture: the box that sends (#385)
const drop = (page, at, ...files) => page.evaluate(([at, files]) => {
    const data = new DataTransfer(); for (const f of files) data.items.add(new File([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], f.name, { type: f.type }))
    const fire = type => document.querySelector(at).dispatchEvent(new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true }))
    if (fire('dragover') || fire('drop')) throw Error('the browser would open the file in place of the page')
}, [at, files.map(f => ({ name: f.name, type: f.mimeType, b64: f.buffer.toString('base64') }))])
const paste = (page, f) => page.evaluate(([name, type, b64]) => {
    const data = new DataTransfer(); data.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type }))
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
}, [f.name, f.mimeType, f.buffer.toString('base64')])
const text = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up note') }
/** Nothing left the browser but requests for our own files, and nothing is kept. */
async function quiet(v, ...files) {
    for (const s of v.sent) { assert.match(s, /^GET /); assert.ok([origin, pin.host].includes(new URL(s.split(' ')[1]).origin), s); for (const f of files) assert.ok(!s.includes(f.name)) }
    assert.deepEqual(await v.page.evaluate(async () => [localStorage.length, sessionStorage.length, document.cookie, (await indexedDB.databases()).length]), [0, 0, '', 0]); assert.deepEqual(v.faults, [])
}

before(async () => {
    await start({ asIs: true })
    const { page, context } = await visitor(); await page.goto(origin + '/secret/share/'); await page.waitForSelector('#art-picker:not([hidden])', { timeout: WAIT }); await page.fill('#secret', 'tulip-ladder-42')
    ours = { name: 'send-picture.png', mimeType: 'image/png', buffer: (await saved(page, () => page.click('#save-picture', { timeout: WAIT }))).body }; await context.close()
    six = { name: 'send-picture.webp', mimeType: 'image/webp', buffer: await readFile(new URL('old-pictures/home-monarch-six-words.webp', import.meta.url)) }          // from before #522: it asks for its six words
})
after(end)

describe('home: what you give to the home page, and where it sends you', { concurrency: 4, skip: skip('home') }, () => {
    /** The same picture as HTML, as it comes from another window without a file. type: or as the encrypted text. */
    const dropData = (page, type, x) => page.evaluate(([type, x]) => { const d = new DataTransfer(); d.setData(type, x); for (const k of ['dragenter', 'dragover']) document.querySelector('h1').dispatchEvent(new DragEvent(k, { dataTransfer: d, bubbles: true, cancelable: true })) }, [type, x]).then(() => page.waitForTimeout(700)).then(() => page.evaluate(([type, x]) => { const d = new DataTransfer(); d.setData(type, x); const t = document.querySelector('h1'), over = new DragEvent('dragover', { dataTransfer: d, bubbles: true, cancelable: true }); t.dispatchEvent(over); if (!over.defaultPrevented) throw Error('the page does not take it'); t.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) }, [type, x]))
    for (const [way, give] of [['dropped on "Did somebody send you something?"', p => drop(p, '#got', six)], ['dropped anywhere', p => drop(p, 'h1', six)], ['pasted', p => paste(p, six)], ['chosen', async p => { const [c] = await Promise.all([p.waitForEvent('filechooser'), p.click('#choose')]); await c.setFiles(six) }], ['dropped from another window, as HTML', p => dropData(p, 'text/html', `<img src="${origin}/evil.png"><img src="data:image/png;base64,${six.buffer.toString('base64')}">`)]])
        test(`a picture of ours, made with words, ${way}, goes on to the page that opens it at once: there it stands, with the field for the words (issue 406)`, async () => {
            const v = await open(), { page } = v; await give(page); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#ask:not([hidden])', { timeout: WAIT }); await page.waitForSelector('#given:not([hidden])', { timeout: WAIT }); assert.equal(await page.evaluate(() => document.activeElement.id), 'phrase')
            assert.doesNotMatch(await page.innerText('main'), /once more/); assert.equal(await page.evaluate(() => sessionStorage.length), 0, 'the note was read once'); assert.ok(!page.url().includes('#')); assert.ok(!v.sent?.some(x => x.includes('evil.png'))); await quiet(v, six)
        })
    test('a picture made today, dropped on "Did somebody send you something?", is read on the page that opens it, with no words asked for (issue 522)', async () => {
        const v = await open(), { page } = v; await drop(page, '#got', ours); await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.ok(await page.isHidden('#ask')); await quiet(v, ours)
    })
    test('words that say what happens: a note has a heading of its own, the picture is an example before anything is typed, "Copy this message" says that it did, also in Portuguese, and a button pressed twice gets its words back (issue 749)', async () => {
        const v = await visitor({ clipboard: true }), { page } = v; await v.context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.goto(origin + '/secret/share/')
        await page.evaluate(() => { window.said = []; new MutationObserver(() => said.push(document.querySelector('#card-says').textContent)).observe(document.querySelector('#card-says'), { childList: true, characterData: true, subtree: true }) }); await page.waitForSelector('#card[data-state=example]', { timeout: WAIT })
        await page.fill('#secret', 'made up'); await page.waitForSelector('#card[data-state=ready]', { timeout: WAIT }); await page.evaluate(() => { said.length = 0 }); await page.fill('#secret', ''); await page.waitForSelector('#card[data-state=example]', { timeout: WAIT }); assert.ok(!(await page.evaluate(() => said)).includes('Making it'), 'nothing is typed: nothing of theirs is made')
        for (const at of ['/', '/pt/']) {
            await page.goto(origin + at); await page.waitForSelector('#vault-pick option', { state: 'attached', timeout: WAIT }); await page.fill('#start-text', 'the plumber comes on Friday'); await page.waitForSelector('#send-form[data-stage=secret]'); if (at === '/') assert.equal(await page.innerText('.h-hero__w h2'), 'Send a note or a password, encrypted')
            const says = at === '/' ? 'Copied. Paste it in a chat or an e-mail to them.' : pt('Copied. Paste it in a chat or an e-mail to them.'); await page.evaluate(() => document.querySelector('#ask-copy').click()); await page.waitForFunction(w => document.querySelector('#ask-copied').textContent === w, says, { timeout: WAIT }); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await page.inputValue('#ask-text'))
        }
        assert.equal(await page.evaluate(async () => { const { flash } = await import('/assets/app/ui.js'), b = document.createElement('button'); b.textContent = 'Its own'; flash(b, 'Copied'); await new Promise(ok => setTimeout(ok, 300)); flash(b, 'Copied'); await new Promise(ok => setTimeout(ok, 1700)); return b.textContent }), 'Its own'); await v.context.close()
    })
    test('where the drawing stands below the box, the box is as wide as "Did somebody send you something?", with no empty strip at its right (from a recording of Dinis)', async () => {
        const { page } = await visitor(); for (const p of ['/', '/pt/']) { await page.goto(origin + p); for (const width of [390, 640, 700, 768, 826, 899]) { await page.setViewportSize({ width, height: 900 }); const [a, b] = await page.evaluate(() => ['.h-hero__w > .h-box', '#got'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)] })); assert.deepEqual(a, b, `${p} ${width}`) } }
    })
    test('while somebody types a secret the picture stands still, and its copy goes at once when the box is emptied or the page starts again (issue 666)', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 800 } }), { page } = v, state = s => page.waitForSelector(`#live-card[data-state=${s}]`, { timeout: WAIT }), covers = () => page.locator('.live-cover').count()
        await page.goto(origin + '/'); await page.waitForSelector('#vault-pick option', { state: 'attached', timeout: WAIT })
        const typed = async () => { await page.locator('#start-text').isVisible() ? await page.fill('#start-text', 'tulip ladder') : await page.fill('#secret-text', 'tulip ladder'); await state('ready'); await page.type('#secret-text', 'x'); assert.equal(await page.locator('.live-cover.still').count(), 1) }
        await typed(); await page.fill('#secret-text', ''); assert.equal(await covers(), 0, 'the box is empty'); await state('example')
        await typed(); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))); assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('.live-cover').length, document.querySelector('#live-card').getAttribute('src'), document.querySelector('#secret-text').value]), [0, null, ''], 'kept for Back: nothing of it stands there'); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await state('example')
        await typed(); await page.click('#start-again'); assert.equal(await covers(), 0, 'a new start'); await v.context.close()
    })
    test('while somebody types a secret the picture is the message: it comes with the first key and not before, on a computer beside the box and on a phone below the field and the button; Copy gives it, the words come, and it counts once (issue 406)', async () => {
        for (const [width, height] of [[1280, 800], [390, 844]]) {
            const v = await visitor({ viewport: { width, height }, clipboard: true }), { page } = v, asked = []; page.on('request', r => asked.push(r.url())); await countSteps(v.context); await v.context.grantPermissions(['clipboard-read', 'clipboard-write'])
            await page.goto(origin + '/'); await page.waitForSelector('#vault-pick option', { state: 'attached', timeout: WAIT }); await page.waitForTimeout(500); assert.ok(!asked.some(u => /live\.mjs/.test(u)), 'not before somebody types'); const state = s => page.waitForSelector(`#live-card[data-state=${s}]`, { timeout: WAIT }), steps = () => page.evaluate(() => window.__steps ?? [])
            await page.focus('#start-text'); await page.keyboard.type('t'); await page.waitForSelector('#send-form[data-stage=secret]'); await page.keyboard.type('ulip-ladder-42'); await state('ready'); assert.equal(await page.inputValue('#secret-text'), 'tulip-ladder-42'); assert.equal(await page.innerText('#go'), 'Copy the picture'); assert.doesNotMatch(await page.innerText('main'), /made when you press/)
            const at = s => page.locator(s).boundingBox(), [text, art, go] = [await at('#secret-text'), await at('#live-card'), await at('#go')], where = JSON.stringify({ text, art, go }); if (width > 900) assert.ok(art.x > text.x + text.width && art.y + art.height <= height, where); else assert.ok(go.y > text.y + text.height && art.y > go.y + go.height && go.y + go.height <= height, where)
            assert.match(await page.getAttribute('#live-card', 'alt'), /Whoever has this can read it/, 'one picture with its key first (#522 e)'); assert.equal(await page.locator('input[name=who][value=passphrase]').count(), 0, 'no passphrase to send'); assert.match(await page.innerText('#goes'), /^Anyone who gets this picture, or a backup of it, can read it\. So can the chat or e-mail service, unless it is end-to-end encrypted\. Send it only to the right person\.$/); assert.ok(await page.locator('#words-line').isHidden()); assert.deepEqual(await steps(), [['pass-a-password.type']], 'a draft was begun, once (#1108), and is no secret that was made')
            await page.fill('#secret-text', ''); await state('example'); assert.match(await page.getAttribute('#live-card', 'alt'), /^An example, with no message/); await page.click('#go'); assert.match(await page.innerText('#secret-says'), /Type or paste your secret first/); await page.fill('#secret-text', 'the last text'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT })
            assert.equal(await page.innerText('#picture-says'), 'Picture copied. Paste it in the chat.'); assert.equal(await page.innerText('#result h2'), 'Now paste it in your chat'); assert.deepEqual(await page.$$eval('.give-steps > li', l => l.map(e => e.className)), ['done', 'now', '']); assert.equal(await page.locator('#result .words').count(), 0); assert.deepEqual(await steps(), [['pass-a-password.type'], ['secret.made']]); if (!await page.isVisible('#save-picture')) await page.click('#step-1 .step-title'); await page.click('#save-picture'); if (!await page.isVisible('#copy-picture')) await page.click('#step-1 .step-title'); await page.click('#copy-picture'); await page.waitForTimeout(200); assert.deepEqual(await steps(), [['pass-a-password.type'], ['secret.made']], 'once')
            const png = (await onClipboard(page)).png, o = await visitor(); await o.page.goto(origin + '/secret/'); await o.page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await o.page.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: png }); await o.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await o.page.textContent('#read-text'), 'the last text')
            assert.ok(!(await page.content()).includes('the last text')); await page.click('#again'); assert.equal(await page.getAttribute('#send-form', 'data-stage'), 'start'); assert.ok(await page.isHidden('#live')); await v.context.close(); await o.context.close()
        }
    })
    const LONG_NAME = 'the-quarterly-report-for-the-board-meeting-in-december-final.pdf'          // 64 characters (issue 437)
    for (const at of ['/', '/pt/']) for (const [width, height] of [[390, 664], [320, 568]]) test(`on a phone of ${width} by ${height}, ${at}: after typing, the button to share is in sight, with who can read it above it and the picture below; after sharing it is not said again (#1324)`, async () => {
        const v = await visitor({ viewport: { width, height }, hasTouch: true, isMobile: true }), { page } = v, there = at !== '/', say = (w, ...more) => there ? pt(w, ...more) : w; await v.context.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window.gave = d.files.length } })
        await page.goto(origin + at); await page.waitForSelector('#vault-pick option', { state: 'attached', timeout: WAIT }); await page.focus('#start-text'); await page.keyboard.type('t'); await page.waitForSelector('#send-form[data-stage=secret]'); await page.keyboard.type('ulip-ladder-42'); await page.waitForSelector('#live-card[data-state=ready]', { timeout: WAIT }); await page.waitForFunction(w => document.querySelector('#goes').textContent === w, say('Anyone who gets this picture, or a backup of it, can read it. So can the chat or e-mail service, unless it is end-to-end encrypted. Send it only to the right person.'), { timeout: WAIT })
        const [field, warn, share, copied, kept, art] = await page.evaluate(() => ['secret-text', 'goes', 'live-share', 'go', 'live-save', 'live-card'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, high: r.height, second: e.classList.contains('secondary') } })), all = JSON.stringify([field, warn, share, copied, kept, art])
        assert.ok(field.bottom <= warn.top && warn.bottom <= share.top && share.bottom <= height && art.top >= copied.bottom, all); assert.equal(share.second, false); for (const b of [copied, kept]) assert.ok(b.second && b.top >= share.bottom && b.width < share.width && b.high >= 44, all)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing is wider than the screen')
        const ends = en => { const [a, z] = say(en, '{}').split('{}'); return page.waitForFunction(([a, z]) => { const w = document.querySelector('#goes-until').textContent; return w.startsWith(a) && w.endsWith(z) && /\d/.test(w.slice(a.length, -z.length)) }, [a, z], { timeout: WAIT }) }; await ends('Our page opens it until {}. Other tools can read it after that too.')
        await page.evaluate(() => { document.querySelector('#more').open = true }); await page.selectOption('#secret-days', '1'); await ends('Our page opens it until {}, your time. Other tools can read it after that too.'); await page.selectOption('#secret-days', '0'); await page.waitForFunction(w => document.querySelector('#goes-until').textContent === w, say('It has no end date.'), { timeout: WAIT })
        await page.tap('#live-share'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); assert.equal(await page.evaluate(() => window.gave), 1); const then = await page.innerText('#result'); for (const w of ['Anyone who gets this picture, or a backup of it, can read it. So can the chat or e-mail service, unless it is end-to-end encrypted. Send it only to the right person.', 'This picture is the secret.', 'Now send it in your chat']) assert.ok(!then.includes(say(w)), w); assert.ok(then.startsWith(say('Done. Now it is their turn')), then); await v.context.close()
    })
    test('after a file is chosen the ways and the main button are seen together, also on a small phone; nothing moves again after that (issue 426)', async () => {
        const maker = await visitor(), photo = Buffer.from(await maker.page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 80, height: 60 }); c.getContext('2d').fillRect(0, 0, 40, 60); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64'); await maker.context.close()
        const rooms = {}
        for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844], [1280, 800]]) for (const [name, mimeType, buffer] of [['notes.txt', 'text/plain', Buffer.from('invented file')], ['a photo.jpg', 'image/jpeg', photo], [LONG_NAME, 'application/pdf', Buffer.from('%PDF-1.4 invented')]]) {
            const { page, context } = await visitor({ viewport: { width, height } }), at = `${width} x ${height}, ${name}`; await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', { name, mimeType, buffer }); await page.waitForSelector('#look', { timeout: WAIT }); await page.waitForSelector('#send-form:not([data-looking]) #go', { timeout: WAIT }); await page.waitForFunction(() => document.querySelector('#go').getBoundingClientRect().bottom <= innerHeight, null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(300)          // a busy machine draws later; what is wanted is asked below
            const see = () => page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), top = document.querySelector('.sg-header').offsetHeight; return { go: r('#go').bottom <= innerHeight && r('#go').top >= top, ways: r('#via-box').top >= top, name: r('#picked').top >= top, wide: document.documentElement.scrollWidth <= innerWidth, y: Math.round(scrollY) } })
            const { y, ...seen } = await see(); assert.deepEqual(seen, { go: true, ways: true, name: true, wide: true }, at)
            const room = await page.evaluate(() => innerHeight - document.querySelector('#go').getBoundingClientRect().bottom - 12 + document.querySelector('#send-form').getBoundingClientRect().top - document.querySelector('.sg-header').offsetHeight - 12); if (name === 'notes.txt') rooms[width] = room          // how much taller it could be and still fit
            if (name === LONG_NAME) {          // a long name is short on a phone, whole for a screen reader, and one press shows all of it (issue 437); room is left for other fonts
                const phone = width <= 700, box = await page.evaluate(() => ({ change: !!document.querySelector('#change-file')?.offsetWidth, again: !!document.querySelector('#start-again')?.offsetWidth }))
                assert.ok(box.change && box.again, `Change and Start again stay: ${at}`); assert.ok((!phone || room >= rooms[width] - 1) && room >= 12, `a long name takes no more room than a short one, and room is left for other fonts: ${room} px, ${rooms[width]} px with a short name, ${at}`)
                assert.equal(await page.isVisible('#picked .name-short'), phone, at); assert.equal(await page.locator('#picked .name-short').getAttribute('aria-label'), `${LONG_NAME}. Show the whole name`)
                await page.check('input[name=via][value=picture]'); await page.waitForTimeout(100); assert.equal((await see()).y, y, `nothing moves after the first scroll: ${at}`)
                if (phone) { assert.equal(await page.innerText('#picked .name-short'), 'the-quar…inal.pdf'); await page.focus('#picked .name-short'); await page.keyboard.press('Enter'); assert.equal(await page.innerText('#picked .name-full'), LONG_NAME); assert.equal(await page.evaluate(() => document.activeElement.className), 'name-full'); await page.click('#change-file', { trial: true }) }
                await context.close(); continue
            }
            await page.check('input[name=via][value=picture]'); await page.waitForTimeout(100); assert.equal((await see()).y, y, at); assert.equal(await page.innerText('#go'), 'Make the picture'); assert.ok((await see()).go, at); await context.close()
        }
    })
    test('the small picture of a file comes late, as on a slow phone: the main button keeps its air at the lower edge, and nothing moves under it (cl-1.send.qa, 31 December 2026)', async () => {
        const maker = await visitor(), photo = Buffer.from(await maker.page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 80, height: 60 }); c.getContext('2d').fillRect(0, 0, 40, 60); return c.toDataURL('image/jpeg').split(',')[1] }), 'base64'); await maker.context.close()
        for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
            const { page, context } = await visitor({ viewport: { width, height } }); await page.route(/\/send-look\.js/, async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.continue() }); await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.setInputFiles('#file', { name: 'a photo.jpg', mimeType: 'image/jpeg', buffer: photo })
            await page.waitForSelector('#look img', { timeout: WAIT }); await page.waitForSelector('#send-form:not([data-looking]) #go', { timeout: WAIT }); await page.waitForTimeout(400); const air = await page.evaluate(() => Math.round(innerHeight - document.querySelector('#go').getBoundingClientRect().bottom)); assert.ok(air >= 12, `${air} px of air under the button, ${width} x ${height}`); await context.close()
        }
    })
    test('"Save the picture" beside it saves the picture of a secret at once, and what was saved opens', async () => {
        for (const width of [1280, 390]) {
            const v = await visitor({ viewport: { width, height: 844 }, acceptDownloads: true }), { page } = v; await page.goto(origin + '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); await page.click('#start-text'); await page.keyboard.type('made-up'); await page.waitForSelector('#live-card[data-state=ready]', { timeout: WAIT })
            const [file] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), page.click('#live-save')]); assert.equal(file.suggestedFilename(), 'send-secret.png'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); assert.match(await page.innerText('#picture-says'), /^Picture saved\./)
            const o = await visitor(); await o.page.goto(origin + '/secret/'); await o.page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await o.page.setInputFiles('#file', await file.path().then(async f => ({ name: 'x.png', mimeType: 'image/png', buffer: await readFile(f) }))); await o.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await o.page.textContent('#read-text'), 'made-up', 'the picture holds its key, and opens at once (#522 e)'); await v.context.close(); await o.context.close()
        }
    })
    test('"You" stands in the bar, on a phone too, and leads to /login/ (605); a note that nobody took goes at the next load when it is stale (#385)', async () => {
        const { page } = await visitor({ viewport: { width: 390, height: 844 } }); await page.goto(origin + '/'); assert.ok(await page.isVisible('nav.site .sign')); assert.equal(await page.getAttribute('nav.site .sign', 'href'), '/login/'); assert.equal(await page.innerText('nav.site .sign'), 'You'); assert.equal(await page.locator('#send-form .stage-bar details:not(.hidden)').count(), 0, 'no menu over the box'); assert.equal(await page.innerText('#stage-title'), 'Start here')
        const key = 'send.sgit.ai.pass-on', put = n => page.evaluate(([k, n]) => sessionStorage.setItem(k, n), [key, n]), left = () => page.evaluate(k => sessionStorage.getItem(k), key)
        for (const n of [JSON.stringify({ sealed: 's.x', noun: 'text', at: Date.now() - 120000 }), JSON.stringify({ sealed: 's.x', noun: 'text' }), 'not json']) { await put(n); await page.reload(); assert.equal(await left(), null, n) }
        await put(JSON.stringify({ sealed: 's.x', noun: 'text', at: Date.now() })); await page.reload(); assert.notEqual(await left(), null, 'a fresh one stays for the page it is for')
    })
    test('a note for the page that opens it counts for a minute only, and is gone after it is read (#385)', async () => {
        const v = await open(), { page } = v; await page.evaluate(() => sessionStorage.setItem('send.sgit.ai.pass-on', JSON.stringify({ sealed: 's.' + 'A'.repeat(60), noun: 'text', at: Date.now() - 120000 })))
        await page.goto(origin + '/secret/'); await page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); assert.equal(await page.evaluate(() => sessionStorage.length), 0); assert.doesNotMatch(await page.innerText('main'), /damaged|not right/i)
    })
    test('a file that is not a picture, or several files, dropped or pasted anywhere: it goes into the box that sends, stays chosen, and nothing is sent (#385)', async () => {
        const v = await open(), { page } = v
        for (const [files, name] of [[[text], 'notes.txt'], [[text, ours], 'files.zip']]) { await drop(page, 'main', ...files); await page.waitForFunction(n => document.querySelector('#picked').textContent.includes(n), name) }          // several become one zip (issue 406)
        await paste(page, text); await page.waitForFunction(() => document.querySelector('#send-form input[value=file]').checked && document.querySelector('#picked').textContent.includes('notes.txt'))
        assert.ok(await page.evaluate(() => { const r = document.querySelector('#picked').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }), 'the file is on the screen'); await quiet(v, text, ours)
    })
    test('as people really type (#385): a keyboard that puts letters together does not double the first one, also with the Tab key and before our code is there; nothing moves when it comes', async () => {
        const phone = { viewport: { width: 390, height: 844 } }, letters = async (page, all, last) => { const c = await page.context().newCDPSession(page); for (const text of all) { await c.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length }); await page.waitForTimeout(50) } return () => c.send('Input.insertText', { text: last }) }
        const ready = page => page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }), is = (page, text) => page.waitForFunction(t => document.querySelector('#secret-text').value === t && document.querySelector('#send-form').dataset.stage === 'secret', text, { timeout: WAIT })
        for (const way of ['click', 'focus']) { const { page, context } = await visitor(phone); await page.goto(origin + '/'); const tops = () => page.evaluate(() => ['#drop', '#start-text'].map(x => Math.round(document.querySelector(x).getBoundingClientRect().top))), at = await tops(); await ready(page); assert.deepEqual(await tops(), at)
            await page[way]('#start-text'); await (await letters(page, ['k', 'ka', 'か', 'かんじ'], '漢字'))(); await is(page, '漢字'); await page.keyboard.type('x9'); await is(page, '漢字x9'); await context.close() }
        const { page, context } = await visitor(phone); let go; const wait = new Promise(ok => { go = ok }); await context.route('**/assets/app/send.js*', async r => { await wait; await r.continue() })
        await page.goto(origin + '/'); await page.click('#start-text'); const end = await letters(page, ['h', 'he', 'hel'], 'hello'); go(); await ready(page); await end(); await is(page, 'hello'); await context.close()
    })
    test('an encrypted text of ours pasted into the secret opens (#385)', async () => {
        const v = await open({ clipboard: true }), { page } = v; await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
        await page.click('#start-text'); await page.evaluate(() => navigator.clipboard.writeText('s.' + 'A'.repeat(60))); await page.keyboard.press('ControlOrMeta+V'); await page.waitForSelector('#open-it', { timeout: WAIT }); assert.equal(await page.inputValue('#secret-text'), '')
    })
    test('a picture that is not ours: it says so, and both ways on are there', async () => {
        const v = await open(), { page } = v, f = { name: 'holiday.png', mimeType: 'image/png', buffer: Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 600; c.getContext('2d').fillRect(50, 50, 99, 99); return c.toDataURL().split(',')[1] }), 'base64') }
        await drop(page, '#got', f); await answered(page); assert.match(await page.innerText('#got-picture'), /We found no secret in this picture[\s\S]*did not keep it, and nothing was sent/); assert.deepEqual(await page.locator('#got-picture button').allInnerTexts(), ['Go to the page that sends files', 'Choose another picture']); await quiet(v, f)
    })
    test('the eight cards are real examples: each opens with a press, and one that is dragged on this page or saved opens too', async () => {
        const v = await open(), { page } = v, cards = await page.locator('.h-cards .h-card').evaluateAll(a => a.map(x => [x.getAttribute('href'), x.querySelector('img').getAttribute('src')])); assert.equal(cards.length, 8)
        const read = async () => { await page.waitForURL('**/secret/', { timeout: WAIT }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.match(await page.textContent('#read-text'), /\S{4}/) }
        for (const [n, [href, src]] of cards.entries()) { const [, id] = /^\/open\/\?example=(\w+)$/.exec(href); assert.equal(src, id === 'letters' ? '/assets/letters/open-this-one.webp' : `/assets/examples/${id}.webp`); await page.goto(origin + '/'); await page.locator('.h-cards .h-card').nth(n).click(); await read() }
        await page.goto(origin + '/'); await page.evaluate(async src => { const d = new DataTransfer(), to = document.querySelector('#got'); d.setData('text/html', `<img src="${new URL(src, location)}" alt="x">`); for (const k of ['dragenter', 'dragover', 'drop']) { to.dispatchEvent(new DragEvent(k, { bubbles: true, cancelable: true, dataTransfer: d })); if (k !== 'drop') await new Promise(ok => setTimeout(ok, 300)) } }, cards[0][1]); await read()
        await page.goto(origin + '/'); await drop(page, '#got', { name: 'saved.webp', mimeType: 'image/webp', buffer: await readFile(path.join(WWW, cards[1][1])) }); await read(); await v.context.close()
    })
    /** Dinis Cruz, 29 December 2026, on the new page: "make sure that (where relevant) every image or action, is linked to the actual use case it is focused on". Where none fits, the line says why. */
    const NO_CASE = { '/open/': 'opens what somebody got', '/examples/': 'more real examples', '/tools/cards/': 'the tool itself', '/tools/photo-data/': 'the tool itself', '/use/with-your-agent/': 'the page about just that', '#start': 'the box that sends, on this page' }
    test('every example, every picture and every action of the new parts leads to its use case, and that page is there (#496)', async () => {
        for (const at of ['/', '/pt/']) {
            const v = await open(), { page } = v; await page.goto(origin + at); await page.waitForSelector('#x-count b', { timeout: WAIT }); const there = async h => existsSync(path.join(WWW, h, 'index.html'))
            for (const h of await page.locator(':is(.x-top, .x-what, .x-looks, .x-cards) a[href]').evaluateAll(a => a.map(x => x.getAttribute('href')))) { const p = h.replace(/^\/pt\//, '/').replace(/\?.*/, ''); if (h.includes('?example=')) assert.match(h, /^\/open\/\?example=\w+(&lang=pt)?$/, 'a real picture opens'); else assert.ok(/^\/use-cases\/[\w-]+\/$/.test(p) && await there(p) || NO_CASE[p], h) }
            const seen = new Map(); for (let i = 0; i < 9; i++) { await page.locator('#x-small button').nth(i).evaluate(b => b.click()); const to = (await page.getAttribute('#x-how', 'href')).replace(/^\/pt\//, '/'); assert.ok(/^\/use-cases\/[\w-]+\/$/.test(to) && await there(to), to); seen.set(await page.innerText('#x-count b'), to)
                if (at === '/pt/') { await page.click('#x-open'); const said = await page.evaluate(() => [...['#x-cover', '#x-page', '#x-send', '#x-see'].map(s => document.querySelector(s).alt), ...['#x-count b', '#x-count span', '#x-says', '#x-open', '#x-they'].map(s => document.querySelector(s).textContent)]); for (const s of said) assert.doesNotMatch(s.replace('send.sgit.ai/open/', ''), /\b(the|and|of|one|that|photos|pages|open|close|example)\b|\(\d\)/i, `example ${i + 1}, in Portuguese`); await page.click('#x-open') }
                await page.locator('#x-tabs button').nth(i).click(); assert.equal((await page.getAttribute('#x-like', 'href')).replace(/^\/pt\//, '/'), to); await page.locator('#x-who input[value=person]').check(); const one = (await page.getAttribute('#x-like', 'href')).replace(/^\/pt\//, '/'); assert.ok(['/use-cases/file-for-one-person/', '/use-cases/for-one-person/', '/use-cases/write-to-each-other/'].includes(one), one); await page.locator('#x-who input[value=open]').check() }
            assert.equal(seen.size, 9); if (at === '/') assert.deepEqual(Object.fromEntries(seen), { 'A trip': '/use-cases/several-files/', 'An invitation': '/use-cases/send-an-invitation/', 'A quote': '/use-cases/send-a-quote/', Photos: '/use-cases/send-pictures/', 'A password': '/use-cases/send-a-password/', 'A letter': '/use-cases/write-to-each-other/', 'A film': '/use-cases/send-a-film/', 'A report': '/use-cases/send-something-to-read/', 'A contract': '/use-cases/file-for-one-person/' })
            await v.context.close()
        }
    })
    test('Portuguese examples keep the selected route and language for every reader (#581, #496)', async () => {
        const v = await open(), { page } = v
        try {
            await page.goto(origin + '/pt/')
            await page.waitForSelector('#x-count b', { timeout: WAIT })
            const cards = page.locator('#x-small button'), tabs = page.locator('#x-tabs button')
            const count = await cards.count()
            assert.equal(count, 9)
            assert.equal(await tabs.count(), count)
            const destination = async (id, route, label) => {
                assert.match(route, /^\/use-cases\/[\w-]+\/$/, label)
                const expected = '/pt' + route
                assert.equal(await page.getAttribute(id, 'href'), expected, label)
                assert.ok(existsSync(path.join(WWW, expected, 'index.html')), expected)
            }
            for (let i = 0; i < count; i++) {
                const card = cards.nth(i), name = await card.getAttribute('data-x')
                const to = await card.getAttribute('data-to'), one = await card.getAttribute('data-one')
                await card.click()
                await destination('#x-how', to, name + ' carousel')
                await tabs.nth(i).click()
                for (const who of ['open', 'person', 'several', 'open']) {
                    await page.locator('#x-who input[value=' + who + ']').check()
                    await destination('#x-like', who === 'open' ? to : one, name + ' ' + who)
                }
            }
        } finally { await v.context.close() }
    })
    test('the examples: nine, one at a time, flipped by hand alone; each opens in its place with all its pages; another one at each load, and nothing is kept (#496)', async () => {
        for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
            const v = await open({ viewport }), { page } = v, now = () => page.innerText('#x-count'), whole = s => page.waitForFunction(s => { const i = document.querySelector(s); return i.complete && i.naturalWidth > 100 }, s, { timeout: WAIT }); await page.waitForSelector('#x-count b'); const first = await now(); assert.match(first, /Example [1-9] of 9$/); await page.waitForTimeout(1500); assert.equal(await now(), first, 'nothing moves by itself')
            const names = new Set(); for (let i = 0; i < 9; i++) { names.add(await page.innerText('#x-count b')); await whole('#x-cover'); await page.click('#x-open'); assert.ok(await page.isHidden('#x-front')); const n = Number(await page.locator('#x-small [aria-current=true]').getAttribute('data-n')); await whole('#x-page'); assert.ok(await page.isHidden('#x-page-back')); for (let k = 1; k < n; k++) { await page.click('#x-page-on'); await whole('#x-page'); assert.equal(await page.innerText('#x-pages'), `${k + 1} of ${n}`) } assert.ok(await page.isHidden('#x-page-on')); await page.click('#x-open'); assert.ok(await page.isVisible('#x-front')); await page.click('#x-on') } assert.equal(names.size, 9); assert.equal(await now(), first, 'around and back')
            await page.focus('#x-on'); await page.keyboard.press('ArrowLeft'); assert.notEqual(await now(), first); for (let i = 0; i < 6; i++) { const was = await now(); await page.reload(); await page.waitForSelector('#x-count b'); assert.notEqual(await now(), was, 'another one at each load') }
            await look(page, `home-examples-${viewport.width}`); await quiet(v); await v.context.close()
        }
    })
    test('who should read it goes along to the box that sends (#496)', async () => {
        const v = await open(), { page } = v; await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }); assert.ok(await page.isHidden('#x-for')); await page.locator('#x-who input[value=person]').check(); assert.equal(await page.innerText('#x-for b'), 'One person'); await page.setInputFiles('#file', { name: text.name, mimeType: text.mimeType, buffer: text.buffer }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); assert.ok(await page.locator('#send-form input[name=who][value=person]').isChecked()); assert.ok(await page.isVisible('#for-person, #who-person, #send-form input[name=who][value=person]'), 'the choice of the person is in sight'); await page.click('#x-for button'); assert.ok(await page.locator('#x-who').isVisible()); await v.context.close()
    })
    test('a file that comes before the code of the box: the page says at once that it goes on, and then it does (#541)', async () => {
        const { context, page } = await visitor(); let go1; const wait = new Promise(ok => { go1 = ok }); await context.route('**/assets/app/send.js', async r => { await wait; await r.fallback() })
        await page.goto(origin + '/'); await page.waitForSelector('#choose:not([hidden])', { timeout: WAIT }); await drop(page, 'h1', text); assert.match(await page.innerText('#paste-says'), /^One moment/); go1()
        await page.waitForFunction(() => /notes\.txt/.test(document.querySelector('#picked')?.innerText), null, { timeout: WAIT }); await page.waitForFunction(() => !document.querySelector('#paste-says').innerText, null, { timeout: WAIT }); await context.close()
    })
    test('a file that comes before the code of the box: the page says at once that it goes on, and then it does (#541)', async () => {
        const { context, page } = await visitor(); let go1; const wait = new Promise(ok => { go1 = ok }); await context.route('**/assets/app/send.js', async r => { await wait; await r.fallback() })
        await page.goto(origin + '/'); await page.waitForSelector('#choose:not([hidden])', { timeout: WAIT }); await drop(page, 'h1', text); assert.match(await page.innerText('#paste-says'), /^One moment/); go1()
        await page.waitForFunction(() => /notes\.txt/.test(document.querySelector('#picked')?.innerText), null, { timeout: WAIT }); await page.waitForFunction(() => !document.querySelector('#paste-says').innerText, null, { timeout: WAIT }); await context.close()
    })
    test('the pictures at the top are real: each one opens on /secret/ and asks for nothing, and both are light', async () => {
        const { page } = await visitor(); await page.goto(origin + '/'); const words = await page.innerText('.h-hand__say b'), files = await page.locator('.h-hand img').evaluateAll(a => a.map(i => i.getAttribute('src'))); assert.equal(files.length, 2); assert.match(await page.getAttribute('.h-hand', 'aria-label'), new RegExp(`message[\\s\\S]*${words}`)); let size = 0
        for (const f of files) { const buffer = await readFile(path.join(WWW, f)); size += buffer.length; await page.goto(origin + '/secret/'); await page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await page.setInputFiles('#file', { name: 'x.webp', mimeType: 'image/webp', buffer }); await page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.match(await page.textContent('#read-text'), /^Hello Maren,\nThe door code is 4071\./) }
        assert.ok(size < 150000, `${size} bytes`); assert.ok((await readFile(path.join(WWW, 'index.html'))).length < 80000)      // the one box with Google in it, and the head script of the speed work (#385)
    })
    test('without JavaScript the home page still has its words, its ways on and its menu entries', async () => {
        const { page } = await visitor({ javaScriptEnabled: false }); await page.goto(origin + '/'); assert.equal(await page.locator('h1').innerText(), 'What do you want to make?'); assert.deepEqual(await page.locator('.m-tiles a').evaluateAll(a => a.map(x => x.getAttribute('href'))), ['/tools/cards/', '/use-cases/write-to-each-other/', 'https://video-recorder.tool.sovereignweb.site/v0.2.2/']); assert.equal(await page.getAttribute('#k-give', 'href'), '/keys/'); assert.equal(await page.locator('.x-car noscript + *, .x-car img[alt^="An example"]').first().isVisible(), true); assert.ok(await page.locator('#x-small a[href^="/use-cases/"]').count() === 9)
        assert.match(await page.innerText('#start'), /needs JavaScript, because it encrypts in your browser/); assert.equal(await page.locator('#got').getByRole('link', { name: 'Open what I got' }).getAttribute('href'), '/open/'); assert.ok(await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Prices' }).isVisible()); assert.ok(await page.locator('footer').getByRole('link', { name: 'Admin' }).isVisible())
    })
    test('the first screen asks for no access key: it is asked for after a file, and only for the way that needs it (#385)', async () => {
        const { page } = await visitor(); await page.goto(origin + '/'); assert.equal(await page.innerText('#stage-title'), 'Start here'); assert.doesNotMatch(await page.innerText('.h-hero'), /access key/)
        await page.evaluate(() => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k', kind: 'send-access-token', value: 'made-up' }] }))); await page.reload(); assert.doesNotMatch(await page.innerText('.h-hero'), /access key/)
    })
    test('who got something finds it first: on a phone "Open what I got" is in the first screen, and the box for it stands above the drawing, on a computer the drawing is beside the words', async () => {
        const { page } = await visitor({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await page.goto(origin + '/'); const at = async s => page.locator(s).boundingBox()
        const OPEN = '.m-top a[href="/open/"]'; let [box, open, hand] = [await at('#got'), await at(OPEN), await at('.h-hand')]; assert.ok(open.y + open.height < 844 && box.y + box.height <= hand.y, JSON.stringify({ box, open, hand }))
        // Each device has its own letters. Wide ones must not push the button off the first screen.
        await page.evaluate(() => { document.body.style.letterSpacing = '.06em' })
        const shifted = await at(OPEN); assert.ok(shifted.width > open.width && shifted.y + shifted.height < 844, 'with wide letters: ' + JSON.stringify(shifted)); await page.reload()
        await page.setViewportSize({ width: 1366, height: 768 }); const words = await at('.h-hero__w'); [box, hand] = [await at('#got'), await at('.h-hand')]; assert.ok(hand.x >= words.x + words.width && hand.y + hand.height <= box.y + 20, JSON.stringify({ box, words, hand }))
    })
    test('the steps fill their row, three of them on the home page and four on the pages for groups', async () => {
        const { page } = await visitor({ viewport: { width: 1280, height: 800 } }); for (const [p, n] of [['/', 3], ['/for/ai-agents/', 4]]) { await page.goto(origin + p); const [count, gap, rows] = await page.evaluate(() => { const l = document.querySelector('.h-steps'), all = [...l.children]; return [all.length, l.getBoundingClientRect().right - all.at(-1).getBoundingClientRect().right, new Set(all.map(x => x.getBoundingClientRect().top)).size] }); assert.deepEqual([count, rows], [n, 1], p); assert.ok(Math.abs(gap) < 2, `${p} ${gap}`) }
    })
    test('the box under the top is for a picture from Send, so who was only sent the link to Send is not pulled in: in sight, with its button; and the one answer about the reviews is in sight too (#212)', async () => {
        for (const options of [{ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { viewport: { width: 1280, height: 800 } }]) {
            const { page, context } = await open(options); assert.equal(await page.innerText('#got b'), 'Somebody sent you a picture from Send?'); await inSight(page, '#got b')
            assert.match(await page.innerText('#got p'), /^It opens what they sent you\. (Choose it here|Copy it in the chat, and paste it here)(, or drop it on this page)?\.$/); await inSight(page, '#got p')
            const button = page.locator('#got').getByRole('link', { name: 'Open what I got' }); assert.equal(await button.getAttribute('href'), '/open/'); await inSight(page, '#got a'); await inSight(page, '#choose')
            const faq = page.locator('#help details').filter({ has: page.locator('summary', { hasText: 'Can I use it for confidential files today?' }) }); assert.equal(await faq.count(), 1); await faq.locator('summary').click()
            assert.match(await faq.locator('p').innerText(), /You decide what you send\.[^]*several security reviews by AI agents, with more than one model/); await inSight(page, '#help details[open] p'); await context.close()
        }
    })
    for (const at of ['/', '/send/']) test(`${at}: under "Where the encrypted file is kept", send.sgraph.ai says in sight what it is, from the words of the site (#212)`, async () => {
        const { page, context } = await visitor({ viewport: { width: 1280, height: 800 } }); await page.goto(origin + at); await page.waitForSelector('#vault-pick option', { state: 'attached', timeout: WAIT })
        await page.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('only words') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]')
        if (!await page.locator('#more').evaluate(d => d.open)) await page.click('#more > summary'); await inSight(page, '#where-box legend')
        assert.equal(await page.innerText('#endpoint-label'), 'send.sgraph.ai'); assert.equal(await page.innerText('#endpoint-why'), 'It is the address of SG/Send, the service that this site grew from, and both use its server. Where this site comes from')
        await inSight(page, '#endpoint-why'); assert.equal(await page.locator('#endpoint-why a').getAttribute('href'), '/learn/from-sgraph/'); await context.close()
    })
    test('Prices answers first: on the first screen of a phone, what is free and how to get an access key; the ideas for later stand last, and only the Starter Pack has a price (issues 278, 82)', async () => {
        const { page } = await visitor({ viewport: { width: 390, height: 844 } }); for (const width of [320, 390]) for (const letters of ['', 'letter-spacing: .045em', 'font-family: "DejaVu Sans"']) {
            await page.setViewportSize({ width, height: 844 }); await page.goto(origin + '/use/pricing/'); await page.evaluate(css => { document.body.style.cssText = css }, letters)
            const get = await page.getByRole('link', { name: 'Buy the Starter Pack' }).boundingBox(); assert.ok(get.y + get.height < 844, `${width} ${letters}: ${get.y}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} ${letters}`)
        }
        const text = await page.innerText('main'); assert.match(text, FREE ? /^Prices\s+Opening is free\*\.[\s\S]*Sending a secret is free\*,[\s\S]*Sending one small file is free,[\s\S]*For more you need an access key:[^\n]*\s+How to get an access key/ : /^Prices\s+Opening is free\*\.[\s\S]*Sending a secret is free\*,[\s\S]*Sending a file through your own Google Drive is free\*,[\s\S]*Sending a file under 4 MB through our server needs an access key\.\s+Send something, free\*\s+How to get an access key/); assert.deepEqual(text.match(/[€$£]\d*|\d+ (?:euro|dollar|pound|per month)/gi), ['£5'])
        const titles = await page.locator('main h2').allInnerTexts(); assert.equal(titles.at(-1), 'Ideas for later'); assert.match(text, /None of them exists on this site today, and none is a promise/); assert.equal(titles[0], 'How to get an access key'); assert.equal(await page.locator('main h2').last().getAttribute('id'), 'proposed')
    })
    test('people read "access key" on every page, and one place says that the code calls it a token', async () => {
        const dated = /^(articles\/|versions\/|about\/(corrections|brief)\/)/, said = []        // what was written on its day stays as it was
        for (const f of (await readdir(WWW, { recursive: true })).filter(f => /\.(html|md)$/.test(f) && !dated.test(f))) { const t = (await readFile(path.join(WWW, f), 'utf8')).replace(/<script[^>]*>[^]*?<\/script>/g, '').replace(/x-sgraph-access-token|SGRAPH_ACCESS_TOKEN/g, ''); assert.doesNotMatch(t, /access[ -]tokens?/i, f); if (/still calls? it a token/.test(t)) said.push(f) }
        assert.deepEqual(said.sort(), ['use/index.html', 'use/index.md'])
        for (const f of ['index.html', 'send/index.html', 'settings/index.html']) for (const [, href, words] of (await readFile(path.join(WWW, f), 'utf8')).matchAll(/<a [^>]*href="(\/use\/pricing\/[^"]*)"[^>]*>(.*?)<\/a>/g)) if (/how to get|request a key/i.test(words)) assert.equal(href, '/use/pricing/#get-a-key', f)
    })
    test('every page says in one sentence which code is from where, and no page but /secret/ says that it works without the internet', async () => {
        const v = await visitor(), { page } = v, from = async p => { const got = new Set(), see = r => { if (r.resourceType() === 'script') got.add(new URL(r.url()).host) }; page.on('request', see); await page.goto(origin + p, { waitUntil: 'networkidle' }); page.off('request', see); return [...got].sort() }, here = new URL(origin).host
        for (const p of ['/secret/', '/send/', '/open/']) assert.deepEqual(await from(p), [here], p + ': the API too comes from here (one host less)'); assert.deepEqual(await from('/learn/security/'), [here])
        for (const f of (await readdir(WWW, { recursive: true })).filter(f => f.endsWith('index.html'))) { const t = (await readFile(path.join(WWW, f), 'utf8')).replace(/<[^>]+>/g, ''); assert.match(t, (await foot(f)).from, f); assert.equal(/turn off your internet\. It still/.test(t), /^secret\/(share\/)?index\.html$/.test(f), f) }
    })
    test('every link and every anchor of every page of ours resolves, and no page sends a person to the home page to send a file', async () => {
        const pages = (await readdir(WWW, { recursive: true })).filter(f => f.endsWith('.html')), ids = new Map(), bad = []; assert.ok(pages.length > 40)
        const html = async f => { if (!ids.has(f)) { const t = await readFile(path.join(WWW, f), 'utf8'); ids.set(f, { t, id: new Set([...t.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])) }) } return ids.get(f) }
        for (const f of pages) for (const [, href, words] of (await html(f)).t.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gs)) {
            const u = new URL(href.replace(/&amp;/g, '&'), 'https://send.sgit.ai/' + f); if (u.origin !== 'https://send.sgit.ai') continue
            const to = u.pathname.slice(1) + (u.pathname.endsWith('/') ? 'index.html' : ''), hash = decodeURIComponent(u.hash.slice(1))
            if (!existsSync(path.join(WWW, to))) bad.push(`${f}: ${href}`)
            else if (hash && to.endsWith('.html') && !(to === 'secret/index.html' && ['share', 'again'].includes(hash)) && !(to === 'send/index.html' && /^to\.[\w-]{736}$/.test(hash)) && !(await html(to)).id.has(hash)) bad.push(`${f}: ${href} has no such place`)
            if (u.pathname === '/' && !hash && /send/i.test(words.replace(/<[^>]+>/g, ''))) bad.push(`${f}: "${words}" goes to the home page`)
        }
        assert.deepEqual(bad, [])
    })
    test('/admin/links/: every link of the data file is on the page, Admin is not in the site map, and search engines are asked not to list it', async () => {
        const { page } = await visitor(); await page.goto(origin + '/admin/links/'); const links = admin.sections.flatMap(s => s.links); assert.ok(links.length >= 16)
        assert.deepEqual(await page.locator('main .h-links a').evaluateAll(a => a.map(x => [x.getAttribute('href'), x.querySelector('b').textContent])), links.map(l => [l.href, l.title]))
        assert.equal(await page.getAttribute('meta[name=robots]', 'content'), 'noindex'); const map = await readFile(path.join(WWW, 'sitemap.xml'), 'utf8'); assert.ok(!map.includes('/admin/')); assert.ok(map.includes('https://send.sgit.ai/send/'))
        await page.goto(origin + '/'); assert.equal(await page.locator('meta[name=robots]').count(), 0); assert.equal(await page.locator('footer').getByRole('link', { name: 'Admin' }).getAttribute('href'), '/admin/'); await page.locator('footer').getByRole('link', { name: 'Admin' }).click(); assert.equal(page.url(), origin + '/admin/')
    })
    test('/admin/join/: the prompt is readable, the button copies the raw markdown exactly, and the raw file is the same', async () => {
        const raw = await readFile(path.join(WWW, 'admin/join/prompt.md'), 'utf8'), { page } = await visitor(); await page.goto(origin + '/admin/join/')
        await page.evaluate(() => { navigator.clipboard.writeText = async t => { window.copied = t } })
        await page.getByRole('button', { name: 'Copy the prompt' }).click(); await page.getByText('Copied.').waitFor(); assert.equal(await page.evaluate(() => window.copied), raw)
        assert.ok(await page.locator('.h-prompt ol > li').count() >= 6); assert.ok(!(await page.locator('.h-prompt').innerText()).includes('**'))
        await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('no') } }); await page.getByRole('button', { name: 'Copy the prompt' }).click(); await page.getByText('did not let us copy').waitFor(); assert.ok((await page.evaluate(() => getSelection().toString())).startsWith('You are invited'))
    })
    test('every page has its preview for a chat, and one version with the word beta at the top; the picture is what the tags say', async () => {
        for (const f of (await readdir(WWW, { recursive: true })).filter(f => f.endsWith('.html'))) {
            const t = await readFile(path.join(WWW, f), 'utf8'); for (const n of ['property="og:image"', 'property="og:image:alt"', 'property="og:image:width"', 'property="og:image:height"', 'name="twitter:card"', 'name="twitter:image"', 'name="twitter:title"']) assert.equal(t.split(`<meta ${n} content="`).length, 2, `${f}: ${n}`)
            if (f !== '404.html') assert.deepEqual(t.slice(t.search(/<nav class="d-bar"|<header/), t.indexOf('</header>')).match(/v\d+\.\d+\.\d+/g).filter((x, i, all) => all.indexOf(x) === i), [version], f)
        }
        const { page } = await visitor(); await page.goto(origin + '/'); assert.equal(await page.innerText('.sg-badge'), `${version} beta`); assert.equal(await page.title(), 'Send an encrypted file or password | Send')
        assert.deepEqual(await page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight] }, site.preview.image), [1200, 630])
    })
    test('the pages say what Send does: no word of a trial, and one answer about the reviews where it helps to decide (v0.1.17, v0.1.43)', async () => {
        // Complete and exact, or written on its day: these keep their words. Of the test agents the private keys are public, so their warning stays. "Write to nobody outside" is a rule for whoever works on the site, on /admin/join/.
        const own = /^(articles|versions|about|learn\/security|test-agents)\//, old = /\btrials?\b|made-up secrets only|nothing confidential|not (yet )?built|by invitation|(?<!write to )nobody outside/i, gone = /no outside security review|nobody outside[^.]* has reviewed|not reviewed for security/i     // taken out on Dinis's word, 24 December 2026
        const plain = t => t.replace(/<(script|style)\b.*?<\/\1>/gs, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' '), words = async f => { const t = await readFile(path.join(WWW, f), 'utf8'); return plain(t) + [...t.matchAll(/\s(?:content|alt|title|aria-label|placeholder)="([^"]*)"/g)].map(m => ' ' + m[1]).join('') }
        // The one answer on the home page that says it in full, word for word, and nowhere else but in the designs that tell all of the home page.
        const answer = /Can I use it for confidential files today\?\s*You decide what you send\. Each file is encrypted in your browser before it leaves, and we never get the key\. The code has been through several security reviews by AI agents, with more than one model\. What they looked at is on the \[?Security(?:\]\(\/learn\/security\/\))? page\./, read = []
        for (const f of (await readdir(WWW, { recursive: true })).filter(f => /\.(html|md)$/.test(f) && !own.test(f))) {
            let t = await words(f); if (/^(designs\/([6-9]|10)\/)?index\./.test(f)) { assert.match(t, answer, f); t = t.replace(answer, '') }
            assert.doesNotMatch(t, old, f); read.push(f)
        }
        assert.ok(read.length > 50 && read.includes('for/ai-agents/index.html') && read.includes('designs/5/index.html') && read.includes('use/pricing/index.md'), String(read.length))
        for (const f of (await readdir(WWW, { recursive: true })).filter(f => f.endsWith('index.html'))) { const t = await words(f); assert.ok(t.includes((await foot(f)).please), f + ': the foot'); if (!/^(articles|versions)\//.test(f)) assert.doesNotMatch(t, gone, f) }
        const security = await words('learn/security/index.md'); assert.match(security, /Our own security agent reads the code/); assert.match(security, /with more than one AI model/)
    })
    test('/about/reality/ shows its status words as words, not as code', async () => {
        const { page } = await visitor(); await page.goto(origin + '/about/reality/'); assert.ok(!(await page.innerText('main')).includes('<span')); assert.ok(await page.locator('td .sg-status-shipped').count() > 20); assert.ok(!(await readFile(path.join(WWW, 'about/reality/index.md'), 'utf8')).includes('[['))
    })
})

const check = look
describe('look: the menu, no sideways scroll, axe clean', { concurrency: 4, skip: skip('look') }, () => {
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 820, 1280]) test(`home, admin, send and a page of words, ${colorScheme}, ${width} px`, async () => {
        const { page } = await open({ colorScheme, viewport: { width, height: 900 } }), at = `${width}-${colorScheme}`
        await page.evaluate(async () => { for (const i of document.querySelectorAll('.h-cards img')) { i.loading = 'eager'; await i.decode() } }); await page.evaluate(() => scrollTo(0, 0)); await check(page, `home-${at}`)
        await drop(page, '#got', text); await answered(page); for (const d of await page.locator('details').all()) await d.evaluate(x => { x.open = true }); await check(page, `home-answer-${at}`)
        for (const p of ['admin', 'admin/join', 'admin/requests', 'send', 'learn/security', 'use/pricing', 'use/agents', 'use/agents/picture']) { await page.goto(`${origin}/${p}/`); await check(page, `${p.replace('/', '-')}-${at}`) }
    })
    test('the top is one row at every size, also on the narrowest phone', async () => {
        const { page } = await visitor(); for (const p of ['/', '/secret/', '/use/agents/', '/use/agents/picture/']) for (const width of [320, 360, 390, 820, 1000, 1159, 1160, 1200, 1280]) {
            const wide = async () => { if (width < 1160) { await page.evaluate(() => { document.body.style.letterSpacing = '.045em' }); assert.ok((await page.locator('.sg-header').boundingBox()).height <= 66, `${p} ${width}: one row with wide letters too`) } else { await page.evaluate(() => { document.body.style.fontFamily = '"DejaVu Sans"' }); assert.ok((await page.locator('.sg-header').boundingBox()).height <= 66, `${p} ${width}: one row in a wide font too`) } }
            await page.setViewportSize({ width, height: 800 }); await page.goto(origin + p); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${p} ${width}`); assert.ok((await page.locator('.sg-header').boundingBox()).height <= 66, `${p} ${width}: the top is one row`); await wide()
            assert.equal(await page.isVisible('.nav-toggle'), width < 1160); assert.equal(await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Prices' }).isVisible(), width >= 1160)
        }
    })
    test('with text at 150 and 200 percent on a phone, the menu button is on the screen, and the menu opens', async () => {
        const { page } = await visitor({ viewport: { width: 360, height: 780 } }); for (const p of ['/', '/send/', '/keys/']) for (const size of [150, 200]) {
            await page.goto(origin + p); await page.evaluate(s => { document.documentElement.style.fontSize = s + '%' }, size); const b = await page.locator('.nav-toggle').boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= 360 && b.y >= 0, `${p} ${size}`)
            await page.click('.nav-toggle'); assert.ok(await page.isVisible('.nav-items')); assert.ok(await page.evaluate(() => document.querySelector('.sg-header').scrollWidth <= innerWidth), `${p} ${size}`)
        }
    })
    for (const width of [320, 390, 1280]) for (const colorScheme of ['light', 'dark']) test(`the logo stands in the top: one link with the name, the address in sight below it, and the version beside the address, ${width} px, ${colorScheme} (issue 348)`, async () => {
        const { page } = await visitor({ colorScheme, viewport: { width, height: 800 } })
        for (const p of ['/', '/learn/', '/secret/share/']) {
            await page.goto(origin + p); const top = page.locator('nav.site .row'); assert.equal(await top.getByRole('link', { name: 'SGit Send, home', exact: true }).count(), 1); assert.equal(await top.locator('a[href="/"]').count(), 1); assert.equal(await top.locator('.sg-logo__site').innerText(), 'send.sgit.ai')
            const [logo, site, ver, head] = await page.evaluate(() => ['.sg-logo svg', '.sg-logo__site', '.ver', '.sg-header'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height } }))
            assert.ok(site.right <= ver.left && logo.bottom <= Math.min(site.top, ver.top) && Math.abs((site.top + site.bottom) - (ver.top + ver.bottom)) <= 3 && Math.max(site.bottom, ver.bottom) < head.bottom && site.height >= 12 && head.height <= 65, JSON.stringify([p, logo, site, ver, head]))
        }
        await page.locator('.sg-logo__site').click({ force: true }); await page.waitForURL(origin + '/')           // the link lies over the address too
    })
    test('one logo: the bird and the letters are the same in the top of the pages, on the cards and in the icon (issue 348)', async () => {
        const read = f => readFile(path.join(ROOT, 'website', f), 'utf8'), of = t => [...t.matchAll(/["'](M\d[^"']+)["']/g)].map(m => m[1]), all = of(await read('logo.svg')), engine = await read('assets/secret/drawn/engine.mjs')
        assert.equal(all.length, 10); for (const d of all) assert.ok(engine.includes(`'${d}'`), d); assert.deepEqual(of(await read('assets/icon.svg')), all.slice(0, 2))
        for (const { src } of JSON.parse(await read('assets/app.webmanifest')).icons) assert.ok((await read(src.slice(1))).length, src)
    })
    test('the version with its number, and each language with one press, stand at the top of every page at every width, with a long name too (issue 676)', async () => {
        const v = await visitor(), { page } = v; await page.goto(origin + '/learn/')
        for (const name of [null, 'Maren on Laptop 1, with a long name']) { if (name) await page.evaluate(async n => (await import('/assets/app/accounts.mjs')).start('never', { name: n }), name)
            for (const [p, lang] of [['/learn/', 'en'], ['/pt/learn/', 'pt'], ['/secret/share/?lang=en', 'en'], ['/secret/share/?lang=pt', 'pt'], ['/admin/', 'en']]) { await page.goto(origin + p); await page.waitForFunction(l => document.documentElement.lang.startsWith(l) && document.querySelector('.sg-lang [aria-current]')?.lang === l, lang, { timeout: WAIT })
                for (const width of [320, 390, 560, 640, 800, 1024, 1180, 1280, 1440]) for (const css of ['', 'font-family: "DejaVu Sans"']) {
                    await page.setViewportSize({ width, height: 800 }); await page.evaluate(c => { document.body.style.cssText = c }, css); const at = `${p} ${width} ${css} ${name}`
                    assert.equal(await page.innerText('.ver'), `${version} beta`, at); assert.ok((await page.locator('.sg-header').boundingBox()).height <= 71, at + ': one line'); const seen = await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, ...['.ver', '.sg-lang', 'nav.site .sign'].map(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.left >= 0 && r.right <= innerWidth && r.height > 10 && e.contains(t) }), parseFloat(getComputedStyle(document.querySelector('.ver')).fontSize) >= 10.5])
                    assert.deepEqual(seen, [true, true, true, true, true], at); assert.equal(await page.isVisible(`.sg-lang a[lang=${lang === 'en' ? 'pt' : 'en'}]`), true, at + ': the other language'); if (width >= 390) assert.equal(await page.locator('.sg-lang a:visible').count(), 2, at + ': both')
                } } }
        await page.evaluate(() => { document.body.style.cssText = '' }); await page.setViewportSize({ width: 390, height: 800 })
        for (const [from, press, to, lang] of [['/keys/', 'pt', '/pt/keys/', 'pt'], ['/pt/keys/', 'en', '/keys/', 'en'], ['/secret/share/?lang=en', 'pt', '/secret/share/', 'pt'], ['/secret/share/?lang=pt', 'en', '/secret/share/', 'en'], ['/admin/', 'pt', '/pt/', 'pt']]) { await page.goto(origin + from); await page.waitForFunction(() => document.readyState === 'complete'); await page.locator(`.sg-lang a[lang=${press}]`).click(); await page.waitForURL(u => u.pathname === to, { timeout: WAIT }); await page.waitForFunction(l => document.documentElement.lang.startsWith(l), lang, { timeout: WAIT }) }
        assert.deepEqual(v.faults, [])
    })
    test('seven entries at the top, and every page that the menu had until v0.2.46 is still in the bar, in the foot, or on the page that one of them opens (issue 676)', async () => {
        const HAD = ['/send/', '/open/', '/secret/share/', '/vaults/', '/settings/', '/use-cases/', '/examples/', '/keys/', '/sent/', '/contacts/', '/test-agents/', '/tools/', '/learn/start/', '/learn/', '/learn/letters/', '/learn/security/', '/#help', '/learn/vaults-and-keys/', '/learn/qr-codes/', '/learn/from-sgraph/', '/storyboards/', '/storyboards/send-a-file/', '/storyboards/all/', '/storyboards/model-sheet/', '/for/', '/for/handing-over-logins/', '/for/ai-agents/', '/use/pricing/', '/use/', '/use/rest-api/', '/use/embed/', '/use/agents/', '/about/', '/articles/', '/about/brief/', '/about/corrections/', '/about/reality/', '/versions/', '/about/team/', '/policy/', '/about/needs/', '/about/participant/', '/admin/', '/designs/', 'https://github.com/SGit-AI/SGit-AI__Website__Send']
        const { page } = await visitor(), links = at => page.locator(at).evaluateAll(a => a.map(x => x.getAttribute('href'))); await page.goto(origin + '/learn/security/'); assert.deepEqual(await page.locator('.nav-items > .ni > .nl').allInnerTexts().then(a => a.map(x => x.replace(/\W+$/, ''))), ['Send', 'Open', 'Ideas', 'Tools', 'Skills', 'How it works', 'Prices'])
        const near = new Set([...await links('nav.site a'), ...await links('footer a')]); let gone = HAD.filter(h => !near.has(h)); for (const p of ['/about/', '/for/', '/storyboards/', '/files/']) { assert.ok(near.has(p), p); await page.goto(origin + p); const has = await links('main a'); gone = gone.filter(h => !has.includes(h)) }
        assert.deepEqual(gone, [])
    })
    test('the menu and the foot lead straight to sharing a secret', async () => {
        const { page } = await visitor(); await page.goto(origin + '/learn/'); assert.equal(await page.locator('nav.site a[href="/secret/share/"]').count(), 1); assert.equal(await page.locator('a[href="/secret/"]:not(main a)').count(), 0); await page.locator('footer a[href="/secret/share/"]').click(); await page.waitForSelector('#make:not([hidden])', { timeout: WAIT })
    })
    test('the menu of a phone: all of it is there without scrolling, a group opens and closes, Escape closes it; Admin is in the foot', async () => {
        const { page } = await visitor({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await page.goto(origin + '/send/'); await page.tap('.nav-toggle'); assert.equal(await page.getAttribute('.nav-toggle', 'aria-expanded'), 'true')
        const link = page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Prices' }), box = await link.boundingBox(); assert.ok(box.y + box.height < 844)
        const group = page.locator('.nl', { hasText: 'Send' }); assert.ok(await page.isHidden('.sub a[href="/vaults/"]')); await group.tap(); assert.equal(await group.getAttribute('aria-expanded'), 'true'); assert.ok(await page.isVisible('.sub a[href="/vaults/"]')); await check(page, 'menu-390'); await group.tap(); assert.ok(await page.isHidden('.sub a[href="/vaults/"]'))
        await page.keyboard.press('Escape'); assert.ok(await link.isHidden()); await page.locator('footer a[href="/admin/"]').tap(); await page.waitForURL('**/admin/')
    })
    /** Where the focus is, and whether something lies over it. */
    const focus = page => page.evaluate(() => {
        const a = document.activeElement, r = a.getBoundingClientRect(), top = [[.5, .5], [.1, .15], [.9, .85]].map(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y))
        return { what: a.textContent.trim().slice(0, 30), inMenu: !!a.closest('.nav-items'), inBar: !!a.closest('nav.site'), open: document.querySelector('nav.site').classList.contains('open'), seen: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && top.every(t => t && (a.contains(t) || t.contains(a) && t === a.parentNode)), subs: [...document.querySelectorAll('nav.site .sub')].filter(s => s.offsetParent).length }
    })
    for (const width of [320, 390]) for (const colorScheme of ['light', 'dark']) test(`the menu closes when the keyboard leaves it, and what has the focus is in sight, ${width} px, ${colorScheme} (issue 273)`, async () => {
        const { page } = await visitor({ colorScheme, viewport: { width, height: 844 } }), press = k => page.keyboard.press(k)
        for (const p of ['/', '/send/', '/use/pricing/']) for (const css of ['', 'letter-spacing: .045em', 'font-family: "DejaVu Sans"']) {
            const at = `${p} ${css}`; await page.goto(origin + p); await page.evaluate(c => { document.body.style.cssText = c }, css); await page.focus('.nav-toggle'); await press('Enter'); await press('Tab'); let f = await focus(page); assert.ok(f.open && f.inMenu && f.seen, at + ' ' + JSON.stringify(f))
            await press('Enter'); await press('Tab'); f = await focus(page); assert.ok(f.open && f.inMenu && f.seen && f.subs === 1, `${at}: moving inside keeps it open ${JSON.stringify(f)}`)
            for (let i = 0; i < 40 && f.inMenu; i++) { await press('Tab'); f = await focus(page); assert.ok(f.seen, `${at}: ${JSON.stringify(f)}`) }
            assert.ok(!f.inMenu && !f.open && f.subs === 0, at + ' ' + JSON.stringify(f)); assert.equal(await page.getAttribute('.nav-toggle', 'aria-expanded'), 'false'); assert.equal(await page.locator('.nl[aria-expanded=true]').count(), 0)
            await page.focus('.nav-toggle'); await press('Enter'); await press('Shift+Tab'); f = await focus(page); assert.ok(!f.open && f.seen, `${at}: the other way out ${JSON.stringify(f)}`)
            await page.focus('.nav-toggle'); await press('Enter'); await press('Tab'); await press('Escape'); f = await focus(page); assert.ok(!f.open && f.what === 'Menu' && f.seen, `${at}: Escape ${JSON.stringify(f)}`)
        }
    })
    test('the home page with large letters: the last step, the prices and the heading of "We cannot read it" stay inside their place, where the columns begin too (issue 670, found by cg-1.send.design)', async () => {
        for (const p of ['/', '/pt/']) {
            const { page, context } = await visitor({ viewport: { width: 881, height: 840 } }); await page.goto(origin + p); assert.equal(await page.locator('.h-ts > :last-child p b').first().textContent(), 'send.sgit.ai/open/', 'the address is said whole')
            for (const width of [320, 375, 768, 881, 1024, 1280]) for (const size of [100, 150, 200]) {
                await page.setViewportSize({ width, height: 840 }); const out = await page.evaluate(s => {
                    document.documentElement.style.fontSize = s + '%'; const right = e => e.getBoundingClientRect().right, over = [], see = (name, e, all) => { if (all.some(x => right(x) > right(e) + 1 || x.scrollWidth > x.clientWidth + 1)) over.push(name) }
                    for (const name of ['.h-ts', '.h-price']) { const e = document.querySelector(name); see(name, e, [...e.children]) } see('#safe', document.querySelector('#safe'), [document.querySelector('#safe .h-sec__head')]); if (document.documentElement.scrollWidth > innerWidth) over.push('the page'); return over
                }, size); assert.deepEqual(out, [], `${p} ${width} px, ${size}%`)
            }
            await context.close()
        }
    })
    test('with text twice as large the menu closes in the same way, and a press in the page closes it without a jump', async () => {
        const { page } = await visitor({ viewport: { width: 390, height: 844 } }); await page.goto(origin + '/'); await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
        await page.focus('.nav-toggle'); await page.keyboard.press('Enter'); await page.locator('.nav-items .ni:last-child .nl').focus(); await page.keyboard.press('Tab'); const f = await focus(page); assert.ok(!f.open && !f.inMenu && f.seen, JSON.stringify(f))
        await page.reload(); await page.evaluate(() => scrollTo(0, 300)); await page.click('.nav-toggle'); const y = await page.evaluate(() => scrollY); await page.mouse.click(5, 820); assert.ok(!(await focus(page)).open); assert.equal(await page.evaluate(() => scrollY), y)
    })
    for (const width of [1160, 1280]) test(`on a computer, ${width} px: Escape closes a sub-menu and stays at its title, and no sub-menu lies over what has the focus (issue 273)`, async () => {
        const { page } = await visitor({ viewport: { width, height: 800 } }), press = k => page.keyboard.press(k), last = page.locator('nav.site .sign'); await page.goto(origin + '/')
        await page.locator('.nl', { hasText: 'Send' }).focus(); await press('Tab'); let f = await focus(page); assert.ok(f.subs === 1 && f.seen, JSON.stringify(f)); await press('Escape'); f = await focus(page); assert.ok(f.subs === 0 && f.what.startsWith('Send') && f.seen, JSON.stringify(f))
        for (let i = 0; i < 2; i++) await press('Tab'); f = await focus(page); assert.ok(f.subs === 1 && f.what.startsWith('Ideas') && f.seen, 'the next one opens as before: ' + JSON.stringify(f))
        // the mouse rests on a title while the keyboard goes on
        await page.locator('.nl', { hasText: 'Send' }).hover(); await page.waitForSelector('.sub a[href="/vaults/"]'); await last.focus(); f = await focus(page); assert.ok(f.subs === 0 && f.seen, 'nothing over "You", which has a menu and no list below it (#1331): ' + JSON.stringify(f)); for (let i = 0; i < 12 && (f = await focus(page)).inBar; i++) await press('Tab'); assert.ok(!f.inBar && f.subs === 0 && f.seen, JSON.stringify(f))
        await page.mouse.move(5, 700); await page.locator('.nl', { hasText: 'Send' }).hover(); await page.waitForSelector('.sub a[href="/vaults/"]'); await press('Escape'); assert.equal((await focus(page)).subs, 0)
        const t = (await visitor({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true })).page; await t.goto(origin + '/'); await t.locator('.nl', { hasText: 'Send' }).tap(); assert.equal((await focus(t)).subs, 1); await t.focus('#got a'); f = await focus(t); assert.ok(f.subs === 0 && f.seen, 'after a finger: ' + JSON.stringify(f))
        // after a finger the browser tells of a mouse at the same place, and now and then only when the focus has moved on
        const b = await t.locator('.nl', { hasText: 'Send' }).boundingBox(); await t.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await t.waitForTimeout(300); f = await focus(t); assert.ok(f.subs === 0 && f.seen, 'the mouse that comes after a finger: ' + JSON.stringify(f))
    })
    test('the menu of a tablet on its side: the first touch opens a group, the second goes to its page; and with the keyboard', async () => {
        const { page } = await visitor({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true }); await page.goto(origin + '/'); const group = page.locator('.nl', { hasText: 'Send' }); await group.tap(); assert.ok(await page.isVisible('.sub a[href="/vaults/"]')); assert.equal(page.url(), origin + '/'); await group.tap(); await page.waitForURL('**/send/')
        const b = await visitor(); await b.page.goto(origin + '/'); await b.page.keyboard.press('Tab'); assert.equal(await b.page.evaluate(() => document.activeElement.textContent), 'Skip to the page'); for (let i = 0; i < 3; i++) await b.page.keyboard.press('Tab'); assert.ok(await b.page.isVisible('.sub a[href="/vaults/"]')); await check(b.page, 'menu-1280')
    })
})

// Issue 284. Large text is set in two ways: on the page, as in the inspector, and as the setting of the browser, which a page has to respect.
describe('size: twice the text, and everything still fits', { concurrency: 3, skip: skip('size') }, () => {
    const ROUTES = WIDE, twice = page => page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    const LETTERS = ['', '"DejaVu Sans"'], top = page => page.evaluate(() => document.querySelector('.sg-header').getBoundingClientRect().height)
    for (const colorScheme of ['light', 'dark']) for (const width of [390, 1280]) test(`no page is wider than the screen, normal and double text, ${colorScheme}, ${width} px`, async () => {
        const { page } = await visitor({ colorScheme, viewport: { width, height: width === 390 ? 844 : 800 } }), bad = []
        for (const p of ROUTES) {
            await page.goto(origin + p); for (const size of [100, 200]) for (const letters of LETTERS) {
                await page.evaluate(([s, l]) => { document.documentElement.style.fontSize = s + '%'; document.body.style.fontFamily = l }, [size, letters]); const at = `${p} ${size} ${letters}`
                await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))))
                const wide = await page.evaluate(() => document.documentElement.scrollWidth); if (wide > width) bad.push(`${at}: ${wide}`)
                const h = await top(page); if (h > (width === 1280 || size === 100 ? 72 : 150)) bad.push(`${at}: the top is ${h} px high`)
            }
        }
        assert.deepEqual(bad, [])
    })
    test('on the smallest phone the home page fits with double text (issue 645)', async () => {
        const { page } = await visitor({ viewport: { width: 320, height: 640 } }), bad = []
        for (const p of ['/', '/pt/']) { await page.goto(origin + p); for (const letters of LETTERS) { await twice(page); await page.evaluate(l => { document.body.style.fontFamily = l }, letters); const wide = await page.evaluate(() => document.documentElement.scrollWidth); if (wide > 320) bad.push(`${p} ${letters}: ${wide}`) } }
        assert.deepEqual(bad, [])
    })
    test('the link to the other language never lies over the heading of /secret/ and /secret/share/, however large the letters (issue 645)', async () => {
        const bad = []; let looked = 0
        for (const width of [320, 390, 1280]) { const { page, context } = await visitor({ viewport: { width, height: 800 } })
            for (const p of ['/secret/', '/secret/share/', '/secret/?lang=pt', '/secret/share/?lang=pt']) { await page.goto(origin + p); await page.waitForFunction(() => [...document.querySelectorAll('.stage h1')].some(h => h.getClientRects().length))
                for (const size of [100, 150, 200]) for (const letters of LETTERS) {
                    const over = await page.evaluate(([s, l]) => { document.documentElement.style.fontSize = s + '%'; document.body.style.fontFamily = l; const words = document.createRange(); words.selectNodeContents([...document.querySelectorAll('.stage h1')].find(h => h.getClientRects().length)); const a = document.querySelector('.doors a[data-lang]').getBoundingClientRect(); return [...words.getClientRects()].some(r => r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top) }, [size, letters]); looked++
                    if (over) bad.push(`${p} ${width} ${size} ${letters}`)
                } }
            await context.close() }
        assert.equal(looked, 72); assert.deepEqual(bad, [])
    })
    test('on a computer with double text the menu button takes over from the row, and the keyboard reaches all of it, and Light and Dark behind "You"', async () => {
        for (const [p, theme] of [['/', true], ['/open/', true], ['/secret/', false]]) {
            const { page } = await visitor({ viewport: { width: 1280, height: 800 } }), press = k => page.keyboard.press(k); await page.goto(origin + p); assert.ok(await page.isHidden('.nav-toggle')); await twice(page); await page.waitForSelector('.nav-toggle'); await page.waitForFunction(() => document.querySelector('nav.site .ni-has > .nl').getAttribute('aria-expanded') === 'false', null, { timeout: 5000 }); assert.ok(await page.isHidden('.nav-items'))          // nav.js hears of the new size a frame later, and closes the menu then
            await page.focus('.nav-toggle'); await press('Enter'); const seen = [], here = () => page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { what: a.textContent.trim().replace(/\W+$/, ''), inMenu: !!a.closest('.nav-items'), seen: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && (a === t || a.contains(t)) } })
            for (let i = 0, f; i < 12; i++) { await press('Tab'); f = await here(); if (!f.inMenu) break; assert.ok(f.seen, `${p} ${JSON.stringify(f)}`); seen.push(f.what) }
            await page.focus('nav.site .sign'); await press('Enter'); await page.waitForSelector('#persona-views'); for (let i = 0; i < 5; i++) { assert.ok((await here()).seen, `${p} ${JSON.stringify(await here())}`); await press('ArrowDown') } await page.focus('#persona-views'); await press('Enter'); let night = null; for (let i = 0; i < 4; i++) { const f = await here(); assert.ok(f.seen, `${p} ${JSON.stringify(f)}`); if (f.what === 'Dark') { night = f; await press('Enter'); assert.equal(await page.getAttribute('html', 'data-theme'), 'night'); break } await press('ArrowDown') }
            await press('Escape'); await page.waitForSelector('dialog.persona-menu', { state: 'detached' })
            assert.deepEqual(seen, ['Send', 'Open', 'Ideas', 'Tools', 'Skills', 'How it works', 'Prices'], p); assert.equal(!!night, theme, p)
            await page.evaluate(() => { document.documentElement.style.fontSize = '' }); await page.waitForSelector('.nav-toggle', { state: 'hidden' }); assert.ok(await page.isVisible('.nav-items')); await page.waitForFunction(() => !document.querySelector('nav.site.open, nav.site [aria-expanded=true]'), null, { timeout: 5000 })          // the row comes back closed: nav.js hears of the new size a frame later
        }
    })
    for (const width of [390, 1280]) test(`a jump to a heading leaves it below the top, ${width} px, also when the browser itself is set to large text`, async () => {
        for (const how of ['normal', 'page', 'browser']) for (const [p, id] of [['/learn/security/', 'the-keyring'], ['/learn/problems/', 'access-key'], ['/use/pricing/', 'today']]) {
            const { page, context } = await visitor({ viewport: { width, height: 800 } }); if (how === 'browser') await (await context.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32 } })
            const settled = () => page.waitForFunction(() => { const head = document.querySelector('.sg-header'); return getComputedStyle(document.documentElement).getPropertyValue('--sg-head').trim() === `${head.offsetHeight}px` }, null, { timeout: WAIT })          // nav.js measures the top by a ResizeObserver: on a busy machine that can come later than 100 ms
            const clear = async at => { await page.waitForFunction(id => { const y = document.getElementById(id).getBoundingClientRect().top, h = document.querySelector('.sg-header').getBoundingClientRect().bottom; return scrollY > 0 && y >= h && y < h + 60 }, id, { timeout: 3000 }).catch(() => {}); const [y, h, sy] = await page.evaluate(id => [document.getElementById(id).getBoundingClientRect().top, document.querySelector('.sg-header').getBoundingClientRect().bottom, scrollY], id); assert.ok(sy > 0 && y >= h && y < h + 60, `${at} ${how} ${p}#${id}: the heading at ${y}, the top ends at ${h}`) }
            if (how !== 'page') { await page.goto(`${origin}${p}#${id}`); assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), how === 'browser' ? '32px' : '16px'); await clear('arriving at') }
            await page.goto('about:blank'); await page.goto(origin + p); if (how === 'page') await twice(page); await settled(); await page.evaluate(id => { location.hash = id }, id); await clear('going to'); await context.close()
        }
    })
})

describe('designs: the home pages that do the same', { concurrency: 3, skip: skip('look') }, () => {
    const MUST = ['/secret/share/', '/send/', '/open/', '/learn/security/', '/use/pricing/', '/use/agents/', '/learn/']
    for (const n of [2, 3, 4, 5, 6, 7, 8]) for (const colorScheme of ['light', 'dark']) test(`design ${n}, ${colorScheme}: every way in, the picture box, no sideways scroll, axe clean`, async () => {
        const v = await visitor({ colorScheme, viewport: { width: 390, height: 844 } }), { page } = v, wrong = [], hosts = new Set(); page.on('pageerror', e => wrong.push(e.message)); page.on('console', m => m.type() === 'error' && wrong.push(m.text())); page.on('request', r => hosts.add(new URL(r.url()).host))
        for (const width of [320, 390, 768, 1280]) {
            await page.setViewportSize({ width, height: 844 }); await page.goto(`${origin}/designs/${n}/`); await page.waitForSelector(n < 6 ? '#choose' : 'canvas', { state: 'attached' })
            for (const css of ['', 'font-family: "DejaVu Sans"']) { await page.evaluate(c => { document.body.style.cssText = c }, css); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} ${width} ${css}`) }
            await page.evaluate(() => { document.body.style.cssText = '' }); if (width === 390 || width === 1280) await check(page, `design-${n}-${colorScheme}-${width}`)
        }
        const links = await page.$$eval('a', a => a.map(x => x.getAttribute('href'))); for (const m of MUST) assert.ok(links.includes(m), `${n}: ${m}`); assert.equal(await page.locator('h1').count(), 1)
        const said = await page.evaluate(() => document.body.textContent); assert.doesNotMatch(said, /river-cloud|on the phone/); assert.match(await page.innerText('.d-bar [aria-current]'), new RegExp(`^${n}`))
        if (n < 6) await drop(page, 'main', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('only words') }); if (n < 6) await page.waitForFunction(() => /only looks at pictures/.test(document.querySelector('#picture').textContent)); if (n < 6) assert.ok(await page.isVisible('#picture'))
        assert.deepEqual(wrong, []); assert.deepEqual([...hosts].filter(h => h !== new URL(origin).host && h !== 'api.send.sgit.ai'), [])
    })
    test('the page that compares them, and the way there from the menu', async () => {
        const { page } = await visitor({ viewport: { width: 1280, height: 844 } }); await page.goto(origin + '/designs/'); assert.deepEqual(await page.$$eval('.designs a', a => a.map(x => x.getAttribute('href'))), ['/', ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `/designs/${n}/`)]); assert.equal(await page.getByText('New, a proposal, by Claude').count(), 5)
        await page.waitForFunction(() => [...document.querySelectorAll('.designs img')].every(i => i.complete && i.naturalWidth === 800)); await check(page, 'designs-1280'); await page.setViewportSize({ width: 320, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.setViewportSize({ width: 1280, height: 844 }); await page.goto(origin + '/'); assert.equal(await page.getAttribute('.ni-designs', 'href'), '/designs/', 'the way there without JavaScript; with it, a pop-up: test_designs.mjs')
    })
})
describe('no words for sending (Issues__Send #522 e, security condition d)', { skip: skip('home') }, () => {
    /** A field, a choice or a line that makes, shows or asks for words, standing where a person can see it. */
    const words = page => page.evaluate(() => {
        const seen = e => !!e && e.checkVisibility() && e.getBoundingClientRect().width > 0
        return [...document.querySelectorAll('input[name=who][value=passphrase], #phrase, #words, #lock, #tool-words, #say-words, #result .words, #words-line, [role=switch]')].filter(seen).map(e => e.id || e.name || e.className)
    })
    // The one exception: /keys/access-card/ still offers a passphrase for an access key. v0.2.47 gives it two pictures (#522 step d), and then it joins this list.
    for (const at of ['/', '/send/', '/secret/share/', '/use-cases/send-a-password/', '/use-cases/wifi-for-a-guest/', '/use-cases/security-report/', '/use-cases/several-files/', '/tools/password/', '/tools/passphrase/']) test(`${at}: no page that sends makes, shows or asks for words`, async () => {
        const { page } = await visitor(); await page.goto(origin + at); await page.waitForLoadState('networkidle'); assert.deepEqual(await words(page), [], 'as it loads')
        for (const d of await page.locator('details').all()) await d.evaluate(x => { x.open = true }); assert.deepEqual(await words(page), [], 'with every choice open')
        if (await page.locator('#send-form #file').count()) {
            await page.setInputFiles('#send-form #file', { name: 'made-up.txt', mimeType: 'text/plain', buffer: Buffer.from('made up') }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT })
            for (const way of ['picture', 'google', 'transfer']) if (await page.locator(`input[name=via][value=${way}]`).isVisible()) { await page.check(`input[name=via][value=${way}]`); for (const d of await page.locator('details').all()) await d.evaluate(x => { x.open = true }); assert.deepEqual(await words(page), [], way) }
        }
        if (await page.locator('#as-picture').count()) for (const way of ['picture', 'file']) { if (await page.locator('#tool-change').isVisible()) await page.click('#tool-change'); await page.click('#as-' + way); await page.waitForSelector('#tool-who', { timeout: WAIT }); assert.deepEqual(await words(page), [], way) }
        if (await page.locator('#secret:visible').count()) { await page.fill('#secret', 'made up'); await page.click('#save-picture'); await page.waitForSelector('#send:not([hidden])', { timeout: WAIT }); assert.deepEqual(await words(page), [], 'after the picture') }
    })
})
