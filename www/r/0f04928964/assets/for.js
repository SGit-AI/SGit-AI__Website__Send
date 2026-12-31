/* for.js, with its comments: website/assets/for.js of github.com/SGit-AI/SGit-AI__Website__Send */
export const FOR = 'send.sgit.ai.for', FRESH = 60 * 1000
export let noteCard = null
export function goTo(publicText, page = '/send/', card = null) {
    try { sessionStorage.setItem(FOR, JSON.stringify({ key: publicText, at: Date.now(), ...(typeof card === 'string' && card ? { card } : {}) })) } catch { /* no storage */ }
    location.href = page
}
export function takeNote(now = Date.now()) {
    let raw = null
    try { raw = sessionStorage.getItem(FOR); sessionStorage.removeItem(FOR) } catch { return null }
    try { const { key, at, card } = JSON.parse(raw); const ok = typeof key === 'string' && key && Number.isFinite(at) && at <= now && now - at <= FRESH; noteCard = ok && typeof card === 'string' ? card : null; return ok ? key : null } catch { return null }
}
for (const b of document.querySelectorAll('[data-send-to]')) b.addEventListener('click', () => goTo(document.getElementById(b.dataset.sendTo).textContent.trim()))
