/* feedback/button.mjs, with its comments: website/assets/feedback/button.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const LOOK = 'send.sgit.ai.messages-look', SMALL = 899, LEAST = 320
const look = () => { try { return JSON.parse(localStorage.getItem(LOOK)) ?? {} } catch { return {} } }, keep = more => { try { localStorage.setItem(LOOK, JSON.stringify({ ...look(), ...more })) } catch { /* it opens as at first */ } }
const FRAME = '/feedback/', here = '?on=' + encodeURIComponent(location.pathname), root = document.documentElement
if (location.pathname !== FRAME && window.top === window && !document.getElementById('fb-button')) {
    const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content, can = !rule || /frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule)
    const make = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e }
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/feedback/button.mjs
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/r/876ae0d61e/assets/feedback/drawer.css', onload: ok, onerror: ok })))          // only here: nobody else waits for its styles
========
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/r/789bdc0289/assets/feedback/drawer.css', onload: ok, onerror: ok })))          // only here: nobody else waits for its styles
>>>>>>>> o/dwb:www/r/789bdc0289/assets/feedback/button.mjs
=======
    await new Promise(ok => document.head.append(make('link', { rel: 'stylesheet', href: '/r/876ae0d61e/assets/feedback/drawer.css', onload: ok, onerror: ok })))          // only here: nobody else waits for its styles
>>>>>>> 3e0e9d42e
    const open = make('a', { id: 'fb-button', className: 'fb-button', href: FRAME + here, textContent: 'Messages' }); document.body.append(open)
    if (can) {
        let pane, frame
        const into = () => { frame.focus(); frame.contentDocument?.getElementById('fb-text')?.focus() }          // while it was hidden, nothing in it could have the focus
        const most = () => Math.max(LEAST, innerWidth - 320), wide = w => { const n = Math.round(Math.min(most(), Math.max(LEAST, w))); root.style.setProperty('--fb-width', n + 'px'); edge.setAttribute('aria-valuenow', n); edge.setAttribute('aria-valuemax', most()); return n }
        const edge = make('div', { className: 'fb-edge', tabIndex: 0, title: 'Drag to change the width' }); for (const [k, v] of Object.entries({ role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Width of Messages', 'aria-valuemin': LEAST })) edge.setAttribute(k, v)
        const now = () => Number(edge.getAttribute('aria-valuenow'))
        edge.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); edge.setPointerCapture(e.pointerId); root.classList.add('fb-moving') })
        edge.addEventListener('pointermove', e => { if (edge.hasPointerCapture(e.pointerId)) wide(root.clientWidth - e.clientX) })
        for (const end of ['pointerup', 'pointercancel']) edge.addEventListener(end, () => { if (!root.classList.contains('fb-moving')) return; root.classList.remove('fb-moving'); keep({ width: now() }) })
        edge.addEventListener('keydown', e => { const by = { ArrowLeft: 40, ArrowRight: -40 }[e.key], to = e.key === 'Home' ? LEAST : e.key === 'End' ? most() : by && now() + by; if (!to) return; e.preventDefault(); keep({ width: wide(to) }) })
        edge.addEventListener('dblclick', () => keep({ width: wide(430) })); addEventListener('resize', () => { if (pane) wide(look().width || 430) })
        const close = () => { if (!root.classList.contains('fb-open')) return; keep({ open: false }); root.classList.remove('fb-open'); pane.hidden = true; open.setAttribute('aria-expanded', 'false'); open.focus() }
        const show = quiet => {
            if (!pane) {
                frame = make('iframe', { src: FRAME + here + '&in=drawer', title: 'Messages', className: 'fb-waits' })
                const x = make('button', { type: 'button', className: 'fb-x', textContent: '\u2715', onclick: close }); x.setAttribute('aria-label', 'Close Messages')
                pane = make('aside', { id: 'fb-pane', className: 'fb-pane' }, make('div', { className: 'fb-pane__bar' }, make('strong', { textContent: 'Messages' }), make('a', { href: FRAME + here, textContent: 'Whole window' }), x), make('p', { className: 'fb-pane__wait', textContent: 'Opening your messages\u2026' }), frame, edge)
                pane.setAttribute('aria-label', 'Messages'); document.body.append(pane)
                addEventListener('message', e => { if (e.source !== frame.contentWindow || e.origin !== location.origin) return; if (e.data === 'fb-ready') { frame.className = ''; if (!pane.hidden && !quiet) into(); quiet = false } else if (e.data === 'fb-close') close() })
            }
            wide(look().width || 430); keep({ open: true }); pane.hidden = false; root.classList.add('fb-open'); open.setAttribute('aria-expanded', 'true'); if (!frame.className) into()
        }
        open.setAttribute('role', 'button'); open.setAttribute('aria-expanded', 'false')
        open.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); show() })
        open.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); show() } })
        addEventListener('keydown', e => { if (e.key === 'Escape' && pane?.contains(document.activeElement)) close() })
        if (look().open === true && innerWidth > SMALL) show(true)          // it was open on the page before. Where it takes the whole screen it waits for a press, and it never takes the cursor by itself
    }
}
