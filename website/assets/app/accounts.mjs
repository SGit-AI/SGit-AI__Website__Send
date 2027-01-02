/* accounts.mjs: which account a page is in, and where that account keeps its things (Issues__Send #507, step 2). Synchronous, so that a page
 * asks it before it reads anything. No account: this browser's storage as it was before accounts, untouched.
 *
 *   current()            -> { id, ends, made, until, storage, keys } | null    storage: for new send.Keyring({ storage }); keys: the IndexedDB
 *                           name for keystore.js (for an account of a tab too: it lasts as long as the tab, and a sweep removes what a closed tab left)
 *   start(ends)          -> the new account: 'tab' (this tab only), 'day' (one day) or 'never' (until removed)
 *   end(id)              -> removes that account and only its own names
 *
 * Where: the list of the accounts of this browser in localStorage ACCOUNTS ([{ id, ends, made, until, ending }]); the one this browser is in,
 * HERE; an account of one tab in sessionStorage only (TAB), with its things, so that closing the tab ends it in fact. An account's things are
 * under its own names: 'send.sgit.ai.acct.<id>/' in the storage, and the database 'send.sgit.ai.keys.<id>'.
 * A day that is over is ended inside current(), before it returns, and on pagehide. Ending is atomic for each account: it is marked ending
 * first, and an account found ending is finished before anything else (security, plan of step 2). The id is not a credential: it is never
 * sent anywhere as proof.
 * Separate names give separate lifetimes, not protection: every page of this address can read all of them (security). */
import { fits } from '../secret/name-rule.mjs'          // one rule for a name, with key-card.mjs (security round 233)

export const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', ENDED = 'send.sgit.ai.acct.ended', DAY = 86400e3
/** The identities of a tab that have keys in a database, and when each was last seen: ids and times only, never a key (security round 235). A closed
 *  tab cannot remove its own, so what is not seen for TAB_AGE is swept. */
export const TABS = 'send.sgit.ai.acct.tabs', TAB_AGE = 14 * DAY, SWEPT = 'send.sgit.ai.acct.swept'
/** A tab with its identity holds a Web Lock of that name for as long as it lives, and sweep() deletes only what nobody holds: an open tab, asleep
 *  over a long weekend, keeps its keys (conductor). A tab that the browser discards lets its lock go, so the age is long: 14 days. */
const LOCK = id => `send.sgit.ai.tab.${id}`
let held = null
function hold(id, local) {
    if (held === id) return; held = id
    globalThis.navigator?.locks?.request(LOCK(id), () => new Promise(() => {})).catch(() => {})
    const seen = () => { const t = read(local, TABS, {}); if (id in t) { t[id] = Date.now(); local.setItem(TABS, JSON.stringify(t)) } }
    globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') seen() })          // seen again when it is looked at
    if (globalThis.document) setInterval(seen, 3600e3)          // and every hour while it is open (security round 243)
}
/** Deletes what a closed tab left, only when no tab holds its lock; without Web Locks, by the age alone. Its entry goes when the database has gone. */
function drop(id, local, idb, locks) {
    const gone = () => { const t = read(local, TABS, {}); delete t[id]; local.setItem(TABS, JSON.stringify(t)) }
    const go = () => { unsign(id, idb); noMessages(id, idb); noFiles(id, idb); let r; try { r = idb?.deleteDatabase('send.sgit.ai.keys.' + id) } catch { return } if (r && typeof r === 'object') r.onsuccess = gone; else gone() }
    if (locks) locks.request(LOCK(id), { ifAvailable: true }, lock => { if (lock) go() }).catch(() => {}); else go()
}
/** #605: the identity of this tab (CHOSEN), and a tab that signed out and takes none (OUT), in sessionStorage. HERE is the one used last: a new tab begins with it. */
export const CHOSEN = 'send.sgit.ai.acct.chosen', OUT = 'send.sgit.ai.acct.out'
/** The sign-in with Google that an identity keeps (google-keep.mjs, #658): a record in its storage, and a database with the key of it. Both go when it ends, and when it signs out. */
export const SIGNED = 'send.sgit.ai.google.signed', signedDb = id => 'send.sgit.ai.google' + (id ? '.' + id : '')
/** What Messages keeps for a persona (feedback/page.mjs): the pictures with the key that opens them, and the device's keys for signing and for answers. It goes when the persona ends, and stays when it signs out. */
export const messagesDb = id => `send.sgit.ai.keys.${id}.feedback`
const noMessages = (id, idb) => { try { idb?.deleteDatabase(messagesDb(id)) } catch { /* nothing kept there */ } }
/** The files that a persona keeps in this browser (place-browser.mjs, #508). They go with its keys and contacts. */
export const filesDb = id => 'send.sgit.ai.files.' + id
const noFiles = (id, idb) => { try { idb?.deleteDatabase(filesDb(id)) } catch { /* nothing kept there */ } }
const unsign = (id, idb) => { try { idb?.deleteDatabase(signedDb(id)) } catch { /* nothing kept there */ } }
/** Who takes an identity leaves nothing of a sign-in from before it: no button inside the identity would reach that one (security, round 279). */
const before = (local, idb) => { local.removeItem(SIGNED); unsign('', idb) }
export const prefix = id => `send.sgit.ai.acct.${id}/`
const read = (s, k, or) => { try { return JSON.parse(s.getItem(k)) ?? or } catch { return or } }
/** The list of the personas, for whoever writes it again: a list that is there and cannot be read is never written over, because the keys it leads to can still be here. */
export const unreadable = (local = globalThis.localStorage) => { try { const t = local.getItem(ACCOUNTS); return t !== null && !Array.isArray(JSON.parse(t) ?? []) } catch { return true } }
const all = local => { if (unreadable(local)) throw Object.assign(new Error('The list of the personas in this browser cannot be read, so nothing was changed.'), { code: 'EACCOUNTS' }); return read(local, ACCOUNTS, []) }
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const names = (base, id) => { const p = prefix(id), out = []; for (let i = 0; i < base.length; i++) { const k = base.key(i); if (k?.startsWith(p)) out.push(k) } return out }

/** A storage of the shape of localStorage that keeps everything under the account's own names. */
const under = (base, id) => ({ getItem: k => base.getItem(prefix(id) + k), setItem: (k, v) => base.setItem(prefix(id) + k, v), removeItem: k => base.removeItem(prefix(id) + k) })

/** What a tab holds of the persona that was in it, outside of its names: a letter that was begun, and who was chosen for the next send. It goes when the persona ends; whoever only signs out keeps the letter. */
const IN_TAB = ['send.sgit.ai.letter-draft', 'send.sgit.ai.letter-back', 'send.sgit.ai.contact', 'send.sgit.ai.for'], clearTab = session => { for (const k of IN_TAB) session.removeItem(k) }
/** Notes of this browser that hold the id of a persona, for a while (first-persona.mjs, login.js). */
const NOTES = ['send.sgit.ai.first.new', 'send.sgit.ai.first.here', 'send.sgit.ai.acct.moving-contacts']
/** Ends one account of the list: marked first, then its names, then its database, then it leaves the list. Run again, it finishes. */
function finish(id, local, idb) {
    const list = all(local), a = list.find(x => x.id === id)
    if (a && !a.ending) local.setItem(ACCOUNTS, JSON.stringify(list.map(x => x === a ? { id, ending: true } : x)))          // the mark is shorter than what it takes the place of: a browser that is full to the last letter takes it too, and deleting is what makes room there
    for (const k of [...names(local, id), ...NOTES.filter(k => local.getItem(k)?.split(' ')[0] === id)]) local.removeItem(k)
    try { idb?.deleteDatabase('send.sgit.ai.keys.' + id) } catch { /* nothing kept there */ } noMessages(id, idb); noFiles(id, idb); unsign(id, idb)
    if (local.getItem(HERE) === id) local.removeItem(HERE)
    local.setItem(ACCOUNTS, JSON.stringify(all(local).filter(x => x.id !== id)))
    told?.postMessage({ ended: id })          // other tabs drop what they hold of it, and let go of its database
}
const told = typeof BroadcastChannel === 'function' ? new BroadcastChannel('send.sgit.ai.acct') : null
told?.unref?.()          // Node keeps a process alive for an open channel; a browser has no unref

/** Ends what is ending, or whose day is over; finishes a move that was cut off. */
export function sweep({ local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now(), idb = globalThis.indexedDB, locks = globalThis.navigator?.locks } = {}) {
    const mine = read(session, TAB, null)?.id
    for (const [id, seen] of Object.entries(read(local, TABS, {}))) if (id !== mine && !(seen > now - TAB_AGE)) drop(id, local, idb, locks)
    for (const a of unreadable(local) ? [] : all(local)) {
        if (a.ending || (a.ends === 'day' && Date.parse(a.until) <= now)) { finish(a.id, local, idb); if (!a.ending) try { local.setItem(ENDED, a.until) } catch { /* no room to say it: it ended all the same */ } }
        else if (a.bringing) try { bringIn(a.id, { local }) } catch { /* no room for it yet: what is from before is still in its old place, and the next page tries again. It never stops a page */ }
    }
}

/** What Messages kept for personas that ended before v0.2.82, which left it. Every page that knows of personas looks once, and when in doubt it leaves what is there. It deletes only what has no trace of its persona twice,
 *  with a moment between, because another tab may be making one just now: no keys, not in the list (a persona that signed out is in it), not in a tab, no pointer to it, and no tab holds its lock. A list that is missing or cannot be read is a doubt. */
export async function leftOver({ local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB, locks = globalThis.navigator?.locks, moment = 1500 } = {}) {
    const look = async () => {
        const names = new Set((await idb?.databases?.() ?? []).map(d => d.name)), ids = [...names].map(n => /^send\.sgit\.ai\.keys\.([\w-]{22})\.feedback$/.exec(n)?.[1]).filter(id => id && !names.has('send.sgit.ai.keys.' + id)); if (!ids.length) return []
        const at = [local.getItem(HERE), session.getItem(CHOSEN)], list = JSON.parse(local.getItem(ACCOUNTS)), tabs = JSON.parse(local.getItem(TABS)), tab = JSON.parse(session.getItem(TAB))
        if (!Array.isArray(list)) return []
        return ids.filter(id => !list?.some(a => a.id === id) && !Object.hasOwn(tabs ?? {}, id) && tab?.id !== id && !at.includes(id))
    }
    const first = await look(); if (!first.length) return
    await new Promise(ok => setTimeout(ok, moment)); const still = await look()
    for (const id of first.filter(x => still.includes(x))) if (locks) await locks.request(LOCK(id), { ifAvailable: true }, lock => { if (lock) noMessages(id, idb) }); else noMessages(id, idb)
}

export const RING = 'send.sgit.ai.keyring.v1'
/** In a persona's storage: the day a file of it was last saved from this browser (persona-save.mjs), for Keys (#1031). Which keys it held stands on each key's own entry (filed). Never where, nor whether it still exists. */
export const SAVED_AT = 'send.sgit.ai.file-saved'
/** Moves the list of what this browser sent before accounts into the account that stays until it is removed, never into one of a day or a tab:
 * an end by itself never takes what was there before (the conductor, step 2). Marked first, so that a move cut off is finished at the next
 * look, and after it the old place holds nothing of it (security). Entries that are there already, by id, are not doubled. */
export function bringIn(id, { local = globalThis.localStorage } = {}) {
    const list = all(local), a = list.find(x => x.id === id)
    if (a?.ends !== 'never') throw Object.assign(new Error('Only a persona that stays until it is removed can take in what was there before.'), { code: 'ENOTHERE' })
    if (!a.bringing) { a.bringing = true; local.setItem(ACCOUNTS, JSON.stringify(list)) }
    const old = read(local, RING, null), mine = read(local, prefix(id) + RING, null) ?? { version: 1, entries: [] }
    if (old?.entries?.length) {
        const have = new Set(mine.entries.map(e => e.id)), merged = { ...mine, version: mine.version ?? old.version ?? 1, entries: [...mine.entries, ...old.entries.filter(e => !have.has(e.id))] }
        local.setItem(prefix(id) + RING, JSON.stringify(merged))
        if (read(local, prefix(id) + RING, null)?.entries?.length !== merged.entries.length) throw Object.assign(new Error('The move could not be read back.'), { code: 'EMOVE' })
    }
    if (old) local.removeItem(RING)          // one that is there and cannot be read stays where it is
    local.setItem(ACCOUNTS, JSON.stringify(all(local).map(x => x.id === id ? (({ bringing, ...rest }) => rest)(x) : x)))
}

/** null only when there is no pointer to an account. With one, any fault is thrown, so that api.js stops the page rather than use the common
 * storage, where the account's things would land outside it and outlive its end (security round 142). */
export function current({ local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now(), idb = globalThis.indexedDB } = {}) {
    let pointed = false
    try { pointed = !!(session.getItem(TAB) || session.getItem(CHOSEN) || (!session.getItem(OUT) && local.getItem(HERE))) } catch { return null }          // a browser that keeps nothing has no account
    if (!pointed) { try { sweep({ local, session, now, idb }) } catch { /* nothing of an account here to protect */ } return null }
    sweep({ local, session, now, idb })
    const tab = read(session, TAB, null)
    if (tab?.id) {
        const tabs = read(local, TABS, {})
        if (!(tab.id in tabs)) { for (const k of names(session, tab.id)) session.removeItem(k); session.removeItem(TAB); session.setItem(SWEPT, '1'); return null }          // swept while the tab slept: said once (sweptBefore), and nothing fails
        local.setItem(TABS, JSON.stringify({ ...tabs, [tab.id]: now })); hold(tab.id, local)
        return { ...tab, storage: under(session, tab.id), keys: 'send.sgit.ai.keys.' + tab.id }          // its keys last as long as the tab, across its pages (security round 235)
    }          // its keys last as long as the tab, across its pages (security round 235)
    const id = session.getItem(CHOSEN) || (session.getItem(OUT) ? null : local.getItem(HERE)), a = id && !unreadable(local) && read(local, ACCOUNTS, []).find(x => x.id === id)
    if (id && !a && (unreadable(local) || read(local, ACCOUNTS, null) === null)) throw Object.assign(new Error('The list of personas cannot be read.'), { code: 'EACCOUNTS' })
    if (a && !session.getItem(CHOSEN)) session.setItem(CHOSEN, a.id)          // a tab keeps the identity it took, also when another tab changes the one used last (#605)
    return a ? { ...a, storage: under(local, a.id), keys: 'send.sgit.ai.keys.' + a.id } : null
}

/** A new identity, for this tab, with a name (#605: many identities, one per tab; its id is random and never made from a name or a mail, security). */
export function start(ends = 'never', { name = '', unnamed = false, local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now(), idb = globalThis.indexedDB } = {}) {
    if (!['tab', 'day', 'never'].includes(ends)) throw new TypeError("ends is 'tab', 'day' or 'never'")
    const a = { id: newId(), name: fits(name), ends, made: new Date(now).toISOString(), until: ends === 'day' ? new Date(now + DAY).toISOString() : null, ...unnamed && { unnamed: true } }          // unnamed: the name was made up, and the person has not chosen one yet. rename() takes it off
    const tab = ends === 'tab'; if (!tab) all(local)          // before anything is changed
    before(local, idb); if (!tab) sweep({ local, now })
    const put = tab ? [[session, TAB, JSON.stringify(a)], [local, TABS, JSON.stringify({ ...read(local, TABS, {}), [a.id]: now })]]
        : [[local, ACCOUNTS, JSON.stringify([...all(local), a])], [local, HERE, a.id], [session, CHOSEN, a.id]], was = put.map(([s, k]) => s.getItem(k))
    try { for (const [s, k, v] of put) s.setItem(k, v) } catch (e) {          // no room (#848): all as it was, and a persona of this tab is still here
        put.forEach(([s, k], i) => { try { if (was[i] === null) s.removeItem(k); else s.setItem(k, was[i]) } catch { /* it was not written */ } })
        throw e
    }
    session.removeItem(OUT); if (!tab) session.removeItem(TAB); return a
}
/** Before a new one: gives what puts the persona of this tab back, when the new one could not be finished (#848). start() takes it out of the tab, and its things stay. */
export function tabBefore(session = globalThis.sessionStorage) { const was = session.getItem(TAB); return () => { if (was !== null) session.setItem(TAB, was) } }
/** The identities of this browser that stay (not those of a tab). */
export const list = (local = globalThis.localStorage) => (unreadable(local) ? [] : all(local)).filter(a => !a.ending)
/** This tab takes this identity, and a new tab begins with it. */
export function use(id, { local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
    if (!list(local).some(a => a.id === id)) throw Object.assign(new Error('There is no such persona in this browser.'), { code: 'ENONE' })
    before(local, idb); session.removeItem(TAB); session.removeItem(OUT); session.setItem(CHOSEN, id); local.setItem(HERE, id)
}
/** Sign out: this tab leaves its identity, which stays in this browser; another tab keeps the one it has. A tab identity has nowhere to stay, so it ends. */
export function leave(id, { local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
    if (read(session, TAB, null)?.id === id) return end(id, { local, session, idb })
    under(local, id).removeItem(SIGNED); unsign(id, idb)          // and its sign-in with Google goes, in every tab (#658)
    session.removeItem(CHOSEN); session.setItem(OUT, '1'); if (local.getItem(HERE) === id) local.removeItem(HERE)
}
/** A name as a card takes it: the one rule of secret/name-rule.mjs, which key-card.mjs uses too. */
export { fits }
/** The file in Google Drive that an identity is kept in (#605 piece E): { fileId, revision, who }, or null for none. who: of the account no more than d…@example.com, in this browser only (#937); the one from before stays when the caller says none. A tab identity is never kept there. */
export function setDrive(id, drive, { local = globalThis.localStorage } = {}) {
    local.setItem(ACCOUNTS, JSON.stringify(all(local).map(a => a.id === id ? { ...a, drive: drive ? { fileId: String(drive.fileId), revision: String(drive.revision ?? ''), ...(drive.who ?? a.drive?.who) && { who: drive.who ?? a.drive.who } } : undefined } : a)))
}
/** What was removed in an identity kept in Drive, so that the removal travels (drive-merge.mjs): { list, id, at, was }. was: of a contact, the "created" of the one that was removed. In the identity's own storage. */
export const REMOVED = 'send.sgit.ai.removed'
/** In step with Drive by itself (#866, in-step.mjs): the switch of this persona, and when it was in step last. In its own storage too. */
export const STEP = 'send.sgit.ai.in-step', STEPPED = 'send.sgit.ai.in-step.last'
export function removed(storage, list, id, now = Date.now(), was = undefined) {
    if (!storage) return; let all = []; try { all = JSON.parse(storage.getItem(REMOVED)) ?? [] } catch { /* none */ }
    storage.setItem(REMOVED, JSON.stringify([...all.filter(r => !(r.list === list && r.id === id && r.was === was)), { list, id: String(id), at: new Date(now).toISOString(), ...was && { was } }]))
}
/** #665: the look of an identity, kept in its entry, and a small copy for the first paint under its own names, LOOK: { colour, mode, letters, tab, lang }
 *  and nothing more, so that persona-paint.js reads no name and no list (security, plan of #665). look comes from tidyLook() of persona-look.mjs;
 *  letters are the first letters of the name, which the caller makes again after a rename. Ending the identity removes both with its other names. */
export const LOOK = 'look'
export function setLook(id, { colour, mode, band, tab, lang }, letters, { local = globalThis.localStorage, session = globalThis.sessionStorage } = {}) {
    const own = lang ? { lang } : {}, look = { colour, mode, band, tab, ...own }, paint = JSON.stringify({ colour, mode, letters, tab, ...own }), here = read(session, TAB, null)
    if (here?.id === id) { session.setItem(TAB, JSON.stringify({ ...here, look })); session.setItem(prefix(id) + LOOK, paint); return look }
    const have = all(local); if (!have.some(a => a.id === id)) throw Object.assign(new Error('There is no such persona in this browser.'), { code: 'ENONE' })
    local.setItem(ACCOUNTS, JSON.stringify(have.map(a => a.id === id ? { ...a, look } : a))); local.setItem(prefix(id) + LOOK, paint); return look
}
/** #665: a new tab begins with this identity, and this tab stays who it is. Every later new tab begins with it too, as with the one used last: the menu says so. */
export function startNext(id, { local = globalThis.localStorage } = {}) {
    if (!list(local).some(a => a.id === id)) throw Object.assign(new Error('There is no such persona in this browser.'), { code: 'ENONE' })
    local.setItem(HERE, id)
}
/** The name of an identity, changed in place. */
export function rename(id, name, { local = globalThis.localStorage, session = globalThis.sessionStorage } = {}) {
    const n = fits(name); if (!n) throw Object.assign(new Error('Type a name.'), { code: 'ENAME' })
    const tab = read(session, TAB, null); if (tab?.id === id) { session.setItem(TAB, JSON.stringify({ ...tab, name: n, unnamed: undefined })); return n }
    local.setItem(ACCOUNTS, JSON.stringify(all(local).map(a => a.id === id ? { ...a, name: n, unnamed: undefined } : a))); return n
}

export function end(id, { local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
    if (read(session, TAB, null)?.id === id) { clearTab(session); for (const k of names(session, id)) session.removeItem(k); session.removeItem(TAB); try { idb?.deleteDatabase('send.sgit.ai.keys.' + id) } catch { /* nothing kept there */ } noMessages(id, idb); noFiles(id, idb); unsign(id, idb); const tabs = read(local, TABS, {}); delete tabs[id]; local.setItem(TABS, JSON.stringify(tabs)); return }
    if (session.getItem(CHOSEN) === id) { session.removeItem(CHOSEN); clearTab(session) }
    finish(id, local, idb)
}

/** A tab identity swept while its tab slept, said once. */
export function sweptBefore(session = globalThis.sessionStorage) { const was = session?.getItem(SWEPT); if (was) session.removeItem(SWEPT); return was || '' }          // '1': swept by age; 'gone': its database was removed under an open page
/** The account that ended by itself, said once. */
export function endedBefore(local = globalThis.localStorage) { const at = local?.getItem(ENDED); if (at) local.removeItem(ENDED); return at ?? null }

if (typeof addEventListener === 'function') addEventListener('pagehide', () => { try { sweep() } catch { /* nothing to end */ } })
if (typeof location === 'object') leftOver().catch(() => { /* the next page looks again */ })
const mine = typeof location === 'object' ? (() => { try { return current()?.id } catch { return null } })() : null
if (told && mine) told.onmessage = e => { if (e.data?.ended === mine) { try { clearTab(sessionStorage) } catch { /* no storage */ } location.replace('/login/') } }          // this tab's account ended in another tab: nothing of it stays in this page's memory
