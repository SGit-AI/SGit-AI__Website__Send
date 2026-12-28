/* framed.mjs: is /feedback/ in the drawer beside a page of ours (button.mjs, Issues__Send #654), or by itself? In a frame of any other site it shows nothing, and by throwing it
 * stops every module that comes after it. A page of this site cannot say who may frame it: that rule counts only in a header, and we have none. page.mjs imports it first. */
const framed = window.top !== window; let ours = false
if (framed) { try { ours = window.parent === window.top && window.parent.location.origin === location.origin } catch { /* another site */ } if (!ours) { document.body.replaceChildren(); throw new Error('Messages opens only on this site.') } document.documentElement.classList.add('fb-in-drawer') }
export const drawer = ours
