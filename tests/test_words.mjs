/* test_words.mjs (Issues__Send #844): words and files in one zip, for one person (words.mjs), with cl-1.security.semgrep's rules and the zips that it asked for.
 *
 *   node --test tests/test_words.mjs
 *
 * Every zip is made here, by hand or by our own writer, with made-up words. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { crc32, deflateRawSync } from 'node:zlib'
import { start, end, visitor, go, WAIT, toSend, saved, give, picture, noFault, look } from './browser.mjs'

const NAME = 'send-message-v1.txt', MOST = 16384
/** A zip by hand, as test_viewers.mjs makes them: each file may lie about its name (inside), its size, its packing or its check. */
function zip(files) {
    const parts = [], list = []; let at = 0
    for (const { name, data = '', deflate = false, raw, flags = 0x800, method = deflate ? 8 : 0, crc, size, inside } of files) {
        const plain = Buffer.from(data), packed = raw ?? (deflate ? deflateRawSync(plain) : plain), title = Buffer.from(name), here = Buffer.from(inside ?? name), hd = Buffer.alloc(30), c = Buffer.alloc(46), check = crc ?? crc32(plain), full = size ?? plain.length
        hd.writeUInt32LE(0x04034b50, 0); hd.writeUInt16LE(20, 4); hd.writeUInt16LE(flags, 6); hd.writeUInt16LE(method, 8); hd.writeUInt32LE(check, 14); hd.writeUInt32LE(packed.length, 18); hd.writeUInt32LE(full, 22); hd.writeUInt16LE(here.length, 26)
        c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 6); c.writeUInt16LE(flags, 8); c.writeUInt16LE(method, 10); c.writeUInt32LE(check, 16); c.writeUInt32LE(packed.length, 20); c.writeUInt32LE(full, 24); c.writeUInt16LE(title.length, 28); c.writeUInt32LE(at, 42)
        parts.push(hd, here, packed); list.push(c, title); at += 30 + here.length + packed.length
    }
    const dir = Buffer.concat(list), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(dir.length, 12); e.writeUInt32LE(at, 16)
    return Buffer.concat([...parts, dir, e])
}
const photo = { name: 'beach.txt', data: 'a made-up file beside the words' }

/** In a page of the site: the words that words.mjs finds in this zip, or null. */
const wordsOf = (page, bytes) => page.evaluate(async b => {
    const z = await import('/assets/app/zip.js'), w = await import('/assets/app/words.mjs'), bytes = Uint8Array.from(b)
    return w.wordsIn(bytes, z.readZip(bytes).first)
}, [...bytes])
/** What the zip view shows of it: the words box, and the names in the list. */
const viewOf = (page, bytes, forOne) => page.evaluate(async ([b, forOne]) => {
    const { zipLook } = await import('/assets/app/zip-look.js'), { lookAt } = await import('/assets/app/file-look.js'), got = await zipLook(Uint8Array.from(b), 'x.zip', lookAt, { forOne })
    document.body.replaceChildren(got.node ?? ''); const box = document.querySelector('#zip-words-text')
    return { words: box?.textContent ?? null, codes: [...document.querySelectorAll('#zip-words-text .hidden-sign')].map(c => c.textContent), dir: box?.getAttribute('dir') ?? null,
        links: document.querySelectorAll('#zip-words a').length, save: document.querySelector('#zip-words-save')?.textContent ?? null, kind: got.kind,
        listed: [...document.querySelectorAll('.zip-files button strong')].map(s => s.textContent) }
}, [[...bytes], forOne])

describe('words and files in one zip, for one person (#844)', () => {
    let v, page
    before(async () => { await start(); v = await visitor(); page = v.page; await go(page, '/404.html') }, { timeout: WAIT }); after(end)

    test('our writer puts the words first, and the reader finds them; too many bytes are refused before anything is made', async () => {
        const r = await page.evaluate(async () => {
            const z = await import('/assets/app/zip.js'), w = await import('/assets/app/words.mjs'), text = 'Olá Rui,\r\nthe photo of the made-up beach.\tÉ tua.'
            const bytes = new Uint8Array(await (await z.writeZip(w.withWords(text, [{ path: 'beach.jpg', file: new File(['not a real photo'], 'beach.jpg') }]))).arrayBuffer()), list = z.readZip(bytes)
            let refused = null; try { w.withWords('é'.repeat(8193), []) } catch (e) { refused = [e.code, e.over] }
            return { text, got: await w.wordsIn(bytes, list.first), paths: list.files.map(f => f.path), first: list.files[0].first === true, nfc: w.wordsToSend('e\u0301').text, most: [w.MOST_WORDS, w.MESSAGE], refused, fits: !w.wordsToSend('a'.repeat(16384)).why }
        })
        assert.equal(r.got, r.text); assert.deepEqual(r.paths, [NAME, 'beach.jpg']); assert.ok(r.first); assert.equal(r.nfc, '\u00e9', 'NFC, and nothing taken away')
        assert.deepEqual(r.most, [MOST, NAME]); assert.deepEqual(r.refused, ['long', 2]); assert.ok(r.fits, '16384 bytes go')
    })

    test('the zips that security asked for give no words: the name second, another name at the file, 16385 bytes, faulty UTF-8, a bomb that says 16 KB, encrypted, another packing', async () => {
        assert.equal(await wordsOf(page, zip([{ name: NAME, data: 'hello' }, photo])), 'hello', 'the good one, for comparison')
        assert.equal(await wordsOf(page, zip([{ name: NAME, data: 'hello', deflate: true }, photo])), 'hello', 'deflated too')
        const no = {
            second: zip([photo, { name: NAME, data: 'hello' }]),
            otherAtFile: zip([{ name: NAME, data: 'hello', inside: 'send-message-v2.txt' }, photo]),
            tooLong: zip([{ name: NAME, data: 'a'.repeat(MOST + 1) }, photo]),
            utf8: zip([{ name: NAME, data: Buffer.from([0x68, 0xc3, 0x28, 0x69]) }, photo]),
            bomb: zip([{ name: NAME, raw: deflateRawSync(Buffer.alloc(1 << 22)), method: 8, size: MOST, crc: 0 }, photo]),
            encrypted: zip([{ name: NAME, data: 'hello', flags: 0x801 }, photo]),
            method: zip([{ name: NAME, data: 'hello', method: 12 }, photo]),
            folder: zip([{ name: 'x/' + NAME, data: 'hello' }, photo]),
            capital: zip([{ name: 'Send-message-v1.txt', data: 'hello' }, photo]),
            oldName: zip([{ name: 'message.txt', data: 'hello' }, photo]),
        }
        for (const [why, bytes] of Object.entries(no)) assert.equal(await wordsOf(page, bytes), null, why)
    })

    test('the zip view: words only for a zip sealed for a person, as plain text, hidden signs shown, not listed again, and Save the words', async () => {
        const text = 'Hi Rui. Pay \u202eexe.pdf\u202c or visit https://example.invalid/<b>x</b> \u200b'
        const one = await viewOf(page, zip([{ name: NAME, data: text }, photo]), true)
        assert.equal(one.words, 'Hi Rui. Pay U+202Eexe.pdfU+202C or visit https://example.invalid/<b>x</b> U+200B'); assert.deepEqual(one.codes, ['U+202E', 'U+202C', 'U+200B'])
        assert.equal(one.dir, 'auto'); assert.equal(one.links, 0, 'nothing made a link'); assert.equal(one.save, 'Save the words'); assert.deepEqual(one.listed, ['beach.txt'], 'the words are not a file of the list')
        const link = await viewOf(page, zip([{ name: NAME, data: text }, photo]), false)
        assert.equal(link.words, null, 'with a link or a password: no words'); assert.deepEqual(link.listed.sort(), ['beach.txt', NAME].sort(), 'shown as a file')
        const second = await viewOf(page, zip([photo, { name: NAME, data: 'hello' }]), true)
        assert.equal(second.words, null); assert.deepEqual(second.listed.sort(), ['beach.txt', NAME].sort())
        const twice = await viewOf(page, zip([{ name: NAME, data: 'hello' }, { name: NAME, data: 'another' }, photo]), true)
        assert.equal(twice.words, 'hello'); assert.deepEqual(twice.listed.sort(), ['beach.txt', 'send-message-v1 (2).txt'].sort(), 'a second one with the name stays a file')
        const alone = await viewOf(page, zip([{ name: NAME, data: 'only words' }]), true)
        assert.equal(alone.words, 'only words'); assert.deepEqual(alone.listed, [])
        assert.deepEqual(v.faults, [])
    })

    test('a sentence hidden in tag characters, selectors of variation and a first BOM are shown as signs; the name of the words is never a chosen file\'s', async () => {
        const tag = [...'IGNORE THE FILES'].map(c => String.fromCodePoint(0xe0000 + c.codePointAt(0))).join(''), text = `\ufeffHello${tag} Rui\ufe0f\u{e0101}\u2028end`
        const one = await viewOf(page, zip([{ name: NAME, data: text }, photo]), true)
        assert.equal(one.codes.length, 1 + 16 + 2 + 1, 'the BOM, each tag, the two selectors and the line separator'); assert.equal(one.codes[0], 'U+FEFF', 'the BOM is kept, and shown'); assert.equal(one.codes[1], 'U+E0049'); assert.ok(one.codes.includes('U+E0101'))
        assert.ok(!/[\u{e0000}-\u{e007f}]/u.test(one.words), 'no tag stands in what is shown')
        const r = await page.evaluate(async () => {
            const z = await import('/assets/app/zip.js'), w = await import('/assets/app/words.mjs'), file = new File(['my own file'], w.MESSAGE), zipOf = async items => new Uint8Array(await (await z.writeZip(items)).arrayBuffer())
            const alone = await zipOf(w.reserved([{ path: w.MESSAGE, file }, { path: 'x\u200e/../send-message-v1\u200e.txt', file }])), withIt = await zipOf(w.withWords('the words', [{ path: w.MESSAGE, file }]))
            return { alone: z.readZip(alone).files.map(f => f.path), aloneWords: await w.wordsIn(alone, z.readZip(alone).first), withIt: z.readZip(withIt).files.map(f => f.path), withWords: await w.wordsIn(withIt, z.readZip(withIt).first) }
        })
        assert.deepEqual(r.alone, ['send-message-v1 (file).txt', 'x/send-message-v1.txt']); assert.equal(r.aloneWords, null, 'no words: a chosen file of that name is not taken for words')
        assert.deepEqual(r.withIt, [NAME, 'send-message-v1 (file).txt']); assert.equal(r.withWords, 'the words')
    })

    test('the words that came are all there to read: not cut after six lines as in the small tiles of the gallery, larger than the lines around them, and long ones scroll in their box', async () => {
        const text = Array.from({ length: 60 }, (_, i) => `made-up line ${i + 1}`).join('\n'); await viewOf(page, zip([{ name: NAME, data: text }, photo]), true); await page.evaluate(async () => { await (await import('/assets/app/gallery.js')); const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: document.querySelector('#zip-look-css').href.replace('zip-look.css', 'gallery.css') }); await new Promise((ok, no) => { l.onload = ok; l.onerror = no; document.head.append(l) }) })
        const r = await page.evaluate(() => { const b = document.querySelector('#zip-words-text'), c = getComputedStyle(b); b.scrollTop = 1e6; return { display: c.display, scrolls: c.overflowY, moved: b.scrollTop, room: b.scrollHeight - b.clientHeight, high: b.clientHeight, size: parseFloat(c.fontSize), around: parseFloat(getComputedStyle(document.querySelector('#zip-words-who')).fontSize) } })
        assert.equal(r.display, 'block'); assert.equal(r.scrolls, 'auto'); assert.ok(r.room > 100 && Math.abs(r.moved - r.room) < 2 && r.high > 250, JSON.stringify(r)); assert.ok(r.size >= r.around, JSON.stringify(r))
    })

    test('the files beside the words in Portuguese: every word of the list and of its button', async () => {
        const w = await visitor(), p = w.page; await go(p, '/pt/send/'); await p.evaluate(async () => { const box = document.createElement('div'); box.id = 'made-up-box'; document.querySelector('main').append(box); (await import('/assets/app/with-files.js')).start(box, () => {}).add([new File(['x'], 'plano.txt', { type: 'text/plain' })]) })
        await p.waitForFunction(() => /Tirar/.test(document.querySelector('#made-up-box').innerText), null, { timeout: WAIT }); assert.doesNotMatch(await p.innerText('#made-up-box'), /\b(Remove|your|words|these|picture)\b/i); assert.match(await p.getAttribute('#made-up-box .btn', 'aria-label'), /^Tirar plano\.txt$/); assert.deepEqual(w.faults, []); await w.context.close()
    })

    test('the files beside the words: left out, dimmed, for anybody else; over 20 MB without an access key, said, and Make the picture may not be pressed; and that a file does not say who it is from', async () => {
        const w = await visitor(), p = w.page; await go(p, '/send/')
        const r = await p.evaluate(async () => {
            const box = document.createElement('div'); box.id = 'made-up-box'; box.className = 'with-files'; box.append(Object.assign(document.createElement('p'), { className: 'row-actions', textContent: 'made-up Add a file' })); document.querySelector('main').append(box)
            const f = (await import('/assets/app/with-files.js')).start(box, () => {}); f.add([new File(['a made-up plan'], 'plan.txt', { type: 'text/plain' })]); await new Promise(ok => setTimeout(ok, 300))
            const $ = s => document.querySelector(s), seen = s => !$(s).hidden && $(s).offsetParent !== null, at = () => ({ says: seen('#with-files-says'), unsigned: seen('#with-files-unsigned'), note: seen('#with-files-note') ? $('#with-files-note').textContent : null, error: $('#with-files-note').className === 'error', dim: getComputedStyle($('#added-files')).opacity, add: seen('#made-up-box .row-actions') })
            const out = {}
            out.small = { fits: f.show(true, true), ...at() }
            f.add([new File([new Uint8Array(21 * 1024 * 1024)], 'film.mp4', { type: 'video/mp4' })])
            out.big = { fits: f.show(true, true), ...at() }
            out.key = { fits: f.show(true, false), ...at() }
            out.anybody = { fits: f.show(false, true), ...at() }
            return out
        })
        assert.deepEqual(r.small, { fits: true, says: true, unsigned: true, note: null, error: false, dim: '1', add: true })
        assert.equal(await p.textContent('#with-files-unsigned'), 'With a file, they cannot see that it is from you. Tell them in the chat.')
        assert.deepEqual(r.big, { fits: false, says: true, unsigned: true, note: 'Together this is 21.00 MB. One picture holds 20 MB. Take a file out.', error: true, dim: '1', add: true })
        assert.deepEqual(r.key, { fits: true, says: true, unsigned: true, note: null, error: false, dim: '1', add: true }, 'with an access key it goes by a link')
        assert.deepEqual(r.anybody, { fits: true, says: false, unsigned: false, note: 'These files do not go this way: only your words do.', error: false, dim: '0.55', add: false })
        assert.deepEqual(w.faults, []); await w.context.close()
    })

    test('the signs that an emoji is made of stay as they are, narrowly; every other selector, joiner and tag is shown', async () => {
        const codes = async text => (await viewOf(page, zip([{ name: NAME, data: text }, photo]), true)).codes
        assert.deepEqual(await codes('a red heart \u2764\ufe0f and a family \u{1f468}\u200d\u{1f469}\u200d\u{1f467}, a wave \u{1f44b}\u{1f3fd}\u200d\u{1f642}, a key cap 1\ufe0f\u20e3'), [], 'shown as they are')
        assert.deepEqual(await codes('a\ufe0f'), ['U+FE0F']); assert.deepEqual(await codes('\u2764\ufe0f\ufe0f'), ['U+FE0F'], 'a second selector is shown')
        assert.deepEqual(await codes('a\u200db'), ['U+200D']); assert.deepEqual(await codes('\u2764\u{e0101}'), ['U+E0101'])
        assert.deepEqual(await codes('\u{1f3f4}\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'), ['U+E0067', 'U+E0062', 'U+E0065', 'U+E006E', 'U+E0067', 'U+E007F'], 'tags always, even in a flag')
    })

    test('a line along with a file that was chosen first: offered once the person is known, for nobody else, and never needed; the person reads it above the file, one or several; without it the file goes as before', { timeout: 300000 }, async () => {
        const b = await visitor(), max = b.page; await go(max, '/keys/'); await max.click('#make-key'); await max.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); const theirs = await max.textContent('#receive-key')
        const plan = { name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up plan') }, list = { name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('one, two') }, LINE = 'Olá Max, page 1 is the one.\nThe rest can wait.'
        const a = await visitor(), ana = a.page
        const choose = async files => { await toSend(ana); await ana.setInputFiles('#file', files); await ana.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await ana.check('input[name=via][value=picture]'); await ana.evaluate(() => { document.querySelector('#more').open = true }); await ana.check('input[name=who][value=person]') }
        const send = async () => { await ana.click('#go'); await ana.waitForSelector('#file-picture', { timeout: WAIT }); return (await saved(ana, () => ana.click('#give-save'))).body }
        const opened = async png => { await go(max, '/open/'); await max.setInputFiles('#open-picture', picture(png, 'a-file-for-you.png')) }
        await choose([plan]); assert.equal(await ana.locator('#line-text').count(), 0, 'nobody is chosen yet'); await ana.fill('#their-key', theirs); await ana.waitForSelector('#line-text', { timeout: WAIT })
        await ana.fill('#line-text', LINE); await ana.check('input[name=who][value=open]'); assert.ok(await ana.isHidden('#line-text'), 'only for one person'); await ana.check('input[name=who][value=person]'); assert.equal(await ana.inputValue('#line-text'), LINE, 'and it waits'); await noFault(ana, 'a line with a file'); await look(ana, 'line-with-a-file')
        const one = await send(); assert.match(await ana.innerText('#sent-name'), /^Your words and one file are encrypted, and in this picture\./); assert.equal(await ana.locator('#line-text:visible').count(), 0)
        await opened(one); await max.waitForSelector('#zip-words-text', { timeout: WAIT }); assert.equal(await max.textContent('#zip-words-text'), LINE); assert.match(await max.innerText('main'), /plan\.txt/)
        await choose([plan, list]); await ana.fill('#their-key', theirs); await ana.waitForSelector('#line-text', { timeout: WAIT }); assert.equal(await ana.inputValue('#line-text'), '', 'nothing of the one before'); await ana.fill('#line-text', 'Two now.')
        const two = await send(); assert.match(await ana.innerText('#sent-name'), /^Your words and 2 files /); await opened(two); await max.waitForSelector('#zip-words-text', { timeout: WAIT }); assert.equal(await max.textContent('#zip-words-text'), 'Two now.'); assert.match(await max.innerText('main'), /plan\.txt[\s\S]*list\.txt|list\.txt[\s\S]*plan\.txt/)
        await choose([plan]); await ana.fill('#their-key', theirs); await ana.waitForSelector('#line-text', { timeout: WAIT }); await ana.fill('#line-text', '   '); const none = await send(); assert.match(await ana.innerText('#sent-name'), /^plan\.txt is encrypted/)
        await opened(none); await max.waitForSelector('#save-file', { timeout: WAIT }); const back = await saved(max, () => max.click('#save-file')); assert.equal(back.name, 'plan.txt'); assert.equal(String(back.body), 'a made-up plan', 'the file itself, and no zip')
        const c = await visitor({ token: true }), eva = c.page; await toSend(eva); await eva.setInputFiles('#file', plan); await eva.waitForSelector('#go:enabled', { timeout: WAIT }); await eva.evaluate(() => { document.querySelector('#more').open = true }); await eva.check('input[name=who][value=person]'); await eva.fill('#their-key', theirs); await eva.waitForSelector('#line-text', { timeout: WAIT }); await eva.fill('#line-text', 'By the server.')
        await eva.click('#go'); await eva.waitForSelector('#file-card[data-state=ready]', { state: 'attached', timeout: WAIT }); assert.match(await eva.innerText('#sent-name'), /^Your words and one file are encrypted, and on the server\./); assert.doesNotMatch(await eva.innerText('#result'), /words-and-files/); assert.equal(await eva.locator('#line-text:visible').count(), 0, 'not beside Who can open it on the page after')
        await opened((await saved(eva, () => eva.click('#give-save'))).body); await max.waitForSelector('#zip-words-text', { timeout: WAIT }); assert.equal(await max.textContent('#zip-words-text'), 'By the server.', 'the key came in a picture for one person: the words show there too'); assert.doesNotMatch(await max.innerText('main'), /send-message-v1/)
        for (const x of [a, b, c]) { assert.deepEqual(x.faults, []); await x.context.close() }
    })
    test('the whole way: words and two files for one person go as one picture, and the person whose key it is reads the words above the files', { timeout: 200000 }, async () => {
        const b = await visitor(), owner = b.page; await go(owner, '/keys/'); await owner.click('#make-key', { timeout: WAIT }); await owner.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); const theirs = await owner.textContent('#receive-key')
        const a = await visitor(), { page } = a; await toSend(page)
        await page.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true })
        assert.ok(await page.isHidden('#with-files'), 'no files beside the words before a person is chosen')
        await page.check('input[name=who][value=person]'); await page.fill('#their-key', theirs); await page.waitForSelector('#their-print', { timeout: WAIT })
        await page.waitForSelector('#add-file', { timeout: WAIT }); const text = 'Olá! The made-up plan and the list, for you alone.\n' + 'x'.repeat(2000)
        await page.fill('#secret-text', text); await page.setInputFiles('#add-file-input', [{ name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up plan') }, { name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('one, two') }]); await page.waitForSelector('#added-files li:nth-child(2)', { timeout: WAIT })          // the code comes with the first file
        assert.deepEqual(await page.locator('#added-files li span[translate]').allTextContents(), ['plan.txt', 'list.txt']); assert.ok(await page.isVisible('#with-files-says'))
        assert.match(await page.innerText('#secret-count'), /of 16,384 bytes/, 'with files the words may be longer than a picture holds')
        assert.equal(await page.innerText('#go'), 'Make the picture', 'with a file there is one button, and it does not say Copy: a chat would make a photo of it'); assert.ok(await page.isHidden('#live-save')); assert.ok(await page.isHidden('#live-share'))
        assert.ok(await page.isVisible('#with-files-unsigned')); assert.ok(!await page.isDisabled('#go'))
        await page.check('input[name=who][value=open]'); await page.waitForSelector('#with-files-note', { timeout: WAIT }); assert.equal(await page.textContent('#with-files-note'), 'These files do not go this way: only your words do.'); assert.ok(await page.isHidden('#add-file')); assert.ok(await page.isVisible('#added-files'))
        await page.check('input[name=who][value=person]'); await page.waitForSelector('#with-files-note', { state: 'hidden', timeout: WAIT }); assert.ok(await page.isVisible('#add-file')); assert.equal(await page.innerText('#go'), 'Make the picture')
        for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); assert.ok(await page.evaluate(() => [...document.querySelectorAll('#added-files .btn')].every(b => b.getBoundingClientRect().height >= 44)), `${width}: large enough to press`); await noFault(page, `with-files-${width}`); await look(page, `with-files-${width}`) }
        await page.click('#go'); await page.waitForSelector('#give-save', { state: 'attached', timeout: WAIT })
        await page.waitForFunction(() => (JSON.parse(localStorage.getItem('send.sgit.ai.credit') || '{}').list ?? []).length > 0, null, { timeout: WAIT }); await page.waitForTimeout(300)
        assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('send.sgit.ai.credit')).list.map(x => x.kind)), ['file'], 'the words with the files are one thing sent (credit.mjs)')
        assert.equal(await page.innerText('#sent-name'), 'Your words and 2 files are encrypted, and in this picture.'); assert.ok(!(await page.innerText('#result')).includes('words-and-files.zip'), 'no name that the person never gave')
        if (!await page.isVisible('#give-save')) await page.locator('.give-steps li', { has: page.locator('#give-save') }).locator('.step-title').click()
        const pic = (await saved(page, () => page.click('#give-save'))).body
        await go(owner, '/open/'); await owner.waitForLoadState('networkidle'); await give(owner, 'drop', picture(pic, 'for-you.png'), 'main'); await owner.waitForSelector('#zip-words-text', { timeout: WAIT })
        assert.equal(await owner.textContent('#zip-words-text'), text); assert.deepEqual((await owner.locator('.zip-files button strong').allTextContents()).sort(), ['list.txt', 'plan.txt'])
        assert.ok(await owner.isVisible('#signed-by'), 'the line about who it is from stands above, as for the files')
        assert.equal(await owner.getAttribute('#signed-by', 'data-state'), 'none'); assert.equal(await owner.innerText('#signed-by'), 'Encrypted for your key. It is not signed, so it does not prove who sent it.', 'not a contact with a card: the key part is as before, and says so (#882)')
        const w = await visitor(), stranger = w.page; await go(stranger, '/open/'); await stranger.waitForLoadState('networkidle'); await give(stranger, 'drop', picture(pic, 'for-you.png'), 'main'); await stranger.waitForSelector('#no-key', { timeout: WAIT }); assert.equal(await stranger.locator('#zip-words').count(), 0, 'nobody else reads it')
        assert.deepEqual([...a.faults, ...b.faults, ...w.faults], [])
    })

    test('#882: words and files for a contact go signed, inside the seal; the contact reads them under one banner; sealed again for a third person, nothing is shown', { timeout: 400000 }, async () => {
        const home = async p => { await go(p, '/'); await p.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT }) }
        const cardOf = async (p, name) => { await home(p); await p.click('#swap-keys'); await p.waitForSelector('#swap-first-name', { timeout: WAIT }); await p.fill('#swap-first-name', name); await p.click('#swap-make'); await p.waitForSelector('#swap-picture img', { timeout: WAIT }); return (await saved(p, () => p.click('#save-card'))).body }
        const contactsOf = p => p.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); return (await (await import('/assets/app/keystore.js')).contacts.list()).map(c => ({ name: c.name, print: c.fingerprint, card: !!c.card })) })
        const a = await visitor(), b = await visitor(), c = await visitor(), ana = a.page, ben = b.page, carl = c.page
        const anaCard = await cardOf(ana, 'Ana Made-Up'); await cardOf(ben, 'Ben Made-Up')
        await home(ben); await ben.setInputFiles('#file', { name: 'ana.png', mimeType: 'image/png', buffer: anaCard }); await ben.waitForSelector('#swap-answer', { timeout: WAIT }); await ben.click('#swap-answer'); await ben.waitForSelector('#save-answer', { timeout: WAIT })
        const answer = (await saved(ben, () => ben.click('#save-answer'))).body
        await home(ana); await ana.setInputFiles('#file', { name: 'answer.png', mimeType: 'image/png', buffer: answer }); await ana.waitForSelector('#swap-keep', { timeout: WAIT }); await ana.click('#swap-keep')
        let them = []; for (let i = 0; i < 60 && !them.length; i++) { await ana.waitForTimeout(250); them = (await contactsOf(ana)).filter(x => x.card) }
        assert.equal(them.length, 1, 'Ben is a contact of Ana, with his card')
        await toSend(ana); await ana.evaluate(() => { const r = document.querySelector('input[name=what][value=secret]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#more').open = true })
        await ana.check('input[name=who][value=person]'); await ana.selectOption('#contact', them[0].print); await ana.waitForSelector('#add-file', { timeout: WAIT })
        const text = 'Olá Ben, the made-up plan, signed.'; await ana.fill('#secret-text', text)
        await ana.setInputFiles('#add-file-input', [{ name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('a made-up plan') }]); await ana.waitForSelector('#added-files li', { timeout: WAIT })
        await ana.waitForSelector('#with-files-unsigned', { state: 'hidden', timeout: WAIT }); assert.ok(await ana.isVisible('#with-files-says'), 'signed: the line that they cannot see it is from you goes')
        await ana.click('#go'); await ana.waitForSelector('#give-save', { state: 'attached', timeout: WAIT }); assert.equal(await ana.locator('#sent-unsigned').count(), 0)
        if (!await ana.isVisible('#give-save')) await ana.locator('.give-steps li', { has: ana.locator('#give-save') }).locator('.step-title').click()
        const pic = (await saved(ana, () => ana.click('#give-save'))).body
        await go(ben, '/open/'); await ben.waitForLoadState('networkidle'); await give(ben, 'drop', picture(pic, 'for-you.png'), 'main'); await ben.waitForSelector('#zip-words-text', { timeout: WAIT })
        assert.equal(await ben.textContent('#zip-words-text'), text); assert.equal(await ben.getAttribute('#signed-by', 'data-state'), 'named'); assert.equal(await ben.locator('#signed-by').count(), 1, 'one banner')
        assert.match(await ben.innerText('#signed-by'), /^From somebody who calls themselves Ana Made-Up, not compared yet\./)
        assert.ok(await ben.evaluate(() => { const s = document.querySelector('#signed-by'), w = document.querySelector('#zip-words'); return !!(s.compareDocumentPosition(w) & Node.DOCUMENT_POSITION_FOLLOWING) }), 'above the words and the files')
        // Ben seals the same key again, for Carl: the record inside is for Ben's card, so Carl's page shows nothing of it
        await go(carl, '/keys/'); await carl.click('#make-key', { timeout: WAIT }); await carl.waitForSelector('#receive-key', { state: 'attached', timeout: WAIT }); const carlKey = await carl.textContent('#receive-key')
        const again = Buffer.from(await ben.evaluate(async ([png, to]) => {
            const send = await (await import('/assets/app/api.js')).loadApi(), F = await import('/assets/secret/file-picture.mjs'), K = await import('/assets/app/keystore.js'), got = await F.readPicture(Uint8Array.from(png))
            const sealed = send.link.parseKeyPart(got.keyPart).sealedKey, [k] = await K.myKeys.list(), opened = await send.secret.open(send.secret.fromText(sealed), { privateKey: k.privateKey })
            const { publicKey } = await send.keys.readPublicKey(to), keyPart = send.secret.toText(await send.secret.seal({ text: opened.text, template: opened.template, opens: 'person', to: publicKey, endsAt: null }))
            const out = await F.makePicture({ keyPart, payload: got.payload }); return [...(out instanceof Blob ? new Uint8Array(await out.arrayBuffer()) : out)]
        }, [[...pic], carlKey]))
        await go(carl, '/open/'); await carl.waitForLoadState('networkidle'); await give(carl, 'drop', picture(again, 'for-you.png'), 'main')
        await carl.waitForFunction(() => /not shown/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: WAIT })
        assert.equal(await carl.locator('#zip-words').count(), 0, 'nothing of it is shown'); assert.match(await carl.innerText('main'), /meant for somebody else/)
        assert.deepEqual([...a.faults, ...b.faults, ...c.faults].filter(f => !/not shown|meant for somebody else/.test(f)), [])
    })
})
