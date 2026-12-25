/* photo-in.js: a photo from /tools/photo-data/ goes on to the box that sends on the home page (Issues__Send #451, "Send it"). A photo is too large for the note of
 * the tab (../secret/pass-on.mjs), so it waits in a place of its own in IndexedDB, and the note says only that it is there. The home page takes it once, and the
 * place is deleted in the same moment. It is never in an address, and nothing is sent: the box shows it, and the person sends it or not.
 *   put(file)  ->  true when it is there and the note is left
 *   take()     ->  the photo, or null; it is gone from this browser after that */
import { leaveNote } from '../secret/pass-on.mjs'

const DB = 'send.sgit.ai.photo-in', FRESH = 60 * 1000
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('photo'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error) })
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error) })
const forget = () => new Promise(ok => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => ok() })

export async function put(file) {
    try {
        const db = await open(), t = db.transaction('photo', 'readwrite'); t.objectStore('photo').put({ file, at: Date.now() }, 'one'); await done(t); db.close()
        if (leaveNote('', 'photo')) return true
    } catch { /* this browser keeps nothing: the person saves it, and chooses it on Send */ }
    await forget(); return false
}
export async function take() {
    try {
        const db = await open(), t = db.transaction('photo', 'readonly'), r = t.objectStore('photo').get('one'), got = await new Promise(ok => { r.onsuccess = () => ok(r.result); r.onerror = () => ok(null) })
        db.close(); await forget()
        return got?.file instanceof Blob && Date.now() - got.at >= 0 && Date.now() - got.at <= FRESH ? got.file : null
    } catch { await forget(); return null }
}
/** A place that was left behind, when somebody closed the tab between the two pages: it goes, and is not made when it is not there. */
export async function sweep() { if ((await indexedDB.databases?.().catch(() => []))?.some(d => d.name === DB)) await forget() }
