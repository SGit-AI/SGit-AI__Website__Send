/* picture-file.js: a file of up to 20 MB in a picture, with no account and no server (Issues__Send #280). It loads only when a file goes
 * this way, or when a picture is given: nothing of it is on a page before that.
 *
 *   make()   encrypts the file as every file is (lock.js: six words, one person's key, or anyone who has it), and draws it into a
 *            picture in slices, with a bar and Cancel (send.js, watch). ../secret/file-picture.mjs is the format
 *   after()  the page after: the picture, Save before Copy, "Send it as a file, not as a photo", and the words to tell them
 *            and "Another design" (#463): each press draws the same encrypted file again, with the same words and key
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
import { DESIGNS, CARDS, photo } from '../secret/file-picture-art.mjs'

export const MOST = LIMITS.file, NAME = 'a-file-for-you.png'
/** For the card: as a person says it, 1.8 MB or 14 MB. */
const short = n => n < 1024 ? `${n} bytes` : n < 1000 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${n < 10 * 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') : Math.round(n / 1048576)} MB`

/** view: watch() of send.js, with step(name), made(fraction) and signal. Gives { png, alt, again(design) }: png is a File, and again() gives a new one with another design. */
export async function make({ send, file, how, view }) {
    if (file.size > MOST) throw Object.assign(new Error(`This file is ${bytesLabel(file.size)}. A picture takes up to ${bytesLabel(MOST)}.`), { code: 'ELARGE' })
    const title = document.querySelector('#stage-title'); if (title) title.textContent = 'Making the picture'          // nothing is sent: watch() of send.js says "Sending"
    const pair = how.opens === 'pair', locked = await orStop(view.signal, lockFile(send, file, pair ? { opens: 'open' } : how, { onProgress: view.step })), size = short(file.size)
    let keyPart = locked.keyPart, key = null
    if (pair) {          // #522 b: the 43 characters sealed as a secret of the open kind whose name ends in a fresh mark. The picture carries the data half; the key half is a picture of its own, and the bare key goes nowhere
        const { makePair } = await import('../secret/live.mjs')
        const made = await orStop(view.signal, makePair({ text: locked.keyPart, template: { id: 'key' }, days: 0, artwork: { drawing: 0, mood: 0 } }, () => !view.signal.aborted, '', ['key']))
        if (!made) throw Object.assign(new Error('Stopped. Nothing was made.'), { why: 'stopped' })
        keyPart = send.secret.toText(made.data); key = made.key
    }
    const at = sizeFor(new TextEncoder().encode(keyPart).length + locked.payload.length)
    const again = async (design, { signal, progress } = {}) => new File([await makePicture({ keyPart, payload: locked.payload, card: pictureCard({ width: at.width, look: design.look, size, opens: how.opens }), art: design.art(), signal, progress })], NAME, { type: 'image/png' })
    return { png: await again(DESIGNS[0], { signal: view.signal, progress: view.made }), alt: `The picture to send. ${pictureAlt({ size, opens: how.opens })}`, again, key }
}

/** make() and after(), and what send.js keeps of it: { heading, close, feed }. */
export async function sent({ send, file, how, view, box, look, again }) {
    const made = await make({ send, file, how, view }), shown = await after({ box, file, how, made, look, again })
    return { ...shown, feed() {} }
}

/** A small drawing of a design, for its button: the ground of the card, and below it the drawing itself. */
function small(design) {
    const c = h('canvas', { width: '96', height: '136', 'aria-hidden': 'true' }), x = c.getContext('2d'), top = 36, rows = 100, paint = design.art()(96 * 4, rows * 4), one = new Float32Array(96 * 4 * 3), dots = x.createImageData(96, rows)
    x.fillStyle = CARDS[design.look].ground; x.fillRect(0, 0, 96, top); x.fillStyle = CARDS[design.look].band; x.fillRect(8, 24, 80, 6); x.fillStyle = CARDS[design.look].ink; x.fillRect(8, 10, 46, 6)
    for (let y = 0; y < rows; y++) { paint(y * 4 + 2, one); for (let i = 0; i < 96; i++) for (let k = 0; k < 4; k++) dots.data[(y * 96 + i) * 4 + k] = k === 3 ? 255 : one[(i * 4 + 2) * 3 + k] }
    x.putImageData(dots, 0, top); return c
}
/** A person's own photo as the design. Only its dots are used, at most 1600 wide or high, and made smaller while it is read, because a photo of 48 megapixels would take 190 MB (security round 89): nothing that is hidden in the file comes along. */
async function ownPhoto(file) {
    const size = (await import('../secret/picture.mjs')).sizeOf(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())), most = size && Math.max(size.width, size.height) > 1600 && { [size.width > size.height ? 'resizeWidth' : 'resizeHeight']: 1600, resizeQuality: 'high' }
    const b = await (most ? createImageBitmap(file, most) : createImageBitmap(file)), k = Math.min(1, 1600 / Math.max(b.width, b.height)), width = Math.max(1, Math.round(b.width * k)), height = Math.max(1, Math.round(b.height * k)), c = Object.assign(document.createElement('canvas'), { width, height }), x = c.getContext('2d')
    x.fillStyle = '#fff'; x.fillRect(0, 0, width, height); x.drawImage(b, 0, 0, width, height); b.close(); const rgba = x.getImageData(0, 0, width, height).data; c.width = c.height = 0
    return { id: 'photo', name: 'Your own photo', look: 'night', art: () => photo({ width, height, rgba }) }
}
/** "Another design": one button for each, and one for an own photo. use(design): draws it, and gives false when it could not. */
function designs(use) {
    const says = h('p', { class: 'progress', role: 'status', id: 'design-says' }), pick = h('input', { type: 'file', accept: 'image/*', id: 'design-photo', class: 'hidden' }), all = []
    const press = async (b, get) => {
        for (const x of all) x.disabled = true; says.textContent = 'Drawing it again…'
        try { const d = await get(); if (d) { await use(d); for (const x of all) x.setAttribute('aria-pressed', String(x === b)); says.textContent = `Now with this design: ${d.name}. The file, and what opens it, are the same.` } } catch { says.textContent = 'That did not work, so the picture is as it was. Choose another one.' }
        for (const x of all) x.disabled = false; b.focus({ preventScroll: true })
    }
    for (const d of DESIGNS) { const b = h('button', { type: 'button', class: 'design', 'aria-pressed': String(d === DESIGNS[0]), 'data-design': d.id }, small(d), h('span', {}, d.name)); b.addEventListener('click', () => press(b, () => d)); all.push(b) }
    const own = h('button', { type: 'button', class: 'design', 'aria-pressed': 'false', 'data-design': 'photo' }, h('span', { class: 'design-own', 'aria-hidden': 'true' }, '+'), h('span', {}, 'Your own photo')); all.push(own)
    own.addEventListener('click', () => pick.click()); pick.addEventListener('change', () => { const f = pick.files[0]; pick.value = ''; if (f) press(own, () => ownPhoto(f)) })
    return h('details', { class: 'more', id: 'designs' }, h('summary', {}, 'Another design'), h('div', {}, h('div', { class: 'designs' }, ...all), pick, h('p', { class: 'muted' }, 'With your own photo: everybody who sees the picture sees that photo.'), says))
}

/** The page after. box: where it goes. look: the small picture of the file, or nothing. again: the row with "Send another". Gives { heading, close }. */
export async function after({ box, file, how, made, look, again }) {
    await styled()
    let url = URL.createObjectURL(made.png); const canCopy = !!(navigator.clipboard?.write && window.ClipboardItem), canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [made.png] })
    const did = h('p', { class: 'progress', role: 'status', id: 'give-says' }), heading = h('h2', { tabindex: '-1' }, 'Your file is in this picture')
    let taken = false
    async function give(by) {
        try {
            if (by === 'save') saveAs(made.png, NAME, 'image/png'); else if (by === 'copy') await navigator.clipboard.write([new ClipboardItem({ 'image/png': made.png })]); else await navigator.share({ files: [made.png] })
            taken = true; status(did, { save: 'Picture saved. Send it as a file, in any chat or e-mail.', copy: 'Picture copied. Paste it in an e-mail. For a chat, save it, and send it as a file.', share: 'Picture shared. Look in the chat: if it went as a photo, your file is not in it any more. Save it, and send it as a document.' }[by], 'ok')
        } catch (e) { status(did, e.name === 'AbortError' ? 'Nothing was shared.' : `Not ${by === 'copy' ? 'copied' : 'shared'}. Save the picture, and send it as a file.`, 'error') }
    }
    const shown = h('img', { src: url, alt: made.alt, id: 'file-picture', class: 'file-picture' }), note = h('p', { class: 'muted', id: 'picture-note' }), sized = () => { note.textContent = `The picture is ${bytesLabel(made.png.size)}. A chat that makes pictures smaller, or turns them into photos, loses the file. Nothing left this browser: no server has the file or its key.` }
    const other = made.again && designs(async d => { made.png = await made.again(d); const old = url; shown.src = url = URL.createObjectURL(made.png); URL.revokeObjectURL(old); taken = false; sized(); status(did, '') })
    sized()
    const buttons = h('div', {}, row(button('Save the picture', () => give('save'), '', { id: 'give-save' })), h('p', { class: 'as-file', id: 'as-file' }, h('strong', {}, 'Send it as a file, not as a photo.'), ' A photo is made smaller, and then your file is gone. In a chat, look for "Document" or "File" where you attach something.'))
    // Many chats make a photo of a picture that is pasted or shared, and then the file in it is gone. So these two do not stand beside Save
    const others = (canCopy || canShare) && h('details', { class: 'more', id: 'other-ways' }, h('summary', {}, 'Copy or share it, for an e-mail'), h('div', {}, h('p', {}, 'Not for a chat: many chats make a photo of a picture that is pasted or shared, and then the file in it is gone.'),
        row(canCopy && button('Copy the picture', () => give('copy'), 'secondary', { id: 'give-copy' }), canShare && button('Share the picture', () => give('share'), 'secondary', { id: 'give-share' }))))
    let keyTaken = !made.key; const keyUrl = made.key && URL.createObjectURL(made.key.file)
    const keyBox = made.key ? h('figure', { class: 'pair-one', id: 'pair-key' }, h('img', { src: keyUrl, alt: made.key.alt ?? '', width: '600', height: '750' }), h('figcaption', {}, h('b', {}, '2. In another chat:'), ' the key picture. It survives a photo.'),
        row(button('Save the key picture', () => { saveAs(made.key.file, made.key.file.name, 'image/png'); keyTaken = true }, 'secondary', { id: 'save-pair-key' }))) : ''
    const who = made.key ? h('p', { class: 'sg-warn', id: 'pair-who' }, h('strong', {}, '1. In one chat: this picture, as a document.'), ' 2. In another chat: the key picture below. Each alone opens nothing. Whoever has both can open the file, so never send them together.') : how.opens === 'open' ? h('p', { class: 'sg-warn', id: 'anyone' }, h('strong', {}, 'Anyone who has this picture can open the file, for ever.'), ' It cannot be ended or taken back. Give it only to the right person.') : whoLine(how, 'picture')
    box.replaceChildren(h('div', { class: 'sent-top' }, look || '', h('div', {}, heading, h('p', { id: 'sent-name' }, h('strong', {}, file.name), ' ', h('span', { class: 'muted' }, bytesLabel(file.size))))),
        h('div', { class: 'two hand-out' }, h('div', { class: 'as-picture' }, shown),
            h('div', { id: 'result-main' }, buttons, did, who, other || '', others,
                note,
                h('p', {}, h('strong', {}, 'They open it here:'), ' ', h('span', { class: 'mono', id: 'opens-at' }, 'send.sgit.ai')))),
        keyBox, again)
    askFirst(heading, () => taken && keyTaken)          // a picture that nobody took is nowhere else
    return { heading, close() { URL.revokeObjectURL(url); if (keyUrl) URL.revokeObjectURL(keyUrl) } }
}
