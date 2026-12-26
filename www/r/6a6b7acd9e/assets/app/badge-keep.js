/* badge-keep.js: keeps the badges, in the storage of this browser and nowhere else (issue 316). This is all of it:
 *
 *   localStorage['send.sgit.ai.badges'] = { "earned": { "first-secret": "2026-12-23" }, "secrets": { "count": 2, "first": 1798041600000 }, "off": true }
 *
 * earned: which badge, and the day. secrets: how many were locked, up to five, and when the first of them was, because five in one
 * minute do not count. That time goes as soon as one is locked a minute later, and all of it goes with the fifth. off: only when the
 * person switched the badges off. Never what was in a secret, for whom, a key, a fingerprint, the name of a file or an address.
 *
 * Nothing here reads the address of the page, so no link can give or show a badge. Somebody can edit the storage of their own browser
 * and have every badge. That is fine: a badge is for them alone, and nothing on this site depends on one.
 *
 * Only /send/, /open/ for a file, /keys/ and /contacts/ call this. /secret/, the tools, a use case, and /open/ for a secret say that they
 * keep nothing, so nothing is earned there, and on the other use cases neither. Without storage each function here answers "nothing", and the page goes on. */
import { badge } from './badges.js'

export const KEY = 'send.sgit.ai.badges'
const FIVE = 5, MINUTE = 60_000, DAY = /^\d{4}-\d\d-\d\d$/

/** What is kept, and only the parts that we know. Damaged text counts as nothing. null: this browser lets us keep nothing. */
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
/** True when the browser really kept it. With nothing to keep, there is no entry at all. */
function keep(state) {
    const { earned, secrets, off } = state
    try {
        if (off || secrets || Object.keys(earned).length) localStorage.setItem(KEY, JSON.stringify(state)); else localStorage.removeItem(KEY)
        return true
    } catch { return false }
}

const today = () => { const d = new Date(), two = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }

/** Call it after the thing was really done. Gives the badges that are new with it, as a list, and an empty one when they are off. */
function note(ids, change = () => []) {
    const now = kept()
    if (!now || now.off) return []
    const fresh = [...ids, ...change(now)].filter(id => badge(id) && !now.earned[id])
    for (const id of fresh) now.earned[id] = today()
    return keep(now) ? fresh : []
}
export const earn = (...ids) => note(ids)

/** One secret was locked. Five of them are a badge, when they were not all locked within one minute. */
export const lockedSecret = (...more) => note(['first-secret', ...more], now => {
    if (now.earned['five-secrets']) return []
    // the end of the minute, and not the moment: enough to tell one minute from the next, and less exact
    const s = now.secrets ?? { count: 0, first: Math.ceil(Date.now() / MINUTE) * MINUTE }
    s.count = Math.min(s.count + 1, FIVE)
    if ('first' in s && Math.abs(Date.now() - s.first) > MINUTE) delete s.first       // from here on they are not all in one minute
    now.secrets = s
    if (s.count < FIVE || 'first' in s) return []
    delete now.secrets
    return ['five-secrets']
})

/** The switch. Off: nothing is noted and no line appears. What was earned before stays until it is removed. */
export function turn(on) {
    const now = kept()
    if (!now) return false
    if (on) delete now.off; else now.off = true
    return keep(now)
}
/** The button on the shelf: every badge and the count. That somebody switched badges off is a wish and not a badge, so it stays. */
export function removeBadges() { const now = kept(); return !!now && keep({ earned: {}, ...(now.off && { off: true }) }) }
/** Every trace of the badges, the switch too: for "This device", the button of issue 71. */
export function forgetEverything() { try { localStorage.removeItem(KEY); return true } catch { return false } }
