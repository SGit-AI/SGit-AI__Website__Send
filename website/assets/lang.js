/* lang.js: a page in the language of the browser, or of the link on the page (#554). The languages are the links with data-lang. tools/lang.py makes a module for each language and page, lang/<language>/<page>.mjs. */
(function () {
    'use strict'
    var key = 'send.sgit.ai.lang', asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : navigator.language.slice(0, 2)
    try { if (!asked) code = localStorage[key] || code; else if (location.pathname === '/open/') localStorage[key] = code } catch (e) { /* no storage */ }          // /secret/ stores nothing
    if (/^\w\w$/.test(code) && document.querySelector('[data-lang][lang="' + code + '"]')) import('/assets/lang/' + code + '/' + document.body.dataset.page.slice(1, -1).replace(/\//g, '-') + '.mjs').catch(function () {})
}())
