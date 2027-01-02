/* test_lang_keys.mjs: /pt/send/, /pt/keys/, /pt/contacts/, /pt/sent/, /pt/settings/ and /pt/vaults/ (Issues__Send #581): a key made, saved and deleted, the keyring, the badges, everything removed, and a contact added, compared, renamed and
 * removed. No English word is on any screen, nor in a question of the browser, and a name that somebody chose stays as it is, also when it is a word of ours.
 *
 *   node --test tests/test_lang_keys.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { WAIT, agentFile, choice, end, go, look, picture, saved, start, visitor, keyFromBackup } from './browser.mjs'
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
test('/keys/: a key is made, its persona saved as a file, and the key deleted; badges; and everything removed', async () => {
    const v = await visit('/keys/'), { page } = v; await unfold(page); await none(page, 'no key yet'); await page.click('#make-key'); await page.click('#file-offer summary', { timeout: WAIT }); await none(page, 'the file of the persona'); await saved(page, () => page.click('#save-persona-file'));          // a first key starts the persona, and its file is offered (#843 c)
        await page.waitForTimeout(800); await unfold(page); await none(page, 'the key')
    await page.click('#remove-all'); await page.waitForTimeout(500); await none(page, 'what will be gone'); await page.click('#remove-no'); await page.waitForTimeout(300)
    await page.getByRole('button', { name: pt('Delete this key') }).click(); await page.waitForTimeout(800); assert.ok(v.asked.startsWith(pt('Delete the key {} from this browser?', '\u0000').split('\u0000')[0]), v.asked); await none(page, 'deleted')
    await page.click('#remove-all'); await page.waitForTimeout(300); if (await page.isVisible('#remove-yes')) await page.click('#remove-yes'); await page.waitForTimeout(1500); await none(page, 'everything removed'); assert.deepEqual(v.faults, []); await v.context.close()
})
test('/contacts/: somebody is added with a name that is a word of ours, compared, renamed, saved in a file and removed', async () => {
    const v = await visit('/contacts/'), { page } = v, name = 'Keys'; await unfold(page); await none(page, 'nobody yet'); await page.fill('#key-text', 'hello'); await page.waitForTimeout(500); await none(page, 'no key'); await page.setInputFiles('#key-picture', picture(await agentFile('crumb/private-key.png'))); await page.waitForTimeout(1500); await none(page, 'a private key')
    await page.setInputFiles('#key-picture', picture(await agentFile('lamp/public-key.png'))); await page.waitForSelector('#new-name', { timeout: WAIT }); await none(page, 'whose key'); await page.fill('#new-name', name); await page.click('#keep'); await page.waitForSelector('#saved-all', { timeout: WAIT }); await none(page, 'saved', name); await page.click('#saved-all'); await page.getByRole('button', { name: pt('Rename {}', name) }).waitFor({ timeout: WAIT }); await page.waitForTimeout(500); await unfold(page); await none(page, 'in the list', name)
    await page.getByRole('button', { name: pt('Rename {}', name) }).click(); await none(page, 'another name', name); await page.getByRole('button', { name: pt('Leave it') }).click(); const file = await saved(page, () => page.click('#export')); await none(page, 'saved', name)
    await page.getByRole('button', { name: pt('Remove {}', name) }).click(); await page.waitForTimeout(500); asked(v, 'Remove {} from your contacts?', name); await none(page, 'removed', name)
    await page.setInputFiles('#team-file', { name: file.name, mimeType: 'application/json', buffer: file.body }); await page.waitForTimeout(1200); await none(page, 'the file of a team', name); await page.setInputFiles('#import-file', { name: file.name, mimeType: 'application/json', buffer: file.body }); await page.waitForTimeout(1200); await none(page, 'brought back', name); assert.deepEqual(v.faults, []); await v.context.close()
})
test('/sent/: a file in the list, checked, forgotten and stopped; a name that is a word of ours stays; and several stopped with one question', async () => {
    const v = await visitor({ ...PT, token: true }), { page } = v, names = ['Copy.txt', 'Keys', 'Send.txt'], send = async (name, more) => { await go(page, '/pt/send/'); await page.waitForFunction(() => document.querySelector('#vault-pick')?.options.length > 0, null, { timeout: WAIT }); await page.setInputFiles('#send-form #file', { name, mimeType: 'text/plain', buffer: Buffer.from('x') }); await page.waitForTimeout(700); await choice(page, 'input[name=via][value=transfer]'); if (more) await choice(page, 'input[name=who][value=passphrase]'); await page.click('#go'); await page.waitForSelector('#result:not(.hidden)', { timeout: WAIT }) }
    await go(page, '/pt/sent/'); await page.waitForLoadState('networkidle'); await unfold(page); await none(page, 'nothing sent'); await send(names[0]); await send(names[1], true); await send(names[2]); await go(page, '/pt/sent/'); await page.waitForLoadState('networkidle'); await unfold(page); await none(page, 'three files', ...names)
    assert.deepEqual((await page.locator('.sent-head h3').allInnerTexts()).sort(), [...names].sort(), 'the name of a file is not translated (598)')
    await page.locator('[data-again]').first().click(); await page.getByText(pt('Ready. This picture opens the file.')).waitFor({ timeout: WAIT }); await none(page, 'shared again', ...names)
    await page.getByRole('button', { name: pt('Check if they still work') }).click(); await page.waitForTimeout(1500); await none(page, 'checked', ...names); v.accept = true
    await page.locator('[data-forget]').first().click(); await page.waitForTimeout(400); assert.match(v.asked, new RegExp(names.map(n => `"${n.replace('.', '\\.')}"`).join('|'))); assert.doesNotMatch(v.asked, /\b(sent|picture|device)\b/); await none(page, 'forgotten', ...names)
    for (const x of await page.locator('[data-pick]').all()) await x.check(); await none(page, 'two chosen', ...names); await page.click('#stop-chosen'); await page.waitForTimeout(1500); assert.doesNotMatch(v.asked, /\b(files|picture|server)\b/); await none(page, 'stopped', ...names); assert.deepEqual(v.faults, []); await v.context.close()
})
test('/sent/ and /keys/: how a file was sent is in Portuguese, and its name stays as it is (Issues__Send #1324)', async () => {
    const v = await visitor(PT), { page } = v, A = 'A'.repeat(43), F = 'made-up-drive-file-0123456789abc', key = 'sha256:0011223344556677', name = 'Open the file.pdf', drive = { value: `g.${F}/${A}`, where: 'google-drive', fileId: F }, endings = ['', ' (with a passphrase)', ` (for the key ${key})`]
    const list = [...endings.flatMap(how => [{ label: `${name}${how} (in your Google Drive)`, ...drive }, { label: `${name}${how} (taken back)`, ...drive, link: null, revoked: '2026-12-02T10:00:00.000Z' }]), ...endings.slice(1).map((how, i) => ({ label: name + how, value: `id${i}/s.${A}`, transferId: `id${i}` })), { label: `${name} (in your Google Drive)`, ...drive, size: 2048 }]
    await go(page, '/pt/sent/'); await page.evaluate(([list, kind]) => localStorage.setItem('send.sgit.ai.keyring.v1', JSON.stringify({ version: 1, entries: list.map((e, i) => ({ id: `t${i}`, kind, created: `2026-12-01T10:0${i}:00.000Z`, ...e })) })), [list, 'send-transfer'])
    await go(page, '/pt/sent/'); await page.waitForSelector('#sent li', { timeout: WAIT }); await none(page, 'what was sent', name)
    assert.deepEqual([...new Set(await page.locator('.sent-head h3').allInnerTexts())], [name]); assert.ok((await page.locator('#sent .sent-line').allInnerTexts()).filter(t => t.endsWith(pt('your Google Drive'))).length >= 4)
    await go(page, '/pt/keys/'); await page.waitForLoadState('networkidle'); await unfold(page); await none(page, 'the keyring', name)
    const labels = await page.locator('main li > strong').allInnerTexts(); for (const e of list) { const how = e.label.slice(name.length); assert.ok(labels.includes(pt('{}' + how.replace(key, '{}'), name, key)), e.label + ': ' + labels.join(' | ')) }
    assert.deepEqual(v.faults, []); await v.context.close()
})
test('/settings/ and /vaults/: a server that does not answer, a wrong key, a right one, and a vault with a file', async () => {
    const v = await visit('/settings/', { token: true }), { page } = v; await unfold(page); await none(page, 'the page', 'test'); const press = async () => { if (await page.isVisible('#access-now')) return page.click('#access-check').then(() => page.waitForTimeout(1500)); await page.locator('main button[type=submit]').first().click(); await page.waitForTimeout(1500) }; await press(); await none(page, 'it works')
    await page.click('#access-other'); await none(page, 'another one'); await page.locator('main input[type=password], #token').first().fill('é é'); await press(); await none(page, 'a sign that cannot be'); await page.locator('main input[type=password], #token').first().fill('not-this-one'); await press(); await none(page, 'not accepted'); await v.context.close()
    const w = await visitor({ ...PT, token: true }), p = w.page; await go(p, '/pt/vaults/'); await p.waitForLoadState('networkidle'); await unfold(p); await none(p, 'no vault'); await p.locator('main input[type=text]').first().fill('Keys'); await p.getByRole('button', { name: pt('Create'), exact: true }).click(); await p.waitForSelector('#add-files', { state: 'attached', timeout: WAIT }); await p.waitForTimeout(800); await none(p, 'a vault', 'Keys', 'made up')
    await p.setInputFiles('#add-files', { name: 'Copy.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await p.click('#add'); await p.waitForTimeout(2500); await unfold(p); await none(p, 'a file in it', 'Keys', 'Copy.txt'); assert.deepEqual(w.faults.filter(x => !/404/.test(x)), []); await w.context.close()
})
for (const at of ['/send/', '/keys/', '/contacts/', '/sent/', '/settings/', '/vaults/']) for (const [name, viewport] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 640 }]]) test(`${at} looks right: ${name}`, async () => {
    for (const colorScheme of ['light', 'dark']) { const v = await visit(at, { viewport, colorScheme }); await look(v.page, `pt${at.replaceAll('/', '-')}${name}-${colorScheme}`); assert.deepEqual(v.faults, []); await v.context.close() }
})

test('/keys/: the swap card links to Send in Portuguese', async () => {
    const v = await visit('/keys/'), { page } = v
    try {
        await keyFromBackup(page, undefined, '/pt/keys/')          // a key outside of a persona, whose card for swapping is a second picture; a first key made here would start a persona (#843 c), whose one picture is its card
        await page.getByRole('button', { name: pt('Show my card for swapping keys') }).click({ timeout: WAIT })
        await page.waitForSelector('#save-card', { timeout: WAIT }); await page.waitForFunction(w => document.querySelector('#save-card').innerText === w, pt('Save the card'), { timeout: WAIT })
        const names = (await page.locator('main button:visible').allInnerTexts()).filter(t => t === pt('Save the picture') || t === pt('Save the card')); assert.deepEqual(names.sort(), [pt('Save the card'), pt('Save the picture')].sort(), 'two pictures, and each button says which (Issues__Send #776)')
        const link = page.locator('#swap-card-name a')
        await link.waitFor({ timeout: WAIT })
        await page.waitForLoadState('networkidle')
        assert.equal(await link.innerText(), pt('the page that sends'))
        await link.click()
        assert.equal(new URL(page.url()).pathname, '/pt/send/')
        assert.deepEqual(v.faults, [])
    } finally { await v.context.close() }
})
