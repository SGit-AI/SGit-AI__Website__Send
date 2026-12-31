/* app/sealed-form.js, with its comments: website/assets/app/sealed-form.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'
import * as S from './sealed-key.mjs'
import { canPasskey, prfFor } from './passkey.mjs'

const button = (kind, text, onclick, more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)

export function sealedForm({ storage, page, opened, failed, run = S.unlock }) {          // run: what opens it; S.move to keep it the new way (#605)
    const words = h('input', { type: 'text', id: 'unlock-words', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none' })
    const code = h('input', { type: 'text', id: 'unlock-code', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters' })
    const go = async (secret, field, how) => {
        try { const keys = await run({ storage, secret: await secret() }); if (field) field.value = ''; await opened(keys, how) }
        catch (e) { if (field) field.value = ''; failed(e.code === 'EPUBLIC' || e.code === 'ECANCEL' || e.code === 'ENOPRF' ? e : new Error(e.code === 'mistyped' ? 'That recovery code is not complete. Check it, and type it again.' : 'That did not open your key. Check the words, and their order.')) }
    }
    const enter = (input, run) => input.addEventListener('keydown', e => { if (e.key === 'Enter') run() })
    const byWords = () => go(() => ({ kind: 'words', words: words.value }), words, 'words'), byCode = () => go(() => ({ kind: 'recovery', code: code.value }), code, 'code')
    enter(words, byWords); enter(code, byCode)
    const byPasskey = S.passkeys(storage).ids.length && canPasskey() && button('', 'Open with your passkey', () => go(async () => ({ kind: 'passkey', ...await prfFor(S.passkeys(storage)) }), null, 'passkey'), { id: 'open-passkey' })
    return h('div', { id: 'unlock-key' }, byPasskey ? [h('p', { class: 'muted' }, `This page, ${page} on send.sgit.ai, asks your passkey to open your key.`), row(byPasskey)] : '',
        h('label', { for: 'unlock-words' }, 'Your eight words'), words, row(button('', 'Open my key', byWords, { id: 'open-key' })),
        h('details', {}, h('summary', {}, 'Use the recovery code instead'), h('label', { for: 'unlock-code' }, 'Your recovery code'), code, row(button('secondary', 'Open with the code', byCode, { id: 'open-code' }))))
}
