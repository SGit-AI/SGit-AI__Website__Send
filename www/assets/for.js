/* for.js: "send something to this key", from one page to another. The public key goes as a note in this tab, and never in an address (issue 299). /send/ and the
 * pages with the same form read it once and take it away. Without a place for the note, the page opens with nobody chosen. */
export const FOR = 'send.sgit.ai.for'
export function goTo(publicText, page = '/send/') {
    try { sessionStorage.setItem(FOR, publicText) } catch { /* no storage */ }
    location.href = page
}
for (const b of document.querySelectorAll('[data-for]')) b.addEventListener('click', () => goTo(document.getElementById(b.dataset.for).textContent.trim()))
