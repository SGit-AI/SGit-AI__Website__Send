/* policy.js: the first script on every page that talks to a Send server. The page's own policy, which the build writes, has
 * to allow any https address, because a person can choose their own server in Settings. This makes it narrower before
 * anything else runs: only the server that this browser is set to, and only the one release of the code. A browser applies
 * both policies, so this one can only take away. Without this file the wider one still stands.
 *
 * It is also the one place that says which address the setting for developers (send.sgit.ai.api-base) accepts. */
(function () {
    'use strict'
    var tag = document.currentScript.dataset, HERE = ['127.0.0.1', 'localhost']
    function read(key) { try { return localStorage.getItem(key) } catch (e) { return null } }
    function origin(address) { try { var u = new URL(address); return /^https?:$/.test(u.protocol) && /^[a-z0-9.:[\]-]+$/i.test(u.host) ? u.origin : '' } catch (e) { return '' } }

    /** A copy on this machine, for a page that this machine serves too. Else '': the live site runs the released code and nothing else, no older one either. */
    function accept(address) {
        try {
            var u = new URL(address)
            if (u.username || u.password || u.search || u.hash) return ''
            var here = /^https?:$/.test(u.protocol) && HERE.indexOf(u.hostname) >= 0 && HERE.indexOf(location.hostname) >= 0 && /^[\w./-]*$/.test(u.pathname)
            return here ? (u.origin + u.pathname).replace(/\/+$/, '') : ''
        } catch (e) { return '' }
    }
    var wanted = read('send.sgit.ai.api-base'), base = wanted ? accept(wanted) : ''
    Object.defineProperty(window, 'SEND_CODE', { value: Object.freeze({ base: base, refused: !!wanted && !base, accept: accept }) })

    var servers = [origin(read('send.sgit.ai.endpoint')) || origin(tag.server)]
    if ('keyring' in tag) try {                                        // /keys/ can stop a transfer on every server that it has an access key for
        JSON.parse(read('send.sgit.ai.keyring.v1')).entries.forEach(function (e) { if (e.kind === 'send-access-token' && origin(e.endpoint)) servers.push(origin(e.endpoint)) })
    } catch (e) { /* no keyring */ }
    var meta = document.createElement('meta')
    meta.httpEquiv = 'Content-Security-Policy'
    meta.content = "script-src 'self'" + (base ? ' ' + base + '/' : tag.api ? ' ' + tag.api : '') + '; connect-src ' + servers.join(' ') + ' ' + (tag.connect || '')
    document.head.appendChild(meta)
})()
