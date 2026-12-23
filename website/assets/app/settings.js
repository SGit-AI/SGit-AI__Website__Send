/* settings.js: the access key first, because most people come for that. Then which SG/Send server this browser talks to, and which copy of the API the
 * pages load. All of it stays in this browser. */
import { loadApi, settings, setEndpoint, setToken, ENDPOINTS, PINNED, API_BASE_KEY } from './api.js'
import { $, h, status } from './ui.js'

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
    setEndpoint(endpoint)
    setToken(send, endpoint, el.token.value.trim())
    try { if (wanted) localStorage.setItem(API_BASE_KEY, wanted); else localStorage.removeItem(API_BASE_KEY) } catch (err) { /* none */ }
    location.hash = 'check'; location.reload()        // the page starts again, because its policy names the one server that it may talk to
})
if (location.hash === '#check') { history.replaceState(null, '', location.pathname); check(cfg.endpoint) }

async function check(endpoint) {
    status(el.prog, 'Checking the server…')
    el.prog.scrollIntoView({ block: 'nearest' })
    try {
        const health = await new send.SendTransfers({ endpoint }).health()
        status(el.prog, `Saved. ${new URL(endpoint).host} answers: ${health.status || 'ok'}${health.version ? ', version ' + health.version : ''}. ${cfg.token ? 'The access key is kept in your keys and sent only to this host, in a header.' : 'No access key: you can open links but not send files.'}`, 'ok')
    } catch (err) { status(el.prog, `Saved, but ${new URL(endpoint).host} did not answer /api/health: ${err.message}`, 'error') }
}
