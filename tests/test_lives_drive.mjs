/* test_lives_drive.mjs: a persona in Google Drive that lives on (Issues__Send #848). One persona, two browsers and nine days, with a pretend Google. A sign-in ends after an hour, so on each day the person signs in again;
 * what was added, forgotten or renamed on one of the two has to be in the other after its next step, and nothing comes back that was taken away.
 *   SEND_API=<checkout> node --test tests/test_lives_drive.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { pretend } from './pretend-google.mjs'
import { start, end, visitor, origin, says, go, picture, saved, WAIT } from './browser.mjs'

const cleanup = [], day = 86400e3
/** The browser of somebody who has come back `days` later: every page is closed, and a new one is opened on that day. */
async function come(v, days) { for (const p of v.context.pages()) await p.close(); await v.context.addInitScript(ms => { const D = globalThis.__D ??= Date, now = D.now; if (globalThis.__days === undefined) globalThis.Date = class extends D { constructor(...a) { super(...a.length ? a : [now.call(D) + globalThis.__days]) } static now() { return now.call(D) + globalThis.__days } }; globalThis.__days = ms }, days * day); return v.page = await v.context.newPage() }
const store = (page, list, field) => page.evaluate(async ([list, field]) => { await (await import('/assets/app/api.js')).loadApi(); return (await (await import('/assets/app/keystore.js'))[list].list()).map(x => x[field]).sort() }, [list, field])
const sent = page => page.evaluate(async () => { const a = await import('/assets/app/api.js'); return a.ringOf(await a.loadApi()).list({ kind: 'send-transfer' }).map(e => e.label).sort() }), send = (page, label) => page.evaluate(async label => { const a = await import('/assets/app/api.js'); a.ringOf(await a.loadApi()).add({ kind: 'send-transfer', label, value: 'made/up', endpoint: 'https://send.sgraph.ai' }) }, label)

describe('a persona in Google Drive, on two browsers, day after day', () => {
    let g, a, b, browserOf; const cards = {}
    const yes = async (page, press) => { const [p] = await Promise.all([page.waitForEvent('popup', { timeout: WAIT }), page.click(press)]); await p.click('#yes') }
    /** "Bring it in step" on its page, on a new day: the sign-in of the day before has ended. */
    async function step(v) { const { page } = v; await go(page, '/login/drive/'); await page.waitForSelector('#drive-sync', { timeout: WAIT }); const asked = page.waitForEvent('popup', { timeout: 4000 }).then(p => p.click('#yes'), () => false); await page.click('#drive-sync'); await asked; await says(page, '#drive-says', /In step with your Google Drive/) }
    const area = async page => { await page.waitForURL(u => /\/login\/$/.test(new URL(u).pathname), { timeout: WAIT }); await page.waitForSelector('#mine', { timeout: WAIT }) }
    const all = async page => { await go(page, '/contacts/'); return { people: await store(page, 'contacts', 'name'), files: await sent(page), keys: await store(page, 'myKeys', 'fingerprint') } }
    const add = async (page, name) => { await go(page, '/contacts/'); await page.waitForLoadState('networkidle'); await page.setInputFiles('#key-picture', picture(cards[name])); await page.waitForSelector('main input[type=text]:visible', { timeout: WAIT }); await page.locator('main input[type=text]:visible').first().fill(name); await page.getByRole('button', { name: /^Save this contact/ }).click(); await page.getByText(`Write to ${name}`).first().waitFor({ timeout: WAIT }) }
    const forget = async (page, name) => { await go(page, '/contacts/'); await page.evaluate(async name => { await (await import('/assets/app/api.js')).loadApi(); const [k, p] = await Promise.all([import('/assets/app/keystore.js'), import('/assets/app/people.js')]); await p.removeContact((await k.contacts.list()).find(c => c.name === name).fingerprint) }, name) }
    before(async () => {
        await start(); g = await pretend({}, { origin, cleanup }); const set = { ...g.settings, identities: true }
        for (const name of ['Ben Made-Up', 'Caro Made-Up', 'Dan Made-Up']) { const f = await visitor(); await go(f.page, '/login/?new'); await f.page.waitForSelector('#start', { timeout: WAIT }); await f.page.click('#start'); await f.page.waitForSelector('#mine', { timeout: WAIT }); await go(f.page, '/keys/'); await f.page.waitForSelector('#my-key', { timeout: WAIT }); cards[name] = (await saved(f.page, () => f.page.getByRole('button', { name: 'Save the picture' }).first().click())).body; await f.context.close() }
        browserOf = async () => { const v = await visitor({ server: false, lost: true, accept: true }); await v.context.addInitScript(s => { try { localStorage.setItem('send.sgit.ai.google-test', s) } catch { /* the page of the pretend Google */ } }, JSON.stringify(set)); return v }
        a = await browserOf(); b = await browserOf()
    }, { timeout: 4 * WAIT }); after(async () => { for (const f of cleanup) f(); await end() })

    test('the first day: it begins in Drive, and the other browser takes it', async () => {
        await go(a.page, '/login/drive/'); await a.page.waitForSelector('#start-drive', { timeout: WAIT }); await yes(a.page, '#start-drive'); await area(a.page); await add(a.page, 'Ben Made-Up'); await send(a.page, 'one.txt'); await step(a)
        await go(b.page, '/login/'); await b.page.waitForSelector('#from-drive', { timeout: WAIT }); await yes(b.page, '#from-drive'); await b.page.click('[data-drive-file]', { timeout: WAIT }); await area(b.page); const [x, y] = [await all(a.page), await all(b.page)]; assert.deepEqual(x, { people: ['Ben Made-Up'], files: ['one.txt'], keys: x.keys }); assert.equal(x.keys.length, 1); assert.deepEqual(y, x)
    })
    test('a new persona with Google, while another one is in use: it has a key of its own, also in Drive, and the one in use gets none', async () => {
        const v = await browserOf(), { page } = v, keys = () => page.evaluate(async () => { const [A, S] = await Promise.all([import('/assets/app/accounts.mjs'), import('/assets/app/identity-store.mjs')]); return Object.fromEntries(await Promise.all(A.list().map(async a => [a.name, (await S.keysIn(`send.sgit.ai.keys.${a.id}`)).map(k => k.fingerprint)]))) }), had = g.files.size
        await go(page, '/login/?new'); await page.waitForSelector('#start', { timeout: WAIT }); await page.click('#start'); await page.waitForSelector('#mine', { timeout: WAIT }); const old = await page.innerText('#mine'); await go(page, '/keys/'); await page.waitForSelector('#my-key', { timeout: WAIT }); const before = (await keys())[old]; assert.equal(before.length, 1)
        await go(page, '/login/?new'); await page.waitForSelector('a#from-drive', { timeout: WAIT }); await yes(page, '#from-drive'); await page.waitForSelector('#new-name', { timeout: WAIT }); await page.fill('#new-name', 'Quiet Heron'); await page.click('#make-new'); await area(page)
        const now = await keys(); assert.deepEqual(now[old], before, 'the one from before has its own key and no other'); assert.equal(now['Quiet Heron'].length, 1); assert.equal(g.files.size, had + 1); assert.ok([...g.files.values()].some(f => String(f.data).includes(now['Quiet Heron'][0])), 'and its file in Drive has it'); await v.context.close()
    })
    test('a browser that took a persona while its file had no key: in step, it is not offered to write its own over the one in Drive, which has the key now; it can take that one (cl-1.send.qa, 31 December 2026)', async () => {
        const f = [...g.files.values()].find(f => /Quiet-Heron/.test(f.name)), whole = f.data, text = String(whole), at = text.indexOf('\n{') + 1, print = JSON.parse(text.slice(at)).keys[0].fingerprint; assert.ok(print)
        const none = JSON.stringify({ ...JSON.parse(text.slice(at)), keys: [] }, null, 2); f.data = Buffer.from(`${text.slice(0, at).replace(/^sha256: .*$/m, `sha256: ${createHash('sha256').update(none).digest('hex')}`)}${none}\n`); f.rev = (f.rev ?? 0) + 1          // as "Continue with Google" made it until v0.2.75
        const v = await browserOf(), { page } = v; await go(page, '/login/'); await page.waitForSelector('#from-drive', { timeout: WAIT }); await yes(page, '#from-drive'); await page.click(`[data-drive-file="${f.id}"]`, { timeout: WAIT }); await area(page); f.data = whole; f.rev++          // and then the first browser brought its key
        await go(page, '/login/drive/'); await page.waitForSelector('#drive-sync', { timeout: WAIT }); const asked = page.waitForEvent('popup', { timeout: 4000 }).then(p => p.click('#yes'), () => false); await page.click('#drive-sync'); await asked; await page.waitForSelector('#keys-choice', { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(500)
        assert.equal(await page.locator('#keys-mine').count(), 0, 'here is no key: one press would take the key out of Drive'); if (await page.locator('#keys-theirs').count()) { await page.click('#keys-theirs'); await says(page, '#drive-says', /is here, from your Google Drive/) }
        assert.ok(String(f.data).includes(print), 'Drive has the key still'); assert.ok((await all(page)).keys.includes(print), 'and this browser has it now'); await v.context.close()
    })
    test('put into Drive right after Start, before a card was given out: the browser that takes it gives out the same card, with the same number to compare (cl-1.send.qa, 31 December 2026)', async () => {
        const v = await browserOf(), w = await browserOf(), had = new Set(g.files.keys()), number = async page => { await go(page, '/keys/'); await page.waitForSelector('#save-card', { timeout: WAIT }); return page.evaluate(async () => { await (await import('/assets/app/api.js')).loadApi(); const kc = await import('/assets/secret/key-card.mjs'), l = await (await import('/assets/app/keystore.js')).myKeys.list(); return Promise.all(l.map(async k => [k.fingerprint, (await kc.readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).compare])) }) }
        await go(v.page, '/login/?new'); await v.page.waitForSelector('#start', { timeout: WAIT }); await v.page.click('#start'); await v.page.waitForSelector('#mine', { timeout: WAIT }); await go(v.page, '/login/drive/'); await v.page.waitForSelector('#to-drive', { timeout: WAIT }); await yes(v.page, '#to-drive'); await says(v.page, '#drive-says', /Kept in your Google Drive/)
        const id = [...g.files.keys()].find(k => !had.has(k)); await go(w.page, '/login/'); await w.page.waitForSelector('#from-drive', { timeout: WAIT }); await yes(w.page, '#from-drive'); await w.page.click(`[data-drive-file="${id}"]`, { timeout: WAIT }); await area(w.page)
        assert.deepEqual(await number(w.page), await number(v.page), 'one persona, one number'); for (const x of [v, w]) await x.context.close(); g.files.delete(id)
    })
    test('the next day the sign-in has ended: everything is there without Google, what is new waits here, and one press brings both in step', async () => {
        const p = await come(a, 1), q = await come(b, 1); assert.deepEqual((await all(p)).people, ['Ben Made-Up'], 'no sign-in is needed to see it'); assert.deepEqual((await all(q)).files, ['one.txt'])
        await add(p, 'Caro Made-Up'); await send(p, 'two.txt'); await send(q, 'three.txt'); await step(a); await step(b); await step(a); const x = await all(p); assert.deepEqual(x.people, ['Ben Made-Up', 'Caro Made-Up']); assert.deepEqual(x.files, ['one.txt', 'three.txt', 'two.txt']); assert.deepEqual(await all(q), x)
    })
    test('two days later: forgotten on one, added on the other, and neither undoes the other', async () => {
        const p = await come(a, 3), q = await come(b, 3); await forget(p, 'Ben Made-Up'); await add(q, 'Dan Made-Up'); await step(a); await step(b); await step(a); const x = await all(p); assert.deepEqual(x.people, ['Caro Made-Up', 'Dan Made-Up'], 'Ben stays away'); assert.deepEqual(await all(q), x)
    })
    test('after a week: a browser that was not there takes everything and brings nothing back; a contact that was forgotten can be added again', async () => {
        const p = await come(a, 9); await go(p, '/sent/'); await send(p, 'four.txt'); await forget(p, 'Caro Made-Up'); await step(a); const q = await come(b, 9); assert.ok((await all(q)).people.includes('Caro Made-Up'), 'not yet in step'); await step(b); const x = await all(p); assert.deepEqual(await all(q), x); assert.deepEqual(x.people, ['Dan Made-Up'])
        await add(q, 'Ben Made-Up'); await step(b); await step(a); assert.deepEqual((await all(p)).people, ['Ben Made-Up', 'Dan Made-Up'], 'added again after it was forgotten'); await step(b); assert.deepEqual(await all(q), await all(p))
    })
    test('Google cannot be reached: it is said, and nothing here is lost', async () => {
        const p = await come(a, 10), was = await all(p); await a.context.route(g.base + '/**/files**', r => r.abort()); await send(p, 'five.txt'); await go(p, '/login/drive/'); await p.waitForSelector('#drive-sync', { timeout: WAIT }); const asked = p.waitForEvent('popup', { timeout: 4000 }).then(w => w.click('#yes'), () => false); await p.click('#drive-sync'); await asked; await p.waitForFunction(() => document.querySelector('#drive-says')?.textContent.length > 20 && !/^(Bringing|Reading|Waiting)/.test(document.querySelector('#drive-says').textContent), null, { timeout: WAIT }); assert.doesNotMatch(await p.innerText('#drive-says'), /In step/);
        const now = await all(p); assert.deepEqual(now, { ...was, files: [...was.files, 'five.txt'].sort() }); assert.equal(g.files.size, 2, 'no other file in Drive through all of it'); await a.context.close(); await b.context.close()
    })
})
