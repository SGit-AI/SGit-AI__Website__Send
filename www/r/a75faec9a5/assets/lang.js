/* lang.js, with its comments: website/assets/lang.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var key = 'send.sgit.ai.lang', asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : navigator.language.slice(0, 2), here = document.documentElement.lang.slice(0, 2), other
    try { if (!asked) code = localStorage[key] || code; else if (!/^\/secret\//.test(location.pathname)) localStorage[key] = code } catch (e) { /* no storage */ }          // /secret/ stores nothing
    if (!/^\w\w$/.test(code)) return
    if (document.querySelector('[data-lang][lang="' + code + '"]')) import('/assets/lang/' + code + '/' + document.body.dataset.page.slice(1, -1).replace(/\//g, '-') + '.mjs').catch(function () {})
    else if (!asked && here === 'en' && code !== here && (other = document.querySelector('link[hreflang="' + code + '"]')) && /^\/(?!\/)/.test(other = new URL(other.href).pathname)) location.replace(other + location.search + location.hash)          // a path of ours, with one / at its start and never another host, because a key can stand after the #. Only from English: an address in another language was chosen by whoever gave it
}())
