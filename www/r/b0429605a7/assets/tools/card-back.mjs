/* tools/card-back.mjs, with its comments: website/assets/tools/card-back.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { $, h, say } from './common.mjs'
import { fromNote, leave, began, begin, ordinary, NOTE, NO_NOTE } from '../secret/card-key.mjs'

const HERE = /^(\/\w\w)?\/tools\/cards\/$/
export function asked() {
    const held = began(); if (!HERE.test(location.pathname)) return held && { held, all: true }
    let raw = null, note = null; try { raw = sessionStorage.getItem(NOTE); sessionStorage.removeItem(NOTE); note = JSON.parse(raw) } catch { /* no storage, or a note that cannot be read */ }
    const age = Date.now() - note?.at, now = age >= 0 && age <= 60000, key = note?.to || note?.number
    if (raw && (now || key || !note)) history.replaceState({ ...history.state, cardBack: note ? { to: note.to, number: note.number, all: !now || !!note.all } : { broken: true, all: true } }, '')
    const back = history.state?.cardBack || null
    if (back?.to) begin(back)
    return back?.to || back?.broken || !held ? back : { ...back, held, all: !back || back.all }
}
export const BACK = [
    ['Thank you', 'Thank you!', 'blossom', 0, 'Thank you for your card. It made my day.', 'THANKS'],
    ['The same to you', 'The same to you!', 'liftoff', 0, 'Thank you, and the same to you!', 'YOU TOO'],
    ['Thinking of you', 'Thinking of you', 'alpine', 0, 'I got your card. I am thinking of you, and we talk soon.', 'FOR YOU'],
]

const press = (id, text, second) => h('button', { type: 'button', id, class: `btn${second ? ' secondary' : ''}` }, text)
const NOT = 'The key of the card cannot be used here. Open the card again, and press Make one back.'
export async function answering(back) {
    if (back?.broken || back?.held?.broken) return { problem: NOT }
    if (back?.held) return { problem: 'Earlier in this tab you began an answer for one person only. No card is made here until you choose.', held: back.held }
    if (!back?.to && !back?.number) return null
    try { const { number, read } = await fromNote(back); return { number, read, person: { to: read.encryptKey, print: read.fingerprint, name: '' } } }
    catch { return { problem: NOT } }
}
const gone = new Map(), plain = path => path.replace(/^\/\w\w\//, '/')
function strip() { for (const a of document.querySelectorAll('a[hreflang][href]')) if (plain(a.pathname) === plain(location.pathname)) { gone.set(a, a.getAttribute('href')); a.removeAttribute('href'); a.tabIndex = 0; a.setAttribute('role', 'link') } }
function giveBack(a) { a.setAttribute('href', gone.get(a)); gone.delete(a); a.removeAttribute('tabindex'); a.removeAttribute('role') }
const other = e => e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey
addEventListener('click', e => { const a = e.target.closest?.('a[hreflang]'); if (gone.has(a) && !other(e)) { giveBack(a); setTimeout(() => { if (gone.size) strip() }) } }, true)
addEventListener('keydown', e => { if (e.key === 'Enter' && !other(e) && gone.has(e.target)) { e.preventDefault(); e.target.click() } })
export function answers(to, became) {
    const note = $('text-note'), was = [...note.childNodes], hidden = [document.querySelector('.c-try'), ...document.querySelectorAll('.t-how [data-open]')].filter(e => !e.hidden)
    note.textContent = to.problem ?? 'Your answer goes back to the key that came with this card. Nothing else opens it.'
    for (const e of hidden) e.hidden = true
    const parts = to.read ? [h('p', { class: 't-note', id: 'card-from' }, 'It says it is from ', h('strong', { translate: 'no' }, to.read.name), '. ', h('span', {}, 'Nobody checked that.')),
        h('details', { id: 'card-number' }, h('summary', {}, 'The number of this key'), h('p', { class: 'mono', translate: 'no' }, to.read.compare), h('p', { class: 't-note' }, 'If it matters, compare it on a call. They find it under "Only I can open the answer", where they make a card.'))] : []
    const on = to.held && press('card-go-on', 'Go on with the answer from before'), plain = press('card-ordinary', 'Make an ordinary card', true), what = [h('p', { class: 't-note' }, 'Anybody who has the picture of an ordinary card can open it.'), h('div', { class: 'h-btns' }, on, plain)]
    const ways = to.read ? h('details', { id: 'card-ways' }, h('summary', {}, 'This is not an answer'), ...what) : h('div', { id: 'card-ways', class: 'c-asks' }, ...what)
    note.after(...parts, ways); strip()
    const over = () => { for (const e of [...parts, ways]) e.remove(); for (const e of hidden) e.hidden = false; note.replaceChildren(...was) }
    const all = () => history.state?.cardBack?.all ?? true
    on?.addEventListener('click', async () => {
        const key = to.held, there = (/^pt/.test(document.documentElement.lang) ? '/pt' : '') + '/tools/cards/'
        if (!HERE.test(location.pathname)) { if (leave(key, { all: true })) location.href = there; else say($('says'), NO_NOTE); return }
        history.replaceState({ ...history.state, cardBack: { ...key, all: all() } }, ''); const next = await answering(key); over(); became(next); document.querySelector('#card-number summary')?.focus()
    })
    plain.addEventListener('click', () => {
        if (!ordinary()) return say($('says'), NO_NOTE)
        for (const a of [...gone.keys()]) giveBack(a)
        history.replaceState({ ...history.state, cardBack: history.state?.cardBack ? { all: all() } : undefined }, ''); over(); became(null)
        $('save').parentElement.before(h('p', { class: 'sg-note', id: 'card-open', tabindex: '-1' }, 'This card is open to anybody who has the picture. To answer the key of the card that you opened, open that card again, and press Make one back.')); $('card-open').focus({ preventScroll: true })
    })
}
export function along() {
    for (const a of document.querySelectorAll('a[hreflang]')) a.addEventListener('click', e => { const b = history.state?.cardBack; if (b && HERE.test(location.pathname) && !leave(b.to ? { to: b.to, number: b.number } : null, { all: !!b.all }) && b.to) { e.preventDefault(); say($('says'), NO_NOTE) } })
}
export const stale = () => !!began() && !history.state?.cardBack?.to
export function around(share) {
    const make = document.querySelector('.c-make'), title = document.querySelector('.t-top h1'), lead = document.querySelector('.t-top .h-lead')
    title.textContent = 'One back'; lead.textContent = 'Pick one. It is ready to send as it is.'
    make.classList.add('c-back'); $('events').querySelector('legend').textContent = 'Three cards to choose from'
    const all = press('all-cards', 'See all the kinds of card', true)
    all.addEventListener('click', () => { const b = history.state?.cardBack; history.replaceState({ ...history.state, cardBack: b?.to || b?.broken ? { ...b, all: true } : false }, ''); location.reload() })
    $('card-options').after(h('p', { class: 'h-btns' }, all))
    const box = h('section', { id: 'did-it-go', class: 't-card', hidden: '' }), head = text => h('h2', { tabindex: '-1' }, text)
    $('card').closest('.c-card').before(box)
    const close = () => { box.hidden = true; delete make.dataset.asks }
    const show = (...parts) => { box.replaceChildren(...parts); box.hidden = false; make.dataset.asks = 'true'; box.querySelector('h2').focus({ preventScroll: true }); box.scrollIntoView({ block: 'center' }) }
    function sent() {
        const again = press('go-again', 'Back to the card', true); again.addEventListener('click', () => { close(); $('share').focus() })
        show(head('It is on its way'), h('p', {}, 'We do not see it, and we do not know when it is opened.'), h('div', { class: 'h-btns' }, again))
    }
    function ask() {
        const yes = press('it-went', 'It is in the chat'), no = press('it-did-not', 'It is not there. Send it', true)
        yes.addEventListener('click', sent); no.addEventListener('click', () => { close(); share() })
        show(head('Did it go?'), h('p', {}, 'This card may already be in the chat. Look there before you send it again. Your card is still here.'), h('div', { class: 'h-btns' }, yes, no))
    }
    let open = false, left = false
    document.addEventListener('visibilitychange', () => {
        if (!open) return
        if (document.hidden) left = true
        else setTimeout(() => { if (open && left) { open = left = false; ask() } }, 1000)
    })
    return {
        going() { open = true; left = false },
        came(how) {
            if (!open) return
            const away = left; open = left = false
            if (how) say($('says'), 'Shared. We do not see it, and we do not know when it is opened.')
            else if (away) ask()
        },
    }
}
