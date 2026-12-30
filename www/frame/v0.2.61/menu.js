// menu.js: the first block of nav.js of send.sgit.ai (v0.2.60) and nothing else: the menu button, its groups, and a finger. It loads nothing, stores nothing and knows no persona.
(function () {
    'use strict'
    var nav = document.querySelector('nav.site')
    if (!nav) return
    var toggle = nav.querySelector('.nav-toggle')
    var small = { get matches() { return getComputedStyle(toggle).display !== 'none' } }, finger = window.matchMedia('(hover: none)')
    // you: what is yours, in the bar itself at every width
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
    // The height of the top, for a jump to a heading; and the change between row and button.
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
        // a persona has its own menu, below
        if (group && group === you && you.querySelector('[data-identity]')) return menu(false)
        if (group && small.matches) { if (group === you) menu(false); event.preventDefault(); set(group, !group.classList.contains('open')) }
        else if (group && finger.matches && !group.classList.contains('open')) { event.preventDefault(); group.classList.add('open') }
        else if (!event.target.closest('nav.site') || event.target.closest('nav.site a[href*="#"]')) menu(false)
    })
    function shut() { groups.forEach(function (g) { set(g, false) }); menu(false) }
    // On a wide screen CSS holds a group open while the mouse or the focus is in it. The class shut is stronger.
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
