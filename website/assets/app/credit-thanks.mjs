/* credit-thanks.mjs: /use/credit/thanks/ (Issues__Send #82). Stripe brings somebody back here after a payment, and £5.00 is added to the number of this browser, once for each payment.
 * A static page cannot ask Stripe if it is true, and says so: it is an honesty box, and nothing of ours trusts this number as paid. */
import { paid, read, money, day } from './credit.mjs'
const $ = id => document.getElementById(id)
const SAYS = {
    added: ['Thank you!', 'Stripe sent you back here, so £5.00 is added. We do not check it: it is an honesty box.'],
    again: ['Thank you!', 'Your £5.00 is in the number already. Nothing is added twice.'],
    test: ['This was a test payment', 'It came back as it should, and it adds nothing.'],
    lost: ['Thank you!', 'Your payment went to Stripe. This browser keeps nothing for us, so the number here could not change.'],
    none: ['This is where a payment comes back to', 'Nothing is added now.']
}
let how = 'lost'; try { how = await paid(window.creditBack?.() ?? '') } catch { /* no storage, or no way to make the short hash: it says that the number could not change */ }
const { left, list } = read(); if (how === 'none' && list.some(x => x.kind === 'paid' && x.at === day())) how = 'again'          // the page was loaded again, or in the other language
$('thanks-title').textContent = SAYS[how][0]; $('thanks-says').textContent = SAYS[how][1]; $('thanks-left').textContent = money(left); $('thanks-left').classList.toggle('minus', left < 0); $('thanks-number').hidden = how === 'lost'
document.body.dataset.thanks = how; $('thanks-title').focus()
