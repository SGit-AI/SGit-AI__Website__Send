/* start.mjs: starts the page, and says so when its code does not load. */
import('./secret.mjs').catch(() => { document.getElementById('broken').hidden = false })
// In Portuguese (#554), as in ../lang.js, which would be one request too many here
let lang = /[?&]lang=(\w+)/.exec(location.search)?.[1]
try { lang ??= localStorage['send.sgit.ai.lang'] } catch { }
if (/^pt/.test(lang || navigator.language) && document.querySelector('[data-lang]')) import('/assets/lang/pt.mjs').catch(() => {})
