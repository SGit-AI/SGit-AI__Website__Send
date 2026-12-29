/* open-first.js: the first script on /open/. With something after the # the page is about that one thing, from the first moment: assets/open.css
 * hides the box for a picture and the rest. open.js looks at what it is. Nothing of it is read or kept here.
 *
 * Until open.js is here, on a slow connection, this keeps what a person presses, so that nothing has to be pressed twice: "Download" for the link in the
 * address, "Open" beside the box, and a picture that was chosen. It only marks that it was pressed, and says so. open.js does it, and takes the marks away. */
(function () {
    'use strict'
    var WAIT = 'One moment. It goes on as soon as this page is ready.', at = function (id) { return document.getElementById(id) }
    if (location.hash.length > 1) document.documentElement.classList.add('o-link')
    document.addEventListener('click', function (e) {
        if (e.target.id !== 'get-early') return
        at('early').dataset.pressed = 'yes'; e.target.textContent = 'Downloading'; e.target.setAttribute('aria-disabled', 'true'); at('progress').textContent = WAIT
    })
    document.addEventListener('submit', function (e) {
        if (e.defaultPrevented || e.target.id !== 'manual-form') return             // open.js took it already
        e.preventDefault(); e.target.dataset.pressed = 'yes'; at('progress').textContent = WAIT
    })
    // The box for a file opens with the space bar by itself. Enter would send the form instead, so it opens the box too, as on every button.
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'open-picture') { e.preventDefault(); e.target.click() } })
    document.addEventListener('change', function (e) { if (e.target.id === 'open-picture' && e.target.files.length) at('progress').textContent = WAIT })          // open.js empties the box when it takes the picture
    window.addEventListener('hashchange', function () { if (at('early')) delete at('early').dataset.pressed })          // the press was for the link before
    window.addEventListener('error', function (e) {                                 // a module did not arrive, so open.js never runs
        if (e.target.type !== 'module') return
        if (at('early')) at('early').remove()
        at('progress').textContent = 'A part of this page did not arrive, so nothing was opened. Load the page again.'; at('progress').classList.add('error')
    }, true)
}())
