/* settings.js: the access key first, because most people come for that. Then which SG/Send server this browser talks to, and which copy of the API the
 * pages load. All of it stays in this browser. */
import { loadApi, settings, setEndpoint, setToken, canBeKey, keyWorks, freeKey, ENDPOINTS, PINNED, API_BASE_KEY } from './api.js'
import { $, h, button, status, failed, sure } from './ui.js'
import { tail } from './access-take.js'
import { look, isPicture, about, ask } from './picture.js'
import { takeNote } from '../secret/pass-on.mjs'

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
if (cfg.token) el.token.value = cfg.token          // and what somebody pasted before this code came stays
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
    const typed = el.token.value.trim(), token = typed || (endpoint === cfg.endpoint ? cfg.token : '')          // "Remove it" takes a key away, and an empty field does not
    if (!low && !typed && cfg.token) { status(at, 'Paste your access key first.', 'error'); el.token.focus(); return }
    if (token && !canBeKey(token)) { status(at, 'This access key has a letter, a space or a sign that cannot be right. A key has only letters from a to z, large or small, digits, - and _. Copy the whole key again. Nothing was saved.', 'error'); if (!low) el.token.focus(); return }
    setEndpoint(endpoint)
    setToken(send, endpoint, token)
    try { if (wanted) localStorage.setItem(API_BASE_KEY, wanted); else localStorage.removeItem(API_BASE_KEY) } catch (err) { /* none */ }
    location.hash = 'check'; location.reload()        // the page starts again, because its policy names the one server that it may talk to
})
for (const b of el.form.querySelectorAll('[type=submit]')) b.disabled = false       // off in the page: a press before this code is here would do nothing, and say nothing
// Only after a press: that loads the page again. Somebody's link to #check asks the server nothing.
if (location.hash === '#check') { history.replaceState(null, '', location.pathname); if (performance.getEntriesByType('navigation')[0]?.type === 'reload') check(cfg.endpoint) }

/** What one has, first and in one look (Issues__Send #838): a key, which one, for which server. The field comes only for another one. */
function have() {
    const key = settings(send).token; $('#access-now').classList.toggle('hidden', !key); $('#token-part').classList.toggle('hidden', !!key)
    if (key) $('#access-which').replaceChildren('It ends in ', h('strong', { class: 'mono', translate: 'no' }, tail(key)), ', and it goes only to ', h('strong', { translate: 'no' }, new URL(cfg.endpoint).host), '.')
}
have()
$('#access-check').addEventListener('click', () => check(cfg.endpoint, ''))
$('#access-other').addEventListener('click', () => { $('#token-part').classList.remove('hidden'); $('#access-now').classList.add('hidden'); el.token.value = ''; status(el.prog, ''); el.token.focus() })
$('#access-remove').addEventListener('click', () => { if (!sure('Remove this access key from this browser?\nIf you have no copy of it, you need a new one.')) return; setToken(send, cfg.endpoint, ''); cfg.token = el.token.value = ''; have(); status(el.prog, 'The access key is not in this browser any more.'); el.token.focus() })

async function check(endpoint, saved = 'Saved. ') {
    const host = new URL(endpoint).host, api = new send.SendTransfers({ endpoint, accessToken: cfg.token })
    status(el.prog, 'Checking the server…')
    el.prog.scrollIntoView({ block: 'nearest' })
    try {
        await api.health()
        if (!cfg.token) return status(el.prog, `Saved. ${host} answers. You have no access key: ${freeKey(cfg) ? 'you can open links, and send a free file while there are some' : 'you can open links, but not send files'}.`, 'ok')
        if (await keyWorks(api)) return status(el.prog, saved ? `Saved. ${host} answers, and this access key works.` : `${host} answers, and this access key works.`, 'ok')
        failed(el.prog, { code: 'EAUTH' }, saved ? `Saved, but ${host} does not accept this access key. Copy the whole key again. If it is right, it can have ended.` : `${host} does not accept this access key. Copy the whole key again. If it is right, it can have ended.`)
    } catch (err) { failed(el.prog, err, cfg.token ? !saved ? `We could not ask ${host} about this access key, so we do not know if it works. Try again later.` : `Saved, but we could not ask ${host} about this access key, so we do not know if it works. Try again later.` : `Saved, but ${host} did not answer. Try again later.`) }
}

// ---------- an access key as a picture (issue 343): chosen, dropped anywhere or pasted here, or passed on by /secret/ ----------
const access = $('#access'), chosen = $('#access-file')
let latest = 0
const take = async sealed => { const mine = ++latest; (await import('./access-take.js')).takeAccess({ send, box: access, sealed, current: () => mine === latest, kept: () => { cfg.token = settings(send).token; if ((el.sel.value === 'custom' ? el.custom.value.trim() : el.sel.value) === cfg.endpoint) el.token.value = cfg.token; have() } }).catch(e => failed(el.prog, e)) }
async function picture(files) {
    const mine = ++latest, tell = text => { if (mine === latest) status(el.prog, text, 'error') }
    access.classList.add('hidden'); access.replaceChildren(); chosen.value = ''
    if (files.length > 1) return tell('That was more than one file. Choose the one picture that was sent to you.')
    if (!isPicture(files[0])) return tell('That is not a picture. An access key comes as a picture, or as text to paste.')
    status(el.prog, 'Reading the picture, in this browser…'); await new Promise(ok => setTimeout(ok, 30))
    const found = await look(files[0]); if (mine !== latest) return
    if (!found.ours) return tell(`${found.text} Is it the right one? Open it large in your chat, save it, and choose the saved one.`)
    status(el.prog, '')
    if (found.kind === 'access-key') return take(found.sealed)
    const [text, go] = about(found); access.classList.remove('hidden'); ask(access, text, [go])
}
$('#access-choose').append(button('Choose its picture', () => chosen.click(), 'secondary', { id: 'access-button' }))
chosen.addEventListener('change', () => { if (chosen.files.length) picture([...chosen.files]) })
const withFiles = data => [...data?.types ?? []].includes('Files')
document.addEventListener('dragover', e => { if (withFiles(e.dataTransfer)) e.preventDefault() })
document.addEventListener('drop', e => { if (withFiles(e.dataTransfer)) { e.preventDefault(); if (e.dataTransfer.files.length) picture([...e.dataTransfer.files]) } })
document.addEventListener('paste', e => { const files = [...e.clipboardData?.files ?? []]; if (files.length) { e.preventDefault(); picture(files) } })
const note = takeNote(['access-key']); if (note) take(send.secret.fromText(note.sealed))
