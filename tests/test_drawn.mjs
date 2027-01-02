/* test_drawn.mjs: the drawing is the message (issue 336). Every drawing in the list of assets/secret/drawn/index.mjs, in each of its colours, is read back after a chat made
 * it smaller; every picture from before still opens; and a picture from a stranger costs little and gives nothing wrong.
 *
 *   node --test tests/test_drawn.mjs          PART=chat, old, strangers or pages runs one part
 *
 * tests/old-pictures/ was made with v0.1.27, 800 pixels high and JPEG 70. KEEP=/some/folder keeps one JPEG of each drawing, 960 pixels wide, for a test agent. See browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT, start, end, visitor, says, picture, saved, go, toSend, toOpen, give, lockedText, send, agents, choice, asSecret, ready, takePicture, keyFromBackup } from './browser.mjs'
import { DRAWINGS, ALL as READ, KEY_DRAWING, ACCESS_DRAWING } from '../website/assets/secret/drawn/index.mjs'
/** The drawings with colours. The two envelopes of a letter (#574) are in the reader's list only by their patches; their drawings load with a letter, and the letter tests try them. */
const ALL = READ.filter(d => d.moods)
import { holds, CORNERS, SIZES } from '../website/assets/secret/drawn/engine.mjs'
import { rowsOf, howMany, BAND, BAND_SIZES } from '../website/assets/secret/drawn/marks.mjs'
import { parts } from './stop.mjs'

const { skip } = parts('chat', 'chat-more', 'old', 'strangers', 'pages'), { secret, keys } = send, lamp = agents.find(a => a.id === 'lamp'), UNTIL = 'Our page opens it until 29 December 2026'
const toLamp = async text => [...await secret.seal({ text, opens: 'person', to: (await keys.readPublicKey(lamp.publicKey)).publicKey, endsAt: null })]
before(start, { timeout: WAIT }); after(end)

/** In the browser: window.lab, with what the parts below share. */
async function lab() {
    const v = await visitor(); await go(v.page, '/404.html')
    await v.page.evaluate(async () => {
        const [E, { ALL }, { drawMessage }, { toPng }, { loadPicture }, { readPicture }] = await Promise.all(['drawn/engine', 'drawn/index', 'message-card', 'drawn/png', 'picture', 'kinds/index'].map(f => import(`/assets/secret/${f}.mjs`)))
        const words = { title: 'An encrypted message', who: 'For Lamp, a test agent. Everybody can open it.', alarm: true, how: 'Save this picture, then open it at send.sgit.ai/open/', note: 'Encrypted for the key sha256:f83654de98b396f7', mono: true, until: 'It has no end date. Beta.' }
        const canvas = (w, h, ground = '#efe7dd') => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'); x.fillStyle = ground; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; return [c, x] }
        window.lab = {
            E, ALL: ALL.filter(d => d.moods), drawMessage, toPng, canvas, random: n => Uint8Array.from({ length: n }, () => Math.random() * 256), same: (a, b) => !!a?.length && a.length === b.length && b.every((v, i) => v === a[i]),
            card(bytes, drawing, mood) { const [c] = canvas(1, 1); E.drawCard(c, { bytes, words, drawing, mood }); return c },
            /** The card in a picture of another size: at x, y, and w wide. */
            put(c, w, h, x, y, wide, turn = 0) { const [d, ctx] = canvas(w, h), high = wide * c.height / c.width; ctx.translate(x + wide / 2, y + high / 2); ctx.rotate(turn * Math.PI / 180); ctx.drawImage(c, -wide / 2, -high / 2, wide, high); return d },
            /** As every page of ours reads a file. The bytes, or the code of what went wrong. */
            async read(c, type = 'image/jpeg', quality = .7) { const f = c instanceof Blob ? c : await new Promise(ok => c.toBlob(ok, type, quality)); try { const p = await loadPicture(new File([f], 'x', { type: f.type })); return await readPicture(p) } catch (e) { return e.code ?? String(e) } },
        }
    })
    return v
}

/** Every drawing in each of its colours, in two halves, because this takes longest of all the tests: chat has the one and chat-more the other. */
const CARDS = ALL.flatMap((d, i) => d.moods.map(({ name }, mood) => [i, d, mood, name]))
function squeezed(half) {
    for (const [i, d, mood, name] of CARDS.filter((_, n) => n % 2 === half)) test(`${d.name}, ${name}: 40 to 1,500 letters, JPEG 70 at 2,000 down to 640 pixels, and in the middle of a screenshot of a phone${d === ACCESS_DRAWING ? ' (an access key is short: up to 400)' : ''}`, async () => {
        const v = await lab(), made = Object.fromEntries(await Promise.all((d === ACCESS_DRAWING ? [40, 400] : [40, 700, 1500]).map(async n => [n, await toLamp('w'.repeat(n))])))
        const { wrong, size } = await v.page.evaluate(async ([i, mood, made]) => {
            const { card, put, read, same, toPng } = lab, wrong = []; let size = 0
            for (const [n, b] of Object.entries(made)) {
                const c = card(b, lab.ALL[i], mood), png = await toPng(c); size = Math.max(size, png.size); if (!same(await read(png), b)) wrong.push(`${n} as it is`)
                for (const longest of [2000, 1600, 1280, 1024, 800, 640]) { const got = await read(put(c, Math.round(longest * .8), longest, 0, 0, longest * .8)); if (!same(got, b)) wrong.push(`${n} at ${longest}: ${got}`) }
                if (!same(await read(put(c, 1170, 2532, 185, 720, 800)), b)) wrong.push(`${n} in a screenshot`)
            }
            return { wrong, size }
        }, [i, mood, made])
        assert.deepEqual(wrong, []); assert.ok(size < 320000, `${size} bytes`); assert.deepEqual(v.faults, [])
        if (process.env.KEEP && !mood && DRAWINGS.includes(d)) await writeFile(path.join(process.env.KEEP, `${d.id}.jpg`), Buffer.from(await v.page.evaluate(async ([i, b]) => { const c = lab.card(b, lab.ALL[i], 0); return lab.put(c, 960, 1200, 0, 0, 960).toDataURL('image/jpeg', .85).split(',')[1] }, [i, await toLamp('Hello Lamp. The lighthouse is made of paper, and the sea is made up too. What do you see from up there?')]), 'base64'))
    })
}
describe('every drawing holds the encrypted data, and a chat may squeeze it', { concurrency: 2, skip: skip('chat') }, () => {
    test('the plan of each drawing: room for the longest message, away from the corner marks, inside the picture, words and three sets of colours', () => {
        assert.deepEqual([DRAWINGS[0].id, KEY_DRAWING.id, ACCESS_DRAWING.id, new Set(READ.map(d => d.id)).size], ['saturn', 'lock', 'access', READ.length])
        for (const d of ALL) {
            assert.ok(holds(d) >= (d === ACCESS_DRAWING ? 1200 : 2100), `${d.id} holds ${holds(d)}`); assert.equal(d.says.length, 2); assert.equal(d.moods.length, d === KEY_DRAWING ? 1 : 3)
            for (const m of d.moods) assert.equal(m.colours.length, 4)
            for (const size of [SIZES[0], SIZES.at(-1)]) for (const { n, at } of rowsOf(d.patches, size)) for (let j = 0; j < n; j++) { const [x, y] = at(j + .5, .5); assert.ok(x > 20 && x < 1580 && y > 330 && y < 1680 && CORNERS.every(([a, b]) => Math.hypot(x - a, y - b) > 70), `${d.id}: ${x}, ${y}`) }
        }
    })
    squeezed(0)
    test('with the QR code of the address: it holds the page that the words name, and nothing else, and the secret is still read, also at 640 pixels', async () => {
        const { CODES, BOX } = await import('../website/assets/secret/drawn/address.mjs'), { cardWords } = await import('../website/assets/secret/message-card.mjs')
        assert.deepEqual(Object.values(CODES).map(c => c.address), ['https://send.sgit.ai/open/', 'https://send.sgit.ai/secret/'])
        for (const { address, ecc, rows } of Object.values(CODES)) { const code = send.qr.modules(address, { ecc }); assert.deepEqual(rows, Array.from({ length: code.size }, (_, r) => parseInt(Array.from({ length: code.size }, (_, c) => code.dark(r, c) ? 1 : 0).join(''), 2))) }
        assert.ok(BOX.x + BOX.side <= 1500 && BOX.y + BOX.side <= 1970 && BOX.y > 1680)
        const v = await lab(), seen = await v.page.evaluate(async count => {
            const { drawMessage, canvas, put, read, same, random } = lab, out = []; await import('/assets/secret/vendor/jsqr/1.4.0/jsQR.js')
            for (let drawing = 0; drawing < count; drawing++) for (const [mood, opens] of ['person', 'passphrase', 'open'].entries()) for (const wide of [1200, 640]) {
                const [c] = canvas(1, 1), b = random(500); drawMessage(c, { bytes: b, opens, print: 'sha256:f83654de98b396f7', until: 'Our page opens it until 29 December 2026', artwork: { drawing, mood, address: true } })
                const small = put(c, wide, wide * 1.25, 0, 0, wide), i = small.getContext('2d').getImageData(0, 0, small.width, small.height)
                out.push([opens, same(await read(small), b), self.jsQR(i.data, i.width, i.height)?.data])
            }
            return out
        }, DRAWINGS.length)
        for (const [opens, read, address] of seen) { assert.ok(read); assert.equal(cardWords({ opens, until: 'x' }).how, `Save this picture, then open it at ${address.replace('https://', '')}`) } assert.equal(seen.length, DRAWINGS.length * 6); assert.deepEqual(v.faults, [])
    })
    test('a short secret is read at 320 pixels wide; turned, cut at the edges, without colour, twice squeezed, and with a sticker on it too', async () => {
        const v = await lab(), wrong = await v.page.evaluate(async () => {
            const { ALL, card, put, read, same, random, canvas } = lab, wrong = [], jpeg = async c => { const i = await createImageBitmap(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .7))), [d, x] = canvas(i.width, i.height); x.drawImage(i, 0, 0); return d }
            for (const d of ALL) {
                const b = random(300), c = card(b, d, 0), is = async (name, x) => { const got = await read(x); if (!same(got, b)) wrong.push(`${d.id} ${name}: ${got}`) }
                await is('320 wide', put(c, 320, 400, 0, 0, 320)); for (const turn of [5, 90, 180]) await is(`turned ${turn}`, put(c, 1800, 1800, 400, 280, 1000, turn))
                await is('cut', put(c, 1130, 1320, -35, -150, 1200)); await is('twice', await jpeg(await jpeg(put(c, 640, 800, 0, 0, 640))))
                { const [g, x] = canvas(800, 1000); x.filter = 'grayscale(1)'; x.drawImage(c, 0, 0, 800, 1000); await is('grey', g) }
                { const s = put(c, 1200, 1500, 0, 0, 1200), x = s.getContext('2d'); x.resetTransform(); x.fillStyle = '#c00'; x.beginPath(); x.arc(330, 560, 45, 0, 7); x.fill(); await is('sticker', s) }
            }
            return wrong
        })
        assert.deepEqual(wrong, []); assert.deepEqual(v.faults, [])
    })
})
describe('every drawing holds the encrypted data, and a chat may squeeze it: the other half', { concurrency: 2, skip: skip('chat-more') }, () => { squeezed(1) })

describe('a photo of a screen', { concurrency: 1, skip: skip('old') }, () => {
    test('so sharp that each red, green and blue dot shows: a second, softer look reads it, and nothing else changes: a covered card stays unread, a photo that is only sent is not looked at twice (#1171)', async () => {
        const v = await lab(), out = await v.page.evaluate(async () => {
            const { ALL, card, canvas, random, same } = lab, { KINDS, readPicture } = await import('/assets/secret/kinds/index.mjs'), { loadPicture } = await import('/assets/secret/picture.mjs'), once = KINDS.map(({ softer, ...k }) => k), out = []
            /** The card 960 dots wide on the screen. Each dot is three strips, and the other two colours are nearly dark in each. The camera takes single points of it, a little turned. */
            const shot = async (c, wide, turn) => {
                const w = 960, h = Math.round(w * c.height / c.width), [, x] = canvas(w, h); x.drawImage(c, 0, 0, w, h); const from = x.getImageData(0, 0, w, h).data, [d, y] = canvas(3024, 4032), to = y.createImageData(3024, 4032), cos = Math.cos(turn * Math.PI / 180) * w / wide, sin = Math.sin(turn * Math.PI / 180) * w / wide
                for (let b = 0, i = 0; b < 4032; b++) for (let a = 0; a < 3024; a++, i += 4) { const u = (a - 1512) * cos + (b - 2016) * sin + w / 2, v = (b - 2016) * cos - (a - 1512) * sin + h / 2, on = u >= 0 && v >= 0 && u < w && v < h, j = on && (Math.floor(v) * w + Math.floor(u)) * 4, strip = Math.floor(u * 3) % 3; for (let k = 0; k < 3; k++) to.data[i + k] = on ? Math.min(255, from[j + k] * (strip === k ? 1.9 : .45)) : 32; to.data[i + 3] = 255 }
                y.putImageData(to, 0, 0); return new File([await new Promise(ok => d.toBlob(ok, 'image/jpeg', .88))], 'x.jpg', { type: 'image/jpeg' })
            }
            const look = async (file, bytes, kinds, how) => { const p = await loadPicture(file); try { return same(await readPicture(p, kinds, how), bytes) ? 'read' : 'other' } catch (e) { return e.code } finally { p.close() } }
            for (const [wide, turn] of [[1700, 2], [2000, -4]]) { const bytes = random(300), f = await shot(card(bytes, ALL[0], 0), wide, turn); out.push([await look(f, bytes, once), await look(f, bytes), await look(f, bytes, KINDS, { brief: true })]) }
            const c = card(random(300), ALL[0], 0), x = c.getContext('2d'); x.resetTransform(); x.fillStyle = '#805030'; x.fillRect(130, 380, 940, 760); out.push(await look(await shot(c, 2000, 2), [])); out.push(await look(new File([await new Promise(ok => canvas(1200, 1500)[0].toBlob(ok))], 'x.png', { type: 'image/png' }), [])); return out
        })
        for (const [once, twice, brief] of out.slice(0, 2)) { assert.match(once, /^E/, 'one look is not enough'); assert.equal(twice, 'read'); assert.match(brief, /^E/) } assert.match(out[2], /^E(NONE|DAMAGED|MORE)$/); assert.equal(out[3], 'ENONE'); assert.deepEqual(v.faults, [])
    })
})

describe('a picture from before still opens', { concurrency: 1, skip: skip('old') }, () => {
    const TEXT = 'An old picture, made up. é🙂', WORDS = 'maple otter lemon ridge cobalt wind', on = (page, id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: WAIT }), old = async name => picture(await readFile(path.join(ROOT, 'tests/old-pictures', name + '.jpg')), 'x.jpg', 'image/jpeg')
    test('a drawing above a strip, the lake, a QR code, and the picture of a public key', async () => {
        const v = await visitor(), { page } = v
        for (const [name, words] of [['send-open-saturn'], ['send-passphrase-blossom', WORDS], ['secret-open-alpine'], ['secret-passphrase-lake', WORDS], ['secret-passphrase-qr', WORDS]]) {
            await go(page, '/secret/'); await on(page, 'open'); await page.setInputFiles('#file', await old(name)); if (words) { await on(page, 'ask'); await page.fill('#phrase', words); await page.click('#ask-button') } await on(page, 'read'); assert.equal(await page.textContent('#read-text'), TEXT, name)
        }
        for (const name of ['send-person-monarch', 'send-person-helix']) { await toOpen(page); await page.setInputFiles('#open-picture', await old(name)); await says(page, '#no-key', new RegExp(lamp.fingerprint)) }
        await toOpen(page); await page.setInputFiles('#open-picture', await old('key-public')); await says(page, '#open-box', /picture of a public key/)
        const got = await page.evaluate(async b64 => { const { inPicture } = await import('/assets/app/picture.js'); return (await inPicture(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x.jpg', { type: 'image/jpeg' }))).text }, (await old('key-public')).buffer.toString('base64')); assert.equal(got, lamp.publicKey); assert.deepEqual(v.faults, [])
    })
})

describe('pictures from strangers', { concurrency: 1, skip: skip('strangers') }, () => {
    test('noise, a wall of corner marks, a card that is painted over, a tiny one and an empty one: never bytes, never an error of the code', async () => {
        const v = await lab(), out = await v.page.evaluate(async () => {
            const { E, ALL, card, canvas, random } = lab, out = {}, run = (name, c) => { const got = E.readCards(c.getContext('2d').getImageData(0, 0, c.width, c.height)); out[name] = [got.status, got.found.length] }
            for (const side of [1000, 4096]) {
                const [c, x] = canvas(side, side), i = x.createImageData(side, side); for (let k = 0; k < i.data.length; k++) i.data[k] = k % 4 === 3 ? 255 : Math.random() * 256; x.putImageData(i, 0, 0); run('noise ' + side, c)
                x.fillStyle = '#000'; x.fillRect(0, 0, side, side); for (let a = 22; a < side; a += 44) for (let b = 22; b < side; b += 44) for (const [r, col] of [[17.5, '#fff'], [12.5, '#000'], [7.5, '#fff']]) { x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() } run('wall ' + side, c)
            }
            for (const d of ALL) { const c = card(random(900), d, 0), x = c.getContext('2d'); x.resetTransform(); x.fillStyle = '#805030'; x.fillRect(130, 380, 940, 760); run(d.id + ' painted over', c) }
            run('empty', canvas(1200, 1500)[0]); run('1 x 1', canvas(1, 1)[0]); run('1 x 4000', canvas(1, 4000)[0]); return out
        })
        const none = ['none', 0], damaged = ['damaged', 0], refused = ['refused', 0]; for (const [name, got] of Object.entries(out)) if (/^(noise|wall)/.test(name)) assert.ok(['none', 'refused'].includes(got[0]) && !got[1], `${name}: ${got}`)
        assert.deepEqual([out['wall 4096'], out.empty, out['1 x 1'], out['1 x 4000'], ...ALL.map(d => out[d.id + ' painted over'])], [refused, none, none, none, ...ALL.map(() => damaged)]); assert.deepEqual(v.faults, [])
    })
    test('two hard pictures: the reader comes to the right drawing with hardly a wrong guess, so a slow phone has the time for it too', async () => {
        const v = await lab()          // it stops after 4 seconds. The balloon was guess 113, and with the processor five times slower that is too late (Issues__Send #534). It stops for the page before each guess, and those stops are counted, not the seconds
        for (const name of ['balloon', 'alpine']) {
            const [steps, status, bytes, high] = await v.page.evaluate(async b => {
                const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))])), [c, x] = lab.canvas(i.width, i.height); x.drawImage(i, 0, 0); const work = lab.E.reading(x.getImageData(0, 0, c.width, c.height), { milliseconds: 60000 }); let n = 0, r
                while (!(r = work.next()).done) n++; return [n, r.value.status, r.value.found[0]?.length, c.height]
            }, (await readFile(path.join(ROOT, 'tests/small-pictures', name + '.jpg'))).toString('base64'))
            const plans = [...READ.map(d => [d, SIZES]), [BAND, BAND_SIZES]].flatMap(([d, sizes]) => sizes.map(size => howMany(rowsOf(d.patches, size)) >> 2)), fewest = high / 10 + plans.length + plans.filter(coded => coded >= 71).length
            assert.equal(status, 'ok'); assert.ok(bytes > 1500); assert.ok(steps < fewest + 20, `${name}: ${steps} steps, and ${fewest} are enough`)          // the rows with the corners, each plan made, each with room looked at, and then the guesses
        }
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('no time left stops it; two cards with two secrets are both seen, and neither opens; the same one twice does', async () => {
        const v = await lab(), out = await v.page.evaluate(async () => {
            const { E, ALL, card, canvas, random, read, same } = lab, a = random(200), b = random(200), two = (p, q) => { const [c, x] = canvas(1700, 1100); x.drawImage(p, 20, 50, 800, 1000); x.drawImage(q, 860, 50, 800, 1000); return c }, one = card(a, ALL[0], 0), px = one.getContext('2d').getImageData(0, 0, 1200, 1500)
            return { late: E.readCards(px, { milliseconds: -1 }).status, two: await read(two(one, card(b, ALL[1], 1))), twice: same(await read(two(one, card(a, ALL[1], 2))), a) }
        })
        assert.deepEqual(out, { late: 'refused', two: 'ETWO', twice: true })
    })
    test('too much for a drawing: it says so, and draws nothing', async () => {
        const v = await lab(); for (const n of [2601, 5000, 70000]) assert.equal(await v.page.evaluate(n => { try { lab.card(new Uint8Array(n).fill(7), lab.ALL[0], 0); return 'drawn' } catch (e) { return e.code } }, n), 'ESIZE')
    })
})

describe('the pages', { concurrency: 1, skip: skip('pages') }, () => {
    test('our logo is on every card, and another name takes the place of all of it, also of the bird (issue 348)', async () => {
        const v = await lab(), got = await v.page.evaluate(() => {
            const shapes = [], ink = [], P = window.Path2D, f = CanvasRenderingContext2D.prototype.fillText; window.Path2D = class extends P { constructor(d) { super(d); shapes.push(d) } }; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { ink.push(t); return f.call(this, t, ...a) }
            const words = { title: 'A secret for you', who: 'Made up.', how: '', note: '', until: '' }, one = (drawing, more) => { shapes.length = ink.length = 0; lab.E.drawCard(document.createElement('canvas'), { bytes: lab.random(90), drawing, words: { ...words, ...more } }); return [shapes.length, ink.includes('Marram'), ink.includes('send.sgit.ai')] }
            return lab.ALL.map(d => [one(d), one(d, { brand: 'Marram', site: 'marram.example' })])
        })
        for (const g of got) assert.deepEqual(g, [[10, false, true], [0, true, false]]); assert.deepEqual(v.faults, [])
    })
    test('no picture that a page makes has a block of code below a drawing: the reader of strips and the reader of QR codes find nothing in it', async () => {
        const v = await visitor(), { page } = v, others = png => page.evaluate(async b64 => { const [{ loadPicture }, { default: strip }, { default: qr }] = await Promise.all([import('/assets/secret/picture.mjs'), import('/assets/secret/kinds/strip.mjs'), import('/assets/secret/kinds/qr.mjs')]), p = await loadPicture(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x.png', { type: 'image/png' })), look = k => { try { return k.read(p).length ?? 0 } catch (e) { return e.code } }; return [look(strip), await qr.read(p).then(x => x.length, () => 0)] }, png.toString('base64'))
        await toSend(page); await asSecret(page); await page.fill('#secret-text', 'made up'); await choice(page, 'input[name=who][value=passphrase]'); await lockedText(page); const one = (await saved(page, () => page.click('#save-picture'))).body; assert.deepEqual(await others(one), [0, 0])
        await go(page, '/secret/share/'); await page.waitForSelector('#make:not([hidden])', { timeout: WAIT }); await page.fill('#secret', 'made up'); await page.locator('#art-picker [name=artwork]').nth(1).check(); await page.locator('#art-picker [name=mood]').nth(1).check(); await ready(page); assert.match(await page.getAttribute('#card', 'alt'), /butterfly with open wings[\s\S]*Right side first/); assert.deepEqual(await others((await takePicture(page)).body), [0, 0])
        await keyFromBackup(page); await page.click('#public-picture');          // a key outside of a persona: its picture is the open lock (#843 c)
        const card = await saved(page, () => page.click('#save-public-picture')); assert.deepEqual(await others(card.body), [0, 0]); assert.match(await page.locator('.as-picture canvas').getAttribute('aria-label'), /Give this to anybody[\s\S]*Start above the face/); assert.deepEqual(v.faults, [])
    })
    test('the choice shows only drawings that carry the data, and the names of their colours; the arrow keys work, light and dark, at 390 pixels', async () => {
        for (const colorScheme of ['light', 'dark']) {
            const v = await visitor({ colorScheme, viewport: { width: 390, height: 844 } }), { page } = v; await toSend(page); await asSecret(page); await page.fill('#secret-text', 'made up'); await lockedText(page); await page.click('#drawings summary'); await page.waitForSelector('#drawings [name=mood]')
            const names = async s => (await page.locator(s).allInnerTexts()).map(t => t.trim()); assert.deepEqual(await names('#drawings .art-grid label'), DRAWINGS.map(d => d.name)); assert.deepEqual(await names('#drawings .pick label'), DRAWINGS[0].moods.map(m => m.name))
            await page.locator('#drawings [name=artwork]').first().focus(); await page.keyboard.press('ArrowRight'); await says(page, '#picture-says', /other drawing now/); assert.match(await page.getAttribute('#secret-picture', 'aria-label'), /butterfly/); assert.deepEqual(await names('#drawings .pick label'), DRAWINGS[1].moods.map(m => m.name)); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(v.faults, [])
        }
    })
})
