/* briefing/beside.mjs, with its comments: website/assets/briefing/beside.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button } from '../app/ui.js'
import { linkOf } from './links.mjs'

export const MOST = { notes: 2000, links: 6, refs: 6 }
const str = (x, most) => (typeof x === 'string' ? x : '').replace(/[\p{Cc}\p{Cf}]/gu, c => c === '\n' ? '\n' : ' ').slice(0, most).trim()
const list = (x, most) => (Array.isArray(x) ? x : []).filter(y => y && typeof y === 'object' && !Array.isArray(y)).slice(0, most)
const own = x => h('span', { translate: 'no' }, x), press = (says, go) => button(own(says), go, '', { class: 'b-link' })          // own: what the maker wrote, so the page does not translate it

export function beside(slide, { see, has, leave = null }) {
    const words = str(slide?.notes, MOST.notes)
    const one = ({ title, url, file }) => {
        const name = str(title, 90), at = str(url, 300), l = linkOf(url), f = str(file, 200)
        if (l && leave) return h('li', {}, press(name || l.host, () => leave(l.href)), h('small', {}, own(l.href.replace(/^https:\/\//, ''))))
        if (!at && f && has(file)) return h('li', {}, press(name || f, () => see(file)), h('small', {}, own(f), ', ', h('span', {}, 'in this picture')))
        return (name || at || f) && h('li', {}, own(name), name && (at || f) && ': ', h('small', {}, own(at || f)), !at && f && '. ', !at && f && h('small', {}, 'This file is not in the picture.'))
    }
    const links = list(slide?.links, MOST.links).map(one).filter(Boolean), refs = list(slide?.refs, MOST.refs).map(one).filter(Boolean)
    if (!words && !links.length && !refs.length) return null
    return h('div', {}, words && [h('h2', {}, 'Notes'), h('p', { translate: 'no' }, words)], links.length > 0 && [h('h3', {}, 'Links on this slide'), h('ul', {}, links)], refs.length > 0 && [h('h3', {}, 'What it rests on'), h('ul', {}, refs)])
}
