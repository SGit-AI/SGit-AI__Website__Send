/* api.js: where the site loads the API from, and the settings every app page shares. PINNED is the release of tools/api.json (the gate
 * checks it), and the browser checks each file against its hash (the import map of tools/sitekit.py). assets/policy.js says which other copy
 * a developer may load (send.sgit.ai.api-base). The endpoint and the access key live in this browser's keyring; the free key only in send.js. */
import { FREE } from './free.js'

export const PINNED   = '/api/v0.1.3/send/send-api.js'
export const API_BASE_KEY = 'send.sgit.ai.api-base'
export const ENDPOINTS = [
    { id: 'prod',  label: 'send.sgraph.ai (the hosted service)', endpoint: 'https://send.sgraph.ai' },
    { id: 'dev',   label: 'dev.send.sgraph.ai (development)',   endpoint: 'https://dev.send.sgraph.ai' },
    { id: 'local', label: 'a server on this machine',           endpoint: 'http://localhost:8787' },
]
export const DEFAULT_ENDPOINT = ENDPOINTS[0].endpoint

let loading = null, account          // #507: accounts.mjs only for an account; undefined until loadApi()
const pointed = () => { try { return sessionStorage['send.sgit.ai.acct.tab'] || sessionStorage['send.sgit.ai.acct.chosen'] || (!sessionStorage['send.sgit.ai.acct.out'] && localStorage['send.sgit.ai.acct.here']) } catch {} }          // the identity of this tab (#605), as accounts.mjs current()
/** The storage of the ring. When this browser has no room left, what was to be written stays in the memory of this page, so that a file that was just sent still gets its picture; no-room.js says so (#848).
 *  Once another tab writes the same list, that one is the true one again. */
let held = null
const noRoom = e => e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED'
const roomy = base => ({
    getItem(k) { const now = base.getItem(k); return held?.k === k && held.was === now ? held.v : now },
    setItem(k, v) { try { base.setItem(k, v); held = null } catch (e) { if (!noRoom(e)) throw e; held = { k, v, was: base.getItem(k) }; import('./no-room.js').then(m => m.tell()).catch(() => {}) } },
})
/** Is the list of this page only in its memory now? */
export const onlyHere = () => !!held
export const ringOf = send => { let own = null; try { own = accountNow() ? account.storage : localStorage } catch (e) { if (account === undefined) throw e }; return new send.Keyring(own ? { storage: roomy(own) } : {}) }
export const accountNow = () => { if (account === undefined && pointed()) throw Error('first loadApi()'); return account }
/** Once for the page, however many ask: nobody gets the API before the identity of this tab is known. After a fault the next one tries again. */
export const loadApi = () => loading ??= load().catch(e => { loading = null; throw e })
async function load() {
    let api
    const { base, refused } = globalThis.SEND_CODE || {}                       // from assets/policy.js, which runs before everything else
    const url = base ? base + '/send/send-api.js' : PINNED
    if (base || refused) banner(base)
    try { api = await import(url) } catch (e) {
        stop(`The code that this page runs did not load. Load the page again. If that does not help, the file there is missing, or it is not the one that we released, and then your browser is right to refuse it.`)
        throw e
    }
    try { account = pointed() ? (await import('./accounts.mjs')).current() : null } catch (e) { stop('Your persona did not load. Load the page again.'); throw e }
    if (!account) { let tabs = null; try { tabs = localStorage.getItem('send.sgit.ai.acct.tabs') } catch { /* no storage */ } if (tabs && tabs !== '{}') import('./accounts.mjs').then(A => A.sweep()).catch(() => {}) }          // what closed tabs left goes from a page outside any identity too; accounts.mjs loads only when there is something to sweep
    return api
}

/** After a persona was kept on this page (#843): the page asks again which persona it is in, so that what follows goes into it. */
export async function rebind() { account = pointed() ? (await import('./accounts.mjs')).current() : null }

export function settings(send) {
    const ring = ringOf(send)
    const tokens = ring.list({ kind: send.KEYRING_KINDS.ACCESS_TOKEN })
    let endpoint = DEFAULT_ENDPOINT
    try { endpoint = localStorage.getItem('send.sgit.ai.endpoint') || DEFAULT_ENDPOINT } catch (e) { /* none */ }
    const token = tokens.find(t => t.endpoint === endpoint) || null
    return { ring, endpoint, token: token ? token.value : '', tokenEntry: token }
}

/** The site's free key for somebody with no access key of their own, for one small file on /send/: { key, megabytes, days }, or null. Their
 *  own key first; ours only for our server; not in settings(), so no vault or other page gets it; only ever in the header of a sending. It is
 *  public in the code, on purpose. */
export const freeKey = cfg => FREE && !cfg.token && cfg.endpoint === DEFAULT_ENDPOINT ? FREE : null

/** Does the server accept this access key? It is asked to finish a sending that does not exist: it checks the key first, then says that
 *  there is none, so nothing is made or counted. Not check-token: that puts the key in an address, and an access key never goes in one. */
export async function keyWorks(api) {
    try { await api.complete('access-key-check') } catch (e) {
        if (e.code === 'EAUTH') return false
        if (e.code === 'ENOTFOUND' && /transfer not found/i.test(e.detail)) return true
        throw e
    }
    throw new Error('an answer that we do not know')
}

/** An access key goes in a header, and the API takes only these letters. Any other one was copied wrongly. */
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

/** Shown for as long as this browser is told to load the code from somewhere else. */
function stop(text) { const main = document.querySelector('main'); if (main) { const d = document.createElement('div'); d.className = 'sg-danger'; d.setAttribute('role', 'alert'); d.textContent = text; main.prepend(d) } }

function banner(base) {
    const d = document.createElement('div'), b = document.createElement('button')
    d.className = 'sg-warn'; d.id = 'api-base-banner'; d.setAttribute('role', 'status')
    d.append(base ? `For developers: this browser loads the code of Send from ${base}, and not the released one. ` : 'This browser was told to load the code of Send from an address that we do not accept. We ignored it and use the released code. ', b)
    b.type = 'button'; b.className = 'btn secondary'; b.textContent = base ? 'Use the released code' : 'Forget that address'
    b.addEventListener('click', () => { localStorage.removeItem(API_BASE_KEY); location.reload() })
    document.querySelector('main')?.prepend(d)
}
