/* beside.mjs: what stands beside one slide of a briefing (Issues__Send #931, the drawing of cl-1.send.design that Dinis chose, 30 December 2026): notes, links, and what the slide rests on.
 *   slides[]: { file, title, notes: text, links: [{ title, url }], refs: [{ title, url } or { title, file }] }. All of it can be missing, and a page from before leaves it out.
 * Notes are plain text. A link is a button that hands its address to the page around the frame, which asks (leave.mjs). An address that is no link by links.mjs stays words. */
import { h, button } from '../app/ui.js'
import { linkOf } from './links.mjs'

export const MOST = { notes: 2000, links: 6, refs: 6 }
const str = (x, most) => (typeof x === 'string' ? x : '').replace(/[\p{Cc}\p{Cf}]/gu, c => c === '\n' ? '\n' : ' ').slice(0, most).trim()
const list = (x, most) => (Array.isArray(x) ? x : []).filter(y => y && typeof y === 'object' && !Array.isArray(y)).slice(0, most)
const own = x => h('span', { translate: 'no' }, x), press = (says, go) => button(own(says), go, '', { class: 'b-link' })          // own: what the maker wrote, so the page does not translate it

/** slide: the raw entry of slides[]. see(name): opens a file of the same picture. has(name): is it there? leave(url): hands an address to the page around the frame, or null where no link
 *  may be pressed: outside of a frame, and when the picture uses one of our names with a strange key. Gives an element, or null when there is nothing beside this slide. */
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
