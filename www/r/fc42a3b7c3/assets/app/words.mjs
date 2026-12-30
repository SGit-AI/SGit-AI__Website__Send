/* app/words.mjs, with its comments: website/assets/app/words.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { unpack } from './zip.js'

export const MESSAGE = 'send-message-v1.txt'
export const MOST_WORDS = 16384
const NAME = new TextEncoder().encode(MESSAGE)

export function wordsToSend(text) {
    const nfc = String(text).normalize('NFC'), bytes = new TextEncoder().encode(nfc)
    return bytes.length > MOST_WORDS ? { why: 'long', over: bytes.length - MOST_WORDS } : { text: nfc, bytes }
}
export function withWords(text, items) {
    const w = wordsToSend(text); if (w.why) throw Object.assign(new Error('These words are too long to go with the files.'), { code: 'long', over: w.over })
    return [{ path: MESSAGE, file: new File([w.bytes], MESSAGE, { type: 'text/plain', lastModified: Date.now() }) }, ...items]
}

export async function wordsIn(bytes, first) {
    if (!first || first.raw.length !== NAME.length || first.raw.some((b, i) => b !== NAME[i])) return null
    if (first.method !== 0 && first.method !== 8 || first.flags & 0x2041 || first.size > MOST_WORDS) return null
    try { return new TextDecoder('utf-8', { fatal: true }).decode(await unpack(bytes, { ...first, stuck: '' }, MOST_WORDS)) } catch { return null }
}

const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g          // all but a new line, a return and a tab
export function shown(text, h) {
    const out = []; let at = 0
    for (const m of text.matchAll(HIDDEN)) { out.push(text.slice(at, m.index), h('code', { class: 'hidden-sign', title: 'A sign that is not shown' }, `U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)); at = m.index + m[0].length }
    out.push(text.slice(at)); return out.filter(x => x !== '')
}
