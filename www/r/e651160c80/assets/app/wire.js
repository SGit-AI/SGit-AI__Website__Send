/* app/wire.js, with its comments: website/assets/app/wire.js of github.com/SGit-AI/SGit-AI__Website__Send */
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
export const orStop = (signal, work) => new Promise((ok, no) => { const stop = () => no(new DOMException('stopped', 'AbortError')); if (signal.aborted) return stop(); signal.addEventListener('abort', stop, { once: true }); work.then(ok, no).finally(() => signal.removeEventListener('abort', stop)) })
