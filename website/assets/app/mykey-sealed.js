/* mykey-sealed.js: "Your key" on /keys/ inside an account of #507 (security's must 5, plan C). Outside an account, mykey.js does it as before.
 *
 * The key is made at the first press, sealed into the account's keyring file with eight words and a recovery code (sealed-key.mjs), and only its
 * public half is kept in the clear. This page opens it for itself when it needs it. The words and the code are shown once, typed back only to
 * open it, cleared from the fields at once, and kept in no long-lived variable, in no address, file name or log. A key whose clear copy this page
 * has not checked against the sealed one is not given out to share. An account of one tab has its key in this page's memory only. */
import { h, copy, errorText, status } from './ui.js'
import * as S from './sealed-key.mjs'
import { makeWords } from '../secret/keyring.mjs'
import { canPasskey, register, prfFor } from './passkey.mjs'

const button = (kind, text, onclick, more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)
const day = iso => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export async function sealedKey({ send, box, account, counted = () => {} }) {
    const storage = account.storage, onlyHere = !account.keys
    let open = null                                                             // the key opened in this page: { fingerprint, publicText, privateKey }
    const progress = h('p', { id: 'key-says', class: 'progress', role: 'status' })
    const failed = e => status(progress, errorText(e), 'error')
    const show = (...inside) => { box.replaceChildren(h('div', { class: 'card my-key', id: 'sealed-key' }, ...inside, progress)); box.querySelector('h3')?.setAttribute('tabindex', '-1') }
    const focus = () => box.querySelector('h3')?.focus()

    function shareable(k) {
        const copyKey = button('secondary', 'Copy the key as text', () => copy(k.publicText, copyKey), { id: 'copy-key' })
        return [h('dl', { class: 'kv' }, h('dt', {}, 'Fingerprint'), h('dd', { class: 'mono', id: 'my-print' }, k.fingerprint)), row(copyKey),
            h('p', { class: 'muted' }, 'Give this to the person who wants to send you something. Only your key opens what they encrypt for it.')]
    }

    function draw(said = '', kind = 'ok') {
        if (onlyHere) {
            counted(open ? 1 : 0)
            if (open) show(h('h3', {}, 'Your key, in this page only'), h('p', {}, 'It goes when you leave or reload this page, and with it whatever was encrypted for it. That is what an account of one tab is for.'), ...shareable(open))
            else show(h('h3', {}, 'Your key'), h('p', {}, 'In an account of this tab, your key lives in this page only: it goes when you leave or reload the page.'), row(button('', 'Make a key for this page', async () => { open = await S.makeOnlyHere(send); draw('Made, in this page only.'); focus() }, { id: 'make-key' })))
        } else if (!S.hasFile(storage)) { counted(0); return start() }
        else {
            const [k] = S.publicParts(storage); counted(k ? 1 : 0)
            if (open && S.checked(open.fingerprint)) show(h('h3', {}, 'Your key'), h('p', {}, 'Open in this page, and checked against your sealed keyring.'), ...shareable(open), addPasskey())
            else show(h('h3', {}, 'Your key'), h('p', { id: 'not-checked' }, `Sealed. Not checked in this page since it was made on ${day(k?.created)}: open it to check it, and to share it.`),
                h('dl', { class: 'kv' }, h('dt', {}, 'Fingerprint'), h('dd', { class: 'mono' }, k?.fingerprint ?? '')), unlockForm())
        }
        if (said) status(progress, said, kind)
    }

    /** One more way to open it: a passkey of this device. The words are asked for again at that moment, as keyring.mjs wants for a new way. */
    function addPasskey() {
        if (!canPasskey()) return ''
        const words = h('input', { type: 'text', id: 'again-words', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none' })
        const add = button('secondary', 'Add the passkey', async () => {
            add.disabled = true
            try { const { credentialId } = await register({ name: 'Your Send' }); const { prf } = await prfFor({ ...S.passkeys(storage), ids: [credentialId] }); await S.addPasskey({ storage, secret: { kind: 'words', words: words.value }, credentialId, prf, name: 'Passkey of this device' }); words.value = ''; draw('Added: this device can open your key with its passkey now.') }
            catch (e) { words.value = ''; add.disabled = false; failed(e.code === 'wrong' || e.code === 'wrong-way' ? new Error('Those words did not open your key, so no passkey was added.') : e) }
        }, { id: 'add-passkey' })
        return h('details', { id: 'passkey-add' }, h('summary', {}, 'Open it with a passkey of this device too'),
            h('p', {}, 'Your face, your finger or the PIN of this device, in place of the words. The words and the recovery code still work.'),
            h('label', { for: 'again-words' }, 'Your eight words, once more'), words, row(add))
    }

    function unlockForm() {
        const words = h('input', { type: 'text', id: 'unlock-words', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none' })
        const code = h('input', { type: 'text', id: 'unlock-code', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters' })
        const go = async (secret, field) => {
            try { const keys = await S.unlock({ storage, secret: secret() }); open = keys[0]; field.value = ''; draw('Opened and checked, in this page only.'); focus() }
            catch (e) { field.value = ''; failed(e.code === 'EPUBLIC' ? e : new Error(e.code === 'mistyped' ? 'That recovery code is not complete. Check it, and type it again.' : 'That did not open your key. Check the words, and their order.')) }
        }
        const enter = (input, run) => input.addEventListener('keydown', e => { if (e.key === 'Enter') run() })
        const byWords = () => go(() => ({ kind: 'words', words: words.value }), words), byCode = () => go(() => ({ kind: 'recovery', code: code.value }), code)
        enter(words, byWords); enter(code, byCode)
        const { ids } = S.passkeys(storage), byPasskey = ids.length && canPasskey() && button('', 'Open with your passkey', async () => {
            try { const keys = await S.unlock({ storage, secret: { kind: 'passkey', ...await prfFor(S.passkeys(storage)) } }); open = keys[0]; draw('Opened with your passkey and checked, in this page only.'); focus() } catch (e) { failed(e) }
        }, { id: 'open-passkey' })
        return h('div', { id: 'unlock-key' }, byPasskey ? [h('p', { class: 'muted' }, 'This page, Keys on send.sgit.ai, asks your passkey to open your key.'), row(byPasskey)] : '',
            h('label', { for: 'unlock-words' }, 'Your eight words'), words, row(button('', 'Open my key', byWords, { id: 'open-key' })),
            h('details', {}, h('summary', {}, 'Use the recovery code instead'), h('label', { for: 'unlock-code' }, 'Your recovery code'), code, row(button('secondary', 'Open with the code', byCode, { id: 'open-code' }))))
    }

    function start() {
        show(h('h3', {}, 'Your key'), h('p', {}, 'So that somebody can send you something that only you can open. In your account the key is kept sealed: it opens with eight words that you write down, and with a recovery code if you lose them. Nobody else has them, not even us.'),
            row(button('', 'Make my key', choose, { id: 'make-key' })))
    }

    function choose() {
        let words = makeWords(send.words.WORDS)
        const done = h('input', { type: 'checkbox', id: 'wrote-words' }), seal = button('', 'Seal my key', async () => {
            seal.disabled = true; status(progress, 'Making your key…')
            try { const made = await S.make({ send, storage, way: { kind: 'words', words } }); words = null; open = made.key; code(made.recovery) }
            catch (e) { seal.disabled = false; failed(e) }
        }, { id: 'seal-key', disabled: true })
        done.addEventListener('change', () => { seal.disabled = !done.checked })
        show(h('h3', {}, 'Your eight words'), h('ol', { id: 'words', class: 'mono' }, words.split(' ').map(w => h('li', {}, w))),
            h('p', {}, 'Write them down, on paper, in this order. You type them when this browser opens your key. They are not kept anywhere: we cannot show them again.'),
            h('p', {}, h('label', {}, done, ' I wrote them down')), row(seal, button('secondary', 'Not now', () => draw(), { id: 'not-now' })))
        focus()
    }

    function code(text) {
        show(h('h3', {}, 'Your recovery code'), h('p', { class: 'mono', id: 'recovery' }, text),
            h('p', {}, 'Write it down too, and keep it apart from the words. It opens your key if you lose the words. It is shown only now, and kept nowhere.'),
            row(button('', 'I wrote it down', () => { draw('Your key is made and sealed. It is open in this page.'); focus() }, { id: 'wrote-code' })))
        focus()
    }

    draw()
}
