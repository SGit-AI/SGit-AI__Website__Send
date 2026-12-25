/* google-return.js: the first script on /google/, where Google's sign-in window comes back to. The answer is in the
 * address, after the #. Take it out of the address at once, hand it to the page of Send that asked, and close. It is
 * handed over on a channel whose name holds the random state, so a page that did not ask hears nothing.
 *
 * Somebody else can make a sign-in link with our public client ID, also one that asks for all of a person's Drive. The
 * answer comes here and to nobody else. So an answer that is wider than we ask for, or that no page of ours claims, is
 * given back to Google at once: then the permission is gone too, and not only forgotten (threat model of issue 72, number 3). */
(function () {
    var h = new URLSearchParams(location.hash.slice(1))
    history.replaceState(null, '', location.pathname)
    var words = { empty: 'There is nothing to do on this page. It is where Google brings you back to when you sign in on the page that sends files.',
                  handing: 'Going back to Send…',
                  nobody: 'No page of Send is waiting for this answer. Close this window, go back to the page that sends files, and sign in again there.',
                  wide: 'This sign-in asked Google for more than Send ever needs. We did not use it, and gave it back. If somebody sent you the link to it, do not use that link again.',
                  kept: 'This sign-in asked Google for more than Send ever needs. We did not use it, but Google did not confirm that it ended. Open myaccount.google.com/permissions, and remove Send there.',
                  done: 'Done. You can close this window and go back to Send.' }
    function say(k) { var p = document.getElementById('google-status'); if (p) p.textContent = words[k]; else document.addEventListener('DOMContentLoaded', function () { say(k) }, { once: true }) }
    var state = h.get('state') || ''
    if (!h.has('access_token') && !h.has('error')) return say('empty')
    var token = h.get('access_token'), wide = !!token && String(h.get('scope') || '').split(/\s+/).some(function (s) { return s && s !== 'https://www.googleapis.com/auth/drive.file' })
    function giveBack() {
        var t = token; token = null
        if (!t) return Promise.resolve(true)
        return fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', credentials: 'omit', keepalive: true, body: new URLSearchParams({ token: t }) }).then(function (r) { return r.ok }, function () { return false })
    }
    var end = 'nobody'                                        // what the page says when nobody waits here
    var given = Promise.resolve(true)                         // the window closes only after Google answered, or closing would cut the request off
    if (wide) { end = 'wide'; given = giveBack().then(function (ok) { if (!ok) end = 'kept'; if (n === undefined || n > 5) say(end); return ok }) }      // the page of Send that asked is told too, without the token
    if (!/^[0-9a-f]{32}$/.test(state)) { giveBack(); return say(end) }
    say('handing')
    var answer = { from: 'google', state: state, token: token, expires: h.get('expires_in'), scope: h.get('scope'), error: h.get('error') }
    h = null
    var channel = new BroadcastChannel('send.sgit.ai.google.' + state), n = 0
    var again = setInterval(give, 500)                        // a phone can put the other page to sleep, so ask more than once
    channel.onmessage = function (e) { if (e.data && e.data.from === 'send' && e.data.state === state) { stop('done'); given.then(function (ok) { if (ok) window.close(); else say('kept') }) } }
    give()
    function give() { if (n === 6) say(end); if (++n > 60) return stop(end); channel.postMessage(answer) }
    function stop(k) { clearInterval(again); channel.close(); answer = null; if (k !== 'done') giveBack(); token = null; say(k) }
})()
