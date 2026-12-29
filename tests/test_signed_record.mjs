/* test_signed_record.mjs: a picture with a signed record in it (Content Credentials, C2PA: who made it, when, and what happened to it after) arrives with every byte (Issues__Send #854, step 1).
 *
 * A record is one block of the file: APP11 in a JPEG, caBX in a PNG. Send takes the hidden data of a photo off before it encrypts one (#450), and the record is a part of that. So there are two ways, and
 * both are held here: "Send it as it is" gives every byte, and without that press the record is gone, the page says that something came off, and not one dot has changed.
 * What Send does not take for a photo (a zip that one was given, and every file that send.mjs sends) goes with every byte by itself. The records are made up: they have the form of a real one, and no signature.
 *
 *   node --test tests/test_signed_record.mjs   (see browser.mjs for SEND_API) */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, readdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { ROOT, WAIT, origin, start, end, visitor, toSend, choice, saved, picture } from './browser.mjs'

after(end)

const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }, u16 = n => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b }, text = t => Buffer.from(t, 'latin1')
const box = (type, ...inside) => { const all = Buffer.concat(inside); return Buffer.concat([u32(all.length + 8), text(type), all]) }
/** The form of a record: a JUMBF box with the name "c2pa", and in it more than one block of a JPEG can hold, so that it goes over two. */
const RECORD = box('jumb', box('jumd', Buffer.from('6332706100110010800000aa00389b71', 'hex'), Buffer.from([3]), text('c2pa\0')), box('cbor', Buffer.alloc(70000, 'A made-up record: made by nobody, with no program. ')))
const app11 = () => { const parts = [], head = RECORD.subarray(0, 8), rest = RECORD.subarray(8); for (let at = 0, n = 1; at < rest.length; at += 65000, n++) { const p = Buffer.concat([text('JP'), u16(1), u32(n), head, rest.subarray(at, at + 65000)]); parts.push(Buffer.from([0xff, 0xeb]), u16(p.length + 2), p) } return Buffer.concat(parts) }
const chunk = (type, data) => Buffer.concat([u32(data.length), text(type), data, u32(crc32(Buffer.concat([text(type), data])))])
const W = 60, H = 40, dots = Buffer.concat(Array.from({ length: H }, (_, y) => Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: W }, (_, x) => [x * 4, y * 6, 160]).flat())])))
const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', Buffer.concat([u32(W), u32(H), Buffer.from([8, 2, 0, 0, 0])])), chunk('caBX', RECORD), chunk('IDAT', deflateSync(dots)), chunk('IEND', Buffer.alloc(0))])
let jpeg
before(async () => {
    await start(); const v = await visitor(); await v.page.goto(origin + '/404.html'); const plain = Buffer.from(await v.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#17806f'; x.fillRect(0, 0, 60, 40); x.fillStyle = '#ffd98c'; x.fillRect(20, 10, 20, 20); return c.toDataURL('image/jpeg', .9).split(',')[1] }), 'base64'); await v.context.close()
    jpeg = Buffer.concat([plain.subarray(0, 2), app11(), plain.subarray(2)])
})
const FILES = () => [{ name: 'signed.jpg', mimeType: 'image/jpeg', buffer: jpeg }, { name: 'signed.png', mimeType: 'image/png', buffer: png }]
const same = (got, want, words) => assert.equal(Buffer.compare(Buffer.from(got), Buffer.from(want)), 0, words), holds = b => Buffer.from(b).includes('c2pa')

/** Chooses the file on /send/, and says "Send it as it is" when asIs. */
async function chosen(v, file, asIs) {
    const { page } = v; await toSend(page); await page.setInputFiles('#file', file); await page.waitForSelector('#go:enabled', { timeout: WAIT })
    if (/^image\//.test(file.mimeType)) { await page.click('#photo-data summary', { timeout: WAIT }); if (asIs) await page.click('#photo-as-is') }
}
async function inOne(v) { const { page } = v; await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT }); await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT }); return [await saved(page, () => page.click('#give-save'))] }
/** What the other side saves on /open/, from one picture or two. */
async function arrived(pictures) {
    const v = await visitor(), { page } = v; await page.goto(origin + '/open/')
    for (const [i, p] of pictures.entries()) { if (i) await page.waitForSelector('#pair-next', { timeout: WAIT }); await page.setInputFiles('#open-picture', picture(p.body, p.name)) }
    await page.waitForSelector('#save-file', { timeout: WAIT })
    const got = await saved(page, () => page.click('#save-file')); assert.deepEqual(v.faults, []); await v.context.close(); return got
}

test('"Send it as it is": the record arrives with every byte, in one picture, and in two pictures through our server; and the page says what goes with it', async () => {
    for (const file of FILES()) {
        assert.ok(holds(file.buffer)); const v = await visitor(); await chosen(v, file, true); assert.equal(await v.page.innerText('#photo-data summary'), 'This photo goes with its notes')
        const got = await arrived(await inOne(v)); assert.equal(got.name, file.name); same(got.body, file.buffer, `${file.name}, in one picture`); assert.deepEqual(v.faults, []); await v.context.close()
        const w = await visitor({ token: true }), { page } = w; await toSend(page); await choice(page, 'input[name=who][value=pair]'); await page.setInputFiles('#file', file); await page.waitForSelector('#go:enabled', { timeout: WAIT }); await page.click('#photo-data summary', { timeout: WAIT }); await page.click('#photo-as-is'); await page.click('#go')
        await page.waitForSelector('#pair-part img', { timeout: WAIT }); await page.waitForSelector('#pair-key img', { timeout: WAIT }); const two = [await saved(page, () => page.click('#save-pair-part')), await saved(page, () => page.click('#save-pair-key'))]
        same((await arrived(two)).body, file.buffer, `${file.name}, in two pictures`); assert.deepEqual(w.faults, []); await w.context.close()
    }
})
test('without that press the record comes off, the page says so before it is sent, and the picture is the same to the last dot', async () => {
    for (const file of FILES()) {
        const v = await visitor(); await chosen(v, file, false); assert.equal(await v.page.innerText('#photo-data summary'), 'Notes removed')
        const got = await arrived(await inOne(v)); assert.ok(!holds(got.body), 'the record is gone'); assert.ok(got.body.length < file.buffer.length - 70000)
        const alike = await v.page.evaluate(async ([type, ...two]) => { const [a, b] = await Promise.all(two.map(async s => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))], { type })), x = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data.join() })); return a === b && a.length > 1000 }, [file.mimeType, ...[file.buffer, got.body].map(b => b.toString('base64'))])
        assert.equal(alike, true, 'every dot is the same'); await v.context.close()
    }
})
test('a zip that one was given, with such pictures in it, and every file that send.mjs sends, go with every byte', async () => {
    const list = [], inside = []; let at = 0          // a plain zip, nothing packed
    for (const f of FILES()) { const n = text(f.name), about = Buffer.alloc(26); about.writeUInt16LE(20, 0); about.writeUInt32LE(crc32(f.buffer), 10); about.writeUInt32LE(f.buffer.length, 14); about.writeUInt32LE(f.buffer.length, 18); about.writeUInt16LE(n.length, 22); const where = Buffer.alloc(4); where.writeUInt32LE(at); const one = Buffer.concat([text('PK\x03\x04'), about, n, f.buffer]); inside.push(one); at += one.length; list.push(Buffer.concat([text('PK\x01\x02'), u16(0x1400), about, Buffer.alloc(10), where, n])) }
    const names = Buffer.concat(list), tail = Buffer.alloc(18); tail.writeUInt16LE(list.length, 4); tail.writeUInt16LE(list.length, 6); tail.writeUInt32LE(names.length, 8); tail.writeUInt32LE(at, 12); const zip = Buffer.concat([...inside, names, text('PK\x05\x06'), tail])
    const v = await visitor(); await chosen(v, { name: 'pictures.zip', mimeType: 'application/zip', buffer: zip }); same((await arrived(await inOne(v))).body, zip, 'the zip'); await v.context.close()
    const dir = await mkdtemp(path.join(tmpdir(), 'send-854-')), run = (...a) => execFileSync('node', [path.join(ROOT, 'website/static/test-agents/send.mjs'), ...a], { cwd: dir, stdio: 'pipe' })
    for (const file of FILES()) {
        await writeFile(path.join(dir, file.name), file.buffer); run('file', file.name, '--anybody', '--to', `${file.name}.card.png`); run('open', `${file.name}.card.png`, '--to', `back-${file.name}`)
        assert.ok((await readdir(dir)).includes(`back-${file.name}`)); same(await readFile(path.join(dir, `back-${file.name}`)), file.buffer, `${file.name}, by send.mjs`); same((await arrived([{ name: 'a-file-for-you.png', body: await readFile(path.join(dir, `${file.name}.card.png`)) }])).body, file.buffer, `${file.name}, by send.mjs, opened on the page`)
    }
})
