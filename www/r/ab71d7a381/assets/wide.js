/* wide.js, with its comments: website/assets/wide.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    function look() { document.querySelectorAll('main table, main pre').forEach(function (x) { if (x.scrollWidth > x.clientWidth + 1) x.tabIndex = 0; else if (x.tabIndex === 0) x.removeAttribute('tabindex') }) }
    look(); addEventListener('resize', look); addEventListener('load', look)
}())
