/* take-kinds.mjs: what /take/ accepts from a tool of ours (Issues__Send #1123), by its bytes and never by its name. Read by cl-1.security.semgrep as a plan, 31 December 2026.
 *   know(blob, gives) -> { what, end, type, most } | null      gives: what this tool may give, of 'film', 'picture', 'sound', 'text'
 * An unknown brand of MP4 is refused and not guessed: pictures of phones (HEIC, AVIF) begin with the same mark. A text has no first bytes that say what it is, so it has to be UTF-8 from its first byte
 * to its last, with no control characters, and it is always a .txt, whatever it says of itself. What the tool calls it can only refuse a text, never make one: an SVG is said to be a picture, and is none here. */
const MB = 1024 * 1024
export const MOST = { film: 100 * MB, sound: 100 * MB, picture: 30 * MB, text: MB }          // film and sound: what Google Drive takes too (MAX_BYTES of google.js)
const FILM = /^(iso[m2-9]|mp4[12]|avc1|av01|hvc1|dash|cmfc|M4V |qt  |3gp[4-7])$/, SOUND = /^M4[AB] $/
const letters = (b, from, to) => String.fromCharCode(...b.subarray(from, to))
/** By the first 64 bytes: { what, end, type } or null. */
export function sniff(b) {
    const is = (what, end, type) => ({ what, end, type }), brand = letters(b, 8, 12)
    if (letters(b, 4, 8) === 'ftyp') return FILM.test(brand) ? is('film', 'mp4', 'video/mp4') : SOUND.test(brand) ? is('sound', 'm4a', 'audio/mp4') : null
    if (letters(b, 0, 4) === '\x1a\x45\xdf\xa3') return is('film', 'webm', 'video/webm')
    if (letters(b, 0, 8) === '\x89PNG\r\n\x1a\n') return is('picture', 'png', 'image/png')
    if (letters(b, 0, 3) === '\xff\xd8\xff') return is('picture', 'jpg', 'image/jpeg')
    if (letters(b, 0, 4) === 'RIFF') return brand === 'WEBP' ? is('picture', 'webp', 'image/webp') : brand === 'WAVE' ? is('sound', 'wav', 'audio/wav') : null
    if (letters(b, 0, 5) === 'OggS\0') return is('sound', 'ogg', 'audio/ogg')
    if (letters(b, 0, 3) === 'ID3' && b[3] > 1 && b[3] < 5 || b[0] === 0xff && [0xfa, 0xf2, 0xe2].includes(b[1] & 0xfe) && b[2] >> 4 > 0 && b[2] >> 4 < 15 && (b[2] & 12) < 12) return is('sound', 'mp3', 'audio/mpeg')
    return null
}
/** Clean text: UTF-8, and no control characters but the tab and the ends of lines. */
export function cleanText(bytes) { try { return !/[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) } catch { return false } }

export async function know(blob, gives) {
    const seen = sniff(new Uint8Array(await blob.slice(0, 64).arrayBuffer()))
    if (seen) { const type = seen.end === 'webm' && blob.type === 'audio/webm' ? blob.type : seen.type; return gives.includes(seen.what) ? { ...seen, type, most: MOST[seen.what] } : null }          // a WebM can hold a sound alone: the recorder says which
    if (!gives.includes('text') || !/^(|text\/plain|text\/markdown)(;.*)?$/.test(blob.type)) return null
    const text = { what: 'text', end: 'txt', type: 'text/plain', most: MOST.text }
    return blob.size > MOST.text || cleanText(new Uint8Array(await blob.arrayBuffer())) ? text : null          // too large: said as that, and not read
}
/** Letters, digits, and a few signs; its ending is the one of what it is. A text gets no name from the tool: the first words of a letter easily become its name, and a name is read by more people. */
export const nameFor = (name, { what, end }) => ((what === 'text' ? '' : String(name ?? '').replace(/\.[^.]*$/, '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim()) || what) + '.' + end
