/* nav.js, with its comments: website/assets/nav.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var nav = document.querySelector('nav.site')
    if (!nav) return
    const route = document.body.dataset.page
    const answer = /^\/answers\/(can-google-read-my-drive|password-on-whatsapp|photo-location|photos-without-losing-quality|send-an-api-key)\/$/.test(route)
    if (route === '/learn/problems/' || answer) {
        const headings = document.querySelectorAll(answer ? 'main h2[id]' : 'main h3[id]')
        const topics = new Set(Array.from(headings, h => '#' + h.id))
        const links = document.querySelectorAll('.sg-lang a[hreflang], footer a[data-other][hreflang]')
        function keepTopic() {
            const topic = topics.has(location.hash) ? location.hash : ''
            links.forEach(a => a.setAttribute('href', a.getAttribute('href').split('#')[0] + topic))
        }
        keepTopic()
        window.addEventListener('hashchange', keepTopic)
        window.addEventListener('pageshow', keepTopic)
    }
    document.querySelectorAll('.sg-lang a[hreflang], a[data-other][hreflang], a[data-lang][hreflang]').forEach(a => a.addEventListener('click', e => {
        if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === '_blank') return
        const has = s => document.querySelector(s)
        if (!has('.letter-write-box [data-draft]') && !(has('#result.hidden') &&
            (has('#start-text')?.textLength || has('#secret-text')?.textLength || has('#kept-text:not(.hidden)') || has('#picked:not(.hidden) li')))) return
        const question = 'Changing language will discard your draft. Change language?'
        if (!confirm(globalThis.sgWords?.(question) || question)) e.preventDefault()
    }))
    var toggle = nav.querySelector('.nav-toggle')
    var small = { get matches() { return getComputedStyle(toggle).display !== 'none' } }, finger = window.matchMedia('(hover: none)')
    document.addEventListener('touchstart', e => import('/r/c50a717e0b/assets/rest.js').then(m => m.start(e), () => {}), { once: true, passive: true })
    var groups = [].slice.call(nav.querySelectorAll('.ni-has')), you = nav.querySelector('.ni-you')
    function set(group, open) {
        group.classList.toggle('open', open)
        if (small.matches) group.querySelector('.nl').setAttribute('aria-expanded', open ? 'true' : 'false')
    }
    function menu(open) {
        nav.classList.toggle('open', open)
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
    }
    function mark() { groups.forEach(function (g) { if (small.matches) set(g, false); else { g.classList.remove('open'); g.querySelector('.nl').removeAttribute('aria-expanded') } }) }
    var was = small.matches, head = nav.closest('.sg-header')
    function measure() {
        document.documentElement.style.setProperty('--sg-head', head.offsetHeight + 'px')
        if (small.matches !== was) { was = !was; menu(false); mark() }
    }
    mark(); measure()
    if (window.ResizeObserver) { var watch = new ResizeObserver(measure); watch.observe(head); watch.observe(toggle) }
    toggle.addEventListener('click', function () { menu(!nav.classList.contains('open')) })
    document.addEventListener('click', function (event) {
        var link = event.target.closest('nav.site .ni-has > .nl'), group = link && link.parentNode
        groups.forEach(function (g) { if (g !== group && g.classList.contains('open')) set(g, false) })
        if (group && group === you && you.querySelector('[data-corner]')) return menu(false)
        if (group && small.matches) { if (group === you) menu(false); event.preventDefault(); set(group, !group.classList.contains('open')) }
        else if (group && finger.matches && !group.classList.contains('open')) { event.preventDefault(); group.classList.add('open') }
        else if (!event.target.closest('nav.site') || event.target.closest('nav.site a[href*="#"]')) menu(false)
    })
    function shut() { groups.forEach(function (g) { set(g, false) }); menu(false) }
    groups.forEach(function (g) {
        g.addEventListener('mouseenter', function () { g.classList.remove('shut') })
        g.addEventListener('mouseleave', function () { if (!g.contains(document.activeElement)) g.classList.remove('shut') })
    })
    document.addEventListener('focusin', function (event) {
        if (!small.matches) groups.forEach(function (g) {
            if (g.contains(event.target)) return
            set(g, false); g.classList.toggle('shut', g.matches(':hover'))
        })
        else {
            if (you && !you.contains(event.target)) set(you, false)
            if (nav.classList.contains('open') && event.target !== toggle && !event.target.closest('.nav-items')) { menu(false); groups.forEach(function (g) { if (g !== you) set(g, false) }) }
        }
    })
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape') return
        var at = document.activeElement, back = !nav.contains(at) ? null : nav.classList.contains('open') ? toggle : at.closest('.ni-has') && at.closest('.ni-has').querySelector('.nl')
        shut()
        if (back) back.focus()
        if (!small.matches) groups.forEach(function (g) { if (g.matches(':hover, :focus-within')) g.classList.add('shut') })
    })
}())
;(function () {
    var all = document.querySelectorAll('.cr'); if (!all[0]) return
    window.sendCredit = function () {
        if (!window.sendKnown) return
        var n = 500; try { var e = JSON.parse(localStorage.getItem('send.sgit.ai.credit')); if (e.v === 1 && Number.isInteger(e.left) && Math.abs(e.left) <= 1e5) n = e.left } catch (x) { /* none */ }
        n -= (window.sendUsed || 0) / 10
        var says = (n < 0 ? '-' : '') + '£' + (Math.abs(n) / 100).toFixed(2)
        all.forEach(function (cr) { cr.setAttribute('aria-label', cr.getAttribute('aria-label').replace(/(: .*)?$/, ': ' + says)); cr.textContent = says; cr.classList.toggle('minus', n < 0) })
    }
    addEventListener('storage', sendCredit); addEventListener('pageshow', sendCredit)
}())
if (/; wv\)|FBA[NV]|Instagram|iP(hone|ad|od)(?!.*Safari\/)/.test(navigator.userAgent) && !navigator.standalone) {
    document.documentElement.dataset.inside = 'yes'
    import('/r/c50a717e0b/assets/app/inside.js')
}
try { if (localStorage.getItem('send.sgit.ai.feedback-on')) import('/r/c50a717e0b/assets/feedback/button.mjs').catch(function () {}) } catch (e) { /* no storage: no button */ }
function record() { try { if (!document.querySelector('script[data-count], script[src$="/credit-back.js"]') && localStorage.getItem('send.sgit.ai.recorder')) import('/r/c50a717e0b/assets/recorder/record.mjs').catch(function () {}) } catch (e) { /* no storage */ } }
record(); addEventListener('storage', record)
var known = function () { window.sendKnown = true; if (window.sendCredit) sendCredit(); dispatchEvent(new Event('send-used')) }
try { var usedOn = localStorage.getItem('send.sgit.ai.used-on'); if ((usedOn === 'yes' || usedOn !== 'no' && !navigator.webdriver) && !document.querySelector('script[src$="/credit-back.js"]')) import('/r/c50a717e0b/assets/usage/log.mjs').then(function (m) { m.begin(); known() }).catch(function () { /* not known: no amount */ }); else known() } catch (e) { known() /* no storage */ }
addEventListener('load', function () { if ((window.SG_OBS_CONFIG || {}).enabled) import('/r/c50a717e0b/assets/obs/missing.js').catch(function () {}) })
document.addEventListener('send-job', function (e) { try { if (!(window.SG_OBS_CONFIG || {}).enabled || localStorage.getItem('sg.obs.off') === '1') return } catch (x) { /* no storage: nothing is paused */ } var d = e.detail; import('/r/c50a717e0b/assets/obs/jobs.mjs').then(function (m) { m.heard(d) }).catch(function () {}) })
try {
    var idTab = JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab') || 'null'), idChosen = sessionStorage.getItem('send.sgit.ai.acct.chosen') || (sessionStorage.getItem('send.sgit.ai.acct.out') ? null : localStorage.getItem('send.sgit.ai.acct.here'))
    var idNow = idTab || (idChosen && (JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]').filter(function (a) { return a.id === idChosen })[0]))
    var idLink = document.querySelector('a.nl.sign')
    if (idNow && !idTab && !sessionStorage.getItem('send.sgit.ai.acct.chosen')) sessionStorage.setItem('send.sgit.ai.acct.chosen', idNow.id)
    window.sendBar = function (name) {
        if (name === null) ['aria-label', 'title', 'data-identity', 'data-letters'].forEach(function (k) { idLink.removeAttribute(k) })
        else {
            idLink.removeAttribute('data-back'); idLink.setAttribute('data-identity', '')
            idLink.setAttribute('aria-label', idLink.textContent + ': ' + (name || (/^pt/.test(document.documentElement.lang) ? 'a tua persona' : 'your persona')))
            idLink.title = name || ''
            idLink.setAttribute('data-letters', /^Persona [0-9A-F]{4}$/.test(name) ? name.slice(8, 10) : (name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return Array.from(w)[0].toUpperCase() }).join(''))
        }
    }
    idLink.setAttribute('role', 'button'); idLink.setAttribute('aria-haspopup', 'dialog'); idLink.setAttribute('aria-expanded', 'false'); idLink.setAttribute('data-corner', '')
    if (idNow) sendBar(idNow.name || '')
    idLink.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return
        e.preventDefault(); import('/r/c50a717e0b/assets/app/persona-switch.mjs').then(function (m) { return m.press(idLink) }).catch(function () { location.href = idLink.href })
    })
    var idWarm = function () {
        ('/r/c50a717e0b/assets/persona.css /r/c50a717e0b/assets/app/persona-switch.mjs /r/c50a717e0b/assets/app/accounts.mjs /r/c50a717e0b/assets/app/persona-menu.mjs /r/c50a717e0b/assets/app/ui.js /r/c50a717e0b/assets/app/persona-look.mjs /r/c50a717e0b/assets/app/icons.mjs /r/c50a717e0b/assets/secret/name-rule.mjs' + (idLink.hasAttribute('data-identity') ? '' : ' /r/c50a717e0b/assets/app/first-persona.mjs /r/c50a717e0b/assets/app/identity-store.mjs')).split(' ').forEach(function (f, i) {
            var l = document.createElement('link'); l.rel = i ? 'modulepreload' : 'preload'; if (!i) l.as = 'style'; l.href = f; document.head.append(l)
        })
    }
    ;['pointerenter', 'touchstart', 'focus'].forEach(function (on) { idLink.addEventListener(on, idWarm, { passive: true, once: true }) })
    idLink.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); idLink.click() } })
} catch (e) { /* no storage: no identity */ }
try {
    if (!(window.sendNobody && !localStorage.getItem('send.sgit.ai.first.test')) && (localStorage.getItem('send.sgit.ai.first.here') || !localStorage.getItem('send.sgit.ai.accts') && !localStorage.getItem('send.sgit.ai.first.no') && !sessionStorage.getItem('send.sgit.ai.acct.tab'))) addEventListener('load', function () { (window.requestIdleCallback || function (f) { setTimeout(f, 500) })(function () { import('/r/c50a717e0b/assets/app/first-persona.mjs').then(function (m) { return m.offer() }).catch(function () {}) }, { timeout: 3000 }) })
} catch (e) {}
