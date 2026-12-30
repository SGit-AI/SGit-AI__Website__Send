/* google-ahead.mjs: the window of Google for the page that comes next (Issues__Send #937). /login/ opens it in its own press, and never gets the answer: it reaches nobody. The state goes to /login/drive/?new
 * in the storage of this tab, never in an address, and is taken once, also when it is too old (cl-1.security.semgrep, 30 Dec 2026).
 *   askAhead({ name, have })  false when the window was blocked: then the next page offers the press. name: the one that the page showed. have: "I have one already"
 *   takeAsked()               -> { state, name, have }, or null */
import { openGoogle, PATIENCE } from './google-config.js'

const NOTE = 'send.sgit.ai.google.asked'
export function askAhead({ name = '', have = false } = {}) {
    const { state, win } = openGoogle({ another: true }); if (!win) return false
    try { sessionStorage.setItem(NOTE, JSON.stringify({ state, at: Date.now(), name, have })); return true } catch { win.close(); return false }          // no storage: the next page asks by itself
}
export function takeAsked(now = Date.now()) {
    try {
        const n = JSON.parse(sessionStorage.getItem(NOTE)); sessionStorage.removeItem(NOTE)
        return /^[0-9a-f]{32}$/.test(n?.state) && now >= n.at && now - n.at < PATIENCE ? { state: n.state, name: String(n.name ?? ''), have: n.have === true } : null
    } catch { return null }
}
