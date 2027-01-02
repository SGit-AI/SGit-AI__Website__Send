/* card-key.mjs: a card that carries the key of whoever sent it, and the answer that only that key opens (Issues__Send #1103). It draws and sends nothing. Only leave() keeps something: a note for the next page.
 * Both are the text of a secret as seal() locks it today, with a template of their own. The form, as cl-2.security asked for it on 1 January 2027:
 *
 *   template 'card-key'      base64url(head) "\n" the message
 *     head: 1 byte version (1), 1 byte flags (bit 0: a number is there; every other bit is zero), 16 bytes number (only with bit 0), 2 bytes length, and the key card of key-card.mjs
 *   template 'card-answer'   base64url(1 byte version (1), 16 bytes: the number of the card that it answers) "\n" 'card' or 'card-key' "\n" what that template holds
 *
 * Everything that comes in is a stranger's: the key card goes through exactly the checks of "Swap keys" (readCard). It proves nobody: whoever had the card on the way can have put a key of their own in it.
 * An answer is not signed by itself. Only public keys are ever read here. */
export const CARD_KEY = 'card-key', CARD_ANSWER = 'card-answer', VERSION = 1, NUMBER = 16
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
function fromB64(text) {
    if (!/^[\w-]{2,2000}$/.test(text)) throw refuse()
    try { return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) } catch { throw refuse() }
}
const NEWER = 'A newer page than this one made it. Load the page again.', DAMAGED = 'The part with the key is damaged.'
/** Why, in words of our own, for what readCard refuses. */
const WHY = { newer: NEWER, changed: 'Its signature does not fit: somebody changed it.', name: 'Its name has letters that a page cannot show safely.', date: 'It is dated in the future.' }
const refuse = (say = DAMAGED) => Object.assign(new Error(say), { name: 'CardKeyError' })
const version = b => { if (b !== VERSION) throw refuse(b > VERSION && b < 32 ? NEWER : DAMAGED) }
const cut = (text, n = text.indexOf('\n')) => { if (n < 0) throw refuse(); return [text.slice(0, n), text.slice(n + 1)] }

/** number: 16 bytes, or null. card: the bytes of my key card. */
export function pack({ number = null, card, text }) {
    if (number && number.length !== NUMBER) throw new TypeError('the number has 16 bytes')
    return `${b64(Uint8Array.of(VERSION, number ? 1 : 0, ...number ?? [], card.length >> 8, card.length & 255, ...card))}\n${text}`
}
/** What a card holds: { text, number, card, read }, or { text, problem } when the part with the key cannot be used: then there is no name and no answer, and the message is still there to read. */
export async function unpack(whole) {
    let text = ''
    try {
        const [head, rest] = cut(whole); text = rest; const b = fromB64(head); version(b[0]); if (b[1] & ~1) throw refuse()
        const at = b[1] & 1 ? 2 + NUMBER : 2; if (b.length < at + 2 || b.length !== at + 2 + (b[at] << 8 | b[at + 1])) throw refuse()
        const card = b.slice(at + 2), read = await (await import('./key-card.mjs')).readCard(card)
        return { text, number: b[1] & 1 ? b.slice(2, at) : null, card, read }
    } catch (e) { return { text, problem: e.name === 'CardKeyError' ? e.message : WHY[e.code] ?? DAMAGED } }
}
export const packAnswer = ({ number, template, text }) => `${b64(Uint8Array.of(VERSION, ...number))}\n${template}\n${text}`
/** { number, template, text }, or an error that a page can show. */
export function unpackAnswer(whole) {
    const [head, rest] = cut(whole), b = fromB64(head), [template, text] = cut(rest); version(b[0])
    if (b.length !== 1 + NUMBER || !['card', CARD_KEY].includes(template)) throw refuse()
    return { number: b64(b.subarray(1)), template, text }
}

/** What goes from the page that opened a card to the card creator: its key and its number, both public, and nothing else of it. */
export const noteOf = got => got?.read && got.number ? { to: b64(got.card), number: b64(got.number) } : null
export const NOTE = 'send.sgit.ai.card-back'
/** The answer that this tab began: the same key and number, written at the press and before the page is left. From then on no page of this tab makes a card without that key, by whatever way one comes there, until the person presses "Make an ordinary card" (cl-2.security, 1 January 2027). */
const TAB = 'send.sgit.ai.card-for'
/** { to, number }, or { broken } when something lies there that cannot be read: that holds too. null: this tab began no answer, or this browser keeps nothing. */
export function began() {
    let raw = null; try { raw = sessionStorage.getItem(TAB) } catch { /* nothing is kept here, so nothing was begun here either */ }
    if (raw === null) return null
    try { const { to, number } = JSON.parse(raw); if (to && number) return { to: String(to), number: String(number) } } catch { /* then it is broken */ }
    return { broken: true }
}
/** false: it cannot be kept. */
export function begin({ to, number }) { const all = JSON.stringify({ to, number }); try { sessionStorage.setItem(TAB, all); return sessionStorage.getItem(TAB) === all } catch { return false } }
/** Only at the press "Make an ordinary card". false: it is still there. */
export function ordinary() { try { for (const k of [TAB, NOTE]) sessionStorage.removeItem(k); return sessionStorage.getItem(TAB) === null } catch { return false } }
/** "Make one back" was pressed: the note for the card creator, which takes it at once. note: of noteOf(), or null. false: this browser keeps no note, and with a key in it the page must not go on, because an open card would be made there. */
export function leave(note, more = {}) { if (note?.to && !begin(note)) return false; try { sessionStorage.setItem(NOTE, JSON.stringify({ at: Date.now(), ...note, ...more })); return true } catch { return false } }
export const NO_NOTE = 'This browser keeps no note for the next page, so you cannot answer that key here.'
/** And back, with every check once more, because it lay in the storage of the tab. */
export async function fromNote(note) {
    const number = fromB64(String(note?.number)); if (number.length !== NUMBER) throw refuse()
    return { number, read: await (await import('./key-card.mjs')).readCard(fromB64(String(note.to))) }
}
export const text64 = b64, bytes64 = fromB64
