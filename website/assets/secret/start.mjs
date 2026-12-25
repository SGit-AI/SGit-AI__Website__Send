/* start.mjs: starts the page, and says so when its code does not load. Without this the page would be empty. */
import('./secret.mjs').catch(() => { document.getElementById('broken').hidden = false })
