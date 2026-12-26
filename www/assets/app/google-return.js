/* google-return.js: the first script on /google/, where Google's sign-in window comes back to. The answer is in the
 * address, after the #. Take it out of the address at once, hand it to the page of Send that asked, and close. It is
 * handed over on a channel whose name holds the random state, so a page that did not ask hears nothing.
 *
 * Somebody else can make a sign-in link with our public client ID, also one that asks for all of a person's Drive. The
 * answer comes here and to nobody else (threat model of issue 72, number 3). An answer that is wider than the two permissions
 * of Send (drive.file, drive.appdata), that names none, or that no page of ours claims, is forgotten here at once and never
 * used. It is not given back: Google's revoke would end every permission of Send for this person, on every device, and can
 * take away what Send keeps in their Drive (#511, security plan D). So the page says where the person can remove it. */
(function () {
    var h = new URLSearchParams(location.hash.slice(1))
    history.replaceState(null, '', location.pathname)
    var words = { empty: 'There is nothing to do on this page. It is where Google brings you back to when you sign in on the page that sends files.',
                  handing: 'Going back to Send…',
                  nobody: 'No page of Send is waiting for this answer. Close this window, go back to the page that sends files, and sign in again there.',
                  wide: 'This sign-in asked Google for more than Send ever needs. We did not use it, and forgot it here. The permission stays in your Google account until you remove it: on the Security page of your Google account, under Your connections to third-party apps and services. If somebody sent you the link to it, do not use that link again.',
                  done: 'Done. You can close this window and go back to Send.' }
    function say(k) { var p = document.getElementById('google-status'); if (p) p.textContent = words[k]; else document.addEventListener('DOMContentLoaded', function () { say(k) }, { once: true }) }
    var state = h.get('state') || ''
    if (!h.has('access_token') && !h.has('error')) return say('empty')
    var OURS = ['https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/drive.appdata'], scopes = String(h.get('scope') || '').split(/\s+/).filter(Boolean)
    var token = h.get('access_token'), wide = !!token && (!scopes.length || scopes.some(function (s) { return OURS.indexOf(s) < 0 }))          // no scope said: taken as too much
    function forget() { token = null }
    var end = 'nobody'                                        // what the page says when nobody waits here
    if (wide) { end = 'wide'; forget() }                      // the page of Send that asked is told too, without the token
    if (!/^[0-9a-f]{32}$/.test(state)) { forget(); return say(end) }
    say('handing')
    var answer = { from: 'google', state: state, token: token, expires: h.get('expires_in'), scope: h.get('scope'), error: h.get('error') }
    h = null
    var channel = new BroadcastChannel('send.sgit.ai.google.' + state), n = 0
    var again = setInterval(give, 500)                        // a phone can put the other page to sleep, so ask more than once
    channel.onmessage = function (e) { if (e.data && e.data.from === 'send' && e.data.state === state) { stop(wide ? 'wide' : 'done'); if (!wide) window.close() } }
    give()
    function give() { if (n === 6) say(end); if (++n > 60) return stop(end); channel.postMessage(answer) }
    function stop(k) { clearInterval(again); channel.close(); answer = null; forget(); say(k) }
})()
