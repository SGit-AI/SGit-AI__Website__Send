/* lang.js: a page in the language of the browser, or of the link on the page (#554). A page whose links have data-lang changes by itself: tools/lang.py makes a module for each language and page,
 * lang/<language>/<page>.mjs. A page that has an address of its own in each language (#581) says so in its head with hreflang, and then the browser goes there. */
(function () {
    'use strict'
    var key = 'send.sgit.ai.lang', pressed = key + '-pressed', press, root = document.documentElement, own = root.getAttribute('data-persona-lang'), asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : navigator.language.slice(0, 2), here = root.lang.slice(0, 2), other
    try {
        press = sessionStorage.getItem(pressed); sessionStorage.removeItem(pressed)
        if (!asked) code = own || localStorage[key] || code
        else if (root.hasAttribute('data-persona')) { if (press === code && code !== own) import('/assets/app/persona-lang.mjs').then(function (m) { m.keep(code) }).catch(function () {}) }          // it says when, and why only at a press
        else if (!/^\/secret\//.test(location.pathname)) localStorage[key] = code          // /secret/ stores nothing
    } catch (e) { /* no storage */ }
    document.addEventListener('click', function (e) {
        var a = e.isTrusted && root.hasAttribute('data-persona') && e.target.closest('.sg-lang a, [data-lang], [data-other]'), to = a && /[?&]lang=(\w\w)\b/.exec(a.search)
        try { if (to) sessionStorage.setItem(pressed, to[1]) } catch (e) { /* no storage */ }
    }, true)
    if (!/^\w\w$/.test(code)) return
    if (document.querySelector('[data-lang][lang="' + code + '"]')) import('/assets/lang/' + code + '/' + document.body.dataset.page.slice(1, -1).replace(/\//g, '-') + '.mjs').catch(function () {})
    else if (!asked && here === 'en' && code !== here && (other = document.querySelector('link[hreflang="' + code + '"]')) && /^\/(?!\/)/.test(other = new URL(other.href).pathname)) location.replace(other + location.search + location.hash)          // a path of ours, with one / at its start and never another host, because a key can stand after the #. Only from English: an address in another language was chosen by whoever gave it
}())
