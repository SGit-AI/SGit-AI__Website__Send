/* designs.js, with its comments: website/assets/designs.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var tag = document.currentScript, KEY = tag.getAttribute('data-key'), OTHERS = tag.getAttribute('data-others').split(' '), root = document.documentElement
    function picked() { try { var v = localStorage.getItem(KEY); return OTHERS.indexOf(v) >= 0 ? v : '' } catch (e) { return '' } }
    function on(what, f) { window.addEventListener(what, f, true) }                  // before the page itself hears of it
    function plain(e) { return !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey }
    var frame = window.frameElement                                                 // null, also in a frame of somebody else

    if (frame && frame.hasAttribute('data-design')) {
        root.classList.add('d-shown')
        var tell = function (what) { frame.dispatchEvent(new CustomEvent('design', { detail: what })) }
        var stop = function (e) { e.preventDefault(); e.stopImmediatePropagation() }
        on('click', function (e) {
            var a = e.target.closest && e.target.closest('a[href], #choose, [type=file]')
            if (a && !/^#/.test(a.getAttribute('href') || '')) { stop(e); tell('link') }
        })
        on('auxclick', function (e) { if (e.target.closest && e.target.closest('a[href]')) stop(e) })
        on('dragover', stop)
        on('drop', function (e) { stop(e); tell('link') })
        on('paste', function (e) { if (e.clipboardData && e.clipboardData.files.length) stop(e) })
        on('keydown', function (e) {
            var what = { ArrowLeft: 'back', ArrowRight: 'next', Escape: 'out' }[e.key]
            if (what && plain(e) && !e.target.closest('input, textarea, select')) { stop(e); tell(what) }
        })
        return
    }

    if (location.pathname === '/' && !location.hash && picked()) {
        root.style.display = 'none'                                                 // nothing of this page is seen on the way
        location.replace('/designs/' + picked() + '/' + location.search)
        return
    }
    function usual() { document.querySelectorAll('a[data-design="1"]').forEach(function (a) { a.href = picked() ? '/index.html' : '/' }) }
    document.addEventListener('DOMContentLoaded', function () {
        usual()
        document.querySelectorAll('a[data-designs]').forEach(function (a) { a.setAttribute('role', 'button'); a.setAttribute('aria-haspopup', 'dialog') })
    })
    window.addEventListener('design-picked', usual)
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('[data-designs]')
        if (!a || !plain(e) || e.button) return
        e.preventDefault()
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/designs.js
        import('/r/876ae0d61e/assets/designs/popup.js').then(function (m) { return m.open(a, a.getAttribute('data-designs')) }).catch(function () { location.href = '/designs/' })
========
        import('/r/789bdc0289/assets/designs/popup.js').then(function (m) { return m.open(a, a.getAttribute('data-designs')) }).catch(function () { location.href = '/designs/' })
>>>>>>>> o/dwb:www/r/789bdc0289/assets/designs.js
=======
        import('/r/876ae0d61e/assets/designs/popup.js').then(function (m) { return m.open(a, a.getAttribute('data-designs')) }).catch(function () { location.href = '/designs/' })
>>>>>>> 3e0e9d42e
    })
    document.addEventListener('keydown', function (e) {                             // a button hears the space bar, a link does not
        var a = e.key === ' ' && e.target.closest && e.target.closest('a[data-designs]')
        if (a) { e.preventDefault(); a.click() }
    })
}())
