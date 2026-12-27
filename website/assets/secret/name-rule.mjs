/* name-rule.mjs: one rule for a name, for a card (key-card.mjs) and for an identity (accounts.mjs), so that no name of an identity can stop its swap
 * (security round 233, Info 2). A card holds a name in NFC, of at most 64 bytes of UTF-8, with no control, line or direction characters. */
export const NAME_BYTES = 64, NAME_CHARS = 40
const REFUSED = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069\u2028\u2029]/u, bytes = s => new TextEncoder().encode(s).length

/** True when a card can hold this name as it is (key-card.mjs refuses any other). */
export const nameOk = n => typeof n === 'string' && n !== '' && n === n.normalize('NFC').trim() && bytes(n) <= NAME_BYTES && !REFUSED.test(n)

/** The name as a card takes it: NFC, control and line characters as a space, direction marks taken out, spaces as one, cut between two characters
 *  (never in a surrogate pair) at 40 characters and 64 bytes. Gives '' when nothing is left, and only ever a name that nameOk takes. */
export function fits(name) {
    let out = ''; for (const c of String(name ?? '').normalize('NFC').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()) { if ([...out].length === NAME_CHARS || bytes(out + c) > NAME_BYTES) break; out += c }
    out = out.normalize('NFC').trim()
    return nameOk(out) ? out : ''
}
