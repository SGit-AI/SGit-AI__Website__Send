/* carry.mjs: what else a picture can hold. Beside a sealed secret that is a public key, an access key that is locked (access-card.mjs), the key of a file that was sent
 * (file-card.mjs), and the private key of a test agent, which is published on purpose. The strip then starts with the mark of the text form, "to." or "private.",
 * and after it stand the bytes of that text. The first byte of a sealed secret is its version and type, 17, 18 or 19 today,
 * and never a letter. So a reader knows which it has. */
/** The most bytes of text in a secret from /send/. The cells of the strip are still 6 pixels wide then, so a chat may make the picture smaller
 *  and save it again as JPEG: tests/test_agents.mjs does that. */
export const ROOM = 1500

const DAY = 86400000, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']      // our own words: browsers write dates differently, and a picture has to be the same
/** The end date for the words on a picture. It has no time in it: the same moment is another time, and often another day, where the
 *  other person is. The day that it names is over everywhere before the end comes, at UTC-12 too, which is 36 hours after it starts in UTC. */
export function untilLine(endsAt, now = Date.now()) {
    if (!endsAt) return 'It has no end date'        // below: the end is kept in quarters of an hour, rounded up, so it can be a little later than a day
    if (endsAt - now <= DAY + 3600000) return 'Open it the same day. It ends 24 hours after it was made.'
    return `Our page opens it until ${lastDay(endsAt)}`
}
/** The day that a picture names as its last (untilLine). A page says the same day, so that picture and page never name two (Issues__Send #749). */
export function lastDay(endsAt) { const d = new Date(endsAt - 1.5 * DAY); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` }
/** The same for a page: the day of the picture, or for one that ends within about a day, the moment in the reader's own time. */
export const untilWords = (endsAt, when, now = Date.now()) => endsAt - now <= DAY + 3600000 ? `${when(endsAt)}, your time` : lastDay(endsAt)

/** In front of a sealed access key. */
export const ACCESS = 'access.'
/** In front of the sealed key of a file (issue 418). */
export const FILE = 'file.'
/** The bytes for a picture: the mark, and then the sealed bytes. */
export const withMark = (mark, sealed) => { const out = new Uint8Array(mark.length + sealed.length); out.set([...mark].map(c => c.charCodeAt(0))); out.set(sealed, mark.length); return out }
const MARKS = { 'public-key': 'to.', 'private-key': 'private.' }
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** "to.…" or "private.…" as bytes for a strip: 555 and 523 of them. */
export function toBytes(text) {
    const mark = Object.values(MARKS).find(m => text.startsWith(m))
    if (!mark) throw new TypeError('not a key in its short form')
    return Uint8Array.from(mark + atob(text.slice(mark.length).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
}

/** { kind: 'public-key' | 'private-key', text }, { kind: 'access-key' | 'file', sealed: the bytes to open } or { kind: 'secret' }. Nothing here is checked: the Send API does that. */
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
