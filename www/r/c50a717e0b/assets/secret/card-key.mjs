/* secret/card-key.mjs, with its comments: website/assets/secret/card-key.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const CARD_KEY = 'card-key', CARD_ANSWER = 'card-answer', VERSION = 1, NUMBER = 16
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
function fromB64(text) {
    if (!/^[\w-]{2,2000}$/.test(text)) throw refuse()
    try { return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) } catch { throw refuse() }
}
const NEWER = 'A newer page than this one made it. Load the page again.', DAMAGED = 'The part with the key is damaged.'
const WHY = { newer: NEWER, changed: 'Its signature does not fit: somebody changed it.', name: 'Its name has letters that a page cannot show safely.', date: 'It is dated in the future.' }
const refuse = (say = DAMAGED) => Object.assign(new Error(say), { name: 'CardKeyError' })
const version = b => { if (b !== VERSION) throw refuse(b > VERSION && b < 32 ? NEWER : DAMAGED) }
const cut = (text, n = text.indexOf('\n')) => { if (n < 0) throw refuse(); return [text.slice(0, n), text.slice(n + 1)] }

export function pack({ number = null, card, text }) {
    if (number && number.length !== NUMBER) throw new TypeError('the number has 16 bytes')
    return `${b64(Uint8Array.of(VERSION, number ? 1 : 0, ...number ?? [], card.length >> 8, card.length & 255, ...card))}\n${text}`
}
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
export function unpackAnswer(whole) {
    const [head, rest] = cut(whole), b = fromB64(head), [template, text] = cut(rest); version(b[0])
    if (b.length !== 1 + NUMBER || !['card', CARD_KEY].includes(template)) throw refuse()
    return { number: b64(b.subarray(1)), template, text }
}

export const noteOf = got => got?.read && got.number ? { to: b64(got.card), number: b64(got.number) } : null
export const NOTE = 'send.sgit.ai.card-back'
const TAB = 'send.sgit.ai.card-for'
export function began() {
    let raw = null; try { raw = sessionStorage.getItem(TAB) } catch { /* nothing is kept here, so nothing was begun here either */ }
    if (raw === null) return null
    try { const { to, number } = JSON.parse(raw); if (to && number) return { to: String(to), number: String(number) } } catch { /* then it is broken */ }
    return { broken: true }
}
export function begin({ to, number }) { const all = JSON.stringify({ to, number }); try { sessionStorage.setItem(TAB, all); return sessionStorage.getItem(TAB) === all } catch { return false } }
export function ordinary() { try { for (const k of [TAB, NOTE]) sessionStorage.removeItem(k); return sessionStorage.getItem(TAB) === null } catch { return false } }
export function leave(note, more = {}) { if (note?.to && !begin(note)) return false; try { sessionStorage.setItem(NOTE, JSON.stringify({ at: Date.now(), ...note, ...more })); return true } catch { return false } }
export const NO_NOTE = 'This browser keeps no note for the next page, so you cannot answer that key here.'
export async function fromNote(note) {
    const number = fromB64(String(note?.number)); if (number.length !== NUMBER) throw refuse()
    return { number, read: await (await import('./key-card.mjs')).readCard(fromB64(String(note.to))) }
}
export const text64 = b64, bytes64 = fromB64
