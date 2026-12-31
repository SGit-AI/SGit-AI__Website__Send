/* home-examples.js: the nine made-up examples of the home page (Issues__Send #496, the drawing that Dinis Cruz approved on 29 December 2026), and "What do you want to send?" below them.
 * Everything that they say stands in the page, in its language: each small picture is a button with the name, what is inside, how many pages, and the use case it is about. This script only shows
 * one of them. Nothing moves by itself. It sends nothing, and keeps nothing: another example at the next load is known from the history entry of this page alone. */
const $ = id => document.getElementById(id), all = [...document.querySelectorAll('#x-small button')], N = all.length, { folder } = $('x-small').dataset          // of the page's own language (#820)
const it = i => { const b = all[i]; return { id: b.dataset.x, name: b.querySelector('b').textContent, says: b.querySelector('span').textContent, pages: Number(b.dataset.n), front: b.dataset.front, to: b.dataset.to, one: b.dataset.one } }
/** Pages with two arrows. from: the example that it shows. */
function pager(img, back, on, count, first = () => {}) {
    let x = 0, n = 1
    const draw = () => { const e = it(x); img.src = `${folder}${e.id}-${n}.webp`; img.alt = e.says; const had = document.activeElement; back.hidden = n === 1; on.hidden = n === e.pages; count.hidden = e.pages === 1; count.textContent = `${n} of ${e.pages}`; if (had === back && back.hidden) on.focus({ preventScroll: true }); if (had === on && on.hidden) back.focus({ preventScroll: true }) }
    const step = d => { n = Math.max(1, Math.min(it(x).pages, n + d)); draw() }
    back.addEventListener('click', () => step(-1)); on.addEventListener('click', () => step(1))
    return { show: i => { x = i; n = 1; draw(); first() }, step }
}
/** A swipe to the side, where the finger still scrolls the page up and down. */
function swipe(at, go) {
    let x0 = null, moved = false; at.style.touchAction = 'pan-y'
    at.addEventListener('pointerdown', e => { x0 = e.clientX; moved = false }); at.addEventListener('pointerup', e => { const d = x0 === null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(d) > 45) { moved = true; go(d < 0 ? 1 : -1) } })
    at.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); e.stopPropagation() } }, true); at.addEventListener('dragstart', e => e.preventDefault())
}

// 0. "What do you want to make?" at the top of the home page (Issues__Send #1102; Dinis Cruz said yes to the drawing on 31 December 2026). Each tile is a link that works without this script.
// The card is made here: the maker of /tools/cards/ stands in the page, hidden, and its code and its looks come with the press. "Choose a file" gives the file to the box that sends, with one press.
// It sends nothing, keeps nothing and counts nothing.
{
    const file = $('m-file'), place = $('m-card'), tiles = document.querySelector('.m-tiles'), card = document.querySelector('[data-make=card]')
    const plain = e => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)

    file.addEventListener('click', e => { const input = document.querySelector('#send-form #file'); if (!input || !plain(e)) return; e.preventDefault(); input.click() })

    let maker = null
    const look = href => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: ok, onerror: no })))
    /** The looks first, so that nothing stands there bare. When a part does not come, the way of the link is still there. */
    const load = () => maker ??= Promise.all([look('/assets/tools/tools.css'), look('/assets/tools/cards.css')]).then(() => import('../tools/cards.mjs')).then(() => { place.querySelector('[data-tool]').hidden = false })
    function turn(on) { place.hidden = !on; tiles.hidden = on; $('make').classList.toggle('m-on', on) }
    card.addEventListener('click', async e => {
        if (!plain(e)) return; e.preventDefault(); if (history.state?.make !== 'card') history.pushState({ make: 'card' }, ''); turn(true); $('m-card-h').focus({ preventScroll: true }); $('make').scrollIntoView({ block: 'start' }); if (!maker) $('m-says').textContent = 'One moment.'
        try { await load(); $('m-says').textContent = '' } catch { location.href = card.href }
    })
    // one's own key, once the page is there: the part "This is your key" is a link to Keys until then (cl-1.send.persona)
    // and its place keeps the height that it came with, also when the key has less to say: nothing below it jumps under a finger (cl-1.send.qa, 31 December 2026). Another width is measured anew.
    const part = $('your-key'), hold = () => { part.style.minHeight = `${part.getBoundingClientRect().height}px` }; let wide = innerWidth
    addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; part.style.minHeight = '' } })
    const mine = () => { hold(); return import('./your-key.mjs').catch(() => {}) }; const soon = () => setTimeout(mine, 300)          // a moment after the load, so that it is no part of what the page itself asks for (tools/budget.json)
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true })
    $('m-back').addEventListener('click', () => { if (history.state?.make === 'card') history.back(); else { turn(false); card.focus({ preventScroll: true }) } })
    addEventListener('popstate', e => { const on = e.state?.make === 'card'; if (on && !place.hidden || !on && place.hidden) return; if (on) return card.click(); turn(false); card.focus({ preventScroll: true }) })          // the back button of a phone is how people leave a card: it goes back to what one can make, and not out of the page
    if (history.state?.make === 'card') card.click()          // the page was loaded again while a card was open
}

// 1. The examples
const inside = pager($('x-page'), $('x-page-back'), $('x-page-on'), $('x-pages')), was = history.state?.example
let c = Math.floor(Math.random() * N), open = false; if (c === was) c = (c + 1 + Math.floor(Math.random() * (N - 1))) % N          // another one at each load
function show(i) {
    c = (i + N) % N; const e = it(c), cover = $('x-cover'); cover.src = e.front; cover.alt = e.name
    $('x-count').replaceChildren(Object.assign(document.createElement('b'), { textContent: e.name }), ' ', Object.assign(document.createElement('span'), { textContent: `Example ${c + 1} of ${N}` })); $('x-says').textContent = e.says; $('x-how').href = e.to
    all.forEach((b, k) => b.setAttribute('aria-current', String(k === c))); const list = $('x-small'); if (list.scrollWidth > list.clientWidth) list.scrollLeft = all[c].offsetLeft - list.clientWidth / 2 + 30
    turn(false); history.replaceState({ ...history.state, example: c }, '')
}
function turn(to) {
    open = to; $('x-car').classList.toggle('x-open', open); $('x-front').hidden = open; $('x-in').hidden = !open; $('x-they').hidden = !open; $('x-open').textContent = open ? 'Close it again' : 'Open this picture'; if (open) inside.show(c)
}
const go = d => open ? inside.step(d) : show(c + d)
all.forEach((b, i) => b.addEventListener('click', () => show(i))); $('x-back').addEventListener('click', () => show(c - 1)); $('x-on').addEventListener('click', () => show(c + 1))
$('x-open').addEventListener('click', () => turn(!open)); $('x-front').addEventListener('click', () => { turn(true); $('x-open').focus({ preventScroll: true }) })
$('x-car').addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && !(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); go(d) } }); swipe($('x-pic'), go)
show(c)
// the small ones are one picture, which comes when the page is there
const small = () => $('x-small').classList.add('x-ready'); if (document.readyState === 'complete') small(); else addEventListener('load', small, { once: true })

// 2. What do you want to send? and who should read it
const who = () => document.querySelector('#x-who input:checked').value, see = pager($('x-see'), $('x-see-back'), $('x-see-on'), $('x-sees')); let k = (c + 3) % N
const tabs = all.map((b, i) => { const t = Object.assign(document.createElement('button'), { type: 'button', textContent: it(i).name }); t.addEventListener('click', () => pick(i)); return t })
/** The way on is the page about just this: for one person where that was chosen (cl-1.send.conductor and Dinis: every action leads to its use case). */
function like() { const e = it(k), w = who(); $('x-like').href = w === 'open' ? e.to : e.one; for (const p of document.querySelectorAll('#x-who [data-who]')) p.hidden = p.dataset.who !== w }
function pick(i) { k = i; tabs.forEach((t, n) => t.setAttribute('aria-pressed', String(n === k))); const e = it(k); $('x-send').src = e.front; $('x-send').alt = e.name; see.show(k); like() }
$('x-tabs').append(...tabs); $('x-two').hidden = false; swipe($('x-see').parentElement, d => see.step(d))
// its pictures come when somebody is near them
like(); new IntersectionObserver((seen, o) => { if (seen.some(x => x.isIntersecting)) { o.disconnect(); pick(k) } }, { rootMargin: '300px' }).observe($('what'))

// 3. The choice goes along to the box that sends
const box = value => document.querySelector(`#send-form input[name=who][value=${value}]`), line = $('x-for')
const says = () => { const w = who(), b = [...document.querySelectorAll('#x-who label')].find(l => l.querySelector('input').checked); line.hidden = w === 'open'; line.querySelector('b').textContent = b.textContent.trim() }
$('x-who').addEventListener('change', () => { like(); says(); const r = box(who() === 'open' ? 'open' : 'person'); if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) } })
line.querySelector('button').addEventListener('click', () => { $('x-who').scrollIntoView({ block: 'center' }); document.querySelector('#x-who input:checked').focus({ preventScroll: true }) })
// on a phone nobody drops anything
if (matchMedia('(pointer: coarse)').matches) for (const h of document.querySelectorAll('[data-touch]')) { h.dataset.start = h.dataset.touch; h.textContent = h.dataset.touch }
