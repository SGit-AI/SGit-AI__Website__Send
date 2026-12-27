/* mykey-legacy.js: /keys/ in an identity whose key is still sealed with words from before (Issues__Send #605). No words are asked for any more:
 * who still has them opens the key once, and it is kept the new way (sealed-key.mjs move); or the key is removed and a new one is made, with no words. */
import { h, sure } from './ui.js'
import { myKeys, leaves } from './keystore.js'
import * as S from './sealed-key.mjs'
import { sealedForm } from './sealed-form.js'
import { firstKey, LOSS, LEAVES, CODE } from './mykey.js'

/** done(): the page draws the key the new way. */
export function legacyKey({ send, box, account, done }) {
    const storage = account.storage, [shown] = S.publicParts(storage), says = h('p', { class: 'progress', role: 'status', id: 'legacy-says' })
    const failed = e => { says.textContent = e.message; says.className = 'progress error' }
    const remove = h('button', { class: 'btn danger', type: 'button', id: 'legacy-remove', onclick: async () => {
        if (!sure('Remove this key and make a new one?\n\nEverything encrypted for this key can never be opened again. Contacts need your new card.')) return
        remove.disabled = true
        try { await firstKey(send); S.removeSealed(storage); await done() } catch (e) { failed(e); remove.disabled = false }          // the new key first, then the sealed file and its public copy (security)
    } }, 'Remove this key and make a new one')
    box.replaceChildren(h('div', { class: 'card my-key', id: 'legacy-key' }, h('h3', {}, 'Your key, sealed with words from before'),
        shown ? h('p', { class: 'mono' }, shown.fingerprint) : '',
        h('p', {}, 'Keys are no longer sealed with words. If you still have the words, open it once here, and it is kept the new way. If not, remove it and make a new one.'),
        h('details', { id: 'legacy-words' }, h('summary', {}, 'I still have the words'), sealedForm({ storage, page: 'Keys', failed, opened: async () => done(), run: ({ secret }) => S.move({ send, storage, secret, put: e => myKeys.put(e), extractable: leaves() }) })),
        h('p', { class: 'row-actions' }, remove), h('p', {}, LEAVES, ' ', CODE), h('p', { class: 'muted' }, LOSS), says))
}
