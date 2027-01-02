/* button.mjs: "Messages", at the bottom right of every page, only in a browser where feedback is set up (Issues__Send #228; nav.js loads this
 * when the flag of setup.mjs is there). It opens the drawer beside the page (issue 654): a frame with /feedback/ in it, so that this page itself
 * may reach nothing new, and tells it the path of this page and nothing else. A page whose policy names no such frame, as the closed ones, opens /feedback/ in
 * a slim second window beside it, which knows nothing of the page that opened it (issue 934): a frame there could read what the closed page holds. On a phone it is a link. The frame can say three things: that it is ready, that it wants to be closed,
 * and that an answer went. A page of Admin can ask for it with an event, 'messages-about' { to, title, seen, item, text }: for whom a message is, and to what question. It goes into the frame, which checks it and shows it (#228).
 * The box that sends asks the same way for a picture closed for one of our agents, { agent, picture, trusted } (#963); the frame sends it and says
 * 'messages-to-agent' { state, name } back. Where there is no frame (a second window) there is no such button.
 * It stays open from page to page, also in a new tab, until it is closed, and its width can be changed (issue 848). Kept for that: { open, width }, and nothing of a message. */
const LOOK = 'send.sgit.ai.messages-look', SMALL = 899, LEAST = 320
const look = () => { try { return JSON.parse(localStorage.getItem(LOOK)) ?? {} } catch { return {} } }, keep = more => { try { localStorage.setItem(LOOK, JSON.stringify({ ...look(), ...more })) } catch { /* it opens as at first */ } }
import { narrow } from './narrow.mjs'
/** While somebody walks a review (#1045) the button says so, and which step: a page that may hold no panel, and a phone, showed nothing of it. Only the number of the step comes from what is kept, never a word. */
const STEP = /^[a-z][a-z0-9-]{0,30}\/([1-9]\d?)$/, HOUR = 3_600_000
const says = () => { try { const { step, at } = JSON.parse(localStorage.getItem('send.sgit.ai.review')) ?? {}, n = typeof step === 'string' && at <= Date.now() + 60_000 && at > Date.now() - HOUR && STEP.exec(step)?.[1]; return n ? `Review, step ${n}: open Messages` : 'Messages' } catch { return 'Messages' } }
const FRAME = '/feedback/', here = '?on=' + encodeURIComponent(location.pathname), root = document.documentElement
if (location.pathname !== FRAME && window.top === window && !document.getElementById('fb-button')) {
    /** While a review is on, this tab can be the one that it goes on in (step-tab.mjs). */
    let on = false; const led = () => { if (on || says() === 'Messages') return; on = true; import('./step-tab.mjs').then(m => m.stay(), () => { on = false }) }; led(); addEventListener('storage', led)
    const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]:not([content^="worker-src"])')?.content, can = !rule || /frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule)
    const make = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e }
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/assets/feedback/drawer.css', onload: ok, onerror: ok })))          // only here: nobody else waits for its styles
    const open = make('a', { id: 'fb-button', className: 'fb-button', href: FRAME + here, rel: 'noreferrer', textContent: says() }), mark = make('aside', {}, open); mark.setAttribute('aria-label', 'Open Messages'); document.body.append(mark); addEventListener('storage', () => { open.textContent = says() })
    // on a phone the button goes while one reads on, and comes back with the way up: it lies over what the page shows (#1046)
    let top = scrollY; addEventListener('scroll', () => { const y = Math.max(0, scrollY); if (Math.abs(y - top) < 8) return; open.classList.toggle('fb-away', y > top); top = y }, { passive: true })
    /** And it goes from a button, a field or a picture of the page that it would lie over, as "Copy the picture" right after one was made (#1046): only once something was written or given on the page, so that it is there for whoever arrives. One scroll up brings it. Never while a review is on, or on a page that does not scroll. */
    const phone = matchMedia('(max-width: 649px)'), covers = () => { const w = open.offsetWidth, h = open.offsetHeight, x = innerWidth - 16 - w, y = innerHeight - parseFloat(getComputedStyle(open).bottom) - h; return [0, .25, .5, .75, 1].some(i => [0, .5, 1].some(j => document.elementsFromPoint(x + (w - 1) * i, y + (h - 1) * j).some(e => e.closest('main') && e.matches('button, .btn, input, textarea, select, canvas, img')))) }
    let begun = false, soon = []; const clear = () => { if (begun && phone.matches && says() === 'Messages' && root.scrollHeight > innerHeight + 80 && covers()) open.classList.add('fb-away') }, main = document.querySelector('main')
    for (const what of ['input', 'change', 'drop', 'paste']) addEventListener(what, () => { begun = true; soon.forEach(clearTimeout); soon = [300, 1600].map(ms => setTimeout(clear, ms)) }, { capture: true, passive: true })
    if (main) new ResizeObserver(clear).observe(main)          // the picture comes a moment after the words
    if (can) {
        let pane, frame, whole, ask, about = null
        const hand = () => { if (about && frame && !frame.className) { frame.contentWindow.postMessage({ fb: 'about', ...about }, location.origin); about = null } }
        const into = () => { frame.focus(); frame.contentDocument?.getElementById('fb-text')?.focus() }          // while it was hidden, nothing in it could have the focus
        // ---------- its width: from 320 pixels, and the page keeps 320 too ----------
        const most = () => Math.max(LEAST, innerWidth - 320), wide = w => { const n = Math.round(Math.min(most(), Math.max(LEAST, w))); root.style.setProperty('--fb-width', n + 'px'); edge.setAttribute('aria-valuenow', n); edge.setAttribute('aria-valuemax', most()); if (!root.classList.contains('fb-moving')) room(); return n }
        const edge = make('div', { className: 'fb-edge', tabIndex: 0, title: 'Drag to change the width' }); for (const [k, v] of Object.entries({ role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Width of Messages', 'aria-valuemin': LEAST })) edge.setAttribute(k, v)
        const now = () => Number(edge.getAttribute('aria-valuenow')), room = () => narrow(pane && !pane.hidden && innerWidth > SMALL ? now() : 0)          // while the edge is dragged the page waits with its look
        edge.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); edge.setPointerCapture(e.pointerId); root.classList.add('fb-moving') })
        edge.addEventListener('pointermove', e => { if (edge.hasPointerCapture(e.pointerId)) wide(root.clientWidth - e.clientX) })
        for (const end of ['pointerup', 'pointercancel']) edge.addEventListener(end, () => { if (!root.classList.contains('fb-moving')) return; root.classList.remove('fb-moving'); room(); keep({ width: now() }) })
        edge.addEventListener('keydown', e => { const by = { ArrowLeft: 40, ArrowRight: -40 }[e.key], to = e.key === 'Home' ? LEAST : e.key === 'End' ? most() : by && now() + by; if (!to) return; e.preventDefault(); keep({ width: wide(to) }) })
        edge.addEventListener('dblclick', () => keep({ width: wide(430) })); addEventListener('resize', () => { if (pane) wide(look().width || 430) })
        const close = () => { if (!root.classList.contains('fb-open')) return; keep({ open: false }); root.classList.remove('fb-open'); pane.hidden = true; room(); open.setAttribute('aria-expanded', 'false'); open.focus(); ask?.closed() }
        const show = quiet => {
            if (!pane) {
                frame = make('iframe', { referrerPolicy: 'no-referrer', src: FRAME + here + '&in=drawer', title: 'Messages', className: 'fb-waits' })
                const x = make('button', { type: 'button', className: 'fb-x', textContent: '\u2715', onclick: close }); x.setAttribute('aria-label', 'Close Messages')
                pane = make('aside', { id: 'fb-pane', className: 'fb-pane' }, make('div', { className: 'fb-pane__bar' }, make('strong', { textContent: 'Messages' }), whole = make('a', { href: FRAME + here, rel: 'noreferrer', textContent: 'Whole window' }), x), make('p', { className: 'fb-pane__wait', textContent: 'Opening your messages\u2026' }), frame, edge)
                pane.setAttribute('aria-label', 'Messages'); document.body.append(pane)
                if (/\/ask\/panel\.htm/.test(rule ?? '/ask/panel.htm')) import('/assets/ask/page.mjs').then(m => { ask = m.beside({ pane, messages: [frame, whole], close, tab: look().tab, keep: tab => keep({ tab }) }) }, () => {})          // Ask Send, the second tab (issue 951)
                addEventListener('message', e => { if (e.source !== frame.contentWindow || e.origin !== location.origin) return; if (e.data === 'fb-ready') { frame.className = ''; hand(); if (!pane.hidden && !quiet) into(); quiet = false } else if (e.data === 'fb-close') close(); else if (e.data?.fb === 'to-agent') document.dispatchEvent(new CustomEvent('messages-to-agent', { detail: { state: String(e.data.state), name: String(e.data.name) } })); else if (e.data?.fb === 'went') document.dispatchEvent(new CustomEvent('messages-went', { detail: String(e.data.title) })) })
            }
            wide(look().width || 430); keep({ open: true }); pane.hidden = false; root.classList.add('fb-open'); room(); open.setAttribute('aria-expanded', 'true'); if (!frame.className) into()
        }
        open.setAttribute('role', 'button'); open.setAttribute('aria-expanded', 'false')
        open.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); show() })
        open.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); show() } })
        document.addEventListener('messages-about', e => { e.preventDefault(); about = e.detail; show(); ask?.messages(); hand() })
        addEventListener('keydown', e => { if (e.key === 'Escape' && pane?.contains(document.activeElement)) close() })
        if (look().open === true && innerWidth > SMALL) show(true)          // it was open on the page before. Where it takes the whole screen it waits for a press, and it never takes the cursor by itself
    } else {
        open.title = 'Opens in a second window, beside this page'
        open.addEventListener('click', e => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || innerWidth <= SMALL) return
            const width = Math.max(LEAST, look().width || 430), left = Math.max(screen.availLeft ?? 0, Math.min(screenX + outerWidth, (screen.availLeft ?? 0) + screen.availWidth - width))
            e.preventDefault(); window.open(open.href, '_blank', `popup,noopener,noreferrer,width=${width},height=${innerHeight},left=${left},top=${screenY}`)
        })
    }
}
