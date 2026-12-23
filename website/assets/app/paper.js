/* paper.js: a key or a secret as a picture, made in this browser: the person's own PUBLIC key on /keys/, and a secret on /send/.
 * The drawing is in ../secret/papers.mjs. The picture is read back before it is offered, so nobody gets one that does not open,
 * and nothing is sent. There is no way here to a picture of a private key. */
import { h, button, row, status, saveAs } from './ui.js'
import { dragOut } from '../secret/drag.mjs'

const CHANGES = 'Your browser changes pictures, so this one would not open. A protection against fingerprinting can be the reason.'

/** what: { which: 'drawPublic' | 'drawMessage', bytes, text, ...what the drawing needs, alt, filename }, where text is a key and bytes are a sealed
 *  secret. Gives { canvas, file }, or an error with code EPICTURE when the picture would not open. */
export async function makePicture({ which, text, alt, filename, ...what }) {
    const [papers, { toBytes }, { inPicture }] = await Promise.all([import('../secret/papers.mjs'), import('../secret/carry.mjs'), import('./picture.js')])
    const canvas = h('canvas', { role: 'img', 'aria-label': alt }), bytes = what.bytes ?? toBytes(text)
    papers[which](canvas, { ...what, bytes })
    const file = new File([await new Promise(ok => canvas.toBlob(ok, 'image/png'))], filename, { type: 'image/png' }), back = await inPicture(file).catch(() => null)
    if (!back || back.bytes.length !== bytes.length || back.bytes.some((b, i) => b !== bytes[i])) throw Object.assign(new Error(CHANGES), { code: 'EPICTURE' })
    return { canvas, file }
}

/** The ways out for a picture: share it on a phone, copy it, save it, or drag it. says: the place for what happened. */
export function handOut({ canvas, file }, says, ids = {}) {
    const touch = matchMedia('(pointer: coarse)').matches, share = touch && !!navigator.canShare?.({ files: [file] }), can = !!(navigator.clipboard?.write && window.ClipboardItem)
    dragOut(canvas, () => file)
    return [row(
        share && button('Share the picture', async () => {
            try { await navigator.share({ files: [file] }); status(says, 'Picture shared.', 'ok') } catch (e) { status(says, e.name === 'AbortError' ? 'Nothing was shared.' : 'Your browser did not let us share. Save the picture, and send it from your chat.', 'error') }
        }, '', { id: ids.share }),
        can && button('Copy the picture', async () => {
            try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]); status(says, 'Picture copied. Paste it in the chat.', 'ok') } catch { status(says, 'Your browser did not let us copy. Save the picture.', 'error') }
        }, share ? 'secondary' : '', { id: ids.copy }),
        button('Save the picture', () => { saveAs(file, file.name, 'image/png'); status(says, 'Picture saved. Send it as a file, if the chat can do that.', 'ok') }, share || can ? 'secondary' : '', { id: ids.save })),
        !touch && h('p', { class: 'muted' }, 'Or drag the picture into the chat.')]
}

/** A button that makes the picture of a public key. label: the words on it. make: () => what makePicture takes. */
export function offerPicture({ label, id, make, after = '' }) {
    const place = h('div', { class: 'as-picture' }), says = h('p', { class: 'progress', role: 'status' })
    const go = button(label, async () => {
        go.disabled = true; status(says, 'Making the picture, in this browser…')
        try {
            const made = await makePicture(make()), ways = handOut(made, says, { save: 'save-' + id, copy: 'copy-' + id })
            place.replaceChildren(made.canvas, ...ways.filter(Boolean), says, after && h('p', { class: 'muted' }, after))
            status(says, 'The picture is ready. We read it back, and it holds the whole of it.', 'ok'); place.querySelector('button').focus({ preventScroll: true })
        } catch (e) { go.disabled = false; status(says, e.code === 'EPICTURE' ? `${CHANGES} Use the link.` : 'The picture could not be made in this browser. Use the link.', 'error') }
    }, 'secondary', { id })
    place.append(row(go), says)
    return place
}
