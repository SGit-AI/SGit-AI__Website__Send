/* app/home-examples.js, with its comments: website/assets/app/home-examples.js of github.com/SGit-AI/SGit-AI__Website__Send */
const $ = id => document.getElementById(id), all = [...document.querySelectorAll('#x-small button')], N = all.length, folder = '/assets/examples/home/'
const it = i => { const b = all[i]; return { id: b.dataset.x, name: b.querySelector('b').textContent, says: b.querySelector('span').textContent, pages: Number(b.dataset.n), front: b.dataset.front, to: b.dataset.to, one: b.dataset.one } }
function pager(img, back, on, count, first = () => {}) {
    let x = 0, n = 1
    const draw = () => { const e = it(x); img.src = `${folder}${e.id}-${n}.webp`; img.alt = e.says; const had = document.activeElement; back.hidden = n === 1; on.hidden = n === e.pages; count.hidden = e.pages === 1; count.textContent = `${n} of ${e.pages}`; if (had === back && back.hidden) on.focus({ preventScroll: true }); if (had === on && on.hidden) back.focus({ preventScroll: true }) }
    const step = d => { n = Math.max(1, Math.min(it(x).pages, n + d)); draw() }
    back.addEventListener('click', () => step(-1)); on.addEventListener('click', () => step(1))
    return { show: i => { x = i; n = 1; draw(); first() }, step }
}
function swipe(at, go) {
    let x0 = null, moved = false; at.style.touchAction = 'pan-y'
    at.addEventListener('pointerdown', e => { x0 = e.clientX; moved = false }); at.addEventListener('pointerup', e => { const d = x0 === null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(d) > 45) { moved = true; go(d < 0 ? 1 : -1) } })
    at.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); e.stopPropagation() } }, true); at.addEventListener('dragstart', e => e.preventDefault())
}

{
    const file = $('m-file'), place = $('m-card'), tiles = document.querySelector('.m-tiles'), card = document.querySelector('[data-make=card]')
    const plain = e => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)

    file.addEventListener('click', e => { const input = document.querySelector('#send-form #file'); if (!input || !plain(e)) return; e.preventDefault(); input.click() })

    let maker = null
    const look = href => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: ok, onerror: no })))
    const load = () => maker ??= Promise.all([look('/r/dd30226a04/assets/tools/tools.css'), look('/r/dd30226a04/assets/tools/cards.css')]).then(() => import('../tools/cards.mjs')).then(() => { place.querySelector('[data-tool]').hidden = false })
    function turn(on) { place.hidden = !on; tiles.hidden = on; $('make').classList.toggle('m-on', on) }
    card.addEventListener('click', async e => {
        if (!plain(e)) return; e.preventDefault(); if (history.state?.make !== 'card') history.pushState({ make: 'card' }, ''); turn(true); $('m-card-h').focus({ preventScroll: true }); $('make').scrollIntoView({ block: 'start' }); if (!maker) $('m-says').textContent = 'One moment.'
        try { await load(); $('m-says').textContent = '' } catch { location.href = card.href }
    })
    const part = $('your-key'), hold = () => { part.style.minHeight = `${part.getBoundingClientRect().height}px` }; let wide = innerWidth
    addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; part.style.minHeight = '' } })
    const mine = () => { hold(); return import('./your-key.mjs').catch(() => {}) }; const soon = () => setTimeout(mine, 300)
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true })
    $('m-back').addEventListener('click', () => { if (history.state?.make === 'card') history.back(); else { turn(false); card.focus({ preventScroll: true }) } })
    addEventListener('popstate', e => { const on = e.state?.make === 'card'; if (on && !place.hidden || !on && place.hidden) return; if (on) return card.click(); turn(false); card.focus({ preventScroll: true }) })
    if (history.state?.make === 'card') card.click()
}

const inside = pager($('x-page'), $('x-page-back'), $('x-page-on'), $('x-pages')), was = history.state?.example
let c = Math.floor(Math.random() * N), open = false; if (c === was) c = (c + 1 + Math.floor(Math.random() * (N - 1))) % N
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
const small = () => $('x-small').classList.add('x-ready'); if (document.readyState === 'complete') small(); else addEventListener('load', small, { once: true })

const who = () => document.querySelector('#x-who input:checked').value, see = pager($('x-see'), $('x-see-back'), $('x-see-on'), $('x-sees')); let k = (c + 3) % N
const tabs = all.map((b, i) => { const t = Object.assign(document.createElement('button'), { type: 'button', textContent: it(i).name }); t.addEventListener('click', () => pick(i)); return t })
function like() { const e = it(k), w = who(); $('x-like').href = w === 'open' ? e.to : e.one; for (const p of document.querySelectorAll('#x-who [data-who]')) p.hidden = p.dataset.who !== w }
function pick(i) { k = i; tabs.forEach((t, n) => t.setAttribute('aria-pressed', String(n === k))); const e = it(k); $('x-send').src = e.front; $('x-send').alt = e.name; see.show(k); like() }
$('x-tabs').append(...tabs); $('x-two').hidden = false; swipe($('x-see').parentElement, d => see.step(d))
like(); new IntersectionObserver((seen, o) => { if (seen.some(x => x.isIntersecting)) { o.disconnect(); pick(k) } }, { rootMargin: '300px' }).observe($('what'))

const box = value => document.querySelector(`#send-form input[name=who][value=${value}]`), line = $('x-for')
const says = () => { const w = who(), b = [...document.querySelectorAll('#x-who label')].find(l => l.querySelector('input').checked); line.hidden = w === 'open'; line.querySelector('b').textContent = b.textContent.trim() }
$('x-who').addEventListener('change', () => { like(); says(); const r = box(who() === 'open' ? 'open' : 'person'); if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) } })
line.querySelector('button').addEventListener('click', () => { $('x-who').scrollIntoView({ block: 'center' }); document.querySelector('#x-who input:checked').focus({ preventScroll: true }) })
if (matchMedia('(pointer: coarse)').matches) for (const h of document.querySelectorAll('[data-touch]')) { h.dataset.start = h.dataset.touch; h.textContent = h.dataset.touch }
