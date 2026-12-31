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
    var toggle = nav.querySelector('.nav-toggle')
    var small = { get matches() { return getComputedStyle(toggle).display !== 'none' } }, finger = window.matchMedia('(hover: none)')
<<<<<<<< HEAD:www/r/6b3e17a656/assets/nav.js
    document.addEventListener('touchstart', e => import('/r/6b3e17a656/assets/rest.js').then(m => m.start(e), () => {}), { once: true, passive: true })
========
    document.addEventListener('touchstart', e => import('/r/1ac65c6b9e/assets/rest.js').then(m => m.start(e), () => {}), { once: true, passive: true })
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/nav.js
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
        if (group && group === you && you.querySelector('[data-identity]')) return menu(false)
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
        var n = 500; try { var e = JSON.parse(localStorage.getItem('send.sgit.ai.credit')); if (e.v === 1 && Number.isInteger(e.left) && Math.abs(e.left) <= 1e5) n = e.left } catch (x) { /* none */ }
        var says = (n < 0 ? '-' : '') + '£' + (Math.abs(n) / 100).toFixed(2)
        all.forEach(function (cr) { cr.setAttribute('aria-label', cr.getAttribute('aria-label').replace(/-?£[\d.]+/, says)); cr.textContent = says; cr.classList.toggle('minus', n < 0) })
    }
    sendCredit(); addEventListener('storage', sendCredit); addEventListener('pageshow', sendCredit)
}())
if (/; wv\)|FBA[NV]|Instagram|iP(hone|ad|od)(?!.*Safari\/)/.test(navigator.userAgent) && !navigator.standalone) {
    document.documentElement.dataset.inside = 'yes'
<<<<<<<< HEAD:www/r/6b3e17a656/assets/nav.js
    import('/r/6b3e17a656/assets/app/inside.js')
}
try { if (localStorage.getItem('send.sgit.ai.feedback-on')) import('/r/6b3e17a656/assets/feedback/button.mjs').catch(function () {}) } catch (e) { /* no storage: no button */ }
function record() { try { if (!document.querySelector('script[data-count], script[src$="/credit-back.js"]') && localStorage.getItem('send.sgit.ai.recorder')) import('/r/6b3e17a656/assets/recorder/record.mjs').catch(function () {}) } catch (e) { /* no storage */ } }
========
    import('/r/1ac65c6b9e/assets/app/inside.js')
}
try { if (localStorage.getItem('send.sgit.ai.feedback-on')) import('/r/1ac65c6b9e/assets/feedback/button.mjs').catch(function () {}) } catch (e) { /* no storage: no button */ }
function record() { try { if (!document.querySelector('script[data-count], script[src$="/credit-back.js"]') && localStorage.getItem('send.sgit.ai.recorder')) import('/r/1ac65c6b9e/assets/recorder/record.mjs').catch(function () {}) } catch (e) { /* no storage */ } }
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/nav.js
record(); addEventListener('storage', record)
try {
    var idTab = JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab') || 'null'), idChosen = sessionStorage.getItem('send.sgit.ai.acct.chosen') || (sessionStorage.getItem('send.sgit.ai.acct.out') ? null : localStorage.getItem('send.sgit.ai.acct.here'))
    var idNow = idTab || (idChosen && (JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]').filter(function (a) { return a.id === idChosen })[0]))
    var idLink = document.querySelector('a.nl.sign'), idMenu = function () { return idLink.hasAttribute('data-identity') }
    if (idNow && !idTab && !sessionStorage.getItem('send.sgit.ai.acct.chosen')) sessionStorage.setItem('send.sgit.ai.acct.chosen', idNow.id)
    window.sendBar = function (name) {
        var pt = /^pt/.test(document.documentElement.lang), area = pt ? 'Persona' : 'User area', all = document.createElement('span'), says = name || (pt ? 'a tua persona' : 'your persona')
        all.setAttribute('translate', 'no'); all.textContent = says; idLink.replaceChildren(name === null ? area : all)
        var set = { 'aria-label': area + ': ' + says, role: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-identity': '', 'data-letters': (name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return Array.from(w)[0].toUpperCase() }).join('') }
        for (var k in set) if (name === null) idLink.removeAttribute(k); else idLink.setAttribute(k, set[k])
    }
    if (idNow) sendBar(idNow.name || '')
    idLink.addEventListener('click', function (e) {
        if (!idMenu() || e.ctrlKey || e.metaKey || e.shiftKey) return
<<<<<<<< HEAD:www/r/6b3e17a656/assets/nav.js
        e.preventDefault(); import('/r/6b3e17a656/assets/app/persona-switch.mjs').then(function (m) { return m.press(idLink) }).catch(function () { location.href = idLink.href })
    })
    var idWarm = function () {
        if (idMenu()) '/r/6b3e17a656/assets/persona.css /r/6b3e17a656/assets/app/persona-switch.mjs /r/6b3e17a656/assets/app/accounts.mjs /r/6b3e17a656/assets/app/persona-menu.mjs /r/6b3e17a656/assets/app/ui.js /r/6b3e17a656/assets/app/persona-look.mjs /r/6b3e17a656/assets/app/icons.mjs /r/6b3e17a656/assets/secret/name-rule.mjs'.split(' ').forEach(function (f, i) {
========
        e.preventDefault(); import('/r/1ac65c6b9e/assets/app/persona-switch.mjs').then(function (m) { return m.press(idLink) }).catch(function () { location.href = idLink.href })
    })
    var idWarm = function () {
        if (idMenu()) '/r/1ac65c6b9e/assets/persona.css /r/1ac65c6b9e/assets/app/persona-switch.mjs /r/1ac65c6b9e/assets/app/accounts.mjs /r/1ac65c6b9e/assets/app/persona-menu.mjs /r/1ac65c6b9e/assets/app/ui.js /r/1ac65c6b9e/assets/app/persona-look.mjs /r/1ac65c6b9e/assets/app/icons.mjs /r/1ac65c6b9e/assets/secret/name-rule.mjs'.split(' ').forEach(function (f, i) {
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/nav.js
            var l = document.createElement('link'); l.rel = i ? 'modulepreload' : 'preload'; if (!i) l.as = 'style'; l.href = f; document.head.append(l)
        })
    }
    ;['pointerenter', 'touchstart', 'focus'].forEach(function (on) { idLink.addEventListener(on, idWarm, { passive: true, once: true }) })
    idLink.addEventListener('keydown', function (e) { if (e.key === ' ' && idMenu()) { e.preventDefault(); idLink.click() } })
} catch (e) { /* no storage: no identity */ }
try {
<<<<<<<< HEAD:www/r/6b3e17a656/assets/nav.js
    if (!(navigator.webdriver && !localStorage.getItem('send.sgit.ai.first.test')) && !localStorage.getItem('send.sgit.ai.accts') && !localStorage.getItem('send.sgit.ai.first.no') && !sessionStorage.getItem('send.sgit.ai.acct.tab')) addEventListener('load', function () { (window.requestIdleCallback || function (f) { setTimeout(f, 500) })(function () { import('/r/6b3e17a656/assets/app/first-persona.mjs').then(function (m) { return m.offer() }).catch(function () {}) }, { timeout: 3000 }) })
========
    if (!(navigator.webdriver && !localStorage.getItem('send.sgit.ai.first.test')) && !localStorage.getItem('send.sgit.ai.accts') && !localStorage.getItem('send.sgit.ai.first.no') && !sessionStorage.getItem('send.sgit.ai.acct.tab')) addEventListener('load', function () { (window.requestIdleCallback || function (f) { setTimeout(f, 500) })(function () { import('/r/1ac65c6b9e/assets/app/first-persona.mjs').then(function (m) { return m.offer() }).catch(function () {}) }, { timeout: 3000 }) })
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/nav.js
} catch (e) {}
