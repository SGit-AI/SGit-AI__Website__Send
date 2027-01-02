/* browser.mjs: what the tests that open a browser share. www/ on a local port, the pinned release of the API from
 * SEND_API=<checkout> (or ../SGit-AI__Website__Send__API), the SG/Send API in memory, and Chromium. Every name, secret and key is
 * made up. AXE=/path/to/axe-core adds the accessibility check. SHOTS=/some/folder keeps pictures. */
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import './short.mjs'
import { page as local, SERVERS } from '../tools/serve.mjs'
import { stop } from './stop.mjs'
import { launch } from './chromium.mjs'
import { CODE, patientDrawings, emptyPage, apart } from './code.mjs'

export const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www'), WAIT = Number(process.env.WAIT) || 60000
/** tools/api.json: the release of the API, and its host. */
export const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const RELEASE = path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release)
export { stop }
if (!existsSync(path.join(RELEASE, 'send/send-keys.js'))) stop(`the pinned release ${pin.release} is not at ${RELEASE}; set SEND_API=<a checkout of ${pin.host}>`)
if (!existsSync(path.join(WWW, 'contacts/index.html'))) stop('www/ is not built; run python3 tools/build.py')
export const send = await import(path.join(RELEASE, 'send/send-api.js'))
const { startServer } = await import(path.join(RELEASE, 'tests/server.mjs'))
const axe = process.env.AXE && await readFile(path.join(process.env.AXE, 'axe.min.js'), 'utf8')
export const { agents } = JSON.parse(await readFile(path.join(ROOT, 'website/data/agents.json'), 'utf8'))
// The reader of the strip stops after 2 seconds, and a busy machine is slower than that. Only this number is changed.
const strip = await readFile(path.join(CODE, 'secret/strip.mjs'), 'utf8'); assert.ok(strip.includes('milliseconds: 2000'))
const patient = strip.replace('milliseconds: 2000', 'milliseconds: 600000')

export let api, origin, browser
/** When www/ was built. On one's own machine an old www/, or one that is built again while the tests run, makes failures that are none (Issues__Send #535). A checkout at GitHub is one moment. */
const built = () => { try { return statSync(path.join(WWW, 'version.json')).mtimeMs } catch { return 0 } }
const AGAIN = 'www/ was built again while these tests ran, so what failed may be no fault. Run them again'
const newest = d => readdirSync(d, { withFileTypes: true, recursive: true }).reduce((n, f) => f.isFile() && !/__pycache__/.test(f.parentPath) ? Math.max(n, statSync(path.join(f.parentPath, f.name)).mtimeMs) : n, 0)
let from = 0
let server
/** asIs: the pages as they are published, without this machine in their policy: for tests that ask no server. hear(request, body): every request, as our server gets it. */
export async function start({ asIs = false, hear } = {}) {
    from = built(); if (!process.env.CI && newest(path.join(ROOT, 'website')) > from + 2000) stop('website/ is newer than www/. Build first: python3 tools/build.py')
    api = await startServer()
    server = http.createServer(async (q, r) => { if (hear) { let body = ''; for await (const c of q) body += c; hear(q, body) } const p = await local(WWW, q.url, asIs, SERVERS); r.writeHead(p ? 200 : 404, { 'content-type': p?.type ?? 'text/plain', 'access-control-allow-origin': '*' }); r.end(p?.body) })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); origin = `http://localhost:${server.address().port}`          // and the servers at 127.0.0.1 (tools/serve.mjs)
    browser = await launch()
    setInterval(() => { if (built() !== from) { console.error(AGAIN); process.exit(1) } }, 1000).unref()          // at once, and not after a wait of a minute for something that is gone (#535)
}
export async function end() {
    const same = built() === from; await browser?.close(); server?.closeAllConnections(); server?.close(); await api?.close(); if (!same) throw new Error(AGAIN)
    if (refused.size) throw new Error(`the policy of a page refused something, and no test expects it (a test that does says so: visitor({ refuses: /…/ }), or v.refuses):\n  ${[...refused].slice(0, 20).join('\n  ')}`)
}
/** What the policy of a page refused, in all tests of this file: a page that asks for what its policy does not allow does not work at send.sgit.ai, also when the test has another way (31 December 2026: Ask Send could not read our own pages). */
const refused = new Set(), REFUSES = /Content Security Policy/, looking = new WeakSet()          // looking: the pages where axe is at work. It tries to add a style of its own, and that is no fault of the page

/** What the clipboard of this page holds: how many items, their types, and the picture of the first one as bytes (empty when it has none). Chromium says
 *  "Clipboard data has changed" when the clipboard moved between read() and getType() (run 52654494850): then it is read again, up to three times, and the
 *  test checks what it finds exactly as before. Any other error ends the test. */
export async function onClipboard(page) {
    for (let i = 1; ; i++) {
        const r = await page.evaluate(async () => {
            try {
                const items = await navigator.clipboard.read(), types = items.flatMap(x => x.types), first = items[0]?.types.includes('image/png') ? new Uint8Array(await (await items[0].getType('image/png')).arrayBuffer()) : new Uint8Array()
                return { items: items.length, types, png: btoa(Array.from(first, c => String.fromCharCode(c)).join('')) }
            } catch (e) { return { changed: e.name === 'InvalidStateError' && /changed/.test(e.message), error: `${e.name}: ${e.message}` } }
        })
        if (!r.error) return { ...r, png: Buffer.from(r.png, 'base64') }
        if (!r.changed || i === 3) throw new Error(`the clipboard could not be read: ${r.error}`)
        await page.waitForTimeout(250)
    }
}
const PERSON = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
/** One browser of its own. sent: everything that left it. faults: errors, and what the policy of a page refused. accept: the answer to a question of the page; null when the test answers by itself. clipboard: this test reads the clipboard, or pastes from it.
 *  person: it looks like somebody's own browser on a first visit, and not like one that a test drives: some lines of the site are for people alone, and no other test sees them (test_person.mjs).
 *  refuses: what the policy of a page has to refuse in this test. Anything else that a policy refuses makes the file red at its end.
 *  server: false leaves the server of the pages as it is, for a test that has none. from: another browser than the one of the suite. watch: when a wait fails and the page does not answer, say where its code stands (the debugger is on, so not for a test of speed). lost: requests get lost on purpose, and what the console says of them is no fault. */
export async function visitor({ person = false, refuses = null, token = false, accept = true, clipboard = false, server = true, lost = false, watch = false, from = browser, ...options } = {}) {
    const context = await (clipboard ? await apart(browser) : from).newContext({ locale: 'en-GB', timezoneId: 'Europe/London', viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true, ...person ? { userAgent: PERSON } : {}, ...options })
    if (person) await context.addInitScript(() => { delete globalThis.sendNobody; Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }) })
    const v = { context, sent: [], faults: [], said: [], asked: '', accept, refuses, open: new Map() }
    context.on('request', r => v.sent.push(`${r.method()} ${r.url()} ${JSON.stringify(r.headers())} ${r.postDataBuffer()?.toString('latin1') ?? ''}`))
    context.on('request', r => v.open.set(r, Date.now())); for (const over of ['requestfinished', 'requestfailed']) context.on(over, r => v.open.delete(r))
    context.on('page', p => {
        p.on('console', m => { if (REFUSES.test(m.text()) && !v.refuses?.test(m.text()) && !(looking.has(p) && /Applying inline style/.test(m.text()))) refused.add(`${p.url().replace(origin, '').split('#')[0]}: ${m.text().replaceAll(origin, '').slice(0, 300)}`) })
        p.on('pageerror', e => v.faults.push(String(e))); p.on('console', m => { v.said.push(m.text()); if (m.type() === 'error' && !(lost && /Failed to load resource/.test(m.text()))) v.faults.push(m.text()) })
        if (accept !== null) p.on('dialog', d => { v.asked = d.message(); return v.accept ? d.accept() : d.dismiss() })
    })
    await context.route(`${pin.host}/**`, async route => {
        const f = path.join(RELEASE, new URL(route.request().url()).pathname.replace(`/${pin.release}/`, ''))
        return f.startsWith(RELEASE) && existsSync(f) ? route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(f) }) : route.fulfill({ status: 404 })
    })
    // /admin/ asks GitHub when it opens (Issues__Send #521). A test never asks the real one, which refuses after a few: here it has no issues, until a test says otherwise
    await context.route('https://api.github.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: r.request().url().includes('/search/') ? '{"total_count":0,"incomplete_results":false,"items":[]}' : '[]' }))
    await patientDrawings(context); await emptyPage(context)
    await context.route('**/assets/secret/strip.mjs', r => r.fulfill({ contentType: 'text/javascript', body: patient }))
    if (server) await context.addInitScript(([base, token]) => { if (self.origin === 'null') return          // a sandboxed frame has no storage (#857)
       
        if (location.protocol !== 'http:' || localStorage.getItem('send.sgit.ai.endpoint')) return
        localStorage.setItem('send.sgit.ai.endpoint', base)
        if (token) localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: [{ id: 'k1', kind: 'send-access-token', label: 'test', value: token, endpoint: base }] }))
    }, [api.base, token && api.token])
    const page = await context.newPage(); if (watch) { v.debug = await context.newCDPSession(page); await v.debug.send('Debugger.enable') }
    v.page = honest(page, v)
    return v
}
/** A wait that fails says where the page was, what it said to the person, and what went wrong in it. And when a part of its code did not load, it waits SOON more and not a minute: what is
 * awaited will hardly come. A test of just that has its words on the page long before (Issues__Send #535). */
const where = debug => Promise.race([new Promise(ok => { debug.once('Debugger.paused', e => ok(e.callFrames.slice(0, 8).map(f => `${f.functionName || '(no name)'} ${f.url.split('/').pop()}:${f.location.lineNumber + 1}`).join(' < '))); debug.send('Debugger.pause').catch(() => {}) }), new Promise(ok => setTimeout(ok, 3000, 'no line of its code: the browser itself does not come back'))])
const SOON = 10000, BROKEN = /does not provide an export|Failed to fetch dynamically imported module|error loading dynamically imported module|is not defined|Unexpected token/
function honest(page, v) {
    const told = async (e, here) => {
        if (e.told) return e
        const ask = page.isClosed() ? [] : await Promise.race([page.evaluate(() => [...document.querySelectorAll('[role=status], [role=alert], .error')].filter(x => x.checkVisibility()).map(x => x.innerText.trim()).filter(Boolean).slice(0, 4)).catch(() => []), new Promise(ok => setTimeout(ok, 3000, null))])
        const lines = ask ?? [], open = [...v.open].map(([r, since]) => `${r.method()} ${r.url().slice(0, 120)} (${Math.round((Date.now() - since) / 1000)} s)`), stands = ask ? '' : `\n  it does not answer: its own thread is busy or stopped${v.debug ? `, at ${await where(v.debug)}` : ''}`
        const say = `\n  the page: ${page.url()}${stands}${lines.length ? `\n  it says: ${lines.join(' | ').slice(0, 400)}` : ask && !page.isClosed() ? '\n  it answers, and says nothing to the person' : ''}${open.length ? `\n  not answered yet: ${open.slice(0, 5).join(' | ')}` : ''}${v.faults.length ? `\n  went wrong in it: ${v.faults.slice(0, 5).join(' | ').slice(0, 900)}` : ''}`
        e.told = true; e.message += say; e.stack = `${e.name}: ${e.message}\n${here.split('\n').filter(l => /^\s+at /.test(l) && !/browser\.mjs/.test(l)).join('\n')}`; return e
    }
    for (const how of ['waitForSelector', 'waitForFunction', 'waitForURL', 'click', 'fill', 'check', 'setInputFiles']) {
        const was = page[how].bind(page)
        page[how] = async (...a) => {
            let clock, off; const here = new Error().stack
            const broken = new Promise((_, no) => { const look = () => { const f = v.faults.find(f => BROKEN.test(f)); if (f) { clearInterval(off); clock = setTimeout(() => no(new Error(`${how}(${String(a[0]).slice(0, 120)}): given up, because a part of the code of the page did not run`)), SOON) } }; off = setInterval(look, 250) })
            const wait = was(...a); wait.catch(() => {})
            try { return await Promise.race([wait, broken]) } catch (e) { throw await told(e, here) } finally { clearInterval(off); clearTimeout(clock) }
        }
    }
    return page
}
/** Waits until the words of an element are as they should be, and gives them. */
export async function says(page, at, want) {
    try { await page.waitForFunction(([at, w]) => new RegExp(w).test(document.querySelector(at)?.innerText), [at, want.source], { timeout: WAIT / 2 }) } catch { assert.match(await page.locator(at).first().innerText({ timeout: 1000 }).catch(() => '(not there)'), want, at) }
    return page.locator(at).first().innerText()
}
/** The picture that stands on /secret/share/ is the message, all the time (issue 406): waits until it is ready. */
export const ready = page => page.waitForSelector('#card[data-state=ready]', { timeout: WAIT })
/** Saves it there: { name, body }. The page goes on to the words to say, #say, or without a passphrase to #send. */
export async function takePicture(page) { const got = await saved(page, () => page.click('#save-picture')); await page.waitForSelector('#say:not([hidden]), #send:not([hidden])', { timeout: WAIT }); return got }
export const picture = (buffer, name = 'picture.png', mimeType = 'image/png') => ({ name, mimeType, buffer })
export const agentFile = f => readFile(path.join(WWW, 'test-agents', f))
/** What a press on a button saves. */
/** says: the line that tells the person that it was saved. The page writes down that there is a file only after the file went, so a test that reads on has to wait for it. */
export async function saved(page, press, says = null) {
    if (says) await page.evaluate(at => document.querySelector(at)?.replaceChildren(), says)
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: WAIT }), press()]); if (says) await page.waitForFunction(at => document.querySelector(at)?.textContent, says, { timeout: WAIT })
    return { name: d.suggestedFilename(), body: await readFile(await d.path()) }
}
/** On /open/: presses, waits until the file is shown, and presses Save. Nothing may be saved before that (issue 393). */
export async function openAndSave(page, press = () => page.click('#get', { timeout: WAIT })) {
    let early = 0; const count = () => { early++ }; page.on('download', count); await press(); await page.waitForSelector('#save-file', { timeout: WAIT }); await page.waitForTimeout(200); page.off('download', count)
    assert.equal(early, 0, 'nothing is saved before Save'); return saved(page, () => page.click('#save-file'))
}
/** The page does not scroll sideways, and the accessibility check finds nothing. */
export async function look(page, name) {
    await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(x => x.playState === 'running' && x.effect?.getComputedTiming().endTime !== Infinity).map(x => x.finished.catch(() => {}))), new Promise(ok => setTimeout(ok, 2000))]).then(() => {}))          // what still fades in has another contrast for a moment: the menu of the personas, in a run of 30 December 2026
    // clientWidth, not innerWidth: on a phone (isMobile) innerWidth grows with a page that is too wide, so that check could never fail there
    const [wide, room] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); assert.ok(wide <= room, `${name} scrolls sideways: ${wide} wide in ${room}`)
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png'), fullPage: true })
    await noFault(page, name)
}
/** The accessibility check finds nothing. rules: only these groups of rules, as ['wcag2a', 'wcag2aa']; without it all of them.
 *  For text with a decoration behind it (::before, ::after) axe cannot tell the contrast, and says nothing: on /secret/share/ that was a quarter of the text. So where that happens it looks
 *  a second time, with the decorations off. */
export async function noFault(page, name, rules) {
    if (!axe) return
    // what is half way in or out has no contrast of its own, as a button that comes up in a quarter of a second: while it looks, nothing takes time
    const still = on => page.evaluate(on => { const have = document.adoptedStyleSheets.filter(s => !s.forAxe); if (on) { const s = Object.assign(new CSSStyleSheet(), { forAxe: true }); s.replaceSync('*, ::before, ::after { transition: none !important }'); have.push(s) } document.adoptedStyleSheets = have }, on)
    const ask = async options => { await still(true); looking.add(page); try { return await page.evaluate(`axe.run(${JSON.stringify({ resultTypes: ['violations', 'incomplete'], ...options })})`) } finally { await still(false); looking.delete(page) } }, found = r => r.violations.map(x => `${name}: ${x.id} ${x.nodes.map(n => n.target + ' ' + n.any.map(a => a.message)).join(' | ')}`)
    if (await page.evaluate('typeof axe') === 'undefined') await page.evaluate(axe)          // loaded once for each page (#535)
    const r = await ask(rules && { runOnly: rules }); assert.deepEqual(found(r), [])
    if (!r.incomplete.some(x => x.id === 'color-contrast' && x.nodes.some(n => n.any[0]?.data?.messageKey === 'pseudoContent'))) return
    await page.evaluate(() => { const s = window.__plain = new CSSStyleSheet(); s.replaceSync('*::before, *::after { content: none !important }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s] })
    try { assert.deepEqual(found(await ask({ runOnly: { type: 'rule', values: ['color-contrast'] } })), [], 'with the decorations off') } finally { await page.evaluate(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== window.__plain); delete window.__plain }) }
}
/** Does the page still hold what it gave the address blob:… to? 'there' or 'gone' for each. A fetch() of the test cannot say it: the policy of our pages refuses it for every blob:, there or not, and so such a test was green whatever the page did (found on 31 December 2026).
 *  noteBlobs before the page is opened: it writes down what the page gives an address, and what it takes back. */
export const noteBlobs = v => v.context.addInitScript(() => { const give = URL.createObjectURL, take = URL.revokeObjectURL, all = window.blobs = new Set(); URL.createObjectURL = x => { const u = give.call(URL, x); all.add(u); return u }; URL.revokeObjectURL = u => { all.delete(u); return take.call(URL, u) } })
export const held = (page, urls) => page.evaluate(all => all.map(u => window.blobs.has(u) ? 'there' : 'gone'), urls)
/** Playwright's own looks at a page count as a press of the person (userActivation): here only a real press does. */
export const pressesOnly = context => context.addInitScript(() => { let pressed = false; for (const on of ['pointerdown', 'keydown']) addEventListener(on, e => { if (e.isTrusted) pressed = true }, true); if (globalThis.UserActivation) Object.defineProperty(UserActivation.prototype, 'hasBeenActive', { get: () => pressed, configurable: true }) })
/** Goes to a page as a new visit, also when only the part after # differs. */
export const go = async (page, to) => { await page.goto('about:blank').catch(e => { if (!/interrupted by another navigation/.test(e.message)) throw e }); await page.goto(to.startsWith('http') ? to : origin + to) }
/** /send/ when its code runs. */
export const toSend = async (page, hash = '') => { await go(page, '/send/' + hash); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0 && document.querySelector('#ask-text').value, null, { timeout: WAIT }) }
/** Locks a made-up secret on /send/ for the person who is chosen already, and gives the locked text: the same as is in the picture. */
export async function lockSecret(page, text) {
    await another(page)
    await asSecret(page); await page.fill('#secret-text', text); return lockedText(page)
}
/** Presses the button, waits for the picture and gives the locked text beside it. */
export async function lockedText(page) {
    await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #locked-text', { state: 'attached', timeout: WAIT }); assert.equal(await page.locator('#no-picture').count(), 0)
    if (await page.locator('#step-1').count()) {          // where it is narrow only the next step stands open (#839), and what follows wants the picture. First the copy is over, or the step could fold after the look. Not everything is copied, so it waits 2 seconds and not longer
        await page.waitForFunction(() => document.querySelector('#step-1.done') || document.querySelector('#picture-says')?.textContent, null, { timeout: 2000 }).catch(() => {}); if (!await page.isVisible('#secret-picture')) await page.click('#step-1 .step-title')
    }
    return page.inputValue('#locked-text')
}
/** Gives text or a picture to a page in the way of a person. how: 'paste' or 'drop', anywhere on the page. what: a string, or { buffer, mimeType }. */
export async function give(page, how, what, at = 'h1') {
    await page.evaluate(([how, text, b64, type, at]) => {
        const d = new DataTransfer(); if (b64) d.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x', { type })); else d.setData('text/plain', text)
        document.querySelector(at).dispatchEvent(new (how === 'drop' ? DragEvent : ClipboardEvent)(how, { [how === 'drop' ? 'dataTransfer' : 'clipboardData']: d, bubbles: true, cancelable: true }))
    }, [how, typeof what === 'string' ? what : '', what.buffer?.toString('base64'), what.mimeType, at])
}
/** /open/ when its code runs, and then the locked text, pasted anywhere on it. */
export async function openText(page, text) { await toOpen(page); await give(page, 'paste', text) }
export const toOpen = async page => { await go(page, '/open/'); await page.waitForLoadState('networkidle') }

/** "Who can open it" and "Where" are under "More choices" (Issues__Send #385): open it, then choose. */
export async function choice(page, selector) {
    if (/\[value=passphrase\]/.test(selector)) return oldWords(page)          // made no more, opened still (#522 e)
    // With a key, and not with the mouse: a file that was given a moment ago moves the page (616, 627, then 685 pixels from the top), and a button that is pressed at one place and let go at another is not pressed
    const more = page.locator('#more'); if (await more.count() && !(await more.evaluate(d => d.open))) await page.locator('#more > summary').press('Enter')
    await page.check(selector)
}
/** No page makes a picture with six words any more (Issues__Send #522 e), but those already sent must keep opening. This puts back, in this one tab, the
 *  choice that the pages had before v0.2.46, so that a test makes such a picture with the code that made them, and opens it. Never a choice for a person. */
export async function oldWords(page) {
    await page.evaluate(() => {
        const tiles = document.querySelector('#who-box .tiles'); for (const d of ['#more', '#who-more']) { const e = document.querySelector(d); if (e) e.open = true }
        if (!tiles.querySelector('[value=passphrase]')) { const l = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'who', value: 'passphrase' }), t = document.createElement('span'); t.textContent = 'Whoever has the picture and a passphrase'; l.append(r, t); tiles.append(l) }          // no HTML: the pages take none (Trusted Types)
    })
    await page.check('input[name=who][value=passphrase]'); await page.evaluate(() => document.querySelector('input[name=who][value=open]').dispatchEvent(new Event('change')))
}
/** The same for /secret/share/ (#522 e): its switch for a passphrase is gone, and a hidden box keeps the code of the pictures already out working. on: as the
 *  pages before v0.2.46 started. Never a choice for a person. */
export async function oldLock(page, on = true) {
    await page.evaluate(on => { const l = document.getElementById('lock'); if (l.checked !== on) { l.checked = on; l.dispatchEvent(new Event('change', { bubbles: true })) } }, on)
}
/** Several files are one zip (issue 406). With an access key they can go into a vault one by one: this chooses it, when the zip is there. */
export async function intoVault(page) { await page.waitForFunction(() => /\.zip/.test(document.querySelector('#picked').textContent), null, { timeout: WAIT }); await choice(page, 'input[name=where][value=vault]') }
/** A result takes the place of the form (Issues__Send #385): "Send another" brings the form back. */
export async function another(page) { if (await page.locator('#again').isVisible()) await page.click('#again') }
/** One box (Issues__Send #385): a secret begins when something is typed in it, and its field is then empty again for the test; a file
 *  begins when one is given, after "Start again" if something else was there. */
export async function asSecret(page) {
    if (await page.locator('#send-form[data-stage="secret"]').count()) return
    if (await page.locator('#start-again').isVisible()) await page.click('#start-again')
    await page.fill('#start-text', 'x'); await page.waitForSelector('#send-form[data-stage="secret"]'); await page.fill('#secret-text', '')
}
export async function asFile(page) { if (await page.locator('#start-again').isVisible()) await page.click('#start-again') }

/** Each step that the pages count, as [step, band], in window.__steps: count.js with its count() writing down instead of sending (the counter is off on this machine). */
export async function countSteps(context) {
    const real = await readFile(path.join(CODE, 'obs/count.js'), 'utf8')
    const body = real.replace(/export function count\(step, band\) \{[\s\S]*?\n\}/, 'export function count(step, band) { (window.__steps ||= []).push(band === undefined ? [step] : [step, band]); return true }')
    await context.route('**/assets/obs/count.js', r => r.fulfill({ contentType: 'text/javascript', body }))
    // the five file counts of #853 and #1108 (app/files-count.js): the same list, at once and in their order, instead of SGObs.alone() at random moments
    const files = (await readFile(path.join(CODE, 'app/files-count.js'), 'utf8')).replace('return alone() ? window.SGObs.alone(name, value) : false', 'return (window.__steps ||= []).push(value === undefined ? [name] : [name, value]), true').replace(/export const alone = \(\) => \{[^\n]*\}/, 'export const alone = () => true').replace('setTimeout(() => apart(name, value), WAIT.least + Math.random() * WAIT.spread)', 'apart(name, value)')
    const once = files.replace('WAIT = { least: 1000, spread: 7000 }', 'WAIT = { least: 0, spread: 0 }').replace("setTimeout(() => apart('file.chosen'), WAIT.least + Math.random() * WAIT.spread)", "apart('file.chosen')")
    if (!files.includes('export const alone = () => true') || !once.includes('least: 0') || once.includes('setTimeout(() => apart')) throw new Error('tests/browser.mjs: files-count.js has changed, and countSteps no longer fits it')
    await context.route('**/assets/app/files-count.js', r => r.fulfill({ contentType: 'text/javascript', body: once }))
}
/** The steps once there are n of them: the file counts come after the send, with their code. */
export const stepsNow = async (page, n) => { await page.waitForFunction(n => (window.__steps?.length ?? 0) >= n, n, { timeout: WAIT }); return page.evaluate(() => window.__steps) }

/** A key of one's own outside of a persona, as Keys made it before #843 c and as "I have a backup of my key" still brings it: made here with its backup and
 *  words, then brought back on Keys. A key made on a page now starts a persona, which keeps its key in its file and has no backup with words. Gives { words,
 *  backup (the file), name (its file name), print, publicText, privateKey }. */
/** A backup of a new key, with its words, as Keys saved one: { words, backup, print, pair }. Nothing is kept anywhere. */
export async function backupOf(words = send.friendly.randomWords(8).join(' ')) {
    const pair = await send.keys.makeKeyPair(), print = await send.keys.fingerprint(pair.publicKey), sealed = await send.keys.backupKey({ privateKey: pair.privateKey, passphrase: words })
    const backup = Buffer.from(['A backup of a key for send.sgit.ai. It is encrypted with words that are not in this file.', '', `Key: ${print}`, `Made: ${new Date().toISOString().slice(0, 10)}`, '',
        'To bring the key back: open https://send.sgit.ai/keys/ and choose "I have a backup of my key".', 'Then give it this file, and type the words.', '', sealed, ''].join('\n'))
    return { words, backup, print, pair }
}
export async function keyFromBackup(page, given, at = '/keys/') {          // at: the page that brings it back, Keys or the page that asks for a secret
    const { words, backup, print, pair } = await backupOf(given)
    await go(page, at); await page.waitForSelector('#make-key', { timeout: WAIT }); if (!await page.isVisible('#backup-file')) await page.click('#backup summary')
    await page.setInputFiles('#backup-file', { name: 'backup.txt', mimeType: 'text/plain', buffer: backup }); await page.fill('#backup-phrase', words); await page.click('.ask button[type=submit]')
    await page.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT })
    return { words, backup, name: `send-key-backup-${print.slice(7)}.txt`, print, publicText: await send.keys.publicKeyText(pair.publicKey), privateKey: pair.privateKey }
}
