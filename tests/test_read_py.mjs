/* test_read_py.mjs: read.py, the reader of our pictures for Python with nothing to install (Issues__Send #683, part 2).
 *
 *   node --test tests/test_read_py.mjs          PART=answers or values runs one part
 *
 * answers: every picture of /agents/read/answers/, and the older ones, by Python that finds no package (-I -S). values: its AES-GCM, RSA-OAEP, P-256, PNG and JPEG against the known values of the
 * standards and against cryptography and pillow; pictures with random damage; and its drawings are the ones of the site. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import os from 'node:os'
import { parts, stop } from './stop.mjs'
import * as maker from './nine/maker.mjs'

const { skip } = parts('answers', 'values'), ROOT = path.resolve(import.meta.dirname, '..'), at = f => path.join(ROOT, f), run = promisify(execFile)
const PICTURES = at('website/static/agents/read/pictures'), py = (...a) => run('python3', ['-B', ...a], { maxBuffer: 1e7 }).catch(e => assert.fail(`${e.stdout}\n${e.stderr}`))
if (!skip('values')) try { execFileSync('python3', ['-c', 'import cryptography, PIL'], { stdio: 'ignore' }) } catch { stop('python3 with cryptography and pillow is not here') }

test('every picture has its answer, with no package', { skip: skip('answers'), timeout: 600000 }, async () => {
    const { stdout } = await py(at('tests/read-py/answers.py'), PICTURES, at('website/static/test-agents/lamp/private-key.png'), at('tests/old-pictures'), at('tests/letters-pictures'))
    assert.match(stdout, /\n71 runs, 0 wrong\n$/)
})
test('the known values, and what the packages make', { skip: skip('values'), timeout: 300000 }, async () => { assert.match((await py(at('tests/read-py/values.py'))).stdout, /JPEG with grey alone\n42 ok\n$/) })
test('pictures with random damage end with a reason, in time', { skip: skip('values'), timeout: 300000 }, async () => { assert.match((await py(at('tests/read-py/damage.py'), PICTURES, '20')).stdout, /none with another end/) })
test('it has the drawings of the site', { skip: skip('values') }, async () => {
    const { stdout } = await run('python3', ['-B', '-c', `import importlib.util, json, sys
s = importlib.util.spec_from_file_location('r', sys.argv[1]); r = importlib.util.module_from_spec(s); s.loader.exec_module(r); d = json.load(open(sys.argv[2]))
print(json.dumps([r.SIZES == d['sizes'], [[[list(a), list(b)] for a, b in p] for p in r.plans()] == [[[a, b] for a, b in x['patches']] for x in d['drawings']], r.BAND[1] == d['band']['sizes']]))`, at('website/static/agents/read/read.py'), at('website/static/agents/read/drawings.json')])
    assert.deepEqual(JSON.parse(stdout), [true, true, true])
})
test('what holds a key by its name inside is never printed: what sets up Messages, a vault key, the key of a persona, also signed (security)', { skip: skip('answers'), timeout: 300000 }, async () => {
    const maker = await import('./nine/maker.mjs'), dir = mkdtempSync(path.join(os.tmpdir(), 'read-py-')), VALUE = 'made-up-value-0123456789'
    try {
        const says = async (text, name) => { const f = path.join(dir, 'a.png'); writeFileSync(f, maker.card1080(maker.secret(text, { name }))); return run('python3', ['-B', '-I', '-S', at('website/static/agents/read/read.py'), f]).then(r => r.stdout, e => `${e.stdout}${e.stderr}`) }
        assert.match(await says(VALUE, ''), /made-up-value/, 'a message is shown'); assert.match(await says(`cmVj\nY2FyZA\n\n${VALUE}`, 'signed-card'), /made-up-value/)
        for (const inner of ['feedback', 'says', 'private-key', 'signing-key', 'feedback-abcd']) for (const [text, name] of [[VALUE, inner], [`cmVj\n${inner}\n${VALUE}`, 'signed'], [`cmVj\nY2FyZA\n${inner}\n${VALUE}`, 'signed-card'], [`cmVj\nsigned-card\ncmVj\nY2FyZA\n${inner}\n${VALUE}`, 'signed']]) { const out = await says(text, name); assert.match(out, /There is a key in this, and not a message|damaged/, `${name} ${inner}`); assert.ok(!out.includes(VALUE), `${name} ${inner}`) }
    } finally { rmSync(dir, { recursive: true, force: true }) }
})
/* What is signed (Issues__Send #683, #816): send.mjs signs, and maker.mjs puts in the key card of the sender, as our page does. Before v0.2.83 a file that was signed was "damaged", and a card was shown as if it were the message. */
test('a signed message and a signed file, with and without the key card of the sender', { skip: skip('answers'), timeout: 120000 }, async () => {
    const room = mkdtempSync(path.join(tmpdir(), 'signed-')), f = n => path.join(room, n), TEXT = 'Made up: the canoe is blue.\nMaré alta às 9. é🙂', put = (n, b) => { writeFileSync(f(n), b); return f(n) }
    const send = (...a) => run('node', [at('website/static/test-agents/send.mjs'), ...a], { cwd: room }), read = async (...a) => { const r = await run('python3', ['-I', '-S', '-B', at('website/static/agents/read/read.py'), ...a], { cwd: room }).catch(e => e); return { code: r.code ?? 0, out: r.stdout + r.stderr } }
    try {
        put('text.txt', TEXT); await send('persona', 'new', 'Ana, made up', '--to', 'ana.persona', '--card', 'ana.png'); await send('persona', 'new', 'Rui, made up', '--to', 'rui.persona', '--card', 'rui.png')
        await send('secret', 'text.txt', '--for', 'rui.png', '--persona', 'ana.persona', '--to', 'message.png'); await send('file', 'text.txt', '--for', 'rui.png', '--persona', 'ana.persona', '--to', 'file.png')
        const message = await read('message.png', 'rui.persona'); assert.equal(message.code, 0, message.out); assert.ok(message.out.includes(TEXT)); assert.match(message.out, /cannot check/)
        mkdirSync(f('out')); const file = await read('file.png', 'rui.persona', '--save', 'out'); assert.equal(file.code, 0, file.out); assert.match(file.out, /cannot check/); assert.equal(readFileSync(f('out/received-text.txt'), 'utf8'), TEXT)
        const record = 'R'.repeat(144), card = 'C'.repeat(900), made = (name, text) => put('made.png', maker.card1080(maker.secret(text, { name })))
        const along = await read(made('signed-card', [record, card, '', TEXT].join('\n'))); assert.equal(along.code, 0, along.out); assert.ok(along.out.includes(TEXT)); assert.match(along.out, /cannot check.*key card/s); assert.ok(!along.out.includes('RRRR') && !along.out.includes('CCCC'), 'only the message is shown')
        for (const [name, lines] of [['signed-card', [record, card, 'signed', TEXT]], ['signed-card', [record, '', '', 'cut']], ['signed-card', [record, card]], ['signed', [record, 'signed-card', TEXT]]]) { const r = await read(made(name, lines.join('\n'))); assert.equal(r.code, 1, r.out); assert.match(r.out, /damaged/); assert.ok(!r.out.includes('=====')) }
        const raw = maker.rnd(32), key = raw.toString('base64url')
        const saves = async (lines, to) => { mkdirSync(f(to)); return read(put('made.png', maker.filePic('made.txt', Buffer.from(TEXT), { key: raw, inside: { name: 'file', text: lines.join('\n') } }).pic.png()), '--save', to) }
        const three = await saves(['3', 'in.', key, record, card], 'three'); assert.equal(three.code, 0, three.out); assert.match(three.out, /key card/); assert.equal(readFileSync(f('three/received-made.txt'), 'utf8'), TEXT); assert.ok(!three.out.includes(key))
        for (const [to, lines, says] of [['a', ['4', 'in.', key, record], /newer version/], ['b', ['2', 'g.' + 'a'.repeat(30), key, record], /damaged/], ['c', ['1', 'in.', key], /damaged/], ['d', ['2', 'in.', key, record, card], /damaged/]]) { const r = await saves(lines, to); assert.equal(r.code, 1, r.out); assert.match(r.out, says); assert.ok(!r.out.includes(key)) }
    } finally { rmSync(room, { recursive: true, force: true }) }
})
