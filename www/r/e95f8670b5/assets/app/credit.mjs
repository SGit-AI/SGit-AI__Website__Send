/* app/credit.mjs, with its comments: website/assets/app/credit.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { PRICES, START } from './prices.mjs'
export const KEY = 'send.sgit.ai.credit', MOST = 50, EDGE = 100000, KINDS = ['file', 'drive', 'secret', 'paid']
const whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most, within = n => Math.max(-EDGE, Math.min(EDGE, n))
export function read() {
    let e = null; try { e = JSON.parse(localStorage.getItem(KEY)) } catch { /* none, or no storage */ }
    if (!e || typeof e !== 'object' || e.v !== 1) return { left: START, list: [] }
    const list = (Array.isArray(e.list) ? e.list : []).filter(x => x && KINDS.includes(x.kind) && whole(x.pence, 0, EDGE) && typeof x.at === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.at)).slice(0, MOST).map(x => ({ kind: x.kind, pence: x.pence, at: x.at, ...(x.off === true ? { off: true } : {}) }))
    return { left: whole(e.left, -EDGE, EDGE) ? e.left : START, list }
}
function write({ left, list }) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, left: within(left), list: list.slice(0, MOST) })) } catch { /* no storage: then nothing is counted */ } globalThis.sendCredit?.() }
export function note(kind) {
    const pence = PRICES[kind]; if (!(pence > 0) || !document.querySelector('.cr')) return
    const { left, list } = read(); write({ left: left - pence, list: [{ kind, pence, at: new Date().toISOString().slice(0, 10) }, ...list] })
}
export function undo(i) { const c = read(), x = c.list[i]; if (!x || x.off || x.kind === 'paid') return; x.off = true; write({ left: c.left + x.pence, list: c.list }) }
export function clear() { write({ left: read().left, list: [] }) }
export const money = p => `${p < 0 ? '-' : ''}£${(Math.abs(p) / 100).toFixed(2)}`
