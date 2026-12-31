/* photo-in.js: a photo from /tools/photo-data/ goes on to the box that sends on the home page (Issues__Send #451, "Send it"), and so does a password or a passphrase, as a small
 * text file (#415). A photo is too large for the note of
 * the tab (../secret/pass-on.mjs), so it waits in a place of its own in IndexedDB, encrypted, and the key to it is in that note only. So when the tab is
 * closed on the way, what is left behind can be read by nobody. The home page takes it once, and the place is deleted in the same moment. It is never in an address, and nothing is sent: the box shows it, and the person sends it or not.
 *   put(file, own)  ->  true when it is there and the note is left. own: the person decided what stays in this photo, so Send does not take it off again
 *                       how: { way: 'google' or 'transfer' }, what the person chose on the page of the tool (who opens it is the box's first choice: no words, #522 e)
 *   take(sealed)    ->  { file, own, how }, or null; it is gone from this browser after that
 *   choose(how)     chooses the same in the box, when the file is in it. The person can choose otherwise there */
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
/** A way that this browser has not got stays as the box has it. The event has a detail, so that send.js takes "who" for the choice of a person, and does not go back to "whoever has the picture". */
export function choose(how) {
    if (!how) return
    const press = (name, value) => { const r = document.querySelector(`#send-form input[name=${name}][value=${value}]`); if (!r || r.disabled || r.closest('label').classList.contains('hidden')) return; r.checked = true; r.dispatchEvent(new CustomEvent('change', { detail: 'tool', bubbles: true })) }
    document.addEventListener('send-stage', () => setTimeout(() => {
        if (['google', 'transfer'].includes(how.way)) press('via', how.way)
    }), { once: true })
}
/** A place that was left behind, when somebody closed the tab between the two pages: it goes, and is not made when it is not there. */
export async function sweep() {          // not one that is on its way right now, in another tab (security round 97)
    if (!(await indexedDB.databases?.().catch(() => []))?.some(d => d.name === DB)) return
    const age = await (async () => { const db = await open(); try { const r = db.transaction('photo', 'readonly').objectStore('photo').get('one'), got = await new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = no }); return Date.now() - got.at } finally { db.close() } })().catch(() => NaN)
    if (!(age >= 0 && age <= FRESH)) await forget()
}
