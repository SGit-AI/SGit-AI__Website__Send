/* app/take-kinds.mjs, with its comments: website/assets/app/take-kinds.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const MB = 1024 * 1024
export const MOST = { film: 100 * MB, sound: 100 * MB, picture: 30 * MB, text: MB }
const FILM = /^(iso[m2-9]|mp4[12]|avc1|av01|hvc1|dash|cmfc|M4V |qt  |3gp[4-7])$/, SOUND = /^M4[AB] $/
const letters = (b, from, to) => String.fromCharCode(...b.subarray(from, to))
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
export function cleanText(bytes) { try { return !/[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) } catch { return false } }

export async function know(blob, gives) {
    const seen = sniff(new Uint8Array(await blob.slice(0, 64).arrayBuffer()))
    if (seen) { const type = seen.end === 'webm' && blob.type === 'audio/webm' ? blob.type : seen.type; return gives.includes(seen.what) ? { ...seen, type, most: MOST[seen.what] } : null }
    if (!gives.includes('text') || !/^(|text\/plain|text\/markdown)(;.*)?$/.test(blob.type)) return null
    const text = { what: 'text', end: 'txt', type: 'text/plain', most: MOST.text }
    return blob.size > MOST.text || cleanText(new Uint8Array(await blob.arrayBuffer())) ? text : null
}
export const nameFor = (name, { what, end }) => ((what === 'text' ? '' : String(name ?? '').replace(/\.[^.]*$/, '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim()) || what) + '.' + end
