/* file-look.js: a look at a file that somebody sent, on /open/ (issues 393 and 399). A file from a stranger can be dangerous and can lie
 * about itself. So only these are shown, and neither its name nor a type inside it decides which:
 *
 *   a picture         PNG, JPEG, WebP or GIF, known by its first bytes, in an <img> from an address inside this browser (blob:)
 *   a movie, a sound  MP4, MOV, M4A, WebM, MP3, WAV or OGG, known by its first bytes, in the player of the browser: player.js
 *   a zip             as a list, and one file of it at a time, by these same rules: zip-look.js
 *   a text            valid UTF-8 with no control characters, as characters (textContent); HTML and SVG too. .md, .csv: markdown.js, csv.js
 *
 * Everything else, a PDF too, has only its name, its size and its kind. Nothing here is uploaded, saved or parsed as a page. */
import { h } from './ui.js'

const LONGEST_TEXT = 10 * 1024 * 1024, SHOWN = 20_000          // a longer text is not looked at, and of a long one the beginning is shown
export const MOST_PIXELS = 100_000_000                                // a small file can hold a picture that no phone can draw
/** The ending of a name, in small letters, or nothing. */
export const ends = name => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase() ?? ''
const ascii = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to))

/** The type of a picture by its first bytes, or null. */
export function pictureType(bytes) {
    if (ascii(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png'
    if (ascii(bytes, 0, 3) === '\xff\xd8\xff') return 'image/jpeg'
    if (/^GIF8[79]a$/.test(ascii(bytes, 0, 6))) return 'image/gif'
    if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'image/webp'
    return null
}
/** What a movie or a sound is by its first bytes, { type, tag, name }, or null. Each of these has bytes that no text has, so a text that begins with the same letters stays a text. */
export function mediaType(bytes) {
    const is = (type, tag, name) => ({ type, tag, name }), brand = ascii(bytes, 8, 12), mp3 = bytes[1] & 0xfe, [, , rate = 0] = bytes
    if (bytes[0] === 0 && bytes[1] === 0 && ascii(bytes, 4, 8) === 'ftyp' && !/^(hei|hev|mif|msf|avi)/.test(brand)) return /^M4[ABP]/.test(brand) ? is('audio/mp4', 'audio', 'M4A') : brand === 'qt  ' ? is('video/quicktime', 'video', 'MOV') : is('video/mp4', 'video', 'MP4')
    if (ascii(bytes, 0, 4) === '\x1a\x45\xdf\xa3' && ascii(bytes, 0, 64).includes('\x42\x82\x84webm')) return is('video/webm', 'video', 'WebM')
    if (ascii(bytes, 0, 3) === 'ID3' && bytes[3] > 1 && bytes[3] < 5 && bytes[4] < 0xff) return is('audio/mpeg', 'audio', 'MP3')
    if (bytes[0] === 0xff && [0xfa, 0xf2, 0xe2].includes(mp3) && rate >> 4 && rate >> 4 < 15 && (rate & 12) < 12) return is('audio/mpeg', 'audio', 'MP3')
    if (ascii(bytes, 0, 4) === 'RIFF' && brand === 'WAVE') return is('audio/wav', 'audio', 'WAV')
    if (ascii(bytes, 0, 5) === 'OggS\0') return ascii(bytes, 0, 64).includes('\x80theora') ? is('video/ogg', 'video', 'OGG') : is('audio/ogg', 'audio', 'OGG')
    return null
}
/** The text of a file, or null when it is anything else. */
export function textOf(bytes) {
    if (!bytes.length || bytes.length > LONGEST_TEXT || ascii(bytes, 0, 5) === '%PDF-') return null          // a PDF can be written in letters only
    try { const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); return /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(text) ? null : text } catch { return null }
}
/** The name without signs that turn the letters round: with them "photo exe.jpg" could be a program. */
export const plainName = name => (name || '').replace(/[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '').trim()

/** What a name with this ending promises. When the file is something else, the page says so. */
const PROMISE = [[/^(png|jpe?g|webp|gif)$/, 'a picture'], [/^(mp4|m4v|mov|webm)$/, 'a movie'], [/^(mp3|m4a|wav|og[ga])$/, 'a sound'], [/^zip$/, 'a zip']]
/** The ending and the promise that is not kept, or nothing. is: what it really is, one of the promises or null. A movie and a sound can be in the same kind of file. */
function lie(name, is) {
    const end = ends(name), said = PROMISE.find(([e]) => e.test(end))?.[1], heard = x => x === 'a sound' ? 'a movie' : x
    return said && heard(said) !== heard(is) ? { end, said } : null
}
/** Files that are a zip inside. They keep their name as a document or a program, and are not opened as a list. */
const IN_ZIP = { docx: 'Word document', docm: 'Word document with macros', dotx: 'Word template', xlsx: 'Excel sheet', xlsm: 'Excel sheet with macros', pptx: 'PowerPoint slides', pptm: 'PowerPoint slides with macros', odt: 'text document', ods: 'spreadsheet', odp: 'slides',
    pages: 'Pages document', numbers: 'Numbers sheet', key: 'Keynote slides', epub: 'E-book', apk: 'Android app', ipa: 'iPhone app', jar: 'Java program', xpi: 'browser extension' }
const isZip = bytes => /^PK(\x03\x04|\x05\x06)$/.test(ascii(bytes, 0, 4))
/** What kind it is, in words. By its first bytes where we know them, and else only what its name says. */
export function kindOf(bytes, name) {
    const end = ends(name), start = ascii(bytes, 0, 4)
    if (!bytes.length) return 'Empty file'
    if (start === '%PDF') return 'PDF document'
    if (isZip(bytes)) return IN_ZIP[end] ?? 'ZIP file'
    if (start.startsWith('MZ')) return 'Windows program'
    if (ascii(bytes, 4, 8) === 'ftyp') return /^(hei|hev|mif|msf)/.test(ascii(bytes, 8, 12)) ? 'HEIC picture' : /^avi/.test(ascii(bytes, 8, 12)) ? 'AVIF picture' : ascii(bytes, 8, 11) === 'M4A' ? 'Sound' : 'Video'
    return end ? `.${end} file` : 'Unknown kind'
}

/** { node, kind, type, short, lies, all, close }: what to show or null, the type to share, a text longer than shown, what its name falsely
 *  promises, many files that Save gives all of, a close that frees the picture. inside: from a zip, whose zips are not opened */
export async function lookAt(bytes, name, near = {}) {
    const picture = pictureType(bytes), text = picture ? null : textOf(bytes), media = picture || text !== null ? null : mediaType(bytes)
    if (picture) {
        const lies = lie(name, 'a picture'), kind = `${{ 'image/png': 'PNG', 'image/jpeg': 'JPEG', 'image/webp': 'WebP', 'image/gif': 'GIF' }[picture]} picture`, url = URL.createObjectURL(new Blob([bytes], { type: picture })), close = () => URL.revokeObjectURL(url)
        const node = h('img', { class: 'file-picture', alt: name ? `The picture ${name}` : 'The picture' })
        const good = await new Promise(ok => { node.onload = () => ok(node.naturalWidth * node.naturalHeight <= MOST_PIXELS); node.onerror = () => ok(false); node.src = url })
        if (good) return { node, kind, type: picture, lies, close }
        node.removeAttribute('src'); close()
        return { node: null, kind: `${kind}, damaged or too large to show`, type: picture, lies, close() {} }
    }
    if (media) {
        const { player } = await import('./player.js'), { node, tag, close } = await player(bytes, media, name), kind = tag !== media.tag ? `${media.name}, only the sound` : `${media.name} ${tag === 'video' ? 'movie' : 'sound'}`
        return { node, kind: node ? kind : `${kind}, which your browser cannot play`, type: media.type, lies: lie(name, 'a movie'), close }
    }
    const v = text && { md: 'markdown', markdown: 'markdown', csv: 'csv', tsv: 'csv' }[ends(name)], md = v && await import(`./${v}.js`).then(m => m.page(text, near)).catch(() => 0)
    if (md) return { node: md, kind: md.kind, type: md.type, close: md.close }
    if (text !== null) return {
        node: h('pre', { id: 'file-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': 'The text in the file' }, text.slice(0, SHOWN).replace(/[\ud800-\udbff]$/, '')),
        kind: /^(txt|text|)$/.test(ends(name)) ? 'Text' : `.${ends(name)} file, shown as text`, type: 'text/plain', short: text.length > SHOWN, lies: lie(name, null), close() {} }
    if (!near.inside && isZip(bytes) && !IN_ZIP[ends(name)]) return { type: 'application/zip', lies: lie(name, 'a zip'), ...await (await import('./zip-look.js')).zipLook(bytes, name, lookAt) }
    const kind = kindOf(bytes, name)
    return { node: null, kind, type: 'application/octet-stream', lies: lie(name, / picture$/.test(kind) ? 'a picture' : isZip(bytes) ? 'a zip' : null), close() {} }
}

const note = text => h('p', { class: 'muted' }, text)
/** What the page says about it, right below it and then below its name. */
export const notesOf = (look, id = 'lies') => ({
    near: [look.node?.id === 'file-text' && note('The sender wrote this text, not us.'), look.short && note('This is only the beginning. Save the file to read all of it.')],
    after: [look.lies && h('p', { class: 'sg-warn', id }, `Its name ends in .${look.lies.end}, but it is not ${look.lies.said}. Be careful with it.`),
        !look.node && !look.empty && note('We do not show this kind here. Open it on your device only when you know who sent it.')] })
