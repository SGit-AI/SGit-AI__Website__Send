/* missing.js: did a part of our own code not load on this page? (Issues__Send #528; cl-1.observability and cl-1.send.dev-ops, 31 December 2026.) After a release a page that was open lost its code, for a day, and nobody saw it until
 * Dinis Cruz met it. So this is counted: one note for a page at most, the step code.missing, with one word: "current" (the page is of the version that is live), "older", or "unknown" (it cannot tell).
 * Never which part, no words of the error, and nothing while the browser says that it is offline. nav.js loads it once the page is there, only where the counting is on; /about/privacy/ says it. */
import { count } from './count.js'
const CODE = /^\/r\/[0-9a-f]{10}\/assets\/[\w./-]+\.(?:m?js|css)$/, BROKEN = /dynamically imported module|Importing a module script failed/i
/** An address of the code of this site. */
const ours = url => { try { const u = new URL(url, location.href); return u.origin === location.origin && CODE.test(u.pathname) } catch { return false } }
/** /version.js is the version that is live now: as code, because the policy of our main pages lets them load code from this site and ask it for nothing else. */
async function age() {
    const here = document.querySelector('[data-version]')?.dataset.version
    try { const live = (await import(`/version.js?${Date.now()}`)).default; return !here || !/^v\d+\.\d+\.\d+$/.test(live) ? 'unknown' : live === here ? 'current' : 'older' } catch { return 'unknown' }
}
let said = false
async function missing() { if (said || navigator.onLine === false) return; said = true; count('code.missing', await age()) }
addEventListener('error', e => { const t = e.target; if (/^(?:SCRIPT|LINK)$/.test(t?.tagName) && ours(t.src || t.href)) missing() }, true)
addEventListener('unhandledrejection', e => { if (BROKEN.test(e.reason?.message ?? '')) missing() })
if (window.codeMissing) missing()          // before this file was here: boot.js, the first script of our main pages, saw it
// what a page catches itself, as most of ours do: the browser's own list of what was asked, with the answer. Not every browser gives the answer
try { new PerformanceObserver(l => { if (l.getEntries().some(e => e.responseStatus >= 400 && ours(e.name))) missing() }).observe({ type: 'resource', buffered: true }) } catch { /* the two above are left */ }
