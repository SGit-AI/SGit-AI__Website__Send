/* boot.js: the first script on /, /send/, /open/ and /secret/. Alive before any module, so a page is never dead in silence: a file dropped
 * anywhere or chosen is taken at once ("Got it"), kept for the page's code (window.sendEarly). Slow is not broken: after 10 seconds without
 * the page's code it says the page is slow, and keeps what it was given; a script that did not arrive, or did not fit the others, says the page
 * did not load well. Either way a button loads it again, and when the code comes after all the words go and everything is handed over.
 * While something is dragged, the whole page lights up.
 * The page's code says it is ready with sendEarly.ready(take): take gets the files kept so far, and every one after. */
(function () {
    'use strict'
    var d = document, root = d.documentElement, kept = [], take = null, said, broken = false, timer = setTimeout(slow, 10000)
    function say(text, bad) {
        if (!said) { said = d.createElement('p'); said.id = 'boot-say'; said.setAttribute('role', 'status'); d.body.appendChild(said) }
        said.className = bad ? 'boot-say bad' : 'boot-say'; said.textContent = text; said.dataset.state = bad || 'kept'
        if (bad) { var b = d.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Load it again'; b.onclick = function () { location.reload() }; said.append(' ', b) }
    }
    function slow() { if (!take && !broken) say('This page is slow to load. Wait a little, or load it again.', 'slow') }
    function fail() { if (take) return; broken = true; say('This page did not load well, so nothing happens. Load it again.', 'broken') }
    var BROKEN = /dynamically imported module|Importing a module script failed|error loading dynamically imported|does not provide an export/i          // a module that did not come, or did not fit
    function keep(files) {
        if (!files || !files.length) return
        if (take) return take(files)
        kept.push(files); if (said && said.dataset.state !== 'kept') return; say('Got it. One moment…'); said.classList.add('going')          // slow or broken stays said, and the files are kept all the same
    }
    var own = false, files = function (e) { return !own && e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0 }          // a drag that starts on this page is the page's own business
    d.addEventListener('dragstart', function () { own = true }); d.addEventListener('dragend', function () { own = false })
    addEventListener('dragover', function (e) { if (files(e)) { e.preventDefault(); root.classList.add('dragging') } })          // on the window: what the page's own code does comes first
    addEventListener('dragleave', function (e) { if (!e.relatedTarget) root.classList.remove('dragging') })
    addEventListener('drop', function (e) { root.classList.remove('dragging'); if (!files(e) || e.defaultPrevented) return; e.preventDefault(); keep(e.dataTransfer.files) })
    d.addEventListener('change', function (e) { if (!take && e.target.type === 'file') keep(e.target.files) }, true)
    addEventListener('paste', function (e) { var c = e.clipboardData; if (e.defaultPrevented || !c || !c.files.length || /^(input|textarea)$/i.test(e.target.tagName)) return; e.preventDefault(); keep(c.files) })          // a pasted picture too
    addEventListener('error', function (e) { var code = /^(script|link)$/i.test(e.target.tagName); if (code) window.codeMissing = 1; if (code || e.target === window) fail() }, true)          // a module that did not arrive, or did not fit the others
    addEventListener('unhandledrejection', function (e) { var r = e.reason; if (r && (r.name === 'SyntaxError' || BROKEN.test(r.message || ''))) fail() })          // anything else before the page is ready is not a broken page
    d.addEventListener('click', function (e) {          // a button that leads to another of our pages answers at once: the next page may take a moment to come
        var a = e.target.closest && e.target.closest('a.h-btn[href^="/"]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        a.dataset.was = a.textContent; a.textContent = 'Opening'; a.classList.add('going')
    })
    var pressed = {}, claimed = {}          // a press on a button marked data-early before its code is here (#573): kept, and the code claims it
    d.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-early]'); if (!b || claimed[b.dataset.early] || e.defaultPrevented) return
        pressed[b.dataset.early] = true; b.classList.add('going'); if (!said || said.dataset.state === 'kept') { say('Got it. One moment…'); said.classList.add('going') }
    })
    addEventListener('pageshow', function () { [].forEach.call(d.querySelectorAll('a.going'), function (a) { a.textContent = a.dataset.was; a.classList.remove('going') }) })          // back to this page
    window.sendEarly = { ready: function (fn) { clearTimeout(timer); take = fn; broken = false; if (said) { said.remove(); said = null } kept.splice(0).forEach(fn) },          // the code came: whatever was said goes
        claim: function (name) {          // the code of a button marked data-early is here: was it pressed before? From now on its own listener answers
            claimed[name] = true; var was = !!pressed[name]; delete pressed[name];
            [].forEach.call(d.querySelectorAll('[data-early]'), function (b) { if (b.dataset.early === name) b.classList.remove('going') })
            if (said && said.dataset.state === 'kept' && !kept.length) { said.remove(); said = null }
            return was
        } }
}())
