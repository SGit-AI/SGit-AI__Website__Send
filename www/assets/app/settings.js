/* settings.js: the access key first, because most people come for that. Then which SG/Send server this browser talks to, and which copy of the API the
 * pages load. All of it stays in this browser. */
import { loadApi, settings, setEndpoint, setToken, canBeKey, ENDPOINTS, PINNED, API_BASE_KEY } from './api.js'
import { $, h, status, failed } from './ui.js'

const HERE = ['127.0.0.1', 'localhost'], local = address => { try { return HERE.includes(new URL(address).hostname) } catch (e) { return false } }

const send = await loadApi()
const cfg = settings(send)
const el = { sel: $('#endpoint'), custom: $('#custom'), token: $('#token'), prog: $('#progress'), form: $('#settings-form'), apiBase: $('#api-base') }
const offered = ENDPOINTS.filter(e => local(location.href) || !local(e.endpoint))         // the live pages may not talk to a server on this machine
el.sel.replaceChildren(...offered.map(e => h('option', { value: e.endpoint }, e.label)), h('option', { value: 'custom' }, 'another host'))
const known = offered.some(e => e.endpoint === cfg.endpoint)
el.sel.value = known ? cfg.endpoint : 'custom'
el.custom.value = known ? '' : cfg.endpoint
el.custom.parentElement.classList.toggle('hidden', known)
el.token.value = cfg.token
$('#pinned').textContent = PINNED
$('#loaded').textContent = send.VERSION
try { el.apiBase.value = localStorage.getItem(API_BASE_KEY) || '' } catch (e) { /* none */ }
el.sel.addEventListener('change', () => { el.custom.parentElement.classList.toggle('hidden', el.sel.value !== 'custom'); el.token.value = (new send.Keyring().list({ kind: send.KEYRING_KINDS.ACCESS_TOKEN }).find(t => t.endpoint === el.sel.value) || {}).value || '' })

const forHost = () => { let host; try { host = new URL(el.sel.value === 'custom' ? el.custom.value.trim() : el.sel.value).host } catch (e) { /* not typed yet */ } $('#token-host').textContent = host || 'that you name below' }
forHost(); el.sel.addEventListener('change', forHost); el.custom.addEventListener('input', forHost)

const code = globalThis.SEND_CODE
el.form.addEventListener('submit', e => {
    e.preventDefault()
    // What is wrong is said beside the button that was pressed, or in the part where the person types.
    const part = $('#server-part'), low = part.contains(e.submitter) || part.contains(document.activeElement), at = low ? $('#server-progress') : el.prog
    status(el.prog, ''); status($('#server-progress'), '')
    const endpoint = (el.sel.value === 'custom' ? el.custom.value.trim() : el.sel.value).replace(/\/+$/, ''), wanted = el.apiBase.value.trim()
    let address
    try { address = new URL(endpoint) } catch (err) { status(at, 'That is not the address of a server. Nothing was saved.', 'error'); return }
    if (address.protocol !== 'https:' && !(address.protocol === 'http:' && local(endpoint) && local(location.href))) { status(at, 'The address of a server has to start with https://. Nothing was saved.', 'error'); return }
    if (wanted && !code?.accept(wanted)) { status(at, 'The live site runs only the released code. A copy on your own machine works when that machine serves this page too. Nothing was saved.', 'error'); if (low) el.apiBase.focus(); return }
    const token = el.token.value.trim()
    if (token && !canBeKey(token)) { status(at, 'This access key has a letter, a space or a sign that cannot be right. A key has only letters from a to z, large or small, digits, - and _. Copy the whole key again. Nothing was saved.', 'error'); if (!low) el.token.focus(); return }
    setEndpoint(endpoint)
    setToken(send, endpoint, token)
    try { if (wanted) localStorage.setItem(API_BASE_KEY, wanted); else localStorage.removeItem(API_BASE_KEY) } catch (err) { /* none */ }
    location.hash = 'check'; location.reload()        // the page starts again, because its policy names the one server that it may talk to
})
// Only after a press: that loads the page again. Somebody's link to #check asks the server nothing.
if (location.hash === '#check') { history.replaceState(null, '', location.pathname); if (performance.getEntriesByType('navigation')[0]?.type === 'reload') check(cfg.endpoint) }

async function check(endpoint) {
    const host = new URL(endpoint).host, api = new send.SendTransfers({ endpoint, accessToken: cfg.token })
    status(el.prog, 'Checking the server…')
    el.prog.scrollIntoView({ block: 'nearest' })
    try {
        await api.health()
        if (!cfg.token) return status(el.prog, `Saved. ${host} answers. You have no access key: you can open links, but not send files.`, 'ok')
        if (await keyWorks(api)) return status(el.prog, `Saved. ${host} answers, and this access key works. It is kept in your keys and sent only to this host, in a header.`, 'ok')
        failed(el.prog, { code: 'EAUTH' }, `Saved, but ${host} does not accept this access key. Copy the whole key again. If it is right, it can have ended.`)
    } catch (err) { failed(el.prog, err, cfg.token ? `Saved, but we could not ask ${host} about this access key, so we do not know if it works. Try again later.` : `Saved, but ${host} did not answer. Try again later.`) }
}

/** Does the server accept the access key? It is asked to finish a sending that does not exist. It looks at the key first, which goes in the header as always, and then
 *  says that there is no such thing. So nothing is made, and no use of the key is counted. The server has an address of its own for this question, check-token, but the key would be in it,
 *  and an access key never goes in an address. */
async function keyWorks(api) {
    try { await api.complete('access-key-check') } catch (e) {
        if (e.code === 'EAUTH') return false
        if (e.code === 'ENOTFOUND' && /transfer not found/i.test(e.detail)) return true
        throw e
    }
    throw new Error('an answer that we do not know')
}
