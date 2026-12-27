/* lang.js: /open/ and /secret/ in the language of the browser, or of the link on the page (#554). Each language is a file, lang/<code>.mjs. */
(function () {
    'use strict'
    var key = 'send.sgit.ai.lang', asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : navigator.language.slice(0, 2)
    try { if (!asked) code = localStorage[key] || code; else if (location.pathname === '/open/') localStorage[key] = code } catch (e) { /* no storage */ }          // /secret/ stores nothing
    if (code === 'pt') import('/assets/lang/pt.mjs').catch(function () {})
}())
