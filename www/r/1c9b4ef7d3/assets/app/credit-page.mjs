/* app/credit-page.mjs, with its comments: website/assets/app/credit-page.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button } from './ui.js'
import { PRICES, START, PAY } from './prices.mjs'
import { read, undo, clear, money, KEY } from './credit.mjs'
const $ = id => document.getElementById(id), SAYS = { file: 'A file, sent in a picture', drive: 'A file through your Google Drive', secret: 'A password or a short text', paid: 'You paid. Thank you.' }
const day = at => new Date(`${at}T12:00:00Z`).toLocaleDateString(document.documentElement.lang.startsWith('pt') ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'long' })
function draw() {
    const { left, list } = read(); $('credit-left').textContent = money(left); $('credit-left').classList.toggle('minus', left < 0); $('credit-says').textContent = left < 0 ? 'below zero. Nothing stops: everything works as before.' : 'left of the £5.00 that you start with'
    $('credit-list').replaceChildren(...list.map((x, i) => h('li', x.off ? { class: 'off' } : {}, h('span', {}, SAYS[x.kind], ' ', h('small', {}, day(x.at))), h('b', {}, x.kind === 'paid' ? `+${money(x.pence)}` : money(-x.pence)),
        x.off || x.kind === 'paid' ? '' : h('button', { type: 'button', class: 'link', 'aria-label': `Do not count this: ${SAYS[x.kind]}, ${day(x.at)}`, onclick: () => { undo(i); draw(); $('credit-list').children[i]?.setAttribute('tabindex', '-1'); $('credit-list').children[i]?.focus() } }, 'Do not count this'))))
    $('credit-none').hidden = !!list.length; $('credit-clear').hidden = !list.length
}
$('credit-prices').replaceChildren(...Object.entries(PRICES).map(([k, p]) => h('tr', {}, h('td', {}, SAYS[k]), h('td', {}, p ? `${p}p` : 'Free'), h('td', {}, p ? `${Math.floor(START / p)} for £5` : ''))))
if (PAY) $('credit-pay').replaceChildren(h('a', { class: 'btn', href: PAY, target: '_blank', rel: 'noopener noreferrer' }, 'Pay £5'))          // a plain link: no code of anybody else on this page, and nothing of ours in the address
$('credit-clear').append(button('Clear this list', () => { clear(); draw(); $('credit-none').focus() }, 'secondary'))
addEventListener('storage', e => { if (e.key === KEY || e.key === null) draw() }); addEventListener('pageshow', draw); draw()
