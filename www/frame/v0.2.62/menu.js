// menu.js: the first block of nav.js of send.sgit.ai (v0.2.60) and nothing else: the menu button, its groups, and a finger. It loads nothing, stores nothing and knows no persona.
(function () {
    'use strict'
    var nav = document.querySelector('nav.sf-site')
    if (!nav) return
    var toggle = nav.querySelector('.sf-nav-toggle')
    var small = { get matches() { return getComputedStyle(toggle).display !== 'none' } }, finger = window.matchMedia('(hover: none)')
    // you: what is yours, in the bar itself at every width
    var groups = [].slice.call(nav.querySelectorAll('.sf-ni-has')), you = nav.querySelector('.ni-you')
    function set(group, open) {
        group.classList.toggle('sf-open', open)
        if (small.matches) group.querySelector('.sf-nl').setAttribute('aria-expanded', open ? 'true' : 'false')
    }
    function menu(open) {
        nav.classList.toggle('sf-open', open)
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
    }
    function mark() { groups.forEach(function (g) { if (small.matches) set(g, false); else { g.classList.remove('sf-open'); g.querySelector('.sf-nl').removeAttribute('aria-expanded') } }) }
    var was = small.matches, head = nav.closest('.sf-sg-header')
    // The height of the top, for a jump to a heading; and the change between row and button.
    function measure() {
        document.documentElement.style.setProperty('--sg-head', head.offsetHeight + 'px')
        if (small.matches !== was) { was = !was; menu(false); mark() }
    }
    mark(); measure()
    if (window.ResizeObserver) { var watch = new ResizeObserver(measure); watch.observe(head); watch.observe(toggle) }
    toggle.addEventListener('click', function () { menu(!nav.classList.contains('sf-open')) })
    document.addEventListener('click', function (event) {
        var link = event.target.closest('nav.sf-site .sf-ni-has > .sf-nl'), group = link && link.parentNode
        groups.forEach(function (g) { if (g !== group && g.classList.contains('sf-open')) set(g, false) })
        // a persona has its own menu, below
        if (group && group === you && you.querySelector('[data-identity]')) return menu(false)
        if (group && small.matches) { if (group === you) menu(false); event.preventDefault(); set(group, !group.classList.contains('sf-open')) }
        else if (group && finger.matches && !group.classList.contains('sf-open')) { event.preventDefault(); group.classList.add('sf-open') }
        else if (!event.target.closest('nav.sf-site') || event.target.closest('nav.sf-site a[href*="#"]')) menu(false)
    })
    function shut() { groups.forEach(function (g) { set(g, false) }); menu(false) }
    // On a wide screen CSS holds a group open while the mouse or the focus is in it. The class shut is stronger.
    groups.forEach(function (g) {
        g.addEventListener('mouseenter', function () { g.classList.remove('sf-shut') })
        g.addEventListener('mouseleave', function () { if (!g.contains(document.activeElement)) g.classList.remove('sf-shut') })
    })
    document.addEventListener('focusin', function (event) {
        if (!small.matches) groups.forEach(function (g) {
            if (g.contains(event.target)) return
            set(g, false); g.classList.toggle('sf-shut', g.matches(':hover'))
        })
        else {
            if (you && !you.contains(event.target)) set(you, false)
            if (nav.classList.contains('sf-open') && event.target !== toggle && !event.target.closest('.sf-nav-items')) { menu(false); groups.forEach(function (g) { if (g !== you) set(g, false) }) }
        }
    })
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape') return
        var at = document.activeElement, back = !nav.contains(at) ? null : nav.classList.contains('sf-open') ? toggle : at.closest('.sf-ni-has') && at.closest('.sf-ni-has').querySelector('.sf-nl')
        shut()
        if (back) back.focus()
        if (!small.matches) groups.forEach(function (g) { if (g.matches(':hover, :focus-within')) g.classList.add('sf-shut') })
    })
}())
