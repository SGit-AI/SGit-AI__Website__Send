/* test_accounts.mjs: accounts.mjs (Issues__Send #507, step 2) in Node, with storages of the shape of localStorage. Which account a page is in,
 * two tabs, a day that is over, an ending that was cut off halfway, and that no account ever touches this browser's storage from before.
 *
 *   node --test tests/test_accounts.mjs */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
const A = await import(path.join(import.meta.dirname, '../website/assets/app/accounts.mjs'))

class Store { constructor(o = {}) { this.m = new Map(Object.entries(o)) } get length() { return this.m.size } key(i) { return [...this.m.keys()][i] ?? null } getItem(k) { return this.m.has(k) ? this.m.get(k) : null } setItem(k, v) { this.m.set(k, String(v)) } removeItem(k) { this.m.delete(k) } }
const idb = () => ({ deleted: [], deleteDatabase(n) { this.deleted.push(n) } })
/** The two databases of a persona: its keys, and the key of its sign-in with Google (#658). */
const both = id => ['send.sgit.ai.keys.' + id, 'send.sgit.ai.google.' + id]
const BEFORE = { 'send.sgit.ai.keyring.v1': '{"version":1,"entries":[{"id":"old","label":"from before"}]}', 'sgit.send.ui.theme': 'night' }
const T0 = Date.parse('2026-12-26T13:00:00Z')

describe('accounts: which one, where its things are, and its end', () => {
    test('no account: none, and nothing written', () => {
        const local = new Store(BEFORE), session = new Store()
        assert.equal(A.current({ local, session, now: T0, idb: idb() }), null); assert.deepEqual([...local.m.keys()], Object.keys(BEFORE))
    })
    test('an account until removed: its things under its own names; this browser from before untouched; a second persona in another tab leaves this one (605)', () => {
        const local = new Store(BEFORE), session = new Store(), db = idb(), a = A.start('never', { local, session, now: T0 })
        const c = A.current({ local, session, now: T0 + 1e9, idb: db }); assert.equal(c.id, a.id); assert.equal(c.keys, 'send.sgit.ai.keys.' + a.id)
        c.storage.setItem('send.sgit.ai.keyring.v1', '{"mine":true}'); assert.equal(local.getItem(A.prefix(a.id) + 'send.sgit.ai.keyring.v1'), '{"mine":true}')
        assert.equal(local.getItem('send.sgit.ai.keyring.v1'), BEFORE['send.sgit.ai.keyring.v1'], 'the keyring from before is not the account\'s')
        const other = new Store(), b = A.start('day', { local, session: other, now: T0 }); assert.equal(A.current({ local, session, now: T0, idb: db }).id, a.id, 'this tab keeps its own'); assert.equal(A.current({ local, session: other, now: T0, idb: db }).id, b.id); A.end(b.id, { local, session: other, idb: db })
        A.end(a.id, { local, session, idb: db }); assert.equal(A.current({ local, session, now: T0, idb: db }), null)
        assert.deepEqual(Object.fromEntries(local.m), { ...BEFORE, [A.ACCOUNTS]: '[]' }); assert.deepEqual(db.deleted, [...both(b.id), ...both(a.id)])
    })
    test('the look of a persona: in its entry, and a copy for the first paint with no name in it; a tab keeps its own in the tab; ending removes both (#665)', () => {
        const local = new Store(BEFORE), session = new Store(), db = idb(), a = A.start('never', { name: 'Made-Up Owl', local, session, now: T0 }), look = { colour: 'amber', mode: 'night', band: 'stars', tab: '' }
        assert.deepEqual(A.setLook(a.id, look, 'MO', { local, session }), look); assert.deepEqual(A.current({ local, session, now: T0, idb: db }).look, look)
        assert.deepEqual(JSON.parse(local.getItem(A.prefix(a.id) + A.LOOK)), { colour: 'amber', mode: 'night', letters: 'MO', tab: '' }, 'colour, mode, letters and tab only: no name, no band')
        const tab = new Store(), t = A.start('tab', { name: 'Made-Up Wren', local, session: tab, now: T0 }); A.setLook(t.id, { ...look, colour: 'rose' }, 'MW', { local, session: tab })
        assert.equal(A.current({ local, session: tab, now: T0, idb: db }).look.colour, 'rose'); assert.equal(JSON.parse(tab.getItem(A.prefix(t.id) + A.LOOK)).colour, 'rose'); assert.equal(local.getItem(A.prefix(t.id) + A.LOOK), null, 'a tab\'s look stays in the tab')
        assert.throws(() => A.setLook('nobody', look, 'N', { local, session }), { code: 'ENONE' })
        A.end(a.id, { local, session, idb: db }); assert.equal(local.getItem(A.prefix(a.id) + A.LOOK), null, 'ending takes its look too')
    })
    test('a day: there before its end; after it, current() ends it before it returns, says so once, and leaves the rest alone', () => {
        const local = new Store(BEFORE), session = new Store(), db = idb(), a = A.start('day', { local, session, now: T0 })
        A.current({ local, session, now: T0, idb: db }).storage.setItem('k', 'made in the account')
        assert.equal(A.current({ local, session, now: T0 + A.DAY - 1, idb: db }).id, a.id)
        assert.equal(A.current({ local, session, now: T0 + A.DAY, idb: db }), null, 'over: no account, and nothing of it to read')
        assert.equal(local.getItem(A.prefix(a.id) + 'k'), null); assert.deepEqual(db.deleted, both(a.id))
        assert.equal(A.endedBefore(local), a.until); assert.equal(A.endedBefore(local), null, 'said once')
        for (const [k, v] of Object.entries(BEFORE)) assert.equal(local.getItem(k), v)
    })
    test('an ending cut off halfway is finished at the next look, before anything is read', () => {
        const local = new Store(BEFORE), session = new Store(), a = A.start('never', { local, session, now: T0 })
        A.current({ local, session, now: T0, idb: idb() }).storage.setItem('k', 'v')
        local.setItem(A.ACCOUNTS, JSON.stringify([{ ...a, ending: true }]))          // as if the tab closed after the mark
        const db = idb(); assert.equal(A.current({ local, session, now: T0, idb: db }), null); assert.equal(local.getItem(A.prefix(a.id) + 'k'), null); assert.deepEqual(db.deleted, both(a.id))
    })
    test('two tabs: an account of one tab is only there, wins there, and ends with it; the other tab is in the browser\'s account', () => {
        const local = new Store(BEFORE), one = new Store(), two = new Store(), here = A.start('never', { local, session: one, now: T0 })
        const t = A.start('tab', { local, session: two, now: T0 }), c2 = A.current({ local, session: two, now: T0, idb: idb() }); assert.equal(c2.id, t.id); assert.equal(c2.keys, `send.sgit.ai.keys.${t.id}`, 'its own database, for as long as the tab (security round 235)')
        c2.storage.setItem('k', 'in the tab'); assert.equal(two.getItem(A.prefix(t.id) + 'k'), 'in the tab'); assert.deepEqual([...local.m.entries()].filter(([k, v]) => k.includes(t.id) || v.includes(t.id)).map(([k]) => k), [A.TABS], 'of it in localStorage only its id and a time, for the sweep')
        assert.equal(A.current({ local, session: one, now: T0, idb: idb() }).id, here.id)
        A.end(t.id, { local, session: two, idb: idb() }); assert.equal(two.length, 0); assert.equal(A.current({ local, session: two, now: T0, idb: idb() }).id, here.id)
    })
    test('bring it in: only into an account until removed; it moves, the old place holds nothing of it; a move cut off is finished at the next look', () => {
        const local = new Store(BEFORE), session = new Store(), day = A.start('day', { local, session, now: T0 })
        assert.throws(() => A.bringIn(day.id, { local }), e => e.code === 'ENOTHERE'); A.end(day.id, { local, session, idb: idb() })
        assert.equal(local.getItem(A.RING), BEFORE[A.RING], 'a day account took nothing from before')
        const a = A.start('never', { local, session, now: T0 }); A.bringIn(a.id, { local })
        assert.equal(local.getItem(A.RING), null); assert.deepEqual(JSON.parse(local.getItem(A.prefix(a.id) + A.RING)).entries.map(e => e.id), ['old'])
        assert.equal(JSON.parse(local.getItem(A.ACCOUNTS))[0].bringing, undefined)
        local.setItem(A.RING, JSON.stringify({ version: 1, entries: [{ id: 'old' }, { id: 'later' }] }))          // as if cut off after the copy, before the removal
        local.setItem(A.ACCOUNTS, JSON.stringify([{ ...a, bringing: true }]))
        A.current({ local, session, now: T0, idb: idb() })
        assert.equal(local.getItem(A.RING), null, 'finished: nothing left in the old place'); assert.deepEqual(JSON.parse(local.getItem(A.prefix(a.id) + A.RING)).entries.map(e => e.id), ['old', 'later'], 'and nothing doubled')
        assert.equal(local.getItem('sgit.send.ui.theme'), 'night')
    })
    test('an account of a tab and one of this browser at once, and a second of this browser in another tab (605)', () => {
        const local = new Store(), one = new Store(); A.start('tab', { local, session: one, now: T0 }); const b = A.start('never', { local, session: one, now: T0 })
        assert.equal(local.getItem(A.HERE), b.id); const c = A.start('never', { local, session: new Store(), now: T0 }); assert.equal(local.getItem(A.HERE), c.id, 'a new tab begins with the one used last'); assert.equal(A.list(local).length, 2)
    })
    test('with a pointer, a fault is thrown and never read as "no account": a sweep that cannot write, a list that cannot be read (security round 142)', () => {
        const local = new Store(BEFORE), session = new Store(), a = A.start('day', { local, session, now: T0 })
        const full = new Store(Object.fromEntries(local.m)); full.setItem = (k, v) => { if (k === A.ACCOUNTS) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); Store.prototype.setItem.call(full, k, v) }
        assert.throws(() => A.current({ local: full, session, now: T0 + A.DAY, idb: idb() }), /full/, 'the day is over and the mark cannot be written: thrown, so the page stops')
        const lost = new Store(Object.fromEntries(local.m)); lost.removeItem(A.ACCOUNTS)
        assert.throws(() => A.current({ local: lost, session, now: T0, idb: idb() }), e => e.code === 'EACCOUNTS')
        assert.equal(A.current({ local: new Store(BEFORE), session: new Store(), now: T0, idb: idb() }), null, 'no pointer: no account, as before')
        assert.equal(A.current({ local, session, now: T0, idb: idb() }).id, a.id)
    })
    test('a browser that keeps nothing: no account, no fault', () => {
        const broken = { getItem() { throw new Error('no') }, setItem() { throw new Error('no') }, length: 0, key: () => null }
        assert.equal(A.current({ local: broken, session: broken, now: T0, idb: idb() }), null); assert.throws(() => A.start('x', { local: new Store(), session: new Store() }), TypeError)
    })
    test('personas side by side: a name, renamed in place; sign out in one tab leaves the other tab and keeps the persona; use one again (605)', () => {
        const local = new Store(), one = new Store(), two = new Store(), db = idb(), a = A.start('never', { local, session: one, now: T0, name: 'Made-Up Owl' })
        assert.equal(A.current({ local, session: one, now: T0, idb: db }).name, 'Made-Up Owl'); assert.equal(A.rename(a.id, '  Made-Up Lark ', { local, session: one }), 'Made-Up Lark'); assert.equal(A.list(local)[0].name, 'Made-Up Lark')
        for (const [typed, kept] of [['A\u202eB\tC', 'AB C'], ['e\u0301va', '\u00e9va'], ['\u{1f989}'.repeat(30), '\u{1f989}'.repeat(16)], ['x'.repeat(80), 'x'.repeat(40)]]) assert.equal(A.rename(a.id, typed, { local, session: one }), kept, 'a name that a card takes'); assert.throws(() => A.rename(a.id, '\u202e', { local, session: one }), e => e.code === 'ENAME')
        assert.throws(() => A.rename(a.id, '  ', { local, session: one }), e => e.code === 'ENAME')
        const b = A.start('never', { local, session: two, now: T0, name: 'Made-Up Wren' }); assert.equal(A.current({ local, session: one, now: T0, idb: db }).id, a.id); assert.equal(A.current({ local, session: two, now: T0, idb: db }).id, b.id)
        A.leave(b.id, { local, session: two, idb: db }); assert.equal(A.current({ local, session: two, now: T0, idb: db }), null, 'this tab signed out'); assert.equal(A.current({ local, session: one, now: T0, idb: db }).id, a.id, 'the other tab keeps its own')
        assert.deepEqual(A.list(local).map(x => x.id), [a.id, b.id], 'signing out deletes nothing'); assert.deepEqual(db.deleted, ['send.sgit.ai.google.' + b.id], 'its keys stay: only the key of its sign-in with Google goes (#658)')
        A.use(b.id, { local, session: two }); assert.equal(A.current({ local, session: two, now: T0, idb: db }).id, b.id); assert.throws(() => A.use('nobody', { local, session: two }), e => e.code === 'ENONE')
        const t = A.start('tab', { local, session: new Store(), now: T0 }); assert.equal(A.list(local).some(x => x.id === t.id), false, 'a tab persona is not in the list of this browser')
    })
    test('a name holds nothing that nobody sees; a name with an emoji stays; a name from before still opens, without them', async () => {
        const R = await import(path.join(import.meta.dirname, '../website/assets/secret/name-rule.mjs'))
        for (const c of ['\u{e0041}', '\u{e0001}', '\u{e007f}', '\ufe0f', '\ufe00', '\u{e0100}', '\u034f', '\u115f', '\u1160', '\u3164', '\uffa0', '\ufff9', '\ufffa', '\ufffb', '\u200b', '\u200d', '\u2060', '\ufeff', '\u00ad', '\ue000']) {
            const n = `An${c}a`; assert.equal(R.nameOk(n), false, JSON.stringify(n)); assert.equal(R.fits(n), 'Ana', JSON.stringify(n)); assert.equal(R.readName(n), 'Ana', 'one from before opens: ' + JSON.stringify(n))
        }
        assert.equal(R.nameOk('Ana \u{1F98A}'), true, 'an emoji is a name'); assert.equal(R.fits('Ana \u2764\ufe0f'), 'Ana \u2764', 'its variation selector goes'); assert.equal(R.fits('\u{1F468}\u200d\u{1F469}'), '\u{1F468}\u{1F469}', 'its joiner goes')
        assert.equal(R.readName('A\u202ena'), '', 'what was refused before is refused still'); assert.equal(R.readName('A\u0000na'), '')
    })
    test('one rule for a name: accounts.mjs gives what key-card.mjs takes, from the same module (security round 233)', async () => {
        const R = await import(path.join(import.meta.dirname, '../website/assets/secret/name-rule.mjs')); assert.equal(A.fits, R.fits, 'the same function')
        const parts = ['a', 'Z', ' ', '\t', '\u0301', '\u00e9', '\u0436', '\u{1F98A}', '\u202e', '\u200f', '\u2028', '\u061c', '\u0000', '\u4e2d', '\u{e0041}', '\ufe0f', '\u3164', '\u200d']
        let seed = 7; const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647
        for (let i = 0; i < 2000; i++) { const t = Array.from({ length: 1 + Math.floor(next() * 70) }, () => parts[Math.floor(next() * parts.length)]).join(''), n = R.fits(t); assert.ok(n === '' || R.nameOk(n), JSON.stringify(t)) }
    })
    test('what a closed tab left is swept by age; an open tab keeps its own; ending a tab persona removes its database (security round 235)', () => {
        const local = new Store(), one = new Store(), two = new Store(), db = idb()
        const a = A.start('tab', { local, session: one, now: T0, idb: db }), b = A.start('tab', { local, session: two, now: T0, idb: db })
        assert.deepEqual(db.deleted.splice(0), ['send.sgit.ai.google', 'send.sgit.ai.google'], 'each start drops only a sign-in with Google from before a persona (#658)')
        assert.equal(A.current({ local, session: one, now: T0, idb: db }).keys, `send.sgit.ai.keys.${a.id}`); A.current({ local, session: two, now: T0, idb: db })
        A.current({ local, session: one, now: T0 + A.TAB_AGE + 1, idb: db }); assert.deepEqual(db.deleted, both(b.id).reverse(), 'the tab not seen for two days, not this one')
        assert.deepEqual(Object.keys(JSON.parse(local.getItem(A.TABS))), [a.id])
        A.end(a.id, { local, session: one, idb: db }); assert.deepEqual(db.deleted, [...both(b.id).reverse(), ...both(a.id)]); assert.equal(local.getItem(A.TABS), '{}'); assert.equal(one.getItem(A.TAB), null)
    })
    test('a tab that is open holds its lock, so its keys are never swept, however old; what nobody holds goes after the age (conductor)', async () => {
        const local = new Store(), one = new Store(), two = new Store(), db = idb(), held = new Set(), locks = { request: async (name, opts, f) => f(held.has(name) ? null : { name }) }
        const a = A.start('tab', { local, session: one, now: T0, idb: db }); assert.deepEqual(db.deleted.splice(0), ['send.sgit.ai.google']); held.add(`send.sgit.ai.tab.${a.id}`)
        A.sweep({ local, session: two, now: T0 + 30 * 86400e3, idb: db, locks }); await new Promise(r => setTimeout(r, 0)); assert.deepEqual(db.deleted, [], 'asleep for 30 days, still open: kept')
        held.clear(); A.sweep({ local, session: two, now: T0 + A.TAB_AGE - 1000, idb: db, locks }); await new Promise(r => setTimeout(r, 0)); assert.deepEqual(db.deleted, [], 'not yet old enough')
        A.sweep({ local, session: two, now: T0 + A.TAB_AGE + 1, idb: db, locks }); await new Promise(r => setTimeout(r, 0)); assert.deepEqual(db.deleted, both(a.id).reverse()); assert.equal(local.getItem(A.TABS), '{}')
    })
    test('a tab whose persona was swept while it slept is in no persona, and says so once (security round 235, 7)', () => {
        const local = new Store(), one = new Store(), a = A.start('tab', { local, session: one, now: T0, idb: idb() }); local.setItem(A.TABS, '{}')
        assert.equal(A.current({ local, session: one, now: T0, idb: idb() }), null); assert.equal(one.getItem(A.TAB), null); assert.equal(A.sweptBefore(one), '1'); assert.equal(A.sweptBefore(one), ''); assert.ok(a.id)
    })
})

test('principle 1: no page and no line of the site says "your account" for a persona of this browser (issue 605)', () => {
    const root = path.join(import.meta.dirname, '..', 'website'), files = d => readdirSync(path.join(root, d), { recursive: true }).filter(f => /\.(js|mjs|html|md)$/.test(f) && !/^(designs|versions|about|admin|articles)\//.test(f)).map(f => path.join(root, d, f))
    const bare = (f, t) => /\.m?js$/.test(f) ? t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/ .*$/gm, '$1') : t, wrong = /\b(?:your|my|this|an|the) accounts?\b(?! (?:key|id)\b)[^.'"<`]*/gi, ours = /^an account\?|^the account is (?:now yours|kept nowhere)|^the same account/i          // an account at a service, or none needed
    const found = [...files('assets/app'), ...files('assets/feedback'), ...files('pages'), ...files('parts')].flatMap(f => (bare(f, readFileSync(f, 'utf8')).match(wrong) ?? []).filter(x => !ours.test(x)).map(x => path.relative(root, f) + ': ' + x)); assert.deepEqual(found, [])
    const pt = readdirSync(path.join(root, 'lang/pt')).filter(f => f !== 'terms.json').flatMap(f => (readFileSync(path.join(root, 'lang/pt', f), 'utf8').match(/\b(?:[tm]inha|tua|desta|nesta) conta\b(?! (?:Google|do trabalho|da escola))[^.]{0,30}/gi) ?? []).map(x => f + ': ' + x)); assert.deepEqual(pt, [])
})
