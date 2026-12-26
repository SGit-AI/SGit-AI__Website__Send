/* wire.js: a request that can be stopped, and that says how much of it is on its way (issue 418). It takes what fetch takes, and answers with a Response, so the code around it does not
 * change. Only a request with bytes goes through XMLHttpRequest: fetch cannot say how far an upload is. No cookie goes along, as with credentials: 'omit' for another site.
 *
 *   wire({ signal, sent })(address, { method, headers, body })
 *     signal   stops it. The error then has the name AbortError, as with fetch
 *     sent(n)  bytes that this browser has given to the network. The server may not have them yet: only its answer says that */
export const wire = ({ signal, sent = () => {} } = {}) => (address, init = {}) => {
    const { method = 'GET', headers = {}, body } = init
    if (!(body instanceof Uint8Array || body instanceof Blob)) return fetch(address, { ...init, signal })
    return new Promise((ok, no) => {
        const x = new XMLHttpRequest(), stopped = () => new DOMException('stopped', 'AbortError'), stop = () => x.abort(), end = f => { signal?.removeEventListener('abort', stop); f() }
        if (signal?.aborted) return no(stopped())
        x.open(method, address); x.responseType = 'arraybuffer'
        for (const [name, value] of Object.entries(headers)) x.setRequestHeader(name, value)
        x.upload.onprogress = e => sent(e.loaded)
        x.onload = () => end(() => ok(new Response([204, 205, 304].includes(x.status) ? null : x.response, { status: x.status, headers: x.getAllResponseHeaders().trim().split(/\r?\n/).filter(Boolean).map(l => { const at = l.indexOf(':'); return [l.slice(0, at), l.slice(at + 1).trim()] }) })))
        x.onerror = x.ontimeout = () => end(() => no(new TypeError('Failed to fetch'))); x.onabort = () => end(() => no(stopped()))
        signal?.addEventListener('abort', stop); x.send(body)
    })
}
/** A promise, or the end of the wait when somebody stops. What was begun may still finish by itself, so this is only for work that leaves nothing behind. */
export const orStop = (signal, work) => new Promise((ok, no) => { const stop = () => no(new DOMException('stopped', 'AbortError')); if (signal.aborted) return stop(); signal.addEventListener('abort', stop, { once: true }); work.then(ok, no).finally(() => signal.removeEventListener('abort', stop)) })
