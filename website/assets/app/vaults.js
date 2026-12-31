/* vaults.js: the vaults this browser holds the keys for. Create one, open one, add files, see the history, and
 * share it with its read key as a link and a QR code. The vault key never leaves the keyring; the read key is the
 * one that may be shared. Publishing uses compare-and-swap, so two devices never overwrite each other. */
import { loadApi, settings, openUrl } from './api.js'
import { $, h, bytesLabel, saveAs, button, copyButton, row, status, failed, qrOf } from './ui.js'
import { vaultRows } from './vault-list.mjs'
import { tooLarge, writeAll } from './size.js'

const muted = (...text) => h('span', { class: 'muted' }, ...text)

const send = await loadApi()
const cfg = settings(send)
const el = { list: $('#vault-list'), prog: $('#progress'), box: $('#vault-box'), create: $('#create-form'), token: $('#token-notice') }
if (!cfg.token) { el.token.classList.remove('hidden'); $('#create').setAttribute('aria-describedby', 'token-notice') }          // said before Create, and read with it (a usability round: Create was pressed with no key, and only the error said why)

render()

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
        : [h('li', { class: 'muted' }, 'No vaults on this device yet. Create one below, or ', h('a', { href: '/open/' }, 'open a read key'), ' and keep it.')]))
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

async function open(entry, keep = '') {
    try {
        status(el.prog, 'Opening…')
        await send.vault.ready()
        const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
        const v = entry.kind === send.KEYRING_KINDS.READ_KEY ? await send.vault.openReadOnly(sg, entry.value) : await send.vault.openVault(sg, entry.value)
        const readKey = v.writable ? await send.vault.readKeyOf(v) : entry.value
        const files = await send.vault.listAll(v)
        const log = v.writable ? await send.vault.history(v, { limit: 20 }) : []
        status(el.prog, keep, keep ? 'ok' : '')
        const link = send.link.vaultLink({ openUrl: openUrl(), credential: readKey })
        const picker = h('input', { id: 'add-files', type: 'file', multiple: true, 'aria-label': 'Files to add' }), add = button('Encrypt, commit and publish', put, '', { id: 'add' })
        const save = f => button('Save', async () => { try { saveAs(new Uint8Array(await send.vault.readFile(v, f.folder, f.name)), f.name) } catch (err) { failed(el.prog, err) } })
        el.box.replaceChildren(h('h2', {}, v.name || entry.label, ' ', h('span', { class: `sg-status ${v.writable ? 'sg-status-proposed' : 'sg-status-shipped'}` }, v.writable ? 'read and write' : 'read only')),
            h('div', { class: 'two' },
                h('div', {}, h('h3', {}, 'Files'),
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
            } catch (err) { failed(el.prog, err); add.disabled = false }
        }
    } catch (err) { failed(el.prog, err) }
}
