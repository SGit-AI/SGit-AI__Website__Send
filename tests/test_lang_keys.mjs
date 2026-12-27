/* test_lang_keys.mjs: /pt/send/, /pt/keys/ and /pt/contacts/ (Issues__Send #581): a key made, saved and deleted, the keyring, the badges, everything removed, and a contact added, compared, renamed and
 * removed. No English word is on any screen, nor in a question of the browser, and a name that somebody chose stays as it is, also when it is a word of ours.
 *
 *   node --test tests/test_lang_keys.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, agentFile, choice, end, go, look, picture, saved, start, visitor } from './browser.mjs'
import { english, pt } from './lang.mjs'

before(start); after(end)
const PT = { locale: 'pt-PT', viewport: { width: 390, height: 844 } }, OURS = ['Saturn', 'Monarch', 'Alpine', 'Liftoff', 'Blossom', 'Double helix', 'Balloon', 'zip', 'Lamp', 'Crumb', 'Knot', 'GitHub', 'Claude']
const visit = async (at, options = {}) => { const v = await visitor({ ...PT, ...options }); await go(v.page, '/pt' + at); await v.page.waitForLoadState('networkidle'); return v }
const unfold = async page => { for (let i = 0; i < 2; i++) for (const d of await page.locator('main details:not([open]):visible > summary').all()) await d.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(400) }
const none = async (page, where, ...theirs) => { const left = await english(page, ...OURS, ...theirs, ...await page.locator('.mono, [translate=no]').allTextContents()); if (process.env.COLLECT) return left.length && console.log('LEFT', where, JSON.stringify(left)); assert.deepEqual(left, [], where) }
/** The last question of the browser itself, which is no part of the page. */
const asked = (v, en, ...x) => assert.ok(v.asked.startsWith(pt(en, ...x)), v.asked)

test('/send/: the page, a secret and a file', async () => {
    const v = await visit('/send/', { token: true }), { page } = v; await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0, null, { timeout: WAIT }); await unfold(page); await none(page, 'the page'); await page.setInputFiles('#send-form #file', { name: 'Copy.txt', mimeType: 'text/plain', buffer: Buffer.from('Save it') }); await page.waitForTimeout(1500); await unfold(page); await none(page, 'a file', 'Copy.txt', 'Save it')
    await choice(page, 'input[name=via][value=transfer]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }); await page.waitForTimeout(1500); await none(page, 'it is ready', 'Copy.txt', 'Save it')
    await go(page, '/pt/keys/'); await page.waitForLoadState('networkidle'); await unfold(page); await none(page, 'the keyring with a file', 'Copy.txt', 'test'); await page.locator('[id^=make-picture]').first().click(); await page.waitForSelector('.keys-picture-place img', { timeout: WAIT }); await page.waitForTimeout(500); await none(page, 'its picture', 'Copy.txt', 'test')
    await page.locator('[data-revoke]').click(); await page.waitForFunction(() => document.querySelector('#progress').textContent, null, { timeout: WAIT }); await none(page, 'stopped', 'Copy.txt', 'test'); await page.locator('[data-remove]').first().click(); asked(v, 'Forget this entry on this device? There is no other copy unless you exported one.')
    assert.deepEqual(v.faults, []); await v.context.close()
})
test('/keys/: a key is made, its backup saved, and the key deleted; badges; and everything removed', async () => {
    const v = await visit('/keys/'), { page } = v; await unfold(page); await none(page, 'no key yet'); await page.click('#make-key'); await page.waitForSelector('#save-backup', { timeout: WAIT }); await none(page, 'the words'); await saved(page, () => page.click('#save-backup')); await page.waitForTimeout(800); await unfold(page); await none(page, 'the key')
    await page.locator('#this-device button').first().click(); await page.waitForTimeout(500); await none(page, 'what will be gone'); await page.click('#remove-no'); await page.waitForTimeout(300)
    await page.getByRole('button', { name: pt('Delete this key') }).click(); await page.waitForTimeout(800); assert.ok(v.asked.startsWith(pt('Delete the key {} from this browser?', '\u0000').split('\u0000')[0]), v.asked); await none(page, 'deleted')
    await page.locator('#this-device button').first().click(); await page.waitForTimeout(300); if (await page.isVisible('#remove-yes')) await page.click('#remove-yes'); await page.waitForTimeout(1500); await none(page, 'everything removed'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('/contacts/: somebody is added with a name that is a word of ours, compared, renamed, saved in a file and removed', async () => {
    const v = await visit('/contacts/'), { page } = v, name = 'Keys'; await unfold(page); await none(page, 'nobody yet'); await page.fill('#key-text', 'hello'); await page.waitForTimeout(500); await none(page, 'no key'); await page.setInputFiles('#key-picture', picture(await agentFile('crumb/private-key.png'))); await page.waitForTimeout(1500); await none(page, 'a private key')
    await page.setInputFiles('#key-picture', picture(await agentFile('lamp/public-key.png'))); await page.waitForSelector('#new-name', { timeout: WAIT }); await none(page, 'whose key'); await page.fill('#new-name', name); await page.click('#keep'); await page.getByRole('button', { name: pt('Rename {}', name) }).waitFor({ timeout: WAIT }); await page.waitForTimeout(500); await unfold(page); await none(page, 'in the list', name)
    await page.getByRole('button', { name: pt('Rename {}', name) }).click(); await none(page, 'another name', name); await page.getByRole('button', { name: pt('Leave it') }).click(); const file = await saved(page, () => page.click('#export')); await none(page, 'saved', name)
    await page.getByRole('button', { name: pt('Remove {}', name) }).click(); await page.waitForTimeout(500); asked(v, 'Remove {} from your contacts?', name); await none(page, 'removed', name)
    await page.setInputFiles('#team-file', { name: file.name, mimeType: 'application/json', buffer: file.body }); await page.waitForTimeout(1200); await none(page, 'the file of a team', name); await page.setInputFiles('#import-file', { name: file.name, mimeType: 'application/json', buffer: file.body }); await page.waitForTimeout(1200); await none(page, 'brought back', name); assert.deepEqual(v.faults, []); await v.context.close()
})
for (const at of ['/send/', '/keys/', '/contacts/']) for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) test(`${at} looks right: ${name}`, async () => {
    for (const colorScheme of ['light', 'dark']) { const v = await visit(at, { viewport, colorScheme }); await look(v.page, `pt${at.replaceAll('/', '-')}${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close() }
})
