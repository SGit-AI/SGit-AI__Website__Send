/* lang.js, with its comments: website/assets/lang.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var key = 'send.sgit.ai.lang', pressed = key + '-pressed', press, root = document.documentElement, own = root.getAttribute('data-persona-lang'), asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : navigator.language.slice(0, 2), here = root.lang.slice(0, 2), other
    try {
        press = sessionStorage.getItem(pressed); sessionStorage.removeItem(pressed)
        if (!asked) code = own || localStorage[key] || code
        else if (root.hasAttribute('data-persona')) { if (press === code && code !== own) import('/r/5cd0bce852/assets/app/persona-lang.mjs').then(function (m) { m.keep(code) }).catch(function () {}) }          // it says when, and why only at a press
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
