/* after-steps.js: the page after a file was sent says what comes next, in three steps (Issues__Send #839): give the picture, send it in a chat, and they open it. For hand-over.js and picture-file.js.
 * Nothing here knows a key. A step that is done has a tick, the next one is the strong one, and on a narrow screen the others are one line each: a press on that line opens it. */
import { h, button, copyButton, forFriend, row } from './ui.js'

/** to(n, by): the page goes on to step n, 1 to 3. by: what the person did, for the heading. */
export function giveSteps(changed) {
    let now = 1
    const li = [1, 2, 3].map(n => { const mark = h('i', {}, String(n)), title = h('span', {}), body = h('div', { class: 'step-in' }), open = h('button', { type: 'button', class: 'step-title', onclick: () => show(n) }, h('span', { class: 'step-word' }, 'Step'), ' ', mark, ' ', title); return { mark, title, body, open, node: h('li', { id: `step-${n}` }, h('h3', {}, open), body) } })
    const node = h('ol', { class: 'give-steps' }, ...li.map(x => x.node))
    // Looking ahead or back opens the panel. Only an action changes progress.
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
        /** What stands in a step. What is there already stays, so that nothing loses its place or the focus. */
        fill(n, title, ...inside) { const x = li[n - 1], want = inside.filter(Boolean); if (x.title.textContent !== title) x.title.textContent = title; if (want.length !== x.body.childNodes.length || want.some((e, i) => e !== x.body.childNodes[i])) x.body.replaceChildren(...want) } }
}

/** A small copy of the look at the file. A canvas is copied by its dots. */
function copyOf(look) {
    if (!look) return ''
    const c = look.cloneNode(true), from = look.querySelectorAll('canvas'); c.removeAttribute('id'); for (const e of c.querySelectorAll('[id]')) e.removeAttribute('id'); c.querySelector('figcaption')?.remove()
    c.querySelectorAll('canvas').forEach((to, i) => { if (from[i].width && from[i].height) to.getContext('2d').drawImage(from[i], 0, 0) }); return c
}
/** Only to look at: the picture in a chat, and the file on the page where they open it. A screen reader has the words beside them. */
export const inChat = (src, name = '') => { const img = h('img', { alt: '' }); if (src) img.src = src; return { img, node: h('div', { class: 'step-chat', 'aria-hidden': 'true' }, h('span', { class: 'bubble' }, img, name && h('small', {}, name))) } }
export const theirPage = (look, name) => h('div', { class: 'step-page', 'aria-hidden': 'true' }, h('span', { class: 'bar' }, `${location.host}/open/`), copyOf(look), h('b', {}, name))
export const sentIt = go => h('p', { class: 'row-actions' }, button('I sent it', go, '', { id: 'i-sent-it' }))

/** After "Save the picture": where to look for it. Where a phone puts a download is its own choice and can be changed, so this names no folder; and a second one with the same name gets a number, so only how the name begins (#1324). */
export function whereItIs() { const node = h('p', { id: 'where-it-is', class: 'hidden' }); return { node, /** name: of the file that was saved now, or nothing when it was not saved. */ say(name) { node.textContent = name ? `Look for the picture in your downloads. Its name begins with ${name.replace(/\.png$/, '')}.` : ''; node.classList.toggle('hidden', !name) } } }
/** A message for the friend, to copy, with the address, as a password has one (#1324). say: its lines in English. */
export function friendMessage(say) { const text = forFriend(say); return h('div', { id: 'file-message' }, h('p', { class: 'friend-says', translate: 'no' }, text), row(copyButton(text, 'Copy the message', 'secondary', { id: 'copy-file-message' }))) }

/** The file, beside its steps: a film or a sound plays from the memory of this page. facts: [what, how it is]. */
export function fileBox(file, facts, ...more) {
    const kind = /^(video|audio)\//.exec(file.type)?.[1], place = h('div', {}); let url = ''
    const play = kind && button(kind === 'video' ? 'Watch it here' : 'Listen to it here', () => { url ||= URL.createObjectURL(file); const p = h(kind, { controls: true, src: url }); place.replaceChildren(p); play.remove(); p.play().catch(() => {}); p.focus() }, 'secondary', { id: 'play-it' })
    return { node: h('section', { class: 'after-box', id: 'your-file' }, h('h3', {}, 'Your file'), h('dl', {}, ...facts.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])), play && h('p', { class: 'row-actions' }, play), place, ...more), close() { if (url) URL.revokeObjectURL(url); place.replaceChildren() } }
}
