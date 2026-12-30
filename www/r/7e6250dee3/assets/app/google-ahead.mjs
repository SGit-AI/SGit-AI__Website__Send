/* app/google-ahead.mjs, with its comments: website/assets/app/google-ahead.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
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
