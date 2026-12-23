/* open-google.js: open a file that is in the sender's own Google Drive. The browser fetches the locked file from Google,
 * with no account and no sign-in, and unlocks it here. Google is contacted only when the person presses a button. A key that
 * is locked, with a passphrase or for one person, is opened first by unlock.js, as it is for every place. */
import { h, bytesLabel, saveAs, button, row, status, failed } from './ui.js'
import { unlockKeyPart } from './unlock.js'
import * as google from './google.js'

/** link: { fileId, key }, where key is what came after the slash. current: is the page still on this link? unlocked: called when the file was unlocked and saved. */
export async function openGoogle({ send, el, link: { fileId, key }, current, unlocked = () => {} }) {
    const only = (kind, words) => el.box.replaceChildren(h('p', { class: kind }, words))
    if (!fileId || (key && !send.link.parseKeyPart(key))) return only('sg-danger', 'A piece of this link is missing. Copy the whole link again, or ask the sender for it.')
    if (!google.configured()) return only('sg-note', 'This link leads to a file in the sender\'s own Google Drive. Send cannot open those yet.')
    const locked = !!(key && send.link.parseKeyPart(key).sealedKey)
    const field = h('input', { id: 'key', type: 'text', class: 'mono', autocomplete: 'off' }), place = h('div', { id: 'unlock' }), done = h('div', { id: 'got' })
    const get = button('Fetch and unlock', fetchIt, '', { id: 'get' }), getRow = row(get)
    getRow.classList.toggle('hidden', locked)
    el.box.replaceChildren(h('h2', {}, 'A locked file, in the sender\'s own Google Drive'),
        h('p', {}, 'Your browser fetches it from Google and unlocks it here. You need no account. We are not in between: Google sees a visit from your internet address, and not the name of the file or the key.'),
        key ? '' : h('label', { for: 'key' }, 'The key, which travelled separately'), key ? '' : field, place, getRow,
        h('p', { class: 'muted' }, 'Beta: no outside security review yet. Open a file only when you know who sent it.'), done)

    let keyString = null
    async function fetchIt() {
        if (!key && !field.value.trim()) { status(el.prog, 'Type or paste the key first. The sender has it.', 'error'); field.focus(); return }
        get.disabled = true
        try {
            const opened = keyString ?? field.value.trim()
            status(el.prog, 'Fetching the locked file from Google…')
            const bytes = await google.get(fileId, { onProgress: n => { if (current()) status(el.prog, `Fetching the locked file from Google: ${bytesLabel(n)}`) } })
            if (!current()) return
            status(el.prog, 'Unlocking it in this browser…')
            const got = await send.openFile(bytes, opened), name = got.filename || 'file.bin', save = () => saveAs(got.bytes, name)
            if (!current()) return
            status(el.prog, `Unlocked ${bytesLabel(got.bytes.length)}: ${got.filename || 'a file with no name inside'}.`, 'ok')
            save()
            done.replaceChildren(h('p', { class: 'sg-note' }, 'Saved as ', h('span', { class: 'mono' }, name), '. The name was inside the locked file, so Google never had it. ', button('Save again', save, 'secondary', { id: 'save-again' })))
            unlocked()
        } catch (e) { if (current()) failed(el.prog, e) }
        get.disabled = false
    }
    if (!key) return
    const { keyString: opened, asked } = await unlockKeyPart({ send, box: place, keyPart: key })
    if (!current()) return
    keyString = opened
    getRow.classList.remove('hidden')
    if (asked) await fetchIt()
    else if (locked) place.replaceChildren(h('p', { class: 'sg-note' }, 'This file is locked for one person, and the key is in this browser.'))
}
