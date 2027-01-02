#!/usr/bin/env node
/* test_large_file.mjs: a large file of a vault (Issues__Send #572). Above 4 MiB it comes from the storage of large files, and not from the server. Here that storage is a pretend one: it answers, it
 * refuses, or it is silent. What the pages say then is for a person, in English and in Portuguese: never the address, the number or the text of a server. The walk is that of cl-2.send.qa.
 * The vault is made up, on the server in memory. That server refuses a large file, as 413; which number the real one gives is not known here, so another number is tried too.
 *
 *   node --test tests/test_large_file.mjs          See browser.mjs for what it needs */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { ROOT, WAIT, start, end, api, send, pin, visitor, go, says, saved, noFault } from './browser.mjs'
import { english, pt } from './lang.mjs'

const STORE = 'https://made-up.s3.eu-west-2.amazonaws.com', MOST = 4 * 1024 * 1024, LARGE = new Uint8Array(MOST + 9999).map((_, n) => n * 7 + (n >> 9)), SMALL = new TextEncoder().encode('made up')
const FILES = { 'photo.png': LARGE, 'notes.png': SMALL, '501-films-with-voice/hidden-tall.mp4': LARGE, '501-films-with-voice/file-tall.mp4': SMALL }, SUMS = Object.fromEntries(Object.entries(FILES).map(([f, b]) => [f, createHash('sha256').update(b).digest('hex')]))
const WORDS = 'This file did not come: the place where large files are kept did not give it. Smaller files still work. Try again later, or ask whoever sent it to send it in another way.', OURS = 'This file did not come: the place where large files are kept did not give it. Smaller files still work. Try again later.'
const OFF = 'The server could not be reached. Look if your internet works, and try again.', OFF_OURS = 'We got no answer, so it did not come. Look if your internet works, and press again.'
/** What no person has to read: a part of an address, an object of the vault, the text of a server. */
const MACHINE = /\/api\/|GET |bare\/|obj-|failed \(|Internal server|\{"/
let key
before(async () => {
    await start(); const lib = process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'); (await import(path.join(lib, 'releases', pin.release, 'tests/_lib.mjs'))).loadVaultLibrary(); await send.vault.ready()
    const made = await send.vault.createVault(send.vault.client({ endpoint: api.base, accessToken: api.token }), { name: 'made up' }); key = made.readKey
    for (const [f, b] of Object.entries(FILES)) { const at = f.lastIndexOf('/'); await send.vault.writeFile(made.vault, '/' + f.slice(0, Math.max(at, 0)), f.slice(at + 1), b) }
    await send.vault.publish(made.vault)
}, { timeout: WAIT * 2 })
after(end)

/** A visitor with that storage. how: 'answers', 'refuses' or 'silent'. server: what the server says to a large file that is asked of it: a number, or 'silent'. v.asked: how often the storage was asked. */
async function guest(how, { server = 413, lang = '', ...more } = {}) {
    const v = await visitor({ lost: true, ...lang ? { locale: 'pt-PT' } : {}, ...more }), cors = { 'access-control-allow-origin': '*' }; v.asked = 0; v.store = how
    const bytes = async (r, url) => (await r.fetch({ url })).body()
    await v.context.route(`${api.base}/api/vault/presigned/read-url/**`, r => r.fulfill({ json: { url: r.request().url().replace(`${api.base}/api/vault/presigned/read-url`, STORE) }, headers: cors }))
    await v.context.route(`${STORE}/**`, async r => { v.asked++; if (v.store === 'silent') return r.abort('timedout'); if (v.store === 'refuses') return r.fulfill({ status: 403, body: '<Error><Code>AccessDenied</Code></Error>', headers: cors }); return r.fulfill({ body: await bytes(r, r.request().url().replace(STORE, `${api.base}/api/vault/read`)), headers: cors }) })
    await v.context.route(`${api.base}/api/vault/read/**`, async r => { const response = await r.fetch(), body = await response.body(); if (body.length <= MOST) return r.fulfill({ response }); return server === 'silent' ? r.abort('timedout') : r.fulfill({ status: server, body: '{"message":"Internal server error"}', headers: cors }) })
    return v
}
const P = lang => lang ? pt : x => x
/** /open/ with the vault, and what its button for a file gives. */
async function opened(v, lang) { await go(v.page, `/open/${lang && '?lang=' + lang}#${key}`); if (!await v.page.locator('#files').count()) await v.page.click('#get', { timeout: WAIT }).catch(() => {}); await v.page.waitForSelector('#files li', { timeout: WAIT }); return f => v.page.locator('#files li').filter({ hasText: f }).getByRole('button') }
/** The media centre, or /examples/ in Portuguese: the media centre is in English only, and both pages have the same code. */
async function media(v, lang) {
    await go(v.page, lang ? '/pt/examples/' : '/admin/media/'); await v.page.waitForFunction(() => document.readyState === 'complete'); await v.page.evaluate(([k, s]) => { Object.assign(document.querySelector('#media').dataset, { key: k, sums: s }); for (const d of document.querySelectorAll('.m-one details')) d.open = true }, [key, JSON.stringify({ ...SUMS, '/photo.png': SUMS['photo.png'], '/notes.png': SUMS['notes.png'] })])
    const at = f => v.page.locator(`[data-get="${f}"]`).first(), [large, small] = lang ? ['/photo.png', '/notes.png'] : ['501-films-with-voice/hidden-tall.mp4', '501-films-with-voice/file-tall.mp4']
    return { large: at(large), small: at(small), line: f => f.locator('xpath=ancestor::*[contains(@class,"m-one")]').locator('.m-says') }
}
const shows = async (line, want) => { await line.filter({ hasText: want }).waitFor({ timeout: WAIT }).catch(async () => assert.fail(`"${want}" is not in "${await line.innerText()}"`)); return (await line.innerText()).replace(/\s+/g, ' ').trim() }

for (const lang of ['', 'pt']) {
    const say = P(lang), where = lang ? 'in Portuguese' : 'in English'
    test(`/open/, ${where}: the storage answers and the large file is saved; it refuses or is silent, and the page says so in plain words, saves nothing, and a small file still comes`, async () => {
        const v = await guest('answers', { lang }), press = await opened(v, lang); const got = await saved(v.page, () => press('photo.png').click()); assert.equal(got.name, 'photo.png'); assert.ok(got.body.equals(Buffer.from(LARGE)), 'every byte'); assert.equal(v.asked, 1); await v.context.close()
        for (const [how, server] of [['refuses', 413], ['silent', 413], ['refuses', 500], ['refuses', 404]]) {
            const v = await guest(how, { server, lang }), { page } = v, press = await opened(v, lang); let saves = 0; page.on('download', () => saves++)
            await press('photo.png').click(); const text = await shows(page.locator('#progress'), say(WORDS)); assert.equal(text, `${say(WORDS)} ELARGEFILE`); assert.equal(v.asked, 1); assert.equal(saves, 0); assert.doesNotMatch(await page.innerText('main'), MACHINE)
            if (lang) assert.deepEqual(await english(page, 'made up', key.split(':')[1], ...Object.keys(FILES).map(f => '/' + f)), [])
            if (server === 413) await noFault(page, `a large file that did not come, ${how}, ${where}`)
            const small = await saved(page, () => press('notes.png').click()); assert.ok(small.body.equals(Buffer.from(SMALL)), 'smaller files still work')
            v.store = 'answers'; const later = await saved(page, () => press('photo.png').click()); assert.ok(later.body.equals(Buffer.from(LARGE)), 'and it comes later'); await v.context.close()
        }
    })
    test(`/open/, ${where}: no answer from the storage and none from the server is about the connection, as before; a small file that the server refuses says so, with no text of the server`, async () => {
        const v = await guest('silent', { server: 'silent', lang }), press = await opened(v, lang); await press('photo.png').click(); assert.match(await shows(v.page.locator('#progress'), say(OFF)), /ENETWORK/); assert.doesNotMatch(await v.page.innerText('main'), MACHINE)
        await v.context.route(`${api.base}/api/vault/read/**`, r => r.fulfill({ status: 503, body: '{"message":"Internal server error"}', headers: { 'access-control-allow-origin': '*' } })); await press('notes.png').click()
        assert.equal(await shows(v.page.locator('#progress'), 'EHTTP'), `${say('The server could not do this. Try again in a minute.')} EHTTP 503`); await v.context.close()
    })
    test(`${lang ? '/pt/examples/' : 'the media centre'}: the storage answers, refuses, and is silent`, async () => {
        const v = await guest('answers', { lang }), on = await media(v, lang); assert.ok((await saved(v.page, () => on.large.click())).body.equals(Buffer.from(LARGE))); assert.equal(v.asked, 1); await v.context.close()
        for (const how of ['refuses', 'silent']) {
            const v = await guest(how, { lang }), on = await media(v, lang); let saves = 0; v.page.on('download', () => saves++); await on.large.click(); assert.equal(await shows(on.line(on.large), say(OURS)), say(OURS)); assert.equal(saves, 0)
            assert.ok((await saved(v.page, () => on.small.click())).body.equals(Buffer.from(SMALL)), 'smaller files still work'); v.store = 'answers'; assert.ok((await saved(v.page, () => on.large.click())).body.equals(Buffer.from(LARGE)), 'and it comes later'); await v.context.close()
        }
        const off = await guest('silent', { server: 'silent', lang }), there = await media(off, lang); await there.large.click(); assert.equal(await shows(there.line(there.large), say(OFF_OURS)), say(OFF_OURS)); await off.context.close()
        const no = await guest('answers', { lang }), at = await media(no, lang); await saved(no.page, () => at.large.click()); await no.context.route(`${api.base}/api/vault/**`, r => r.fulfill({ status: 503, body: '{"message":"Internal server error"}', headers: { 'access-control-allow-origin': '*' } }))
        await at.small.click(); const want = lang ? pt('It did not come: {}. Press again.', pt('the server did not give it')) : 'It did not come: the server did not give it. Press again.'; assert.equal(await shows(at.line(at.small), want), want); await no.context.close()
    })
}
test('/vaults/: the same words, for somebody who has the key there', async () => {
    const v = await guest('refuses'), press = await opened(v, ''); assert.ok(press); await v.page.click('#in-vaults'); await v.page.waitForSelector('#vault-box #files li', { timeout: WAIT })
    await v.page.locator('#files li').filter({ hasText: 'photo.png' }).getByRole('button').first().click(); await says(v.page, '#progress', /did not give it\. Smaller files still work/); assert.doesNotMatch(await v.page.innerText('main'), MACHINE); await v.context.close()
})
