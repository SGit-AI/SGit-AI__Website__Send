/* carry.mjs: what else the strip in a picture can hold. Beside a sealed secret that is a public key, and the private key of a
 * test agent, which is published on purpose. The strip then starts with the mark of the text form, "to." or "private.",
 * and after it stand the bytes of that text. The first byte of a sealed secret is its version and type, 17, 18 or 19 today,
 * and never a letter. So a reader knows which of the three it has before it does anything with it. */
/** The most bytes of text in a message as a picture: then a chat may make the picture smaller and save it again, see tests/test_agents.mjs. */
export const ROOM = 600

const MARKS = { 'public-key': 'to.', 'private-key': 'private.' }
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** "to.…" or "private.…" as bytes for a strip: 555 and 523 of them. */
export function toBytes(text) {
    const mark = Object.values(MARKS).find(m => text.startsWith(m))
    if (!mark) throw new TypeError('not a key in its short form')
    return Uint8Array.from(mark + atob(text.slice(mark.length).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
}

/** { kind: 'public-key' | 'private-key', text } or { kind: 'secret' }. Nothing here is checked: the Send API does that. */
export function whatIs(bytes) {
    for (const [kind, mark] of Object.entries(MARKS)) if ([...mark].every((c, i) => bytes[i] === c.charCodeAt(0))) return { kind, text: mark + base64url(bytes.subarray(mark.length)) }
    return { kind: 'secret' }
}
