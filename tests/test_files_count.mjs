/* test_files_count.mjs (Issues__Send #853): what is counted when files are sent, without a browser.
 *
 *   node --test tests/test_files_count.mjs
 *
 * Four events apart, each from a fixed list, each at its own moment; never a name, an ending or a size. With an sg-obs without alone() it is as before. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const MB = 1024 * 1024
globalThis.window = globalThis
const { sizeStep, apart, SIZES, TYPES, WAYS } = await import('../website/assets/app/files-count.js')
const { kindOf, kindOfAll, countChosen, countSent, WAIT, MOST_FILES } = await import('../website/assets/app/files-count.js')
const file = (name, type = '', size = 10) => ({ name, type, size })

test('the size step doubles, from under 1 MB to 1 GB and more, and is never the size', () => {
    assert.deepEqual([0, MB - 1, MB, 2 * MB - 1, 2 * MB, 3 * MB, 5 * MB, 512 * MB, 1024 * MB - 1, 1024 * MB, 5 * 1024 * MB, NaN, -1].map(sizeStep),
        ['u1m', 'u1m', '1m', '1m', '2m', '2m', '4m', '512m', '512m', '1g', '1g', 'u1m', 'u1m'])
    for (let b = 1; b < 6 * 1024 * MB; b = Math.ceil(b * 1.37)) assert.ok(SIZES.includes(sizeStep(b)), String(b))
})

test('the type is one word of the list, from the kind or the ending; the ending itself never leaves', () => {
    const cases = [[file('Holiday.JPG'), 'image'], [file('x', 'image/heic'), 'image'], [file('film.mov'), 'video'], [file('a', 'audio/mpeg'), 'audio'], [file('Contract.pdf'), 'pdf'],
        [file('notes.txt', 'text/plain'), 'text'], [file('cv.docx'), 'doc'], [file('budget.xlsx'), 'sheet'], [file('t.csv', 'text/csv'), 'sheet'], [file('deck.key'), 'slides'],
        [file('all.zip', 'application/zip'), 'archive'], [file('app.py'), 'code'], [file('page.html', 'text/html'), 'code'], [file('mystery.qqq'), 'other'], [file(''), 'other'], [{}, 'other']]
    for (const [f, want] of cases) assert.equal(kindOf(f), want, f.name)
    for (const [f] of cases) assert.ok(TYPES.includes(kindOf(f)))
    assert.equal(kindOfAll([file('a.jpg'), file('b.png')]), 'image'); assert.equal(kindOfAll([file('a.jpg'), file('b.pdf')]), 'other')
})

test('apart() lets only the names of the list and the words of their lists through', () => {
    const got = []; globalThis.SGObs = { alone: (n, v) => { got.push([n, v]); return true } }
    assert.equal(apart('file.sent'), true); assert.equal(apart('file.sent', 'x'), false, 'file.sent has no value')
    assert.equal(apart('file.size', '4m'), true); assert.equal(apart('file.size', '5000000'), false); assert.equal(apart('file.type', 'pdf'), true); assert.equal(apart('file.type', 'Contract.pdf'), false)
    assert.equal(apart('file.way', 'drive'), true); assert.equal(apart('file.way', 'google'), false); assert.equal(apart('file.name', 'x'), false); assert.equal(apart('secret.made'), false)
    assert.deepEqual(got, [['file.sent', undefined], ['file.size', '4m'], ['file.type', 'pdf'], ['file.way', 'drive']])
    delete globalThis.SGObs; assert.equal(apart('file.sent'), false, 'nothing without alone()')
})

test('a send: one file.sent for each file (at most a fixed number), and one size, type and way, each at its own random moment within the window', async () => {
    const got = [], at = [], t0 = Date.now(); globalThis.SGObs = { alone: (n, v) => { got.push([n, v]); at.push(Date.now() - t0); return true }, event: () => assert.fail('never event(): it carries the page view') }
    const was = { ...WAIT }; WAIT.least = 5; WAIT.spread = 60
    try {
        countSent({ files: [file('a.jpg', 'image/jpeg', 3 * MB), file('b.jpg', 'image/jpeg', 2 * MB)], bytes: 5 * MB, way: 'several' }); await new Promise(r => setTimeout(r, 120))
        assert.deepEqual(got.map(g => g.join(':')).sort(), ['file.chosen:', 'file.sent:', 'file.sent:', 'file.size:4m', 'file.type:image', 'file.way:several'].sort())
        assert.ok(at.every(t => t >= 5), 'none at once')
        got.length = 0; countSent({ files: Array.from({ length: 40 }, (_, i) => file(`p${i}.png`)), bytes: 40, way: 'direct', kind: 'archive' }); await new Promise(r => setTimeout(r, 120))
        assert.equal(got.filter(([n]) => n === 'file.sent').length, MOST_FILES); assert.ok(MOST_FILES + 4 <= 20, 'within the cap of events of one page'); assert.deepEqual(got.filter(([n]) => n === 'file.type'), [['file.type', 'archive']])
        for (const [n, v] of got) assert.ok(v === undefined || [...SIZES, ...TYPES, ...WAYS].includes(v), `${n} ${v}`)
    } finally { Object.assign(WAIT, was); delete globalThis.SGObs }
})

test('a file that is chosen is counted once while a page is open, with no value, also when it is not sent; and one that is sent was chosen', async () => {
    const page = () => import(`../website/assets/app/files-count.js?page=${Math.random()}`), got = [], names = () => got.map(g => g.filter(x => x !== undefined).join(':')).sort(), soon = () => new Promise(r => setTimeout(r, 60)); globalThis.SGObs = { alone: (n, v) => { got.push([n, v]); return true }, event: () => assert.fail('never event()') }
    try {
        const a = await page(); Object.assign(a.WAIT, { least: 5, spread: 20 }); assert.equal(a.countChosen(), true); assert.equal(a.countChosen(), false); assert.deepEqual(got, [], 'not at once'); await soon(); assert.deepEqual(names(), ['file.chosen'])
        a.countSent({ files: [file('a.pdf')], bytes: 5, way: 'direct' }); await soon(); assert.deepEqual(names(), ['file.chosen', 'file.sent', 'file.size:u1m', 'file.type:pdf', 'file.way:direct'], 'not a second time')
        got.length = 0; const b = await page(); Object.assign(b.WAIT, { least: 5, spread: 20 }); b.countSent({ files: [file('a.pdf')], bytes: 5, way: 'direct' }); await soon(); assert.equal(names().filter(n => n === 'file.chosen').length, 1)
        delete globalThis.SGObs; assert.equal((await page()).countChosen(), false, 'nothing without alone()')
    } finally { delete globalThis.SGObs }
})

test('with an sg-obs that has no alone(), nothing at all: never a file step through event(), which carries the visitor number', () => {
    const got = []; globalThis.SGObs = { event: (n, v) => { got.push([n, v]); return true } }
    assert.equal(countSent({ files: [file('a.pdf')], bytes: 5 * MB, way: 'direct' }), false); assert.equal(countSent({ files: [file('b.png')], bytes: 10, way: 'picture' }), false)
    assert.deepEqual(got, []); delete globalThis.SGObs
})

test('two sends of many files and the steps around them fit under the cap of one page, where the client would drop the rest without a word (#1108)', async () => {
    const cap = Number((await readFile(new URL('../website/assets/obs/config.js', import.meta.url), 'utf8')).match(/"event_cap": (\d+)/)[1])
    assert.ok(cap >= 1 + 2 * (MOST_FILES + 3), `${cap}`); assert.ok(cap <= 50, 'the client takes 50 at most')
})
