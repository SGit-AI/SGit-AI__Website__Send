/* nav.js, with its comments: website/assets/nav.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var nav = document.querySelector('nav.site')
    if (!nav) return
    var toggle = nav.querySelector('.nav-toggle')
    var small = { get matches() { return getComputedStyle(toggle).display !== 'none' } }, finger = window.matchMedia('(hover: none)')
    document.addEventListener('touchstart', e => import('/r/0e8cee6972/assets/rest.js').then(m => m.start(e), () => {}), { once: true, passive: true })
    var groups = [].slice.call(nav.querySelectorAll('.ni-has'))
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
        if (group && small.matches) { event.preventDefault(); set(group, !group.classList.contains('open')) }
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
        else if (nav.classList.contains('open') && event.target !== toggle && !event.target.closest('.nav-items')) shut()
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
    import('/r/0e8cee6972/assets/app/inside.js')
}
try { if (localStorage.getItem('send.sgit.ai.feedback-on')) import('/r/0e8cee6972/assets/feedback/button.mjs').catch(function () {}) } catch (e) { /* no storage: no button */ }          // feedback, where it is set up (Issues__Send #228)
try {
    var idTab = JSON.parse(sessionStorage.getItem('send.sgit.ai.acct.tab') || 'null'), idChosen = sessionStorage.getItem('send.sgit.ai.acct.chosen') || (sessionStorage.getItem('send.sgit.ai.acct.out') ? null : localStorage.getItem('send.sgit.ai.acct.here'))
    var idNow = idTab || (idChosen && (JSON.parse(localStorage.getItem('send.sgit.ai.accts') || '[]').filter(function (a) { return a.id === idChosen })[0]))
    var idLink = document.querySelector('a.nl.sign')
    if (idNow && !idTab && !sessionStorage.getItem('send.sgit.ai.acct.chosen')) sessionStorage.setItem('send.sgit.ai.acct.chosen', idNow.id)          // this tab keeps it
    if (idNow && idLink) {          // on a phone the bar has room for the name alone, and shortens it: site.css
        var idPt = /^pt/.test(document.documentElement.lang), idArea = idPt ? 'Identidade: ' : 'User area: ', idName = idNow.name || (idPt ? 'a tua identidade' : 'your identity'), idPre = document.createElement('i'), idAll = document.createElement('span')
        idPre.textContent = idArea; idAll.setAttribute('translate', 'no'); idAll.append(idPre, document.createElement('wbr'), idName); idLink.replaceChildren(idAll); idLink.setAttribute('aria-label', idArea + idName); idLink.setAttribute('data-identity', '')
    }
} catch (e) { /* no storage: no identity */ }
