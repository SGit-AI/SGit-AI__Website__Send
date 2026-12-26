/* app/open-google.js, with its comments: website/assets/app/open-google.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, bytesLabel, status } from './ui.js'
import { openFile } from './open-file.js'
import * as google from './google.js'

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
