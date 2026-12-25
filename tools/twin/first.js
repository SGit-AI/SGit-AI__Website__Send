/* first.js: the first script on every page of the trial copy of Send (tools/twin.py, Issues__Send #311). It is on no page of send.sgit.ai.
 *
 * Every way out of a page goes through here: fetch, XMLHttpRequest, and the window for the sign-in with Google. door.mjs gives each request to the twin of
 * our server or the twin of Google Drive, which keep everything in this browser. The pages do not know: their code is the same, byte for byte. If something
 * went past this script, the policy above it stops it: this copy may reach nothing.
 *
 * It works on this machine, and at the one address that tools/twin.py was given (data-address). Anywhere else, on every real address of ours, and in a frame of
 * another page, it does nothing: it puts no key in the storage, and "Empty it" empties nothing. */
(function () {
    'use strict'
    var host = location.hostname, mine = document.currentScript.dataset.address
    var real = /^(www\.|dev\.|api\.|qa\.|main\.)*(send\.)?(sgit\.ai|sgraph\.ai)$/.test(host)          // tools/twin.py has the same
    if (real || window.top !== window || !(host === '127.0.0.1' || host === 'localhost' || mine && host === mine)) return
    Object.defineProperty(window, 'SEND_TRIAL', { value: true })
    var door = import('/twin/door.mjs')
    window.fetch = function (address, init) { return door.then(function (d) { return d.answer(address, init) }) }

    /** What assets/app/wire.js uses of it, for a request with bytes. */
    window.XMLHttpRequest = function () {
        var x = this, method, address, headers = {}, stop = new AbortController()
        x.upload = {}; x.status = 0; x.response = null
        x.open = function (m, a) { method = m; address = a }
        x.setRequestHeader = function (name, value) { headers[name] = value }
        x.getAllResponseHeaders = function () { return x.heads || '' }
        x.abort = function () { stop.abort(); if (x.onabort) x.onabort() }
        x.send = function (body) {
            var size = body.size || body.length || 0
            if (x.upload.onprogress) x.upload.onprogress({ loaded: size })
            window.fetch(address, { method: method, headers: headers, body: body, signal: stop.signal }).then(function (r) {
                x.status = r.status; x.heads = Array.from(r.headers, function (h) { return h.join(': ') }).join('\r\n')
                return r.arrayBuffer().then(function (b) { x.response = b; if (!stop.signal.aborted) x.onload() })
            }).catch(function () { if (!stop.signal.aborted) x.onerror() })
        }
    }

    var open = window.open.bind(window)
    window.open = function (address, name, how) {
        if (!/^https:\/\/accounts\.google\.com\//.test(address)) return open(address, name, how)
        var win = { closed: false, close: function () { win.closed = true } }          // a press needs an answer at once, and the question comes right after it
        door.then(function (d) { d.signIn(new URL(address), win) })
        return win
    }

    // The access key that opens nothing real, so that "Through Send" and vaults can be tried too
    try {
        var RING = 'send.sgit.ai.keyring.v1'
        if (!localStorage.getItem(RING)) localStorage.setItem(RING, JSON.stringify({ version: 1, entries: [{ id: 'twin', kind: 'send-access-token', label: 'made up, for this trial copy', value: 'twin-key-that-opens-nothing-real', endpoint: 'https://send.sgraph.ai', created: new Date().toISOString() }] }))
    } catch (e) { /* no storage: secrets as pictures still work */ }
    var title = function () { if (!/^Trial copy: /.test(document.title)) document.title = 'Trial copy: ' + document.title }          // some pages give themselves another title
    document.addEventListener('DOMContentLoaded', function () { title(); new MutationObserver(title).observe(document.head, { childList: true, subtree: true, characterData: true }) })
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-twin-empty]')) door.then(function (d) { d.empty() }) })
})()
