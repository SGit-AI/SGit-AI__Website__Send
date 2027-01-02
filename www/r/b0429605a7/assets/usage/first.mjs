/* usage/first.mjs, with its comments: website/assets/usage/first.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { PRICE } from './units.mjs'
import { ON, said, agree } from './log.mjs'
export const GONE = 'send-used-first'
const pence = t => `${t / 10}p`, make = (tag, set, ...in_) => { const e = Object.assign(document.createElement(tag), set); e.append(...in_); return e }
let line = null
function hide() { line?.remove(); line = null; dispatchEvent(new Event(GONE)) }
function place() { const y = scrollY, first = document.querySelector('[data-costs-after]'), above = first ?? document.querySelector('nav.site').closest('header'); if (line.previousElementSibling === above) return; above.after(line); if (y > 0 && (!first || line.getBoundingClientRect().top < 0) && !CSS.supports('overflow-anchor', 'auto') && getComputedStyle(line).position !== 'fixed') scrollBy({ top: line.offsetHeight, behavior: 'instant' }) }
export async function tell() {
    if (line || !document.querySelector('nav.site')) return; const pt = document.documentElement.lang.startsWith('pt'), at = `${pt ? '/pt' : ''}/use/credit/`
    if (location.pathname === at) return agree()
    const x = make('button', { type: 'button', className: 'link', onclick: () => { agree(); hide() } }, '\u2715'); x.setAttribute('aria-label', 'Close')
    line = make('p', { id: 'used-first', className: 'first-line' }, make('span', {}, `This browser keeps a list of what you do here, and what it costs: ${pence(PRICE.page)} a page, ${pence(PRICE.press)} a press. Only this browser has it. You start with £5.00, and nobody has to pay.`), ' ', make('a', { href: at }, 'See the list'), ' ', x); line.setAttribute('role', 'status')
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/r/b0429605a7/assets/first-line.css', onload: ok, onerror: ok }))); if (line && said() === null) place(); else hide()
    addEventListener('storage', e => { if (e.key === ON && line) hide() })
    addEventListener('costs-place', () => { if (line?.isConnected) place() })
}
