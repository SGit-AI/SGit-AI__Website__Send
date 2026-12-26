/* secret/pass-on.mjs, with its comments: website/assets/secret/pass-on.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const NOTE = 'send.sgit.ai.pass-on'
export const FROM = ['picture', 'text', 'link'], AGAIN = 'again'

export function leaveNote(sealed, noun, picture, mark) {
    const leave = what => { const note = JSON.stringify({ ...what, at: Date.now() }); try { sessionStorage.setItem(NOTE, note); return sessionStorage.getItem(NOTE) === note } catch { return false } }
    const m = mark ? { mark } : {}
    return !!picture && leave({ sealed, noun, picture, ...m }) || leave({ sealed, noun, ...m })
}
export const small = canvas => { try { return canvas.width ? canvas.toDataURL('image/jpeg', .85) : undefined } catch { return undefined } }
export function sweep(now = Date.now()) {
    try { const n = JSON.parse(sessionStorage.getItem(NOTE)); if (n && !(now - n.at >= 0 && now - n.at <= 60000)) sessionStorage.removeItem(NOTE) } catch { try { sessionStorage.removeItem(NOTE) } catch { /* no storage */ } }
}
export function takeNote(from = FROM) {
    let note = null
    try { note = sessionStorage.getItem(NOTE); sessionStorage.removeItem(NOTE) } catch { return null }          // it could not be removed, so it does not count
    try { const { sealed, noun, at, picture, mark } = JSON.parse(note), age = Date.now() - at; return typeof sealed === 'string' && from.includes(noun) && age >= 0 && age <= 60000 ? { sealed, noun, picture: typeof picture === 'string' && picture.length < 3e6 ? picture : undefined, mark: typeof mark === 'string' && /^[a-hj-km-np-z2-9]{4}$/.test(mark) ? mark : undefined } : null } catch { return null }      // read once, and only for a minute (issue 385)
}
sweep()          // wherever a page can leave or take a note, a stale one goes at once
