/* app/accounts.mjs, with its comments: website/assets/app/accounts.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { fits } from '../secret/name-rule.mjs'

export const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', ENDED = 'send.sgit.ai.acct.ended', DAY = 86400e3
export const TABS = 'send.sgit.ai.acct.tabs', TAB_AGE = 14 * DAY, SWEPT = 'send.sgit.ai.acct.swept'
const LOCK = id => `send.sgit.ai.tab.${id}`
let held = null
function hold(id, local) {
    if (held === id) return; held = id
    globalThis.navigator?.locks?.request(LOCK(id), () => new Promise(() => {})).catch(() => {})
    const seen = () => { const t = read(local, TABS, {}); if (id in t) { t[id] = Date.now(); local.setItem(TABS, JSON.stringify(t)) } }
    globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') seen() })
    if (globalThis.document) setInterval(seen, 3600e3)
}
function drop(id, local, idb, locks) {
    const gone = () => { const t = read(local, TABS, {}); delete t[id]; local.setItem(TABS, JSON.stringify(t)) }
    const go = () => { unsign(id, idb); noMessages(id, idb); noFiles(id, idb); let r; try { r = idb?.deleteDatabase('send.sgit.ai.keys.' + id) } catch { return } if (r && typeof r === 'object') r.onsuccess = gone; else gone() }
    if (locks) locks.request(LOCK(id), { ifAvailable: true }, lock => { if (lock) go() }).catch(() => {}); else go()
}
export const CHOSEN = 'send.sgit.ai.acct.chosen', OUT = 'send.sgit.ai.acct.out'
export const SIGNED = 'send.sgit.ai.google.signed', signedDb = id => 'send.sgit.ai.google' + (id ? '.' + id : '')
export const messagesDb = id => `send.sgit.ai.keys.${id}.feedback`
const noMessages = (id, idb) => { try { idb?.deleteDatabase(messagesDb(id)) } catch { /* nothing kept there */ } }
export const filesDb = id => 'send.sgit.ai.files.' + id
const noFiles = (id, idb) => { try { idb?.deleteDatabase(filesDb(id)) } catch { /* nothing kept there */ } }
const unsign = (id, idb) => { try { idb?.deleteDatabase(signedDb(id)) } catch { /* nothing kept there */ } }
const before = (local, idb) => { local.removeItem(SIGNED); unsign('', idb) }
export const prefix = id => `send.sgit.ai.acct.${id}/`
const read = (s, k, or) => { try { return JSON.parse(s.getItem(k)) ?? or } catch { return or } }
export const unreadable = (local = globalThis.localStorage) => { try { const t = local.getItem(ACCOUNTS); return t !== null && !Array.isArray(JSON.parse(t) ?? []) } catch { return true } }
const all = local => { if (unreadable(local)) throw Object.assign(new Error('The list of the personas in this browser cannot be read, so nothing was changed.'), { code: 'EACCOUNTS' }); return read(local, ACCOUNTS, []) }
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const names = (base, id) => { const p = prefix(id), out = []; for (let i = 0; i < base.length; i++) { const k = base.key(i); if (k?.startsWith(p)) out.push(k) } return out }

const under = (base, id) => ({ getItem: k => base.getItem(prefix(id) + k), setItem: (k, v) => base.setItem(prefix(id) + k, v), removeItem: k => base.removeItem(prefix(id) + k) })

const IN_TAB = ['send.sgit.ai.letter-draft', 'send.sgit.ai.letter-back', 'send.sgit.ai.contact', 'send.sgit.ai.for'], clearTab = session => { for (const k of IN_TAB) session.removeItem(k) }
const NOTES = ['send.sgit.ai.first.new', 'send.sgit.ai.first.here', 'send.sgit.ai.acct.moving-contacts']
function finish(id, local, idb) {
    const list = all(local), a = list.find(x => x.id === id)
    if (a && !a.ending) local.setItem(ACCOUNTS, JSON.stringify(list.map(x => x === a ? { id, ending: true } : x)))
    for (const k of [...names(local, id), ...NOTES.filter(k => local.getItem(k)?.split(' ')[0] === id)]) local.removeItem(k)
    try { idb?.deleteDatabase('send.sgit.ai.keys.' + id) } catch { /* nothing kept there */ } noMessages(id, idb); noFiles(id, idb); unsign(id, idb)
    if (local.getItem(HERE) === id) local.removeItem(HERE)
    local.setItem(ACCOUNTS, JSON.stringify(all(local).filter(x => x.id !== id)))
    told?.postMessage({ ended: id })
}
const told = typeof BroadcastChannel === 'function' ? new BroadcastChannel('send.sgit.ai.acct') : null
told?.unref?.()

export function sweep({ local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now(), idb = globalThis.indexedDB, locks = globalThis.navigator?.locks } = {}) {
    const mine = read(session, TAB, null)?.id
    for (const [id, seen] of Object.entries(read(local, TABS, {}))) if (id !== mine && !(seen > now - TAB_AGE)) drop(id, local, idb, locks)
    for (const a of unreadable(local) ? [] : all(local)) {
        if (a.ending || (a.ends === 'day' && Date.parse(a.until) <= now)) { finish(a.id, local, idb); if (!a.ending) try { local.setItem(ENDED, a.until) } catch { /* no room to say it: it ended all the same */ } }
        else if (a.bringing) try { bringIn(a.id, { local }) } catch { /* no room for it yet: what is from before is still in its old place, and the next page tries again. It never stops a page */ }
    }
}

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
export const SAVED_AT = 'send.sgit.ai.file-saved'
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
    if (old) local.removeItem(RING)
    local.setItem(ACCOUNTS, JSON.stringify(all(local).map(x => x.id === id ? (({ bringing, ...rest }) => rest)(x) : x)))
}

export function current({ local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now(), idb = globalThis.indexedDB } = {}) {
    let pointed = false
    try { pointed = !!(session.getItem(TAB) || session.getItem(CHOSEN) || (!session.getItem(OUT) && local.getItem(HERE))) } catch { return null }
    if (!pointed) { try { sweep({ local, session, now, idb }) } catch { /* nothing of an account here to protect */ } return null }
    sweep({ local, session, now, idb })
    const tab = read(session, TAB, null)
    if (tab?.id) {
        const tabs = read(local, TABS, {})
        if (!(tab.id in tabs)) { for (const k of names(session, tab.id)) session.removeItem(k); session.removeItem(TAB); session.setItem(SWEPT, '1'); return null }
        local.setItem(TABS, JSON.stringify({ ...tabs, [tab.id]: now })); hold(tab.id, local)
        return { ...tab, storage: under(session, tab.id), keys: 'send.sgit.ai.keys.' + tab.id }
    }
    const id = session.getItem(CHOSEN) || (session.getItem(OUT) ? null : local.getItem(HERE)), a = id && !unreadable(local) && read(local, ACCOUNTS, []).find(x => x.id === id)
    if (id && !a && (unreadable(local) || read(local, ACCOUNTS, null) === null)) throw Object.assign(new Error('The list of personas cannot be read.'), { code: 'EACCOUNTS' })
    if (a && !session.getItem(CHOSEN)) session.setItem(CHOSEN, a.id)
    return a ? { ...a, storage: under(local, a.id), keys: 'send.sgit.ai.keys.' + a.id } : null
}

export function start(ends = 'never', { name = '', unnamed = false, local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now(), idb = globalThis.indexedDB } = {}) {
    if (!['tab', 'day', 'never'].includes(ends)) throw new TypeError("ends is 'tab', 'day' or 'never'")
    const a = { id: newId(), name: fits(name), ends, made: new Date(now).toISOString(), until: ends === 'day' ? new Date(now + DAY).toISOString() : null, ...unnamed && { unnamed: true } }
    const tab = ends === 'tab'; if (!tab) all(local)
    before(local, idb); if (!tab) sweep({ local, now })
    const put = tab ? [[session, TAB, JSON.stringify(a)], [local, TABS, JSON.stringify({ ...read(local, TABS, {}), [a.id]: now })]]
        : [[local, ACCOUNTS, JSON.stringify([...all(local), a])], [local, HERE, a.id], [session, CHOSEN, a.id]], was = put.map(([s, k]) => s.getItem(k))
    try { for (const [s, k, v] of put) s.setItem(k, v) } catch (e) {
        put.forEach(([s, k], i) => { try { if (was[i] === null) s.removeItem(k); else s.setItem(k, was[i]) } catch { /* it was not written */ } })
        throw e
    }
    session.removeItem(OUT); if (!tab) session.removeItem(TAB); return a
}
export function tabBefore(session = globalThis.sessionStorage) { const was = session.getItem(TAB); return () => { if (was !== null) session.setItem(TAB, was) } }
export const list = (local = globalThis.localStorage) => (unreadable(local) ? [] : all(local)).filter(a => !a.ending)
export function use(id, { local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
    if (!list(local).some(a => a.id === id)) throw Object.assign(new Error('There is no such persona in this browser.'), { code: 'ENONE' })
    before(local, idb); session.removeItem(TAB); session.removeItem(OUT); session.setItem(CHOSEN, id); local.setItem(HERE, id)
}
export function leave(id, { local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
    if (read(session, TAB, null)?.id === id) return end(id, { local, session, idb })
    under(local, id).removeItem(SIGNED); unsign(id, idb)
    session.removeItem(CHOSEN); session.setItem(OUT, '1'); if (local.getItem(HERE) === id) local.removeItem(HERE)
}
export { fits }
export function setDrive(id, drive, { local = globalThis.localStorage } = {}) {
    local.setItem(ACCOUNTS, JSON.stringify(all(local).map(a => a.id === id ? { ...a, drive: drive ? { fileId: String(drive.fileId), revision: String(drive.revision ?? ''), ...(drive.who ?? a.drive?.who) && { who: drive.who ?? a.drive.who } } : undefined } : a)))
}
export const REMOVED = 'send.sgit.ai.removed'
export const STEP = 'send.sgit.ai.in-step', STEPPED = 'send.sgit.ai.in-step.last'
export function removed(storage, list, id, now = Date.now(), was = undefined) {
    if (!storage) return; let all = []; try { all = JSON.parse(storage.getItem(REMOVED)) ?? [] } catch { /* none */ }
    storage.setItem(REMOVED, JSON.stringify([...all.filter(r => !(r.list === list && r.id === id && r.was === was)), { list, id: String(id), at: new Date(now).toISOString(), ...was && { was } }]))
}
export const LOOK = 'look'
export function setLook(id, { colour, mode, band, tab, lang }, letters, { local = globalThis.localStorage, session = globalThis.sessionStorage } = {}) {
    const own = lang ? { lang } : {}, look = { colour, mode, band, tab, ...own }, paint = JSON.stringify({ colour, mode, letters, tab, ...own }), here = read(session, TAB, null)
    if (here?.id === id) { session.setItem(TAB, JSON.stringify({ ...here, look })); session.setItem(prefix(id) + LOOK, paint); return look }
    const have = all(local); if (!have.some(a => a.id === id)) throw Object.assign(new Error('There is no such persona in this browser.'), { code: 'ENONE' })
    local.setItem(ACCOUNTS, JSON.stringify(have.map(a => a.id === id ? { ...a, look } : a))); local.setItem(prefix(id) + LOOK, paint); return look
}
export function startNext(id, { local = globalThis.localStorage } = {}) {
    if (!list(local).some(a => a.id === id)) throw Object.assign(new Error('There is no such persona in this browser.'), { code: 'ENONE' })
    local.setItem(HERE, id)
}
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

export function sweptBefore(session = globalThis.sessionStorage) { const was = session?.getItem(SWEPT); if (was) session.removeItem(SWEPT); return was || '' }
export function endedBefore(local = globalThis.localStorage) { const at = local?.getItem(ENDED); if (at) local.removeItem(ENDED); return at ?? null }

if (typeof addEventListener === 'function') addEventListener('pagehide', () => { try { sweep() } catch { /* nothing to end */ } })
if (typeof location === 'object') leftOver().catch(() => { /* the next page looks again */ })
const mine = typeof location === 'object' ? (() => { try { return current()?.id } catch { return null } })() : null
if (told && mine) told.onmessage = e => { if (e.data?.ended === mine) { try { clearTab(sessionStorage) } catch { /* no storage */ } location.replace('/login/') } }
