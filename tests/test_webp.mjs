/* test_webp.mjs: the reader of WebP for the programs for agents, website/static/test-agents/webp/ (Issues__Send #713). Its numbers are those of the RFC, its dots are those of libwebp (through
 * Pillow), and a file that is cut or changed is refused, or read as libwebp reads it, in little time and with little memory.
 *   node --test tests/test_webp.mjs          It needs python3 with pillow, and no browser. MANY=20000 for more changed files. */
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { stop } from './stop.mjs'
import * as T from '../website/static/test-agents/webp/tables.mjs'

const HERE = import.meta.dirname, AT = path.join(HERE, '../website/static/test-agents/webp/')
// The reader itself, with one line more: how large the numbers get before they become dots (wild). Over 16 bits the fast code of libwebp wraps round, and this one does not
const code = readFileSync(AT + 'webp.mjs', 'utf8'), line = 'function add4(w, at, c, from) {\n'; assert.equal(code.split(line).length, 2)
const { webp, WebpError, LIMITS, SAY } = await import('data:text/javascript,' + encodeURIComponent(code.replace(line, `${line}    for (let i = 0; i < 16; i++) globalThis.wild = Math.max(globalThis.wild, Math.abs(c[from + i]))\n`).replace("'./tables.mjs'", `'${pathToFileURL(AT + 'tables.mjs')}'`)))
const pillow = (what, input = '') => { const r = spawnSync('python3', ['-I', path.join(HERE, 'webp/pillow.py'), what, path.join(HERE, '../website/static/agents/read/pictures')], { input, encoding: 'utf8', maxBuffer: 1e9 }); if (r.status) stop(`python3 with pillow: ${r.stderr.trim().split('\n').at(-1)}`); return JSON.parse(r.stdout) }
let good, no, sent; before(() => { ({ good, no } = pillow('make')); good = good.map(([name, hex, dots]) => ({ name, dots, b: new Uint8Array(Buffer.from(hex, 'hex')) })); sent = good.filter(g => /^p\d\d,/.test(g.name)); good = good.filter(g => !sent.includes(g)) })          // sent: pictures of Send, large; they are not cut and changed
const dots = r => { const rgb = new Uint8Array(r.width * r.height * 3); for (let i = 0, j = 0; i < r.data.length; i++) if (i % 4 !== 3) rgb[j++] = r.data[i]; return [r.width, r.height, createHash('sha256').update(rgb).digest('hex')] }
/** Reads it, or gives the code of the refusal. Any other error is a fault. slow: the longest time so far. */
let slow = 0; const read = b => { const t = performance.now(); try { return webp(b) } catch (e) { assert.ok(e instanceof WebpError, e.stack); assert.equal(e.message, SAY[e.code]); return e.code } finally { slow = Math.max(slow, performance.now() - t) } }
const file = (...chunks) => { const body = Buffer.concat(chunks.map(([name, b, size = b.length]) => { const h = Buffer.alloc(8); h.write(name, 'latin1'); h.writeUInt32LE(size, 4); return Buffer.concat([h, b, Buffer.alloc(b.length & 1)]) })), h = Buffer.alloc(12); h.write('RIFF'); h.writeUInt32LE(4 + body.length, 4); h.write('WEBP', 8); return new Uint8Array(Buffer.concat([h, body])) }
const vp8x = (w, h, flags = 0) => { const b = Buffer.alloc(10); b[0] = flags; b.writeUIntLE(w - 1, 4, 3); b.writeUIntLE(h - 1, 7, 3); return ['VP8X', b] }

test('the five tables are those of RFC 6386, number for number', () => {
    const text = readFileSync(path.join(HERE, 'webp/rfc6386-tables.txt'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), of = name => { const at = Math.max(text.indexOf(` ${name} [`), text.indexOf(` ${name}[`)); assert.ok(at > 0, name); const from = text.indexOf('{', text.indexOf('=', at)); return text.slice(from, text.indexOf('};', from)).match(/\d+/g).map(Number) }
    for (const [name, table, n] of [['coeff_update_probs', T.UPDATE, 1056], ['default_coeff_probs', T.TOKENS, 1056], ['dc_qlookup', T.DC, 128], ['ac_qlookup', T.AC, 128]]) { assert.equal(table.length, n); assert.deepEqual([...table], of(name), name) }
    // the RFC has the ten modes in another order than the Go code: LD stands before RD and VR
    const rfc = of('kf_bmode_prob'), order = [0, 1, 2, 3, 5, 6, 4, 7, 8, 9]; assert.equal(rfc.length, 900); assert.deepEqual([...T.MODES], order.flatMap(a => order.flatMap(b => rfc.slice((a * 10 + b) * 9, (a * 10 + b + 1) * 9))), 'the modes of 4 x 4 blocks')
})
test('good pictures: every dot is as libwebp makes it, at each quality, for noise, for odd sizes, and with EXIF beside the picture', () => {
    assert.ok(good.length >= 27); for (const { name, b, dots: want } of good) { const r = read(b); assert.notEqual(typeof r, 'string', `${name}: ${r}`); assert.deepEqual(dots(r), want, name); assert.ok(!Buffer.from(r.data).includes('Made up')) }
    assert.equal(sent.length, 5); for (const { name, b, dots: want } of sent) { assert.equal(Buffer.from(b).toString('latin1', 12, 16), /EXIF/.test(name) ? 'VP8X' : 'VP8 ', name); assert.deepEqual(dots(read(b)), want, name) }
    const chat = new Uint8Array(readFileSync(path.join(HERE, 'webp/p01.webp'))); assert.deepEqual(dots(read(chat)), pillow('read', JSON.stringify([Buffer.from(chat).toString('hex')]))[0], 'a picture of Send, as a chat makes it')
})
test('the other kinds are refused, each with its sentence', () => { for (const [code, hex] of Object.entries(no)) assert.equal(read(new Uint8Array(Buffer.from(hex, 'hex'))), code) })
test('the container: what it says is checked before anything is read or any memory is taken', () => {
    const { b } = good.find(g => g.name === '17 x 33'), part = Buffer.from(b.subarray(20, 20 + new DataView(b.buffer, b.byteOffset).getUint32(16, true))), pic = ['VP8 ', part], ok = r => typeof r !== 'string'; assert.ok(ok(read(file(pic)))); assert.ok(ok(read(file(vp8x(17, 33), ['EXIF', Buffer.from('x')], pic, ['XMP ', Buffer.from('yy')]))))
    const size = (w, h) => { const p = Buffer.from(part); p.writeUInt16LE(w, 6); p.writeUInt16LE(h, 8); return p }, many = n => Array.from({ length: n }, () => ['JUNK', Buffer.alloc(2)])
    for (const [what, f, code] of [['another size in VP8X', file(vp8x(18, 33), pic), 'damaged'], ['two pictures', file(vp8x(17, 33), pic, pic), 'damaged'], ['no picture', file(vp8x(17, 33)), 'damaged'], ['VP8X twice', file(vp8x(17, 33), vp8x(17, 33), pic), 'damaged'], ['VP8X not first', file(pic, vp8x(17, 33)), 'damaged'], ['VP8X too short', file(['VP8X', Buffer.alloc(8)], pic), 'damaged'],
        ['another chunk first', file(['EXIF', Buffer.alloc(4)], pic), 'damaged'], ['17 chunks', file(vp8x(17, 33), ...many(15), pic), 'damaged'], ['a chunk that says too much', file(['VP8 ', part, part.length + 9]), 'damaged'], ['the flag of alpha', file(vp8x(17, 33, 0x10), pic), 'alpha'], ['the flag of moving', file(vp8x(17, 33, 0x02), pic), 'animated'], ['alpha with no flag', file(vp8x(17, 33), ['ALPH', Buffer.alloc(4)], pic), 'alpha'],
        ['frames with no flag', file(vp8x(17, 33), ['ANMF', Buffer.alloc(4)], pic), 'animated'], ['without loss, after VP8X', file(vp8x(17, 33), ['VP8L', Buffer.alloc(4)]), 'lossless'], ['no width', file(['VP8 ', size(0, 33)]), 'damaged'], ['too many dots', file(['VP8 ', size(16383, 16383)]), 'large'], ['just too many', file(['VP8 ', size(8000, 5001)]), 'large'], ['not a whole picture', file(['VP8 ', Buffer.concat([Buffer.from([part[0] | 1]), part.subarray(1)])]), 'damaged'],
        ['no mark', file(['VP8 ', Buffer.concat([part.subarray(0, 3), Buffer.from([0]), part.subarray(4)])]), 'damaged'], ['empty', new Uint8Array(0), 'damaged'], ['RIFF alone', b.subarray(0, 12), 'damaged'], ['RIFF says more than there is', b.subarray(0, b.length - 2), 'damaged']]) assert.equal(read(f), code, what)
    assert.ok(ok(read(file(vp8x(17, 33), ...many(14), pic))), '16 chunks'); assert.deepEqual(LIMITS, { side: 16384, dots: 40e6, chunks: 16 })
    // the largest size that is taken, in a file with next to nothing in it: refused after one row of blocks. 1.5 bytes a dot were taken, and no more
    const before = process.memoryUsage().arrayBuffers; assert.equal(read(file(['VP8 ', size(8000, 5000)])), 'damaged'); assert.ok(process.memoryUsage().arrayBuffers - before < 70e6)
})
test('cut at every 64 bytes, and the sizes made to fit the cut: refused, or as libwebp reads it', () => {
    const cut = good.flatMap(({ b }) => Array.from({ length: Math.ceil(b.length / 64) }, (_, i) => i * 64).filter(n => n > 40).flatMap(n => { const c = Buffer.from(b.subarray(0, n)), fit = Buffer.from(c); fit.writeUInt32LE(n - 8, 4); if (fit.toString('latin1', 12, 16) === 'VP8 ') fit.writeUInt32LE(n - 20, 16); return [c, fit] })); assert.ok(cut.length > 1000); same(cut, 0)
})
test('thousands of changed files: the same ones are read as libwebp reads, with the same dots; none takes long, none needs much, and no other error comes out', () => {
    let x = 20261229; const rnd = n => { x = x + 0x6d2b79f5 | 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n }
    const changed = Array.from({ length: Number(process.env.MANY) || 5000 }, (_, i) => { const c = Buffer.from(good[i % good.length].b); if (i % 3 === 0) for (let k = 0; k <= rnd(4); k++) c[rnd(c.length)] = rnd(256); else if (i % 3 === 1) c[20 + rnd(Math.min(24, c.length - 20))] ^= 1 << rnd(8); else for (let k = 0; k < 3; k++) c[23 + rnd(Math.min(20, c.length - 23))] = rnd(256); return c })
    same(changed, changed.length / 25); assert.ok(slow < 2000, `the slowest took ${Math.round(slow)} ms`); assert.ok(process.memoryUsage().rss < 1.5e9)
})
/** Each file: refused by both, or read by both with the same dots. At most `few` have other dots, and only with numbers that no maker of pictures writes. One in 5,000 may end a bit too early for one of the two. */
function same(files, few) {
    const want = pillow('read', JSON.stringify(files.map(f => f.toString('hex')))); let read_ = 0, other = 0, edge = 0
    for (const [i, f] of files.entries()) { globalThis.wild = 0; const r = read(new Uint8Array(f)), code = typeof r === 'string' ? r : null, w = want[i]; if (code === 'large') continue; if ((code === null) !== (w !== null)) { assert.ok(++edge <= files.length / 5000, `${code ?? 'read'}, and libwebp ${w ? 'reads it' : 'does not'}: ${f.toString('hex').slice(0, 90)}`); continue } if (!w) continue; read_++; const d = dots(r); assert.deepEqual(d.slice(0, 2), w.slice(0, 2)); if (d[2] !== w[2]) { other++; assert.ok(wild > 12000, `other dots, and no number over ${wild}: ${f.toString('hex').slice(0, 90)}`) } }
    assert.ok(read_ > files.length / 50 || !few, `${read_} were read`); assert.ok(other <= few, `${other} of ${read_} have other dots`)
}
