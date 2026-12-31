/* feedback/button.mjs, with its comments: website/assets/feedback/button.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const LOOK = 'send.sgit.ai.messages-look', SMALL = 899, LEAST = 320
const look = () => { try { return JSON.parse(localStorage.getItem(LOOK)) ?? {} } catch { return {} } }, keep = more => { try { localStorage.setItem(LOOK, JSON.stringify({ ...look(), ...more })) } catch { /* it opens as at first */ } }
import { narrow } from './narrow.mjs'
const FRAME = '/feedback/', here = '?on=' + encodeURIComponent(location.pathname), root = document.documentElement
if (location.pathname !== FRAME && window.top === window && !document.getElementById('fb-button')) {
    const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content, can = !rule || /frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule)
    const make = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e }
<<<<<<<< HEAD:www/r/6b3e17a656/assets/feedback/button.mjs
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/r/6b3e17a656/assets/feedback/drawer.css', onload: ok, onerror: ok })))          // only here: nobody else waits for its styles
========
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/r/1ac65c6b9e/assets/feedback/drawer.css', onload: ok, onerror: ok })))          // only here: nobody else waits for its styles
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/feedback/button.mjs
    const open = make('a', { id: 'fb-button', className: 'fb-button', href: FRAME + here, rel: 'noreferrer', textContent: 'Messages' }); document.body.append(open)
    let top = scrollY; addEventListener('scroll', () => { const y = Math.max(0, scrollY); if (Math.abs(y - top) < 8) return; open.classList.toggle('fb-away', y > top); top = y }, { passive: true })
    if (can) {
        let pane, frame, whole, ask, about = null
        const hand = () => { if (about && frame && !frame.className) { frame.contentWindow.postMessage({ fb: 'about', ...about }, location.origin); about = null } }
        const into = () => { frame.focus(); frame.contentDocument?.getElementById('fb-text')?.focus() }          // while it was hidden, nothing in it could have the focus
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
<<<<<<<< HEAD:www/r/6b3e17a656/assets/feedback/button.mjs
                if (/\/ask\/panel\.htm/.test(rule ?? '/ask/panel.htm')) import('/r/6b3e17a656/assets/ask/page.mjs').then(m => { ask = m.beside({ pane, messages: [frame, whole], close, tab: look().tab, keep: tab => keep({ tab }) }) }, () => {})          // Ask Send, the second tab (issue 951)
========
                if (/\/ask\/panel\.htm/.test(rule ?? '/ask/panel.htm')) import('/r/1ac65c6b9e/assets/ask/page.mjs').then(m => { ask = m.beside({ pane, messages: [frame, whole], close, tab: look().tab, keep: tab => keep({ tab }) }) }, () => {})          // Ask Send, the second tab (issue 951)
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/feedback/button.mjs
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
