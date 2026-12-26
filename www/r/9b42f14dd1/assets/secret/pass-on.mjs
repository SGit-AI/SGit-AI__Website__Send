/* pass-on.mjs: /open/ gives a secret that needs no key of a person to /secret/, because that page can talk to nobody (issue 315).
 * The encrypted bytes go as a note in the session storage of this tab, and never in an address. /secret/ reads the note once and removes it at
 * once. The other way round: an old link for one person, pasted on /secret/, goes to /open/ as 'person' (issue 299). And 'again' has no secret in it: a page that only
 * looks found one of our pictures, and /secret/ asks for it once more. A locked access key goes to /settings/ in the same way, from /secret/ (issue 343). The sealed key of a file goes to /open/ as 'file', from every page that
 * found one in a picture (issue 418), and /keys/ gives /open/ the address and the key of a file that this browser sent itself as 'own', so that neither is in an address. A secret with no lock can be read from its bytes, so /open/ also removes a note that was left behind when /secret/ did not load. A key card, or its answer, goes from /open/ to the home page as 'card' or 'answer' (issue 410). */
const NOTE = 'send.sgit.ai.pass-on'
export const FROM = ['picture', 'text', 'link'], AGAIN = 'again'

/** Leaves the note. noun: what it came from. picture: the picture that was given, small and as a data: address, so that the next page can show it. Without room for it the note goes alone. false: this browser keeps no notes, so nothing was left. */
export function leaveNote(sealed, noun, picture) {
    const leave = what => { const note = JSON.stringify({ ...what, at: Date.now() }); try { sessionStorage.setItem(NOTE, note); return sessionStorage.getItem(NOTE) === note } catch { return false } }
    return !!picture && leave({ sealed, noun, picture }) || leave({ sealed, noun })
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
    try { note = sessionStorage.getItem(NOTE); sessionStorage.removeItem(NOTE) } catch { return null }          // it could not be removed, so it does not count
    try { const { sealed, noun, at, picture } = JSON.parse(note), age = Date.now() - at; return typeof sealed === 'string' && from.includes(noun) && age >= 0 && age <= 60000 ? { sealed, noun, picture: typeof picture === 'string' && picture.length < 3e6 ? picture : undefined } : null } catch { return null }      // read once, and only for a minute (issue 385)
}
sweep()          // wherever a page can leave or take a note, a stale one goes at once
