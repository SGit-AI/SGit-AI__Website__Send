/* start.mjs: starts the page, and says so when its code does not load. */
import('./secret.mjs').catch(() => { document.getElementById('broken').hidden = false })
// In another language (#554), as in ../lang.js, which would be one request too many here
let lang = /[?&]lang=(\w\w)\b/.exec(location.search)?.[1] ?? document.documentElement.dataset.personaLang          // of the persona of this tab (#74)
try { lang ??= localStorage['send.sgit.ai.lang'] } catch { }
lang = (lang || navigator.language).slice(0, 2)
if (/^\w\w$/.test(lang) && document.querySelector(`[data-lang][lang="${lang}"]`)) import(`/assets/lang/${lang}/${document.body.dataset.page.slice(1, -1).replaceAll('/', '-')}.mjs`).catch(() => {})
