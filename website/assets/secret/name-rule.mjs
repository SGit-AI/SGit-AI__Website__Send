/* name-rule.mjs: one rule for a name, for a card (key-card.mjs) and for an identity (accounts.mjs), so that no name of an identity can stop its swap
 * (security round 233, Info 2). A card holds a name in NFC, of at most 64 bytes of UTF-8, with no control, line or direction characters. */
export const NAME_BYTES = 64, NAME_CHARS = 40
/** What nobody sees: format and private characters, and the others that Unicode says to leave out, the class of agent.py for a stranger's words. Direction marks are among them. */
const UNSEEN = /[\p{Cf}\p{Co}\p{Cs}\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u3164\ufe00-\ufe0f\uffa0\ufff0-\ufffb\u{e0000}-\u{e0fff}]/gu
const REFUSED = new RegExp(`[\\p{Cc}\\u2028\\u2029]|${UNSEEN.source}`, 'u'), BEFORE = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069\u2028\u2029]/u, bytes = s => new TextEncoder().encode(s).length

/** True when a card can hold this name as it is (key-card.mjs refuses any other). A name with an emoji is fine; the joiners and variation selectors inside some emoji are not, so fits() takes them out. */
export const nameOk = n => typeof n === 'string' && n !== '' && n === n.normalize('NFC').trim() && bytes(n) <= NAME_BYTES && !REFUSED.test(n)
/** A name that came from before this rule, in a card or a persona file: taken when the rule of then took it, without what nobody sees. '' when nothing is left. */
export const readName = n => typeof n === 'string' && n !== '' && n === n.normalize('NFC').trim() && bytes(n) <= NAME_BYTES && !BEFORE.test(n) ? fits(n) : ''

/** The name as a card takes it: NFC, control and line characters as a space, direction marks taken out, spaces as one, cut between two characters
 *  (never in a surrogate pair) at 40 characters and 64 bytes. What nobody sees is taken out (UNSEEN). Gives '' when nothing is left, and only ever a name that nameOk takes. */
export function fits(name) {
    let out = ''; for (const c of String(name ?? '').normalize('NFC').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(UNSEEN, '').replace(/\s+/g, ' ').trim()) { if ([...out].length === NAME_CHARS || bytes(out + c) > NAME_BYTES) break; out += c }
    out = out.normalize('NFC').trim()
    return nameOk(out) ? out : ''
}
