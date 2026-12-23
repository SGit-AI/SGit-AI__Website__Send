// nav.js: the menu. On a wide screen a group opens in CSS alone, with the mouse or the keyboard. This file does the rest:
// the menu button of a small screen, the groups in that menu, and a finger, which has no hover. Without this file every
// group is still a link to its own page.
(function () {
    'use strict'
    var nav = document.querySelector('nav.site')
    if (!nav) return
    var toggle = nav.querySelector('.nav-toggle')
    var small = window.matchMedia('(max-width: 1159.9px)'), finger = window.matchMedia('(hover: none)')
    var groups = [].slice.call(nav.querySelectorAll('.ni-has'))
    function set(group, open) {
        group.classList.toggle('open', open)
        group.querySelector('.nl').setAttribute('aria-expanded', open ? 'true' : 'false')
    }
    function menu(open) {
        nav.classList.toggle('open', open)
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
    }
    function mark() { groups.forEach(function (g) { if (small.matches) set(g, false); else { g.classList.remove('open'); g.querySelector('.nl').removeAttribute('aria-expanded') } }) }
    mark(); small.addEventListener('change', mark)
    toggle.addEventListener('click', function () { menu(!nav.classList.contains('open')) })
    document.addEventListener('click', function (event) {
        var link = event.target.closest('nav.site .ni-has > .nl'), group = link && link.parentNode
        groups.forEach(function (g) { if (g !== group && g.classList.contains('open')) set(g, false) })
        if (group && small.matches) { event.preventDefault(); set(group, !group.classList.contains('open')) }
        else if (group && finger.matches && !group.classList.contains('open')) { event.preventDefault(); group.classList.add('open') }
        else if (!event.target.closest('nav.site') || event.target.closest('nav.site a[href*="#"]')) menu(false)
    })
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape') return
        var inside = nav.contains(document.activeElement), was = nav.classList.contains('open')
        groups.forEach(function (g) { if (g.classList.contains('open')) set(g, false) })
        menu(false)
        if (was && inside) toggle.focus()
    })
}())
