/* full.mjs: what Messages says in a browser that has no room left, and what a person can do then (Issues__Send #848). It loads only when something could not be kept. The page tries again by itself (memory() of page.mjs),
 * and gone() takes the notice away. Messages is a page in English, so the names of its buttons stay as they stand there; the notice itself comes in the language that was chosen for the pages of Send, from
 * website/lang/<language>/messages.json (tools/lang.py). */
import { h } from '../app/ui.js'

export const WORDS = { full: 'This browser has no room left for what Send keeps.',
    now: 'Your messages still go out, but the new ones stand here only until you close this page. Copy the words that you want to keep.',
    room: 'To make room, open an older message here, press "Details" and then "Forget it here". Or take what you do not need any more out of this list:', list: 'What you sent',
    wait: 'Leave this page open. As soon as there is room, it keeps your messages by itself.', again: 'There is room again, and your messages are kept.' }

function chosen() {          // as in ../secret/start.mjs
    let lang = /[?&]lang=(\w\w)\b/.exec(location.search)?.[1] ?? document.documentElement.dataset.personaLang; try { lang ??= localStorage['send.sgit.ai.lang'] } catch { /* no storage */ }
    return (lang || navigator.language).slice(0, 2)
}
let words = null, on = false
const load = () => words ??= (async () => { const lang = chosen(); try { if (/^\w\w$/.test(lang) && document.querySelector(`.sg-lang a[lang="${lang}"]`) && lang !== 'en') return { lang, say: (await import(`/assets/lang/${lang}/messages.mjs`)).default } } catch { /* in English then */ } return { lang: 'en', say: {} } })()
const put = (more, ...inside) => { document.querySelector('#no-room, #room-again')?.remove(); document.querySelector('#feedback')?.prepend(h('div', more, ...inside)) }

/** Said once, at the top of Messages. */
export async function tell() {
    on = true; const { lang, say } = await load(), w = k => say[WORDS[k]] ?? WORDS[k]; if (!on || document.querySelector('#no-room')) return
    put({ id: 'no-room', class: 'sg-danger', role: 'alert', lang }, h('p', {}, h('strong', {}, w('full')), ' ', w('now')), h('p', {}, w('room'), ' ', h('a', { href: lang === 'en' ? '/sent/' : `/${lang}/sent/`, target: '_blank', rel: 'noopener' }, w('list')), '.'), h('p', {}, w('wait')))
}
/** What could not be kept is kept now. */
export async function gone() { on = false; const { lang, say } = await load(); if (!on) put({ id: 'room-again', class: 'progress', role: 'status', lang }, say[WORDS.again] ?? WORDS.again) }
