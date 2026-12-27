/* test_backup_restore.mjs: a backup saved in a swap comes back (Issues__Send #574). That file holds two blocks, the key that encrypts and then the signing key;
 * from v0.1.49 the page took the last block and said "This file is not a backup of a key". Whole way: save it in a swap, clear the browser, bring it back on
 * /keys/, and open a secret encrypted for that key. Also: a file with only the signing block, and wrong words with two blocks. Every name and word is made up.
 *   node --test tests/test_backup_restore.mjs   (see browser.mjs) */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import * as M from './browser.mjs'

const { WAIT } = M, dir = mkdtempSync(path.join(tmpdir(), 'backup-')), at = f => path.join(dir, f), SECRET = 'A made-up door code: 4711'
const keys = page => page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list()).map(k => ({ fingerprint: k.fingerprint, publicText: k.publicText, card: !!k.card })))
const compare = page => page.evaluate(async () => { const [k] = await (await import('/assets/app/keystore.js')).myKeys.list(), kc = await import('/assets/secret/key-card.mjs'); return k?.card ? (await kc.readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).compare : null })
const letters = (...a) => execFileSync('node', [path.join(M.ROOT, 'website/static/test-agents/letters.mjs'), ...a], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir } })
const withoutBlock = (text, which) => { const lines = text.split('\n'), at = lines.map((l, i) => /^s\.\S+$/.test(l) ? i : -1).filter(i => i >= 0)[which]; return lines.filter((_, i) => i !== at).join('\n') }
let file = '', words = '', made = null, before1 = null
/** On /keys/: the backup form with this file and these words. Gives what the form said. */
async function restore(page, name, text, phrase, cardName = '') {          // the name is asked only for a file with two blocks
    writeFileSync(at(name), text); await M.go(page, '/keys/'); await page.locator('summary', { hasText: 'I have a backup of my key' }).click()
    await page.setInputFiles('#backup-file', at(name)); await page.fill('#backup-phrase', phrase); const two = (text.match(/^s\.\S+$/gm) ?? []).length > 1; await page.waitForFunction(t => document.getElementById('backup-name-box').hidden === !t, two, { timeout: WAIT }); if (cardName) await page.fill('#backup-name', cardName); await page.click('button:has-text("Bring my key back")')
    for (let i = 0; i < 150; i++) { const said = (await page.textContent('#backup-says')).trim(); if ((await keys(page)).length || (said && !said.startsWith('Opening the backup'))) break; await page.waitForTimeout(200) }
    return (await page.textContent('#backup-says')).trim()
}

before(async () => {
    await M.start(); const { page, context } = await M.visitor(); await M.go(page, '/'); await page.waitForSelector('#paste-button:not(.waits)', { timeout: WAIT })
    await page.click('#swap-keys'); await page.waitForSelector('#swap-first-name', { timeout: WAIT }); await page.fill('#swap-first-name', 'Fern Made-Up'); await page.click('#swap-make')
    await page.waitForSelector('#swap-picture img', { timeout: WAIT }); writeFileSync(at('fern.png'), (await M.saved(page, () => page.click('#save-card'))).body); before1 = await compare(page)
    await page.waitForSelector('#swap-save-backup', { timeout: WAIT }); file = String((await M.saved(page, () => page.click('#swap-save-backup'))).body)
    await page.waitForSelector('#swap-backup .words', { timeout: WAIT }); words = (await page.textContent('#swap-backup .words')).trim(); [made] = await keys(page); await context.close()
    letters('key', 'wren', 'Wren Made-Up'); writeFileSync(at('t.txt'), 'Made-up: see you at four'); letters('write', 'wren', 'fern.png', 't.txt', 'old-letter.png')          // a letter for the card, written before the clear
})
after(async () => { rmSync(dir, { recursive: true, force: true }); await M.end() })

test('the file of a swap holds two blocks: the key, then the signing key', () => { assert.equal(file.match(/^s\.\S+$/gm)?.length, 2) })
test('a cleared browser brings the key back from it on /keys/, and opens a secret that was encrypted for that key', async () => {
    const { page, context } = await M.visitor(); assert.equal(await restore(page, 'key-only.txt', withoutBlock(file, 1), words), ''); assert.deepEqual(await keys(page), [{ ...made, card: false }], 'a file with the key block alone: the key, and no card')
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
test('the file of a swap asks for a name, because it brings the card back too', async () => {
    const { page, context } = await M.visitor(); assert.equal(await restore(page, 'two.txt', file, words), 'This file brings your card back too. Type the name for it first: your contacts keep the name that they gave you.'); assert.deepEqual(await keys(page), []); await context.close()
})
test('with a name, the whole card comes back: the same number, a letter written before the clear opens, and its signing key cannot be taken out', async () => {
    const { page, context } = await M.visitor(); await restore(page, 'two.txt', file, words, 'Fern Again')
    for (let i = 0; i < 50 && !(await page.locator('#backup-card-says').count()); i++) await page.waitForTimeout(200)
    assert.equal(await page.textContent('#backup-card-says'), 'Your card is back too. Letters written for it open again.'); assert.deepEqual(await keys(page), [{ ...made, card: true }]); assert.equal(await compare(page), before1, 'the same card for everybody')
    assert.equal(await page.evaluate(async () => { const [k] = await (await import('/assets/app/keystore.js')).myKeys.list(); try { await crypto.subtle.exportKey('pkcs8', k.signingKey); return 'taken out' } catch { return 'kept in' } }), 'kept in')
    await M.go(page, '/open/'); await page.setInputFiles('#open-picture', M.picture(Buffer.from(readFileSync(at('old-letter.png'))), 'old-letter.png')); await page.waitForSelector('#letter-text, #letter-wrong', { timeout: WAIT })
    assert.equal(await page.textContent('#letter-text'), 'Made-up: see you at four'); await context.close()
})
test('when your contacts know another card of yours, the card in the file is not kept: the key comes back, and the page says so', async () => {
    const { page, context } = await M.visitor(); await M.go(page, '/keys/')
    await page.evaluate(async publicText => (await import('/assets/app/keystore.js')).contacts.put({ fingerprint: 'sha256:0000000000000001', publicText, name: 'Gus Made-Up', from: 'a test', mineCard: 'ff'.repeat(16), created: new Date().toISOString() }), M.agents[0].publicKey)          // a contact who has another card of mine
    await restore(page, 'two.txt', file, words, 'Fern Again'); for (let i = 0; i < 50 && !(await page.locator('#backup-card-says').count()); i++) await page.waitForTimeout(200)
    assert.equal(await page.textContent('#backup-card-says'), 'The signing half in this file does not make the card that your contacts have, so it was not kept. The key is back; swap with your contacts again.')
    assert.deepEqual(await keys(page), [{ ...made, card: false }]); assert.equal(await page.evaluate(async () => (await (await import('/assets/app/keystore.js')).myKeys.list())[0].signingKey ?? null), null, 'no signing key kept'); await context.close()
})
