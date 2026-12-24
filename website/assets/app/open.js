/* open.js: open whatever is after the # on this page: a transfer link (with or without its key), a friendly token,
 * a file in the sender's own Google Drive (open-google.js), a read key (every file of a vault, read only) or a vault key. When the key is locked, unlock.js opens it first, with a
 * passphrase or with the private key of this person. A secret is taken here too: from a picture, from a block of text, or from an old link, which nobody
 * can make any more (issue 299). An access key in a picture is asked about by access-take.js (issue 343). For one person it opens here, where their key is. With a passphrase or no lock it goes on to /secret/, which can talk
 * to nobody (issue 315, ../secret/pass-on.mjs). It is not put in the address. Nothing is uploaded; opening needs no token. */
import { loadApi, settings } from './api.js'
import { $, h, bytesLabel, saveAs, copy, button, row, status, failed, helpLink } from './ui.js'
import { goTo } from '../for.js'
import { unlockKeyPart, unlockSecret } from './unlock.js'
import { bothSides, onlyLocked, lockedFile, agentFile } from './as-agent.js'
import { testAgent } from './people.js'
import { parseGoogleLink } from './google.js'
import { openGoogle } from './open-google.js'
import { isPicture, inPicture, unread, ask, about } from './picture.js'
import { earn } from './badge-keep.js'
import { quietLine } from './badge-shelf.js'
import { count as tally } from '../obs/count.js'
import { leaveNote, takeNote } from '../secret/pass-on.mjs'

const send = await loadApi()
const cfg = settings(send)
const el = { box: $('#open-box'), prog: $('#progress'), manual: $('#manual'), form: $('#manual-form') }
const newBadges = quietLine(el.box)
/** A badge for a file that somebody sent. What this browser sent itself does not count. Never for a secret: there this page says that it keeps nothing. */
const openedFile = (own, current) => { if (current() && !cfg.ring.list().some(own)) newBadges(earn('opened-one')) }
let round = 0                                              // a slow answer for an earlier link says nothing any more
let forget = () => {}                                      // takes an opened secret out of the page and out of memory
addEventListener('pagehide', () => forget())
/** What one link may say on the page: nothing, once another one was opened after it. */
const voice = current => ({ say: (text, kind) => { if (current()) status(el.prog, text, kind) }, fail: err => { if (current()) failed(el.prog, err) } })

const missing = text => { $('#manual-says').textContent = text; if (text) { el.manual.setAttribute('aria-invalid', 'true'); el.manual.focus() } else el.manual.removeAttribute('aria-invalid') }
el.manual.addEventListener('input', () => missing(''))
el.form.addEventListener('submit', e => {
    e.preventDefault()
    const typed = el.manual.value.trim(), part = typed.replace(/^.*#/, ''), sealed = lockedText(typed)
    if (sealed) return give(sealed)
    if (!part) return missing(typed ? 'This link has nothing after the #. Paste the whole link.' : 'Paste a link or locked text first.')       // and an answer that is open already stays
    if (!typed.includes('#') && /^(https?:|send\.sg)/i.test(typed)) return missing('This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.')
    const before = location.hash; location.hash = '#' + part
    if (location.hash === before) run()                    // the same link again. Any other one is a hashchange, and that runs it
})
window.addEventListener('hashchange', () => run())
/** An old link for one person that was pasted on /secret/ comes as a note. One that /secret/ never came to read is only removed. */
const passed = () => takeNote(['person'])?.sealed
window.addEventListener('pageshow', e => { const sealed = e.persisted && passed(); if (sealed) run(sealed, 'link') })
const sealedNote = passed()
if (sealedNote && location.hash.length < 2) run(sealedNote, 'link'); else run()

/** The locked text of a secret, with other words around it or not, or null. The locked key of a file looks like it, and is a link. */
function lockedText(text) {
    const kind = send.link.parseFragment(text).kind
    return ['secret', 'unknown'].includes(kind) && !parseGoogleLink(text) ? send.link.findSecret(text) : null
}
/** Opens it from here, and leaves the address clean: nobody copies a secret out of it. */
function give(sealed) { el.manual.value = ''; history.replaceState(null, '', location.pathname); run(sealed) }

// ---------- a secret as a picture: chosen, dropped anywhere, or pasted. And its text: pasted or dropped anywhere ----------
const chosen = $('#open-picture')
$('#choose-picture').addEventListener('click', () => chosen.click())
const fromInput = () => { const files = [...chosen.files]; chosen.value = ''; if (files.length) picture(files) }
chosen.addEventListener('change', fromInput)
document.addEventListener('dragover', e => { if ([...e.dataTransfer?.types ?? []].includes('Files')) e.preventDefault() })
document.addEventListener('drop', e => { if (e.dataTransfer?.files.length && !e.target.closest('input[type=file]')) { e.preventDefault(); picture([...e.dataTransfer.files]) } })
document.addEventListener('paste', e => {
    const files = [...e.clipboardData?.files ?? []], sealed = files.length || e.target.closest?.('input, textarea') ? null : lockedText(e.clipboardData?.getData('text/plain') ?? '')
    if (files.length) { e.preventDefault(); picture(files) } else if (sealed) { e.preventDefault(); give(sealed) }
})

if (chosen.files.length) fromInput()                      // chosen before this code was here, on a slow connection

async function picture(files) {
    const mine = ++round, tell = (text, help) => { status(el.prog, text, 'error'); if (help) el.prog.append(' ', helpLink(help)) }
    missing(''); forget()
    el.box.replaceChildren(); newBadges(); el.manual.value = ''; history.replaceState(null, '', location.pathname)
    if (files.length > 1) return tell('That was more than one file. Choose the one picture that was sent to you.')
    if (!isPicture(files[0])) return tell('That is not a picture. This page opens links, pictures and locked text.')
    status(el.prog, 'Reading the picture, in this browser…')
    await new Promise(ok => setTimeout(ok, 30))            // so that the line above is on the screen
    let found
    try { found = await inPicture(files[0]) } catch (e) { return mine === round && tell(`${unread(e)} Is it the right one? Open it large in your chat, save it, and choose the saved one. If that does not help, ask for it again, as a file or as text.`, 'picture') }
    if (mine !== round) return
    status(el.prog, '')
    if (found.kind === 'access-key') return (await import('./access-take.js')).takeAccess({ send, box: el.box, sealed: found.sealed, current: () => mine === round }).catch(e => { if (mine === round) failed(el.prog, e) })
    if (found.kind !== 'secret') { const [text, go] = about(found); return ask(el.box, text, [go]) }
    run(send.secret.toText(found.bytes), 'picture')
}

/** from: what is after the # in the address, or the locked text of a secret. noun: what it came from. */
async function run(from = location.hash, noun = from === location.hash ? 'link' : 'text') {
    const mine = ++round, current = () => mine === round, { fail } = voice(current)
    const parsed = send.link.parseFragment(from)
    missing(''); forget()
    el.box.replaceChildren(); newBadges()
    status(el.prog, '')
    const google = parseGoogleLink(from)          // the API does not know this kind
    if (google) return openGoogle({ send, el, link: google, current, unlocked: () => openedFile(e => e.fileId === google.fileId, current) }).catch(fail)
    if (parsed.kind === 'empty') return
    if (parsed.kind === 'unknown') return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'This page does not know that link. It may be damaged or incomplete. Copy the whole link again, or ask the sender for it. ', helpLink('full-link')))     // no part of it is shown: it can hold a key
    if (parsed.kind === 'recipient') return el.box.replaceChildren(h('div', { class: 'sg-note' }, h('p', {}, 'This is somebody\'s public key. With it you can send them something that only they can open.'), h('p', {}, h('button', { class: 'btn', type: 'button', id: 'send-to-them', onclick: () => goTo(parsed.to) }, 'Send them something'))))
    if (parsed.kind === 'private-key') {
        history.replaceState(null, '', location.pathname); el.manual.value = ''
        return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'That was a private key. It is only for its owner, and it is not a link to open. We took it out of the address and kept nothing.'))
    }
    if (parsed.kind === 'secret') return secret(parsed.sealed, noun, current).catch(err => { if (current()) el.box.replaceChildren(); fail(err) })
    try {
        if (parsed.kind === 'transfer' || parsed.kind === 'friendly') await transfer(parsed, current)
        else await vault(parsed, current)
    } catch (err) { fail(err) }
}

/** A secret: hidden until it is asked for, and nothing of it is kept. One that needs no key goes on to the page that can talk to nobody. */
async function secret(sealed, noun, current) {
    const place = h('div', { id: 'unlock' }), { opens, ended } = send.secret.inspect(send.secret.fromText(sealed)), person = opens === 'person'
    if (!person && !ended && leaveNote(sealed, noun)) {
        history.replaceState(null, '', location.pathname)       // an old link is not in the history either
        status(el.prog, 'It opens on our page for secrets, which can talk to nobody. Going there…')
        location.href = '/secret/'; return
    }
    if (!ended) el.box.replaceChildren(h('h2', {}, 'Someone sent you a secret'), h('p', {}, person ? 'It is locked for one person. ' : '', 'Not sure who it is from? Call the person you think sent it, before you open it.'), place)
    const { got, as } = await unlockSecret({ send, box: place, sealed })
    if (!current()) return
    if (got.template === 'access-key') return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'There is an access key for sending files in this, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.'))
    tally('secret.opened')
    let text = got.text
    const shown = h('pre', { id: 'secret-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': 'The secret' })
    let open = false
    const reveal = button('', () => show(!open), '', { id: 'reveal' }), show = on => { open = on; shown.textContent = on ? text : 'Hidden'; reveal.textContent = on ? 'Hide' : 'Show the secret' }
    forget = () => { forget = () => {}; text = ''; shown.textContent = ''; el.box.replaceChildren(h('p', { class: 'sg-note' }, 'Closed. This page kept nothing. What you got still opens it, until its end date.')) }
    show(!!as)                                              // what a test agent gets is no secret, and somebody is showing how it works
    const ways = row(reveal, button('Copy', e => copy(text, e.currentTarget), 'secondary', { id: 'copy-secret' }), button('Close it', () => forget(), 'secondary', { id: 'close-secret' }))
    el.box.replaceChildren(h('h2', {}, 'It is open'), h('p', {}, as ? `The key of ${testAgent(as)} opened it, a test agent. Everybody has that key.` : [person ? 'Your key opened it, in this browser. ' : opens === 'open' ? 'It has no passphrase, so anyone else who has it can read it too. ' : '', 'It is hidden until you ask for it.']),
        ...as ? [bothSides(as, [shown, ways], onlyLocked(sealed))] : [shown, ways],
        h('p', { class: 'muted' }, `The sender wrote the text in this box, not us. We cannot say who the sender is. This page keeps nothing.${got.endsAt ? ` Our page opens it until ${got.endsAt.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}, by the clock of your device.` : ''}`))
}

/** What the server says of a link that opens nothing any more, as the code of the error that a download would give. It is asked before anything is offered. */
function over(info) {
    if (info.status === 'deleted') return 'ENOTFOUND'
    const ended = info.is_expired ?? (info.expires_at > 0 && Date.now() > info.expires_at)          // the server's clock, where it tells us
    return ended || info.status === 'exhausted' || (info.max_downloads > 0 && info.download_count >= info.max_downloads) ? 'EGONE' : null
}

async function transfer(parsed, current) {
    const { say, fail } = voice(current), progress = step => say(step === 'download' ? 'Downloading ciphertext…' : 'Decrypting in this browser…')
    const api = new send.SendTransfers({ endpoint: cfg.endpoint })
    const id = parsed.kind === 'friendly' ? await send.friendly.deriveTransferId(parsed.token) : parsed.transferId
    status(el.prog, 'Asking the server what it has (not the name, it does not know it)…')
    const info = await api.info(id)
    if (!current()) return
    status(el.prog, '')
    const locked = !!parsed.sealedKey, needsKey = parsed.kind === 'transfer' && !parsed.key && !locked
    let key = parsed.key, agent = null                     // the test agent whose key opened it, for a demo
    const field = h('input', { id: 'key', type: 'text', class: 'mono', placeholder: '43 characters', autocomplete: 'off' }), place = h('div', { id: 'unlock' }), done = h('div', { id: 'got' })
    const get = button('Download and decrypt', fetchIt, '', { id: 'get' }), fact = (name, value, more) => [h('dt', {}, name), h('dd', more, value)]
    const getRow = h('p', { class: 'row-actions' + (locked ? ' hidden' : ''), id: 'get-row' }, get, ' ', h('span', { class: 'muted' }, 'Counts as one download. Decryption happens here; the server never sees the key.'))
    const who = h('p', { class: 'muted' }, 'We cannot say who sent this. Open a file only when you know who sent it.'), ended = over(info)
    const offer = ended ? [] : [...(needsKey ? [h('label', { for: 'key' }, 'The key, which travelled separately'), field] : []), place, getRow, who, done]
    el.box.replaceChildren(h('h2', {}, `An encrypted ${parsed.kind === 'friendly' ? 'file behind a friendly token' : 'file'}`),
        h('dl', { class: 'kv' }, fact('Transfer', id, { class: 'mono' }),
            fact('Ciphertext', bytesLabel(info.encrypted_size || info.file_size_bytes || 0) + (info.file_size_bytes ? ` (plaintext ${bytesLabel(info.file_size_bytes)})` : '')),
            fact('Downloads so far', `${info.download_count ?? '?'}${info.max_downloads ? ` of ${info.max_downloads}` : ''}`),
            fact('Server', new URL(cfg.endpoint).host)),
        ...offer)
    if (ended) return fail({ code: ended })
    async function fetchIt() {
        get.disabled = true
        try {
            const keyString = needsKey ? field.value.trim() : key
            const got = await api.receive(parsed.kind === 'friendly' ? { friendlyToken: parsed.token, onProgress: progress } : { transferId: id, keyString, onProgress: progress })
            const name = got.filename || `${id}.bin`, save = () => saveAs(got.bytes, name)
            tally('share.opened', 'file')
            say(`Decrypted ${bytesLabel(got.bytes.length)}: ${got.filename || 'a file with no name in its envelope'}.`, 'ok')
            save()
            if (agent) done.replaceChildren(bothSides(agent, agentFile(name, got.bytes, h('p', {}, 'It is open, and it is saved.'), true), lockedFile(info.encrypted_size), 'file'))
            else done.replaceChildren(h('p', { class: 'sg-note' }, 'Saved as ', h('span', { class: 'mono' }, name), '. The file name was inside the ciphertext: the server never had it. ', button('Save again', save, 'secondary', { id: 'save-again' })))
            openedFile(e => e.transferId === id, current)
        } catch (err) { fail(err); get.disabled = false }
    }
    if (locked) {
        // The key is opened before the file is asked for, so that a wrong passphrase does not use up a download.
        const { keyString, asked, as } = await unlockKeyPart({ send, box: place, keyPart: parsed.sealedKey })
        if (!current()) return
        key = keyString; agent = as
        getRow.classList.remove('hidden')
        if (asked) await fetchIt()
        if (agent && done.children.length) { getRow.classList.add('hidden'); done.scrollIntoView({ block: 'nearest' }) }
        else if (!asked) place.replaceChildren(h('p', { class: 'sg-note' }, 'This file is locked for one person, and the key is in this browser.'))
    }
}

async function vault(parsed, current) {
    const { say, fail } = voice(current)
    say('Loading the vault library and deriving keys (about a second)…')
    await send.vault.ready()
    const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
    const v = parsed.kind === 'read-key' ? await send.vault.openReadOnly(sg, parsed.credential) : await send.vault.openVault(sg, parsed.credential)
    say('Listing files…')
    const files = await send.vault.listAll(v)
    tally('share.opened', 'vault')
    if (!current()) return
    say('')
    const already = cfg.ring.list().some(e => e.value === parsed.credential)
    const muted = text => h('span', { class: 'muted' }, text)
    const keep = button('Keep in my keys', () => {
        cfg.ring.add({ kind: v.writable ? send.KEYRING_KINDS.VAULT_KEY : send.KEYRING_KINDS.READ_KEY, label: (v.name || v.vaultId) + (v.writable ? '' : ' (read)'), value: parsed.credential, vaultId: v.vaultId, endpoint: cfg.endpoint })
        keep.replaceWith(muted('Kept.'))
    }, 'secondary', { id: 'keep' })
    const take = f => { const b = button('Decrypt and save', async () => {
        b.disabled = true
        try { saveAs(new Uint8Array(await send.vault.readFile(v, f.folder, f.name)), f.name); openedFile(e => e.vaultId === v.vaultId, current) } catch (err) { fail(err) }
        b.disabled = false
    }); return b }
    el.box.replaceChildren(
        h('h2', {}, v.name || 'A vault', ' ', h('span', { class: `sg-status ${v.writable ? 'sg-status-proposed' : 'sg-status-shipped'}` }, v.writable ? 'vault key: read and write' : 'read key: read only')),
        h('dl', { class: 'kv' }, h('dt', {}, 'Vault'), h('dd', { class: 'mono' }, v.vaultId), h('dt', {}, 'Files'), h('dd', {}, files.length), h('dt', {}, 'Clone it'), h('dd', { class: 'mono' }, `sgit clone ${parsed.credential}`)),
        v.writable ? h('p', { class: 'sg-danger' }, 'This link carries a ', h('strong', {}, 'vault key'), ', which can change the vault. If it reached you by a channel others can read, the owner should rotate it. Share the read key instead.') : '',
        h('ul', { class: 'list', id: 'files' }, files.length ? files.map(f => h('li', {}, h('span', { class: 'mono' }, f.path), ' ', muted(bytesLabel(f.size || 0)), ' ', take(f))) : h('li', { class: 'muted' }, 'No files yet.')),
        row(already ? muted('Already in your keys.') : keep, h('a', { class: 'btn secondary', href: '/vaults/' }, 'Open in Vaults')))
}
