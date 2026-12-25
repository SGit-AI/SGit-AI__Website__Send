/* picture-file.js: a file of up to 20 MB in a picture, with no account and no server (Issues__Send #280). It loads only when a file goes
 * this way, or when a picture is given: nothing of it is on a page before that.
 *
 *   make()   encrypts the file as every file is (lock.js: six words, one person's key, or anyone who has it), and draws it into a
 *            picture in slices, with a bar and Cancel (send.js, watch). ../secret/file-picture.mjs is the format
 *   after()  the page after: the picture, Save before Copy, "Send it as a file, not as a photo", and the words to tell them
 * Opening one is picture-file-look.js, which loads without the drawing.
 *
 * The key part is never put in an address or in storage, and the words on the card are never trusted: what the page says comes from
 * what it read and opened. The name inside the file is a stranger's text: open-file.js shows it as text. */
import { h, bytesLabel, button, row, status, saveAs, askFirst } from './ui.js'
import { lockFile } from './lock.js'
import { orStop } from './wire.js'
import { whoLine } from './who.js'
import { styled } from './send-look.js'
import { makePicture, sizeFor, LIMITS } from '../secret/file-picture.mjs'
import { pictureCard, pictureAlt } from '../secret/file-picture-card.mjs'
import { waves } from '../secret/file-picture-art.mjs'

export const MOST = LIMITS.file, LOOK = 'paper', NAME = 'a-file-for-you.png'
/** For the card: as a person says it, 1.8 MB or 14 MB. */
const short = n => n < 1024 ? `${n} bytes` : n < 1000 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${n < 10 * 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') : Math.round(n / 1048576)} MB`

/** view: watch() of send.js, with step(name), made(fraction) and signal. Gives { png, alt }: png is a File. */
export async function make({ send, file, how, view }) {
    if (file.size > MOST) throw Object.assign(new Error(`This file is ${bytesLabel(file.size)}. A picture takes up to ${bytesLabel(MOST)}.`), { code: 'ELARGE' })
    const title = document.querySelector('#stage-title'); if (title) title.textContent = 'Making the picture'          // nothing is sent: watch() of send.js says "Sending"
    const locked = await orStop(view.signal, lockFile(send, file, how, { onProgress: view.step })), size = short(file.size)
    const at = sizeFor(new TextEncoder().encode(locked.keyPart).length + locked.payload.length)
    const card = pictureCard({ width: at.width, look: LOOK, size, opens: how.opens })
    const png = await makePicture({ keyPart: locked.keyPart, payload: locked.payload, card, art: waves(LOOK), signal: view.signal, progress: view.made })
    return { png: new File([png], NAME, { type: 'image/png' }), alt: `The picture to send. ${pictureAlt({ size, opens: how.opens })}` }
}

/** make() and after(), and what send.js keeps of it: { heading, close, feed }. */
export async function sent({ send, file, how, view, box, look, again }) {
    const made = await make({ send, file, how, view }), shown = await after({ box, file, how, made, look, again })
    return { ...shown, feed() {} }
}

/** The page after. box: where it goes. look: the small picture of the file, or nothing. again: the row with "Send another". Gives { heading, close }. */
export async function after({ box, file, how, made, look, again }) {
    await styled()
    const url = URL.createObjectURL(made.png), canCopy = !!(navigator.clipboard?.write && window.ClipboardItem), canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [made.png] })
    const did = h('p', { class: 'progress', role: 'status', id: 'give-says' }), heading = h('h2', { tabindex: '-1' }, 'Your file is in this picture')
    let taken = false
    async function give(by) {
        try {
            if (by === 'save') saveAs(made.png, NAME, 'image/png'); else if (by === 'copy') await navigator.clipboard.write([new ClipboardItem({ 'image/png': made.png })]); else await navigator.share({ files: [made.png] })
            taken = true; status(did, { save: 'Picture saved. Send it as a file, in any chat or e-mail.', copy: 'Picture copied. Paste it in an e-mail. For a chat, save it, and send it as a file.', share: 'Picture shared. If it went out as a photo, save it, and send it as a file.' }[by], 'ok')
        } catch (e) { status(did, e.name === 'AbortError' ? 'Nothing was shared.' : `Not ${by === 'copy' ? 'copied' : 'shared'}. Save the picture, and send it as a file.`, 'error') }
    }
    const buttons = h('div', {}, row(button('Save the picture', () => give('save'), '', { id: 'give-save' })), h('p', { class: 'as-file', id: 'as-file' }, h('strong', {}, 'Send it as a file, not as a photo.'), ' In a chat, look for "Document" or "File" where you attach something.'))
    // Many chats make a photo of a picture that is pasted or shared, and then the file in it is gone. So these two do not stand beside Save
    const others = (canCopy || canShare) && h('details', { class: 'more', id: 'other-ways' }, h('summary', {}, 'Copy or share it, for an e-mail'), h('div', {}, h('p', {}, 'Not for a chat: many chats make a photo of a picture that is pasted or shared, and then the file in it is gone.'),
        row(canCopy && button('Copy the picture', () => give('copy'), 'secondary', { id: 'give-copy' }), canShare && button('Share the picture', () => give('share'), 'secondary', { id: 'give-share' }))))
    const who = how.opens === 'open' ? h('p', { class: 'sg-warn', id: 'anyone' }, h('strong', {}, 'Anyone who has this picture can open the file, for ever.'), ' It cannot be ended or taken back. Give it only to the right person.') : whoLine(how, 'picture')
    box.replaceChildren(h('div', { class: 'sent-top' }, look || '', h('div', {}, heading, h('p', { id: 'sent-name' }, h('strong', {}, file.name), ' ', h('span', { class: 'muted' }, bytesLabel(file.size))))),
        h('div', { class: 'two hand-out' }, h('div', { class: 'as-picture' }, h('img', { src: url, alt: made.alt, id: 'file-picture', class: 'file-picture' })),
            h('div', { id: 'result-main' }, buttons, did, who, others,
                h('p', { class: 'muted', id: 'picture-note' }, `The picture is ${bytesLabel(made.png.size)}. A chat that makes pictures smaller, or turns them into photos, loses the file. Nothing left this browser: no server has the file or its key.`),
                h('p', {}, h('strong', {}, 'They open it here:'), ' ', h('span', { class: 'mono', id: 'opens-at' }, 'send.sgit.ai')))),
        again)
    askFirst(heading, () => taken)          // a picture that nobody took is nowhere else
    return { heading, close() { URL.revokeObjectURL(url) } }
}
