/* file-look.js: a look at a file that somebody sent, on /open/ (issue 393). A file from a stranger can be dangerous and can lie about
 * itself. So only two things are shown, and neither its name nor a type inside it decides which:
 *
 *   a picture   PNG, JPEG, WebP or GIF, known by its first bytes, in an <img> from an address inside this browser (blob:)
 *   a text      valid UTF-8 with no control characters, as characters (textContent). HTML and SVG are such texts: one sees their code
 *
 * Everything else, a PDF too, has only its name, its size and its kind. Nothing here is uploaded, saved or parsed as a page. */
import { h } from './ui.js'

const LONGEST_TEXT = 10 * 1024 * 1024, SHOWN = 20_000          // a longer text is not looked at, and of a long one the beginning is shown
const MOST_PIXELS = 100_000_000                                // a small file can hold a picture that no phone can draw
const ends = name => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase() ?? ''
const ascii = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to))

/** The type of a picture by its first bytes, or null. */
export function pictureType(bytes) {
    if (ascii(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png'
    if (ascii(bytes, 0, 3) === '\xff\xd8\xff') return 'image/jpeg'
    if (/^GIF8[79]a$/.test(ascii(bytes, 0, 6))) return 'image/gif'
    if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'image/webp'
    return null
}
/** The text of a file, or null when it is anything else. */
export function textOf(bytes) {
    if (!bytes.length || bytes.length > LONGEST_TEXT || ascii(bytes, 0, 5) === '%PDF-') return null          // a PDF can be written in letters only
    try { const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); return /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(text) ? null : text } catch { return null }
}
/** The name without signs that turn the letters round: with them "photo exe.jpg" could be a program. */
export const plainName = name => (name || '').replace(/[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '').trim()

const IN_ZIP = { docx: 'Word document', xlsx: 'Excel sheet', pptx: 'PowerPoint slides', odt: 'text document', apk: 'Android app' }
/** What kind it is, in words. By its first bytes where we know them, and else only what its name says. */
function kindOf(bytes, name) {
    const end = ends(name), start = ascii(bytes, 0, 4)
    if (!bytes.length) return 'Empty file'
    if (start === '%PDF') return 'PDF document'
    if (start === 'PK\x03\x04') return IN_ZIP[end] ?? 'ZIP file'
    if (start.startsWith('MZ')) return 'Windows program'
    if (ascii(bytes, 4, 8) === 'ftyp') return /^(hei|hev|mif|msf)/.test(ascii(bytes, 8, 12)) ? 'HEIC picture' : /^avi/.test(ascii(bytes, 8, 12)) ? 'AVIF picture' : ascii(bytes, 8, 11) === 'M4A' ? 'Sound' : 'Video'
    return end ? `.${end} file` : 'Unknown kind'
}

/** { node, kind, type, short, lies, close }. node: what to show, or null. type: for the browser, when the person shares it. short: the text is
 *  longer than what is shown. lies: its name says that it is a picture, and it is none. close: gives the address of the picture back. */
export async function lookAt(bytes, name) {
    const picture = pictureType(bytes), text = picture ? null : textOf(bytes), lies = !picture && /^(png|jpe?g|webp|gif)$/.test(ends(name)) && ends(name)
    if (picture) {
        const kind = `${{ 'image/png': 'PNG', 'image/jpeg': 'JPEG', 'image/webp': 'WebP', 'image/gif': 'GIF' }[picture]} picture`, url = URL.createObjectURL(new Blob([bytes], { type: picture })), close = () => URL.revokeObjectURL(url)
        const node = h('img', { class: 'file-picture', alt: name ? `The picture ${name}` : 'The picture' })
        const good = await new Promise(ok => { node.onload = () => ok(node.naturalWidth * node.naturalHeight <= MOST_PIXELS); node.onerror = () => ok(false); node.src = url })
        if (good) return { node, kind, type: picture, close }
        node.removeAttribute('src'); close()
        return { node: null, kind: `${kind}, damaged or too large to show`, type: picture, close() {} }
    }
    if (text !== null) return {
        node: h('pre', { id: 'file-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': 'The text in the file' }, text.slice(0, SHOWN).replace(/[\ud800-\udbff]$/, '')),
        kind: /^(txt|text|)$/.test(ends(name)) ? 'Text' : `.${ends(name)} file, shown as text`, type: 'text/plain', short: text.length > SHOWN, lies, close() {} }
    return { node: null, kind: kindOf(bytes, name), type: 'application/octet-stream', lies, close() {} }
}
