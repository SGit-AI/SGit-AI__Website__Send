/* app/google-keep.mjs, with its comments: website/assets/app/google-keep.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { current, SIGNED, signedDb, TAB, CHOSEN, setDrive } from './accounts.mjs'
import { GOOGLE } from './google-config.js'

const V = 1, RSA = { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, HOUR = 3600e3
const text = b => btoa(String.fromCharCode(...new Uint8Array(b))), bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0))
let at, of
const tab = () => { try { return `${sessionStorage.getItem(TAB)}|${sessionStorage.getItem(CHOSEN)}` } catch { return '' } }
const place = () => at !== undefined && of === tab() ? at : at = (() => { try { const a = current(); return { who: a?.id ?? '', store: a?.storage ?? localStorage, db: signedDb(a?.id) } } catch { return null } finally { of = tab() } })()
const bound = (id, ends) => new TextEncoder().encode(JSON.stringify([V, place().who, id, ends, GOOGLE.clientId]))          // a record that is moved to another identity, or given another end, does not open

async function keys(mode, f) {
    const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error ?? new Error('blocked')) })
    const r = indexedDB.open(place().db, 1); r.onupgradeneeded = () => r.result.createObjectStore('keys')
    const d = await ask(r); d.onversionchange = () => d.close()
    try { const t = d.transaction('keys', mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = () => no(t.error) }), [got] = await Promise.all([ask(f(t.objectStore('keys'))), done]); return got } finally { d.close() }
}
const record = () => { try { return JSON.parse(place().store.getItem(SIGNED)) } catch { return null } }
export const there = () => { try { return place() ? place().store.getItem(SIGNED) !== null : null } catch { return null } }

export async function load() {
    const r = there() ? record() : null
    if (!r) { if (there()) drop(); return null }
    try {
        const left = r.ends - Date.now(); if (r.v !== V || typeof r.id !== 'string' || !(left > 0 && left <= HOUR)) throw 0
        const key = await crypto.subtle.decrypt(RSA, await keys('readonly', s => s.get(r.id)), bytes(r.key))
        const open = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt'])
        return { id: r.id, ends: r.ends, token: new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(r.iv), additionalData: bound(r.id, r.ends) }, open, bytes(r.data))) }
    } catch { drop(typeof r.id === 'string' ? r.id : undefined); return null }
}

export async function save({ token, ends }) {
    if (!place()) return null
    try {
        const id = crypto.randomUUID(), pair = await crypto.subtle.generateKey(RSA, false, ['encrypt', 'decrypt']), once = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12))
        const lock = await crypto.subtle.importKey('raw', once, 'AES-GCM', false, ['encrypt'])
        const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bound(id, ends) }, lock, new TextEncoder().encode(token)), key = await crypto.subtle.encrypt(RSA, pair.publicKey, once)
        await keys('readwrite', s => { s.clear(); return s.put(pair.privateKey, id) })          // the pair of the sign-in before this one goes
        place().store.setItem(SIGNED, JSON.stringify({ v: V, id, ends, key: text(key), iv: text(iv), data: text(data) }))
        tell('in'); return id
    } catch { return null }
}

export function drop(id) {
    if (!place()) return
    if (id === undefined) try { const a = current(); if (a?.drive?.who) setDrive(a.id, { ...a.drive, who: '' }) } catch { /* nothing kept */ }          // disconnected by the person: which account it was goes too (#937)
    try { if (id !== undefined && there() && record()?.id !== id) return; place().store.removeItem(SIGNED); indexedDB.deleteDatabase(place().db) } catch { /* nothing kept */ }
    tell('out')
}

const heard = new Set(), channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('send.sgit.ai.google.signed') : null
const tell = what => { if (place()) channel?.postMessage({ who: place().who, what }) }
export const onChange = f => { heard.add(f) }
const hear = what => { for (const f of heard) f(what) }
if (channel) channel.onmessage = e => {
    if (!place() || e.data?.who !== place().who || !['in', 'out'].includes(e.data.what)) return
    if (e.data.what === 'out') try { place().store.removeItem(SIGNED) } catch { /* nothing kept */ }          // a copy of a tab has its own storage, and the same identity
    hear(e.data.what)
}
addEventListener('storage', e => { if (place() && e.newValue === null && (e.key === null || e.key.endsWith(SIGNED)) && there() === false) hear('out') })
