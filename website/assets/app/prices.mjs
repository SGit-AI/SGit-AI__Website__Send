/* prices.mjs: what things cost, in pence, and nothing else (Issues__Send #82). THE ONE PLACE for these numbers: the page /use/credit/ shows them from here, and credit.mjs counts with them.
 * 0 is free, and is not noted. Dinis Cruz approved them with the drawing on 29 December 2026.
 * PAY: the address of the payment page, made by a person at Stripe. Empty: the page says that paying is not open yet, and has no button.
 * PACK: what one payment adds, in pence. Stripe comes back to /use/credit/thanks/?session_id={CHECKOUT_SESSION_ID}. */
export const START = 500, PACK = 500, PRICES = { file: 5, drive: 5, secret: 2 }, PAY = ''
