/* test_backup_restore.mjs: a backup saved in a swap comes back (Issues__Send #574). That file holds two blocks, the key that encrypts and then the signing key;
 * from v0.1.49 the page took the last block and said "This file is not a backup of a key". Whole way: save it in a swap, clear the browser, bring it back on
 * /keys/, and open a secret encrypted for that key. Also: a file with only the signing block, and wrong words with two blocks. Every name and word is made up.
 *   node --test tests/test_backup_restore.mjs   (see browser.mjs) */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as M from './browser.mjs'

const { WAIT } = M, dir = mkdtempSync(path.join(tmpdir(), 'backup-')), at = f => path.join(dir, f), SECRET = 'A made-up door code: 4711'
const keys = page => page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).map(k => ({ fingerprint: k.fingerprint, publicText: k.publicText })))
let file = '', words = '', made = null
/** On /keys/: the backup form with this file and these words. Gives what the form said. */
async function restore(page, name, text, phrase) {
    writeFileSync(at(name), text); await M.go(page, '/keys/'); await page.locator('summary', { hasText: 'I have a backup of my key' }).click()
    await page.setInputFiles('#backup-file', at(name)); await page.fill('#backup-phrase', phrase); await page.click('button:has-text("Bring my key back")')
    for (let i = 0; i < 150; i++) { const said = (await page.textContent('#backup-says')).trim(); if ((await keys(page)).length || (said && !said.startsWith('Opening the backup'))) break; await page.waitForTimeout(200) }
    return (await page.textContent('#backup-says')).trim()
}

before(async () => {
    await M.start(); const { page, context } = await M.visitor(); await M.go(page, '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
    await page.click('#swap-keys'); await page.waitForSelector('#swap-first-name', { timeout: WAIT }); await page.fill('#swap-first-name', 'Fern Made-Up'); await page.click('#swap-make')
    await page.waitForSelector('#swap-save-backup', { timeout: WAIT }); file = String((await M.saved(page, () => page.click('#swap-save-backup'))).body)
    await page.waitForSelector('#swap-backup .words', { timeout: WAIT }); words = (await page.textContent('#swap-backup .words')).trim(); [made] = await keys(page); await context.close()
})
after(async () => { rmSync(dir, { recursive: true, force: true }); await M.end() })

test('the file of a swap holds two blocks: the key, then the signing key', () => { assert.equal(file.match(/^s\.\S+$/gm)?.length, 2) })
test('a cleared browser brings the key back from it on /keys/, and opens a secret that was encrypted for that key', async () => {
    const { page, context } = await M.visitor(); assert.equal(await restore(page, 'two.txt', file, words), ''); assert.deepEqual((await keys(page)).map(k => k.fingerprint), [made.fingerprint])
    const { publicKey: to } = await M.send.keys.readPublicKey(made.publicText), sealed = M.send.secret.toText(await M.send.secret.seal({ text: SECRET, opens: 'person', to, endsAt: null }))
    await M.go(page, `/open/#${sealed}`); await page.waitForSelector('#reveal', { timeout: WAIT }); for (let i = 0; i < 20 && (await page.innerText('#secret-text')) !== SECRET; i++) { if ((await page.innerText('#secret-text')) === 'Hidden') await page.click('#reveal'); await page.waitForTimeout(200) } assert.equal(await page.innerText('#secret-text'), SECRET); await context.close()
})
test('wrong words, with two blocks in the file, say that it did not open', async () => {
    const { page, context } = await M.visitor(); assert.equal(await restore(page, 'wrong.txt', file, 'made up wrong words for this test only'), 'It did not open. Check each word, and the order.'); assert.deepEqual(await keys(page), []); await context.close()
})
test('a file with only the signing block says what it is, and asks for the older file', async () => {
    const lines = file.split('\n'), first = lines.findIndex(l => /^s\.\S+$/.test(l)), only = lines.filter((_, i) => i !== first).join('\n')
    const { page, context } = await M.visitor(); assert.equal(await restore(page, 'signing.txt', only, words), 'This is the backup of the signing half of a card, saved when an older key got its card. It cannot bring a key back by itself: choose the older backup file of that key, with its own words.'); assert.deepEqual(await keys(page), []); await context.close()
})
