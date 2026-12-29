/* obs/frame.js, with its comments: website/assets/obs/frame.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var tag = document.currentScript, n = navigator
    if (window.top !== window.self) return                           // in a frame of /open/ (Issues__Send #749) nothing is counted: every visit of /open/ would count for this page
    if (location.host !== tag.dataset.host) return                   // a copy on another host counts nothing, as sg-obs.js does there, and its policy would refuse the frame
    try { if (localStorage.getItem('sg.obs.off') === '1') return } catch (e) { /* no storage: nothing paused */ }
    if (n.doNotTrack === '1' || window.doNotTrack === '1' || n.globalPrivacyControl === true) return
    var f = document.createElement('iframe'), s = f.style
    f.setAttribute('sandbox', 'allow-scripts')
    f.referrerPolicy = 'no-referrer'
    f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = 'counting'
    s.position = 'absolute'; s.left = '0'; s.top = '0'; s.width = '100%'; s.height = '0'; s.border = '0'; s.visibility = 'hidden'; s.pointerEvents = 'none'
    f.src = tag.dataset.count
    document.body.appendChild(f)
})()
