/* test_modes.mjs: the four ways to use Send (website/data/modes.json, issue 63). For the way that is live, every feature that the file
 * says it has, or has not, is tried in the browser. And tools/modes.py refuses what it has to refuse.
 *
 *   node --test tests/test_modes.mjs          PART=data or live runs one part. The settings are those of browser.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WAIT, api, origin, start, end, visitor, says, saved, openAndSave, go, toSend, toOpen, lockSecret } from './browser.mjs'

const skip = part => !!process.env.PART && process.env.PART !== part, json = async f => JSON.parse(await readFile(path.join(ROOT, 'website/data', f), 'utf8'))
const modes = await json('modes.json'), features = await json('features.json'), status = Object.fromEntries(features.sections.flatMap(s => s.features).filter(f => f.id).map(f => [f.id, f.status]))
const live = modes.modes.filter(m => ['shipped', 'trial'].includes(status[m.entry])).map(m => m.id)

describe('what the check refuses', { skip: skip('data') }, () => {
    let dir; before(async () => { dir = await mkdtemp(path.join(tmpdir(), 'modes-')) }); after(() => rm(dir, { recursive: true }))
    const check = async change => {
        const m = structuredClone(modes), f = structuredClone(features); change?.(m, f, id => m.features.find(x => x.id === id), id => f.sections.flatMap(s => s.features).find(x => x.id === id))
        await writeFile(path.join(dir, 'm.json'), JSON.stringify(m)); await writeFile(path.join(dir, 'f.json'), JSON.stringify(f))
        const r = spawnSync('python3', ['tools/modes.py', '--check', path.join(dir, 'm.json'), path.join(dir, 'f.json')], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.stderr, ''); return r.status ? r.stdout.trim() : 'right'
    }
    for (const [name, want, change] of [
        ['nothing is wrong', /^right$/],
        ['a way has no word about a feature', /vaults: nothing for tab/, (m, f, a) => { delete a('vaults').tab }],
        ['a feature is off with no reason', /vaults: tab is off, with no reason/, (m, f, a) => { a('vaults').tab = { on: false } }],
        ['a reason is not a sentence', /vaults: tab is off, with no reason/, (m, f, a) => { a('vaults').tab.why = 'n/a' }],
        ['only false', /vaults: tab is neither true nor a description/, (m, f, a) => { a('vaults').tab = false }],
        ['a name that is not in the list of features', /vaults: tab names boxes, which is not an id/, (m, f, a) => { a('vaults').entry = 'boxes' }],
        ['the way that is live has a feature that does not exist yet', /vaults: service is live, and vaults is proposed/, (m, f, a, b) => { b('vaults').status = 'proposed' }],
        ['a way that is coming has a feature that nobody has planned', /other-device: google has it, and features\.json says/, (m, f, a, b) => { b('google-drive-send').status = 'coming'; a('other-device').google = true; b('keys-elsewhere').status = 'absent' }],
        ['a way is missing', /the ways are not tab, device, google, service/, m => { m.modes.pop() }],
        ['a way says nothing about what it keeps', /tab: needs exactly/, m => { delete m.modes[0].keeps }],
        ['a fifth way in one feature', /vaults: cloud is not a way/, (m, f, a) => { a('vaults').cloud = true }],
        ['the same feature twice', /vaults: twice/, (m, f, a) => { m.features.push(a('vaults')) }],
        ['no way is live', /no way to use Send is live/, (m, f, a, b) => { b('send-file').status = b('google-drive-send').status = 'coming' }],
    ]) test(name, async () => assert.match(await check(change), want))
})

describe('the way that is live, in the browser', { skip: skip('live') }, () => {
    const file = (name, size) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.alloc(size, 7) }), said = id => modes.features.find(f => f.id === id).service
    let v, page, link
    before(async () => {
        await start(); v = await visitor({ token: true }); ({ page } = v)
        await toSend(page); await page.setInputFiles('#file', file('made-up.bin', 3000)); await page.click('#go'); await page.waitForSelector('#result:not(.hidden) .link a', { timeout: WAIT }); link = await page.$eval('#result .link a', a => a.href)
    }, { timeout: WAIT }); after(end)
    const listed = async p => { await go(p, '/keys/'); await p.waitForFunction(() => document.querySelector('#keys')?.children.length, null, { timeout: WAIT }); return p.locator('#keys li', { hasText: 'made-up.bin' }).count() }
    /** What is true in the browser, for each feature: true, false, or the size. */
    const tried = {
        'lock-here': async () => { const { payload } = [...api.transfers.values()][0]; assert.ok(payload.length > 3000 && !payload.includes('made-up.bin') && !payload.includes(Buffer.alloc(16, 7))); return true },
        'survives-refresh': async () => { await listed(page); await page.reload(); await page.waitForSelector('#keys li'); return await page.locator('#keys li', { hasText: 'made-up.bin' }).count() === 1 },
        'sent-list': async () => await listed(page) === 1,
        'other-device': async () => await listed((await visitor({ token: true })).page) > 0,
        secret: async () => { const other = await visitor(), before = api.log.length; await toSend(other.page); assert.ok((await lockSecret(other.page, 'made-up words')).length > 40); assert.ok(!other.sent.some(r => r.includes('made-up words'))); return api.log.length === before },
        'file-link': async () => { const other = await visitor(); await go(other.page, link.replace(/^https?:\/\/[^/]+/, origin)); const got = await openAndSave(other.page); return got.name === 'made-up.bin' && got.body.equals(file('', 3000).buffer) },
        'one-person': async () => { await toSend(page); await page.setInputFiles('#file', file('a.bin', 10)); return page.isEnabled('input[name=who][value=person]') },
        largest: async () => { const big = Number(/^(\d+) MB$/.exec(said('largest').is)[1]) * 1024 * 1024, stops = async size => { const other = await visitor({ token: true }); await toSend(other.page); await other.page.setInputFiles('#file', file('big.bin', size)); await other.page.click('#go').catch(() => {}); await other.page.waitForSelector('#result:not(.hidden) .link a, #progress.error, #picked .error, #many-note:not(.hidden)', { timeout: WAIT }); return !await other.page.locator('#result .link a').count() }
            return !await stops(big - 64 * 1024) && await stops(big + 1) ? said('largest').is : 'another size' },
        end: async () => { await toSend(page); return await page.locator('#expires option').count() > 1 && await page.locator('#downloads option').count() > 1 },
        'take-back': async () => { await listed(page); await page.locator('#keys li', { hasText: 'made-up.bin' }).locator('[data-revoke]').click(); await says(page, '#progress', /Revoked made-up\.bin/); await toOpen(page); await go(page, link.replace(/^https?:\/\/[^/]+/, origin)); await page.click('#get', { timeout: WAIT }); await page.waitForSelector('#progress.error', { timeout: WAIT }); return await page.locator('#get').count() === 0 },
        vaults: async () => { const other = await visitor({ token: true }); await go(other.page, '/vaults/'); await other.page.waitForSelector('#create'); await other.page.fill('#new-name', 'Made up'); await other.page.click('#create'); await other.page.waitForSelector('#vault-box .link a', { timeout: WAIT }); return api.vaults().length > 0 },
    }
    test('the service and Google are live today, and every feature of the service has a trial here; those of Google are in test_google.mjs', () => { assert.deepEqual(live, ['google', 'service']); assert.deepEqual(Object.keys(tried).sort(), modes.features.map(f => f.id).sort()) })
    for (const { id, name, service: cell } of modes.features) test(name, async () => assert.equal(await tried[id](), cell === true || cell.is || cell.on))
})
