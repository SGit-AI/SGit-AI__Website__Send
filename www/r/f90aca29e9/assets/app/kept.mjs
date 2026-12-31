/* app/kept.mjs, with its comments: website/assets/app/kept.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { about, database, showable, GROUPS, OTHER } from './kept-names.mjs'

const bytes = text => new TextEncoder().encode(text).length
const ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })

function notes(store, where) {
    const out = []
    for (let i = 0; i < store.length; i++) { const key = store.key(i), value = key === null ? null : store.getItem(key); if (value !== null) out.push({ where, ...about(key), size: bytes(value), holds: null, name: showable(key) ? key : null }) }
    return out
}
const opened = (idb, name) => new Promise((ok, no) => {
    const r = idb.open(name); let made = false
    r.onupgradeneeded = () => { made = true; r.transaction.abort() }
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result) }; r.onerror = e => { e.preventDefault?.(); made ? ok(null) : no(r.error) }; r.onblocked = () => no(new Error('blocked'))
})
const sizeOf = x => Number.isSafeInteger(x?.size) ? x.size : x?.bytes?.byteLength ?? null
async function inside(idb, name) {
    const db = await opened(idb, name); if (!db) return null
    try {
        const names = [...db.objectStoreNames], holds = { stores: {} }, files = names.length === 2 && names.includes('entries') && names.includes('bytes'); let size = null
        if (names.length) {
            const t = db.transaction(names, 'readonly')
            for (const n of names) holds.stores[n] = await ask(t.objectStore(n).count())
            const list = files ? 'entries' : names.includes('things') ? 'things' : null
            if (list) size = (await ask(db.transaction(list, 'readonly').objectStore(list).getAll())).reduce((sum, x) => sum + (sizeOf(x) ?? 0), 0)
        }
        return { where: 'browser', ...files ? { label: 'Files that you keep with Send, encrypted', group: 'files', persona: false } : database(name), size, holds, name: null }
    } finally { db.close() }
}
async function pieces(store, name) {
    const box = await store.open(name); let size = 0, n = 0
    for (const r of await box.matchAll()) { n++; size += (await r.blob()).size }
    return { where: 'browser', ...name === 'sg-vault-blocks' ? { label: 'Pieces of vaults that you opened, encrypted', group: 'vaults' } : { label: OTHER, group: 'other' }, persona: false, size, holds: { stores: { pieces: n } }, name: null }
}

export async function inBrowser({ local = () => globalThis.localStorage, session = () => globalThis.sessionStorage, idb = globalThis.indexedDB, store = () => globalThis.caches, cookie = () => document.cookie } = {}) {
    const entries = [], blocked = [], look = async (what, f) => { try { entries.push(...(await f()).filter(Boolean)) } catch { blocked.push(what) } }
    await look('browser', () => notes(local(), 'browser')); await look('tab', () => notes(session(), 'tab'))
    let names = null; try { names = (await idb.databases()).map(d => d.name) } catch { /* Firefox before 126 names none */ }
    if (names) for (const n of names) await look('databases', async () => [await inside(idb, n)])
    else { blocked.push('databases'); for (const n of ['send.sgit.ai.keys', 'send.sgit.ai.google', 'send.sgit.ai.places']) await look('databases', async () => [await inside(idb, n)]) }
    await look('pieces', async () => { const c = store(); if (!c) return []; const out = []; for (const n of await c.keys()) out.push(await pieces(c, n)); return out })
    await look('cookies', () => cookie().split('; ').filter(Boolean).map(c => ({ where: 'browser', label: OTHER, group: 'other', persona: false, size: bytes(c), holds: null, name: null })))
    return { entries, blocked: [...new Set(blocked)] }
}
export function grouped(entries) {
    return GROUPS.map(group => { const l = entries.filter(e => e.group === group); return { group, entries: l, size: l.reduce((n, e) => n + (e.size ?? 0), 0), unsized: l.filter(e => e.size === null).length } }).filter(g => g.entries.length)
}
