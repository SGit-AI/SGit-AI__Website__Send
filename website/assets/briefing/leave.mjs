/* leave.mjs: asks before a link of a briefing opens (Issues__Send #931). It runs on the page around the frame, and loads with the first press on a link. The frame only hands out the
 * address: a tab opened from the frame would stay in its sandbox, and the frame needs no new permission this way. The person opens the link, by a press on a real link: a new tab, that
 * learns nothing of the page it came from. */
import { h } from '../app/ui.js'
import { linkOf } from './links.mjs'
let box = null, closed = 0
/** x: what the frame said, looked at again here. One question at a time, and none in the half second after one was closed. back: gets the focus afterwards. */
export function ask(x, back) {
    const l = linkOf(x); if (!l || box || Date.now() - closed < 500) return
    const done = () => { if (!box) return; const was = box; box = null; closed = Date.now(); if (was.open) was.close(); was.remove(); back?.focus({ preventScroll: true }) }
    box = h('dialog', { class: 'briefing-leave', id: 'briefing-leave', 'aria-labelledby': 'briefing-leave-title' }, h('h2', { id: 'briefing-leave-title' }, l.ours ? 'This link stays on Send' : 'This link leaves the picture'),
        h('p', {}, 'Whoever made these slides chose it. It opens in a new tab, at:'), h('p', { class: 'briefing-leave-host', translate: 'no' }, l.host), h('code', { translate: 'no' }, l.href),
        l.key && h('p', { class: 'briefing-leave-key' }, 'This address seems to have a key in it. Whoever sees the address can use the key.'),
        h('p', { class: 'row-actions' }, h('a', { class: 'btn', id: 'briefing-leave-go', href: l.href, target: '_blank', rel: 'noopener noreferrer', referrerpolicy: 'no-referrer', onclick: () => setTimeout(done) }, 'Open it'), h('button', { type: 'button', class: 'btn secondary', id: 'briefing-leave-stay', onclick: done }, 'Stay here')))
    box.addEventListener('close', done); document.body.append(box); box.showModal(); box.querySelector('#briefing-leave-stay').focus()
}
