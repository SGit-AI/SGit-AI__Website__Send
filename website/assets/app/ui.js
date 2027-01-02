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
    document.dispatchEvent(new CustomEvent('saved', { detail: { blob, name: a.download } }))          // for inside.js, issue 430
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function copy(text, button) {
    try { await navigator.clipboard.writeText(text); flash(button, 'Copied'); return true } catch { flash(button, 'Select and copy'); return false }
}

/** The button says it for a moment. A second press in that moment starts the moment again, and the button still gets its own words back. */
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

/** Errors about a secret or a person's key say what to do in plain words already, so they are shown as they are. */
const WORDED = new Set(['EDAMAGED', 'EVERSION', 'ETYPE', 'ESERVER', 'EENDED', 'EPERSON', 'EPASSPHRASE', 'EOPEN', 'ECONTENT', 'EMARK', 'EDATE', 'ERECIPIENT', 'ENOKEY', 'EPRIVATE', 'EKEYTYPE', 'EFINGERPRINT', 'ESTORE', 'ESIGNED'])          // ESIGNED: a signed file whose record does not fit (issue 410)

/** All other errors: a sentence for the person. The code stands after it, small, because /learn/problems/ and agents look for it. */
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
/** No answer has another wording in each of three browsers, and the vault library passes it on as it is. */
const NO_ANSWER = /failed to fetch|networkerror|load failed/i
/** A vault key or read key whose vault the server does not have: the vault library says only "Vault not found: HEAD ref missing", with no code. The plain words go first, its own words nowhere (a usability round on /vaults/). */
const NO_VAULT = /^Vault not found\b/
/** What the vault library says when the server refused to read something: the address, the number and the text of the server, which is no line for a person (Issues__Send #572). */
const REFUSED = /^(?:GET|POST) \/api\/vault\/(?:read|batch)\/\S+ failed \((\d+)\)/, NOT_THERE = /^Object not found: /
/** The vault library gets a file above this size from the storage of large files, and a smaller one from the server. */
const LARGE = 4 * 1024 * 1024
/** An error about one file of a vault. size: of that file. Refused, and large: it is about the storage, and the smaller files still come. No answer at all stays what it is. */
export const ofFile = (e, size) => size > LARGE && (REFUSED.test(e?.message) || NOT_THERE.test(e?.message)) ? Object.assign(new Error(SENTENCE.ELARGEFILE), { code: 'ELARGEFILE' }) : e
/** A file that was saved again, moved or renamed after it was chosen: the browser does not read it any more, and says so in English words of its own, another wording in each browser (Issues__Send #749). */
export const fileGone = e => e?.name === 'NotReadableError' || e?.name === 'NotFoundError' && /file/i.test(e.message)
/** The code of an error. A key that no header can carry never leaves the browser, so that is about the key and not about the connection. */
const codeOf = e => fileGone(e) ? 'EFILE' : e?.code === 'ENETWORK' && e.detail?.code === 'EAUTH' ? 'EAUTH' : e?.code || (NO_ANSWER.test(e?.message) ? 'ENETWORK' : / failed \(401\)/.test(e?.message) ? 'EAUTH' : NO_VAULT.test(e?.message) ? 'ENOVAULT' : NOT_THERE.test(e?.message) ? 'ENOTFOUND' : REFUSED.test(e?.message) ? 'EHTTP' : '')
const statusOf = e => e.status || REFUSED.exec(e.message)?.[1]
const sentenceOf = e => SENTENCE[codeOf(e)] || e?.message || String(e)
const codeAfter = e => WORDED.has(e?.code) || !codeOf(e) ? '' : codeOf(e) + (codeOf(e) === 'EHTTP' && statusOf(e) ? ` ${statusOf(e)}` : '')

/** The sentence, and its code after it, as one text. */
export const errorText = e => WORDED.has(e?.code) ? e.message : [sentenceOf(e), codeAfter(e)].filter(Boolean).join(' ')

/** Where /learn/problems/ says more. The words on that page are the ones that people see here: change both together. */
const HELP = { EAUTH: 'access-key', EGONE: 'ended', ENOTFOUND: 'ended', EENDED: 'ended', EDECRYPT: 'key', EKEY: 'key', EDAMAGED: 'full-link', ENETWORK: 'connection', ETOOLARGE: 'too-large', ENOVAULT: 'key' }
/** A link to one problem on that page, in a new tab, because what stands on this page would be lost. */
export const helpLink = where => h('a', { class: 'help', href: `/learn/problems/#${where}`, target: '_blank', rel: 'noopener' }, 'What you can do')

/** An error on the page, with the link when there is something to read about it. text: a sentence that fits better here. The code stays. */
export function failed(el, e, text = WORDED.has(e?.code) ? e.message : sentenceOf(e)) {
    status(el, text, 'error')
    if (!el) return
    const code = codeAfter(e), where = HELP[codeOf(e)]
    if (code) el.append(' ', h('small', { class: 'code' }, code))
    if (where) el.append(' ', helpLink(where))
}
/** Did the server answer, and refuse, in words that are not for a person? */
export const serverSaidNo = e => ['EHTTP', 'ENOTFOUND', 'ENOVAULT'].includes(codeOf(e))
/** A connection that is slow or gone (Issues__Send #1291): after ten seconds the page says so, and goes on waiting. Gives what ends that. A new load can lose what came from a picture or a text, so the words say to open it again; /vaults/ has a button, and words of its own (security). */
export const late = (say, text = 'This takes longer than usual. The connection may be slow or gone. You can wait, or load the page again and open the vault once more.') => { const t = setTimeout(() => say(text), 10000); return () => clearTimeout(t) }
/** Did the server give no answer at all? */
export const noAnswer = e => codeOf(e) === 'ENETWORK'

/** What was dropped, as entries: only so does a page see what is in a folder. To call in the event itself, because it is empty afterwards. null in it: a browser that has no such thing. */
export const entriesIn = data => [...data?.items ?? []].filter(i => i.kind === 'file').map(i => i.webkitGetAsEntry?.() ?? null)

export function fileDrop(zone, input, onFiles) {
    if (zone.tagName !== 'LABEL') zone.addEventListener('click', () => input.click())      // a label for the input opens it by itself, also before the code is there
    zone.addEventListener('keydown', e => { if (e.target === zone && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); input.click() } })          // a button inside has its own keys (#594)
    input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]) })
    for (const ev of ['dragenter', 'dragover']) zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over') })
    for (const ev of ['dragleave', 'drop']) zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('over') })
    zone.addEventListener('drop', e => { if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files], entriesIn(e.dataTransfer)) })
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

/** The browser asks before somebody leaves, as long as `at` stands on the page and done() does not say yes: what stands there is nowhere else (issues 385 and 399). */
const asks = new Set(), ask = e => { still(); if (asks.size) { e.preventDefault(); e.returnValue = '' } }
const still = () => { for (const a of asks) if (!a.at.isConnected || a.done()) asks.delete(a); if (!asks.size) removeEventListener('beforeunload', ask) }
export function askFirst(at, done) { still(); asks.add({ at, done }); addEventListener('beforeunload', ask) }

/** Small pieces that several pages build. */
export const button = (text, onclick, kind = 'secondary', more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
/** A line that is ready for somebody to send to a friend, in the language of the page: each line of it by itself (assets/lang/say.mjs). In English when the page is, or when the list does not have it. */
export const forFriend = text => text.split('\n').map(x => globalThis.sgWords?.(x) ?? x).join('\n')
/** A page of ours in the language of this one: '/keys/' is '/pt/keys/' on a page in Portuguese, as tools/lang.py makes the links of a page (assets/lang/say.mjs). As it is in English. */
export const ourPage = path => globalThis.sgPage?.(path) ?? path
/** A question of the browser itself, in the language of the page. It is not a part of the page, so say.mjs does not see it. */
export const sure = text => confirm(forFriend(text))
export const copyButton = (text, label, kind = 'secondary', more = {}) => { const b = button(label, () => copy(text, b), kind, more); return b }
export const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)
