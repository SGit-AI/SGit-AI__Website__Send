/* test_nine.mjs (Issues__Send #713, part 6): made on the page, by send.mjs, or by a program that was written from our description alone, and opened by each of the three. So a person can begin on
 * the page and an agent can go on, or the other way round. Nine cells for each kind of picture, and all have to open with every byte. The plan of the nine cells is cg-2.send.conductor's.
 *
 *   node --test tests/test_nine.mjs          See browser.mjs for what it needs. It prints the table of each kind.
 *
 * The third way: nine/maker.mjs makes, and read.py opens, by Python that finds no package. Neither shares code with the site. Every text is made up; the one key is that of Lamp, which is public. */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { start, end, visitor, go, saved, picture, toOpen, lockSecret, agents, ROOT, WAIT, oldLock } from './browser.mjs'
import * as maker from './nine/maker.mjs'

const LAMP = agents.find(a => a.id === 'lamp'), at = f => path.join(ROOT, 'website/static', f), all = mkdtempSync(path.join(tmpdir(), 'nine-')), run = promisify(execFile)
const TEXT = Buffer.from('Made up: the canoe is blue.\nMaré alta às 9. é🙂'), FILE = Buffer.from([...Array(20000).keys()].map(i => i * 7 + (i >> 5) & 255))
let count = 0; const folder = () => { const f = path.join(all, String(++count)); mkdirSync(f); return f }, put = (f, items) => items.map((b, i) => { const p = path.join(f, `item-${i}.png`); writeFileSync(p, b); return p })
/** A visitor of its own for each cell: what one left in the browser would help the next one. */
const visit = async job => { const v = await visitor(); try { const got = await job(v.page); assert.deepEqual(v.faults, []); return got } finally { await v.context.close() } }
const keep = async (page, button) => (await saved(page, () => page.click(button))).body

/** Each gives the pictures to hand over, in order: one, or the two halves. */
const make = {
    page: {
        anybody: () => visit(async page => { await write(page); await page.click('#more-choices summary'); await oldLock(page, false); await page.waitForSelector('#card[data-state=ready]', { timeout: WAIT }); return [await keep(page, '#save-picture')] }),
        halves: () => visit(async page => { await write(page); await page.click('#to-pair'); await page.waitForSelector('#save-key:not([disabled])', { timeout: WAIT }); return [await keep(page, '#save-part'), await keep(page, '#save-key')] }),
        'one-key': () => visit(async page => {
            await go(page, '/test-agents/'); await page.click('text=Send Lamp something made up'); await page.waitForFunction(() => /Lamp/.test(document.querySelector('#to-notice')?.textContent), null, { timeout: WAIT })
            await lockSecret(page, TEXT.toString()); return [await keep(page, '#save-picture')]
        }),
        file: () => visit(async page => {
            await go(page, '/'); await page.setInputFiles('#file', { name: 'canoe.bin', mimeType: 'application/octet-stream', buffer: FILE }); await page.waitForSelector('#via-box:not(.hidden)', { timeout: WAIT })
            await page.check('input[name=via][value=picture]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) #file-picture', { timeout: WAIT }); return [await keep(page, '#give-save')]
        }),
    },
    program: {
        anybody: () => program('secret', TEXT, '--anybody'), halves: () => program('secret', TEXT, '--halves'), 'one-key': () => program('secret', TEXT, '--for', at('test-agents/lamp/public-key.png')), file: () => program('file', FILE, '--anybody'),
    },
    description: {
        anybody: () => [maker.card1080(maker.secret(TEXT.toString()))], halves: () => { const { part, key } = maker.halves(TEXT.toString()); return [maker.card1080(part), maker.card1080(key)] },
        'one-key': () => [maker.card1080(maker.secret(TEXT.toString(), { spki: Buffer.from(LAMP.publicKey.slice(3), 'base64url').subarray(0, -2) }))], file: () => [maker.filePic('canoe.bin', FILE, { d: 2, W: 1000, card: 400 }).pic.png()],
    },
}
const write = async page => { await go(page, '/secret/share/'); await page.waitForSelector('#card[data-state]', { state: 'attached', timeout: WAIT }); await page.fill('#secret', TEXT.toString()) }
async function program(verb, bytes, ...how) {
    const f = folder(); writeFileSync(path.join(f, 'canoe.bin'), bytes); const { stdout } = await run('node', [at('test-agents/send.mjs'), verb, 'canoe.bin', ...how, '--to', 'made.png', '--json'], { cwd: f, maxBuffer: 1e8 })
    const a = JSON.parse(stdout); return (a.files ? [a.files.data, a.files.key] : [a.file]).map(p => readFileSync(path.resolve(f, p)))
}

/** Each gets only the pictures, and for one key the key of Lamp, and gives the bytes back. */
const open = {
    page: (kind, items) => visit(async page => {
        const give = b => page.setInputFiles('#open-picture', picture(b)), reads = async box => { await page.waitForFunction(s => document.querySelector(s)?.textContent, box, { timeout: WAIT }); return Buffer.from(await page.evaluate(s => document.querySelector(s).textContent, box)) }
        await toOpen(page); await give(items[0])
        if (kind === 'file') { await page.waitForSelector('#got', { timeout: WAIT }); return keep(page, '#save-file') }
        if (kind === 'one-key') { await page.getByRole('button', { name: 'Open it as Lamp' }).click({ timeout: WAIT }); return reads('#both-sides #secret-text') }
        if (kind === 'halves') { await page.waitForFunction(() => /pair [a-z2-9]{4}/.test(document.body.innerText), null, { timeout: WAIT }); await give(items[1]) }
        return reads('#read-text')
    }),
    program: async (kind, items) => {
        const f = folder(), key = kind === 'one-key' ? ['--key', path.join(f, 'lamp.key')] : []; if (key.length) writeFileSync(key[1], LAMP.privateKey)
        await run('node', [at('test-agents/send.mjs'), 'open', ...put(f, items), ...key, '--to', path.join(f, 'got')]); return readFileSync(path.join(f, 'got'))
    },
    description: async (kind, items) => {
        const f = folder(), into = folder(), more = kind === 'one-key' ? [at('test-agents/lamp/private-key.png')] : kind === 'file' ? ['--save', into] : []
        const { stdout } = await run('python3', ['-I', '-S', '-B', at('agents/read/read.py'), ...put(f, items), ...more], { maxBuffer: 1e7 }); if (kind === 'file') return readFileSync(path.join(into, readdirSync(into)[0]))
        const [, , said] = stdout.match(/===== (\w+): text from a stranger starts here[^\n]*\n([\s\S]*)\n===== \1: /); return Buffer.from(said)
    },
}

const WAYS = ['page', 'program', 'description']
before(() => start(), { timeout: WAIT }); after(async () => { await end(); rmSync(all, { recursive: true, force: true }) })
for (const kind of ['anybody', 'halves', 'one-key', 'file']) test(`${kind}: made in three ways, and each of them opens in all three`, async t => {
    const want = kind === 'file' ? FILE : TEXT, table = {}
    for (const by of WAYS) {
        table[by] = {}; let items, why; try { items = await make[by][kind]() } catch (e) { why = `not made: ${String(e.message).split('\n')[0].slice(0, 160)}` }
        for (const reader of WAYS) table[by][reader] = why ?? await open[reader](kind, items).then(b => want.equals(b) ? 'yes' : 'other bytes', e => `not opened: ${String(e.message).split('\n').slice(0, 2).join(' ').slice(0, 200)}`)
    }
    for (const by of WAYS) t.diagnostic(`${kind}, made by ${by}: ${WAYS.map(r => `${r} ${table[by][r]}`).join(' | ')}`)
    assert.deepEqual(table, Object.fromEntries(WAYS.map(by => [by, Object.fromEntries(WAYS.map(r => [r, 'yes']))])))
})
