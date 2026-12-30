/* app/credit-back.js, with its comments: website/assets/app/credit-back.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    var asked = new URLSearchParams(location.search), id = asked.get('session_id') || '', lang = asked.get('lang') || ''
    history.replaceState(null, '', location.pathname + (/^\w\w$/.test(lang) ? '?lang=' + lang : ''))
    window.creditBack = function () { var x = id; id = ''; return x }
}())
