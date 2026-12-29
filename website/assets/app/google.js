/* google.js: a locked file in a person's own Google Drive. Sign in, save, share, fetch, take back. No script of Google is loaded, and nothing goes through a server of ours. The one permission
 * is drive.file: the files that Send makes. The token is in this module's memory, and encrypted in this browser until it ends (google-keep.mjs, #658): never in a log or an address. The bytes are locked already: this file knows no key and no file name.
 * It follows our own module, drive.google.tool.sovereignweb.site/api/v0.5.0/drive.mjs, with a small window in place of a redirect, and an upload that carries on. */
import { GOOGLE } from './google-config.js'

export const SCOPE     = 'https://www.googleapis.com/auth/drive.file'
export const MAX_BYTES = 100 * 1024 * 1024                    // of the person's file; the envelope and the lock add a little
const ROOM     = 1024 * 1024                                  // for that little
const CHUNK    = 8 * 256 * 1024                               // Google wants multiples of 256 KB
const PATIENCE = 10 * 60 * 1000                               // how long a sign-in may take
const TRIES    = 8                                            // failures in a row, with no byte saved between them
const FILE_ID  = /^[A-Za-z0-9_-]{20,80}$/

/** `why` is a short word for the code; the message is for the person. */
export class GoogleError extends Error { constructor(why, message) { super(message); this.name = 'GoogleError'; this.why = why } }
const fail = (why, message) => { throw new GoogleError(why, message) }

export const configured = () => !!(GOOGLE.clientId && GOOGLE.apiKey)

/** Opening always works. Sending has a switch, everybody in google-config.js; when it is off, a tab that was opened with #try-drive can still send. */
const TRY = 'send.sgit.ai.try-drive'
let here = false
try { if (location.pathname === '/send/' && location.hash === '#try-drive') { sessionStorage.setItem(TRY, 'yes'); history.replaceState(null, '', location.pathname) } here = sessionStorage.getItem(TRY) === 'yes' } catch (e) { /* no storage: then not here */ }
export const canSend = () => configured() && !document.documentElement.dataset.inside && (GOOGLE.everybody || here)          // Google refuses its sign-in inside another app (issue 430)
export const isFileId   = id => FILE_ID.test(String(id || ''))

// --- the link: #g.<file id>/<key>, or #g.<file id> when the key travels separately -------------------------------------

/** The key part is not looked at here: what it may be is for the code that locks and unlocks. */
export const googleLink = ({ openUrl, fileId, key = null }) => `${openUrl}#g.${fileId}${key ? '/' + key : ''}`

/** null when it is not a link of this kind, else { fileId, key }. fileId is null when the link is damaged. */
export function parseGoogleLink(input) {
    let h = String(input || '').replace(/^[^#]*#/, '')
    try { h = decodeURIComponent(h) } catch (e) { /* keep as is */ }
    h = h.trim().split('|')[0]                                // "|" is reserved, as in the API's own links
    if (!h.startsWith('g.')) return null
    const [, id, , key] = /^g\.([^/]*)(\/([\s\S]*))?$/.exec(h)
    return { fileId: isFileId(id) ? id : null, key: key || null }
}

// --- signing in ----------------------------------------------------------------------------------------------------

let token = null, ends = 0, waiting = null, kept = null, store = null          // kept: the id of what google-keep.mjs has of it, null when it is in this page alone. store: that module, once it is here
/** Not with the page: who opens a file needs none of it. */
const keeper = async () => {
    if (!store) { const k = await import('./google-keep.mjs'); if (!store) { store = k; k.onChange(async what => { if (what === 'in') await take(); else if (kept) forget(); tellAll() }) } }
    return store
}
const SIGNED = 'send.sgit.ai.google.signed'          // as in accounts.mjs
/** Only a page whose policy lets it reach Google (policy.js) uses a kept sign-in. A closed page that has the code of sending, /use-cases/for-one-person/, never looks for one. */
const mayKeep = !!document.querySelector('script[data-connect*="https://www.googleapis.com"]')
const anyKept = () => { try { return mayKeep && [localStorage, sessionStorage].some(s => Object.keys(s).some(k => k.endsWith(SIGNED))) } catch { return false } }
const forget = () => { token = null; ends = 0; me = null; kept = null }
/** The token, while it may be used. When another tab signed out, what was kept is gone, and then this page forgets it too, also a page that slept and heard nothing. */
function live() {
    if (token && kept && store?.there() === false) forget()
    if (token && Date.now() >= ends - 30000) { if (kept) store.drop(kept); forget() }
    return token
}
export const isSignedIn = () => !!live()
/** When this sign-in ends, for the page to say, or null. */
export const until = () => live() && new Date(ends)

/** A sign-in that this browser kept from another page. One of this page is never changed by another tab: a file that began in one Drive would be shared in another. */
async function take() { const k = await (await keeper()).load(); if (k && !live() && k.ends - 30000 > Date.now()) { ({ token, ends } = k); kept = k.id; me = null } }
/** Has this browser a sign-in? Known when this is done. Every request waits for it. */
export const ready = configured() && anyKept() ? take().catch(() => {}) : Promise.resolve()
const changed = new Set(), tellAll = () => { for (const f of changed) f() }
/** f() after another tab signed in or out. */
export const onChange = f => { changed.add(f) }
// A page with no sign-in has not loaded google-keep.mjs. The browser tells it when another tab kept one, and take() finds out whether it is of this identity.
if (configured() && mayKeep) addEventListener('storage', e => { if (e.newValue && e.key?.endsWith(SIGNED) && !live()) take().then(tellAll, () => {}) })

/**
 * Call it straight from a click: a browser blocks a window that opens later. Google's page can cut the tie between the
 * two windows, so the answer comes over a BroadcastChannel whose name holds the random state: only the page that asked
 * hears it. So a window can look closed while the person still types in it: onClosed is a hint, and the answer still counts.
 * another: Google asks which account.
 */
export function signIn({ onClosed = () => {}, another = false } = {}) {
    if (!configured()) return Promise.reject(new GoogleError('off', 'Google Drive is not switched on here yet.'))
    if (waiting) waiting(new GoogleError('again', 'A newer sign-in took over.'))
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const ask = new URLSearchParams({ client_id: GOOGLE.clientId, redirect_uri: location.origin + '/google/', response_type: 'token', scope: SCOPE, state, ...another && { prompt: 'select_account' } })
    const win = window.open(`${GOOGLE.signIn}?${ask}`, 'send-google', 'popup,width=520,height=680')
    if (!win) return Promise.reject(new GoogleError('blocked', 'Your browser blocked the Google window. Allow pop-up windows for this site, then sign in again.'))
    return new Promise((resolve, reject) => {
        const channel = new BroadcastChannel('send.sgit.ai.google.' + state)
        const look = setInterval(() => { if (win.closed) { clearInterval(look); onClosed() } }, 700)
        const late = setTimeout(() => end(new GoogleError('late', 'Google did not answer in time. Sign in again.')), PATIENCE)
        const end = err => { clearInterval(look); clearTimeout(late); channel.close(); waiting = null; if (err) return reject(err); const mine = token; (mayKeep ? keeper().then(k => k.save({ token, ends })) : Promise.resolve(null)).catch(() => null).then(id => { if (token === mine) kept = id; else if (id) store.drop(id); resolve() }) }          // signed out in the meantime: then it is not kept
        waiting = end
        channel.onmessage = e => {
            const m = e.data || {}
            if (m.from !== 'google' || m.state !== state) return
            channel.postMessage({ from: 'send', state })      // so that the window closes and forgets the answer
            try { keep(m); end() } catch (err) { end(err) }
        }
    })
}

function keep(m) {
    if (m.error === 'access_denied') fail('denied', 'You did not agree in the Google window, so nothing was sent. You can sign in again.')
    const got = String(m.scope || '').split(/\s+/).filter(Boolean)
    if (!m.error && got.some(s => s !== SCOPE)) fail('wide', 'Google gave more access than we asked for. We did not use it, and nothing was sent. You can remove it at myaccount.google.com/permissions.')          // forgotten, and never kept: /google/ hands on no token of that kind
    if (m.error || !m.token) fail('refused', `Google did not sign you in${/^[a-z_]{1,40}$/.test(m.error || '') ? ` (${m.error})` : ''}. Try again.`)
    if (!got.length) fail('narrow', 'Google did not give the permission to save a file, so Send cannot use your Drive. Sign in again, and agree to it.')
    token = m.token; me = null; kept = null
    ends = Date.now() + Math.min(Number(m.expires) || 3600, 3600) * 1000
}

const revoke = t => fetch(GOOGLE.revoke, { method: 'POST', credentials: 'omit', body: new URLSearchParams({ token: t }) }).then(r => r.ok, () => false)

// Sign out only forgets; a revoke ends Send everywhere (#511), so it is removeSend(), its own button
export function signOut() { forget(); if (store) store.drop(); else if (anyKept()) keeper().then(k => k.drop()) }
export async function removeSend() { const t = token; signOut(); return t ? revoke(t) : false }

// --- what Google answers -------------------------------------------------------------------------------------------

const OFFLINE = 'Google could not be reached. Check your connection and try again.'

/** What to say of a bad answer, and trying again after a 5xx: google-help.js, loaded only then (issue 473). */
const help = () => import('./google-help.js').catch(() => fail('offline', OFFLINE))
/** mine: the request is one of this sign-in. Only then does a 401 end it here: a visitor's request, with the public key alone, never ends anybody's. The pieces of an upload count as mine
 * too. They carry no token, because their address is enough, so that is the cautious side: at worst the person signs in again. */
async function refusal(r, mine = false) { if (mine && r.status === 401) { if (kept) store.drop(kept); forget() } return new GoogleError(...await (await help()).refusal(r)) }
const twice = async (ask, how) => { const r = await ask(); return how && r.status > 499 ? (await help()).again(r, ask, how) : r }

async function call(url, { headers = {}, again, ...init } = {}) {
    await ready
    const t = live()
    if (!t) fail('signed-out', 'Your sign-in with Google has ended. Sign in again.')
    let r
    try { r = await twice(() => fetch(url, { ...init, credentials: 'omit', headers: { ...headers, Authorization: 'Bearer ' + t } }), again) }
    catch (e) { if (e.why) throw e; fail(e.name === 'AbortError' ? 'stopped' : 'offline', e.name === 'AbortError' ? STOPPED : OFFLINE) }
    if (!r.ok) throw await refusal(r, true)
    return r
}
const asJson = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const file = id => { if (!isFileId(id)) fail('id', 'That is not the id of a file in Google Drive.'); return `${GOOGLE.drive}/files/${id}` }

// --- the sender's side -----------------------------------------------------------------------------------------------

// --- an identity kept in Drive (#605 piece E): one text file, piece F's, with appProperties { kind, v, id } and nothing else in them (security) ----

const IDENTITY = 'send-identity'
/** The identity files of Send in this Drive: { id, name, createdTime }. */
export async function identityFiles() {
    const r = await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ q: `appProperties has { key='kind' and value='${IDENTITY}' } and trashed = false`, fields: 'files(id,name,createdTime)', pageSize: '100' }))
    return ((await r.json()).files ?? []).filter(f => isFileId(f.id))
}
/** Its text and the revision that was read. A file that is not an identity of Send is refused before its bytes are fetched. */
export async function readIdentity(fileId) {
    const meta = await (await call(file(fileId) + '?fields=headRevisionId,appProperties')).json()
    if (meta.appProperties?.kind !== IDENTITY) fail('kind', 'This file in your Drive is not a persona of Send.')
    return { text: await (await call(file(fileId) + '?alt=media')).text(), revision: meta.headRevisionId }
}
const content = async (fileId, text) => (await (await call(`${GOOGLE.upload}/files/${file(fileId).split('/files/')[1]}?uploadType=media&fields=headRevisionId`, { method: 'PATCH', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: text })).json()).headRevisionId
/** A new identity file: its name holds no secret and no fingerprint (piece F's rule). Gives { fileId, revision }. */
export async function createIdentity(text, { name }) {
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const made = await (await call(`${GOOGLE.drive}/files?fields=id`, asJson('POST', { name, mimeType: 'text/plain', appProperties: { kind: IDENTITY, v: '1', id } }))).json()
    if (!isFileId(made.id)) fail('id', 'Google did not give the file an id.')
    try { return { fileId: made.id, revision: await content(made.id, text) } }
    catch (e) { await call(file(made.id), { method: 'DELETE' }).catch(() => {}); throw e }          // no empty identity file stays behind, which no sync could ever write over (security round 250)
}
/** Deletes an identity file for good, not into the bin: what is in the bin can still be read (#605 piece E). Gone already is fine. */
export async function deleteIdentity(fileId) { try { await call(file(fileId), { method: 'DELETE' }) } catch (e) { if (e.why !== 'gone') throw e } }
/** Writes only if the file is still at the revision that was read: else GoogleError 'changed', and the caller reads and merges again. Gives the new revision. */
export async function writeIdentity(fileId, text, revision) {
    const now = (await (await call(file(fileId) + '?fields=headRevisionId')).json()).headRevisionId
    if (now !== revision) fail('changed', 'Your persona in Google Drive was changed on another device in the meantime.')
    return content(fileId, text)
}

/** Every file in this Drive that was made with this sign-in, the newest first, all pages of it: { id, name, size, createdTime, shared, appProperties }. drive.file shows only those, and also those of
 *  other sites of ours that share the sign-in: which are of Send is for drive-list.mjs to say (#657). */
export async function listMine() {
    const all = []; let page = ''
    do {
        const r = await (await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ q: 'trashed = false', fields: 'nextPageToken,files(id,name,size,createdTime,shared,appProperties)', orderBy: 'createdTime desc', pageSize: '1000', ...page && { pageToken: page } }))).json()
        all.push(...r.files ?? []); page = r.nextPageToken ?? ''
    } while (page)
    return all.filter(f => isFileId(f.id))
}
/** Who is signed in (issue 385): { name, email, photo }. Drive's about.get needs no more than drive.file. It stays in this module's memory, as the
 *  token does: never in storage, a log or an address. */
let me = null
const PHOTO = /^https:\/\/lh3\.googleusercontent\.com\/[\w\-\/=.~]{1,1000}$/
export function whoAmI() {          // me: the promise, one for each sign-in
    if (me) return me
    const mine = me = call(`${GOOGLE.drive}/about?fields=${encodeURIComponent('user(displayName,emailAddress,photoLink)')}`).then(r => r.json()).then(({ user: u = {} }) =>
        ({ name: String(u.displayName || '').slice(0, 80), email: String(u.emailAddress || '').slice(0, 120), photo: PHOTO.test(u.photoLink || '') ? u.photoLink : '' }))
    mine.catch(() => { if (me === mine) me = null })
    return mine
}
/** The photo as a picture to draw, fetched from that one host with no cookies, no referrer and never the token. null when it fails. */
export async function photoOf(address) {
    if (!PHOTO.test(address || '')) return null
    try { const r = await fetch(address, { credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors' }); return r.ok ? await createImageBitmap(await r.blob()) : null } catch { return null }
}

/** What the file is called in the person's Drive. It says nothing about what is inside. */
export const driveName = (now = new Date()) => `Send, encrypted file, ${now.toISOString().slice(0, 10)}`

/** What says that Send made a file, for a list of the files of one Drive (#657). Only this app reads it. A label, and never a reason to trust or to open a file. */
const MARK = { kind: 'send-file', v: '1' }, PREVIEW = { kind: 'send-preview', v: '1' }

/** Save locked bytes in the person's Drive, piece by piece. After a lost connection it asks Google how much it has, and carries on from there.
 *  onProgress(n, all, lost): n is what this browser has given to the network, and after each piece what Google says it has. */
export async function put(bytes, { onProgress = () => {}, signal, preview = false } = {}) {
    const total = bytes.length
    if (total > MAX_BYTES + ROOM) fail('large', 'This way takes files of up to 100 MB for now.')
    const name = preview ? driveName().replace('encrypted file', 'encrypted preview') : driveName(), { wire } = await import('./wire.js')          // not with the page: opening needs none of it
    const start = await call(`${GOOGLE.upload}/files?uploadType=resumable&fields=id,sha256Checksum`, { ...asJson('POST', { name, mimeType: 'application/octet-stream', appProperties: preview ? PREVIEW : MARK }), signal, again: { signal, wait: () => onProgress(0, total, 'google') } })          // a start that arrived twice makes no file: only its bytes do
    const session = start.headers.get('Location') || ''       // it works with no token, so it is treated like one
    if (!session.startsWith(new URL(GOOGLE.upload).origin + '/')) fail('refused', 'Google did not say where to send the file. Try again.')
    let at = 0, asking = false, failures = 0, last = false          // last: the end of the file was on its way at least once, so the file can be there
    for (;;) {
        const end = Math.min(at + CHUNK, total)
        let r = null, saved = null
        if (!asking && end === total) last = true
        try {
            r = await wire({ signal, sent: n => { if (!asking) onProgress(Math.min(at + n, end), total) } })(session, { method: 'PUT', credentials: 'omit', headers: { 'Content-Range': asking ? `bytes */${total}` : `bytes ${at}-${end - 1}/${total}` }, body: asking ? null : new Blob([bytes.subarray(at, end)]) })
            if (r.ok) saved = await r.json()
        } catch (e) { r = null }
        if (signal?.aborted) await (saved && isFileId(saved.id) ? undo(saved.id, name) : dropUpload(session, total, name, last))
        if (saved) {
            if (!isFileId(saved.id)) fail('refused', 'Google saved the file but did not say where. Look for "' + name + '" in your Drive.')
            if (saved.sha256Checksum) {                       // a browser can repeat a piece by itself after a lost connection, so check the whole
                const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('')
                if (sum !== saved.sha256Checksum) { await remove(saved.id).catch(() => {}); fail('damaged', 'The file was damaged on its way to your Drive, so we did not share it. Send it again.') }
            }
            if (signal?.aborted) await undo(saved.id, name)
            onProgress(total, total)
            return { fileId: saved.id, name }
        }
        if (r && r.status === 308) {                          // "go on": Range says what Google has; no Range means nothing yet
            const has = /(\d+)$/.exec(r.headers.get('Range') || ''), next = has ? Math.min(Number(has[1]) + 1, total) : 0
            if (next > at) failures = 0; else if (!asking) failures++
            at = next; asking = false
            onProgress(at, total)
        } else if (!r || r.status >= 500 || r.status === 429) {
            failures++; asking = true
            onProgress(at, total, true)
            if (failures < TRIES) await pause(Math.min(500 * 2 ** (failures - 1), 15000), signal)
        } else if (r.status === 404 || r.status === 410) fail('refused', 'Google dropped this upload before it was finished. Send the file again.')
        else throw await refusal(r, true)
        if (failures >= TRIES) fail('offline', 'The connection was lost, and it did not come back in time. The file was not sent. Try again.')
    }
}

const STOPPED = 'Stopped. Nothing was saved in your Drive.'
/** Stopped in the middle. When the end of the file was on its way, Google may have all of it, and then the file is there: so it is asked, and what is there goes. */
async function dropUpload(session, total, name, last) {
    const ask = (method, more) => fetch(session, { method, credentials: 'omit', signal: AbortSignal.timeout(8000), ...more })
    if (!last) { ask('DELETE').catch(() => {}); fail('stopped', STOPPED) }
    let id = null
    try { const r = await ask('PUT', { headers: { 'Content-Range': `bytes */${total}` } }); if (r.ok) id = (await r.json()).id; else await ask('DELETE').catch(() => {}) }
    catch { fail('stopped', `Stopped, but Google could not be reached any more. Look for "${name}" in your Drive, and delete it if it is there. Nobody has a link to it.`) }
    if (isFileId(id)) await undo(id, name)
    fail('stopped', STOPPED)
}
/** Stopped when the file was in the Drive already. It was made a moment ago and nobody has it, so it goes for good, and not only into the bin. It always throws, and says what is left. */
export async function undo(fileId, name) {
    const { gone, binned } = await call(file(fileId), { method: 'DELETE' }).then(() => ({ gone: true }), e => e.why === 'gone' ? { gone: true } : remove(fileId).catch(() => ({})))
    fail('stopped', gone ? STOPPED : binned ? 'Stopped. The encrypted file is in the bin of your Drive, because Google did not let us delete it.' : `Stopped, but we could not remove the encrypted file. It is in your Drive, as "${name}". Delete it there. Nobody has a link to it.`)
}

/** Wait, but not past the moment when the connection is back or the person stops. */
const pause = (ms, signal) => new Promise(ok => {
    const done = () => { clearTimeout(t); removeEventListener('online', done); if (signal) signal.removeEventListener('abort', done); ok() }
    const t = setTimeout(done, ms)
    addEventListener('online', done); if (signal) signal.addEventListener('abort', done)
})

/** Anyone who has the link may fetch the locked file. It cannot be found by searching. */
export async function share(fileId, wait) {
    const all = `${file(fileId)}/permissions?fields=`, done = async () => { const r = await call(all + 'permissions(id,type)').catch(() => null); return r && ((await r.json()).permissions || []).some(p => p.type === 'anyone') && new Response('{}') }
    try { await call(all + 'id', { ...asJson('POST', { type: 'anyone', role: 'reader', allowFileDiscovery: false }), again: { wait, done } }) }
    catch (e) {
        if (e.why !== 'refused') throw e
        fail('not-shared', 'Google did not let this file be shared by link. With a work or school account, the organisation can switch this off. A personal account may work.')
    }
}

/** A large file says where its preview is (preview.mjs, #840). It stands in the open part of its properties, because whoever opens it has no sign-in: an address, and nothing else. */
export const pointToPreview = (fileId, previewId) => call(`${file(fileId)}?fields=id`, asJson('PATCH', { properties: { preview: previewId } }))

/** Take back: first stop the sharing, because a shared file in the bin can still be fetched, then put it in the bin. */
export async function remove(fileId) {
    let permissions
    try { permissions = (await (await call(`${file(fileId)}/permissions?fields=permissions(id,type)`)).json()).permissions || [] }
    catch (e) { if (e.why === 'gone') return { gone: true }; throw e }      // the person removed it in Drive already
    for (const p of permissions) if (p.type === 'anyone') await call(`${file(fileId)}/permissions/${encodeURIComponent(p.id)}`, { method: 'DELETE' })
    try { await call(`${file(fileId)}?fields=id`, asJson('PATCH', { trashed: true })); return { binned: true } }
    catch (e) { return { binned: false } }                    // the link is dead already, which is what matters
}

// --- the other person's side: no account, no token --------------------------------------------------------------------

/** Is a shared file still there, how large is it, and where is its preview? { size, preview }: preview is null when there is none, or when Google does not say. The same public key, and no token or cookie. */
export async function about(fileId) {
    let r; try { r = await fetch(`${file(fileId)}?fields=size,properties&key=${encodeURIComponent(GOOGLE.apiKey)}`, { credentials: 'omit', cache: 'no-store' }) } catch (e) { fail('offline', OFFLINE) }
    if (!r.ok) throw await refusal(r)
    const f = await r.json(), p = f.properties?.preview; return { size: Number(f.size) || 0, preview: isFileId(p) ? p : null }
}
const HALTED = 'Stopped. Nothing of it was kept.'
/** The locked bytes of a shared file. Only this site's public key goes with the request, never a token or a cookie. */
export async function get(fileId, { onProgress = () => {}, wait, signal, most = MAX_BYTES + ROOM } = {}) {
    if (!configured()) fail('off', 'This link leads to a file in somebody\'s Google Drive. Send cannot open those yet.')
    let r
    try { r = await twice(() => fetch(`${file(fileId)}?alt=media&key=${encodeURIComponent(GOOGLE.apiKey)}`, { credentials: 'omit', cache: 'no-store', signal }), { wait }) } catch (e) { if (signal?.aborted) fail('stopped', HALTED); fail('offline', OFFLINE) }
    if (!r.ok) throw await refusal(r)
    if (/^text\/html/.test(r.headers.get('Content-Type') || '')) fail('marked', 'Google sent a warning page in place of the file. Ask the sender to send it another way.')
    const parts = [], reader = r.body.getReader()
    let n = 0
    try {
        for (let p; !(p = await reader.read()).done;) {
            parts.push(p.value); n += p.value.length
            if (n > most) { reader.cancel(); fail('large', 'This file is over 100 MB, which is more than this page opens.') }
            onProgress(n)
        }
    } catch (e) { if (e instanceof GoogleError) throw e; if (signal?.aborted) fail('stopped', HALTED); fail('offline', 'The connection was lost before the whole file arrived. Try again.') }
    const out = new Uint8Array(n)
    let at = 0
    for (const p of parts) { out.set(p, at); at += p.length }
    return out
}
