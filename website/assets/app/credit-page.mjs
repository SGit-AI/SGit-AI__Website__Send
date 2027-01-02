/* credit-page.mjs: /use/credit/ (Issues__Send #82), the page behind the number at the top. */
import { h, button } from './ui.js'
import { PAY } from './prices.mjs'
import { read, clear, money, KEY } from './credit.mjs'
const $ = id => document.getElementById(id), SAYS = { file: 'A file, sent in a picture', drive: 'A file through your Google Drive', secret: 'A password or a short text', paid: 'You paid. Thank you.' }
const day = at => new Date(`${at}T12:00:00Z`).toLocaleDateString(document.documentElement.lang.startsWith('pt') ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'long' })
// the list and the bill of usage/log.mjs. A driven browser (our own checks) has them where it asks: ?try=usage, or a list. Until they are here the big number is not known, and no amount is shown
let usage = false; try { usage = !navigator.webdriver || new URLSearchParams(location.search).get('try') === 'usage' || Object.keys(localStorage).some(k => k.startsWith('send.sgit.ai.used')) } catch { /* no storage */ }
function draw() {
    const { left, list, seen } = read(); if (!usage) { $('credit-left').textContent = money(left); $('credit-left').classList.toggle('minus', left < 0) } $('credit-says').textContent = left < 0 ? 'below zero. Nothing stops: everything works as before.' : seen.length ? 'left, with what you paid. Thank you.' : 'left of the £5.00 that you start with'
    if (!$('credit-list')) return dispatchEvent(new Event('send-used'))          // the list of usage/page.mjs stands in its place, and says the number too
    $('credit-list').replaceChildren(...list.map(x => h('li', x.off ? { class: 'off' } : {}, h('span', {}, SAYS[x.kind], ' ', h('small', {}, day(x.at))), h('b', {}, x.kind === 'paid' ? `+${money(x.pence)}` : money(-x.pence)))))
    $('credit-none').hidden = !!list.length; $('credit-clear').hidden = !list.length
}
// Paying: said from PAY alone, and nowhere in the page itself, so that no word there is wrong on the day the address comes. A plain link in the same tab, so that Stripe brings people back to where they were: no code of anybody else on this page, and nothing of ours in the address
$('credit-pay').replaceChildren(...PAY ? [h('a', { class: 'btn', href: PAY, rel: 'noreferrer', 'aria-describedby': 'credit-know' }, 'Pay £5'), h('ul', { id: 'credit-know' }, h('li', {}, 'Pay £5, once. Nothing renews.'), h('li', {}, 'The number is kept in this browser. If the browser is cleared, it is gone, and what you paid too.'), h('li', {}, 'This is not an access key for our server. That is the Starter Pack.'))]
    : [h('p', {}, 'Paying is not open yet. Nothing waits for it: everything works.')])
$('credit-clear').append(button('Clear this list', () => { clear(); draw(); $('credit-none').focus() }, 'secondary'))
addEventListener('storage', e => { if (e.key === KEY || e.key === null) draw() }); addEventListener('pageshow', draw); draw()
if (usage) import('../usage/page.mjs').then(m => m.show($('credit-list').closest('section'))).catch(() => {})
