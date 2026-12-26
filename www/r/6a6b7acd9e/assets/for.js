/* for.js: "send something to this key", from one page to another. The public key goes as a note in this tab, and never in an address (issue 299). /send/ and the
 * pages with the same form read it once and take it away. The note carries the time it was written, and one older than a minute is not used, so that a note that
 * was never read cannot choose somebody on a later visit. Without a place for the note, the page opens with nobody chosen. */
export const FOR = 'send.sgit.ai.for', FRESH = 60 * 1000
export function goTo(publicText, page = '/send/') {
    try { sessionStorage.setItem(FOR, JSON.stringify({ key: publicText, at: Date.now() })) } catch { /* no storage */ }
    location.href = page
}
/** The note, read once: its key when it is less than a minute old, otherwise null. It is taken away in either case. */
export function takeNote(now = Date.now()) {
    let raw = null
    try { raw = sessionStorage.getItem(FOR); sessionStorage.removeItem(FOR) } catch { return null }
    try { const { key, at } = JSON.parse(raw); return typeof key === 'string' && key && Number.isFinite(at) && at <= now && now - at <= FRESH ? key : null } catch { return null }
}
for (const b of document.querySelectorAll('[data-send-to]')) b.addEventListener('click', () => goTo(document.getElementById(b.dataset.sendTo).textContent.trim()))
