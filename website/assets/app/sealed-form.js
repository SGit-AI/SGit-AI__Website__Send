/* sealed-form.js: the form that opens the sealed key of an account, in the page that needs it (Issues__Send #507, security's plan C): with the
 * passkey of this device, the eight words, or the recovery code. Used by /keys/ (mykey-sealed.js) and by what opens something sent to that key
 * (unlock.js). The fields are cleared after each try; a key whose clear copy differs from the sealed one is refused (sealed-key.mjs). */
import { h } from './ui.js'
import * as S from './sealed-key.mjs'
import { canPasskey, prfFor } from './passkey.mjs'

const button = (kind, text, onclick, more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)

/** storage: the account's. page: the name of the page that asks, said beside the passkey. opened(keys, how), failed(error). */
export function sealedForm({ storage, page, opened, failed }) {
    const words = h('input', { type: 'text', id: 'unlock-words', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none' })
    const code = h('input', { type: 'text', id: 'unlock-code', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters' })
    const go = async (secret, field, how) => {
        let keys
        try { keys = await S.unlock({ storage, secret: await secret() }) }
        catch (e) { if (field) field.value = ''; return failed(e.code === 'EPUBLIC' || e.code === 'ECANCEL' || e.code === 'ENOPRF' ? e : new Error(e.code === 'mistyped' ? 'That recovery code is not complete. Check it, and type it again.' : 'That did not open your key. Check the words, and their order.')) }
        if (field) field.value = ''
        try { await opened(keys, how) } catch (e) { failed(e) }          // after a good unlock, a fault is said as it is, never as wrong words (security round 150)
    }
    const enter = (input, run) => input.addEventListener('keydown', e => { if (e.key === 'Enter') run() })
    const byWords = () => go(() => ({ kind: 'words', words: words.value }), words, 'words'), byCode = () => go(() => ({ kind: 'recovery', code: code.value }), code, 'code')
    enter(words, byWords); enter(code, byCode)
    const byPasskey = S.passkeys(storage).ids.length && canPasskey() && button('', 'Open with your passkey', () => go(async () => ({ kind: 'passkey', ...await prfFor(S.passkeys(storage)) }), null, 'passkey'), { id: 'open-passkey' })
    return h('div', { id: 'unlock-key' }, byPasskey ? [h('p', { class: 'muted' }, `This page, ${page} on send.sgit.ai, asks your passkey to open your key.`), row(byPasskey)] : '',
        h('label', { for: 'unlock-words' }, 'Your eight words'), words, row(button('', 'Open my key', byWords, { id: 'open-key' })),
        h('details', {}, h('summary', {}, 'Use the recovery code instead'), h('label', { for: 'unlock-code' }, 'Your recovery code'), code, row(button('secondary', 'Open with the code', byCode, { id: 'open-code' }))))
}
