/* lang-first.js: on a page that changes its language by itself (/open/, /secret/ and /secret/share/), nobody sees the English one first (Issues__Send #749, item 8). It runs before the first paint, after persona-paint.js (the language of a persona, #74), and only marks
 * the page: site.css shows its words when lang/say.mjs says that they are there, or after a second and a half, whatever happened. Which language it is, is decided as in lang.js and secret/start.mjs. */
(function () {
    'use strict'
    var d = document, r = d.documentElement, asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : r.getAttribute('data-persona-lang')
    try { code = code || localStorage['send.sgit.ai.lang'] } catch (e) { /* no storage */ }
    code = (code || navigator.language).slice(0, 2)
    if ((r.dataset.langs || '').split(' ').indexOf(code) < 0) return
    function show() { r.removeAttribute('data-lang-waits') }
    r.setAttribute('data-lang-waits', ''); d.addEventListener('sg-words', show); setTimeout(show, 1500)
}())
