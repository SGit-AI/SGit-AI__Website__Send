/* credit.mjs: the number at the top (Issues__Send #82): everybody starts with £5.00, and each thing that is sent takes a little off. An honesty box, and not a lock.
 *
 * One entry in this browser, for whoever uses it, and in no persona: { v: 1, left: pence, list: [{ kind, pence, at: day, off? }] }, the newest 50. Never a name of a file, of a person or of a persona, and no time
 * of day. Nothing here is sent anywhere, and the counting of the site (../obs/) never reads it. It is written by the page that sent, after the send went. A closed page has no number in its bar,
 * and nothing is noted there (terms of cl-1.security.semgrep, 29 December 2026). What is read is not trusted: another page of ours can be wrong too. */
import { PRICES, START } from './prices.mjs'
export const KEY = 'send.sgit.ai.credit', MOST = 50, EDGE = 100000, KINDS = ['file', 'drive', 'secret', 'paid']
const whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most, within = n => Math.max(-EDGE, Math.min(EDGE, n))
/** Always { left, list }, and nothing in it that is not in the form above. */
export function read() {
    let e = null; try { e = JSON.parse(localStorage.getItem(KEY)) } catch { /* none, or no storage */ }
    if (!e || typeof e !== 'object' || e.v !== 1) return { left: START, list: [] }
    const list = (Array.isArray(e.list) ? e.list : []).filter(x => x && KINDS.includes(x.kind) && whole(x.pence, 0, EDGE) && typeof x.at === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.at)).slice(0, MOST).map(x => ({ kind: x.kind, pence: x.pence, at: x.at, ...(x.off === true ? { off: true } : {}) }))
    return { left: whole(e.left, -EDGE, EDGE) ? e.left : START, list }
}
function write({ left, list }) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, left: within(left), list: list.slice(0, MOST) })) } catch { /* no storage: then nothing is counted */ } globalThis.sendCredit?.() }
/** Something was sent. Only where the bar has the number: not on a closed page. */
export function note(kind) {
    const pence = PRICES[kind]; if (!(pence > 0) || !document.querySelector('.cr')) return
    const { left, list } = read(); write({ left: left - pence, list: [{ kind, pence, at: new Date().toISOString().slice(0, 10) }, ...list] })
}
/** "Do not count this": the place in the list. */
export function undo(i) { const c = read(), x = c.list[i]; if (!x || x.off || x.kind === 'paid') return; x.off = true; write({ left: c.left + x.pence, list: c.list }) }
/** The list goes, and the number stays. */
export function clear() { write({ left: read().left, list: [] }) }
export const money = p => `${p < 0 ? '-' : ''}£${(Math.abs(p) / 100).toFixed(2)}`
