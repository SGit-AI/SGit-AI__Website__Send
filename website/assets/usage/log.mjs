/* log.mjs: what somebody did on this site, and what it cost, in this browser and for whoever uses it (Dinis Cruz, 31 December 2026; Issues__Send #82). On for everybody, from the first page (Dinis Cruz: "all actions even opening or re-opening a page should cost something"),
 * said in one line at the first visit (first.mjs), and off with one press at /use/credit/. A robot and a driven browser write nothing. It sends nothing, and the counting of the site (../obs/), Ask Send, a persona, its file and Google Drive never get it. The form was read by cl-1.security.semgrep (31 December 2026).
 *
 *   send.sgit.ai.used.<day>    the lines of one day: [{ t, u, p, c }]. t: the hour, 0 to 23, and never the minute. u: a unit. p: a page of the list that the build makes, 'private', or 'other'. c: tenths of a penny.
 *                              A job (use-cases.md of cl-1.send.billing) is one line: { t, j, s, e, c }. j: its id. s: which steps were done. e: done, stopped or failed. Each step costs a little, once; the rest comes when it worked;
 *                              what failed because of us costs nothing. The page and the presses that belong to it are not charged beside it.
 *   send.sgit.ai.used.days     { v: 1, before, days: { <day>: { <unit>: [how many, how much] } } }: days older than KEEP, with no page and no hour. before: what is older still, or was cleared, as one number.
 *   send.sgit.ai.used.worth    { '<unit> <page>': 0, 0.5 or 2 }: what the person changed on the bill
 *
 * There is no field in which free text could stand: what is not in the form is dropped, when it is written and when it is read. Never what somebody types, a name, a key, the words of a button, or an address. */
import { PRICE, PAGES, JOBS } from './units.mjs'
export const ON = 'send.sgit.ai.used-on', KEPT = 'send.sgit.ai.used.', OLD = `${KEPT}days`, WORTH = `${KEPT}worth`, KEEP = 30, LAST = 90, ROOM = 1000000, MOST = 5000
/** Of the number at the top these are taken off by app/credit.mjs already: here they are only written down. */
const COUNTED = ['file', 'drive', 'secret'], JOB = { file: 'send-a-file', drive: 'send-a-file', secret: 'pass-a-password' }, ENDS = ['done', 'stopped', 'failed'], KINDS = [...Object.keys(PRICE), ...COUNTED, ...Object.keys(JOBS)], DAY = /^\d{4}-\d\d-\d\d$/, whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most
const store = () => globalThis.localStorage, get = k => { try { return JSON.parse(store().getItem(k)) } catch { return null } }, put = (k, x) => { try { store().setItem(k, JSON.stringify(x)); return true } catch { return false } }
const robot = () => navigator.webdriver || /HeadlessChrome|PhantomJS|Lighthouse|bot|crawl|spider|slurp/i.test(navigator.userAgent)
/** The person said 'yes' (the line was closed, or it was switched on again) or 'no' (switched off). Nothing said: on, and the line is there. */
export const said = () => { try { return store().getItem(ON) } catch { return 'no' } }, isOn = () => { const s = said(); return s === 'yes' || s !== 'no' && !robot() }
const two = n => String(n).padStart(2, '0'), dayOf = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, back = n => { const d = new Date(); d.setDate(d.getDate() - n); return dayOf(d) }
/** The page that stands here, from the list of the build and never as the address says it: { p, open }. */
export function here(path = location.pathname) { const at = path.replace(/^\/[a-z]{2}(?=\/)/, x => x === '/pt' ? '' : x), kind = Object.hasOwn(PAGES, at) ? PAGES[at] : null; return { p: kind === null ? 'other' : kind === 'private' ? 'private' : at, open: kind === '' } }
const knows = p => p === 'private' || p === 'other' || Object.hasOwn(PAGES, p)
const jobLine = x => { const steps = Object.hasOwn(JOBS, x.j) && JOBS[x.j].steps.map(s => s[0]); return steps && whole(x.t, 23) && whole(x.c, 1000) && ENDS.includes(x.e) && Array.isArray(x.s) && x.s.every(s => steps.includes(s)) && new Set(x.s).size === x.s.length ? { t: x.t, j: x.j, s: x.s, e: x.e, c: x.c } : null }
const line = x => x && typeof x === 'object' && 'j' in x ? jobLine(x) : x && !Object.hasOwn(JOBS, x.u) && whole(x.t, 23) && KINDS.includes(x.u) && knows(x.p) && whole(x.c, 1000) ? { t: x.t, u: x.u, p: x.p, c: x.c } : null
/** The days that have lines, the newest first, and the lines of one, in the order in which they came. */
export const days = () => { try { return Object.keys(store()).filter(k => k.startsWith(KEPT) && DAY.test(k.slice(KEPT.length))).map(k => k.slice(KEPT.length)).sort().reverse() } catch { return [] } }
export const lines = day => { const l = get(KEPT + day); return Array.isArray(l) ? l.slice(0, MOST).map(line).filter(Boolean) : [] }
/** { before, days } of what is older. */
export function older() {
    const o = get(OLD), out = { before: 0, days: {} }; if (o?.v !== 1) return out
    if (Number.isInteger(o.before) && Math.abs(o.before) <= 1e8) out.before = o.before
    for (const [d, units] of Object.entries(o.days ?? {})) if (DAY.test(d) && units && typeof units === 'object') { const ok = Object.entries(units).filter(([u, v]) => KINDS.includes(u) && Array.isArray(v) && whole(v[0], 1e6) && whole(v[1], 1e8)); if (ok.length) out.days[d] = Object.fromEntries(ok.map(([u, v]) => [u, [v[0], v[1]]])) }
    return out
}
export const WORTHS = [0, .5, 1, 2], item = x => x.j ? x.j : x.u === 'press' ? 'press' : `${x.u} ${x.p}`
export const worths = () => Object.fromEntries(Object.entries(get(WORTH) ?? {}).filter(([k, v]) => WORTHS.includes(v) && (k === 'press' || Object.hasOwn(JOBS, k) || KINDS.includes(k.split(' ')[0]) && knows(k.slice(k.indexOf(' ') + 1)))))
export function setWorth(k, v) { const w = worths(); if (v === 1) delete w[k]; else if (WORTHS.includes(v)) w[k] = v; put(WORTH, w); show() }
/** What a line costs with what the person changed, and what of it the number at the top has to lose here. */
export const cost = (x, w) => x.c * (w[item(x)] ?? 1), off = (x, w) => cost(x, w) - (COUNTED.includes(x.u) || x.e === 'done' ? x.c : 0)
/** All that is to be taken off the number, in tenths of a penny. */
export function spent() { const w = worths(), o = older(); return o.before + days().reduce((a, d) => a + lines(d).reduce((b, x) => b + off(x, w), 0), 0) }
/** One day becomes a total: the money goes into before, and how many of what stays for a while. */
function fold(day, o, w) { const sum = {}; for (const x of lines(day)) { const s = sum[x.j ?? x.u] ??= [0, 0]; s[0]++; s[1] += cost(x, w); o.before += off(x, w) } o.before = Math.round(o.before); for (const s of Object.values(sum)) s[1] = Math.round(s[1]); o.days[day] = sum; store().removeItem(KEPT + day) }
/** Days older than KEEP become totals, totals older than LAST go, and the oldest days go first when all of it is too large. */
export function tidy() {
    const w = worths(), o = older(), was = JSON.stringify(o), list = days(), edge = back(KEEP), last = back(LAST); let room = list.reduce((n, d) => n + (store().getItem(KEPT + d)?.length ?? 0), 0)
    for (const d of list.reverse()) { const size = store().getItem(KEPT + d)?.length ?? 0; if (d >= edge && room <= ROOM) break; fold(d, o, w); room -= size }
    for (const d of Object.keys(o.days)) if (d < last) delete o.days[d]
    if (JSON.stringify(o) !== was) put(OLD, { v: 1, ...o })
}
/** The job that goes on, on this page only: { j, s, paid, presses }. It is written down when it ends. */
let now = null, came = false, rest = null          // rest: the job that stopped on this page. When it goes on, its line comes out again, and no step costs twice
const goOn = j => { if (now || rest?.j !== j) return; const { day, line: was, ...job } = rest, list = lines(day), i = list.findLastIndex(x => JSON.stringify(x) === was); rest = null; if (i >= 0) { list.splice(i, 1); put(KEPT + day, list) } now = job }
const show = () => { globalThis.sendUsed = isOn() ? spent() + (now?.paid ?? 0) : 0; globalThis.sendCredit?.(); globalThis.dispatchEvent?.(new Event('send-used')) }
/** One more line today; without: takes lines out before it. */
function add(x, without = l => l) { const at = new Date(), day = dayOf(at), list = lines(day), ok = line({ t: at.getHours(), ...x }); if (!ok || list.length >= MOST) return; const l = without(list); l.push(ok); put(KEPT + day, l); show() }
/** Takes the newest of these out: a press, or the page, that belongs to what comes now. One thing, one price. */
const without = (list, u, n) => { for (const { p } = here(); n > 0; n--) { const i = list.findLastIndex(y => y.u === u && y.p === p); if (i < 0) break; list.splice(i, 1) } return list }
/** Something was done. u: a unit. price: only for what app/credit.mjs has taken off already: then its job is finished. */
export function used(u, price) {
    if (!isOn() || !KINDS.includes(u)) return; if (JOB[u]) return end('done', JOB[u], price); const { p, open } = here(); if (u === 'press' && !open) return
    if (u === 'page') came = true; else if (now) now.presses++; add({ u, p, c: PRICE[u] })
}
/** A step of a job is done: charged once, however often somebody goes back. Another job on the same page ends the one before. */
export function step(j, s) {
    if (!isOn() || !Object.hasOwn(JOBS, j)) return; const all = JOBS[j].steps, i = all.findIndex(x => x[0] === s); if (i < 0) return; if (now && now.j !== j) end('stopped'); goOn(j)
    now ??= { j, s: [], paid: 0, presses: 0 }; for (const [id, , c] of all.slice(0, i + 1)) if (!now.s.includes(id)) { now.s.push(id); now.paid += c } show()
}
/** The job is over. done: all of its price, which app/credit.mjs took off already. stopped: its steps. failed: nothing, because it was us. */
export function end(e, j = now?.j, price = JOBS[j]?.price) {
    if (e === 'done') goOn(j); if (!isOn() || !j || e !== 'done' && !now) return; if (now && now.j !== j) end('stopped'); const was = now?.j === j ? now : { s: [], paid: 0, presses: 1 }, page = came ? 1 : 0; now = null; came = false
    add({ j, s: e === 'done' ? JOBS[j].steps.map(x => x[0]) : was.s, e, c: e === 'done' ? price : e === 'failed' ? 0 : was.paid }, l => without(without(l, 'press', was.presses), 'page', page))
    if (e === 'stopped') { const day = dayOf(new Date()), last = lines(day).at(-1); rest = last?.j === j ? { ...was, presses: 0, day, line: JSON.stringify(last) } : null } else rest = null
}
/** The lines go, and the number stays. */
export function clear() { const w = worths(), o = older(); for (const d of days()) fold(d, o, w); put(OLD, { v: 1, before: o.before, days: {} }); try { store().removeItem(WORTH) } catch { /* none */ } show() }
/** The line of the first visit was read (first.mjs): it does not come again. */
export const agree = () => { try { store().setItem(ON, 'yes') } catch { /* no storage */ } }
/** Switched on or off by the person. Off: nothing more is written, and what is there stays until it is cleared. */
export function turn(on) { try { store().setItem(ON, on ? 'yes' : 'no') } catch { /* no storage: then not here */ } show(); if (on) begin() }
let going = false
/** Each page that is opened, also again and also with Back, and each press of a person. nav.js calls it, on every page but the one after a payment. */
export function begin() {
    if (!isOn()) return; if (!going) { going = true; tidy(); addEventListener('pageshow', e => { if (e.persisted) used('page') }); addEventListener('storage', e => { if (!isOn()) now = rest = null; if (e.key === null || e.key.startsWith('send.sgit.ai.used')) show() })
        document.addEventListener('click', e => { if (e.isTrusted && e.target?.closest?.('a[href], button, summary, select, input:is([type=checkbox], [type=radio], [type=file]), [role=button]')) used('press') }, { capture: true, passive: true })
        document.addEventListener('send-job', e => { const [j, s] = Array.isArray(e.detail) ? e.detail : []; if (s === 'stopped' || s === 'failed') end(s); else if (s === 'own-key') { if (now) end('done', now.j, 0) } else step(j, s) }); addEventListener('pagehide', () => end('stopped')) }
    used('page'); if (said() === null) import('./first.mjs').then(m => m.tell()).catch(() => {})
}
