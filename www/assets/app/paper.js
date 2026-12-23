/* paper.js: a key or a message as a picture, made in this browser: the person's own PUBLIC key on /keys/, and a secret for one
 * person on /send/. The drawing is in ../secret/papers.mjs. The picture is read back before it is offered, so nobody gets one
 * that does not open, and nothing is sent. There is no way here to a picture of a private key. */
import { h, button, row, status, saveAs } from './ui.js'

const CHANGED = 'Your browser changes pictures, so this one would not open. Use the link. A protection against fingerprinting can be the reason.'

/** label: the words on the button. make: () => ({ which: 'drawPublic' | 'drawMessage', bytes, text, ...what the drawing needs, alt, filename }), where text is a key and bytes are a sealed secret. */
export function offerPicture({ label, id, make, after = '' }) {
    const place = h('div', { class: 'as-picture' }), says = h('p', { class: 'progress', role: 'status' })
    const go = button(label, async () => {
        go.disabled = true; status(says, 'Making the picture, in this browser…')
        try {
            const { which, text, alt, filename, ...what } = make(), [papers, { toBytes }, { inPicture }] = await Promise.all([import('../secret/papers.mjs'), import('../secret/carry.mjs'), import('./picture.js')])
            const canvas = h('canvas', { role: 'img', 'aria-label': alt }), bytes = what.bytes ?? toBytes(text)
            papers[which](canvas, { ...what, bytes })
            const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png')), back = await inPicture(new File([blob], filename, { type: 'image/png' })).catch(() => null)
            if (!back || back.bytes.length !== bytes.length || back.bytes.some((b, i) => b !== bytes[i])) throw Object.assign(new Error(CHANGED), { shown: true })
            const copy = button('Copy the picture', async () => {
                try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); status(says, 'Picture copied. Paste it in the chat.', 'ok') } catch { status(says, 'Your browser did not let us copy. Save the picture.', 'error') }
            })
            const save = button('Save the picture', () => { saveAs(blob, filename, 'image/png'); status(says, 'Picture saved. Send it as a file, if the chat can do that.', 'ok') }, '', { 'data-save': id })
            place.replaceChildren(canvas, row(save, !!navigator.clipboard?.write && copy), says, after && h('p', { class: 'muted' }, after))
            status(says, 'The picture is ready. We read it back, and it holds the whole of it.', 'ok'); save.focus({ preventScroll: true })
        } catch (e) { go.disabled = false; status(says, e.shown ? e.message : 'The picture could not be made in this browser. Use the link.', 'error') }
    }, 'secondary', { id })
    place.append(row(go), says)
    return place
}
