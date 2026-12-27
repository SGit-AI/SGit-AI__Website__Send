/* lang.js, with its comments: website/assets/lang.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var key = 'send.sgit.ai.lang', asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : navigator.language.slice(0, 2)
    try { if (!asked) code = localStorage[key] || code; else if (location.pathname === '/open/') localStorage[key] = code } catch (e) { /* no storage */ }          // /secret/ stores nothing
    if (code === 'pt') import('/r/2a8b1456cc/assets/lang/pt.mjs').catch(function () {})
}())
