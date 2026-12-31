/* given.mjs: what somebody dropped or pasted on a page that opens pictures (#406). The HTML is from a stranger, and never becomes a page or an element: one strict pattern takes an
 * address out of it, of a picture that is whole in it or is ours. No other server is asked, and it stops at the next < and after 4,096 letters. */
export const easy = t => new Set(t.toLowerCase().split(' ')).size < 5 && !(t.length >= 16 && new Set(t).size >= 10)
export const OWN = 'application/x-send-encrypted'
const ADDRESS = /<img\b[^<>]{0,4096}?\ssrc\s{0,9}=\s{0,9}["']?(data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*|(?:blob:|https:\/\/|http:\/\/(?:1|localhost))[\w:/.-]+)(?=["'\s>])/gi
const MOST = 56e6          // letters: 40 MB as base64

/** While it is dragged a page sees only the kinds. field: a box for text. */
export const mayHold = (data, field) => { const has = k => [...data?.types ?? []].includes(k); return has('Files') || has(OWN) || !field && has('text/html') }

/** In the event itself. */
export function given(data) {
    const files = [...data?.files ?? []], full = files.filter(f => f.size), html = data?.getData('text/html') ?? '', own = data?.getData(OWN) ?? ''
    const images = html.length > MOST ? [] : [...html.matchAll(ADDRESS)].map(m => m[1]).filter(a => !/^http/i.test(a) || ofOurs(a)), sealed = /^s\.[\w-]{20,}$/.test(own) ? own : ''
    const text = data?.getData('text/plain') ?? '', address = !full.length && !images.length && !sealed && onlyAddress(html, text || (data?.getData('text/uri-list') ?? ''))
    return { files: full.length || !(images.length || sealed) ? files : [], images, sealed, text, address }
}
/** An example, small, opens the whole one (493). */
export const toExample = name => { const id = /send-example-([a-z]+)/.exec(name)?.[1]; if (id) location.href = '/open/?example=' + id; return id }
/** Only the address of a picture elsewhere, as many browsers copy it (#525). */
export const onlyAddress = (html, text) => /<img\b/i.test(html) && !/\bs\.[\w-]{20}/.test(text) || /^https?:\/\/\S+$/i.test(text.trim()) && !text.includes(location.origin)
export const ADDRESS_SAYS = 'That was the address of the picture, and not the picture itself. Take a screenshot of it, or save it, and choose that here.'
/** The files in it, also those that were an address. */
export async function filesIn({ files, images }) {
    if (toExample(files[0]?.name ?? images[0])) await new Promise(() => {})
    if (files.length || !images.length) return files
    return (await Promise.all([...new Set(images)].slice(0, 2).map(a => fromAddress(a).catch(() => null)))).filter(Boolean)
}
export const ofOurs = a => a.startsWith(`${location.origin}/assets/`) && !a.includes('..') && /\.(webp|png|jpg)$/.test(a)
const DATA = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+=*)$/i
export function fromData(address) {
    const [, type, code] = DATA.exec(address) ?? []; if (!code) return null
    return new File([Uint8Array.from(atob(code), c => c.charCodeAt(0))], 'picture', { type: type.toLowerCase() })
}
async function fromAddress(address) {
    if (/^data/i.test(address)) return fromData(address)
    if (!address.startsWith(`blob:${location.origin}/`) && !ofOurs(address)) return null
    const image = new Image(); image.src = address; await image.decode() // the policy lets no script fetch it
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; canvas.getContext('2d').drawImage(image, 0, 0)
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png')); canvas.width = canvas.height = 0
    return blob && new File([blob], 'picture', { type: 'image/png' })
}
