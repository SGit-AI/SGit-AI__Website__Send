/* for/brand.js, with its comments: website/assets/for/brand.js of github.com/SGit-AI/SGit-AI__Website__Send */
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
