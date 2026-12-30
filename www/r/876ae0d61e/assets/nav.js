/* nav.js, with its comments: website/assets/nav.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var nav = document.querySelector('nav.site')
    if (!nav) return
    var toggle = nav.querySelector('.nav-toggle')
    var small = { get matches() { return getComputedStyle(toggle).display !== 'none' } }, finger = window.matchMedia('(hover: none)')
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/nav.js
    document.addEventListener('touchstart', e => import('/r/876ae0d61e/assets/rest.js').then(m => m.start(e), () => {}), { once: true, passive: true })
========
    document.addEventListener('touchstart', e => import('/r/789bdc0289/assets/rest.js').then(m => m.start(e), () => {}), { once: true, passive: true })
>>>>>>>> o/dwb:www/r/789bdc0289/assets/nav.js
=======
    document.addEventListener('touchstart', e => import('/r/876ae0d61e/assets/rest.js').then(m => m.start(e), () => {}), { once: true, passive: true })
>>>>>>> 3e0e9d42e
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
if (/; wv\)|FBA[NV]|Instagram|iP(hone|ad|od)(?!.*Safari\/)/.test(navigator.userAgent) && !navigator.standalone) {
    document.documentElement.dataset.inside = 'yes'
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/nav.js
=======
>>>>>>> 3e0e9d42e
    import('/r/876ae0d61e/assets/app/inside.js')
}
try { if (localStorage.getItem('send.sgit.ai.feedback-on')) import('/r/876ae0d61e/assets/feedback/button.mjs').catch(function () {}) } catch (e) { /* no storage: no button */ }
function record() { try { if (!document.querySelector('script[data-count]') && localStorage.getItem('send.sgit.ai.recorder')) import('/r/876ae0d61e/assets/recorder/record.mjs').catch(function () {}) } catch (e) { /* no storage */ } }
<<<<<<< HEAD
========
    import('/r/789bdc0289/assets/app/inside.js')
}
try { if (localStorage.getItem('send.sgit.ai.feedback-on')) import('/r/789bdc0289/assets/feedback/button.mjs').catch(function () {}) } catch (e) { /* no storage: no button */ }
function record() { try { if (!document.querySelector('script[data-count]') && localStorage.getItem('send.sgit.ai.recorder')) import('/r/789bdc0289/assets/recorder/record.mjs').catch(function () {}) } catch (e) { /* no storage */ } }
>>>>>>>> o/dwb:www/r/789bdc0289/assets/nav.js
=======
>>>>>>> 3e0e9d42e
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
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/nav.js
=======
>>>>>>> 3e0e9d42e
        e.preventDefault(); import('/r/876ae0d61e/assets/app/persona-switch.mjs').then(function (m) { return m.press(idLink) }).catch(function () { location.href = idLink.href })
    })
    var idWarm = function () {
        if (idMenu()) '/r/876ae0d61e/assets/persona.css /r/876ae0d61e/assets/app/persona-switch.mjs /r/876ae0d61e/assets/app/accounts.mjs /r/876ae0d61e/assets/app/persona-menu.mjs /r/876ae0d61e/assets/app/ui.js /r/876ae0d61e/assets/app/persona-look.mjs /r/876ae0d61e/assets/app/icons.mjs /r/876ae0d61e/assets/secret/name-rule.mjs'.split(' ').forEach(function (f, i) {
<<<<<<< HEAD
========
        e.preventDefault(); import('/r/789bdc0289/assets/app/persona-switch.mjs').then(function (m) { return m.press(idLink) }).catch(function () { location.href = idLink.href })
    })
    var idWarm = function () {
        if (idMenu()) '/r/789bdc0289/assets/persona.css /r/789bdc0289/assets/app/persona-switch.mjs /r/789bdc0289/assets/app/accounts.mjs /r/789bdc0289/assets/app/persona-menu.mjs /r/789bdc0289/assets/app/ui.js /r/789bdc0289/assets/app/persona-look.mjs /r/789bdc0289/assets/app/icons.mjs /r/789bdc0289/assets/secret/name-rule.mjs'.split(' ').forEach(function (f, i) {
>>>>>>>> o/dwb:www/r/789bdc0289/assets/nav.js
=======
>>>>>>> 3e0e9d42e
            var l = document.createElement('link'); l.rel = i ? 'modulepreload' : 'preload'; if (!i) l.as = 'style'; l.href = f; document.head.append(l)
        })
    }
    ;['pointerenter', 'touchstart', 'focus'].forEach(function (on) { idLink.addEventListener(on, idWarm, { passive: true, once: true }) })
    idLink.addEventListener('keydown', function (e) { if (e.key === ' ' && idMenu()) { e.preventDefault(); idLink.click() } })
} catch (e) { /* no storage: no identity */ }
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/nav.js
========
try {
    var driven = (navigator.webdriver || /HeadlessChrome|PhantomJS|Lighthouse|bot|crawl|spider|slurp/i.test(navigator.userAgent)) && !localStorage.getItem('send.sgit.ai.first.test')
    if (!driven && !localStorage.getItem('send.sgit.ai.accts') && !localStorage.getItem('send.sgit.ai.first.no') && !sessionStorage.getItem('send.sgit.ai.acct.tab')) addEventListener('load', function () {
        (window.requestIdleCallback || function (f) { setTimeout(f, 500) })(function () { import('/r/789bdc0289/assets/app/first-persona.mjs').then(function (m) { return m.offer() }).catch(function () {}) }, { timeout: 3000 })
    })
} catch (e) { /* no storage: no persona */ }
>>>>>>>> o/dwb:www/r/789bdc0289/assets/nav.js
=======
>>>>>>> 3e0e9d42e
