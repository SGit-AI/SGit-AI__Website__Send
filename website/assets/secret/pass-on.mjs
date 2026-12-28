/* pass-on.mjs: one page of ours gives another what it found, as a note in the session storage of this tab, never in an address. Read once, removed at once, and only for a minute.
 * picture, text, link: a secret, for /secret/, which can talk to nobody (#315). person: for /open/ (#299). again: no secret in it, ask once more. access key: for /settings/ (#343).
 * file, own: the key of a file, for /open/ (#418). card, answer: a key card, for the home page (#410). */
const NOTE = 'send.sgit.ai.pass-on'
export const FROM = ['picture', 'text', 'link'], AGAIN = 'again'
let left = 0          // when this page left a note itself, and nothing else of it: that note is for the next page. On a slow connection a part of this page starts only after that, and took it away (#534)

/** Leaves the note. noun: what it came from. picture: the picture that was given, small and as a data: address, so that the next page can show it. Without room for it the note goes alone. false: this browser keeps no notes, so nothing was left.
 *  mark: a secret joined from the two halves of a pair (#522); /secret/ checks it after opening, and only /secret/ opens it (security round 174). */
export function leaveNote(sealed, noun, picture, mark) {
    const leave = what => { const at = Date.now(), note = JSON.stringify({ ...what, at }); try { sessionStorage.setItem(NOTE, note); left = at; return sessionStorage.getItem(NOTE) === note } catch { return false } }
    const m = mark ? { mark } : {}
    return !!picture && leave({ sealed, noun, picture, ...m }) || leave({ sealed, noun, ...m })
}
/** The picture on a canvas of the page, for a note. */
export const small = canvas => { try { return canvas.width ? canvas.toDataURL('image/jpeg', .85) : undefined } catch { return undefined } }
/** Removes a note that nobody took, when it is older than a minute or has no time (issue 385, security round 38). */
export function sweep(now = Date.now()) {
    try { const n = JSON.parse(sessionStorage.getItem(NOTE)); if (n && !(now - n.at >= 0 && now - n.at <= 60000)) sessionStorage.removeItem(NOTE) } catch { try { sessionStorage.removeItem(NOTE) } catch { /* no storage */ } }
}
/** Reads the note and removes it: { sealed, noun, picture }, or null. from: what this page takes. What is in it is checked by the page, as with everything that it is given. */
export function takeNote(from = FROM) {
    let note = null
    try { note = sessionStorage.getItem(NOTE); if (left && note?.endsWith(`"at":${left}}`)) return null; sessionStorage.removeItem(NOTE) } catch { return null }          // it could not be removed, so it does not count
    try { const { sealed, noun, at, picture, mark } = JSON.parse(note), age = Date.now() - at; return typeof sealed === 'string' && from.includes(noun) && age >= 0 && age <= 60000 ? { sealed, noun, picture: typeof picture === 'string' && picture.length < 3e6 ? picture : undefined, mark: typeof mark === 'string' && /^[a-hj-km-np-z2-9]{4}$/.test(mark) ? mark : undefined } : null } catch { return null }      // read once, and only for a minute (issue 385)
}
/** Removes the note that this page has just left, for a page that opened the next one in a new tab: that tab has a copy of its own, and this one keeps nothing. */
export function dropNote() { left = 0; try { sessionStorage.removeItem(NOTE) } catch { /* no storage */ } }
sweep()          // wherever a page can leave or take a note, a stale one goes at once
