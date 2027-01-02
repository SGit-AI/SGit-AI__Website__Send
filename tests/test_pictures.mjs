/* test_pictures.mjs: a secret goes as a picture, or as the same block of text, and never as a link (issue 299). No page of this site
 * can make a link with a secret in it, a picture opens however it is given, and a link from before still opens. Nothing leaves the browser.
 *
 *   node --test tests/test_pictures.mjs
 *
 * The card itself (issue 300): its words are all in the alt, and no drawing loads before it is needed. And /open/ gives
 * what needs no key to /secret/ (issue 315), with a note that is read once.
 * PART=ways, cards, pass or looks runs one part. AXE=/path/to/axe-core adds the accessibility check. SHOTS=/some/folder keeps pictures. See browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { DRAWINGS } from '../website/assets/secret/drawn/index.mjs'
import { WAIT, start, end, visitor, says, picture, saved, look, go, toSend, toOpen, give, openText, lockedText, send, agents, origin, choice, asSecret, ready, oldLock, onClipboard } from './browser.mjs'
import { parts } from './stop.mjs'
import { lastDay } from '../website/assets/secret/carry.mjs'

const { skip } = parts('ways', 'cards', 'pass', 'looks'), crumb = agents.find(a => a.id === 'crumb'), { secret, keys } = send
const TEXT = 'tulip-ladder-42 <b>&\nsecond line, é🙂', WORDS = 'maple otter lemon ridge cobalt wind', DAY = 864e5, on = (page, id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: WAIT })
const ALL = ['open', 'passphrase', 'person'], where = () => 'https://send.sgit.ai/open/'
let me                                                   // a person with a key of their own: { publicText, pem, print, publicKey }

before(async () => {
    await start()
    const pair = await keys.makeKeyPair(); me = { publicKey: pair.publicKey, publicText: await keys.publicKeyText(pair.publicKey), print: await keys.fingerprint(pair.publicKey), pem: await keys.privateKeyPem(pair.privateKey) }
}, { timeout: WAIT }); after(end)

/** A browser that has my key, as /keys/ keeps it. */
async function owner() {
    const v = await visitor(); await go(v.page, '/404.html')
    await v.page.evaluate(async ([pem, fingerprint, publicText]) => {
        const { myKeys } = await import('/assets/app/keystore.js'), der = Uint8Array.from(atob(pem.replace(/-----.*?-----|\s/g, '')), c => c.charCodeAt(0))
        await myKeys.put({ fingerprint, publicText, created: new Date().toISOString(), backup: true, privateKey: await crypto.subtle.importKey('pkcs8', der, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']) })
    }, [me.pem, me.print, me.publicText])
    return v
}
/** Fills in the form of /send/, up to the button. Gives the words of the passphrase, or null. */
async function fill(page, opens, text = TEXT) {
    await asSecret(page); await page.fill('#secret-text', text); await choice(page, `input[name=who][value=${opens}]`)      // under "More choices" (#385)
    if (opens === 'person') { await page.fill('#their-key', me.publicText); await says(page, '#their-key-says', new RegExp(me.print)); assert.match(await page.innerText('#goes'), /The chat or e-mail service that carries the picture keeps it encrypted, and cannot read it\./, 'a real person\'s key: the chat cannot read it, and the page says so (#950)') }
    return opens === 'passphrase' ? page.inputValue('#phrase') : null
}
/** Makes a secret on /send/: { text, png, words }. */
async function make(v, opens, text) {
    const { page } = v; await toSend(page); const words = await fill(page, opens, text), locked = await lockedText(page), png = await saved(page, () => page.click('#save-picture')); assert.equal(png.name, 'send-secret.png')
    const days = Number(await page.inputValue('#secret-days')), long = page.locator('#result .how-long'); assert.ok(await long.locator('p').isVisible())
    assert.equal(await long.locator('p').innerText(), days ? `Our page opens it until ${lastDay(secret.inspect(secret.fromText(locked)).endsAt)}, and may open it up to two days longer. Nobody can take it back. This page kept no copy.` : 'It has no end date. Nobody can take it back. This page kept no copy.', 'the page names the day of the picture (#749 item 2)')
    return { text: locked, png: png.body, words }
}
const sealed = async (opens, more = {}) => secret.toText(await secret.seal({ text: TEXT, opens, passphrase: opens === 'passphrase' ? WORDS : undefined, to: opens === 'person' ? me.publicKey : undefined, endsAt: null, ...more }))
/** What a chat does to a picture: the longest side becomes 800 pixels, and it is saved as JPEG with quality 70. */
const chat = async (page, png, longest = 800, quality = .7) => picture(Buffer.from(await page.evaluate(async ([b64, longest, quality]) => {
    const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), k = longest / Math.max(i.width, i.height), c = document.createElement('canvas')
    c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', quality).split(',')[1]
}, [png.toString('base64'), longest, quality]), 'base64'), 'x.jpg', 'image/jpeg')

/** Everything on the page that could be a link, or could be copied: addresses, text, boxes, the address of the page, the clipboard and what was kept. */
const everything = page => page.evaluate(async () => [...document.querySelectorAll('*')].flatMap(e => [...e.attributes].map(a => a.value)).concat(document.documentElement.textContent, [...document.querySelectorAll('input:not([type=file]), textarea')].map(e => e.value), location.href, await navigator.clipboard.readText().catch(() => ''), JSON.stringify(localStorage) + JSON.stringify(sessionStorage)))
/** No link with this secret in it, or with any other. The text alone is allowed, and only by itself. */
async function noLink(page, text, name) {
    for (const x of await everything(page)) { assert.doesNotMatch(x, /#\s*s\.[\w-]{10}/, `${name}: a link with a secret`); if (text && x.includes(text)) assert.ok(!/https?:|send\.sgit\.ai/.test(x.split(text)[0]) || x.length > 3000 + text.length, `${name}: an address in front of the text`) }
    assert.ok(!page.url().includes('#'), name)
}
/** Presses each button of the result, and looks again after each. */
async function pressAll(page, box, text, name) {
    await page.evaluate(() => { for (const e of document.querySelectorAll('.give-steps .step-in')) e.style.display = 'block' })          // where it is narrow only the next step stands open (#839): here every button is pressed
    for (const d of await page.locator(`${box} details:visible`).all()) await d.evaluate(x => { x.open = true })
    const labels = (await page.locator(`${box} button:visible:not(.step-title)`).allInnerTexts()).filter(t => !/Send another|Next|Done|Switch|told|made-up|other words|you got/.test(t)); assert.ok(labels.length >= 4, `${name}: ${labels}`)
    assert.ok(labels.some(l => /Copy the picture/.test(l)) && labels.some(l => /Save the picture/.test(l)) && labels.some(l => /Copy the (locked|encrypted) text/.test(l)), `${name}: ${labels}`)
    for (const l of await page.locator(`${box} :is(button, a):visible`).allInnerTexts()) assert.doesNotMatch(l, /\blink\b|new tab|QR/i, `${name}: ${l}`)
    assert.equal(await page.locator(`${box} .qr, ${box} svg:not(.side h3 svg)`).count(), 0, name + ': no QR code')
    for (const l of labels) { if (box === '#make' && await page.isHidden(box)) { await page.click('#say:not([hidden]) #back-link, #send:not([hidden]) #back-open, #pair:not([hidden]) #back-pair'); await on(page, 'make'); for (const d of await page.locator(`${box} details:visible`).all()) await d.evaluate(x => { x.open = true }) }          // a picture that was taken leads to the words, and two halves to their own step (#522)
        await page.locator(box).getByRole('button', { name: l, exact: true }).click(); await page.waitForTimeout(60); if (box === '#make') await page.waitForTimeout(150); if (l === 'Send it in two halves') await page.waitForSelector('#save-key:not([disabled])', { timeout: 60000 }); await noLink(page, text, `${name}, after "${l}"`) }          // the two pictures of #522 are looked at too, once they are there
}
/** Nothing but requests for files, and nothing that was locked in one, in storage or in the console. */
async function quiet(v, ...hidden) {
    const kept = await v.page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + location.href), all = [v.sent.join('\n'), kept, v.said.join('\n')].join('\n')
    for (const s of v.sent) assert.match(s, /^GET (http:\/\/localhost:\d+\/|https:\/\/api\.send\.sgit\.ai\/|blob:)/)
    for (const h of hidden.filter(Boolean)) assert.ok(!all.includes(h), `"${h.slice(0, 12)}…" left the page`)
    assert.deepEqual(v.faults, [])
}
/** Reads what is open on /open/, or asks for the words first. */
async function read(page, words, want = TEXT) {
    if (words) { await page.fill('#unlock-phrase', words, { timeout: WAIT }); await page.click('#unlock button') }
    await page.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await page.textContent('#secret-text'), want); assert.ok(!page.url().includes('#'), 'the address stays clean')
}
async function readStrict(page, words, want = TEXT) {
    if (words) { await on(page, 'ask'); await page.fill('#phrase', words); await page.click('#ask-button') } await on(page, 'read'); assert.equal(await page.textContent('#read-text'), want); assert.ok(!page.url().includes('#'))
}

/** Reads what was given to /open/. One for a person opens there. Any other goes on to /secret/, and nothing stays behind: no note, and nothing in an address. */
async function opened(page, opens, words, want = TEXT) {
    if (opens === 'person') { await read(page, null, want); return assert.equal(new URL(page.url()).pathname, '/open/') }
    await page.waitForURL(origin + '/secret/', { timeout: WAIT }); await on(page, words ? 'ask' : 'read'); assert.equal(await page.evaluate(() => sessionStorage.length), 0, 'the note is gone at once'); await readStrict(page, words, want)
}

describe('a secret goes as a picture', { concurrency: 1, skip: skip('ways') }, () => {
    test('at any minute, the page that makes the picture names the same day as the page that opens it: the end is rounded up, and from 11:45 to 12:00 UTC that is another day', async () => {
        const at = new Date('2027-01-05T11:46:00Z'); assert.notEqual(lastDay(at.getTime() + 7 * 864e5), lastDay(Date.parse('2027-01-12T12:00:00Z')), 'a minute at which the two differ')
        const v = await visitor(); await v.page.clock.setFixedTime(at); const made = await make(v, 'open'), { endsAt } = secret.inspect(secret.fromText(made.text)); assert.equal(endsAt.toISOString(), '2027-01-12T12:00:00.000Z')
        assert.match(await v.page.innerText('#result .how-long p'), /^Our page opens it until 11 January 2027,/)
        const o = await visitor(); await o.page.clock.setFixedTime(at); await go(o.page, '/open/'); await o.page.setInputFiles('#open-picture', picture(made.png)); await o.page.getByText(TEXT).first().waitFor({ timeout: WAIT }); assert.match(await o.page.innerText('main'), /11 January 2027/); await v.context.close(); await o.context.close()
    })
    // One at a time: the browsers of this test share one clipboard.
    for (const opens of ALL) test(`/send/, ${opens}: a picture, a plain address, a message and the encrypted text, and whatever is pressed there is no link`, async () => {
        const v = await visitor(), { page } = v; await toSend(page); const words = await fill(page, opens); assert.equal(await page.innerText('#go'), 'Copy the picture'); assert.doesNotMatch(await page.innerText('#who-box .tiles'), /link/)      // fewer words, and who can open it is under "More choices" (#385)
        const text = await lockedText(page); assert.match(text, /^s\.[\w-]+$/); assert.equal(await page.inputValue('#secret-text'), ''); assert.ok(await page.isVisible('#secret-picture')); assert.ok(await page.isHidden('#locked-text'), 'behind a press')
        assert.equal(await page.innerText('#opens-at'), where(opens)); const message = await page.inputValue('#message'); assert.ok(message.includes(where(opens) + '\n')); assert.ok(!message.includes('#'))
        const result = await page.textContent('#result'); if (opens === 'open') assert.doesNotMatch(result, /This picture is the secret/, 'said once, above the button (#1324)'); assert.match(result, { open: /This page kept no copy/, passphrase: /not in the same chat as the picture/, person: /Only the owner of the key/ }[opens]); assert.match(result, /Nobody can take it back/); if (words) assert.ok(result.includes(words))      // how long it works is behind one line (#385)
        await noLink(page, text, opens); await pressAll(page, '#result', text, opens)
        await page.click('#copy-locked'); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text); await page.click('#copy-message'); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), message)
        await page.click('#copy-picture'); await says(page, '#picture-says', /Picture copied/); assert.deepEqual((await onClipboard(page)).types, ['image/png'])
        await page.evaluate(() => dispatchEvent(new Event('pagehide'))); assert.ok(!(await everything(page)).some(x => x.includes(text) && x !== text), 'gone when the page is left'); await quiet(v, 'tulip-ladder', words, text)
    })
    test('the pages for one job: for one person, asked for, and between agents', async () => {
        for (const [to, box] of [[`/use-cases/for-one-person/#${me.publicText}`, '#result'], ['/use-cases/between-agents/', '#result']]) {
            const v = await visitor(), { page } = v; await go(page, to); await page.waitForSelector('#their-print', { timeout: WAIT }); await page.evaluate(() => history.replaceState(null, '', location.pathname)); await page.fill('#secret-text', TEXT)
            const text = await lockedText(page); await noLink(page, text, to); await pressAll(page, box, text, to); await quiet(v, 'tulip-ladder', text)
        }
    })
    for (const to of ['/secret/share/', '/use-cases/send-a-password/']) for (const locked of [true, false]) test(`${to}, ${locked ? 'with' : 'without'} a passphrase: the same`, async () => {
        const v = await visitor(), { page } = v; await go(page, to); await on(page, 'make'); await page.fill('#secret', TEXT); await oldLock(page); const words = await page.inputValue('#words'); if (!locked) await oldLock(page, false)
        await ready(page); assert.equal(await page.inputValue('#block'), '', 'not on the page before it is asked for'); await page.click('#block-box summary'); await page.waitForFunction(() => document.querySelector('#block').value); const text = await page.inputValue('#block'); assert.match(text, /^s\.[\w-]+$/)
        await noLink(page, text, to); await pressAll(page, '#make', text, to); if (await page.isHidden('#make')) await page.click('#say:not([hidden]) #back-link, #send:not([hidden]) #back-open, #pair:not([hidden]) #back-pair'); await on(page, 'make'); if (!await page.isVisible('#copy-block')) await page.click('#block-box summary'); await page.click('#copy-block'); await on(page, locked ? 'say' : 'send'); assert.match(await page.innerText(locked ? '#say-status' : '#took'), /^Encrypted text copied/); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text)
        const o = await visitor(); await openText(o.page, text); await opened(o.page, locked ? 'passphrase' : 'open', locked && words); await go(o.page, '/secret/'); await on(o.page, 'open'); await give(o.page, 'paste', text, '#open'); await readStrict(o.page, locked && words)
        await page.click(locked ? '#told' : '#open-done'); await on(page, 'done'); assert.equal(await page.inputValue('#block'), ''); await quiet(v, 'tulip-ladder', words, text); await quiet(o, 'tulip-ladder', words)
    })
    test('the code of the pages has nothing that puts a secret after a #, also not where an old link goes on', async () => {
        const { readFile, readdir } = await import('node:fs/promises'), path = await import('node:path'), { ROOT } = await import('./browser.mjs'), found = []
        for (const d of ['app', 'secret', 'secret/kinds', 'secret/drawn', 'tools', 'designs']) for (const f of await readdir(path.join(ROOT, 'website/assets', d))) if (/\.m?js$/.test(f)) for (const line of (await readFile(path.join(ROOT, 'website/assets', d, f), 'utf8')).split('\n')) if (/#\$\{(?!at\b)[^}]*([Ss]ealed|toText|[Ll]ocked)|\btoLink\b|'#' \+ send\.secret/.test(line)) found.push(`${d}/${f}: ${line.trim()}`)
        assert.deepEqual(found, [])
        for (const f of ['agent.py', 'agent.mjs']) assert.doesNotMatch(await readFile(path.join(ROOT, 'website/static/test-agents', f), 'utf8'), /#s\./)
    })
    test('the picture can be dragged, and shared on a phone: the picture itself, and no address with it', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await fill(page, 'person'); await lockedText(page); assert.ok(await page.isHidden('#share-picture').catch(() => true)); assert.match(await page.innerText('#step-1'), /drag the picture into the chat/)
        const drag = (p, s) => p.evaluate(s => { const d = new DataTransfer(), e = new DragEvent('dragstart', { dataTransfer: d, bubbles: true, cancelable: true }); document.querySelector(s).dispatchEvent(e); return [e.defaultPrevented, [...d.files].map(f => [f.name, f.type, f.size > 5000]), [...d.types].filter(t => t !== 'Files').map(t => d.getData(t)).join()] }, s)
        const [stopped, files, rest] = await drag(page, '#secret-picture'); assert.ok(!stopped); assert.deepEqual(files, [['send-secret.png', 'image/png', true]]); assert.match(rest, /^image\/png:send-secret\.png:blob:/)
        const b = await visitor(); await go(b.page, '/secret/share/'); await on(b.page, 'make'); assert.equal((await drag(b.page, '#card'))[0], true, 'nothing to drag yet'); await b.page.fill('#secret', TEXT); await ready(b.page); assert.deepEqual((await drag(b.page, '#card'))[1], [['send-picture.png', 'image/png', true]])
        const phone = await visitor({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }), p = phone.page; await phone.context.addInitScript(() => { navigator.canShare = () => true; navigator.share = async x => { window.shared = { files: x.files.map(f => f.type), rest: Object.keys(x).filter(k => k !== 'files') } } })
        await toSend(p); await fill(p, 'open'); await lockedText(p); await p.click('#share-picture'); await says(p, '#picture-says', /Picture shared/); assert.deepEqual(await p.evaluate(() => window.shared), { files: ['image/png'], rest: [] }); assert.doesNotMatch(await p.innerText('#result'), /drag the picture/)
    })
    test('a browser that changes pictures gives no picture and still no link: the encrypted text, which opens', async () => {
        const v = await visitor(), { page } = v; await v.context.addInitScript(() => { const f = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function (...a) { const got = f.apply(this, a); got.data.fill(90, got.data.length >> 2, got.data.length >> 1); return got } })
        await toSend(page); await fill(page, 'open'); await page.click('#go'); await says(page, '#no-picture', /changes pictures/); assert.ok(await page.isVisible('#locked-text')); assert.equal(await page.locator('#secret-picture, #save-picture').count(), 0); const text = await page.inputValue('#locked-text'); await noLink(page, text, 'no picture'); assert.match(await page.inputValue('#message'), /encrypted text/)
        const o = await visitor(); await openText(o.page, text); await opened(o.page, 'open')
    })
})

describe('it opens, however it is given', { concurrency: 3, skip: skip('ways') }, () => {
    for (const opens of ALL) test(`${opens}: the picture chosen, dropped and pasted, as it is and after a chat made it 800 pixels and a JPEG`, async () => {
        const first = 'A longer one, with é and 🙂. ', long = first + 'w'.repeat(1500 - Buffer.byteLength(first)), a = await visitor(), { png, words } = await make(a, opens, long); assert.ok(png.length < 320000, `${png.length} bytes`)
        const v = opens === 'person' ? await owner() : await visitor(), { page } = v; await toOpen(page); const small = await chat(page, png)
        for (const [name, file] of [['as it is', picture(png)], ['after a chat', small]]) for (const way of ['choose', 'drop', 'paste']) {
            await toOpen(page); if (way === 'choose') await page.setInputFiles('#open-picture', file); else await give(page, way, file, 'footer'); await opened(page, opens, words, long)
            await noLink(page, null, `${name}, ${way}`)
        }
        if (opens === 'person') { await go(page, '/secret/'); await on(page, 'open'); await page.setInputFiles('#file', small); await page.waitForURL('**/open/', { timeout: WAIT }); await read(page, null, long)          // at once, with the key that is here
            await v.context.addInitScript(() => { if (location.pathname === '/secret/') Storage.prototype.setItem = () => { throw new Error('no') } }); await go(page, '/secret/'); await on(page, 'open'); await page.setInputFiles('#file', small); await on(page, 'person'); assert.equal(await page.getAttribute('#person-link', 'href'), '/open/'); assert.match(await page.innerText('#person-next'), /Choose the picture once more there/) }
        else for (const way of ['choose', 'drop', 'paste']) { await go(page, '/secret/'); await on(page, 'open'); if (way === 'choose') await page.setInputFiles('#file', small); else await give(page, way, small, 'footer'); await readStrict(page, words, long) }
        await quiet(v, 'A longer one', words)
    })
    test('the encrypted text: pasted anywhere, in the box, over several lines and with words around it; a piece of it says so', async () => {
        const v = await owner(), { page } = v
        for (const opens of ALL) {
            const text = await sealed(opens), words = opens === 'passphrase' && WORDS, wrapped = `Hello, this is for you.\n\n${text.replace(/.{64}/g, '$&\n')}\n\nSee you.`
            await openText(page, text); await opened(page, opens, words); await openText(page, wrapped); await opened(page, opens, words)
            for (const typed of [text, wrapped, `  ${text}  `]) { await toOpen(page); await page.fill('#manual', typed.replace(/\n/g, ' ')); await page.click('#open-it'); await opened(page, opens, words); if (opens === 'person') assert.equal(await page.inputValue('#manual'), '') }
            await openText(page, text.slice(0, -7)); await says(page, '#progress', /This secret is damaged or incomplete\. Copy all of it again/); assert.equal(await page.innerText('#open-box'), '')
            await toOpen(page); await page.fill('#manual', text.slice(0, -7)); await page.click('#open-it'); await says(page, '#progress', /This secret is damaged or incomplete/)
            assert.ok(await page.isVisible('#choose-picture'), 'after a piece of a text, the picture can still be chosen: the sender may send the picture next (Issues__Send #211)')
        }
        await go(page, '/secret/'); await on(page, 'open'); await give(page, 'paste', await sealed('person'), '#open'); await on(page, 'person'); assert.equal(await page.getAttribute('#person-link', 'href'), '/open/'); assert.match(await page.innerText('#person-next'), /Paste the text once more there/)
        // Other text on /open/ is no secret: a link to a file with a locked key stays a link, and a paste of anything else does nothing.
        const file = `abc123def456/${await secret.sealKey({ keyString: 'A'.repeat(43), opens: 'passphrase', passphrase: WORDS })}`; await toOpen(page); await page.fill('#manual', `https://send.sgit.ai/open/#${file}`); await page.click('#open-it'); await page.fill('#unlock-phrase', WORDS, { timeout: WAIT }); await page.click('#unlock button'); await says(page, '#progress', /ENOTFOUND/); assert.ok(page.url().endsWith('#' + file)); await openText(page, 'only words'); await page.waitForTimeout(100); assert.equal(await page.innerText('#open-box'), '')
    })
    test('a wrong passphrase, another person\'s key and a past end date say so, for a picture on /open/', async () => {
        const v = await visitor(), { page } = v, a = await visitor(), one = await make(a, 'passphrase'), two = await make(a, 'person')
        await toOpen(page); await page.setInputFiles('#open-picture', picture(one.png)); await on(page, 'ask'); await page.fill('#phrase', 'other words'); await page.click('#ask-button'); await says(page, '#ask-error', /It did not open\. Check each word/); await opened(page, 'passphrase', one.words)
        await toOpen(page); assert.ok(!(await everything(page)).join().includes('tulip-ladder')); await page.setInputFiles('#open-picture', picture(two.png)); await says(page, '#no-key', new RegExp(me.print))
        for (const opens of ALL) { await openText(page, await sealed(opens, { endsAt: new Date(1e12), now: 1e12 - 1 })); await says(page, '#progress', /This secret ended on 2001/); assert.equal(await page.locator('#reveal, #unlock-phrase').count(), 0) }
        const late = await visitor(); await late.context.addInitScript(t => { const D = Date; globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + t) } static now() { return D.now() + t } } }, 8 * DAY); await toOpen(late.page); await late.page.setInputFiles('#open-picture', picture(one.png)); await says(late.page, '#progress', /This secret ended on/)
    })
    test('a link from before still opens, on both pages, until its end date. The link is made here, because no page makes one', async () => {
        const v = await owner(), { page } = v, week = { endsAt: new Date(Date.now() + 7 * DAY) }
        for (const opens of ALL) for (const more of [{}, week]) {
            const text = await sealed(opens, more), words = opens === 'passphrase' && WORDS
            await go(page, `/open/#${text}`); if (opens === 'person') { await page.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await page.textContent('#secret-text'), TEXT) } else await opened(page, opens, words)
            await toOpen(page); await page.fill('#manual', `https://send.sgit.ai/${opens === 'person' ? 'open' : 'secret'}/#${text}`); await page.click('#open-it'); await opened(page, opens, words)
            await go(page, `/secret/#${text}`); if (opens !== 'person') { await readStrict(page, words); continue }
            await on(page, 'person'); assert.match(await page.innerText('#person-next'), /goes along, still encrypted, inside your browser/); await page.click('#person-link'); await page.waitForSelector('#reveal', { timeout: WAIT }); assert.equal(await page.textContent('#secret-text'), TEXT); assert.ok(!page.url().includes('#')); assert.equal(await page.evaluate(() => sessionStorage.length), 0)
        }
        const old = await sealed('person', { endsAt: new Date(1e12), now: 1e12 - 1 }); await go(page, `/open/#${old}`); await says(page, '#progress', /This secret ended on 2001/); await go(page, `/secret/#${old}`); await on(page, 'ended')
        const large = await sealed('open', { text: 'w'.repeat(4000) }); await go(page, `/open/#${large}`); await opened(page, 'open', null, 'w'.repeat(4000))
    })
    test('the count goes along, too long is said before the button is pressed, and the largest one fits', async () => {
        for (const to of ['/send/', `/use-cases/for-one-person/#${me.publicText}`]) {
            const v = await visitor(), { page } = v; if (to === '/send/') { await toSend(page); await asSecret(page); await choice(page, 'input[name=who][value=open]') } else { await go(page, to); await page.waitForSelector('#their-print', { timeout: WAIT }) }      // a secret has six words unless chosen otherwise (#385)
            const count = () => page.innerText('#secret-count'), type = t => page.fill('#secret-text', t)
            assert.equal(await count(), '0 of 1,500 bytes'); assert.match(await page.innerText('#secret-note'), /room for 1,500 bytes/)
            await type('é🙂a'); assert.equal(await count(), '7 of 1,500 bytes'); await type('w'.repeat(1500)); assert.equal(await count(), '1,500 of 1,500 bytes'); assert.equal(await page.innerText('#secret-says'), '')
            await type('w'.repeat(1501)); assert.equal(await count(), '1,501 of 1,500 bytes: 1 too many'); assert.equal(await page.innerText('#secret-says'), 'This is too long for a picture. Make it shorter, or send it as a file.'); assert.equal(await page.getAttribute('#secret-text', 'aria-invalid'), 'true'); assert.equal(await page.locator('#secret-says a[href="/send/"]').count(), to === '/send/' ? 0 : 1)
            await page.click('#go'); await page.waitForTimeout(150); assert.ok(await page.isHidden('#result')); assert.equal((await page.inputValue('#secret-text')).length, 1501, 'nothing is lost'); assert.equal(await page.evaluate(() => document.activeElement.id), 'secret-text')
            await type('w'.repeat(1500)); assert.equal(await page.innerText('#secret-says'), ''); assert.equal(await page.getAttribute('#secret-text', 'aria-invalid'), null); const text = await lockedText(page); assert.equal(await count(), '0 of 1,500 bytes'); if (to === '/send/') assert.equal((await secret.open(secret.fromText(text))).text.length, 1500); assert.deepEqual(v.faults, [])
        }
    })
})

describe('the card: a drawing in place of the envelope', { concurrency: 2, skip: skip('cards') }, () => {
    const UNTIL = 'Our page opens it until 29 December 2026', NAMES = DRAWINGS.map(d => d.name)
    /** Every word that the page writes on a canvas. */
    const ink = v => v.context.addInitScript(() => { window.ink = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.ink.push(t); return f.call(this, t, ...a) } })
    const drawings = v => v.sent.filter(s => /^GET \S*(drawn\/engine|message-card)\.mjs/.test(s)).length, alt = page => page.getAttribute('#secret-picture', 'aria-label')

    test('all that the envelope said is on the card, the alt says the same and names the drawing, and the name that the sender gave a contact is on neither', async () => {
        const v = await visitor(), { page } = v; await ink(v); await go(page, '/404.html')
        const all = await page.evaluate(async until => { const { cardAlt, drawMessage } = await import('/assets/secret/message-card.mjs'), out = []; for (const w of [{ opens: 'open' }, { opens: 'passphrase' }, { opens: 'person', print: 'sha256:0123456789abcdef' }, { opens: 'person', print: 'sha256:0123456789abcdef', name: 'Crumb', artwork: { drawing: 1, mood: 2 } }]) { window.ink = []; drawMessage(document.createElement('canvas'), { ...w, bytes: new Uint8Array(90).fill(17), until }); out.push({ ink: window.ink, alt: cardAlt({ ...w, until }) }) } return out }, UNTIL)
        const CALL = /Not sure who sent you this\? Call them first/, must = [[/A secret for you/, /Whoever has this can read it/, /send\.sgit\.ai\/open\//, CALL], [/A secret with a passphrase/, /The sender has them/, /send\.sgit\.ai\/open\//, CALL], [/An encrypted message/, /For one person\. Only their key opens it/, /send\.sgit\.ai\/open\//, /for the key sha256:0123456789abcdef/], [/For Crumb, a test agent\. Everybody can open it/, /for the key sha256:0123456789abcdef/, /send\.sgit\.ai\/open\//]]
        all.forEach(({ ink, alt }, i) => { for (const text of [ink.join('\n'), alt]) for (const want of [...must[i], /until 29 December 2026/, /Beta/]) assert.match(text, want); for (const t of ink.filter(t => !['send.sgit.ai', '00', '01', '10', '11'].includes(t))) assert.ok(alt.includes(t), t); assert.match(alt, i === 3 ? /butterfly[\s\S]*The wings are the message/ : /Saturn[\s\S]*The ring is the message/) })
        await toSend(page); await fill(page, 'person'); await page.fill('#keep-name', 'Marguerite Q'); await page.click('#keep-button'); await says(page, '#their-key-says', /of Marguerite Q/); await lockedText(page)
        const written = (await page.evaluate(() => window.ink)).join('\n'); assert.ok(written.includes(me.print)); assert.ok(!(written + await alt(page)).includes('Marguerite')); assert.match(await page.innerText('#result'), /Marguerite Q/, 'beside the picture it is')
    })
    test('nobody has to choose, and nothing waits for a drawing: none loads before somebody begins with a secret; then another one is a press away, with the same secret in it', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await page.waitForTimeout(1500); assert.equal(drawings(v), 0); await go(page, '/contacts/'); await go(page, '/keys/'); assert.equal(drawings(v), 0)
        await toSend(page); const words = await fill(page, 'passphrase'), text = await lockedText(page); assert.equal(drawings(v), 2); assert.match(await alt(page), /the planet Saturn/); assert.ok(await page.isHidden('#drawings .art-picker')); const first = (await saved(page, () => page.click('#save-picture'))).body
        await page.click('#drawings summary'); await page.waitForSelector('#drawings [name=artwork]'); assert.deepEqual((await page.locator('#drawings .art-grid label').allInnerTexts()).map(t => t.trim()), NAMES)
        await page.locator('#drawings [name=artwork]').nth(1).check(); await page.locator('#drawings [name=artwork]').nth(0).check(); await page.locator('#drawings [name=artwork]').nth(1).check(); await page.locator('#drawings [name=mood]').nth(1).check(); await says(page, '#picture-says', /other drawing now/); assert.match(await alt(page), /a monarch butterfly/); assert.equal(await page.locator('#secret-picture').count(), 1); assert.ok(await page.isEnabled('#save-picture'))
        const { body: png, name } = await saved(page, () => page.click('#save-picture')); assert.equal(name, 'send-secret.png'); assert.notDeepEqual(png, first); assert.equal(await page.inputValue('#locked-text'), text); await page.click('#copy-picture'); await says(page, '#picture-says', /Picture copied/)
        const o = await visitor(); await toOpen(o.page); await o.page.setInputFiles('#open-picture', await chat(o.page, png)); await opened(o.page, 'passphrase', words); await noLink(page, text, 'another drawing'); await quiet(v, 'tulip-ladder', words, text)
    })
    test('the drawings do not load for the choice, or the new picture would not open: the first picture stays, and the page says so', async () => {
        const v = await visitor(), { page } = v; await toSend(page); await fill(page, 'open'); await lockedText(page); await page.click('#drawings summary'); await page.waitForSelector('#drawings [name=artwork]'); const before = await alt(page)
        await page.evaluate(() => { CanvasRenderingContext2D.prototype.getImageData = () => { throw new Error('no') } }); await page.locator('#drawings [name=artwork]').nth(1).check(); await says(page, '#picture-says', /You still have the picture from before/); assert.equal(await alt(page), before); assert.ok(await page.isEnabled('#save-picture')); assert.ok((await saved(page, () => page.click('#save-picture'))).body.length > 10000)
    })
})

describe('/open/ gives what needs no key to /secret/', { concurrency: 2, skip: skip('pass') }, () => {
    /** Notes what is ever put in a storage. */
    const watch = v => v.context.addInitScript(() => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, x) { if (k === 'send.sgit.ai.pass-on') console.log('note ' + x.length); return f.call(this, k, x) } })
    const notes = v => v.said.filter(s => /^note /.test(s)).length
    for (const opens of ['open', 'passphrase']) test(`${opens}: as a picture, as text and as an old link; one note, read once, and nothing in an address, in the history or behind the button Back`, async () => {
        const v = await visitor(), { page } = v, { png, text, words } = await make(await visitor(), opens); await watch(v); let made = 0
        for (const [way, noun] of [['picture', 'picture'], ['text', 'text'], ['link', 'link']]) {
            if (way === 'link') await go(page, `/open/#${text}`); else { await toOpen(page); if (way === 'picture') await page.setInputFiles('#open-picture', picture(png)); else await give(page, 'paste', text) }
            await page.waitForURL(origin + '/secret/', { timeout: WAIT }); await on(page, words ? 'ask' : 'read'); assert.match(await page.innerText(words ? '#ask-until' : '#read-until'), new RegExp(`opens this ${noun} until`)); if (way === 'picture') await page.waitForSelector('#given:not([hidden])'); assert.equal(await page.isVisible('#given'), way === 'picture', 'the picture goes along, and stands here too'); assert.equal(notes(v), ++made); assert.ok(!(await everything(page)).join().includes(text)); await readStrict(page, words)
            if (words) { await page.evaluate(() => { history.back() }); await on(page, 'ask') } else { await page.goBack(); await page.waitForURL('**/open/') } assert.ok(!(await everything(page)).join().includes('tulip-ladder'), 'one step back, and the text is gone')
            if (words) await page.goBack(); await page.waitForURL('**/open/'); await page.waitForLoadState('networkidle'); assert.equal(await page.innerText('#open-box'), ''); assert.ok(!(await everything(page)).join().includes(text)); await page.goForward(); await page.waitForURL('**/secret/'); await on(page, 'open'); assert.ok(!(await everything(page)).join().includes('tulip-ladder'))
        }
        for (const s of v.sent) assert.ok(!s.includes(text.slice(0, 40))); await quiet(v, 'tulip-ladder', words)
    })
    test('a picture for one person, given to /secret/, goes on to /open/ at once and is open there with the key of this browser: the picture, the secret, and no press', async () => {
        const v = await owner(), { page } = v, { png, text } = await make(await visitor(), 'person'); await watch(v); await go(page, '/secret/'); await on(page, 'open'); await page.setInputFiles('#file', picture(png)); await page.waitForURL('**/open/', { timeout: WAIT }); await read(page)
        await page.waitForSelector('#given:not([hidden])', { timeout: WAIT }); assert.equal(await page.innerText('#reveal'), 'Hide'); await page.click('#reveal'); assert.equal(await page.innerText('#secret-text'), 'Hidden'); assert.equal(notes(v), 1); assert.equal(await page.evaluate(() => sessionStorage.length), 0); assert.ok(!page.url().includes('#')); await quiet(v, 'tulip-ladder', text)
    })
    test('/open/ takes a picture that comes as HTML or as our encrypted text, dropped or pasted, asks no server for an address in it, and the whole page shows that it can be dropped', async () => {
        const v = await owner(), { page } = v, { png, text } = await make(await visitor(), 'person'), html = `<b id="stranger">x</b><img src="${origin}/evil.png"><img src="data:image/png;base64,${png.toString('base64')}">`
        const send = (kind, type, x, at) => page.evaluate(([kind, type, x, at]) => { const d = new DataTransfer(); d.setData(type, x); const E = kind === 'paste' ? ClipboardEvent : DragEvent, more = { [kind === 'paste' ? 'clipboardData' : 'dataTransfer']: d, bubbles: true, cancelable: true }, el = document.querySelector(at); let lit = null; if (kind === 'drop') { el.dispatchEvent(new E('dragover', more)); lit = getComputedStyle(document.body, '::after').content } el.dispatchEvent(new E(kind, more)); return lit }, [kind, type, x, at])
        for (const [kind, type, x, at] of [['drop', 'text/html', html, 'footer'], ['paste', 'text/html', html, 'footer'], ['paste', 'text/html', html, '#manual'], ['drop', 'application/x-send-encrypted', text, 'footer'], ['drop', 'application/x-send-encrypted', text, '#manual']]) {
            await toOpen(page); const lit = await send(kind, type, x, at); if (kind === 'drop') assert.match(lit, /Drop the picture here/); await read(page); assert.equal(await page.isVisible('#given'), type === 'text/html'); assert.equal(await page.locator('#stranger, body.o-dropping').count(), 0)
        }
        await toOpen(page); await send('drop', 'text/html', `<img src="${origin}/evil.png">`, 'footer'); await says(page, '#progress', /the address of the picture, and not the picture itself/); assert.ok(!v.sent.some(x => x.includes('evil.png'))); await quiet(v, 'tulip-ladder', text)
    })
    test('one for a person stays on /open/, and so do one that ended and one that is damaged: no note is ever made', async () => {
        const v = await owner(), { page } = v; await watch(v); await openText(page, await sealed('person')); await read(page); await openText(page, await sealed('open', { endsAt: new Date(1e12), now: 1e12 - 1 })); await says(page, '#progress', /This secret ended on 2001/); await openText(page, (await sealed('open')).slice(0, -5)); await says(page, '#progress', /damaged or incomplete/)
        assert.equal(new URL(page.url()).pathname, '/open/'); assert.equal(notes(v), 0)
    })
    test('a browser that refuses to keep a note: /open/ opens it itself, as before', async () => {
        const v = await visitor(), { page } = v; await v.context.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('no', 'SecurityError') } }))
        for (const opens of ['open', 'passphrase']) { await openText(page, await sealed(opens)); await read(page, opens === 'passphrase' && WORDS); assert.equal(new URL(page.url()).pathname, '/open/') }
        await go(page, '/secret/'); await on(page, 'open'); assert.deepEqual(v.faults, [])
    })
    test('a note that /secret/ never read goes at the next visit to /open/, and a note that is not ours opens nothing', async () => {
        const v = await visitor(), { page } = v; await v.context.route('**/secret/', r => r.fulfill({ status: 204 })); const left = page.waitForResponse('**/secret/', { timeout: WAIT }); await openText(page, await sealed('open')); await page.waitForFunction(() => sessionStorage.length === 1, null, { timeout: WAIT }); await left; await go(page, '/404.html'); assert.equal(await page.evaluate(() => sessionStorage.length), 1, 'it was left behind')          // 204: the browser stays where it is. A refused page puts its own empty page there a little later, over the next one. And the page has to be done with leaving before the test goes on: when the two cross, Playwright waits for ever (8 of 50, 1 January 2027)
        await toOpen(page); assert.equal(await page.evaluate(() => sessionStorage.length), 0); await v.context.unroute('**/secret/')
        for (const note of ['x', '{"sealed":5,"noun":"text"}', '{"sealed":"s.AAAAAAAAAAAAAAAAAAAAAAAAAAAAA","noun":"<b>"}', '{"sealed":"s.AAAAAAAAAAAAAAAAAAAAAAAAAAAAA","noun":"text"}', 'null']) { await go(page, '/404.html'); await page.evaluate(n => sessionStorage.setItem('send.sgit.ai.pass-on', n), note); await go(page, '/secret/'); await on(page, 'open'); assert.equal(await page.evaluate(() => sessionStorage.length), 0, note) }      // the fourth has no time: a note counts for a minute only (#385)
        await go(page, '/404.html'); await page.evaluate(() => sessionStorage.setItem('send.sgit.ai.pass-on', JSON.stringify({ sealed: 's.AAAAAAAAAAAAAAAAAAAAAAAAAAAAA', noun: 'text', at: Date.now() }))); await go(page, '/secret/'); await on(page, 'paste'); assert.match(await page.innerText('#paste-damaged'), /Nothing was opened/)
    })
})

describe('looks', { concurrency: 2, skip: skip('looks') }, () => {
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 1280]) test(`${colorScheme}, ${width} px: the three results, the two pages that open and the text, normal and double text, axe clean`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), { page } = v, shot = async n => {
            await look(page, `picture-${n}-${width}-${colorScheme}`)
            for (const [size, font] of [['200%', ''], ['', '"DejaVu Sans"'], ['200%', '"DejaVu Sans"']]) { await page.evaluate(([s, f]) => { document.documentElement.style.fontSize = s; document.body.style.fontFamily = f }, [size, font]); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} ${size} ${font}`) }
            await page.evaluate(() => { document.documentElement.style.fontSize = ''; document.body.style.fontFamily = '' })
        }
        for (const opens of ALL) { await toSend(page); await fill(page, opens); if (opens === 'person') await shot('form'); await lockedText(page); await shot('result-' + opens); if (opens === 'open') { await page.click('#drawings summary'); await page.waitForSelector('#drawings [name=mood]'); await shot('drawings');  await page.click('.as-text summary'); await shot('text') } }
        await toSend(page); await asSecret(page); await page.fill('#secret-text', 'w'.repeat(1600)); await shot('too-long')
        await toOpen(page); await shot('open'); for (const opens of ALL) { await openText(page, await sealed(opens)); if (opens === 'person') await page.waitForSelector('#no-key', { timeout: WAIT }); else await on(page, opens === 'open' ? 'read' : 'ask'); await shot('open-' + opens) }
        await go(page, '/secret/share/'); await on(page, 'make'); await page.fill('#secret', TEXT); await oldLock(page, false); await ready(page); await page.click('#block-box summary'); await shot('secret-text'); assert.deepEqual(v.faults, [])
    })
})
