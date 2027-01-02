/* app/google.js, with its comments: website/assets/app/google.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { GOOGLE, openGoogle, SCOPE, PATIENCE } from './google-config.js'
export { SCOPE }

export const MAX_BYTES = 100 * 1024 * 1024
const ROOM     = 1024 * 1024
const CHUNK    = 8 * 256 * 1024
const TRIES    = 8
const FILE_ID  = /^[A-Za-z0-9_-]{20,80}$/

export class GoogleError extends Error { constructor(why, message) { super(message); this.name = 'GoogleError'; this.why = why } }
export const fail = (why, message) => { throw new GoogleError(why, message) }

export const configured = () => !!(GOOGLE.clientId && GOOGLE.apiKey)

const TRY = 'send.sgit.ai.try-drive'
let here = false
try { if (location.pathname === '/send/' && location.hash === '#try-drive') { sessionStorage.setItem(TRY, 'yes'); history.replaceState(null, '', location.pathname) } here = sessionStorage.getItem(TRY) === 'yes' } catch (e) { /* no storage: then not here */ }
export const canSend = () => configured() && !document.documentElement.dataset.inside && (GOOGLE.everybody || here)
export const isFileId   = id => FILE_ID.test(String(id || ''))


export const googleLink = ({ openUrl, fileId, key = null }) => `${openUrl}#g.${fileId}${key ? '/' + key : ''}`

export function parseGoogleLink(input) {
    let h = String(input || '').replace(/^[^#]*#/, '')
    try { h = decodeURIComponent(h) } catch (e) { /* keep as is */ }
    h = h.trim().split('|')[0]
    if (!h.startsWith('g.')) return null
    const [, id, , key] = /^g\.([^/]*)(\/([\s\S]*))?$/.exec(h)
    return { fileId: isFileId(id) ? id : null, key: key || null }
}


let token = null, ends = 0, agreed = false, waiting = null, kept = null, store = null
const keeper = async () => {
    if (!store) { const k = await import('./google-keep.mjs'); if (!store) { store = k; k.onChange(async what => { if (what === 'in') await take(); else if (kept) forget(); tellAll() }) } }
    return store
}
const SIGNED = 'send.sgit.ai.google.signed'
const mayKeep = !!document.querySelector('script[data-connect*="https://www.googleapis.com"], meta[http-equiv][content*="https://www.googleapis.com"]')
const anyKept = () => { try { return mayKeep && [localStorage, sessionStorage].some(s => Object.keys(s).some(k => k.endsWith(SIGNED))) } catch { return false } }
const forget = () => { token = null; ends = 0; agreed = false; me = null; kept = null }
function live() {
    if (token && kept && store?.there() === false) forget()
    if (token && Date.now() >= ends - 30000) { if (kept) store.drop(kept); forget() }
    return token
}
export const isSignedIn = () => !!live()
export const until = () => live() && new Date(ends)

async function take() { const k = await (await keeper()).load(); if (k && !live() && k.ends - 30000 > Date.now()) { ({ token, ends } = k); agreed = false; kept = k.id; me = null } }
export const ready = configured() && anyKept() ? take().catch(() => {}) : Promise.resolve()
const changed = new Set(), tellAll = () => { for (const f of changed) f() }
export const onChange = f => { changed.add(f) }
if (configured() && mayKeep) addEventListener('storage', e => { if (e.newValue && e.key?.endsWith(SIGNED) && !live()) take().then(tellAll, () => {}) })

export function signIn({ onClosed = () => {}, another = false, ahead = null, keep: keeps = true } = {}) {
    if (!configured()) return Promise.reject(new GoogleError('off', 'Google Drive is not switched on here yet.'))
    if (waiting) waiting(new GoogleError('again', 'A newer sign-in took over.'))
    const { state, win } = ahead ? { state: ahead, win: null } : openGoogle({ another })
    if (!win && !ahead) return Promise.reject(new GoogleError('blocked', 'Your browser blocked the Google window. Allow pop-up windows for this site, then sign in again.'))
    return new Promise((resolve, reject) => {
        const channel = new BroadcastChannel('send.sgit.ai.google.' + state)
        const look = setInterval(() => { if (win?.closed) { clearInterval(look); onClosed() } }, 700)
        const late = setTimeout(() => end(new GoogleError('late', 'Google did not answer in time. Sign in again.')), PATIENCE)
        const end = err => { clearInterval(look); clearTimeout(late); channel.close(); waiting = null; if (err) return reject(err); const mine = token; (mayKeep && keeps ? keeper().then(k => k.save({ token, ends })) : Promise.resolve(null)).catch(() => null).then(id => { if (token === mine) kept = id; else if (id) store.drop(id); resolve() }) }
        waiting = end
        channel.onmessage = e => {
            const m = e.data || {}
            if (m.from !== 'google' || m.state !== state) return
            channel.postMessage({ from: 'send', state })
            try { keep(m); end() } catch (err) { end(err) }
        }
    })
}

export async function keepSignIn() { const mine = live(); if (!mine || !mayKeep) return; const id = await (await keeper()).save({ token, ends }).catch(() => null); if (token === mine) kept = id; else if (id) store.drop(id) }

export async function along(first) {
    const mine = agreed && live(), was = kept; if (mine) kept = null
    let a = null; try { a = await first.keep() } catch (e) { if (mine && token === mine) kept = was; throw e }
    if (mine && token === mine) { if (a && a.id === first.made) await keepSignIn(); else if (a) forget(); else kept = was }
    return a
}

function keep(m) {
    if (m.error === 'access_denied') fail('denied', 'You did not agree in the Google window, so nothing was sent. You can sign in again.')
    const got = String(m.scope || '').split(/\s+/).filter(Boolean)
    if (!m.error && got.some(s => s !== SCOPE)) fail('wide', 'Google gave more access than we asked for. We did not use it, and nothing was sent. You can remove it at myaccount.google.com/permissions.')
    if (m.error || !m.token) fail('refused', `Google did not sign you in${/^[a-z_]{1,40}$/.test(m.error || '') ? ` (${m.error})` : ''}. Try again.`)
    if (!got.length) fail('narrow', 'Google did not give the permission to save a file, so Send cannot use your Drive. Sign in again, and agree to it.')
    token = m.token; agreed = true; me = null; kept = null
    ends = Date.now() + Math.min(Number(m.expires) || 3600, 3600) * 1000
}

const revoke = t => fetch(GOOGLE.revoke, { method: 'POST', credentials: 'omit', body: new URLSearchParams({ token: t }) }).then(r => r.ok, () => false)

export function signOut() { forget(); if (store) store.drop(); else if (anyKept()) keeper().then(k => k.drop()) }
export async function removeSend() { const t = token; signOut(); return t ? revoke(t) : false }


const OFFLINE = 'Google could not be reached. Check your connection and try again.'

const help = () => import('./google-help.js').catch(() => fail('offline', OFFLINE))
async function refusal(r, mine = false) { if (mine && r.status === 401) { if (kept) store.drop(kept); forget() } return new GoogleError(...await (await help()).refusal(r)) }
const twice = async (ask, how) => { const r = await ask(); return how && r.status > 499 ? (await help()).again(r, ask, how) : r }

export async function call(url, { headers = {}, again, ...init } = {}) {
    await ready
    const t = live()
    if (!t) fail('signed-out', 'Your sign-in with Google has ended. Sign in again.')
    let r
    try { r = await twice(() => fetch(url, { ...init, credentials: 'omit', headers: { ...headers, Authorization: 'Bearer ' + t } }), again) }
    catch (e) { if (e.why) throw e; fail(e.name === 'AbortError' ? 'stopped' : 'offline', e.name === 'AbortError' ? STOPPED : OFFLINE) }
    if (!r.ok) throw await refusal(r, true)
    return r
}
export const asJson = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
export const file = id => { if (!isFileId(id)) fail('id', 'That is not the id of a file in Google Drive.'); return `${GOOGLE.drive}/files/${id}` }


let me = null
const PHOTO = /^https:\/\/lh3\.googleusercontent\.com\/[\w\-\/=.~]{1,1000}$/
export function whoAmI() {
    if (me) return me
    const mine = me = call(`${GOOGLE.drive}/about?fields=${encodeURIComponent('user(displayName,emailAddress,photoLink)')}`).then(r => r.json()).then(({ user: u = {} }) =>
        ({ name: String(u.displayName || '').slice(0, 80), email: String(u.emailAddress || '').slice(0, 120), photo: PHOTO.test(u.photoLink || '') ? u.photoLink : '' }))
    mine.catch(() => { if (me === mine) me = null })
    return mine
}
export async function photoOf(address) {
    if (!PHOTO.test(address || '')) return null
    try { const r = await fetch(address, { credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors' }); return r.ok ? await createImageBitmap(await r.blob()) : null } catch { return null }
}

export const driveName = (now = new Date()) => `Send, encrypted file, ${now.toISOString().slice(0, 10)}`

const MARK = { kind: 'send-file', v: '1' }, PREVIEW = { kind: 'send-preview', v: '1' }

export async function put(bytes, { onProgress = () => {}, signal, preview = false, as = null } = {}) {
    const total = bytes.length
    if (total > MAX_BYTES + ROOM) fail('large', 'This way takes files of up to 100 MB for now.')
    const name = preview ? driveName().replace('encrypted file', 'encrypted preview') : driveName(), { wire } = await import('./wire.js')
    const start = await call(`${GOOGLE.upload}/files?uploadType=resumable&fields=id,sha256Checksum`, { ...asJson('POST', { ...as && { id: as.id }, name, mimeType: 'application/octet-stream', appProperties: as ? as.mark : preview ? PREVIEW : MARK }), signal, again: { signal, wait: () => onProgress(0, total, 'google') } })
    const session = start.headers.get('Location') || ''
    if (!session.startsWith(new URL(GOOGLE.upload).origin + '/')) fail('refused', 'Google did not say where to send the file. Try again.')
    let at = 0, asking = false, failures = 0, last = false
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
            if (saved.sha256Checksum) {
                const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('')
                if (sum !== saved.sha256Checksum) { await remove(saved.id).catch(() => {}); fail('damaged', 'The file was damaged on its way to your Drive, so we did not share it. Send it again.') }
            }
            if (signal?.aborted) await undo(saved.id, name)
            onProgress(total, total)
            return { fileId: saved.id, name }
        }
        if (r && r.status === 308) {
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
async function dropUpload(session, total, name, last) {
    const ask = (method, more) => fetch(session, { method, credentials: 'omit', signal: AbortSignal.timeout(8000), ...more })
    if (!last) { ask('DELETE').catch(() => {}); fail('stopped', STOPPED) }
    let id = null
    try { const r = await ask('PUT', { headers: { 'Content-Range': `bytes */${total}` } }); if (r.ok) id = (await r.json()).id; else await ask('DELETE').catch(() => {}) }
    catch { fail('stopped', `Stopped, but Google could not be reached any more. Look for "${name}" in your Drive, and delete it if it is there. Nobody has a link to it.`) }
    if (isFileId(id)) await undo(id, name)
    fail('stopped', STOPPED)
}
export async function undo(fileId, name) {
    const { gone, binned } = await call(file(fileId), { method: 'DELETE' }).then(() => ({ gone: true }), e => e.why === 'gone' ? { gone: true } : remove(fileId).catch(() => ({})))
    fail('stopped', gone ? STOPPED : binned ? 'Stopped. The encrypted file is in the bin of your Drive, because Google did not let us delete it.' : `Stopped, but we could not remove the encrypted file. It is in your Drive, as "${name}". Delete it there. Nobody has a link to it.`)
}

const pause = (ms, signal) => new Promise(ok => {
    const done = () => { clearTimeout(t); removeEventListener('online', done); if (signal) signal.removeEventListener('abort', done); ok() }
    const t = setTimeout(done, ms)
    addEventListener('online', done); if (signal) signal.addEventListener('abort', done)
})

export async function share(fileId, wait) {
    const all = `${file(fileId)}/permissions?fields=`, done = async () => { const r = await call(all + 'permissions(id,type)').catch(() => null); return r && ((await r.json()).permissions || []).some(p => p.type === 'anyone') && new Response('{}') }
    try { await call(all + 'id', { ...asJson('POST', { type: 'anyone', role: 'reader', allowFileDiscovery: false }), again: { wait, done } }) }
    catch (e) {
        if (e.why !== 'refused') throw e
        fail('not-shared', 'Google did not let this file be shared by link. With a work or school account, the organisation can switch this off. A personal account may work.')
    }
}

export const pointToPreview = (fileId, previewId) => call(`${file(fileId)}?fields=id`, asJson('PATCH', { properties: { preview: previewId } }))

export async function remove(fileId) {
    let permissions
    try { permissions = (await (await call(`${file(fileId)}/permissions?fields=permissions(id,type)`)).json()).permissions || [] }
    catch (e) { if (e.why === 'gone') return { gone: true }; throw e }
    for (const p of permissions) if (p.type === 'anyone') await call(`${file(fileId)}/permissions/${encodeURIComponent(p.id)}`, { method: 'DELETE' })
    try { await call(`${file(fileId)}?fields=id`, asJson('PATCH', { trashed: true })); return { binned: true } }
    catch (e) { return { binned: false } }
}


export async function about(fileId) {
    let r; try { r = await fetch(`${file(fileId)}?fields=size,properties&key=${encodeURIComponent(GOOGLE.apiKey)}`, { credentials: 'omit', cache: 'no-store' }) } catch (e) { fail('offline', OFFLINE) }
    if (!r.ok) throw await refusal(r)
    const f = await r.json(), p = f.properties?.preview; return { size: Number(f.size) || 0, preview: isFileId(p) ? p : null }
}
const HALTED = 'Stopped. Nothing of it was kept.'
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
