/* app/after-steps.js, with its comments: website/assets/app/after-steps.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, copyButton, forFriend, row } from './ui.js'

export function giveSteps(changed) {
    let now = 1
    const li = [1, 2, 3].map(n => { const mark = h('i', {}, String(n)), title = h('span', {}), body = h('div', { class: 'step-in' }), open = h('button', { type: 'button', class: 'step-title', onclick: () => show(n) }, h('span', { class: 'step-word' }, 'Step'), ' ', mark, ' ', title); return { mark, title, body, open, node: h('li', { id: `step-${n}` }, h('h3', {}, open), body) } })
    const node = h('ol', { class: 'give-steps' }, ...li.map(x => x.node))
    function show(view) {
        li.forEach((x, i) => {
            const k = i + 1
            x.node.className = k === view ? 'now' : k < now ? 'done' : ''
            x.mark.textContent = k < now ? '✓' : String(k)
            if (k === now) x.node.setAttribute('aria-current', 'step')
            else x.node.removeAttribute('aria-current')
        })
    }
    function to(n, by) {
        now = n
        show(n)
        changed(n, by)
    }
    return { node, to, get now() { return now },
        fill(n, title, ...inside) { const x = li[n - 1], want = inside.filter(Boolean); if (x.title.textContent !== title) x.title.textContent = title; if (want.length !== x.body.childNodes.length || want.some((e, i) => e !== x.body.childNodes[i])) x.body.replaceChildren(...want) } }
}

function copyOf(look) {
    if (!look) return ''
    const c = look.cloneNode(true), from = look.querySelectorAll('canvas'); c.removeAttribute('id'); for (const e of c.querySelectorAll('[id]')) e.removeAttribute('id'); c.querySelector('figcaption')?.remove()
    c.querySelectorAll('canvas').forEach((to, i) => { if (from[i].width && from[i].height) to.getContext('2d').drawImage(from[i], 0, 0) }); return c
}
export const inChat = (src, name = '') => { const img = h('img', { alt: '' }); if (src) img.src = src; return { img, node: h('div', { class: 'step-chat', 'aria-hidden': 'true' }, h('span', { class: 'bubble' }, img, name && h('small', {}, name))) } }
export const theirPage = (look, name) => h('div', { class: 'step-page', 'aria-hidden': 'true' }, h('span', { class: 'bar' }, `${location.host}/open/`), copyOf(look), h('b', {}, name))
export const sentIt = go => h('p', { class: 'row-actions' }, button('I sent it', go, '', { id: 'i-sent-it' }))

export function whereItIs() { const node = h('p', { id: 'where-it-is', class: 'hidden' }); return { node, /** name: of the file that was saved now, or nothing when it was not saved. */ say(name) { node.textContent = name ? `Look for the picture in your downloads. Its name begins with ${name.replace(/\.png$/, '')}.` : ''; node.classList.toggle('hidden', !name) } } }
export function friendMessage(say) { const text = forFriend(say); return h('div', { id: 'file-message' }, h('p', { class: 'friend-says', translate: 'no' }, text), row(copyButton(text, 'Copy the message', 'secondary', { id: 'copy-file-message' }))) }

export function fileBox(file, facts, ...more) {
    const kind = /^(video|audio)\//.exec(file.type)?.[1], place = h('div', {}); let url = ''
    const play = kind && button(kind === 'video' ? 'Watch it here' : 'Listen to it here', () => { url ||= URL.createObjectURL(file); const p = h(kind, { controls: true, src: url }); place.replaceChildren(p); play.remove(); p.play().catch(() => {}); p.focus() }, 'secondary', { id: 'play-it' })
    return { node: h('section', { class: 'after-box', id: 'your-file' }, h('h3', {}, 'Your file'), h('dl', {}, ...facts.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])), play && h('p', { class: 'row-actions' }, play), place, ...more), close() { if (url) URL.revokeObjectURL(url); place.replaceChildren() } }
}
