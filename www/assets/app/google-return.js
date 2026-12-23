/* google-return.js: the first script on /google/, where Google's sign-in window comes back to. The answer is in the
 * address, after the #. Take it out of the address at once, hand it to the page of Send that asked, and close. It is
 * handed over on a channel whose name holds the random state, so a page that did not ask hears nothing. */
(function () {
    var h = new URLSearchParams(location.hash.slice(1))
    history.replaceState(null, '', location.pathname)
    var words = { empty: 'There is nothing to do on this page. It is where Google brings you back to when you sign in on the page that sends files.',
                  handing: 'Going back to Send…',
                  nobody: 'No page of Send is waiting for this answer. Close this window, go back to the page that sends files, and sign in again there.',
                  done: 'Done. You can close this window and go back to Send.' }
    function say(k) { var p = document.getElementById('google-status'); if (p) p.textContent = words[k]; else document.addEventListener('DOMContentLoaded', function () { say(k) }, { once: true }) }
    var state = h.get('state') || ''
    if (!h.has('access_token') && !h.has('error')) return say('empty')
    if (!/^[0-9a-f]{32}$/.test(state)) return say('nobody')
    say('handing')
    var answer = { from: 'google', state: state, token: h.get('access_token'), expires: h.get('expires_in'), scope: h.get('scope'), error: h.get('error') }
    h = null
    var channel = new BroadcastChannel('send.sgit.ai.google.' + state), n = 0
    var again = setInterval(give, 500)                        // a phone can put the other page to sleep, so ask more than once
    channel.onmessage = function (e) { if (e.data && e.data.from === 'send' && e.data.state === state) { stop('done'); window.close() } }
    give()
    function give() { if (n === 6) say('nobody'); if (++n > 60) return stop('nobody'); channel.postMessage(answer) }
    function stop(k) { clearInterval(again); channel.close(); answer = null; say(k) }
})()
