/* send.js: the send box, on /send/. A file or a secret, who can open it (who.js), and for a file where it lives. It is
 * locked here (lock.js), and the person gets a link and a QR code. Every byte that leaves this page is ciphertext; the name
 * goes inside it; the key goes in the link's fragment or nowhere. A file needs an access token (Settings) to upload. A
 * secret is in the link itself, so it goes to no server and is kept nowhere.
 * One picture is looked at first, in this browser: it may hold a secret for this person, see picture.js. */
import { loadApi, settings, openUrl } from './api.js'
import { $, $$, h, esc, bytesLabel, copy, status, errorText, fileDrop, qrOf } from './ui.js'
import { isPicture, look, ask, OURS, TO_SECRET } from './picture.js'
import { lockFile, lockSecret } from './lock.js'
import { whoCanOpen } from './who.js'

const send = await loadApi()
const cfg = settings(send)
const el = {
    zone: $('#drop'), input: $('#file'), picked: $('#picked'), form: $('#send-form'), go: $('#go'), prog: $('#progress'), picture: $('#picture'),
    result: $('#result'), token: $('#token-notice'), secret: $('#secret-text'), secretSays: $('#secret-says'), many: $('#many-note'), vaultPick: $('#vault-pick'), vaultName: $('#vault-name-row'),
}
const transfer = $('input[name=where][value=transfer]'), vault = $('input[name=where][value=vault]')
let files = []
let movedToVault = false   // true while several files, not the visitor, chose the vault
let busy = false
const LIMIT = 4000         // bytes of a secret, because it is in the link and a chat may cut a very long one
const what = () => $('input[name=what]:checked').value
const who = whoCanOpen({ send, onChange: draw })

$('#endpoint-label').textContent = new URL(cfg.endpoint).host

// vaults this browser holds, for the "into a vault" option
const vaults = cfg.ring.list({ kind: send.KEYRING_KINDS.VAULT_KEY })
el.vaultPick.innerHTML = '<option value="new">a new vault</option>' + vaults.map(v => `<option value="${esc(v.id)}">${esc(v.label || v.vaultId || v.id)}</option>`).join('')
el.vaultPick.addEventListener('change', () => el.vaultName.classList.toggle('hidden', el.vaultPick.value !== 'new'))

fileDrop(el.zone, el.input, take)
document.addEventListener('paste', e => {                 // one picture only; a paste into a box is left to the browser
    const got = [...(e.clipboardData ? e.clipboardData.files : [])]
    if (what() !== 'file' || got.length !== 1 || !isPicture(got[0]) || (e.target.closest && e.target.closest('input[type=text], textarea'))) return
    e.preventDefault()
    take(got)
})

let latest = 0   // a slow look at an earlier picture says nothing once something else was chosen
async function take(picked) {
    const mine = ++latest
    ask(el.picture, '', [])
    if (picked.length !== 1 || !isPicture(picked[0])) return list(picked)
    files = []; el.input.value = ''
    el.picked.classList.add('hidden'); draw()
    ask(el.picture, 'Looking at the picture, in this browser…', [])
    await new Promise(ok => setTimeout(ok, 30))          // so that the line above is on the screen
    const found = await look(picked[0])
    if (mine !== latest) return
    const asFile = ['Send it as a file', () => { ask(el.picture, '', []); list(picked) }]
    const another = ['Open another picture', () => el.input.click()]
    if (found.ours) ask(el.picture, OURS, [TO_SECRET, asFile])
    else ask(el.picture, `${found.text} What do you want to do?`, [asFile, another])
}

function list(picked) {
    files = picked
    el.picked.innerHTML = files.map(f => `<li><span class="mono">${esc(f.name)}</span> <span class="muted">${bytesLabel(f.size)}</span></li>`).join('')
    el.picked.classList.remove('hidden')
    draw()               // a browser sends no change event for a choice the code makes
}

/** Everything that depends on another choice, in one place. Called after every change. */
function draw() {
    const secret = what() === 'secret', many = files.length > 1, open = who.opens() === 'open'
    for (const [id, on] of [['#a-file', !secret], ['#where-box', !secret], ['#hand-over', !secret], ['#to-server', !secret], ['#a-secret', secret], ['#secret-options', secret], ['#vault-why', !open]]) $(id).classList.toggle('hidden', !on)
    // Several files go into a vault, and a vault opens for whoever has its link. So the other two ways are for one file.
    if (many && open && transfer.checked) { vault.checked = true; movedToVault = true }
    else if (vault.checked && (!open || (!many && movedToVault))) { transfer.checked = true; movedToVault = false }
    transfer.disabled = many && open; vault.disabled = !open
    el.many.textContent = open ? 'Several files go into a vault, as one commit.' : 'This works with one file at a time. Put them in one zip file first, or choose "Whoever has the link".'
    el.many.className = `${open ? 'muted' : 'error'}${many ? '' : ' hidden'}`
    el.go.textContent = secret ? 'Lock it and make the link' : 'Lock and send'
    el.go.disabled = busy || (!secret && (!files.length || (many && !open)))
    el.token.classList.toggle('hidden', secret || !!cfg.token)
    showWhereOptions()
}
$$('input[name=what]').forEach(r => r.addEventListener('change', draw))
el.secret.addEventListener('input', () => { el.secretSays.textContent = ''; el.secret.removeAttribute('aria-invalid') })

function showWhereOptions() {
    $('#transfer-options').classList.toggle('hidden', !transfer.checked)
    $('#vault-options').classList.toggle('hidden', !vault.checked)
}
for (const r of [transfer, vault]) r.addEventListener('change', () => { movedToVault = false; showWhereOptions() })

el.form.addEventListener('submit', async e => {
    e.preventDefault()
    if (busy || el.go.disabled || !secretFits()) return
    busy = true; draw()
    el.result.classList.add('hidden')
    status(el.prog, '')
    try {
        const how = await who.read()                                                        // who can open it, for lock.js
        const hand = how.opens === 'open' ? $('input[name=how]:checked').value : 'link'       // link, friendly or link-only
        const where = $('input[name=where]:checked').value
        if (what() === 'secret') await makeSecret(how)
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
                 extra: '<p class="muted">The secret is in the link itself, so nobody can take it back. This page kept no copy of it.</p>' })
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
    // The keyring is plain text. For a locked key it holds what the link holds, and not the name of the file.
    const label = how.opens === 'open' ? file.name : how.opens === 'person' ? `A file for the key ${how.to.fingerprint}` : 'A file with a passphrase'
    cfg.ring.add({ kind: send.KEYRING_KINDS.TRANSFER, label, value: friendlyToken || `${r.transferId}/${locked.keyPart}`, transferId: r.transferId, link, deleteSecret: r.deleteSecret, endpoint: cfg.endpoint, size: file.size })
    showResult({ link, keyLine, friendlyToken, how, title: `${file.name} is ready to hand over`, note: days ? `Expires in ${days} day(s).` : 'Never expires.', extra: `<p class="muted">Kept in <a href="/keys/">your keys</a> on this device, with the secret that can delete it.</p>` })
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
                 extra: `<p>Clone it with sgit: <code class="mono">sgit clone ${esc(readKey)}</code></p><p class="muted">Open it in <a href="/vaults/">Vaults</a> to add, update or share again.</p>` })
}

/** What the person has to know about who can open it, for the result. how: what who.read() gave. */
function whoLine(how) {
    if (how.opens === 'passphrase') return h('div', { class: 'sg-warn' },
        h('p', {}, h('strong', {}, 'Now tell them the passphrase, another way.'), ' On a call or in person, and not in the same chat as the link. Whoever has both can open it.'),
        how.made ? h('p', { class: 'words', translate: 'no' }, how.passphrase) : h('p', {}, 'It is the passphrase that you typed.'),
        h('p', {}, 'This page does not keep it.'))
    if (how.opens === 'person') return h('div', { class: 'sg-note' },
        h('p', {}, h('strong', {}, 'Only the owner of the key ', h('span', { class: 'mono' }, how.to.fingerprint), how.to.label ? ` (${how.to.label})` : '', ' can open it.'), ' Nobody else can, and we cannot. They open the link in the browser that has their key.'))
    return h('p', {}, 'Whoever has this link can open it. Give it only to the right person.')
}

/** how: who can open it. Without it, for a vault for example, `note` has to say that. */
function showResult({ link, keyLine, friendlyToken, title, note, extra, how }) {
    el.result.innerHTML = `
        <h2 tabindex="-1">${esc(title)}</h2>
        <div data-who></div>
        <div class="two">
          <div>
            <p><strong>Link</strong> <span class="muted">${esc(note)}</span></p>
            <p class="link"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></p>
            <p class="row-actions"><button class="btn" data-copy="${esc(link)}">Copy link</button> <a class="btn secondary" href="${esc(link)}" target="_blank" rel="noopener">Open in a new tab</a></p>
            ${friendlyToken ? `<p><strong>Say it aloud:</strong> <span class="mono" style="font-size:1.3em">${esc(friendlyToken)}</span> <button class="btn secondary" data-copy="${esc(friendlyToken)}">Copy token</button></p><p class="muted">Whoever opens the link, or types the token on <a href="/open/">the open page</a>, gets the file. There are 1,024,000,000 tokens; use one for a link that expires.</p>` : ''}
            ${keyLine ? `<p><strong>Key, to send by a second channel</strong> <span class="muted">(the link alone opens nothing)</span></p><p class="mono">${esc(keyLine)}</p><p><button class="btn secondary" data-copy="${esc(keyLine)}">Copy key</button></p>` : ''}
            ${extra || ''}
          </div>
          <div><p><strong>Scan to open</strong></p><div data-qr></div><p class="muted">The QR code is the link, drawn here; nothing was sent to make it.</p></div>
        </div>
        <p><button class="btn secondary" id="again">Send another</button></p>`
    $('[data-qr]', el.result).replaceWith(qrOf(send, link))
    $('[data-who]', el.result).replaceWith(how && !keyLine ? whoLine(how) : '')
    el.result.classList.remove('hidden')
    $('h2', el.result).focus()
    $$('[data-copy]', el.result).forEach(b => b.addEventListener('click', () => copy(b.getAttribute('data-copy'), b)))
    $('#again').addEventListener('click', () => { files = []; el.picked.classList.add('hidden'); el.result.classList.add('hidden'); el.result.replaceChildren(); status(el.prog, ''); el.input.value = ''; draw(); $('input[name=what]:checked').focus() })
}

// ---------- arriving with somebody's link to receive: #to.… ----------
async function arrive() {
    const at = send.link.parseFragment(location.hash), notice = $('#to-notice'), tell = text => { notice.textContent = text; notice.classList.remove('hidden') }
    if (at.kind === 'private-key') {
        history.replaceState(null, '', location.pathname)
        return tell('That link had a private key in it. We took it out of the address and kept nothing. A private key is only for its owner. Ask for their link to receive.')
    }
    if (at.kind !== 'recipient') return
    tell(await who.choose(at.to) ? 'You came here with somebody\'s link to receive. What you send now can be opened only by them.' : 'This link to receive is damaged or incomplete. Ask the person to send the whole link again.')
}
addEventListener('hashchange', arrive)
addEventListener('pagehide', () => { el.secret.value = '' })
draw()
arrive()
