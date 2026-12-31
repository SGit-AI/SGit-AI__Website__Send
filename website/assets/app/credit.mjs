/* credit.mjs: the number at the top (Issues__Send #82): everybody starts with £5.00, and each thing that is sent takes a little off. An honesty box, and not a lock.
 *
 * One entry in this browser, for whoever uses it, and in no persona: { v: 1, left: pence, list: [{ kind, pence, at: day, off? }] }, the newest 50. Never a name of a file, of a person or of a persona, and no time
 * of day. Nothing here is sent anywhere, and the counting of the site (../obs/) never reads it. It is written by the page that sent, after the send went. A closed page has no number in its bar,
 * and nothing is noted there (terms of cl-1.security.semgrep, 29 December 2026). What is read is not trusted: another page of ours can be wrong too. */
import { PRICES, START, PACK } from './prices.mjs'
export const KEY = 'send.sgit.ai.credit', MOST = 50, EDGE = 100000, KINDS = ['file', 'drive', 'secret', 'paid']
const whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most, within = n => Math.max(-EDGE, Math.min(EDGE, n))
/** Today, and no time of day. */
export const day = () => new Date().toISOString().slice(0, 10)
/** Always { left, list, seen }, and nothing in it that is not in the form above. seen: the first 16 hex of the SHA-256 of each payment that was added, so that none is added twice. */
export function read() {
    let e = null; try { e = JSON.parse(localStorage.getItem(KEY)) } catch { /* none, or no storage */ }
    if (!e || typeof e !== 'object' || e.v !== 1) return { left: START, list: [], seen: [] }
    const list = (Array.isArray(e.list) ? e.list : []).filter(x => x && KINDS.includes(x.kind) && whole(x.pence, 0, EDGE) && typeof x.at === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.at)).slice(0, MOST).map(x => ({ kind: x.kind, pence: x.pence, at: x.at, ...(x.off === true ? { off: true } : {}) }))
    const seen = (Array.isArray(e.seen) ? e.seen : []).filter(x => typeof x === 'string' && /^[0-9a-f]{16}$/.test(x)).slice(0, MOST)
    return { left: whole(e.left, -EDGE, EDGE) ? e.left : START, list, seen }
}
function write({ left, list, seen }) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, left: within(left), list: list.slice(0, MOST), ...(seen.length ? { seen: seen.slice(0, MOST) } : {}) })) } catch { /* no storage: then nothing is counted */ } globalThis.sendCredit?.() }
/** Something was sent. Only where the bar has the number: not on a closed page. */
export function note(kind) {
    const pence = PRICES[kind]; if (!(pence > 0) || !document.querySelector('.cr')) return
    const { left, list, seen } = read(); write({ left: left - pence, list: [{ kind, pence, at: day() }, ...list], seen })
    try { const on = localStorage.getItem('send.sgit.ai.used-on'); if (on === 'yes' || on !== 'no' && !navigator.webdriver) import('../usage/log.mjs').then(m => m.used(kind, pence * 10)).catch(() => {}) } catch { /* no storage */ }
}
/** The list goes, and the number stays, and which payments were added. */
export function clear() { write({ ...read(), list: [] }) }
/** Somebody comes back from Stripe with the id of a payment (/use/credit/thanks/). Gives 'added', 'again' (this one was added before), 'test' (a test payment adds nothing), 'none' (no id, or not one of Stripe's)
 *  or 'lost' (this browser keeps nothing). The id itself is never kept or shown (terms of cl-1.security.semgrep, 30 December 2026). */
export async function paid(id) {
    const kind = /^cs_(live|test)_[A-Za-z0-9_]{1,250}$/.exec(id)?.[1]; if (!kind) return 'none'; if (kind === 'test') return 'test'
    const mark = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
    const add = () => { const { left, list, seen } = read(); if (seen.includes(mark)) return 'again'; write({ left: left + PACK, list: [{ kind: 'paid', pence: PACK, at: day() }, ...list], seen: [mark, ...seen] }); return read().seen.includes(mark) ? 'added' : 'lost' }
    return navigator.locks ? navigator.locks.request(KEY, add) : add()          // two tabs at the same moment
}
export const money = p => `${p < 0 ? '-' : ''}£${(Math.abs(p) / 100).toFixed(2)}`
