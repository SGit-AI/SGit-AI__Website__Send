/* app/badge-keep.js, with its comments: website/assets/app/badge-keep.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { badge } from './badges.js'

export const KEY = 'send.sgit.ai.badges'
const FIVE = 5, MINUTE = 60_000, DAY = /^\d{4}-\d\d-\d\d$/

export function kept() {
    let raw, found
    try { raw = localStorage.getItem(KEY) } catch { return null }
    try { found = JSON.parse(raw) } catch { /* damaged */ }
    const { earned, secrets, off } = found ?? {}, clean = { earned: {} }
    for (const [id, day] of Object.entries(earned ?? {})) if (badge(id) && DAY.test(day)) clean.earned[id] = day
    if (Number.isInteger(secrets?.count) && secrets.count > 0) clean.secrets = { count: Math.min(secrets.count, FIVE), ...(Number.isFinite(secrets.first) && { first: secrets.first }) }
    if (off === true) clean.off = true
    return clean
}
function keep(state) {
    const { earned, secrets, off } = state
    try {
        if (off || secrets || Object.keys(earned).length) localStorage.setItem(KEY, JSON.stringify(state)); else localStorage.removeItem(KEY)
        return true
    } catch { return false }
}

const today = () => { const d = new Date(), two = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }

function note(ids, change = () => []) {
    const now = kept()
    if (!now || now.off) return []
    const fresh = [...ids, ...change(now)].filter(id => badge(id) && !now.earned[id])
    for (const id of fresh) now.earned[id] = today()
    return keep(now) ? fresh : []
}
export const earn = (...ids) => note(ids)

export const lockedSecret = (...more) => note(['first-secret', ...more], now => {
    if (now.earned['five-secrets']) return []
    const s = now.secrets ?? { count: 0, first: Math.ceil(Date.now() / MINUTE) * MINUTE }
    s.count = Math.min(s.count + 1, FIVE)
    if ('first' in s && Math.abs(Date.now() - s.first) > MINUTE) delete s.first       // from here on they are not all in one minute
    now.secrets = s
    if (s.count < FIVE || 'first' in s) return []
    delete now.secrets
    return ['five-secrets']
})

export function turn(on) {
    const now = kept()
    if (!now) return false
    if (on) delete now.off; else now.off = true
    return keep(now)
}
export function removeBadges() { const now = kept(); return !!now && keep({ earned: {}, ...(now.off && { off: true }) }) }
export function forgetEverything() { try { localStorage.removeItem(KEY); return true } catch { return false } }
