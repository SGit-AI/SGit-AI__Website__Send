/* secret/start.mjs, with its comments: website/assets/secret/start.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import('./secret.mjs').catch(() => { document.getElementById('broken').hidden = false })
let lang = /[?&]lang=(\w+)/.exec(location.search)?.[1]
try { lang ??= localStorage['send.sgit.ai.lang'] } catch { }
if (/^pt/.test(lang || navigator.language) && document.querySelector('[data-lang]')) import('/r/bf471ec5ce/assets/lang/pt.mjs').catch(() => {})
