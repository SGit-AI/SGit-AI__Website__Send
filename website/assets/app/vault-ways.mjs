/* vault-ways.mjs: what one can do with a vault key that came for one person on /open/ (Issues__Send #536): open the vault here, or in a new window. open.js loads it with the card
 * of the key (../secret/vault-card.mjs), and only for a message that this person's own key opened: never for a picture that anybody can open, and never with the key of a test agent.
 *
 * Both ways are pages of ours. So there is no frame of another site, the policy of the page stays as it is, and the key is in no address:
 *   here            the vault is read in this page, as for a link with a read key, and its files stand in a list. Only read, also when the key can change the vault
 *   a new window    /vaults/, which gets the key through the storage of that window: a window that this one opens begins with a copy of it. It is taken out of this one at once, and
 *                   /vaults/ takes it out before anything else (vaults.js, arrived). Nothing keeps the key, until the person says so there
 *
 * The server in the message is compared with the one that this browser uses, and is never asked because the message names it. For any other server there is only the key.
 * The names of the files are the words of whoever wrote the vault: text only. */
import { h, button, row, status, failed, late, saveAs, bytesLabel, ofFile, ourPage } from './ui.js'
import { canChange } from '../secret/vault-card.mjs'

const AT = 'send.sgit.ai.vault-to-open'
const originOf = address => { try { return new URL(address).origin } catch { return '' } }

/** fields: from vaultKeyIn. cfg: settings() of api.js. Gives { node, forget }: forget takes the list off the page and lets go of the key. */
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
            const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: '' })          // to read, no access key is needed, and so none goes along. The name of a branch is given, as on /kept/: so the API writes none into this browser, and the server sees no name of it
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
