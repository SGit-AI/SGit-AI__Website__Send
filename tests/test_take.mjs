/* test_take.mjs: /take/, a film, a picture, a sound or a text that a tool gives to Send (Issues__Send #858, #866, #1123). The tool is a stand-in at its own address, answered here; nothing goes out. Every name is made up.
 *
 *   node --test tests/test_take.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pretend } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor, origin, look, WWW, countSteps } from './browser.mjs'
import path from 'node:path'

const TOOL = 'https://video-recorder.tool.sovereignweb.site', MAKER = 'https://openrouter.platform.sovereignweb.site', T = { timeout: 15000 }
const cleanup = []
before(start); after(async () => { for (const f of cleanup) f(); await end() })

/** The tool: opens /take/ in a press and answers each new load once, as app/send-it.js of the recorder does. window.film is what it gives; heard: every word that came back. */
const PAGE = () => `<!doctype html><title>tool</title><button id="go">Send it</button><script>
window.heard=[];window.ready=[];let last;
document.querySelector('#go').onclick=()=>{window.w=window.open('${origin}/take/','_blank')};
addEventListener('message',e=>{if(e.source!==window.w||e.origin!=='${origin}')return;ready.push(e.data);if(e.data?.is!=='ready'||e.data.v!==1||e.data.load===last)return;last=e.data.load;const c=new MessageChannel();window.port=c.port1;c.port1.onmessage=m=>heard.push(m.data);window.w.postMessage({is:'file',v:1,file:window.film,...window.more},'${origin}',[c.port2])})</script>`
const { sniff, cleanText, nameFor, know, MOST } = await import(path.join(WWW, '..', 'website/assets/app/take-kinds.mjs'))
const MP4 = [0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], WEBM = [0x1A, 0x45, 0xDF, 0xA3]
async function tool({ at = TOOL, head = MP4, size = 3000, name = 'Made-up trip.mp4', type = 'video/mp4', more = {}, options = {}, body: whole = null } = {}) {
    const v = await visitor({ server: false, accept: true, ...options }), { context, page } = v, body = whole ? Buffer.from(whole) : Buffer.concat([Buffer.from(head), randomBytes(Math.min(size, 5000))])
    await context.route(at + '/**', r => r.fulfill({ contentType: 'text/html', body: PAGE() })); await page.goto(at + '/')
    await page.evaluate(([b64, size, name, type, more, exact]) => { window.exact = exact; const b = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); window.more = more; window.film = new File(size > b.length && !window.exact ? [b, new Uint8Array(size - b.length)] : [b], name, { type }) }, [body.toString('base64'), size, name, type, more, !!whole])
    const open = async () => { const [w] = await Promise.all([page.waitForEvent('popup'), page.click('#go')]); return w }
    return { v, page, body, open, heard: () => page.evaluate(() => window.heard), until: n => page.waitForFunction(n => window.heard.length >= n, n, T) }
}
const says = (w, words) => w.waitForFunction(x => new RegExp(x).test(document.querySelector('#take-says')?.textContent), words.source, T)
const inBox = async w => { await says(w, /From: Video Recorder/); await w.waitForSelector('#send-form[data-stage="file"]', T) }
const chosen = w => w.evaluate(async () => { const f = document.querySelector('#file').files[0]; return f && { name: f.name, type: f.type, bytes: [...new Uint8Array(await f.arrayBuffer())] } })

/** Presses what closes its own window. The window can be gone before the press has ended for the test: that is no fault, any other is. */
const closes = (w, button) => Promise.all([w.waitForEvent('close'), w.click(button).catch(e => { if (!/has been closed/.test(e.message)) throw e })])
describe('take: a film that a tool gives to Send', { concurrency: 4, skip: parts('all').skip('all') }, () => {
    test('the film arrives byte for byte with a clean name, the page says where it came from, nothing is sent before the press; then the tool hears sent, and no more', async () => {
        const t = await tool({ name: '<b>Trip</b>/../é 1.exe' }), w = await t.open(); await inBox(w); await t.until(1); assert.deepEqual(await t.heard(), [{ is: 'taken' }])
        const got = await chosen(w); assert.equal(got.name, 'b Trip b é 1.mp4'.replace('é', 'é')); assert.equal(got.type, 'video/mp4'); assert.ok(Buffer.from(got.bytes).equals(t.body)); assert.equal(await w.evaluate(() => document.querySelector('input[name=who]:checked').value), 'open', 'nobody is chosen in advance')
        await look(w, 'take-film'); await w.click('label:has(input[name=via][value=picture])'); assert.deepEqual((await t.heard()).length, 1, 'not sent yet')
        await w.click('#go'); await w.waitForSelector('#result:not(.hidden)', T); await w.waitForTimeout(400); assert.deepEqual(await t.heard(), [{ is: 'taken' }], 'the picture is only on this page yet: not sent'); assert.equal(await w.locator('#take-back-to').count(), 0)
        await Promise.all([w.waitForEvent('download'), w.click('#give-save')]); await t.until(2); assert.deepEqual(await t.heard(), [{ is: 'taken' }, { is: 'sent' }]); await says(w, /It knows that this was sent, and nothing more/); await look(w, 'take-sent')
        assert.ok((await t.page.evaluate(() => window.ready)).every(m => JSON.stringify(Object.keys(m)) === '["is","v","load"]' && /^[0-9a-f]{32}$/.test(m.load)))
        await closes(w, '#take-back-to'); assert.deepEqual(t.v.faults, []); await t.v.context.close()
    })
    test('a recording is counted when it comes and when it is handed over, each once, with nothing of it; loaded again it is the same one; what another tool gives is none (#1108)', async () => {
        const mine = async w => (await w.evaluate(() => (window.__steps ?? []).map(s => s.join(':')))).filter(s => /^record-something/.test(s)), until = (w, step) => w.waitForFunction(s => window.__steps?.some(x => x[0] === s), step, T), more = { options: { token: true } }
        const t = await tool(more); await countSteps(t.v.context); const w = await t.open(); await inBox(w); await until(w, 'record-something.arrived'); await w.click('label:has(input[name=via][value=picture])'); await w.click('#go'); await w.waitForSelector('#result:not(.hidden)', T); await w.waitForTimeout(400); assert.deepEqual(await mine(w), ['record-something.arrived'], 'the picture is only on this page yet')
        await Promise.all([w.waitForEvent('download'), w.click('#give-save')]); await until(w, 'record-something.hand-over'); assert.deepEqual(await mine(w), ['record-something.arrived', 'record-something.hand-over']); const all = await w.evaluate(() => JSON.stringify(window.__steps)); assert.ok(!/trip|made-up|mp4/i.test(all)); assert.deepEqual(t.v.faults, []); await t.v.context.close()
        const o = await tool(more); await countSteps(o.v.context); const x = await o.open(); await inBox(x); await until(x, 'record-something.arrived'); await x.reload(); await inBox(x); await o.until(2); await x.waitForTimeout(1000); assert.deepEqual(await mine(x), [], 'the same recording once more')
        await x.click('label:has(input[name=via][value=picture])'); await x.click('#go'); await x.click('#give-save'); await until(x, 'record-something.hand-over'); assert.deepEqual(await mine(x), ['record-something.hand-over']); await o.v.context.close()
        const p = await tool({ ...more, at: MAKER, name: 'a.txt', type: 'text/plain', body: 'made up' }); await countSteps(p.v.context); const y = await p.open(); await says(y, /From: Make with OpenRouter/); await until(y, 'file.chosen'); await y.waitForTimeout(500); assert.deepEqual(await mine(y), []); await p.v.context.close()
    })
    test('"Do not send it": the tool hears not sent, and the window closes', async () => {
        const t = await tool({ head: WEBM, name: '', type: 'audio/webm' }), w = await t.open(); await inBox(w); const got = await chosen(w); assert.deepEqual([got.name, got.type], ['film.webm', 'audio/webm'])
        await closes(w, '#take-stop'); await t.until(2); assert.deepEqual((await t.heard())[1], { is: 'not-sent', why: 'stopped' }); await t.v.context.close()
    })
    test('who sends it stands there before the press; Change loads the page as the other persona, and the film comes once more', async () => {
        const t = await tool(), p = await t.v.context.newPage(); for (let i = 0; i < 2; i++) { await p.goto(origin + '/login/' + (i ? '?new' : '')); await p.click('#start'); await p.waitForSelector('#mine', T) }
        const name = await p.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts')).map(a => a.name)), w = await t.open(); await inBox(w); assert.equal(await w.innerText('#take-as b'), name[1])
        await w.click('#take-change'); await look(w, 'take-change'); await Promise.all([w.waitForEvent('load'), w.click('#take-others button')]); await inBox(w); assert.equal(await w.innerText('#take-as b'), name[0]); assert.ok(Buffer.from((await chosen(w)).bytes).equals(t.body))
        await t.until(2); assert.deepEqual(await t.heard(), [{ is: 'taken' }, { is: 'taken' }]); await w.click('label:has(input[name=via][value=picture])'); await w.click('#go'); await w.click('#give-save'); await t.until(3); assert.deepEqual((await t.heard())[2], { is: 'sent' }, 'over the newest port'); assert.deepEqual(t.v.faults, []); await t.v.context.close()
    })
    test('through the server the film is kept there, so it is sent at that moment; another file that is sent from here does not count as the film', async () => {
        const t = await tool({ options: { server: true, token: true } }), w = await t.open(); await inBox(w); await w.click('label:has(input[name=via][value=transfer])'); await w.click('#go'); await t.until(2); assert.deepEqual((await t.heard())[1], { is: 'sent' }); await w.waitForSelector('#take-back-to'); await t.v.context.close()
        const o = await tool(), x = await o.open(); await inBox(x); await x.setInputFiles('#file', { name: 'other.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up') }); await x.waitForFunction(() => /other\.txt/.test(document.querySelector('#picked').textContent)); await x.click('label:has(input[name=via][value=picture])'); await x.click('#go'); await x.click('#give-save'); await x.waitForTimeout(400); assert.deepEqual(await o.heard(), [{ is: 'taken' }]); await o.v.context.close()
    })
    test('another file in the box, or none: the page no longer says that it came from the tool, and says that the tool still has its own (#1123); a file that is chosen after the sending changes nothing', async () => {
        const t = await tool(), w = await t.open(), gone = /What came from Video Recorder is no longer in the box\. It is still in the tool\./; await inBox(w); const put = name => w.setInputFiles('#file', { name, mimeType: 'text/plain', buffer: Buffer.from('made-up') })
        await put('other.txt'); await says(w, gone); assert.match(await w.innerText('#picked'), /other\.txt/); assert.ok(!/From:/.test(await w.innerText('#take-says'))); await look(w, 'take-another'); await w.click('#start-again'); await says(w, gone); assert.deepEqual(await t.heard(), [{ is: 'taken' }], 'the tool is told nothing about it'); assert.deepEqual(t.v.faults, []); await t.v.context.close()
        const o = await tool({ options: { server: true, token: true } }), x = await o.open(); await inBox(x); await x.click('label:has(input[name=via][value=transfer])'); await x.click('#go'); await o.until(2); await says(x, /It knows that this was sent/); await x.evaluate(() => document.dispatchEvent(new CustomEvent('send-box', { detail: null }))); await says(x, /It knows that this was sent/); await o.v.context.close()
        const p = await tool({ options: { locale: 'pt-PT' } }), y = await p.open(); await says(y, /De: Video Recorder/); await y.setInputFiles('#file', { name: 'outro.txt', mimeType: 'text/plain', buffer: Buffer.from('made-up') }); await says(y, /O que veio de Video Recorder já não está na caixa/); await p.v.context.close()
    })
    test('through the own Google Drive: the film goes there encrypted after one sign-in, and then the tool hears sent', async () => {
        const g = await pretend({}, { origin, cleanup }), t = await tool(); await t.v.context.addInitScript(([s, at]) => { if (location.origin === at) localStorage.setItem('send.sgit.ai.google-test', s) }, [JSON.stringify(g.settings), origin])
        const w = await t.open(); await inBox(w); await w.click('label:has(input[name=via][value=google])'); const [p] = await Promise.all([w.waitForEvent('popup'), w.click('#go')]); await p.waitForSelector('#yes'); assert.equal((await t.heard()).length, 1); await p.click('#yes')
        await t.until(2); assert.deepEqual((await t.heard())[1], { is: 'sent' }); assert.equal(g.files.size, 1); const [f] = g.files.values(); assert.ok(!Buffer.from(f.data).includes(t.body.subarray(20, 60)), 'encrypted'); await w.waitForSelector('#take-back-to'); assert.deepEqual(t.v.faults, []); await t.v.context.close()
    })
    test('too large, not a film, not a file: said on both sides, and nothing is in the box', async () => {
        for (const [o, why, words] of [[{ size: 100 * 1024 * 1024 + 1 }, 'large', /Send takes up to 100/], [{ head: [0x4d, 0x5a, 0x90, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, 'stopped', /not something that this tool can give/], [{ more: { file: 'https://example.com/a.mp4' } }, 'stopped', /is not a file/]]) {
            const t = await tool(o), w = await t.open(); await says(w, words); await t.until(1); assert.deepEqual(await t.heard(), [{ is: 'not-sent', why }]); assert.ok(await w.isHidden('#send-form')); assert.equal(await chosen(w), undefined); await t.v.context.close()
        }
    })
    const text = 'Dear Ada,\n\n<b>made up</b> <script>window.ran = 1</script> é\n', from = async (w, words = /From: Make with OpenRouter/) => { await says(w, words); await w.waitForSelector('#send-form[data-stage="file"]', T) }
    /** A PNG of one dot, with a line of text in it as some makers leave one. */
    const PNG = async page => Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40); const b = new Uint8Array(await (await new Promise(ok => c.toBlob(ok))).arrayBuffer()), table = [...Array(256)].map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0 }), say = new TextEncoder().encode('tEXtSoftware\0Made-up model'), crc = ~say.reduce((x, y) => table[(x ^ y) & 255] ^ x >>> 8, -1) >>> 0, four = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255]; return [...b.slice(0, 33), ...four(say.length - 4), ...say, ...four(crc), ...b.slice(33)] }))
    test('a picture, a sound and a text from the other tool: each comes byte for byte, by what it is; the text is a .txt with no name from the tool, and nothing of it runs; the tool hears taken and sent', async () => {
        const p = await visitor(), png = await PNG(p.page); await p.context.close()
        const mp3 = Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]), randomBytes(3000)])
        for (const [body, type, name, want, kind, shot] of [[png, 'image/png', 'A made-up hill.webp', 'A made-up hill.png', 'image/png', 'take-picture'], [mp3, 'audio/mpeg', '', 'sound.mp3', 'audio/mpeg', 'take-sound'], [Buffer.from(text), 'text/plain;charset=utf-8', 'Dear Ada.html', 'text.txt', 'text/plain', 'take-text']]) {
            const t = await tool({ at: MAKER, body, type, name }), w = await t.open(); await from(w); await t.until(1); assert.deepEqual(await t.heard(), [{ is: 'taken' }]); await w.waitForTimeout(500)
            const got = await chosen(w); assert.deepEqual([got.name, got.type], [want, kind]); assert.ok(Buffer.from(got.bytes).equals(body), want + ' byte for byte'); assert.equal(await w.evaluate(() => window.ran), undefined); await look(w, shot)
            await w.click('label:has(input[name=via][value=picture])'); await w.click('#go'); await w.waitForSelector('#result:not(.hidden)', T); await Promise.all([w.waitForEvent('download'), w.click('#give-save')]); await t.until(2); assert.deepEqual((await t.heard())[1], { is: 'sent' }, want); assert.deepEqual(t.v.faults, []); await t.v.context.close()
        }
    })
    test('each tool gives only its own kinds, and a kind over its limit is refused: said on both sides, and nothing is in the box', async () => {
        const png = [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10], svg = '<svg xmlns="http://www.w3.org/2000/svg"/>'
        for (const [o, why, words] of [[{ head: png, type: 'image/png' }, 'stopped', /not something that this tool can give/], [{ at: MAKER }, 'stopped', /not something that this tool can give/], [{ at: MAKER, body: svg, type: 'image/svg+xml', name: 'a.svg' }, 'stopped', /not something/], [{ at: MAKER, body: '<!doctype html><p>made up', type: 'text/html', name: 'a.png' }, 'stopped', /not something/],
            [{ at: MAKER, head: png, type: 'image/png', size: 30 * 1024 * 1024 + 1 }, 'large', /takes up to 30/], [{ at: MAKER, body: 'a'.repeat(1024 * 1024 + 1), type: 'text/plain' }, 'large', /takes up to 1/]]) {
            const t = await tool(o), w = await t.open(); await says(w, words); await t.until(1); assert.deepEqual(await t.heard(), [{ is: 'not-sent', why }]); assert.ok(await w.isHidden('#send-form')); assert.equal(await chosen(w), undefined); await t.v.context.close()
        }
    })
    test('what it is, by its bytes: phone pictures are no film, an unknown brand is refused, a text with control characters or damaged letters is none', async () => {
        const b = (...x) => Uint8Array.from(x.flatMap(y => typeof y === 'string' ? [...y].map(c => c.charCodeAt(0)) : y)), box = brand => b(0, 0, 0, 24, 'ftyp', brand), what = x => sniff(x)?.end ?? null
        for (const brand of ['isom', 'iso5', 'mp42', 'avc1', 'M4V ', 'qt  ']) assert.equal(what(box(brand)), 'mp4', brand); assert.equal(what(box('M4A ')), 'm4a'); for (const brand of ['heic', 'heix', 'mif1', 'msf1', 'avif', 'avis', 'crx ', 'abcd']) assert.equal(what(box(brand)), null, brand)
        assert.equal(what(b('RIFF', 0, 0, 0, 0, 'WEBP')), 'webp'); assert.equal(what(b('RIFF', 0, 0, 0, 0, 'WAVE')), 'wav'); assert.equal(what(b('RIFF', 0, 0, 0, 0, 'AVI ')), null); assert.equal(what(b('OggS', 0)), 'ogg'); assert.equal(what(b(0xff, 0xfb, 0x90, 0)), 'mp3'); assert.equal(what(b(0xff, 0xd8, 0xff, 0xe0)), 'jpg'); assert.equal(what(b('GIF89a')), null); assert.equal(what(b()), null)
        assert.ok(cleanText(Buffer.from(text))); for (const bad of [b('a', 0, 'b'), b('a', 0x1b, '[31m'), b(0xc3, 0x28), b(0xc2, 0x85)]) assert.ok(!cleanText(bad)); assert.equal(await know(new Blob([b('a', 0)], { type: 'text/plain' }), ['text']), null); assert.equal(await know(new Blob(['made up'], { type: 'image/png' }), ['text', 'picture']), null, 'said to be a picture, and is none'); assert.equal((await know(new Blob(['made up']), ['text'])).most, MOST.text)
        assert.equal(nameFor('../<i>Ada</i>.exe', { what: 'picture', end: 'png' }), 'i Ada i.png'); assert.equal(nameFor('Dear Ada', { what: 'text', end: 'txt' }), 'text.txt')
    })
    test('in Portuguese: the page speaks it when something came and when it was refused, and the switch at the top works (it did nothing until v0.2.77)', async () => {
        const t = await tool({ at: MAKER, body: text, type: 'text/plain', options: { viewport: { width: 390, height: 844 } } }), w = await t.open(); await from(w); await Promise.all([w.waitForEvent('load'), w.locator('a[href="?lang=pt"]:visible').first().click()]); await from(w, /De: Make with OpenRouter\. Também continua lá/); assert.equal(await w.innerText('h1'), JSON.parse(await readFile(path.join(WWW, '..', 'website/lang/pt/take.json'), 'utf8'))['Send what a tool made']); assert.equal(await w.innerText('#take-stop'), 'Não enviar'); await look(w, 'take-pt'); assert.deepEqual(t.v.faults, []); await t.v.context.close()
        const o = await tool({ at: MAKER, options: { locale: 'pt-PT', viewport: { width: 390, height: 844 }, colorScheme: 'dark' } }), x = await o.open(); await says(x, /não é algo que esta ferramenta possa dar ao Send/); await look(x, 'take-pt-no'); await o.v.context.close()
        const { pages, whole } = JSON.parse(await readFile(path.join(WWW, '..', 'website/lang/pages.json'), 'utf8')); for (const at of Object.keys(pages).filter(u => !whole.includes(u))) { const page = await readFile(path.join(WWW, at, 'index.html'), 'utf8'); assert.ok(/<a [^>]*data-lang lang="pt"/.test(page), at + ' can change its language') }
    })
    test('nobody else: a site that is not on the list hears nothing and gets nothing in; another window is not the opener; a second film is not taken; the name of the tool never comes from the message', async () => {
        const bad = await tool({ at: 'https://video-recorder.tool.sovereignweb.site.example.com' }), b = await bad.open(); await b.waitForLoadState(); await b.waitForTimeout(700); assert.deepEqual(await bad.page.evaluate(() => window.ready), [], 'it hears nothing')
        await bad.page.evaluate(o => window.w.postMessage({ is: 'file', v: 1, file: window.film }, o, [new MessageChannel().port2]), origin); await b.waitForTimeout(300); assert.ok(await b.isHidden('#send-form')); assert.match(await b.innerText('#take-says'), /Waiting/); await bad.v.context.close()
        const t = await tool({ more: { from: 'Your bank' } }), w = await t.open(); await inBox(w); assert.doesNotMatch(await w.innerText('body'), /Your bank/)
        await t.page.evaluate(o => window.w.postMessage({ is: 'file', v: 1, file: new File([window.film], 'second.mp4') }, o, [new MessageChannel().port2]), origin); await w.waitForTimeout(300); assert.equal((await chosen(w)).name, 'Made-up trip.mp4')
        const frame = await tool(), x = await frame.v.context.newPage(); await x.goto(origin + '/take/'); await says(x, /takes what you made with one of our tools/); await x.evaluate(() => window.postMessage({ is: 'file', v: 1, file: new File(['x'], 'x.mp4') }, '*', [new MessageChannel().port2])); await x.waitForTimeout(200); assert.ok(await x.isHidden('#send-form')); assert.equal(await x.getAttribute('#take li a', 'href'), TOOL + '/'); await look(x, 'take-alone')
        await t.v.context.close(); await frame.v.context.close()
    })
    test('the list is short: one site each, https, and no address that many sites share', async () => {
        const code = await readFile(path.join(WWW, '..', 'website/assets/app/take.js'), 'utf8'), all = [.../const TOOLS = \{([^}]*)\}/.exec(code)[1].matchAll(/'(https?:[^']*)':/g)].map(m => m[1]); assert.deepEqual(all, [TOOL, MAKER])
    })
})
