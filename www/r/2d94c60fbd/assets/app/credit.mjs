/* app/credit.mjs, with its comments: website/assets/app/credit.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { PRICES, START, PACK } from './prices.mjs'
export const KEY = 'send.sgit.ai.credit', MOST = 50, EDGE = 100000, KINDS = ['file', 'drive', 'secret', 'paid']
const whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most, within = n => Math.max(-EDGE, Math.min(EDGE, n))
export const day = () => new Date().toISOString().slice(0, 10)
export function read() {
    let e = null; try { e = JSON.parse(localStorage.getItem(KEY)) } catch { /* none, or no storage */ }
    if (!e || typeof e !== 'object' || e.v !== 1) return { left: START, list: [], seen: [] }
    const list = (Array.isArray(e.list) ? e.list : []).filter(x => x && KINDS.includes(x.kind) && whole(x.pence, 0, EDGE) && typeof x.at === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.at)).slice(0, MOST).map(x => ({ kind: x.kind, pence: x.pence, at: x.at, ...(x.off === true ? { off: true } : {}) }))
    const seen = (Array.isArray(e.seen) ? e.seen : []).filter(x => typeof x === 'string' && /^[0-9a-f]{16}$/.test(x)).slice(0, MOST)
    return { left: whole(e.left, -EDGE, EDGE) ? e.left : START, list, seen }
}
function write({ left, list, seen }) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, left: within(left), list: list.slice(0, MOST), ...(seen.length ? { seen: seen.slice(0, MOST) } : {}) })) } catch { /* no storage: then nothing is counted */ } globalThis.sendCredit?.() }
export function note(kind) {
    const pence = PRICES[kind]; if (!(pence > 0) || !document.querySelector('.cr')) return
    const { left, list, seen } = read(); write({ left: left - pence, list: [{ kind, pence, at: day() }, ...list], seen })
    try { const on = localStorage.getItem('send.sgit.ai.used-on'); if (on === 'yes' || on !== 'no' && !navigator.webdriver) import('../usage/log.mjs').then(m => m.used(kind, pence * 10)).catch(() => {}) } catch { /* no storage */ }
}
export function clear() { write({ ...read(), list: [] }) }
export async function paid(id) {
    const kind = /^cs_(live|test)_[A-Za-z0-9_]{1,250}$/.exec(id)?.[1]; if (!kind) return 'none'; if (kind === 'test') return 'test'
    const mark = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
    const add = () => { const { left, list, seen } = read(); if (seen.includes(mark)) return 'again'; write({ left: left + PACK, list: [{ kind: 'paid', pence: PACK, at: day() }, ...list], seen: [mark, ...seen] }); return read().seen.includes(mark) ? 'added' : 'lost' }
    return navigator.locks ? navigator.locks.request(KEY, add) : add()
}
export const money = p => `${p < 0 ? '-' : ''}£${(Math.abs(p) / 100).toFixed(2)}`
