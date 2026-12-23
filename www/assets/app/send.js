/* send.js: the send box, on /send/. A file or a secret, who can open it (who.js), and for a file where it lives. It is
 * locked here (lock.js), and the person gets a link and a QR code. Every byte that leaves this page is ciphertext; the name
 * goes inside it; the key goes in the link's fragment or nowhere. A file needs an access key (Settings) to upload,
 * unless it goes to the person's own Google Drive (send-google.js). A secret is in the link itself, so it goes to no server and is kept nowhere.
 * One picture is looked at beside that, in this browser: it may hold a secret for this person, see picture.js. */
import { loadApi, settings, openUrl } from './api.js'
import { $, $$, h, bytesLabel, copyButton, button, row, status, errorText, fileDrop, qrOf } from './ui.js'
import { isPicture, glance, ask, about } from './picture.js'
import { lockFile, lockSecret, lockedHow } from './lock.js'
import { whoCanOpen, compareLine } from './who.js'
import { testAgent, testWarning, NOT_COMPARED } from './people.js'
import { offerPicture } from './paper.js'
import { ROOM, untilLine } from '../secret/carry.mjs'
import { googleWay } from './send-google.js'

const send = await loadApi()
const cfg = settings(send)
const el = {
    zone: $('#drop'), input: $('#file'), picked: $('#picked'), form: $('#send-form'), go: $('#go'), prog: $('#progress'), picture: $('#picture'),
    result: $('#result'), token: $('#token-notice'), secret: $('#secret-text'), secretSays: $('#secret-says'), many: $('#many-note'), vaultPick: $('#vault-pick'), vaultName: $('#vault-name-row'),
}
const transfer = $('input[name=where][value=transfer]'), vault = $('input[name=where][value=vault]')
let files = []
let movedFrom = null       // the choice that several files, not the visitor, changed to the vault
let busy = false
const LIMIT = 4000         // bytes of a secret, because it is in the link and a chat may cut a very long one
const tooLarge = file => file.size > send.DIRECT_UPLOAD_LIMIT - 4096        // the name and the lock go with it
const what = () => $('input[name=what]:checked').value
const who = whoCanOpen({ send, onChange: draw }), google = googleWay({ send, cfg, el, showResult }), more = $('#more')

$('#endpoint-label').textContent = new URL(cfg.endpoint).host

// vaults this browser holds, for the "into a vault" option
const vaults = cfg.ring.list({ kind: send.KEYRING_KINDS.VAULT_KEY })
el.vaultPick.replaceChildren(h('option', { value: 'new' }, 'a new vault'), ...vaults.map(v => h('option', { value: v.id }, v.label || v.vaultId || v.id)))
el.vaultPick.addEventListener('change', () => el.vaultName.classList.toggle('hidden', el.vaultPick.value !== 'new'))

fileDrop(el.zone, el.input, take)
document.addEventListener('paste', e => {                 // one picture only; a paste into a box is left to the browser
    const got = [...(e.clipboardData ? e.clipboardData.files : [])]
    if (what() !== 'file' || got.length !== 1 || !isPicture(got[0]) || (e.target.closest && e.target.closest('input[type=text], textarea'))) return
    e.preventDefault()
    take(got)
})

const OURS = 'This is one of our pictures, with a secret in it. Did somebody send it to you? Then give it once more to the page that opens it: this page does not pass it on.'
let latest = 0             // a slow look at an earlier picture says nothing once something else was chosen
let looking = null         // the look that goes on now. It gives true when it found one of ours, and asked
/** The file is there at once. A photo is looked at beside that, and nothing is said unless one of our own pictures was read. */
function take(picked) {
    latest++; looking = null
    list(picked)
    const one = picked.length === 1 && isPicture(picked[0])
    if (one) el.picture.replaceChildren(h('p', { class: 'muted' }, 'Did somebody send you this picture? ', h('a', { href: '/open/' }, 'Open it')))
    else el.picture.replaceChildren()
    if (one) looking = lookAt(picked[0], latest)
}
async function lookAt(file, mine) {
    await new Promise(ok => setTimeout(ok, 30))          // so that the name of the file is on the screen
    const found = await glance(file)
    if (mine !== latest) return false
    looking = null
    if (!found) return false
    const close = () => ask(el.picture, '', []), [text, go] = about(found, OURS)
    if (found.kind === 'public-key') ask(el.picture, 'This is the picture of a public key. With it you can lock something for its owner.', [['Lock something for them', () => { close(); el.input.value = ''; list([]); who.choose(found.key) }], ['Send it as a file', close]])
    else if (found.kind === 'secret') ask(el.picture, text, [go, ['Send it as a file', close]])
    else { el.input.value = ''; list([]); ask(el.picture, text, [go, ['Choose another file', () => el.input.click()]]) }      // a private key is not sent as a file
    return true
}

function list(picked) {
    files = picked
    el.picked.replaceChildren(...files.map(f => h('li', {}, h('span', { class: 'mono' }, f.name), ' ', h('span', { class: 'muted' }, bytesLabel(f.size)))))
    el.picked.classList.toggle('hidden', !files.length)
    draw()               // a browser sends no change event for a choice the code makes
}

/** Everything that depends on another choice, in one place. Called after every change. */
function draw() {
    const secret = what() === 'secret', many = files.length > 1, large = files.length === 1 && tooLarge(files[0]), open = who.opens() === 'open'
    const toVault = many || (large && !google.radio.checked)
    for (const [id, on] of [['#a-file', !secret], ['#where-box', !secret], ['#hand-over', open], ['#a-secret', secret], ['#secret-options', secret], ['#vault-why', !open]]) $(id).classList.toggle('hidden', !on)
    // Several files, or a large one, go into a vault, and a vault opens for whoever has its link. So the other two ways are for one file.
    if (toVault && open && !vault.checked) { movedFrom = google.radio.checked ? google.radio : transfer; vault.checked = true; more.open = true }
    else if (vault.checked && (!open || (!toVault && movedFrom))) { (movedFrom || transfer).checked = true; movedFrom = null }      // back to what it was: never from their own Drive to our server
    transfer.disabled = (many || large) && open; vault.disabled = !open
    google.show({ on: google.radio.checked && !secret, one: !(many && open) })
    const drive = google.radio.checked
    const size = large ? `This file is ${bytesLabel(files[0].size)}. ` : '', tell = many || (large && !drive), wrong = tell && !open
    el.many.textContent = !tell ? '' : many ? (open ? 'Several files go into a vault. Its name is under "More choices".' : 'This works with one file at a time. Put them in one zip file first, or choose "Whoever has the link".')
        : open ? `${size}A single link takes less than 4 MB, so this goes into a vault. Its name is under "More choices".` : `${size}With a passphrase or for one person it works under 4 MB. Choose "Whoever has the link", and it goes into a vault.`
    el.many.className = `${wrong ? 'error' : 'muted'}${tell ? '' : ' hidden'}`
    el.go.textContent = secret ? 'Lock it and make the link' : 'Lock and send'
    el.go.disabled = busy || (!secret && (!files.length || wrong))
    el.token.classList.toggle('hidden', secret || drive || !!cfg.token)
    $('#transfer-options').classList.toggle('hidden', !transfer.checked)
    $('#vault-options').classList.toggle('hidden', !vault.checked)
    $('#drop-hint').textContent = drive ? 'One file of up to 100 MB.' : 'Under 4 MB. Several files, or a larger one, go into a vault.'
    const days = Number($(secret ? '#secret-days' : '#expires').value), ends = days ? `for ${days} day${days > 1 ? 's' : ''}` : 'with no end date'
    $('#goes').textContent = secret ? `It goes to no server. Our page opens it ${ends}.` : drive ? 'It goes to your own Google Drive, until you remove it.' : vault.checked ? 'It goes into a vault, until you delete that.' : `The link works ${ends}.`
}
$$('input[name=what], input[name=where], #expires, #secret-days').forEach(r => r.addEventListener('change', () => { if (r.name === 'where') movedFrom = null; draw() }))
$('#try-secret').addEventListener('click', () => { $('input[name=what][value=secret]').checked = true; draw(); el.secret.focus() })
$('#try-google').addEventListener('click', () => { google.radio.checked = true; movedFrom = null; more.open = true; draw(); $('#google-sign-in').focus() })
el.secret.addEventListener('input', () => { el.secretSays.textContent = ''; el.secret.removeAttribute('aria-invalid') })

el.form.addEventListener('submit', async e => {
    e.preventDefault()
    if (busy || el.go.disabled || !secretFits()) return
    busy = true; draw()
    el.result.classList.add('hidden')
    status(el.prog, '')
    try {
        const pending = what() === 'file' && looking
        if (pending) {                                       // a moment more, because a private key must not go out. A slow connection does not hold the file back
            status(el.prog, 'Looking at the picture first…')
            if (await Promise.race([pending, new Promise(ok => setTimeout(ok, 3000))])) return status(el.prog, '')
            latest++; looking = null; status(el.prog, '')
        }
        if (what() === 'file') el.picture.replaceChildren()
        const how = await who.read()                                                        // who can open it, for lock.js
        const hand = how.opens === 'open' ? $('input[name=how]:checked').value : 'link'       // link, friendly or link-only
        const where = $('input[name=where]:checked').value
        if (what() === 'secret') await makeSecret(how)
        else if (where === 'google') await google.send(files[0], how, hand)
        else if (where === 'transfer') await sendTransfer(files[0], how, hand)
        else await sendVault(files)
        who.clear()
    } catch (err) {
        if (!err.shown) status(el.prog, errorText(err), 'error')
    } finally { busy = false; draw() }
})

function secretFits() {
    if (what() !== 'secret') return true
    const text = el.secret.value, over = new TextEncoder().encode(text).length - LIMIT
    if (text.trim() && over <= 0) return true
    el.secretSays.textContent = text.trim() ? `This is too long for a link, by about ${over} letters. Send it as a file.` : 'Type or paste your secret first.'
    el.secret.setAttribute('aria-invalid', 'true'); el.secret.focus()
    return false
}

/** A secret is in its link, so nothing is uploaded, and nothing is kept: not in your keys, and not in this page. */
async function makeSecret(how) {
    const days = Number($('#secret-days').value), endsAt = days ? new Date(Date.now() + days * 86400e3) : null
    status(el.prog, 'Locking it in this browser…')
    const sealed = await lockSecret(send, el.secret.value, how, endsAt)
    el.secret.value = ''
    status(el.prog, 'Locked in this browser. Nothing was sent to a server.', 'ok')
    // The strict page opens what needs no key. A person's key is kept by the other pages of this site, so that one opens there.
    const link = `${location.origin}/${how.opens === 'person' ? 'open' : 'secret'}/#${sealed}`
    showResult({ link, how, title: 'Your secret is ready to hand over', note: endsAt ? `Our page opens it until ${endsAt.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}, by the clock of their device.` : 'It has no end date.',
                 extra: [how.opens === 'person' && asPicture(sealed, how, endsAt), h('p', { class: 'muted' }, 'The secret is in the link itself, so nobody can take it back. This page kept no copy of it.')] })
}

/** The same locked secret as a picture, when it is short enough: a chat makes a picture smaller, and then small cells cannot be read. */
function asPicture(sealed, how, endsAt) {
    const bytes = send.secret.fromText(sealed), most = ROOM + send.secret.LABEL + send.secret.PERSON + send.secret.IV + 1 + send.secret.TAG + send.secret.CHECK
    if (bytes.length > most) return h('p', { id: 'no-picture' }, h('strong', {}, 'No picture of this one.'), ` A picture has room for ${ROOM} letters, and this is longer. Send the link.`)
    const name = testAgent(how.to.fingerprint), until = untilLine(endsAt)
    return offerPicture({ label: 'Make it a picture too', id: 'make-picture', after: 'They choose it on the page that opens links. It holds the same as the link.',
        make: () => ({ which: 'drawMessage', bytes, print: how.to.fingerprint, name, until, filename: 'send-message.png', alt: `The picture to send: a dark card with a closed envelope. It says: a message for ${name || 'one person'}, for the key ${how.to.fingerprint}.` }) })
}

async function sendTransfer(file, how, hand) {
    const api = new send.SendTransfers({ endpoint: cfg.endpoint, accessToken: cfg.token })
    const days = Number($('#expires').value)
    const friendlyToken = hand === 'friendly' ? send.friendly.newFriendlyToken() : null
    const labels = { encrypt: 'Locking the file and its name in this browser', key: 'Locking the key', create: 'Asking the server for a transfer id', upload: 'Uploading ciphertext', complete: 'Finishing' }
    const onProgress = step => status(el.prog, labels[step] + '…')
    const locked = await lockFile(send, file, how, { friendlyToken, onProgress })
    const r = await api.store({
        payload: locked.payload, fileSizeBytes: locked.size, friendlyToken,
        maxDownloads: Number($('#downloads').value), expiresAt: days ? Date.now() + days * 86400e3 : 0, revocable: true, onProgress,
    })
    status(el.prog, `Sent: ${bytesLabel(locked.payload.length)} of ciphertext. The server has the bytes, not the name, not the key.`, 'ok')
    const base = openUrl()
    let link, keyLine = ''
    if (friendlyToken) link = send.link.friendlyLink({ openUrl: base, token: friendlyToken })
    else if (hand === 'link-only') { link = send.link.transferLink({ openUrl: base, transferId: r.transferId }); keyLine = locked.keyPart }
    else link = send.link.transferLink({ openUrl: base, transferId: r.transferId, key: locked.keyPart })
    // The keyring is plain text. For a locked key it holds what the link holds, and never the bare key.
    cfg.ring.add({ kind: send.KEYRING_KINDS.TRANSFER, label: file.name + lockedHow(how), value: friendlyToken || `${r.transferId}/${locked.keyPart}`, transferId: r.transferId, link, deleteSecret: r.deleteSecret, endpoint: cfg.endpoint, size: file.size })
    showResult({ link, keyLine, friendlyToken, how, title: `${file.name} is ready to hand over`, note: days ? `It works for ${days} day${days > 1 ? 's' : ''}.` : 'It has no end date.', extra: h('p', { class: 'muted' }, 'Kept in ', h('a', { href: '/keys/' }, 'your keys'), ' on this device. You can stop it there.') })
}

async function sendVault(picked) {
    await send.vault.ready()
    const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
    let vault, vaultKey, readKey, label
    const choice = el.vaultPick.value
    if (choice === 'new') {
        label = $('#vault-name').value.trim() || `Vault ${new Date().toISOString().slice(0, 10)}`
        status(el.prog, 'Creating the vault: deriving keys (about a second) and writing the first commit…')
        ;({ vault, vaultKey, readKey } = await send.vault.createVault(sg, { name: label }))
        cfg.ring.add({ kind: send.KEYRING_KINDS.VAULT_KEY, label, value: vaultKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
        cfg.ring.add({ kind: send.KEYRING_KINDS.READ_KEY, label: `${label} (read)`, value: readKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
    } else {
        const entry = cfg.ring.get(choice)
        label = entry.label
        status(el.prog, 'Opening the vault…')
        vault = await send.vault.openVault(sg, entry.value)
        vaultKey = entry.value
        readKey = await send.vault.readKeyOf(vault)
    }
    status(el.prog, `Encrypting ${picked.length} file(s) and committing…`)
    const list = []
    for (const f of picked) list.push({ folder: '/', name: f.name, data: new Uint8Array(await f.arrayBuffer()) })
    const w = await send.vault.writeFiles(vault, list)
    status(el.prog, 'Publishing with compare-and-swap…')
    const p = await send.vault.publish(vault)
    status(el.prog, `Committed ${w.added} new and ${w.updated} updated file(s) to "${label}"${p.merged ? ', merged with what another device had published' : ''}.`, 'ok')
    const link = send.link.vaultLink({ openUrl: openUrl(), credential: readKey })
    showResult({ link, keyLine: '', title: `"${label}" has the file(s)`, note: 'This link carries the read key: anyone with it can read every file and every version, and nobody can change anything. The vault key stays in your keys.',
                 extra: [h('p', {}, 'Clone it with sgit: ', h('code', { class: 'mono' }, `sgit clone ${readKey}`)), h('p', { class: 'muted' }, 'Open it in ', h('a', { href: '/vaults/' }, 'Vaults'), ' to add, update or share again.')] })
}

/** What the person has to know about who can open it, for the result. how: what who.read() gave. */
function whoLine(how) {
    if (how.opens === 'passphrase') return h('div', { class: 'sg-warn' },
        h('p', {}, h('strong', {}, 'Now tell them the passphrase, another way.'), ' On a call or in person, and not in the same chat as the link. Whoever has both can open it.'),
        how.made ? h('p', { class: 'words', translate: 'no' }, how.passphrase) : h('p', {}, 'It is the passphrase that you typed.'),
        h('p', {}, 'This page does not keep it.'))
    if (how.opens === 'person' && testAgent(how.to.fingerprint)) return testWarning(how.to.fingerprint)
    if (how.opens === 'person') return h('div', { class: 'sg-note' },
        how.to.known && !how.to.compared && h('p', { class: 'not-compared' }, NOT_COMPARED),
        h('p', {}, h('strong', {}, 'Only the owner of the key ', h('span', { class: 'mono' }, how.to.fingerprint), how.to.label ? ` (${how.to.label})` : '', ' can open it.'), ' Nobody else can, and we cannot. They open the link in the browser that has their key.'),
        compareLine(how.to))
    return h('p', {}, 'Whoever has this link can open it. Give it only to the right person.')
}

/** how: who can open it. Without it, for a vault for example, `note` has to say that. */
function showResult({ link, keyLine, friendlyToken, title, note, extra, how }) {
    const muted = (...text) => h('span', { class: 'muted' }, ...text), strong = text => h('strong', {}, text), opened = more => h('a', { href: link, target: '_blank', rel: 'noopener', ...more }, more ? 'Open in a new tab' : link)
    const heading = h('h2', { tabindex: '-1' }, title)
    const again = () => { files = []; el.picture.replaceChildren(); el.picked.classList.add('hidden'); el.result.classList.add('hidden'); el.result.replaceChildren(); status(el.prog, ''); el.input.value = ''; draw(); $('input[name=what]:checked').focus() }
    el.result.replaceChildren(heading, how && !keyLine ? whoLine(how) : '', h('div', { class: 'two' },
        h('div', { id: 'result-main' },
            h('p', {}, strong('Link'), ' ', muted(note)),
            h('p', { class: 'link' }, opened()),
            row(copyButton(link, 'Copy link', ''), opened({ class: 'btn secondary' })),
            friendlyToken && [h('p', {}, strong('Say it aloud:'), ' ', h('span', { class: 'mono say' }, friendlyToken), ' ', copyButton(friendlyToken, 'Copy the words')),
                h('p', { class: 'muted' }, 'Whoever opens the link, or types the words on ', h('a', { href: '/open/' }, 'the open page'), ', gets the file. There are 1,024,000,000 of them; use them for a link that ends.')],
            keyLine && [h('p', {}, strong('Key, to send by a second channel'), ' ', muted('(the link alone opens nothing)')), h('p', { class: 'mono', id: 'key-apart' }, keyLine), h('p', {}, copyButton(keyLine, 'Copy key'))],
            extra),
        h('div', {}, h('p', {}, strong('Scan to open')), qrOf(send, link), h('p', { class: 'muted' }, 'The QR code is the link, drawn here; nothing was sent to make it.'))),
        h('p', {}, button('Send another', again, 'secondary', { id: 'again' })))
    el.result.classList.remove('hidden')
    heading.focus()
}

// ---------- arriving with somebody's link to receive: #to.… ----------
async function arrive() {
    let wanted = null
    try { wanted = sessionStorage.getItem('send.sgit.ai.contact'); sessionStorage.removeItem('send.sgit.ai.contact') } catch { /* no storage */ }     // from "Send to them" on /contacts/, and not in the address
    if (wanted) { if (await who.contact(wanted)) return $('#who-person').scrollIntoView({ block: 'center' }) }
    const at = send.link.parseFragment(location.hash), notice = $('#to-notice'), tell = text => { notice.textContent = text; notice.classList.remove('hidden') }
    if (at.kind === 'private-key') {
        history.replaceState(null, '', location.pathname)
        return tell('That link had a private key in it. We took it out of the address and kept nothing. A private key is only for its owner. Ask for their link to receive.')
    }
    if (at.kind !== 'recipient') return
    const to = await who.choose(at.to)
    if (to && testAgent(to.fingerprint)) { $('input[name=what][value=secret]').checked = true; draw() }          // what works with no access key
    tell(to && testAgent(to.fingerprint) ? `You came here to send something to ${testAgent(to.fingerprint)}, a test agent. Everybody can read it. Made-up content only.` : to ? 'You came here with somebody\'s link to receive. What you send now can be opened only by them.' : 'This link to receive is damaged or incomplete. Ask the person to send the whole link again.')
}
addEventListener('hashchange', arrive)
addEventListener('pagehide', () => { el.secret.value = '' })
draw()
arrive()
if (el.input.files.length) take([...el.input.files])   // chosen before this code was here, on a slow connection
