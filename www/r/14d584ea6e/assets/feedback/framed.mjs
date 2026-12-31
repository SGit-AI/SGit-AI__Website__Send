/* feedback/framed.mjs, with its comments: website/assets/feedback/framed.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const framed = window.top !== window; let ours = false
if (framed) { try { ours = window.parent === window.top && window.parent.location.origin === location.origin } catch { /* another site */ } if (!ours) { document.body.replaceChildren(); throw new Error('Messages opens only on this site.') } document.documentElement.classList.add('fb-in-drawer') }
export const drawer = ours
