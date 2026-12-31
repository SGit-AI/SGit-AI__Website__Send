/* first.mjs: one line at the first visit, that things cost a little here and that nobody has to pay (Issues__Send #82; cl-1.security.semgrep, 31 December 2026: "on by default" with one line and the switch).
 * It stands where the line of the persona stands (../first-line.css), which waits for it (../app/first-persona.mjs). It goes with the cross, with the page of the number, and with a switch of the person. */
import { PRICE } from './units.mjs'
import { ON, said, agree } from './log.mjs'
export const GONE = 'send-used-first'
const pence = t => `${t / 10}p`, make = (tag, set, ...in_) => { const e = Object.assign(document.createElement(tag), set); e.append(...in_); return e }
let line = null
function hide() { line?.remove(); line = null; dispatchEvent(new Event(GONE)) }
export async function tell() {
    if (line || !document.querySelector('nav.site')) return; const pt = document.documentElement.lang.startsWith('pt'), at = `${pt ? '/pt' : ''}/use/credit/`
    if (location.pathname === at) return agree()          // that page says all of it
    const x = make('button', { type: 'button', className: 'link', onclick: () => { agree(); hide() } }, '\u2715'); x.setAttribute('aria-label', 'Close')
    line = make('p', { id: 'used-first', className: 'first-line' }, make('span', {}, `This browser keeps a list of what you do here, and what it costs: ${pence(PRICE.page)} a page, ${pence(PRICE.press)} a press. Only this browser has it. You start with £5.00, and nobody has to pay.`), ' ', make('a', { href: at }, 'See the list'), ' ', x); line.setAttribute('role', 'status')
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/assets/first-line.css', onload: ok, onerror: ok }))); if (line && said() === null) document.body.append(line); else hide()
    addEventListener('storage', e => { if (e.key === ON && line) hide() })
}
