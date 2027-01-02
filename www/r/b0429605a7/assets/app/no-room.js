/* app/no-room.js, with its comments: website/assets/app/no-room.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'

export function tell() {
    if (document.querySelector('#no-room')) return
    if (document.querySelector('#feedback')) return import('../feedback/full.mjs').then(m => m.tell()).catch(() => {})
    const at = document.querySelector('main'); if (!at) return
    at.prepend(h('div', { id: 'no-room', class: 'sg-danger', role: 'alert' }, h('p', {}, h('strong', {}, 'This browser has no room left for what Send keeps.'), ' What you make on this page now works, but it is in no list here once you close the page. Save it first.'),
        h('p', {}, 'To make room, forget what you do not need any more in ', h('a', { href: '/sent/', target: '_blank', rel: 'noopener' }, 'What you sent'), '.')))
}
