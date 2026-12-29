/* secret/carry.mjs, with its comments: website/assets/secret/carry.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const ROOM = 1500

const DAY = 86400000, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']      // our own words: browsers write dates differently, and a picture has to be the same
export function untilLine(endsAt, now = Date.now()) {
    if (!endsAt) return 'It has no end date'        // below: the end is kept in quarters of an hour, rounded up, so it can be a little later than a day
    if (endsAt - now <= DAY + 3600000) return 'Open it the same day. It ends 24 hours after it was made.'
    return `Our page opens it until ${lastDay(endsAt)}`
}
export function lastDay(endsAt) { const d = new Date(endsAt - 1.5 * DAY); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` }
export const untilWords = (endsAt, when, now = Date.now()) => endsAt - now <= DAY + 3600000 ? `${when(endsAt)}, your time` : lastDay(endsAt)

export const ACCESS = 'access.'
export const FILE = 'file.'
export const withMark = (mark, sealed) => { const out = new Uint8Array(mark.length + sealed.length); out.set([...mark].map(c => c.charCodeAt(0))); out.set(sealed, mark.length); return out }
const MARKS = { 'public-key': 'to.', 'private-key': 'private.' }
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export function toBytes(text) {
    const mark = Object.values(MARKS).find(m => text.startsWith(m))
    if (!mark) throw new TypeError('not a key in its short form')
    return Uint8Array.from(mark + atob(text.slice(mark.length).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
}

export function whatIs(bytes) {
    const starts = mark => [...mark].every((c, i) => bytes[i] === c.charCodeAt(0))
    for (const [kind, mark] of [['part', 'part.'], ['key', 'key.']]) if (starts(mark)) return { kind }          // a half of a pair (#522): pair.mjs reads it
    if (starts('letter.')) return { kind: 'letter', letter: bytes.slice(7) }          // a letter (#574): letter.mjs reads it, where a key is
    if (starts(ACCESS)) return { kind: 'access-key', sealed: bytes.slice(ACCESS.length) }
    if (starts(FILE)) return { kind: 'file', sealed: bytes.slice(FILE.length) }
    for (const [kind, mark] of [['card', 'card.'], ['answer', 'answer.']]) if (starts(mark)) return { kind, card: bytes.slice(mark.length) }      // a key card, version 2, and the answer to one (issue 410): key-card.mjs
    for (const [kind, mark] of Object.entries(MARKS)) if (starts(mark)) return { kind, text: mark + base64url(bytes.subarray(mark.length)) }
    return { kind: 'secret' }
}
