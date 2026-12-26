/* test_letters.mjs: a card that says itself where its marks are, for letters, a logo or any shape (issue 555): assets/secret/drawn/area.mjs, and its reader in engine.mjs.
 * The site has no maker yet, so the cards are made here: the band is drawn as the format says, from cells. tests/letters-pictures/ was made by the trial of
 * cl-1.send.crm, 600 pixels wide and JPEG: the format never changes, so these open for ever. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { randomBytes, randomInt } from 'node:crypto'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, go, toOpen, send } from './browser.mjs'
import { GRID, LIMITS, writeArea, readArea, patchesOf, drawingFrom, newer } from '../website/assets/secret/drawn/area.mjs'

const { secret } = send, COUNT = GRID.cols * GRID.rows
before(start, { timeout: WAIT }); after(end)

/** Letters of 5 x 7 blocks, so that no font is needed: the same cells on every machine. */
const FONT = { H: '10001 10001 10001 11111 10001 10001 10001', I: '111 010 010 010 010 010 111', O: '01110 10001 10001 10001 10001 10001 01110', L: '10000 10000 10000 10000 10000 10000 11111', A: '01110 10001 10001 11111 10001 10001 10001' }
function cellsOf(lines, k = 3) {
    const on = new Uint8Array(COUNT); let top = 1
    for (const line of lines) { let left = 1; for (const c of line) { const rows = FONT[c].split(' '); rows.forEach((row, r) => [...row].forEach((v, x) => { if (v === '1') for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) on[(top + r * k + a) * GRID.cols + left + x * k + b] = 1 })); left += (rows[0].length + 1) * k } top += 8 * k }
    return on
}
const shape = f => Uint8Array.from({ length: COUNT }, (_, i) => f(i % GRID.cols, Math.floor(i / GRID.cols)) ? 1 : 0)
const SHAPES = { 'HI': cellsOf(['HI'], 6), 'HOLA, on two lines': cellsOf(['HO', 'LA']), 'a heart': shape((c, r) => { const x = (c - 31.5) / 20, y = (20 - r) / 18; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0 }) }

describe('the bytes of the band', { concurrency: 1 }, () => {
    test('one area, one way to write it: what is written comes back, and the bytes of the first cards never change', () => {
        for (const [name, on] of Object.entries(SHAPES)) { const b = writeArea(on), back = readArea(b); assert.deepEqual(back, on, name); assert.ok(b.length < 200 && patchesOf(on).length < 200, name) }
        assert.equal(Buffer.from(writeArea(shape((c, r) => r < 10 && c < 20))).toString('hex'), '01038540136854004b68')
    })
    test('from a stranger: 60,000 bands, random or with bits changed: never an error, and never a second way to write an area', () => {
        const good = Object.values(SHAPES).map(writeArea)
        for (let i = 0; i < 60000; i++) {
            let b; if (i % 2) { b = new Uint8Array(randomBytes(randomInt(1, LIMITS.bytes + 2))); b[0] = 1; if (b.length > 1) b[1] = 3 } else { b = good[i / 2 % 3].slice(); for (let n = randomInt(1, 4); n--;) b[randomInt(0, b.length)] ^= 1 << randomInt(8) }
            const on = readArea(b); drawingFrom(b); if (on) assert.deepEqual(writeArea(on), b)
        }
        const b = good[0], longer = Uint8Array.from([...b, 0]); assert.equal(readArea(longer), null); assert.equal(readArea(b.subarray(0, -1)), null); assert.equal(readArea(new Uint8Array(0)), null)
    })
    test('over the limits: a chequer board, small dots, and too few cells give no drawing; a band from a newer page is known as one', () => {
        const chequers = shape((c, r) => c + r & 1); assert.ok(readArea(writeArea(chequers))); assert.equal(patchesOf(chequers), null); assert.equal(drawingFrom(writeArea(chequers)), null)
        assert.equal(writeArea(shape((c, r) => c & 1 && r & 1)), null); assert.equal(drawingFrom(writeArea(shape((c, r) => c < 9 && r < 11))), null); assert.ok(drawingFrom(writeArea(shape((c, r) => c < 10 && r < 10))))
        assert.deepEqual([[1, 3, 9], [1, 4, 9], [2, 0, 1], [0, 9, 9], [1]].map(b => newer(Uint8Array.from(b))), [false, true, true, false, false])
    })
})

/** In the browser: window.lab. */
async function lab() {
    const v = await visitor(); await go(v.page, '/404.html')
    await v.page.evaluate(async () => {
        const [E, M, C, A, { ALL }, { loadPicture }, { readPicture }] = await Promise.all(['drawn/engine', 'drawn/marks', 'drawn/coded', 'drawn/area', 'drawn/index', 'picture', 'kinds/index'].map(f => import(`/assets/secret/${f}.mjs`)))
        const canvas = (w, h, ground = '#efe7dd') => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'); x.fillStyle = ground; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; return [c, x] }
        const words = { title: 'A message for you', who: 'Whoever has this can read it.', alarm: true, how: 'Open this picture at send.sgit.ai/open/', note: 'Not sure who sent you this? Call them first.', until: 'It has no end date. Beta.' }
        const [{ colours, strong, alarm }] = ALL[0].moods
        const mood = { name: 'Night', night: true, colours, strong, alarm }
        window.lab = {
            /** A card: the marks of the message where `cells` says, and `band` in the band. */
            card({ bytes, patches, band }) {
                const over = ({ path }) => {
                    if (!band) return
                    const size = A.BAND_SIZES.find(s => { const coded = M.howMany(M.rowsOf(A.BAND.patches, s)) >> 2; return coded >= 71 && C.blocksFor(coded).room - 6 >= band.length }), rows = M.rowsOf(A.BAND.patches, size), coded = M.howMany(rows) >> 2, data = C.pack(Uint8Array.from(band), coded); let i = 0
                    path([[168, 330], [1432, 330], [1432, 442], [168, 442]], colours[0])
                    for (const { n, at } of rows) for (let j = 0; j < n; j++, i++) { const v = i >> 2 < coded ? data[i >> 2] >> 6 - 2 * (i % 4) & 3 : i & 3; if (v) path([[.055, .055], [.945, .055], [.945, .945], [.055, .945]].map(([a, s]) => at(j + a, s)), colours[v]) }
                }
                const [c] = canvas(1, 1); E.drawCard(c, { bytes: Uint8Array.from(bytes), words, mood: 0, drawing: { id: `test ${Math.random()}`, says: ['The letters are the message. Read the marks', 'from left to right, from the top down.'], moods: [mood], patches, under() {}, over } }); return c
            },
            put(c, w, h, x, y, wide, turn = 0) { const [d, ctx] = canvas(w, h), high = wide * c.height / c.width; ctx.translate(x + wide / 2, y + high / 2); ctx.rotate(turn * Math.PI / 180); ctx.drawImage(c, -wide / 2, -high / 2, wide, high); return d },
            async read(c, type = 'image/jpeg', quality = .7) { const f = await new Promise(ok => c.toBlob(ok, type, quality)); try { return [...await readPicture(await loadPicture(new File([f], 'x', { type: f.type })))].join() } catch (e) { return e.code ?? String(e) } },
        }
    })
    return v
}
const open = async text => [...await secret.seal({ text, opens: 'open', endsAt: null })]

describe('a card of any shape opens', { concurrency: 2 }, () => {
    for (const [name, on] of Object.entries(SHAPES)) test(`${name}: as it is, JPEG 70 at 1200, 800 and 600 pixels wide, in a screenshot of a phone, and turned a little`, async () => {
        const v = await lab(), bytes = await open('w'.repeat(120)), wrong = await v.page.evaluate(async what => {
            const { card, put, read } = lab, c = card(what), want = what.bytes.join(), wrong = []
            if (await read(c, 'image/png') !== want) wrong.push('as it is')
            for (const w of [1200, 800, 600]) { const got = await read(put(c, w, w * 1.25, 0, 0, w)); if (got !== want) wrong.push(`${w}: ${got.slice(0, 40)}`) }
            if (await read(put(c, 1170, 2532, 45, 600, 1080)) !== want) wrong.push('screenshot'); if (await read(put(c, 1400, 1700, 100, 100, 1200, 4)) !== want) wrong.push('turned')
            return wrong
        }, { bytes, patches: patchesOf(on), band: [...writeArea(on)] })
        assert.deepEqual(wrong, []); assert.deepEqual(v.faults, [])
    })
    test('two shapes on one page, one after the other, and nothing of them is remembered: each is read with its own area', async () => {
        const v = await lab(), all = await Promise.all(['HI', 'a heart', 'HI'].map(async (n, i) => ({ bytes: await open(`number ${i}`), patches: patchesOf(SHAPES[n]), band: [...writeArea(SHAPES[n])] })))
        assert.deepEqual(await v.page.evaluate(async all => { const out = []; for (const a of all) out.push(await lab.read(lab.card(a)) === a.bytes.join()); return out }, all), [true, true, true])
    })
    test('what does not open says why: no band, a band that lies, one over the limits, a damaged one, and one from a newer page', async () => {
        const v = await lab(), on = SHAPES.HI, bytes = await open('hello'), patches = patchesOf(on), band = [...writeArea(on)], newerBand = [...band]; newerBand[1] = 4
        const bad = { none: { bytes, patches }, lies: { bytes, patches, band: [...writeArea(SHAPES['a heart'])] }, over: { bytes, patches, band: [...writeArea(shape((c, r) => c + r & 1))] }, broken: { bytes, patches, band: band.map((x, i) => i === 9 ? x ^ 4 : x) }, newer: { bytes, patches, band: newerBand } }
        const got = await v.page.evaluate(async bad => { const out = {}; for (const [k, b] of Object.entries(bad)) { const t = performance.now(); out[k] = await lab.read(lab.card(b)); if (performance.now() - t > 15000) out[k] += ' slow' } return out }, bad)
        assert.deepEqual(got, { none: 'EDAMAGED', lies: 'EDAMAGED', over: 'EDAMAGED', broken: 'EDAMAGED', newer: 'ENEWER' }); assert.deepEqual(v.faults, [])
    })
})

describe('the pages', { concurrency: 1 }, () => {
    const CARDS = { 'logo-600': 'The shape is a logo here.', '4-lines-600': 'Four lines, and a made-up message.', '1-long-line-600': 'Obrigado! São letras de teste, com ç, ã e é.' }
    const card = async name => ({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: await readFile(path.join(ROOT, 'tests/letters-pictures', name + '.jpg')) }), reads = (page, text) => page.waitForFunction(t => document.querySelector('#read-text')?.textContent === t, text, { timeout: WAIT })
    test('the first cards of letters open on /open/, and on the page for secrets', async () => {
        const v = await visitor(), { page } = v
        for (const [name, text] of Object.entries(CARDS)) { await toOpen(page); await page.setInputFiles('#open-picture', await card(name)); await reads(page, text) }
        await go(page, '/secret/'); await page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await page.setInputFiles('#file', await card('logo-600')); await reads(page, CARDS['logo-600']); assert.deepEqual(v.faults, [])
    })
})
