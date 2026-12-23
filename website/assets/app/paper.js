/* paper.js: a key or a secret as a picture, made in this browser: the person's own PUBLIC key on /keys/, a secret on /send/, and an access key for somebody on /keys/access-card/.
 * In all of them the drawing itself holds the data (issue 336): ../secret/papers.mjs has the picture of a key, ../secret/message-card.mjs the card of a secret, ../secret/access-card.mjs the one of an access key, and ../secret/drawn/ the drawings.
 * They load when the picture is made, and not before. The picture is read back before it is offered, so nobody gets one that does not open,
 * and nothing is sent. There is no way here to a picture of a private key. */
import { h, button, row, status, saveAs } from './ui.js'
import { dragOut } from '../secret/drag.mjs'

const CHANGES = 'Your browser changes pictures, so this one would not open. A protection against fingerprinting can be the reason.'

const CARDS = { drawPublic: () => import('../secret/papers.mjs'), drawMessage: () => import('../secret/message-card.mjs'), drawAccess: () => import('../secret/access-card.mjs') }
/** what: { which: one of CARDS, bytes, text, ...what the drawing needs, filename }, where text is a key and bytes are a sealed
 *  secret. They write their own alt. Gives { canvas, file }, or an error with code EPICTURE when the picture would not open. */
export async function makePicture({ which, text, filename, ...what }) {
    const [papers, { toBytes }, { toPng }, { inPicture }] = await Promise.all([CARDS[which](), import('../secret/carry.mjs'), import('../secret/drawn/png.mjs'), import('./picture.js')])
    const canvas = h('canvas', { role: 'img', 'aria-label': papers.cardAlt(what) }), bytes = what.bytes ?? toBytes(text)
    papers[which](canvas, { ...what, bytes })
    const file = new File([await toPng(canvas)], filename, { type: 'image/png' }), back = await inPicture(file).catch(() => null)
    if (!back || back.bytes.length !== bytes.length || back.bytes.some((b, i) => b !== bytes[i])) throw Object.assign(new Error(CHANGES), { code: 'EPICTURE' })
    return { canvas, file }
}

/** The ways out for a picture: share it on a phone, copy it, save it, or drag it. says: the place for what happened. It is always made.file that goes out: a
 *  picture can get another drawing. */
export function handOut(made, says, ids = {}) {
    const touch = matchMedia('(pointer: coarse)').matches, share = touch && !!navigator.canShare?.({ files: [made.file] }), can = !!(navigator.clipboard?.write && window.ClipboardItem)
    dragOut(made.canvas, () => made.file)
    return [row(
        share && button('Share the picture', async () => {
            try { await navigator.share({ files: [made.file] }); status(says, 'Picture shared.', 'ok') } catch (e) { status(says, e.name === 'AbortError' ? 'Nothing was shared.' : 'Your browser did not let us share. Save the picture, and send it from your chat.', 'error') }
        }, '', { id: ids.share }),
        can && button('Copy the picture', async () => {
            try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': made.file })]); status(says, 'Picture copied. Paste it in the chat.', 'ok') } catch { status(says, 'Your browser did not let us copy. Save the picture.', 'error') }
        }, share ? 'secondary' : '', { id: ids.copy }),
        button('Save the picture', () => { saveAs(made.file, made.file.name, 'image/png'); status(says, 'Picture saved. Send it as a file, if the chat can do that.', 'ok') }, share || can ? 'secondary' : '', { id: ids.save })),
        !touch && h('p', { class: 'muted' }, 'Or drag the picture into the chat.')]
}

/** Another drawing for a card that is ready. Nobody has to choose: the card has one, and this is closed. made: what makePicture gave, and what: what it got. The same
 *  locked bytes are drawn and read back once more, and only then the old picture goes. buttons: the row of handOut, which waits.
 *  drawings: one alone, when only its colours can be chosen. what.redrawn: called when there is another one. */
export function otherDrawings(made, what, says, buttons, drawings) {
    const place = h('div', { class: 'art-picker' }), box = h('details', { class: 'drawings', id: 'drawings' }, h('summary', {}, drawings ? 'Choose other colours' : 'Choose another drawing'), place)
    let chosen, latest = 0
    box.addEventListener('toggle', async () => {
        if (!box.open || chosen) return
        chosen = () => ({})
        try { chosen = (await import('../secret/drawn/pick.mjs')).mountPicker(place, drawings) } catch { chosen = null; box.open = false; status(says, 'The drawings did not load. The picture is good as it is.', 'error') }
    })
    place.addEventListener('change', async () => {
        const mine = ++latest, wait = on => { for (const b of buttons.querySelectorAll('button')) b.disabled = on }
        wait(true); status(says, 'Drawing it once more…')
        try {
            const next = await makePicture({ ...what, artwork: chosen() })
            if (mine !== latest) return
            next.canvas.id = made.canvas.id; made.canvas.replaceWith(next.canvas); Object.assign(made, next); what.redrawn?.(); dragOut(made.canvas, () => made.file)
            status(says, drawings ? 'The picture has the other colours now. It holds the same key.' : 'The picture has the other drawing now. It holds the same secret.', 'ok')
        } catch { if (mine === latest) status(says, 'That one could not be drawn. You still have the picture from before.', 'error') }
        if (mine === latest) wait(false)
    })
    return box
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
