/* frame.js: the counting of a closed page (Issues__Send #206, group B). The secret pages, Contacts, the tools and four use cases
 * can reach no server, and stay so: their policy has no connect-src. This adds one hidden frame, /count/<word>.htm, whose
 * address the build wrote into this tag. The frame is sandboxed without allow-same-origin, so it cannot read this page or its
 * storage, and it is given nothing: the word is its address. It sends the two notes of a page view, and nothing else.
 * No frame when counting is paused on this device, or with Do Not Track or Global Privacy Control (the frame cannot read the pause).
 * Only on the live host (data-host). With no internet the frame does not load, and nothing shows. */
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
