/* test_take.mjs: /take/, a film that a tool gives to Send (Issues__Send #858, #866). The tool is a stand-in at its own address, answered here; nothing goes out. Every name is made up.
 *
 *   node --test tests/test_take.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pretend } from './pretend-google.mjs'
import { parts } from './stop.mjs'
import { start, end, visitor, origin, look, WWW } from './browser.mjs'
import path from 'node:path'

const TOOL = 'https://video-recorder.tool.sovereignweb.site', T = { timeout: 15000 }
const cleanup = []
before(start); after(async () => { for (const f of cleanup) f(); await end() })

/** The tool: opens /take/ in a press and answers each new load once, as app/send-it.js of the recorder does. window.film is what it gives; heard: every word that came back. */
const PAGE = () => `<!doctype html><title>tool</title><button id="go">Send it</button><script>
window.heard=[];window.ready=[];let last;
document.querySelector('#go').onclick=()=>{window.w=window.open('${origin}/take/','_blank')};
addEventListener('message',e=>{if(e.source!==window.w||e.origin!=='${origin}')return;ready.push(e.data);if(e.data?.is!=='ready'||e.data.v!==1||e.data.load===last)return;last=e.data.load;const c=new MessageChannel();window.port=c.port1;c.port1.onmessage=m=>heard.push(m.data);window.w.postMessage({is:'file',v:1,file:window.film,...window.more},'${origin}',[c.port2])})</script>`
const MP4 = [0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], WEBM = [0x1A, 0x45, 0xDF, 0xA3]
async function tool({ at = TOOL, head = MP4, size = 3000, name = 'Made-up trip.mp4', type = 'video/mp4', more = {}, options = {} } = {}) {
    const v = await visitor({ server: false, accept: true, ...options }), { context, page } = v, body = Buffer.concat([Buffer.from(head), randomBytes(Math.min(size, 5000))])
    await context.route(at + '/**', r => r.fulfill({ contentType: 'text/html', body: PAGE() })); await page.goto(at + '/')
    await page.evaluate(([b64, size, name, type, more]) => { const b = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); window.more = more; window.film = new File(size > b.length ? [b, new Uint8Array(size - b.length)] : [b], name, { type }) }, [body.toString('base64'), size, name, type, more])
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
    test('through the own Google Drive: the film goes there encrypted after one sign-in, and then the tool hears sent', async () => {
        const g = await pretend({}, { origin, cleanup }), t = await tool(); await t.v.context.addInitScript(([s, at]) => { if (location.origin === at) localStorage.setItem('send.sgit.ai.google-test', s) }, [JSON.stringify(g.settings), origin])
        const w = await t.open(); await inBox(w); await w.click('label:has(input[name=via][value=google])'); const [p] = await Promise.all([w.waitForEvent('popup'), w.click('#go')]); await p.waitForSelector('#yes'); assert.equal((await t.heard()).length, 1); await p.click('#yes')
        await t.until(2); assert.deepEqual((await t.heard())[1], { is: 'sent' }); assert.equal(g.files.size, 1); const [f] = g.files.values(); assert.ok(!Buffer.from(f.data).includes(t.body.subarray(20, 60)), 'encrypted'); await w.waitForSelector('#take-back-to'); assert.deepEqual(t.v.faults, []); await t.v.context.close()
    })
    test('too large, not a film, not a file: said on both sides, and nothing is in the box', async () => {
        for (const [o, why, words] of [[{ size: 100 * 1024 * 1024 + 1 }, 'large', /Send takes up to 100/], [{ head: [0x4d, 0x5a, 0x90, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, 'stopped', /not a film that Send knows/], [{ more: { file: 'https://example.com/a.mp4' } }, 'stopped', /is not a film/]]) {
            const t = await tool(o), w = await t.open(); await says(w, words); await t.until(1); assert.deepEqual(await t.heard(), [{ is: 'not-sent', why }]); assert.ok(await w.isHidden('#send-form')); assert.equal(await chosen(w), undefined); await t.v.context.close()
        }
    })
    test('nobody else: a site that is not on the list hears nothing and gets nothing in; another window is not the opener; a second film is not taken; the name of the tool never comes from the message', async () => {
        const bad = await tool({ at: 'https://video-recorder.tool.sovereignweb.site.example.com' }), b = await bad.open(); await b.waitForLoadState(); await b.waitForTimeout(700); assert.deepEqual(await bad.page.evaluate(() => window.ready), [], 'it hears nothing')
        await bad.page.evaluate(o => window.w.postMessage({ is: 'file', v: 1, file: window.film }, o, [new MessageChannel().port2]), origin); await b.waitForTimeout(300); assert.ok(await b.isHidden('#send-form')); assert.match(await b.innerText('#take-says'), /Waiting/); await bad.v.context.close()
        const t = await tool({ more: { from: 'Your bank' } }), w = await t.open(); await inBox(w); assert.doesNotMatch(await w.innerText('body'), /Your bank/)
        await t.page.evaluate(o => window.w.postMessage({ is: 'file', v: 1, file: new File([window.film], 'second.mp4') }, o, [new MessageChannel().port2]), origin); await w.waitForTimeout(300); assert.equal((await chosen(w)).name, 'Made-up trip.mp4')
        const frame = await tool(), x = await frame.v.context.newPage(); await x.goto(origin + '/take/'); await says(x, /takes a film from one of our tools/); await x.evaluate(() => window.postMessage({ is: 'file', v: 1, file: new File(['x'], 'x.mp4') }, '*', [new MessageChannel().port2])); await x.waitForTimeout(200); assert.ok(await x.isHidden('#send-form')); assert.equal(await x.getAttribute('#take li a', 'href'), TOOL + '/'); await look(x, 'take-alone')
        await t.v.context.close(); await frame.v.context.close()
    })
    test('the list is short: one site each, https, and no address that many sites share', async () => {
        const code = await readFile(path.join(WWW, '..', 'website/assets/app/take.js'), 'utf8'), all = [.../const TOOLS = \{([^}]*)\}/.exec(code)[1].matchAll(/'(https?:[^']*)':/g)].map(m => m[1]); assert.deepEqual(all, [TOOL])
    })
})
