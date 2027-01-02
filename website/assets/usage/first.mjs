/* first.mjs: one line at the first visit, that things cost a little here and that nobody has to pay (Issues__Send #82; cl-1.security.semgrep, 31 December 2026: "on by default" with one line and the switch).
 * On a wide window it stands where the line of the persona stands (../first-line.css), which waits for it (../app/first-persona.mjs). On a phone it has a place of its own, under the bar, and lies over nothing (#1174). It goes with the cross, with the page of the number, and with a switch of the person. */
import { PRICE } from './units.mjs'
import { ON, said, agree } from './log.mjs'
export const GONE = 'send-used-first'
const pence = t => `${t / 10}p`, make = (tag, set, ...in_) => { const e = Object.assign(document.createElement(tag), set); e.append(...in_); return e }
let line = null
function hide() { line?.remove(); line = null; dispatchEvent(new Event(GONE)) }
/** Under the bar; and where somebody opens what they got, after it and its buttons ([data-costs-after]), because what one reads first there is the letter (#1174, #1127). Whoever has scrolled already sees nothing move: the browser holds the page, and where it cannot, we do.
 *  The line that says who one is (app/first-persona.mjs), when it is there first, comes to stand above this one: on a phone the two are one box with one cross. */
function place() {
    const y = scrollY, first = document.querySelector('[data-costs-after]'), above = first ?? document.querySelector('nav.site').closest('header'), who = document.getElementById('first-line'); if (line.previousElementSibling === above || who && who.previousElementSibling === above && who.nextElementSibling === line) return
    const main = document.querySelector('main'), at = main?.getBoundingClientRect().top, high = document.documentElement.scrollHeight; above.after(line); if (who) line.before(who)
    if (y > 0 && !CSS.supports('overflow-anchor', 'auto')) { const by = first ? (line.getBoundingClientRect().top < 0 ? document.documentElement.scrollHeight - high : 0) : main ? main.getBoundingClientRect().top - at : 0; if (by) scrollBy({ top: by, behavior: 'instant' }) }
}
export async function tell() {
    if (line || !document.querySelector('nav.site')) return; const pt = document.documentElement.lang.startsWith('pt'), at = `${pt ? '/pt' : ''}/use/credit/`
    if (location.pathname === at) return agree()          // that page says all of it
    const x = make('button', { type: 'button', className: 'link', onclick: () => { agree(); hide() } }, '\u2715'); x.setAttribute('aria-label', 'Close')
    line = make('p', { id: 'used-first', className: 'first-line' }, make('span', {}, `This browser keeps a list of what you do here, and what it costs: ${pence(PRICE.page)} a page, ${pence(PRICE.press)} a press. Only this browser has it. You start with £5.00, and nobody has to pay.`), ' ', make('a', { href: at }, 'See the list'), ' ', x); line.setAttribute('role', 'status')
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/assets/first-line.css', onload: ok, onerror: ok }))); if (line && said() === null) place(); else hide()
    addEventListener('storage', e => { if (e.key === ON && line) hide() })
    addEventListener('costs-place', () => { if (line?.isConnected) place() })          // one page, two jobs: /secret/ opens a picture, and makes one (secret/secret.mjs)
}
