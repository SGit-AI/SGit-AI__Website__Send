/* send-vault-key.mjs: "Send it as a vault key" (Issues__Send #536). send.js loads it when the box for one person holds only something that looks like a vault key.
 * With the tick, what is sealed is the text of the kind sgit.vault-key/1 (../secret/says.mjs) in the place of the bare key, and the picture says "A vault key for you". Without it
 * nothing changes. It is never offered for a picture that anybody can open: such a picture would give the vault away and say so.
 *
 * A vault key does not say on which server its vault is, so the person chooses that. Nothing is asked of a server here, and nothing is kept. */
import { h } from './ui.js'
import { ENDPOINTS } from './api.js'
import { writeSays, readSays } from '../secret/says.mjs'
import { VAULT_KEY } from '../secret/templates.mjs'
import { canChange } from '../secret/vault-card.mjs'
import { fits } from '../secret/name-rule.mjs'

const KIND = 'sgit.vault-key/1'
/** place: the element that this stands under. endpoint: the server that this browser uses. changed(): the picture has to be made again. */
export function start(place, endpoint, changed) {
    const servers = [...new Set([endpoint, ...ENDPOINTS.map(e => e.endpoint)])].filter(s => s.startsWith('https://'))
    const tick = h('input', { type: 'checkbox', id: 'as-vault-key' })
    const server = h('select', { id: 'vault-key-server' }, servers.map(s => h('option', { value: s, translate: 'no' }, new URL(s).host)))
    const name = h('input', { type: 'text', id: 'vault-key-name', maxlength: '40', autocomplete: 'off', translate: 'no' })
    const reads = h('p', { class: 'muted', id: 'vault-key-reads' }, 'This key can change the vault. If they only need to read it, send its read key instead.')
    const more = h('div', { id: 'vault-key-more' }, h('label', { for: 'vault-key-server' }, 'The server of the vault'), server, h('label', { for: 'vault-key-name' }, 'A name for the vault, if you like'), name,
        h('p', { class: 'muted' }, 'The picture says "A vault key for you". Everybody who sees the picture can read that. Only the key of the person you chose opens it.'), reads)
    const node = h('div', { id: 'vault-key-offer' }, h('label', { class: 'check' }, tick, ' Send it as a vault key'), h('p', { class: 'muted' }, 'They see what it is, can open the vault with one press, and the key stays covered.'), more)
    more.hidden = node.hidden = true; place.after(node)
    /** What is sealed for this text, or null when it is no vault key. The name is made to fit, as a name on a card is. */
    const made = text => { const called = fits(name.value); try { return writeSays(KIND, { key: text.trim(), server: server.value, ...(called ? { name: called } : {}) }) } catch { return null } }
    tick.addEventListener('change', () => { more.hidden = !tick.checked; changed() }); server.addEventListener('change', changed); name.addEventListener('input', changed)
    return {
        /** on: may it be offered now? text: what stands in the box. When it is not offered any more, the tick goes too, so that it never comes back unseen. */
        show(on, text) {
            const is = on && servers.length > 0 && made(text) !== null
            if (!is && !node.hidden) { tick.checked = false; more.hidden = true; name.value = '' }
            node.hidden = !is; reads.hidden = !is || !canChange(text.trim())
        },
        /** What goes in the place of this text, or null: it goes as it is. */
        now(text) { const t = !node.hidden && tick.checked ? made(text) : null; return t && readSays(t).known ? { text: t, template: VAULT_KEY } : null },
    }
}
