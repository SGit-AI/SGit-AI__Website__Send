/* api.js: the one place this site loads the API from, and the settings every app page shares.
 *
 * The release is pinned in tools/api.json; the gate checks that PINNED below is that file's entry. The browser checks
 * every file of it against its hash, where it can (the import map that tools/sitekit.py writes). A developer can point one
 * browser at another copy with localStorage['send.sgit.ai.api-base']: assets/policy.js says which addresses it accepts. It
 * never changes what other readers get. The endpoint (the SG/Send server) and the access token live in the keyring,
 * in this browser only. The free access key of the site is not a setting: only send.js has it, see freeKey below.
 */
import { FREE } from './free.js'

export const PINNED   = 'https://api.send.sgit.ai/v0.1.3/send/send-api.js'
export const API_BASE_KEY = 'send.sgit.ai.api-base'
export const ENDPOINTS = [
    { id: 'prod',  label: 'send.sgraph.ai (the hosted service)', endpoint: 'https://send.sgraph.ai' },
    { id: 'dev',   label: 'dev.send.sgraph.ai (development)',   endpoint: 'https://dev.send.sgraph.ai' },
    { id: 'local', label: 'a server on this machine',           endpoint: 'http://localhost:8787' },
]
export const DEFAULT_ENDPOINT = ENDPOINTS[0].endpoint

let api = null, account          // #507: accounts.mjs only for an account; undefined until loadApi()
const pointed = () => { try { return sessionStorage['send.sgit.ai.acct.tab'] || localStorage['send.sgit.ai.acct.here'] } catch {} }
export const ringOf = send => new send.Keyring(accountNow() ? { storage: account.storage } : {})
export const accountNow = () => { if (account === undefined && pointed()) throw Error('first loadApi()'); return account }
export async function loadApi() {
    if (api) return api
    const { base, refused } = globalThis.SEND_CODE || {}                       // from assets/policy.js, which runs before everything else
    const url = base ? base + '/send/send-api.js' : PINNED
    if (base || refused) banner(base)
    try { api = await import(url) } catch (e) {
        stop(`The code that this page runs did not load from ${new URL(url).host}. Load the page again. If that does not help, the file there is missing, or it is not the one that we released, and then your browser is right to refuse it.`)
        throw e
    }
    try { account = pointed() ? (await import('./accounts.mjs')).current() : null } catch (e) { api = null; stop('Your account did not load. Load the page again.'); throw e }
    return api
}

export function settings(send) {
    const ring = ringOf(send)
    const tokens = ring.list({ kind: send.KEYRING_KINDS.ACCESS_TOKEN })
    let endpoint = DEFAULT_ENDPOINT
    try { endpoint = localStorage.getItem('send.sgit.ai.endpoint') || DEFAULT_ENDPOINT } catch (e) { /* none */ }
    const token = tokens.find(t => t.endpoint === endpoint) || null
    return { ring, endpoint, token: token ? token.value : '', tokenEntry: token }
}

/** What the site gives somebody who has no access key of their own, for one small file on /send/: { key, megabytes, days }, or null. Their own
 *  key always comes first, and the free one belongs to our own server only. It is not in settings(), so a vault or another page never gets it, and
 *  it goes in the header of a sending and nowhere else: not in the keyring, a link or a message. Everybody can read it in the code: that is known. */
export const freeKey = cfg => FREE && !cfg.token && cfg.endpoint === DEFAULT_ENDPOINT ? FREE : null

/** Does the server accept the access key of this api? It is asked to finish a sending that does not exist. It looks at the key first, which goes in the header as always, and then
 *  says that there is no such thing. So nothing is made, and no use of the key is counted. The server has an address of its own for this question, check-token, but the key would be in it,
 *  and an access key never goes in an address. */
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
