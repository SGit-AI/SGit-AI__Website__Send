/* app/photo-in.js, with its comments: website/assets/app/photo-in.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { leaveNote } from '../secret/pass-on.mjs'

const DB = 'send.sgit.ai.photo-in', FRESH = 60 * 1000
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('photo'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error) })
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error) })
const forget = () => new Promise(ok => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => ok() })

const b64 = b => btoa(String.fromCharCode(...b)), bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0))

export async function put(file, own = false, how = null, noun = 'photo') {          // noun: who takes it. 'photo' the home page; 'look' /open/, 'look-photo' the photo tool, both from /tools/see-inside/ (#977)
    try {
        const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
        const locked = new Blob([await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await file.arrayBuffer())])
        const db = await open(), t = db.transaction('photo', 'readwrite'); t.objectStore('photo').put({ locked, iv, at: Date.now() }, 'one'); await done(t); db.close()
        if (leaveNote(JSON.stringify({ key: b64(raw), name: file.name, type: file.type, own, how }), noun)) return true
    } catch { /* this browser keeps nothing: the person saves it, and chooses it on Send */ }
    await forget(); return false
}
export async function take(sealed) {
    try {
        const { key, name, type, own, how } = JSON.parse(sealed), db = await open(), t = db.transaction('photo', 'readonly'), r = t.objectStore('photo').get('one'), got = await new Promise(ok => { r.onsuccess = () => ok(r.result); r.onerror = () => ok(null) })
        db.close(); await forget()
        if (!(got?.locked instanceof Blob && Date.now() - got.at >= 0 && Date.now() - got.at <= FRESH)) return null
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: got.iv }, await crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['decrypt']), await got.locked.arrayBuffer())
        return { file: new File([plain], name, { type }), own: own === true, how }
    } catch { await forget(); return null }
}
export function choose(how) {
    if (!how) return
    const press = (name, value) => { const r = document.querySelector(`#send-form input[name=${name}][value=${value}]`); if (!r || r.disabled || r.closest('label').classList.contains('hidden')) return; r.checked = true; r.dispatchEvent(new CustomEvent('change', { detail: 'tool', bubbles: true })) }
    document.addEventListener('send-stage', () => setTimeout(() => {
        if (['google', 'transfer'].includes(how.way)) press('via', how.way)
    }), { once: true })
}
export async function sweep() {          // not one that is on its way right now, in another tab (security round 97)
    if (!(await indexedDB.databases?.().catch(() => []))?.some(d => d.name === DB)) return
    const age = await (async () => { const db = await open(); try { const r = db.transaction('photo', 'readonly').objectStore('photo').get('one'), got = await new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = no }); return Date.now() - got.at } finally { db.close() } })().catch(() => NaN)
    if (!(age >= 0 && age <= FRESH)) await forget()
}
