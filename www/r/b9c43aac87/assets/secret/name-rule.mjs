/* secret/name-rule.mjs, with its comments: website/assets/secret/name-rule.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const NAME_BYTES = 64, NAME_CHARS = 40
const UNSEEN = /[\p{Cf}\p{Co}\p{Cs}\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u3164\ufe00-\ufe0f\uffa0\ufff0-\ufffb\u{e0000}-\u{e0fff}]/gu
const REFUSED = new RegExp(`[\\p{Cc}\\u2028\\u2029]|${UNSEEN.source}`, 'u'), BEFORE = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069\u2028\u2029]/u, bytes = s => new TextEncoder().encode(s).length

export const nameOk = n => typeof n === 'string' && n !== '' && n === n.normalize('NFC').trim() && bytes(n) <= NAME_BYTES && !REFUSED.test(n)
export const readName = n => typeof n === 'string' && n !== '' && n === n.normalize('NFC').trim() && bytes(n) <= NAME_BYTES && !BEFORE.test(n) ? fits(n) : ''

export function fits(name) {
    let out = ''; for (const c of String(name ?? '').normalize('NFC').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(UNSEEN, '').replace(/\s+/g, ' ').trim()) { if ([...out].length === NAME_CHARS || bytes(out + c) > NAME_BYTES) break; out += c }
    out = out.normalize('NFC').trim()
    return nameOk(out) ? out : ''
}
