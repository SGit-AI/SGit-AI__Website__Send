/* lang-first.js, with its comments: website/assets/lang-first.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var d = document, r = d.documentElement, asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : r.getAttribute('data-persona-lang')
    try { code = code || localStorage['send.sgit.ai.lang'] } catch (e) { /* no storage */ }
    code = (code || navigator.language).slice(0, 2)
    if ((r.dataset.langs || '').split(' ').indexOf(code) < 0) return
    function show() { r.removeAttribute('data-lang-waits') }
    r.setAttribute('data-lang-waits', ''); d.addEventListener('sg-words', show); setTimeout(show, 1500)
}())
