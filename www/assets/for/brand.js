// brand.js: the brand switch on the pages for MSPs and for your own version (issue 229). It changes the colours and the
// name of the drawn card, on this page only. Nothing is stored and nothing is sent.
(function () {
    'use strict'
    var x = document.querySelector('.g-brandbox'), t = document.getElementById('b-name'), c = document.getElementById('co')
    if (!x || !t || !c) return
    var put = function () {
        var v = c.value.trim(), d = x.querySelector('input[type=radio]:checked')
        x.dataset.brand = d.value
        t.textContent = v || d.parentNode.textContent.trim()
        t.setAttribute('font-size', t.textContent.length > 14 ? 21 : 27)
    }
    x.addEventListener('change', put); c.addEventListener('input', put)
})()
