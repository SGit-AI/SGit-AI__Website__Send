/* button.mjs: "Messages", at the bottom right of every page, only in a browser where feedback is set up (Issues__Send #228; nav.js loads this
 * when the flag of setup.mjs is there). It opens the drawer beside the page (issue 654): a frame with /feedback/ in it, so that this page itself
 * may reach nothing new, and tells it the path of this page and nothing else. A page whose policy names no such frame, as the closed ones, has the link
 * that leads to /feedback/. The frame can say two things: that it is ready, and that it wants to be closed. */
const FRAME = '/feedback/', here = '?on=' + encodeURIComponent(location.pathname), root = document.documentElement
if (location.pathname !== FRAME && window.top === window && !document.getElementById('fb-button')) {
    const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content, can = !rule || /frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule)
    const make = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e }
    const open = make('a', { id: 'fb-button', className: 'fb-button', href: FRAME + here, textContent: 'Messages' }); document.body.append(open)
    if (can) {
        let pane, frame
        const into = () => { frame.focus(); frame.contentDocument?.getElementById('fb-text')?.focus() }          // while it was hidden, nothing in it could have the focus
        const close = () => { if (!root.classList.contains('fb-open')) return; root.classList.remove('fb-open'); pane.hidden = true; open.setAttribute('aria-expanded', 'false'); open.focus() }
        const show = () => {
            if (!pane) {
                frame = make('iframe', { src: FRAME + here + '&in=drawer', title: 'Messages', className: 'fb-waits' })
                const x = make('button', { type: 'button', className: 'fb-x', textContent: '\u2715', onclick: close }); x.setAttribute('aria-label', 'Close Messages')
                pane = make('aside', { id: 'fb-pane', className: 'fb-pane' }, make('div', { className: 'fb-pane__bar' }, make('strong', { textContent: 'Messages' }), make('a', { href: FRAME + here, textContent: 'Whole window' }), x), make('p', { className: 'fb-pane__wait', textContent: 'Opening your messages\u2026' }), frame)
                pane.setAttribute('aria-label', 'Messages'); document.body.append(pane)
                addEventListener('message', e => { if (e.source !== frame.contentWindow || e.origin !== location.origin) return; if (e.data === 'fb-ready') { frame.className = ''; if (!pane.hidden) into() } else if (e.data === 'fb-close') close() })
            }
            pane.hidden = false; root.classList.add('fb-open'); open.setAttribute('aria-expanded', 'true'); if (!frame.className) into()
        }
        open.setAttribute('role', 'button'); open.setAttribute('aria-expanded', 'false')
        open.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); show() })
        open.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); show() } })
        addEventListener('keydown', e => { if (e.key === 'Escape' && pane?.contains(document.activeElement)) close() })
    }
}
