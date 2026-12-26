/* account-end.js: imported first by the pages that show what an account of just this browser holds (#507: /login/, /sent/, /keys/,
 * /contacts/). When its day is over, everything of this address goes here, before the page's own code reads anything: a module
 * that is imported first runs first, and an opening of IndexedDB waits for a deletion asked for before it. Such a page does not show
 * one thing of an account that has ended, even when the day passed while the browser was closed. See account.mjs. */
try {
    const until = localStorage.getItem('send.sgit.ai.account.until')
    if (until && Date.parse(until) <= Date.now()) {
        localStorage.clear(); sessionStorage.clear(); localStorage.setItem('send.sgit.ai.account.ended', until)
        for (const n of ['send.sgit.ai.keys', 'send.sgit.ai.places', 'send.sgit.ai.photo-in']) indexedDB.deleteDatabase(n)
        indexedDB.databases?.().then(all => { for (const d of all) indexedDB.deleteDatabase(d.name) }, () => {})
        globalThis.caches?.keys().then(all => { for (const c of all) caches.delete(c) }, () => {})
    }
} catch { /* a browser that keeps nothing has nothing to end */ }
