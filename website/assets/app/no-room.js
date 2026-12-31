/* no-room.js: this browser has no room left for what Send keeps (Issues__Send #848). It loads only when something could not be written. Said once on a page, at its top, and what was made is still on the page:
 * before this, a file was sent, the browser refused the line for "What you sent", and the page showed an error in place of the picture that opens the file. */
import { h } from './ui.js'

export function tell() {
    if (document.querySelector('#no-room')) return
    if (document.querySelector('#feedback')) return import('../feedback/full.mjs').then(m => m.tell()).catch(() => {})          // Messages has its own words for it, and more that one can do
    const at = document.querySelector('main'); if (!at) return
    at.prepend(h('div', { id: 'no-room', class: 'sg-danger', role: 'alert' }, h('p', {}, h('strong', {}, 'This browser has no room left for what Send keeps.'), ' What you make on this page now works, but it is in no list here once you close the page. Save it first.'),
        h('p', {}, 'To make room, forget what you do not need any more in ', h('a', { href: '/sent/', target: '_blank', rel: 'noopener' }, 'What you sent'), '.')))
}
