/* google-hidden.mjs: the hidden folder that Google keeps for our apps in somebody's Google account (appDataFolder, drive.appdata; Issues__Send #74, #509). Only /drive/ loads it. Owner: cl-1.send.drive.
 * Dinis Cruz, 31 December 2026: people have no way to see what is in there, so we show it and let them manage it. This module reads and deletes. It writes nothing there: that waits for the
 * plan on #74, and no secret goes there before the other sites have a Google project of their own (cl-1.security.semgrep).
 *
 * It has a sign-in of its own, for that one permission and no other, apart from the one of google.js: the token is in the memory of this module alone, never kept, and an answer with any other
 * permission in it is refused. So the sign-in that sends files gets no wider. It never takes the permission back at Google: that would end it for Send and all our sites (#511), and may delete the folder.
 *   lookIn({ onClosed })   call it straight from a press: a browser blocks a window that opens later
 *   isOpen(), forget()     has this page the permission now? forget it
 *   list()                 -> [{ id, name, size, createdTime, modifiedTime, mimeType, appProperties, properties }]
 *   ask                    for peek() and fetchAll() of google-identity.mjs, in place of call()
 *   destroy(id)            for good: Google has no bin for this folder
 *   email()                whose folder it is, or null: it can be another account than the one of the list */
import { GOOGLE, HIDDEN, PATIENCE, openGoogle } from './google-config.js'
import { GoogleError, configured, fail, file, isFileId } from './google.js'

let token = null, ends = 0, waiting = null
export const forget = () => { token = null; ends = 0 }
export const isOpen = () => { if (token && Date.now() >= ends - 30000) forget(); return !!token }

export function lookIn({ onClosed = () => {} } = {}) {
    if (!configured()) return Promise.reject(new GoogleError('off', 'Google Drive is not switched on here yet.'))
    waiting?.(new GoogleError('again', 'A newer sign-in took over.'))
    const { state, win } = openGoogle({ scope: HIDDEN })
    if (!win) return Promise.reject(new GoogleError('blocked', 'Your browser blocked the Google window. Allow pop-up windows for this site, then sign in again.'))
    return new Promise((ok, no) => {
        const channel = new BroadcastChannel('send.sgit.ai.google.' + state), look = setInterval(() => { if (win.closed) { clearInterval(look); onClosed() } }, 700)
        const late = setTimeout(() => end(new GoogleError('late', 'Google did not answer in time. Sign in again.')), PATIENCE), end = e => { clearInterval(look); clearTimeout(late); channel.close(); waiting = null; e ? no(e) : ok() }
        waiting = end
        channel.onmessage = e => { const m = e.data || {}; if (m.from !== 'google' || m.state !== state) return; channel.postMessage({ from: 'send', state }); try { take(m); end() } catch (err) { end(err) } }
    })
}
function take(m) {
    const got = String(m.scope || '').split(/\s+/).filter(Boolean)
    if (m.error === 'access_denied' || !m.error && !got.length) fail('denied', 'You did not agree in the Google window, so this page cannot look into the hidden folder.')
    if (m.error || !m.token || got.some(s => s !== HIDDEN)) fail('refused', 'Google did not give this page what it asked for, so it did not look. Try again.')
    token = m.token; ends = Date.now() + Math.min(Number(m.expires) || 3600, 3600) * 1000
}

export async function ask(url, { headers = {}, ...init } = {}) {
    if (!isOpen()) fail('signed-out', 'Your sign-in with Google has ended. Sign in again.')
    let r; try { r = await fetch(url, { ...init, credentials: 'omit', headers: { ...headers, Authorization: 'Bearer ' + token } }) } catch { fail('offline', 'Google could not be reached. Check your connection and try again.') }
    if (r.status === 401) forget()
    if (!r.ok) throw new GoogleError(...await (await import('./google-help.js')).refusal(r)); return r
}
export async function list() {
    const all = []; let page = ''
    do {
        const r = await (await ask(`${GOOGLE.drive}/files?` + new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,files(id,name,size,createdTime,modifiedTime,mimeType,appProperties,properties)', orderBy: 'createdTime desc', pageSize: '1000', ...page && { pageToken: page } }))).json()
        all.push(...r.files ?? []); page = r.nextPageToken ?? ''
    } while (page)
    return all.filter(f => isFileId(f.id))
}
export async function destroy(id) { try { await ask(file(id), { method: 'DELETE' }) } catch (e) { if (e.why !== 'gone') throw e } }
export const email = () => ask(`${GOOGLE.drive}/about?fields=${encodeURIComponent('user(displayName,emailAddress,photoLink)')}`).then(r => r.json()).then(r => typeof r.user?.emailAddress === 'string' ? r.user.emailAddress : null, () => null)
