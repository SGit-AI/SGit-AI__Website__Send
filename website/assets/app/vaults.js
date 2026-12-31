/* vaults.js: the vaults this browser holds the keys for. Create one, open one, add files, see the history, and
 * share it with its read key as a link and a QR code. The vault key never leaves the keyring; the read key is the
 * one that may be shared. Publishing uses compare-and-swap, so two devices never overwrite each other. */
import { loadApi, settings, openUrl } from './api.js'
import { $, h, bytesLabel, saveAs, button, copyButton, row, status, failed, fileGone, qrOf } from './ui.js'
import { vaultRows } from './vault-list.mjs'
import { tooLarge, writeAll } from './size.js'

const muted = (...text) => h('span', { class: 'muted' }, ...text)

const send = await loadApi()
const cfg = settings(send)
const el = { list: $('#vault-list'), prog: $('#progress'), box: $('#vault-box'), create: $('#create-form'), token: $('#token-notice') }
if (!cfg.token) { el.token.classList.remove('hidden'); $('#create').setAttribute('aria-describedby', 'token-notice') }          // said before Create, and read with it (a usability round: Create was pressed with no key, and only the error said why)

let guest = arrived()          // a vault that somebody was looking at on /open/, and has not kept
render()

/** The vault that "Open in Vaults" sent here. It is taken out of the storage first, so that it opens once and stays nowhere. */
function arrived() {
    let e; try { const at = 'send.sgit.ai.vault-to-open'; e = sessionStorage.getItem(at); sessionStorage.removeItem(at); e = JSON.parse(e) } catch { return null }
    const kinds = send.KEYRING_KINDS, text = x => typeof x === 'string' && x.length < 400; return e && [kinds.VAULT_KEY, kinds.READ_KEY].includes(e.kind) && [e.value, e.label, e.vaultId].every(text) && e.endpoint === cfg.endpoint ? { kind: e.kind, label: e.label, value: e.value, vaultId: e.vaultId, endpoint: cfg.endpoint } : null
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
        : guest ? [h('li', {}, h('strong', { translate: 'no' }, guest.label), ' ', muted('Open below, and not in your keys yet.'))] : [h('li', { class: 'muted' }, 'No vaults on this device yet. Create one below, or ', h('a', { href: '/open/' }, 'open a read key'), ' and keep it.')]))
}

el.create.addEventListener('submit', async e => {
    e.preventDefault()
    const name = $('#new-name').value.trim() || `Vault ${new Date().toISOString().slice(0, 10)}`
    try {
        $('#create').disabled = true
        status(el.prog, 'Loading the library, deriving keys, writing the first commit…')
        await send.vault.ready()
        const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
        const { vault, vaultKey, readKey } = await send.vault.createVault(sg, { name })
        const entry = cfg.ring.add({ kind: send.KEYRING_KINDS.VAULT_KEY, label: name, value: vaultKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
        cfg.ring.add({ kind: send.KEYRING_KINDS.READ_KEY, label: `${name} (read)`, value: readKey, vaultId: vault.vaultId, endpoint: cfg.endpoint })
        status(el.prog, `Created "${name}". Its vault key is in your keys; keep a copy somewhere safe, there is no reset.`, 'ok')
        render(); open(entry)
    } catch (err) { failed(el.prog, err) }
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
    try {
        status(el.prog, previous === null ? 'Opening…' : 'Checking the file list…')
        await send.vault.ready()
        const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
        const v = entry.kind === send.KEYRING_KINDS.READ_KEY ? await send.vault.openReadOnly(sg, entry.value) : await send.vault.openVault(sg, entry.value)
        const readKey = v.writable ? await send.vault.readKeyOf(v) : entry.value
        const files = await send.vault.listAll(v)
        const log = v.writable ? await send.vault.history(v, { limit: 20 }) : []
        if (turn !== latest) return
        if (previous !== null) keep = previous === fileList(files) ? 'File names and sizes are the same.' : 'The file list has changed.'
        status(el.prog, keep, keep ? 'ok' : '')
        const link = send.link.vaultLink({ openUrl: openUrl(), credential: readKey })
        const picker = h('input', { id: 'add-files', type: 'file', multiple: true, 'aria-label': 'Files to add' }), add = button('Encrypt, commit and publish', put, '', { id: 'add' })
        // Read focus after the reply. Someone may have tabbed to Save while waiting.
        const active = previous === null ? null : document.activeElement
        let target
        const save = f => {
            const control = button('Save', async () => { try { saveAs(new Uint8Array(await send.vault.readFile(v, f.folder, f.name)), f.name) } catch (err) { failed(el.prog, err) } })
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
                        c.message ? [c.message, ' '] : '', h('span', { class: 'mono' }, String(c.id).slice(0, 24)))))]),
                h('div', {}, h('h3', {}, 'Share, read only'),
                    h('p', { class: 'link' }, h('a', { href: link, target: '_blank', rel: 'noopener' }, link)),
                    row(copyButton(link, 'Copy link', ''), copyButton(readKey, 'Copy read key')), qrOf(send, link),
                    h('p', { class: 'muted' }, 'Whoever has this can read everything in the vault, every version too, and can change nothing. ', h('code', { class: 'mono' }, `sgit clone ${readKey}`), ' on a laptop gets the same.'),
                    v.writable && h('p', { class: 'muted' }, 'The vault key is in ', h('a', { href: '/keys/' }, 'your keys'), ' and in no link on this page.'))))
        if (restore) (target ?? again).focus()
        async function put() {
            const picked = [...picker.files]
            if (!picked.length) return
            const large = tooLarge(send, picked)          // the real server refuses it, and the browser says no more than "Failed to fetch"
            if (large) return status(el.prog, `${large.name} is ${bytesLabel(large.size)}. A file has to be under 4 MB, also in a vault. Nothing was added.`, 'error')
            try {
                add.disabled = true
                status(el.prog, `Encrypting ${picked.length} file(s) and committing…`)
                const w = await writeAll(send, v, picked)
                status(el.prog, 'Publishing with compare-and-swap…')
                const p = await send.vault.publish(v)
                open(entry, `Committed ${w.added} new and ${w.updated} updated file(s)${p.merged ? ', merged with another device\'s commits' : ''}.`)
            } catch (err) { failed(el.prog, err); if (fileGone(err)) picker.value = ''; add.disabled = false }
        }
    } catch (err) { if (turn === latest) failed(el.prog, err) }
    finally { if (turn === latest) opening = false }
}

// at the end, because open() needs what stands above it
if (guest) { const kept = entries().find(e => e.value === guest.value), entry = kept ?? guest; if (kept) { guest = null; render() } open(entry).then(() => { const title = el.box.querySelector('h2'); if (title) { title.tabIndex = -1; title.focus() } }) }
