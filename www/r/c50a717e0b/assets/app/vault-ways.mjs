/* app/vault-ways.mjs, with its comments: website/assets/app/vault-ways.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, row, status, failed, late, saveAs, bytesLabel, ofFile, ourPage } from './ui.js'
import { canChange } from '../secret/vault-card.mjs'

const AT = 'send.sgit.ai.vault-to-open'
const originOf = address => { try { return new URL(address).origin } catch { return '' } }

export function vaultWays({ send, cfg, fields }) {
    const says = h('p', { class: 'progress', id: 'vault-ways-says', role: 'status' }), list = h('div', { id: 'vault-here' })
    let credential = fields.key, turn = 0
    const forget = () => { turn++; credential = ''; list.replaceChildren(); status(says, '') }
    if (originOf(cfg.endpoint) !== fields.server) return { forget, node: h('div', { id: 'vault-ways' }, h('p', { class: 'muted', id: 'vault-elsewhere' }, 'This vault is on another server than the one that this browser uses, so this page does not open it. Copy the key, or choose the server in ', h('a', { href: '/settings/' }, 'Settings'), '.')) }

    const here = button('Open the vault here', async () => {
        const mine = ++turn; here.disabled = true; status(says, 'Getting the list…')
        const ends = late(text => { if (mine === turn) status(says, text) })
        try {
            await send.vault.ready()
            const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: '' })
            const v = canChange(credential) ? await send.vault.openVault(sg, credential, { cloneBranch: 'only-looks' }) : await send.vault.openReadOnly(sg, credential), files = await send.vault.listAll(v)
            ends(); if (mine !== turn) return
            const take = f => { const b = button('Save the file', async () => {
                b.disabled = true; status(says, '')
                try { const got = new Uint8Array(await send.vault.readFile(v, f.folder, f.name)); if (mine === turn) saveAs(got, f.name) } catch (e) { if (mine === turn) failed(says, ofFile(e, f.size)) }
                b.disabled = false
            }, 'secondary', { 'aria-label': `Save the file: ${f.path}` }); return b }
            const title = h('h3', { tabindex: '-1', id: 'vault-here-title' }, 'In this vault')
            list.replaceChildren(title, h('ul', { class: 'list', id: 'vault-files' }, files.length ? files.map(f => h('li', {}, h('span', { class: 'mono', translate: 'no' }, f.path), ' ', h('span', { class: 'muted' }, bytesLabel(f.size || 0)), ' ', take(f))) : h('li', { class: 'muted' }, 'No files yet.')))
            status(says, ''); title.focus({ preventScroll: true })
        } catch (e) { ends(); if (mine === turn) { failed(says, e); here.disabled = false } }
    }, '', { id: 'vault-open-here' })

    const window_ = button('Open it in a new window', () => {
        const entry = { kind: canChange(credential) ? send.KEYRING_KINDS.VAULT_KEY : send.KEYRING_KINDS.READ_KEY, label: credential.split(':')[1], value: credential, vaultId: credential.split(':')[1], endpoint: cfg.endpoint }
        let opened = null
        try { sessionStorage.setItem(AT, JSON.stringify(entry)); opened = window.open(ourPage('/vaults/'), '_blank') } catch { /* no storage: said below */ } finally { try { sessionStorage.removeItem(AT) } catch { /* no storage */ } }
        if (opened) { try { opened.opener = null } catch { /* it has none */ } status(says, 'It is open in a new window. That page keeps the key only if you say so there.', 'ok') }
        else status(says, 'Your browser did not open a new window. Allow it for this page and press once more, or open the vault here.', 'error')
    }, 'secondary', { id: 'vault-open-window' })
    return { forget, node: h('div', { id: 'vault-ways' }, row(here, window_), says, list) }
}
