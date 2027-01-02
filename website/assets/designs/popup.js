/* popup.js: the designs in a pop-up over the page, loaded when somebody presses "Designs" (assets/designs.js).
 *
 * First all of them, then one of them large. Large is the page itself, live, in a frame of this site, where the policy of the
 * page underneath allows a frame: the home page and its designs, and the pages of words, which have no policy. A page where
 * somebody gives a file, a secret or a key allows none, and that stays so. There it is a picture of the first screen,
 * the same one as in the list, from tools/designs.mjs. The pop-up says so, and leads to the page itself in a new tab.
 *
 * It stands in a shadow root, because each design has CSS of its own that would reach it. */
import { KEY, TABS } from './list.js'

const { title, designs } = TABS[0], usual = designs.find(d => d.href === '/')      // a second tab: the styles of the pictures (issue 337)
const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]:not([content^="worker-src"])'), live = !policy || /frame-src[^;]*\/designs\//.test(policy.content)          // its own frames: another page can have one for messages (issue 654)
const COMPUTER = 1280, HIGH = 800, PHONE = 390, TALL = 844

function make(tag, attributes = {}, ...inside) {
    const e = document.createElement(tag)
    for (const [k, v] of Object.entries(attributes)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false) e.setAttribute(k, v)
    e.append(...inside); return e
}
const button = (words, press, more = {}) => make('button', { type: 'button', onclick: press, ...more }, words)
const inUse = () => { try { return designs.find(d => String(d.n) === localStorage.getItem(KEY)) ?? usual } catch { return usual } }
/** The address of a design to look at. The usual one has to be asked for by name while another one is the home page. */
const address = (d, frame) => d !== usual ? d.href : frame || inUse() !== usual ? '/index.html' : '/'

let opener, now = null, view = null, phone, bare = false

const heading = make('h2', { id: 'title' }, title)
const cards = designs.map(d => {
    const mark = make('i', {}, 'In use')
    const card = button(make('img', { src: `/assets/designs/${d.n}.webp`, width: 800, height: 500, alt: '' }), () => show(d, true))
    card.append(make('b', {}, `${d.n}. ${d.name}`), mark, ...(d.made ? [make('small', {}, d.made)] : []), make('span', {}, d.line))
    return { d, card, mark }
})
const goBack = () => button('Back to the usual one', () => use(usual)), noMore = goBack()
const all = make('div', { class: 'all' },
    make('p', {}, 'Press one to see it large.'),
    make('ul', {}, ...cards.map(c => make('li', {}, c.card))),
    make('p', { class: 'note' }, 'The one that you use is kept in this browser only, as ', make('code', {}, KEY), '. For the usual one nothing is kept. ', noMore))

const name = make('h3'), made = make('small'), who = make('div', { class: 'who', 'aria-live': 'polite' }, name, made), said = make('p', { class: 'said', role: 'status' })
const back = button('All designs', () => overview()), next = button('›', () => step(1), { 'aria-label': 'The next design', class: 'step' })
const widths = [button('Computer', () => size(false)), button('Phone', () => size(true))]
const pick = button('Use this one', () => use(now), { class: 'main' }), full = button('Full screen', () => alone(true))
const own = make('a', { target: '_blank', rel: 'noopener' }, 'Its own page')
const corner = button('', () => alone(false), { class: 'corner' }), stage = make('div', { class: 'stage' }, corner)
const one = make('div', { class: 'one', hidden: true },
    make('div', { class: 'tools' }, back, make('div', { class: 'turn' }, button('‹', () => step(-1), { 'aria-label': 'The design before this one', class: 'step' }), who, next),
        make('div', { class: 'widths', role: 'group', 'aria-label': 'Show it as on a', hidden: !live }, ...widths), full, own, pick),
    said, stage)
const dialog = make('dialog', { 'aria-labelledby': 'title' }, make('div', { class: 'top' }, heading, button('Close', () => dialog.close())), all, one)
const root = make('div', { id: 'designs-popup' }).attachShadow({ mode: 'open' })
const css = make('link', { rel: 'stylesheet', href: '/assets/designs/popup.css' }), dressed = new Promise((ok, no) => { css.onload = ok; css.onerror = no })
root.append(css, dialog)

/** Opens the pop-up. from: what was pressed. which: the number of a design to show at once, or nothing for all of them. */
export async function open(from, which) {
    if (!root.host.isConnected) document.body.append(root.host)
    await dressed
    if (dialog.open) return
    opener = from; phone = innerWidth < 700
    marks(); overview(false); dialog.showModal()
    const d = designs.find(d => String(d.n) === which)
    if (d) show(d, true); else cards.find(c => c.d === inUse()).card.focus()
}

function marks() {
    const it = inUse()
    for (const c of cards) { c.mark.hidden = c.d !== it; c.card.classList.toggle('used', c.d === it) }
    pick.textContent = now === it ? 'In use' : 'Use this one'
    pick.setAttribute('aria-pressed', String(now === it))
    noMore.hidden = it === usual
}
function overview(focus = true) {
    const was = now
    now = null; view?.remove(); view = null; one.hidden = true; all.hidden = false; marks()
    if (focus) cards.find(c => c.d === was)?.card.focus()
}

/** Shows one design large. fresh: it was chosen from all of them, so the focus goes to the arrow that leads on. */
function show(d, fresh) {
    const inside = root.activeElement === view                                      // the frame goes away, and the focus in it would go too
    now = d; all.hidden = true; one.hidden = false
    name.textContent = `${d.n}. ${d.name}`; made.textContent = d.made
    corner.textContent = `${d.n}. ${d.name}`; corner.setAttribute('aria-label', `${d.n}. ${d.name}. Leave the full screen`)
    own.href = address(d)
    say(...(live ? [] : ['This is a picture of the first screen. For safety, no other page opens inside this one. ', make('a', { href: address(d), target: '_blank', rel: 'noopener' }, 'Open the whole design in a new tab')]))
    marks(); put()
    if (bare) view.focus(); else if (fresh || inside) next.focus()
}
const step = by => show(designs[(designs.indexOf(now) + by + designs.length) % designs.length])

/** Puts the page, or the picture of it, on the stage. Always a new frame: a frame that goes to another page adds a step to Back. */
function put() {
    view?.remove()
    const words = `Design ${now.n}, ${now.name}`
    if (live) {
        view = make('iframe', { 'data-design': now.n, title: words, sandbox: 'allow-scripts allow-same-origin', src: address(now, true), class: 'view' })
        view.addEventListener('design', e => ({ next: () => step(1), back: () => step(-1), out: () => bare ? alone(false) : dialog.close(), link: () => bare || say('Here a design is only for looking. Its links and its boxes for files work on its own page.') })[e.detail]?.())
        let loads = 0; view.addEventListener('load', e => { if (loads++ && e.target === view) put() })      // it went to another page all the same: back to the design
    } else view = make('div', { class: 'view', tabindex: 0, role: 'region', 'aria-label': words }, make('img', { src: `/assets/designs/${now.n}.webp`, alt: now.alt }))
    stage.prepend(view); fit()
}
/** A computer is at least 1280 px wide and a phone 390. What has no room is made smaller, as a whole. A picture is as large as fits. */
function fit() {
    const w = stage.clientWidth, h = stage.clientHeight
    if (!view || !w) return
    if (!live) { const k = Math.min(w / COMPUTER, h / HIGH), wide = COMPUTER * k, high = HIGH * k; Object.assign(view.style, { width: wide + 'px', height: high + 'px', left: (w - wide) / 2 + 'px', top: (h - high) / 2 + 'px' }); return }
    const wide = phone ? PHONE : Math.max(COMPUTER, w), scale = Math.min(1, w / wide), high = phone ? Math.min(TALL, h / scale) : h / scale
    Object.assign(view.style, { width: wide + 'px', height: high + 'px', left: (w - wide * scale) / 2 + 'px', top: (h - high * scale) / 2 + 'px', transform: `scale(${scale})` })
    widths.forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === phone)))
}
function size(to) { phone = to; fit() }
new ResizeObserver(fit).observe(stage)

/** Only the design, for a call. A browser that has no full screen, as on an iPhone, fills the window. */
function alone(on) {
    if (bare === on) return
    bare = on; dialog.classList.toggle('bare', on)
    if (on) { stage.requestFullscreen?.().catch(() => {}); view.focus() }          // the keys for up and down move the page
    else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); full.focus() }
    fit()
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) alone(false) })

function say(...words) { said.replaceChildren(...words) }
/** Keeps the choice in this browser, or for the usual one takes it away. */
function use(d) {
    const from = root.activeElement
    try { if (d === usual) localStorage.removeItem(KEY); else localStorage.setItem(KEY, d.n) } catch { return say('This browser did not let us keep your choice, so the home page stays as it is.') }
    window.dispatchEvent(new Event('design-picked'))
    if (now) own.href = address(now)
    marks()
    say(d === usual ? 'The home page opens in the usual design again. ' : `From now on the home page opens as ${d.name}, in this browser. `, make('a', { href: '/' }, 'See the home page'), ...(d === usual ? [] : [goBack()]))
    if (from?.hidden || !from?.isConnected) (now ? pick : cards.find(c => c.d === d).card).focus()
}

dialog.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    if (e.key === 'Escape' && bare) { e.preventDefault(); alone(false) }
    else if (now && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1) }
})
dialog.addEventListener('cancel', e => { if (bare) { e.preventDefault(); alone(false) } })
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close() })    // beside it
dialog.addEventListener('close', () => {
    alone(false); overview(false)
    // From the menu Theme, or the menu of a phone, the focus goes back to the button of that menu, always. The entry itself can be seen or not at this moment: that depends on when the browser works out again what the mouse is over (Issues__Send #534).
    const menu = (opener.closest('.ni-theme') || !opener.getClientRects().length) && ['.ni-you .nl', '.nav-toggle'].map(s => document.querySelector(s)).find(x => x?.getClientRects().length)
    ;(menu || opener).focus()
})
