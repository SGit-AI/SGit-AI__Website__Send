/* door.mjs: where every request of the trial copy ends (first.js, Issues__Send #311). It knows two addresses: ours, for transfers and vaults, and Google's, for
 * the files of one person. Each has a twin here: send.mjs by cl-2, drive.mjs by cg-1. Anything else is refused. Nothing in this file can reach a network. */
import { twin } from './send.mjs'
import { drive } from './drive.mjs'

export const SETTINGS = 'twin.settings', DRIVE = 'https://www.googleapis.com', WHO = { displayName: 'You, in the trial copy', emailAddress: 'you@example.com', photoLink: '' }
/** What somebody wants to go wrong: /twin/ writes it. It counts from the next page on, as each page reads it once. */
export const chosen = () => { try { return JSON.parse(localStorage.getItem(SETTINGS)) ?? {} } catch { return {} } }
const now = chosen()
const send = twin({ clock: (Number(now.days) || 0) * 86400e3, slow: now.slow ? 2000 : 0, offline: !!now.offline })
const google = drive({ driveFull: !!now.full, dropOnce: !!now.drop, blockSharing: !!now.work, signIn: now.wider ? 'wider' : 'accepted' })
let token = ''

export async function answer(address, init = {}) {
    const url = new URL(address instanceof Request ? address.url : address, location.href), { method = 'GET', body, signal } = init, headers = new Headers(init.headers)
    if (url.href === 'https://oauth2.googleapis.com/revoke') { token = ''; return google.request('/revoke', { method: 'POST' }) }
    if (url.origin === DRIVE) return toGoogle(url, { method, body, signal, headers })
    if (url.protocol === 'https:' && url.pathname.startsWith('/api/')) return send.request(url.pathname + url.search, { method, body, signal, headers })
    throw new TypeError('Failed to fetch')
}

async function toGoogle(url, { method, body, signal, headers }) {
    const asks = headers.get('authorization'), path = url.pathname.replace(/^\/(upload\/)?drive\/v3\//, (_, up) => up ? '/upload/' : '/drive/')
    if (asks && asks !== 'Bearer ' + token) return Response.json({ error: { code: 401, errors: [{ reason: 'authError' }] } }, { status: 401 })
    if (path === '/drive/about') return asks ? Response.json({ user: WHO }) : Response.json({ error: { code: 401, errors: [{ reason: 'authError' }] } }, { status: 401 })
    if (now.busy && method === 'POST') return Response.json({ error: { code: 403, message: 'Rate Limit Exceeded', errors: [{ domain: 'usageLimits', reason: 'rateLimitExceeded' }] } }, { status: 403 })
    url.searchParams.delete('key')          // the public key of our site
    const keep = {}; for (const name of ['content-range', 'content-type']) if (headers.has(name)) keep[name] = headers.get(name)
    const r = await google.request(path + url.search, { method, body, signal, headers: keep }), at = r.headers.get('location')
    // As Google's page on errors has it, for an organisation that does not allow it: https://developers.google.com/workspace/drive/api/guides/handle-errors
    if (now.work && path.endsWith('/permissions') && method === 'POST' && r.status === 403) return Response.json({ error: { code: 400, message: 'Bad Request', errors: [{ domain: 'global', reason: 'invalidSharingRequest', message: 'Bad Request. User message: "ACL change not allowed."' }] } }, { status: 400 })
    return at ? new Response(r.body, { status: r.status, headers: { location: DRIVE + '/upload/drive/v3/' + at.replace('/upload/', '') } }) : r
}

/** Google's own window, played by a question on the page. The answer goes back the way it does from /google/. */
export function signIn(address, win) {
    const state = address.searchParams.get('state'), back = new BroadcastChannel('send.sgit.ai.google.' + state), box = document.createElement('dialog'), title = document.createElement('h2'), text = document.createElement('p'), row = document.createElement('p')
    const end = async how => {
        box.close(); box.remove(); win.closed = true
        if (how === 'closed') return back.close()
        const { scope } = how === 'yes' ? await (await google.request('/sign-in', { method: 'POST' })).json() : {}
        token = how === 'yes' ? 'made-up-' + crypto.randomUUID() : ''
        back.postMessage(how === 'yes' ? { from: 'google', state, token, expires: '3599', scope } : { from: 'google', state, error: 'access_denied' }); setTimeout(() => back.close(), 1000)
    }
    box.className = 'twin-google'; title.id = 'twin-google'; box.setAttribute('aria-labelledby', title.id); title.textContent = 'Here Google asks you to sign in'
    text.textContent = 'This is a trial copy, so no account is needed, and Google is not asked. Send would get the right to see and change only the files that it makes.'
    row.className = 'row-actions'
    for (const [how, words] of [['yes', 'Agree'], ['no', 'Say no'], ['closed', 'Close the window']]) { const b = document.createElement('button'); b.type = 'button'; b.className = how === 'yes' ? 'btn' : 'btn secondary'; b.textContent = words; b.dataset.twin = how; b.addEventListener('click', () => end(how)); row.append(b) }
    box.append(title, text, row); box.addEventListener('cancel', e => { e.preventDefault(); end('closed') }); document.body.append(box); box.showModal()
}

/** Takes out everything that this copy keeps, and starts again. */
export async function empty() {
    if (window.SEND_TRIAL !== true) return          // only where first.js is at work, and never on the real site
    localStorage.clear(); sessionStorage.clear()
    for (const { name } of await indexedDB.databases?.().catch(() => []) ?? []) indexedDB.deleteDatabase(name)
    location.href = '/'
}
