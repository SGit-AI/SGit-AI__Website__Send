/* heic-show.js: a HEIC photo that somebody sent, shown on /open/ where this browser can draw one (Issues__Send #467, step 5). Loaded only for a file
 * whose first bytes say HEIC (viewers.js). The browser's own decoder is asked (heic-jpeg.mjs: createImageBitmap, then an <img>; no library): where it
 * draws, the photo is shown as a picture from a blob: address, within the same limit of dots as every other picture, and photo-said.js puts its line
 * about the place under it as for any photo. Where it cannot (most browsers but Safari, by what is written about it), one honest sentence, and Save.
 * Not tried in Safari here: our tests have no Safari, so the drawing is tested with a decoder put in its place. */
import { h } from './ui.js'
import { MOST_PIXELS } from './file-look.js'
import { use, shownSize } from '../secret/heic-jpeg.mjs'

export const UNREAD = 'We cannot tell how large this HEIC photo is, so it is not shown here. Save it and open it on your phone or computer.'
export const LARGE = 'This HEIC photo is too large to show here. Save it and open it on your phone or computer.'
const PNG_DOTS = 50_000_000          // a PNG made from the dots of the decoder: a lower limit
export const CANNOT = 'This browser cannot show a HEIC photo. Save it and open it on your phone or computer, or open this page in Safari.'

/** An <img> of the blob, or null when this browser's <img> does not draw it. */
const imgOf = (blob, alt) => new Promise(ok => { const url = URL.createObjectURL(blob), i = h('img', { class: 'file-picture', alt }); i.onload = () => ok(i.naturalWidth * i.naturalHeight <= MOST_PIXELS ? Object.assign(i, { url }) : (URL.revokeObjectURL(url), null)); i.onerror = () => { URL.revokeObjectURL(url); ok(null) }; i.src = url })

export async function page(text, near, bytes, name) {
    const blob = new Blob([bytes], { type: 'image/heic' }), alt = name ? `The picture ${name}` : 'The picture'
    const size = await shownSize(blob)          // read from the file before any decode: a photo that claims too many dots is never handed to a decoder (security round 105)
    if (!size) return said(UNREAD, 'HEIC picture, not shown here')
    if (size.pixels > MOST_PIXELS) return said(LARGE, 'HEIC picture, too large to show here')
    const pic = await use.decode(blob).catch(() => null)
    if (pic && pic.width * pic.height <= MOST_PIXELS) {
        let img = await imgOf(blob, alt)          // the photo itself, where the <img> of this browser draws HEIC (Safari)
        if (!img && pic.width * pic.height <= PNG_DOTS) {          // else what the decoder drew, as a PNG of its dots: nothing of the file but its picture
            const c = Object.assign(document.createElement('canvas'), { width: pic.width, height: pic.height }); c.getContext('2d').drawImage(pic.source, 0, 0)
            img = await new Promise(ok => c.toBlob(ok, 'image/png')).then(png => png && imgOf(png, alt))
        }
        pic.done?.()
        if (img) return Object.assign(img, { kind: 'HEIC picture', type: 'image/heic', close: () => URL.revokeObjectURL(img.url) })
    } else pic?.done?.()
    return said(CANNOT, 'HEIC picture, which this browser cannot show')
}
function said(sentence, kind) {
    const node = h('div', { class: 'heic-cannot', id: 'heic-cannot' }, h('p', { class: 'sg-note' }, sentence))
    return Object.assign(node, { kind, type: 'image/heic', close() {} })
}
