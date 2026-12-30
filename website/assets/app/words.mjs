/* words.mjs (Issues__Send #844): words and files in one picture, for one person. Writer and reader share what is here.
 *
 * A text with files, for one person, goes as one zip made in this browser (zip.js), locked as any file and its key sealed for their key. The words are its
 * first record, named MESSAGE, at most MOST_WORDS bytes of UTF-8 after NFC. cl-1.security.semgrep's rules, 30 Dec 2026:
 *   - the record is the FIRST of the list of the zip, read as it stands, before names are cleaned, made unique or left out as helpers; its name is these bytes exactly
 *   - stored or deflated, not encrypted, a size of at most MOST_WORDS that it keeps when it is unpacked (the check of the zip too), and UTF-8 with no fault
 *   - shown only for a zip sealed for a person, as plain text, never as a link, with signs that hide or turn letters round shown as signs
 * Anything else is an ordinary file of the zip, as before. Nothing here stores or sends anything. */
import { unpack } from './zip.js'

export const MESSAGE = 'send-message-v1.txt'
export const MOST_WORDS = 16384
const NAME = new TextEncoder().encode(MESSAGE)

/** The words as they go: NFC, nothing taken away. Gives { text, bytes }, or { why } when they are too long. */
export function wordsToSend(text) {
    const nfc = String(text).normalize('NFC'), bytes = new TextEncoder().encode(nfc)
    return bytes.length > MOST_WORDS ? { why: 'long', over: bytes.length - MOST_WORDS } : { text: nfc, bytes }
}
/** The files of a zip with the words first: for writeZip(). items: [{ path, file }]. */
export function withWords(text, items) {
    const w = wordsToSend(text); if (w.why) throw Object.assign(new Error('These words are too long to go with the files.'), { code: 'long', over: w.over })
    return [{ path: MESSAGE, file: new File([w.bytes], MESSAGE, { type: 'text/plain', lastModified: Date.now() }) }, ...items]
}

/** The words of a zip, or null. bytes: the whole zip. first: readZip(bytes).first, the first record as it stands in the list. */
export async function wordsIn(bytes, first) {
    if (!first || first.raw.length !== NAME.length || first.raw.some((b, i) => b !== NAME[i])) return null
    if (first.method !== 0 && first.method !== 8 || first.flags & 0x2041 || first.size > MOST_WORDS) return null
    try { return new TextDecoder('utf-8', { fatal: true }).decode(await unpack(bytes, { ...first, stuck: '' }, MOST_WORDS)) } catch { return null }
}

/** Signs that hide letters or turn them round, and other signs that show nothing: as a small marked code, so that words cannot hide or reverse a name or an address. */
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g          // all but a new line, a return and a tab
export function shown(text, h) {
    const out = []; let at = 0
    for (const m of text.matchAll(HIDDEN)) { out.push(text.slice(at, m.index), h('code', { class: 'hidden-sign', title: 'A sign that is not shown' }, `U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)); at = m.index + m[0].length }
    out.push(text.slice(at)); return out.filter(x => x !== '')
}
