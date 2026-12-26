/* given.mjs: what somebody dropped or pasted on a page that opens pictures (issue 406). In this order: a file; a picture that stands in the HTML that came with it; and the encrypted
 * text that our own pages put beside a picture (drag.mjs). A browser gives a file along for most pictures, and not always when they come from another window.
 *
 * The HTML is from a stranger. It never becomes a page or an element: one strict pattern takes the address of a picture out of it, and only an address that holds the picture
 * itself, or one that this browser made for our own site. An address of a server is not looked at.
 * The pattern stops at the next < and after 4,096 letters, so that long HTML made to be slow is still answered at once. */
export const easy = t => new Set(t.toLowerCase().split(' ')).size < 5 && !(t.length >= 16 && new Set(t).size >= 10)
export const OWN = 'application/x-send-encrypted'
const ADDRESS = /<img\b[^<>]{0,4096}?\ssrc\s{0,9}=\s{0,9}["']?(data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*|blob:[\w:/.-]+)(?=["'\s>])/gi
const MOST = 56e6                                         // letters. 40 MB as base64, the largest file that picture.mjs takes

/** While it is dragged a page only sees the kinds. field: it is over a box for text, and there other text is left to the browser. */
export const mayHold = (data, field) => { const has = k => [...data?.types ?? []].includes(k); return has('Files') || has(OWN) || !field && has('text/html') }

/** To call in the event itself, because it is empty afterwards. */
export function given(data) {
    const files = [...data?.files ?? []], full = files.filter(f => f.size), html = data?.getData('text/html') ?? '', own = data?.getData(OWN) ?? ''
    const images = html.length > MOST ? [] : [...html.matchAll(ADDRESS)].map(m => m[1]), sealed = /^s\.[\w-]{20,}$/.test(own) ? own : ''
    return { files: full.length || !(images.length || sealed) ? files : [], images, sealed, text: data?.getData('text/plain') ?? '' }
}
/** The files in it, also those that were an address. An empty list: there is no picture that can be read. */
export async function filesIn({ files, images }) {
    if (files.length || !images.length) return files
    return (await Promise.all([...new Set(images)].slice(0, 2).map(a => fromAddress(a).catch(() => null)))).filter(Boolean)
}
const DATA = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+=*)$/i
export function fromData(address) {
    const [, type, code] = DATA.exec(address) ?? []; if (!code) return null
    return new File([Uint8Array.from(atob(code), c => c.charCodeAt(0))], 'picture', { type: type.toLowerCase() })
}
async function fromAddress(address) {
    if (!address.startsWith('blob:')) return fromData(address)
    if (!address.startsWith(`blob:${location.origin}/`)) return null
    const image = new Image(); image.src = address; await image.decode()          // the policy of these pages lets no script fetch it, and an image can
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; canvas.getContext('2d').drawImage(image, 0, 0)
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png')); canvas.width = canvas.height = 0
    return blob && new File([blob], 'picture', { type: 'image/png' })
}
