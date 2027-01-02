/* vaults.js: the vaults this browser holds the keys for. Create one, open one, add files, see the history, and
 * share it with its read key as a link and a QR code. The vault key never leaves the keyring; the read key is the
 * one that may be shared. Publishing uses compare-and-swap, so two devices never overwrite each other. */
import { loadApi, settings, openUrl } from './api.js'
import { $, h, bytesLabel, saveAs, button, copyButton, row, status, failed, fileGone, noAnswer, ofFile, late, qrOf } from './ui.js'
import { vaultRows } from './vault-list.mjs'
import { tooLarge, writeAll } from './size.js'

const muted = (...text) => h('span', { class: 'muted' }, ...text)

const send = await loadApi()
const cfg = settings(send)
const el = { list: $('#vault-list'), prog: $('#progress'), box: $('#vault-box'), create: $('#create-form'), token: $('#token-notice') }
if (!cfg.token) { el.token.classList.remove('hidden'); $('#create').setAttribute('aria-describedby', 'token-notice') }          // said before Create, and read with it (a usability round: Create was pressed with no key, and only the error said why)

const AT = 'send.sgit.ai.vault-to-open'
let guest = arrived()          // a vault that somebody was looking at on /open/, and has not kept
render()

/** The vault that "Open in Vaults" sent here. It is taken out of the storage first, so that it opens once and stays nowhere. */
function arrived() {
    let e; try { e = sessionStorage.getItem(AT); sessionStorage.removeItem(AT); e = JSON.parse(e) } catch { return null }
    const kinds = send.KEYRING_KINDS, text = x => typeof x === 'string' && x.length < 400; return e && [kinds.VAULT_KEY, kinds.READ_KEY].includes(e.kind) && [e.value, e.label, e.vaultId].every(text) && e.endpoint === cfg.endpoint ? { kind: e.kind, label: e.label, value: e.value, vaultId: e.vaultId, endpoint: cfg.endpoint } : null
}

/** A connection that is slow or gone (Issues__Send #1291). Until now the page said "Opening…" without end, and a part of its code that failed once was never asked for again: the API remembers that. A new load of the page asks for every part. */
const help = h('div', { id: 'load-again' }); el.prog.after(help); let ends = () => {}
const press = (label, what) => help.replaceChildren(row(button(label, what, 'secondary')))
/** A new load asks for every part again. A vault that came from /open/ and is not kept would be lost by it, so a READ KEY goes back to where it came from, by this press alone and never when the page is left or loaded in another way; arrived() takes it
 *  out again first. A vault key can write, and the storage of a tab can come back with a closed tab: it never goes back, and the page says what to do (security, 1 January 2027). */
function reload() {
    if (guest?.kind === send.KEYRING_KINDS.VAULT_KEY) return help.replaceChildren(h('p', {}, 'A new load of this page does not keep the key of this vault. Open the vault again from the link or the message that you got.'))
    press('Load the page again', () => { try { if (guest) sessionStorage.setItem(AT, JSON.stringify(guest)) } catch { /* no storage: the page then says what to do */ } location.reload() })
}
/** From here on the page waits: after a while it says that this takes long, and goes on waiting, until settled(). */
function waits() {
    settled()
    ends = late(text => { status(el.prog, text); reload() }, 'This takes longer than usual. The connection may be slow or gone. You can wait, or load the page again.')
}
function settled() { ends(); help.replaceChildren() }
/** What went wrong, and the press that helps: for a part of the code that did not come a new load, and for a server that did not answer the same once more. */
function wrong(err, once) {
    settled()
    failed(el.prog, err); if (err?.code === 'ENOLIB') reload(); else if (once && noAnswer(err)) press('Try again', once)
}

function entries() { return cfg.ring.list().filter(e => e.kind === send.KEYRING_KINDS.VAULT_KEY || e.kind === send.KEYRING_KINDS.READ_KEY) }

function render() {
    const kinds = send.KEYRING_KINDS, rows = vaultRows(entries(), kinds)
    const choice = (e, name) => {
        const edit = e.kind === kinds.VAULT_KEY
        return button(edit ? 'Open to read and write' : 'Open to read only', () => open(e), 'secondary',
            { 'aria-label': edit ? `Open to read and write: ${name}` : `Open to read only: ${name}` })
    }
    el.list.replaceChildren(...(rows.length ? rows.map(([e, reader]) => h('li', {},
        h('strong', { translate: 'no' }, e.label), ' ', h('span', { class: 'muted', translate: 'no' }, e.vaultId || ''),
        row(choice(e, e.label), reader ? choice(reader, e.label) : null)))
        : guest ? [h('li', {}, h('strong', { translate: 'no' }, guest.label), ' ', muted('Open below, and not in your keys yet.'))] : [h('li', { class: 'muted' }, 'No vaults on this device yet. Create one below, or ', h('a', { href: '/open/' }, 'open a link to read'), ' and keep it.')]))
}

el.create.addEventListener('submit', async e => {
    e.preventDefault()
    const name = $('#new-name').value.trim() || `Vault ${new Date().toISOString().slice(0, 10)}`
    try {
        $('#create').disabled = true
        status(el.prog, 'Making the vault…')
        waits(); await send.vault.ready(); settled()          // only for the code: once the server makes the vault, a new load would leave half of one
        status(el.prog, 'Making the vault…')
        const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
        const { vault, vaultKey, readKey } = await send.vault.createVault(sg, { name })
        const entry = cfg.ring.add({ kind: send.KEYRING_KINDS.VAULT_KEY, label: name, value: vaultKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
        cfg.ring.add({ kind: send.KEYRING_KINDS.READ_KEY, label: `${name} (read)`, value: readKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
        status(el.prog, `The vault "${name}" is made. Its key is in your keys. Keep a copy somewhere safe: we have none, and nobody can make it again.`, 'ok')
        render(); open(entry)
    } catch (err) { wrong(err) }
    $('#create').disabled = false
})
$('#create').disabled = false       // off in the page: a press before this code is here would do nothing, and say nothing

// Compare only what the list shows. A file can change without changing its size.
const fileList = files => JSON.stringify(files.map(f => JSON.stringify([f.path, String(f.size)])).sort())
const savePaths = new WeakMap()
let latest = 0, opening = false

async function open(entry, keep = '', previous = null) {
    const turn = ++latest
    opening = true
    waits()
    try {
        status(el.prog, previous === null ? 'Opening…' : 'Checking the file list…')
        await send.vault.ready()
        const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
        const v = entry.kind === send.KEYRING_KINDS.READ_KEY ? await send.vault.openReadOnly(sg, entry.value) : await send.vault.openVault(sg, entry.value)
        const readKey = v.writable ? await send.vault.readKeyOf(v) : entry.value
        const files = await send.vault.listAll(v)
        const log = v.writable ? await send.vault.history(v, { limit: 20 }) : []
        if (turn !== latest) return
        settled(); if (entry === guest) history.replaceState(null, '')
        if (previous !== null) keep = previous === fileList(files) ? 'File names and sizes are the same.' : 'The file list has changed.'
        status(el.prog, keep, keep ? 'ok' : '')
        const link = send.link.vaultLink({ openUrl: openUrl(), credential: readKey })
        const picker = h('input', { id: 'add-files', type: 'file', multiple: true, 'aria-label': 'Choose files for this vault' }), add = button('Add files', put, '', { id: 'add' })
        // Read focus after the reply. Someone may have tabbed to Save while waiting.
        const active = previous === null ? null : document.activeElement
        let target
        const save = f => {
            const control = button('Save the file', async () => { try { saveAs(new Uint8Array(await send.vault.readFile(v, f.folder, f.name)), f.name) } catch (err) { failed(el.prog, ofFile(err, f.size)) } }, '', { 'aria-label': `Save the file: ${f.path}` })
            savePaths.set(control, f.path)
            if (savePaths.has(active) && savePaths.get(active) === f.path) target = control
            return control
        }
        const again = button('Check file list', async () => {
            if (opening || add.disabled) return
            if (picker.files.length) return status(el.prog, 'You have files selected. Add them or clear the selection before checking.')
            again.setAttribute('aria-disabled', 'true')
            picker.disabled = true
            try { await open(entry, '', fileList(files)) }
            finally { picker.disabled = false; again.removeAttribute('aria-disabled') }
        }, 'secondary', { id: 'check-files' })
        const restore = active && (active === el.box.querySelector('#check-files') || savePaths.has(active))
        const offer = entry === guest && h('div', { class: 'sg-note', id: 'guest' }, h('p', {}, 'This vault is open, and not in your keys yet. Keep it, and it stands in the list above the next time.'),
            row(button('Keep in my keys', () => { cfg.ring.add(guest); guest = null; render(); offer.replaceChildren(h('p', { role: 'status', tabindex: '-1' }, 'Kept. It stands in the list above now.')); offer.firstChild.focus() }, '', { id: 'keep' })))
        el.box.replaceChildren(h('h2', {}, v.name || entry.label, ' ', h('span', { class: `sg-status ${v.writable ? 'sg-status-proposed' : 'sg-status-shipped'}` }, v.writable ? 'read and write' : 'read only')), offer || '',
            h('div', { class: 'two' },
                h('div', {}, h('h3', {}, 'Files'), again,
                    h('ul', { class: 'list', id: 'files' }, files.length ? files.map(f => h('li', {}, h('span', { class: 'mono' }, f.path), ' ', muted(bytesLabel(f.size || 0)), ' ', save(f))) : h('li', { class: 'muted' }, 'No files yet.')),
                    v.writable && row(picker, add),
                    log.length > 0 && [h('h3', {}, 'History'), h('ul', { class: 'list' }, log.map(c => h('li', {},
                        muted(new Date(c.timestamp_ms).toISOString().slice(0, 16).replace('T', ' ')), ' ',
                        c.message || '')))]),
                h('div', {}, h('h3', {}, 'Share it, to read only'),
                    h('p', {}, 'Whoever has the link can read everything in the vault, every version too, and can change nothing.'),
                    row(matchMedia('(pointer: coarse)').matches && navigator.share && button('Share the link', async () => { try { await navigator.share({ url: link }) } catch { /* not shared */ } }, '', { id: 'share-read' }), copyButton(link, 'Copy link', '')),
                    v.writable && h('p', { class: 'muted' }, 'The vault key is in ', h('a', { href: '/keys/' }, 'your keys'), ' and in no link on this page.'),
                    // the key to read is a secret too: it stands nowhere in sight until somebody asks for it (Issues__Send #1324)
                    h('details', { class: 'more', id: 'show-read' }, h('summary', {}, 'Show it'), h('div', {}, h('p', { class: 'muted' }, 'Anybody who sees this, or takes a photo of it, can read the vault.'),
                        h('p', { class: 'link' }, h('a', { href: link, target: '_blank', rel: 'noopener' }, link)), qrOf(send, link), row(copyButton(readKey, 'Copy read key')),
                        h('p', { class: 'muted' }, 'On a laptop, this command gets the same: ', h('code', { class: 'mono' }, `sgit clone ${readKey}`)))))))
        if (restore) (target ?? again).focus()
        async function put() {
            const picked = [...picker.files]
            if (!picked.length) return
            const large = tooLarge(send, picked)          // the real server refuses it, and the browser says no more than "Failed to fetch"
            if (large) return status(el.prog, `${large.name} is ${bytesLabel(large.size)}. A file has to be under 4 MB, also in a vault. Nothing was added.`, 'error')
            try {
                add.disabled = true
                status(el.prog, `Encrypting ${picked.length} file(s)…`)
                const w = await writeAll(send, v, picked)
                status(el.prog, 'Saving them in the vault…')
                const p = await send.vault.publish(v)
                open(entry, p.merged ? `Saved: ${w.added} new and ${w.updated} changed file(s). What another device added is there too.` : `Saved: ${w.added} new and ${w.updated} changed file(s).`)
            } catch (err) { failed(el.prog, err); if (fileGone(err)) picker.value = ''; add.disabled = false }
        }
    } catch (err) { if (turn === latest) wrong(err, () => open(entry, '', previous)) }
    finally { if (turn === latest) opening = false }
}

// at the end, because open() needs what stands above it. The mark on this entry of the history is only "a vault was opening here", and no key: after a reload by the browser the page says what happened (Issues__Send #1291)
if (!guest && history.state?.opening) { history.replaceState(null, ''); status(el.prog, 'The vault that was opening here is gone with the new load of the page. Open it again from the link or the message that you got.') }
if (guest) history.replaceState({ opening: true }, '')
if (guest) { const kept = entries().find(e => e.value === guest.value), entry = kept ?? guest; if (kept) { guest = null; render() } open(entry).then(() => { const title = el.box.querySelector('h2'); if (title) { title.tabIndex = -1; title.focus() } }) }
