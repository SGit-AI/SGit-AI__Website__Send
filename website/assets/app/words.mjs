/* words.mjs (Issues__Send #844): words and files in one picture, for one person. Writer and reader share what is here.
 *
 * A text with files, for one person, goes as one zip made in this browser (zip.js), locked as any file and its key sealed for their key. The words are its
 * first record, named MESSAGE, at most MOST_WORDS bytes of UTF-8 after NFC. cl-1.security.semgrep's rules, 30 Dec 2026:
 *   - the record is the FIRST of the list of the zip, read as it stands, before names are cleaned, made unique or left out as helpers; its name is these bytes exactly
 *   - stored or deflated, not encrypted, a size of at most MOST_WORDS that it keeps when it is unpacked (the check of the zip too), and UTF-8 with no fault
 *   - shown only for a zip sealed for a person, as plain text, never as a link, with signs that hide or turn letters round shown as signs
 * Anything else is an ordinary file of the zip, as before. Nothing here stores or sends anything. */
import { unpack, cleanPath } from './zip.js'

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
    return [{ path: MESSAGE, file: new File([w.bytes], MESSAGE, { type: 'text/plain', lastModified: Date.now() }) }, ...reserved(items)]
}
/** The name is ours: a chosen file that would be called so in the zip gets another name, with words or without (security, 30 Dec). */
export const reserved = items => items.map(i => cleanPath(i.path) === MESSAGE ? { ...i, path: 'send-message-v1 (file).txt' } : i)

/** The words of a zip, or null. bytes: the whole zip. first: readZip(bytes).first, the first record as it stands in the list. */
export async function wordsIn(bytes, first) {
    if (!first || first.raw.length !== NAME.length || first.raw.some((b, i) => b !== NAME[i])) return null
    if (first.method !== 0 && first.method !== 8 || first.flags & 0x2041 || first.size > MOST_WORDS) return null
    try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await unpack(bytes, { ...first, stuck: '' }, MOST_WORDS)) } catch { return null }
}

/** Signs that hide letters or turn them round, and other signs that show nothing: as a small marked code, so that words cannot hide or reverse a name or an address. */
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u2069\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff9-\ufffb\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/gu          // all but a new line, a return and a tab; the tags and the selectors of variation can carry whole hidden sentences (security)
/** The signs that an emoji is made of, left as they are, narrowly (security, 30 Dec): one selector of variation right after an emoji or before the sign of a
 *  key cap, and a joiner between two emoji. A second selector, one after anything else, the large selectors and every tag stay shown. */
const PICTURE = /^\p{Extended_Pictographic}$/u, TONE = /^[\uFE0F\u{1F3FB}-\u{1F3FF}]$/u
/** One sign at a time, and never a search through the whole text: Chromium 153 and 158 did not agree on a joiner after a tone of skin. */
const isPicture = sign => PICTURE.test(sign ?? '')
function ofEmoji(sign, before, after) {
    const last = [...before.slice(-4)], [next] = after.slice(0, 2)
    if (sign === '\uFE0F' || sign === '\uFE0E') return isPicture(last.at(-1)) || after.startsWith('\u20E3') && !/[\uFE00-\uFE0F]$/.test(before.slice(-1))
    return sign === '\u200D' && isPicture(last.at(TONE.test(last.at(-1) ?? '') ? -2 : -1)) && isPicture(next)
}
export function shown(text, h) {
    const out = []; let at = 0
    for (const m of text.matchAll(HIDDEN)) { if (ofEmoji(m[0], text.slice(0, m.index), text.slice(m.index + m[0].length))) continue; out.push(text.slice(at, m.index), h('code', { class: 'hidden-sign', title: 'A sign that is not shown' }, `U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)); at = m.index + m[0].length }
    out.push(text.slice(at)); return out.filter(x => x !== '')
}
