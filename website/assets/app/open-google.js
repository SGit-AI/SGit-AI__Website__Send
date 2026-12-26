/* open-google.js: open a file that is in the sender's own Google Drive. The browser fetches the encrypted file from Google,
 * with no account and no sign-in, and opens it here. Google is contacted only when the person presses a button or gives us the picture of the file, and then it sees a
 * visit from their internet address, and not the name of the file or the key. The card itself is the one of every link: open-file.js. */
import { h, bytesLabel, status } from './ui.js'
import { openFile } from './open-file.js'
import * as google from './google.js'

/** link: { fileId, key }, where key is what came after the slash. The rest is as in open-file.js. broken: shows the box for a new link beside what is said. */
export async function openGoogle({ send, el, link: { fileId, key }, current, broken, ...card }) {
    const only = (kind, words) => { broken(); el.box.replaceChildren(h('p', { class: kind }, words)) }
    if (!fileId || (key && !send.link.parseKeyPart(key))) return only('sg-danger', 'A piece of this link is missing. Copy the whole link again, or ask the sender for it.')
    if (!google.configured()) return only('sg-note', 'This link leads to a file in the sender\'s own Google Drive. Send cannot open those yet.')
    let locked = null                                          // fetched once, also when the first key was wrong
    return openFile({
        send, el, current, ...card, keyPart: key, fallback: 'file.bin',
        words: 'It is encrypted, in the sender\'s own Google Drive. It opens in your browser.',
        state: !key && (async () => { const { size } = await google.about(fileId); return `It is there${size ? `, ${bytesLabel(size)}` : ''}, encrypted.` }),
        noKey: () => status(el.prog, 'Type or paste the key first. The sender has it.', 'error'),
        async get(keyString) {
            status(el.prog, 'Getting it from the sender\'s Google Drive…')          // said before Google is asked: the words on a picture are from whoever made it
            locked ??= await google.get(fileId, { wait: () => { if (current()) status(el.prog, 'Google has a problem. Trying again.') }, onProgress: n => { if (current()) status(el.prog, `Getting it from Google: ${bytesLabel(n)}`) } })
            if (current()) status(el.prog, 'Opening it in this browser…')
            return { ...await send.openFile(locked, keyString), size: locked.length, stored: locked }
        } })
}
