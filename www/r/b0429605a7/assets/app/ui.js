/* app/ui.js, with its comments: website/assets/app/ui.js of github.com/SGit-AI/SGit-AI__Website__Send */
export const $  = (sel, root = document) => root.querySelector(sel)
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]

export function h(tag, set = {}, ...inside) {
    const el = document.createElement(tag)
    for (const [k, v] of Object.entries(set)) {
        if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
        else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v)
    }
    el.append(...inside.flat(2).filter(x => x !== false && x != null))
    return el
}

export function bytesLabel(n) {
    if (n < 1024) return `${n} B`
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
    return `${(n / 1024 / 1024).toFixed(2)} MB`
}

export function saveAs(bytes, filename, type = 'application/octet-stream') {
    const blob = new Blob([bytes], { type })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename || 'download'; document.body.appendChild(a); a.click(); a.remove()
    document.dispatchEvent(new CustomEvent('saved', { detail: { blob, name: a.download } }))
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function copy(text, button) {
    try { await navigator.clipboard.writeText(text); flash(button, 'Copied'); return true } catch { flash(button, 'Select and copy'); return false }
}

const flashing = new WeakMap()
export function flash(button, label) {
    if (!button) return
    const was = flashing.get(button), old = was ? was.old : button.textContent
    clearTimeout(was?.timer); button.textContent = label
    flashing.set(button, { old, timer: setTimeout(() => { button.textContent = old; flashing.delete(button) }, 1400) })
}

export function status(el, text, kind = '') {
    if (!el) return
    el.textContent = text
    el.className = 'progress ' + kind
}

const WORDED = new Set(['EDAMAGED', 'EVERSION', 'ETYPE', 'ESERVER', 'EENDED', 'EPERSON', 'EPASSPHRASE', 'EOPEN', 'ECONTENT', 'EMARK', 'EDATE', 'ERECIPIENT', 'ENOKEY', 'EPRIVATE', 'EKEYTYPE', 'EFINGERPRINT', 'ESTORE', 'ESIGNED'])

const SENTENCE = {
    EAUTH: 'The access key is missing or wrong. Put the right one in Settings.',
    EGONE: 'This link has ended, or it was downloaded as often as it may be.',
    ENOTFOUND: 'The server does not have this file. The link has a mistake in it, or somebody stopped it.',
    EDECRYPT: 'This key does not open the file.',
    EKEY: 'This link has no key in it. Paste the key that you got apart from it.',
    ENETWORK: 'The server could not be reached. Look if your internet works, and try again.',
    ETOOLARGE: 'A file has to be under 4 MB.',
    ENOCRYPTO: 'This page works only when its address starts with https://.',
    ENOLIB: 'A part of this page did not arrive. Load the page again. If that does not help, the file is missing, or it is not the released file, and then your browser is right to refuse it.',
    EEDGE: 'We got no answer from the server, but from something in front of it. Try again in a minute.',
    EFORBIDDEN: 'The server did not allow this.',
    EHTTP: 'The server could not do this. Try again in a minute.',
    ELARGEFILE: 'This file did not come: the place where large files are kept did not give it. Smaller files still work. Try again later, or ask whoever sent it to send it in another way.',
    EFILE: 'This file was changed or moved after you chose it. Choose it once more.',
    ENOVAULT: 'We could not open this vault. The key may have a mistake in it, or the vault is not on this server. Ask the person who sent it to check the key and send it again.',
}
const NO_ANSWER = /failed to fetch|networkerror|load failed/i
const NO_VAULT = /^Vault not found\b/
const REFUSED = /^(?:GET|POST) \/api\/vault\/(?:read|batch)\/\S+ failed \((\d+)\)/, NOT_THERE = /^Object not found: /
const LARGE = 4 * 1024 * 1024
export const ofFile = (e, size) => size > LARGE && (REFUSED.test(e?.message) || NOT_THERE.test(e?.message)) ? Object.assign(new Error(SENTENCE.ELARGEFILE), { code: 'ELARGEFILE' }) : e
export const fileGone = e => e?.name === 'NotReadableError' || e?.name === 'NotFoundError' && /file/i.test(e.message)
const codeOf = e => fileGone(e) ? 'EFILE' : e?.code === 'ENETWORK' && e.detail?.code === 'EAUTH' ? 'EAUTH' : e?.code || (NO_ANSWER.test(e?.message) ? 'ENETWORK' : / failed \(401\)/.test(e?.message) ? 'EAUTH' : NO_VAULT.test(e?.message) ? 'ENOVAULT' : NOT_THERE.test(e?.message) ? 'ENOTFOUND' : REFUSED.test(e?.message) ? 'EHTTP' : '')
const statusOf = e => e.status || REFUSED.exec(e.message)?.[1]
const sentenceOf = e => SENTENCE[codeOf(e)] || e?.message || String(e)
const codeAfter = e => WORDED.has(e?.code) || !codeOf(e) ? '' : codeOf(e) + (codeOf(e) === 'EHTTP' && statusOf(e) ? ` ${statusOf(e)}` : '')

export const errorText = e => WORDED.has(e?.code) ? e.message : [sentenceOf(e), codeAfter(e)].filter(Boolean).join(' ')

const HELP = { EAUTH: 'access-key', EGONE: 'ended', ENOTFOUND: 'ended', EENDED: 'ended', EDECRYPT: 'key', EKEY: 'key', EDAMAGED: 'full-link', ENETWORK: 'connection', ETOOLARGE: 'too-large', ENOVAULT: 'key' }
export const helpLink = where => h('a', { class: 'help', href: `/learn/problems/#${where}`, target: '_blank', rel: 'noopener' }, 'What you can do')

export function failed(el, e, text = WORDED.has(e?.code) ? e.message : sentenceOf(e)) {
    status(el, text, 'error')
    if (!el) return
    const code = codeAfter(e), where = HELP[codeOf(e)]
    if (code) el.append(' ', h('small', { class: 'code' }, code))
    if (where) el.append(' ', helpLink(where))
}
export const serverSaidNo = e => ['EHTTP', 'ENOTFOUND', 'ENOVAULT'].includes(codeOf(e))
export const late = (say, text = 'This takes longer than usual. The connection may be slow or gone. You can wait, or load the page again and open the vault once more.') => { const t = setTimeout(() => say(text), 10000); return () => clearTimeout(t) }
export const noAnswer = e => codeOf(e) === 'ENETWORK'

export const entriesIn = data => [...data?.items ?? []].filter(i => i.kind === 'file').map(i => i.webkitGetAsEntry?.() ?? null)

export function fileDrop(zone, input, onFiles) {
    if (zone.tagName !== 'LABEL') zone.addEventListener('click', () => input.click())
    zone.addEventListener('keydown', e => { if (e.target === zone && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); input.click() } })
    input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]) })
    for (const ev of ['dragenter', 'dragover']) zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over') })
    for (const ev of ['dragleave', 'drop']) zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('over') })
    zone.addEventListener('drop', e => { if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files], entriesIn(e.dataTransfer)) })
    document.addEventListener('dragover', e => e.preventDefault())
    document.addEventListener('drop', e => e.preventDefault())
}

const QR_LONG = 300, QR_MOST = 1200
export function qrOf(send, link) {
    if (link.length > QR_MOST) return h('p', { class: 'qr-none' }, 'This link is too long for a QR code that a phone can read. Send it as a link.')
    const long = link.length > QR_LONG
    return h('div', { class: long ? 'qr qr--large' : 'qr' }, send.qr.toElement(link, { ecc: long ? 'L' : 'M', title: 'QR code of the link' }))
}

const asks = new Set(), ask = e => { still(); if (asks.size) { e.preventDefault(); e.returnValue = '' } }
const still = () => { for (const a of asks) if (!a.at.isConnected || a.done()) asks.delete(a); if (!asks.size) removeEventListener('beforeunload', ask) }
export function askFirst(at, done) { still(); asks.add({ at, done }); addEventListener('beforeunload', ask) }

export const button = (text, onclick, kind = 'secondary', more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
export const forFriend = text => text.split('\n').map(x => globalThis.sgWords?.(x) ?? x).join('\n')
export const ourPage = path => globalThis.sgPage?.(path) ?? path
export const sure = text => confirm(forFriend(text))
export const copyButton = (text, label, kind = 'secondary', more = {}) => { const b = button(label, () => copy(text, b), kind, more); return b }
export const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)
