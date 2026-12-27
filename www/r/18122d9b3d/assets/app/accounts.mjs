/* app/accounts.mjs, with its comments: website/assets/app/accounts.mjs of github.com/SGit-AI/SGit-AI__Website__Send */

export const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', ENDED = 'send.sgit.ai.acct.ended', DAY = 86400e3
export const CHOSEN = 'send.sgit.ai.acct.chosen', OUT = 'send.sgit.ai.acct.out'
export const prefix = id => `send.sgit.ai.acct.${id}/`
const read = (s, k, or) => { try { return JSON.parse(s.getItem(k)) ?? or } catch { return or } }
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const names = (base, id) => { const p = prefix(id), out = []; for (let i = 0; i < base.length; i++) { const k = base.key(i); if (k?.startsWith(p)) out.push(k) } return out }

const under = (base, id) => ({ getItem: k => base.getItem(prefix(id) + k), setItem: (k, v) => base.setItem(prefix(id) + k, v), removeItem: k => base.removeItem(prefix(id) + k) })

function finish(id, local, idb) {
    const list = read(local, ACCOUNTS, []), a = list.find(x => x.id === id)
    if (a && !a.ending) { a.ending = true; local.setItem(ACCOUNTS, JSON.stringify(list)) }
    for (const k of names(local, id)) local.removeItem(k)
    try { idb?.deleteDatabase('send.sgit.ai.keys.' + id) } catch { /* nothing kept there */ }
    if (local.getItem(HERE) === id) local.removeItem(HERE)
    local.setItem(ACCOUNTS, JSON.stringify(read(local, ACCOUNTS, []).filter(x => x.id !== id)))
    told?.postMessage({ ended: id })          // other tabs drop what they hold of it, and let go of its database
}
const told = typeof BroadcastChannel === 'function' ? new BroadcastChannel('send.sgit.ai.acct') : null
told?.unref?.()          // Node keeps a process alive for an open channel; a browser has no unref

export function sweep({ local = globalThis.localStorage, now = Date.now(), idb = globalThis.indexedDB } = {}) {
    for (const a of read(local, ACCOUNTS, [])) {
        if (a.ending || (a.ends === 'day' && Date.parse(a.until) <= now)) { if (!a.ending) local.setItem(ENDED, a.until); finish(a.id, local, idb) }
        else if (a.bringing) bringIn(a.id, { local })
    }
}

export const RING = 'send.sgit.ai.keyring.v1'
export function bringIn(id, { local = globalThis.localStorage } = {}) {
    const list = read(local, ACCOUNTS, []), a = list.find(x => x.id === id)
    if (a?.ends !== 'never') throw Object.assign(new Error('Only an account that stays until it is removed can take in what was there before.'), { code: 'ENOTHERE' })
    if (!a.bringing) { a.bringing = true; local.setItem(ACCOUNTS, JSON.stringify(list)) }
    const old = read(local, RING, null), mine = read(local, prefix(id) + RING, null) ?? { version: 1, entries: [] }
    if (old?.entries?.length) {
        const have = new Set(mine.entries.map(e => e.id)), merged = { ...mine, version: mine.version ?? old.version ?? 1, entries: [...mine.entries, ...old.entries.filter(e => !have.has(e.id))] }
        local.setItem(prefix(id) + RING, JSON.stringify(merged))
        if (read(local, prefix(id) + RING, null)?.entries?.length !== merged.entries.length) throw Object.assign(new Error('The move could not be read back.'), { code: 'EMOVE' })
    }
    local.removeItem(RING)
    local.setItem(ACCOUNTS, JSON.stringify(read(local, ACCOUNTS, []).map(x => x.id === id ? (({ bringing, ...rest }) => rest)(x) : x)))
}

export function current({ local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now(), idb = globalThis.indexedDB } = {}) {
    let pointed = false
    try { pointed = !!(session.getItem(TAB) || session.getItem(CHOSEN) || (!session.getItem(OUT) && local.getItem(HERE))) } catch { return null }          // a browser that keeps nothing has no account
    if (!pointed) { try { sweep({ local, now, idb }) } catch { /* nothing of an account here to protect */ } return null }
    sweep({ local, now, idb })
    const tab = read(session, TAB, null)
    if (tab?.id) return { ...tab, storage: under(session, tab.id), keys: null }
    const id = session.getItem(CHOSEN) || (session.getItem(OUT) ? null : local.getItem(HERE)), a = id && read(local, ACCOUNTS, []).find(x => x.id === id)
    if (id && !a && read(local, ACCOUNTS, null) === null) throw Object.assign(new Error('The list of accounts cannot be read.'), { code: 'EACCOUNTS' })
    if (a && !session.getItem(CHOSEN)) session.setItem(CHOSEN, a.id)          // a tab keeps the identity it took, also when another tab changes the one used last (#605)
    return a ? { ...a, storage: under(local, a.id), keys: 'send.sgit.ai.keys.' + a.id } : null
}

export function start(ends = 'never', { name = '', local = globalThis.localStorage, session = globalThis.sessionStorage, now = Date.now() } = {}) {
    if (!['tab', 'day', 'never'].includes(ends)) throw new TypeError("ends is 'tab', 'day' or 'never'")
    const a = { id: newId(), name: fits(name), ends, made: new Date(now).toISOString(), until: ends === 'day' ? new Date(now + DAY).toISOString() : null }
    session.removeItem(OUT)
    if (ends === 'tab') { session.setItem(TAB, JSON.stringify(a)); return a }
    sweep({ local, now }); session.removeItem(TAB)
    local.setItem(ACCOUNTS, JSON.stringify([...read(local, ACCOUNTS, []), a])); local.setItem(HERE, a.id); session.setItem(CHOSEN, a.id); return a
}
export const list = (local = globalThis.localStorage) => read(local, ACCOUNTS, []).filter(a => !a.ending)
export function use(id, { local = globalThis.localStorage, session = globalThis.sessionStorage } = {}) {
    if (!list(local).some(a => a.id === id)) throw Object.assign(new Error('There is no such identity in this browser.'), { code: 'ENONE' })
    session.removeItem(TAB); session.removeItem(OUT); session.setItem(CHOSEN, id); local.setItem(HERE, id)
}
export function leave(id, { local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
    if (read(session, TAB, null)?.id === id) return end(id, { local, session, idb })
    session.removeItem(CHOSEN); session.setItem(OUT, '1'); if (local.getItem(HERE) === id) local.removeItem(HERE)
}
export function fits(name) {
    let out = ''; for (const c of String(name).normalize('NFC').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()) { if ([...out].length === 40 || new TextEncoder().encode(out + c).length > 64) break; out += c }
    return out.normalize('NFC').trim()
}
export function rename(id, name, { local = globalThis.localStorage, session = globalThis.sessionStorage } = {}) {
    const n = fits(name); if (!n) throw Object.assign(new Error('Type a name.'), { code: 'ENAME' })
    const tab = read(session, TAB, null); if (tab?.id === id) { session.setItem(TAB, JSON.stringify({ ...tab, name: n })); return n }
    local.setItem(ACCOUNTS, JSON.stringify(read(local, ACCOUNTS, []).map(a => a.id === id ? { ...a, name: n } : a))); return n
}

export function end(id, { local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
    if (read(session, TAB, null)?.id === id) { for (const k of names(session, id)) session.removeItem(k); session.removeItem(TAB); return }
    if (session.getItem(CHOSEN) === id) session.removeItem(CHOSEN)
    finish(id, local, idb)
}

export function endedBefore(local = globalThis.localStorage) { const at = local?.getItem(ENDED); if (at) local.removeItem(ENDED); return at ?? null }

if (typeof addEventListener === 'function') addEventListener('pagehide', () => { try { sweep() } catch { /* nothing to end */ } })
const mine = typeof location === 'object' ? (() => { try { return current()?.id } catch { return null } })() : null
if (told && mine) told.onmessage = e => { if (e.data?.ended === mine) location.replace('/login/') }          // this tab's account ended in another tab: nothing of it stays in this page's memory
