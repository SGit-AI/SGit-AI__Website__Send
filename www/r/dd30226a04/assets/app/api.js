/* app/api.js, with its comments: website/assets/app/api.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { FREE } from './free.js'

export const PINNED   = '/api/v0.1.3/send/send-api.js'
export const API_BASE_KEY = 'send.sgit.ai.api-base'
export const ENDPOINTS = [
    { id: 'prod',  label: 'send.sgraph.ai (the hosted service)', endpoint: 'https://send.sgraph.ai' },
    { id: 'dev',   label: 'dev.send.sgraph.ai (development)',   endpoint: 'https://dev.send.sgraph.ai' },
    { id: 'local', label: 'a server on this machine',           endpoint: 'http://localhost:8787' },
]
export const DEFAULT_ENDPOINT = ENDPOINTS[0].endpoint

let loading = null, account
const pointed = () => { try { return sessionStorage['send.sgit.ai.acct.tab'] || sessionStorage['send.sgit.ai.acct.chosen'] || (!sessionStorage['send.sgit.ai.acct.out'] && localStorage['send.sgit.ai.acct.here']) } catch {} }
let held = null
const noRoom = e => e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED'
const roomy = base => ({
    getItem(k) { const now = base.getItem(k); return held?.k === k && held.was === now ? held.v : now },
    setItem(k, v) { try { base.setItem(k, v); held = null } catch (e) { if (!noRoom(e)) throw e; held = { k, v, was: base.getItem(k) }; import('./no-room.js').then(m => m.tell()).catch(() => {}) } },
})
export const onlyHere = () => !!held
export const ringOf = send => { let own = null; try { own = accountNow() ? account.storage : localStorage } catch (e) { if (account === undefined) throw e }; return new send.Keyring(own ? { storage: roomy(own) } : {}) }
export const accountNow = () => { if (account === undefined && pointed()) throw Error('first loadApi()'); return account }
export const loadApi = () => loading ??= load().catch(e => { loading = null; throw e })
async function load() {
    let api
    const { base, refused } = globalThis.SEND_CODE || {}
    const url = base ? base + '/send/send-api.js' : PINNED
    if (base || refused) banner(base)
    try { api = await import(url) } catch (e) {
        stop(`The code that this page runs did not load. Load the page again. If that does not help, the file there is missing, or it is not the one that we released, and then your browser is right to refuse it.`)
        throw e
    }
    try { account = pointed() ? (await import('./accounts.mjs')).current() : null } catch (e) { stop('Your persona did not load. Load the page again.'); throw e }
    if (!account) { let tabs = null; try { tabs = localStorage.getItem('send.sgit.ai.acct.tabs') } catch { /* no storage */ } if (tabs && tabs !== '{}') import('./accounts.mjs').then(A => A.sweep()).catch(() => {}) }
    return api
}

export async function rebind() { account = pointed() ? (await import('./accounts.mjs')).current() : null }

export function settings(send) {
    const ring = ringOf(send)
    const tokens = ring.list({ kind: send.KEYRING_KINDS.ACCESS_TOKEN })
    let endpoint = DEFAULT_ENDPOINT
    try { endpoint = localStorage.getItem('send.sgit.ai.endpoint') || DEFAULT_ENDPOINT } catch (e) { /* none */ }
    const token = tokens.find(t => t.endpoint === endpoint) || null
    return { ring, endpoint, token: token ? token.value : '', tokenEntry: token }
}

export const freeKey = cfg => FREE && !cfg.token && cfg.endpoint === DEFAULT_ENDPOINT ? FREE : null

export async function keyWorks(api) {
    try { await api.complete('access-key-check') } catch (e) {
        if (e.code === 'EAUTH') return false
        if (e.code === 'ENOTFOUND' && /transfer not found/i.test(e.detail)) return true
        throw e
    }
    throw new Error('an answer that we do not know')
}

export const canBeKey = value => /^[a-z0-9_-]+$/i.test(value)

export function setEndpoint(endpoint) {
    try { localStorage.setItem('send.sgit.ai.endpoint', endpoint) } catch (e) { /* none */ }
}

export function setToken(send, endpoint, value) {
    const ring = ringOf(send)
    for (const t of ring.list({ kind: send.KEYRING_KINDS.ACCESS_TOKEN })) if (t.endpoint === endpoint) ring.remove(t.id)
    if (value) ring.add({ kind: send.KEYRING_KINDS.ACCESS_TOKEN, label: new URL(endpoint).host, value, endpoint })
}

export function openUrl() {
    return location.origin + '/open/'
}

function stop(text) { const main = document.querySelector('main'); if (main) { const d = document.createElement('div'); d.className = 'sg-danger'; d.setAttribute('role', 'alert'); d.textContent = text; main.prepend(d) } }

function banner(base) {
    const d = document.createElement('div'), b = document.createElement('button')
    d.className = 'sg-warn'; d.id = 'api-base-banner'; d.setAttribute('role', 'status')
    d.append(base ? `For developers: this browser loads the code of Send from ${base}, and not the released one. ` : 'This browser was told to load the code of Send from an address that we do not accept. We ignored it and use the released code. ', b)
    b.type = 'button'; b.className = 'btn secondary'; b.textContent = base ? 'Use the released code' : 'Forget that address'
    b.addEventListener('click', () => { localStorage.removeItem(API_BASE_KEY); location.reload() })
    document.querySelector('main')?.prepend(d)
}
