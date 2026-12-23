/* ui.js: the small helpers every app page uses. No framework. */
export const $  = (sel, root = document) => root.querySelector(sel)
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]

/** An element, built with no markup parsed: h('p', { class: 'x', onclick: f }, 'text', h('b', {}, 'more')). false and null children are left out. */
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
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function copy(text, button) {
    try { await navigator.clipboard.writeText(text); flash(button, 'Copied') } catch (e) { flash(button, 'Select and copy') }
}

export function flash(button, label) {
    if (!button) return
    const old = button.textContent
    button.textContent = label
    setTimeout(() => { button.textContent = old }, 1400)
}

export function status(el, text, kind = '') {
    if (!el) return
    el.textContent = text
    el.className = 'progress ' + kind
}

/** Errors about a secret or a person's key say what to do in plain words already, so they are shown as they are. */
const WORDED = new Set(['EDAMAGED', 'EVERSION', 'ETYPE', 'ESERVER', 'EENDED', 'EPERSON', 'EPASSPHRASE', 'EOPEN', 'ECONTENT', 'EMARK', 'EDATE', 'ERECIPIENT', 'ENOKEY', 'EPRIVATE', 'EKEYTYPE', 'EFINGERPRINT', 'ESTORE'])

export function errorText(e) {
    if (e && WORDED.has(e.code)) return e.message
    const code = e && e.code ? `${e.code}: ` : ''
    const hints = { EAUTH: 'the access key is missing or wrong; set one in Settings', EGONE: 'this transfer has expired or its downloads are spent', ENOTFOUND: 'no such transfer; it may have been deleted',
                    EDECRYPT: 'the key does not open this file', EKEY: 'this link carries no key; paste the key that travelled separately', ENETWORK: 'the server could not be reached; check the endpoint in Settings',
                    ETOOLARGE: 'this release sends files under 4 MB', ENOCRYPTO: 'this page needs https or localhost', EEDGE: 'the edge answered with an HTML page; try again or check the endpoint' }
    return code + (hints[e && e.code] || (e && e.message) || String(e))
}

/** Where /learn/problems/ says more. The words on that page are the ones that people see here: change both together. */
const HELP = { EAUTH: 'access-key', EGONE: 'ended', ENOTFOUND: 'ended', EENDED: 'ended', EDECRYPT: 'key', EKEY: 'key', EDAMAGED: 'full-link', ENETWORK: 'connection', ETOOLARGE: 'too-large' }
/** A link to one problem on that page, in a new tab, because what stands on this page would be lost. */
export const helpLink = where => h('a', { class: 'help', href: `/learn/problems/#${where}`, target: '_blank', rel: 'noopener' }, 'What you can do')

/** An error on the page, with the link when there is something to read about it. */
export function failed(el, e) {
    status(el, errorText(e), 'error')
    const where = HELP[e?.code] || (/failed to fetch|networkerror|load failed/i.test(e?.message) && 'connection')      // three browsers, three wordings
    if (el && where) el.append(' ', helpLink(where))
}

export function fileDrop(zone, input, onFiles) {
    zone.addEventListener('click', () => input.click())
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click() } })
    input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]) })
    for (const ev of ['dragenter', 'dragover']) zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over') })
    for (const ev of ['dragleave', 'drop']) zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('over') })
    zone.addEventListener('drop', e => { if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]) })
    document.addEventListener('dragover', e => e.preventDefault())
    document.addEventListener('drop', e => e.preventDefault())
}

/** The link as a QR code, as an element. A long one is drawn larger. One that a phone could hardly read is not drawn, and the person is told. */
const QR_LONG = 300, QR_MOST = 1200
export function qrOf(send, link) {
    if (link.length > QR_MOST) return h('p', { class: 'qr-none' }, 'This link is too long for a QR code that a phone can read. Send it as a link.')
    const long = link.length > QR_LONG
    return h('div', { class: long ? 'qr qr--large' : 'qr' }, send.qr.toElement(link, { ecc: long ? 'L' : 'M', title: 'QR code of the link' }))
}

/** Small pieces that several pages build. */
export const button = (text, onclick, kind = 'secondary', more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
export const copyButton = (text, label, kind = 'secondary', more = {}) => { const b = button(label, () => copy(text, b), kind, more); return b }
export const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)
