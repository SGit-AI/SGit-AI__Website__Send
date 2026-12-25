/* keys-picture.js: the picture of a sent file, made again on /keys/ (Issues__Send #418). It loads when "Make the picture" is pressed there, or "Share again" on /sent/ (#448).
 *
 * Only for a file that whoever has the picture can open: there the keyring keeps the key itself, "<address>/<key>", and the picture is the
 * same one as at sending (the address and the key, ../secret/file-card.mjs, drawn by ../secret/live.mjs as hand-over.js does). For six words
 * or one person the keyring keeps only the key as it was encrypted, "s.…", never the key itself and never the words, so that picture cannot be
 * made again here (keys.js says so). A picture that carries the address and the encrypted key could be made one day; it is not built yet. */
import { h, button, row, status, saveAs } from './ui.js'
import { keepCard } from '../secret/live.mjs'
import { pack, cardFor, TEMPLATE } from '../secret/file-card.mjs'

const short = n => n < 1024 ? `${n} bytes` : n < 1000 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${n < 10 * 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') : Math.round(n / 1048576)} MB`
/** The address and the key of an entry, when the key itself is kept and the file was not stopped; else null. */
export function canMake(e) { const [where = '', key = ''] = String(e.value ?? '').split('/'); return !e.revoked && e.link && /^[\w-]{43}$/.test(key) ? { where, key } : null }

/** e: the keyring entry. Gives { node, close }: the picture with Copy and Save, or null. */
export function makePicture(e) {
    const got = canMake(e); if (!got) return null
    const image = h('img', { alt: '', width: '1200', height: '1500', class: 'keys-picture', id: `picture-${e.id}` }), says = h('p', { class: 'progress', role: 'status' }), did = h('p', { class: 'progress', role: 'status' })
    const live = keepCard({ image, name: 'send-file.png', limit: 800, changed: state => { says.textContent = state === 'ready' ? 'Ready. This picture opens the file.' : state === 'making' || state === 'example' ? 'Making it' : 'There is no picture' } })
    const google = got.where.startsWith('g.'), until = google ? 'It works until the sender takes it back' : 'It works until it ends, or until you stop it'
    live.set({ text: pack({ where: got.where, key: got.key }), days: 0, template: { id: TEMPLATE }, kind: { id: 'drawn', shape: 'drawn' }, artwork: { drawing: 0, mood: 0 }, words: null,
        as: cardFor({ name: 'send-file.png', size: e.size ? short(e.size) : 'a file', place: google ? 'google' : 'send', until, part: false }) }, { soon: true })
    const card = () => live.now() ? Promise.resolve(live.now()) : live.ready()
    // On a phone: the sheet of the phone. It opens only from the press itself, so the button waits until the picture is there.
    const share = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [new File([], 'send-file.png', { type: 'image/png' })] }) && button('Share the picture', async () => {
        const c = live.now(); if (!c) return status(did, 'The picture is not ready yet. Try again in a moment.')
        try { await navigator.share({ files: [c.file] }); status(did, 'Picture shared.', 'ok') } catch (x) { status(did, x.name === 'AbortError' ? 'Nothing was shared.' : 'Your browser did not share it. Save the picture, and send it from your chat.', x.name === 'AbortError' ? '' : 'error') }
    }, '', { id: `share-picture-${e.id}` })
    const copy = !!(navigator.clipboard?.write && window.ClipboardItem) && button('Copy the picture', async () => {
        try { const c = card(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': c.then(x => x.file) })]); status(did, 'Picture copied. Paste it in the chat.', 'ok') } catch { status(did, 'Not copied. Save the picture.', 'error') }
    }, share ? 'secondary' : '', { id: `copy-picture-${e.id}` })
    const save = button('Save the picture', async () => { try { const c = await card(); saveAs(c.file, c.file.name, 'image/png'); status(did, 'Picture saved. Send it in any chat.', 'ok') } catch { status(did, 'There is no picture to save.', 'error') } }, share || copy ? 'secondary' : '', { id: `save-picture-${e.id}` })
    return { node: h('div', { class: 'keys-picture-box' }, h('p', {}, 'Whoever has this picture can open the file. Give it only to the right person.'), image, says, row(share, copy, save), did), close: () => live.clear() }
}
