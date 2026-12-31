/* lang.js: a page in the language of the browser, or of the link on the page (#554). A page whose links have data-lang changes by itself: tools/lang.py makes a module for each language and page,
 * lang/<language>/<page>.mjs. A page that has an address of its own in each language (#581) says so in its head with hreflang, and then the browser goes there. */
(function () {
    'use strict'
    var key = 'send.sgit.ai.lang', root = document.documentElement, own = root.getAttribute('data-persona-lang'), asked = /[?&]lang=(\w\w)\b/.exec(location.search), code = asked ? asked[1] : navigator.language.slice(0, 2), here = root.lang.slice(0, 2), other
    try {
        if (!asked) code = own || localStorage[key] || code          // the language of the persona of this tab (#74), or of this browser
        else if (/^\/secret\//.test(location.pathname)) { /* it stores nothing */ }
        else if (root.hasAttribute('data-persona')) { if (code !== own) import('/assets/app/persona-lang.mjs').then(function (m) { m.keep(code) }).catch(function () {}) }          // a choice of the persona: the others here, and this browser with no persona, keep theirs
        else localStorage[key] = code
    } catch (e) { /* no storage */ }
    if (!/^\w\w$/.test(code)) return
    if (document.querySelector('[data-lang][lang="' + code + '"]')) import('/assets/lang/' + code + '/' + document.body.dataset.page.slice(1, -1).replace(/\//g, '-') + '.mjs').catch(function () {})
    else if (!asked && here === 'en' && code !== here && (other = document.querySelector('link[hreflang="' + code + '"]')) && /^\/(?!\/)/.test(other = new URL(other.href).pathname)) location.replace(other + location.search + location.hash)          // a path of ours, with one / at its start and never another host, because a key can stand after the #. Only from English: an address in another language was chosen by whoever gave it
}())
