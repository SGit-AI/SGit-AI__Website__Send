/* obs/missing.js, with its comments: website/assets/obs/missing.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { count } from './count.js'
const CODE = /^\/r\/[0-9a-f]{10}\/assets\/[\w./-]+\.(?:m?js|css)$/, BROKEN = /dynamically imported module|Importing a module script failed/i
const ours = url => { try { const u = new URL(url, location.href); return u.origin === location.origin && CODE.test(u.pathname) } catch { return false } }
async function age() {
    const here = document.querySelector('[data-version]')?.dataset.version
    try { const live = (await import(`/version.js?${Date.now()}`)).default; return !here || !/^v\d+\.\d+\.\d+$/.test(live) ? 'unknown' : live === here ? 'current' : 'older' } catch { return 'unknown' }
}
let said = false
async function missing() { if (said || navigator.onLine === false) return; said = true; count('code.missing', await age()) }
addEventListener('error', e => { const t = e.target; if (/^(?:SCRIPT|LINK)$/.test(t?.tagName) && ours(t.src || t.href)) missing() }, true)
addEventListener('unhandledrejection', e => { if (BROKEN.test(e.reason?.message ?? '')) missing() })
if (window.codeMissing) missing()
try { new PerformanceObserver(l => { if (l.getEntries().some(e => e.responseStatus >= 400 && ours(e.name))) missing() }).observe({ type: 'resource', buffered: true }) } catch { /* the two above are left */ }
