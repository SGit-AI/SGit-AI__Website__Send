/* vault-card.mjs: a vault key that was opened (Issues__Send #538 step 4a, #536). The text of a secret with the template SAYS is read by says.mjs; when it is
 * a vault key, the page shows this card in the place of the plain text: what it is, its name, server and note as text, "Show the key", "Copy the key", and,
 * when whoever has the picture can open it, one sentence that says so.
 *
 * Everything that came with the message is put on the page with textContent only, and nothing of it becomes a link, an address or the words on a button:
 * the buttons and their words are this file's own. The server is plain text. For a key that came for one person, /open/ puts the two ways to open the vault under this card (../app/vault-ways.mjs, #536).
 * The key stays out of sight until "Show the key" is pressed; "Copy the key" works without that. */
import { readSays } from './says.mjs'
import { SAYS } from './templates.mjs'

/** The fields of a vault key, or null: only a secret with the template SAYS (a pair ends it in its mark, #522 c) whose text says.mjs reads as a vault key. */
export function vaultKeyIn(template, text) {
    if (String(template ?? '').replace(/-[a-hj-km-np-z2-9]{4}$/, '') !== SAYS.id) return null
    const r = readSays(text)
    return r.known && r.kind === 'sgit.vault-key' ? r.fields : null
}

/** What the key can do is read from the key, never from a field (#536): a vault key reads and changes, a read key only reads. */
export const canChange = key => /^(?:sgit_private_vault_)?[a-z0-9]{24}:/.test(key)

/** The one sentence for a key that whoever has it can open, by what it came in; words: with a passphrase. */
export const ANYONE = Object.freeze({
    picture: 'Anybody who has this picture has the key too.',
    pair: 'Anybody who has both pictures has the key too.',
    link: 'Anybody who has this link has the key too.',
    text: 'Anybody who has this text has the key too.',
    words: 'Anybody who has it and the passphrase has the key too.',
})

const el = (tag, attrs = {}, text) => {
    const e = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
    if (text !== undefined) e.textContent = text
    return e
}

/** The card. fields: from vaultKeyIn. anyone: a key of ANYONE when whoever has it can open it, or null when it came for one person. */
export function vaultCard(fields, { anyone = null } = {}) {
    const card = el('section', { id: 'vault-key', class: 'vault-key', 'aria-labelledby': 'vault-key-title' })
    card.append(el('h2', { id: 'vault-key-title' }, 'A vault key'))
    card.append(el('p', { id: 'vault-key-can' }, canChange(fields.key) ? 'It can read and change this vault.' : 'It can only read this vault.'))
    const about = el('dl', { class: 'vault-key-about' })
    for (const [k, label] of [['name', 'Name of the vault'], ['server', 'Server'], ['note', 'Note from the sender']]) {
        if (!fields[k]) continue
        about.append(el('dt', {}, label), el('dd', { id: `vault-key-${k}`, translate: 'no' }, fields[k]))
    }
    card.append(about)
    let key = fields.key
    const text = el('code', { id: 'vault-key-text', class: 'vault-key-text', translate: 'no', tabindex: '0', 'aria-label': 'The key' }); text.hidden = true
    const status = el('p', { id: 'vault-key-status', class: 'status', role: 'status' })
    const showing = el('button', { type: 'button', class: 'btn', id: 'vault-key-show', 'aria-controls': 'vault-key-text', 'aria-expanded': 'false' }, 'Show the key')
    const copying = el('button', { type: 'button', class: 'btn second', id: 'vault-key-copy' }, 'Copy the key')
    showing.addEventListener('click', () => {
        const on = text.hidden
        text.textContent = on ? key : ''
        text.hidden = !on
        showing.textContent = on ? 'Cover the text' : 'Show the key'
        showing.setAttribute('aria-expanded', String(on))
        status.textContent = ''
    })
    copying.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(key); status.textContent = 'Copied. It stays on your clipboard until you copy something else.' }
        catch { status.textContent = 'Not copied. Press Show the key, and copy it from there.' }
    })
    const buttons = el('div', { class: 'pair vault-key-buttons' }); buttons.append(showing, copying)
    card.append(text, buttons, status)
    if (anyone && ANYONE[anyone]) card.append(el('p', { id: 'vault-key-anyone', class: 'note' }, ANYONE[anyone]))
    card.append(el('p', { class: 'note muted' }, 'The sender wrote the name, the server and the note, not us.'))
    card.forget = () => { key = ''; text.textContent = ''; text.hidden = true }
    return card
}
