/* boot.js: the first script on /, /send/, /open/ and /secret/. Alive before any module, so a page is never dead in silence: a file dropped
 * anywhere or chosen is taken at once ("Got it"), kept for the page's code (window.sendEarly), and if a module fails, or nothing is ready in
 * 10 seconds, the page says so, with a button that loads it again. While something is dragged, the whole page lights up.
 * The page's code says it is ready with sendEarly.ready(take): take gets the files kept so far, and every one after. */
(function () {
    'use strict'
    var d = document, root = d.documentElement, kept = [], take = null, said, timer = setTimeout(fail, 10000)
    function say(text, bad) {
        if (!said) { said = d.createElement('p'); said.id = 'boot-say'; said.setAttribute('role', 'status'); d.body.appendChild(said) }
        said.className = bad ? 'boot-say bad' : 'boot-say'; said.textContent = text
        if (bad) { var b = d.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Load it again'; b.onclick = function () { location.reload() }; said.append(' ', b) }
    }
    function fail() { if (take) return; take = function () {}; say('This page did not load well, so nothing happens. Load it again.', true) }
    function keep(files) {
        if (!files || !files.length) return
        if (take) return take(files)
        kept.push(files); say('Got it. One moment…'); said.classList.add('going')
    }
    var own = false, files = function (e) { return !own && e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0 }          // a drag that starts on this page is the page's own business
    d.addEventListener('dragstart', function () { own = true }); d.addEventListener('dragend', function () { own = false })
    addEventListener('dragover', function (e) { if (files(e)) { e.preventDefault(); root.classList.add('dragging') } })          // on the window: what the page's own code does comes first
    addEventListener('dragleave', function (e) { if (!e.relatedTarget) root.classList.remove('dragging') })
    addEventListener('drop', function (e) { root.classList.remove('dragging'); if (!files(e) || e.defaultPrevented) return; e.preventDefault(); keep(e.dataTransfer.files) })
    d.addEventListener('change', function (e) { if (!take && e.target.type === 'file') keep(e.target.files) }, true)
    addEventListener('paste', function (e) { var c = e.clipboardData; if (e.defaultPrevented || !c || !c.files.length || /^(input|textarea)$/i.test(e.target.tagName)) return; e.preventDefault(); keep(c.files) })          // a pasted picture too
    addEventListener('error', function (e) { if (e.target === window || /^(script|link)$/i.test(e.target.tagName)) fail() }, true)          // a module that did not arrive, or did not fit the others
    addEventListener('unhandledrejection', fail)
    d.addEventListener('click', function (e) {          // a button that leads to another of our pages answers at once: the next page may take a moment to come
        var a = e.target.closest && e.target.closest('a.h-btn[href^="/"]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        a.dataset.was = a.textContent; a.textContent = 'Opening'; a.classList.add('going')
    })
    addEventListener('pageshow', function () { [].forEach.call(d.querySelectorAll('a.going'), function (a) { a.textContent = a.dataset.was; a.classList.remove('going') }) })          // back to this page
    window.sendEarly = { ready: function (fn) { clearTimeout(timer); take = fn; if (said && !/bad/.test(said.className)) said.remove(); kept.splice(0).forEach(fn) } }
}())
