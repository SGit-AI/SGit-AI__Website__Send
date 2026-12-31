/* google-return.js: the first script on /google/, where Google's sign-in window comes back to. The answer is in the
 * address, after the #. Take it out of the address at once, hand it to the page of Send that asked, and close. It is
 * handed over on a channel whose name holds the random state, so a page that did not ask hears nothing.
 *
 * Somebody else can make a sign-in link with our public client ID, also one that asks for all of a person's Drive. The
 * answer comes here and to nobody else. An answer that is wider than we ask for, or that no page of ours claims, is
 * forgotten here (one that asks for the hidden folder alone, for /drive/, goes on too: google-hidden.mjs): it is not used, kept or handed on. This page reaches no address of Google. */
(function () {
    var h = new URLSearchParams(location.hash.slice(1))
    history.replaceState(null, '', location.pathname)
    var words = { empty: 'There is nothing to do on this page. It is where Google brings you back to when you sign in on the page that sends files.',
                  handing: 'Going back to Send…',
                  nobody: 'No page of Send is waiting for this answer. Close this window, go back to the page that sends files, and sign in again there.',
                  wide: 'This sign-in asked Google for more than Send ever needs. We did not use it, and this page has forgotten it. Google may still have the permission on its list: you can remove it at myaccount.google.com/permissions. If somebody sent you the link to it, do not use that link again.',
                  done: 'Done. You can close this window and go back to Send.' }
    function say(k) { var p = document.getElementById('google-status'); if (p) p.textContent = words[k]; else document.addEventListener('DOMContentLoaded', function () { say(k) }, { once: true }) }
    var state = h.get('state') || ''
    if (!h.has('access_token') && !h.has('error')) return say('empty')
    var token = h.get('access_token'), ours = 'https://www.googleapis.com/auth/drive.', got = String(h.get('scope') || '').split(/\s+/).filter(Boolean), wide = !!token && ![ours + 'file', ours + 'appdata'].some(function (one) { return got.every(function (s) { return s === one }) })          // one of the two, alone
    var end = wide ? 'wide' : 'nobody'                        // what the page says when nobody waits here
    if (wide) token = null                                    // the page of Send that asked is told, without the token
    if (!/^[0-9a-f]{32}$/.test(state)) { token = null; h = null; return say(end) }
    say('handing')
    var answer = { from: 'google', state: state, token: token, expires: h.get('expires_in'), scope: h.get('scope'), error: h.get('error') }
    h = null
    var channel = new BroadcastChannel('send.sgit.ai.google.' + state), n = 0
    var again = setInterval(give, 500)                        // a phone can put the other page to sleep, so ask more than once
    channel.onmessage = function (e) { if (e.data && e.data.from === 'send' && e.data.state === state) { stop('done'); window.close() } }
    give()
    function give() { if (n === 6) say(end); if (++n > 60) return stop(end); channel.postMessage(answer) }
    function stop(k) { clearInterval(again); channel.close(); answer = null; token = null; say(k) }
})()
