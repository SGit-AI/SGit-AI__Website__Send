/* test_file_changed.mjs: somebody chooses a file, saves it again, and then sends it (Issues__Send #749). The browser does not read it any more. The page says what to do, and choosing the same file once more works.
 *   node --test tests/test_file_changed.mjs          the settings are those of browser.mjs */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { WAIT, start, end, visitor, go, toSend } from './browser.mjs'
import { pt } from './lang.mjs'

const SAYS = 'This file was changed or moved after you chose it. Choose it once more.'
let dir; before(async () => { await start(); dir = await mkdtemp(path.join(tmpdir(), 'changed-')) }); after(async () => { await rm(dir, { recursive: true }); await end() })
const told = (p, words) => p.waitForFunction(w => document.querySelector('#progress')?.innerText.startsWith(w), words, { timeout: WAIT })
const choose = async (p, f, via) => { await p.setInputFiles('#file', f); await p.waitForTimeout(1200); await p.evaluate(v => { document.querySelector('#more').open = true; document.querySelector(`input[name=via][value=${v}]`).click() }, via); await p.waitForTimeout(800) }

for (const [name, at, via, more, words] of [['in a picture', '/send/', 'picture', {}, () => SAYS], ['by a link', '/send/', 'transfer', { token: true }, () => SAYS], ['in Portuguese', '/pt/send/', 'picture', {}, () => pt(SAYS)]]) test(`saved again before it goes, ${name}: said in our words, and the same file goes when it is chosen again`, async () => {
    const f = path.join(dir, `plan-${via}.txt`), v = await visitor(more), p = v.page; await writeFile(f, 'one'); await toSend(p); if (at !== '/send/') { await go(p, at); await p.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0, null, { timeout: WAIT }) } await choose(p, f, via); await writeFile(f, 'two is longer'); await p.click('#go'); await told(p, words())
    assert.doesNotMatch(await p.innerText('#progress'), /permission|reference/); assert.equal(await p.inputValue('#file'), '', 'else the browser gives the old file once more'); await choose(p, f, via); await p.click('#go'); await p.waitForSelector('#file-picture, #file-card', { timeout: WAIT }); assert.deepEqual(v.faults, []); await v.context.close()
})
test('moved away: the same sentence', async () => { const f = path.join(dir, 'moved.txt'), v = await visitor(), p = v.page; await writeFile(f, 'one'); await toSend(p); await choose(p, f, 'picture'); await rename(f, f + '.old'); await p.click('#go'); await told(p, SAYS); await v.context.close() })
test('into a vault', async () => {          // as choose() does: the browser notes a little later how the file was. Written before that, it sends the new file whole, never half of each
    const f = path.join(dir, 'vault.txt'), v = await visitor({ token: true }), p = v.page; await writeFile(f, 'one'); await go(p, '/vaults/'); await p.fill('#new-name', 'Made up'); await p.click('#create'); await p.waitForSelector('#add-files', { state: 'attached', timeout: WAIT }); await p.setInputFiles('#add-files', f); await p.waitForTimeout(1200); await writeFile(f, 'two is longer'); await p.click('#add'); await told(p, SAYS); assert.equal(await p.inputValue('#add-files'), '')
    await p.setInputFiles('#add-files', f); await p.click('#add'); await p.waitForFunction(() => document.querySelector('#files')?.textContent.includes('vault.txt'), null, { timeout: WAIT }); await v.context.close()
})
