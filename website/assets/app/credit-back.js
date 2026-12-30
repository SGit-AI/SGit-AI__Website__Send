/* credit-back.js: the first script of /use/credit/thanks/, where Stripe's payment page comes back to (Issues__Send #82). The address has the id of the payment:
 * it goes out of the address here, before any other script, style or picture of the page, and only the page's own module gets it, once. Nothing is stored or sent. */
(function () {
    var asked = new URLSearchParams(location.search), id = asked.get('session_id') || '', lang = asked.get('lang') || ''
    history.replaceState(null, '', location.pathname + (/^\w\w$/.test(lang) ? '?lang=' + lang : ''))
    window.creditBack = function () { var x = id; id = ''; return x }
}())
