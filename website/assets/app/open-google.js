/* open-google.js: open a file that is in the sender's own Google Drive. The browser fetches the locked file from Google,
 * with no account and no sign-in, and unlocks it here. Google is contacted only when the person presses the button. */
import { make, bytesLabel, saveAs, status, errorText } from './ui.js'
import * as google from './google.js'

/** The bytes and the name. `key` is what came after the slash in the link, or what the person typed. */
export async function unlock(send, bytes, key) {
    const plain = await send.crypto.decryptBytes(await send.crypto.importKey(key, ['decrypt']), bytes)
    const { meta, bytes: inside } = send.envelope.unwrap(plain)
    return { filename: meta.filename || '', bytes: inside }
}

export function openGoogle({ send, el, link: { fileId, key } }) {
    const only = (kind, words) => el.box.replaceChildren(make('p', { className: kind }, words))
    if (!fileId) return only('sg-danger', 'A piece of this link is missing. Copy the whole link again, or ask the sender for it.')
    if (!google.configured()) return only('sg-note', 'This link leads to a file in the sender\'s own Google Drive. Send cannot open those yet: this way is coming.')
    const button = make('button', { id: 'get', className: 'btn', type: 'button' }, 'Fetch and unlock'), result = make('div', { id: 'got' })
    const box = make('input', { id: 'key', type: 'text', className: 'mono', autocomplete: 'off' })
    el.box.replaceChildren(
        make('h2', {}, 'A locked file, in the sender\'s own Google Drive'),
        make('p', {}, 'Your browser fetches it from Google and unlocks it here. You need no account. We are not in between: Google sees a visit from your internet address, and not the name of the file or the key.'),
        ...(key ? [] : [make('label', { htmlFor: 'key' }, 'The key, which travelled separately'), box]),
        make('p', { className: 'row-actions' }, button),
        make('p', { className: 'muted' }, 'Beta: this way has not been reviewed for security yet. Open a file only when you know who sent it.'),
        result)
    button.addEventListener('click', async () => {
        const typed = key || box.value.trim()
        if (!typed) { status(el.prog, 'Type or paste the key first. The sender has it.', 'error'); box.focus(); return }
        button.disabled = true
        try {
            status(el.prog, 'Fetching the locked file from Google…')
            const locked = await google.get(fileId, { onProgress: n => status(el.prog, `Fetching the locked file from Google: ${bytesLabel(n)}`) })
            status(el.prog, 'Unlocking it in this browser…')
            const got = await unlock(send, locked, typed), name = got.filename || 'file.bin', save = () => saveAs(got.bytes, name)
            status(el.prog, `Unlocked ${bytesLabel(got.bytes.length)}: ${got.filename || 'a file with no name inside'}.`, 'ok')
            save()
            const again = make('button', { id: 'save-again', className: 'btn secondary', type: 'button' }, 'Save again')
            again.addEventListener('click', save)
            result.replaceChildren(make('p', { className: 'sg-note' }, 'Saved as ', make('span', { className: 'mono' }, name), '. The name was inside the locked file, so Google never had it. ', again))
        } catch (e) { status(el.prog, errorText(e), 'error') }
        button.disabled = false
    })
}
