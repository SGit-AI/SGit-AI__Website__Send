// theme.js: set html[data-theme] before the first paint from this browser's choice (the key is the site's own, see
// site.json theme_key, read from data-theme-key of the <script> tag or the default), else from the system; wire the
// picker once the DOM is there. Served from this origin only; this file stores nothing else.
(function () {
    'use strict'
    var KEY = (document.currentScript && document.currentScript.getAttribute('data-theme-key')) || 'sgit.send.ui.theme'
    var THEMES = ['night', 'day']
    function current() {
        try { var v = localStorage.getItem(KEY); if (THEMES.indexOf(v) >= 0) return v } catch (e) { /* no storage */ }
        return (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'day' : 'night'
    }
    function apply(t) {
        document.documentElement.setAttribute('data-theme', t)
        var buttons = document.querySelectorAll('[data-theme-pick]')
        for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', buttons[i].getAttribute('data-theme-pick') === t ? 'true' : 'false')
    }
    apply(current())
    window.SGTheme = { browser: current }          // the look of the browser, for persona-paint.js when a tab has no persona any more (#665)
    window.addEventListener('storage', function (e) { if (e.key === KEY) apply(current()) })      // chosen in another tab, or in a design in the pop-up
    document.addEventListener('DOMContentLoaded', function () {
        apply(current())
        document.addEventListener('click', function (e) {
            var b = e.target.closest && e.target.closest('[data-theme-pick]')
            if (!b) return
            var t = b.getAttribute('data-theme-pick')
            try { localStorage.setItem(KEY, t) } catch (err) { /* no storage */ }
            apply(t)
        })
    })
    // "Remove everything from this browser" on /keys/ (app/device.js) clears all of the storage. The browser tells the other tabs, with no key
    // named. Such a tab empties its own notes and goes to the first page, because it can still show a secret.
    window.addEventListener('storage', function (e) {
        if (e.key !== null || !quiet(function () { return e.storageArea === localStorage })) return
        quiet(function () { sessionStorage.clear() }); location.replace('/')
    })
    function quiet(f) { try { return f() } catch (e) { return null } }
}())
