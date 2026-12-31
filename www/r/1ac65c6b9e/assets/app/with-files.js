/* app/with-files.js, with its comments: website/assets/app/with-files.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, bytesLabel } from './ui.js'
import { plainName } from './file-look.js'
const ONE_PICTURE = 20 * 1024 * 1024          // LIMITS.file in secret/file-picture.mjs, not imported here: that file is large
import { MOST_WORDS, withWords, reserved } from './words.mjs'

export function start(place, changed) {
<<<<<<<< HEAD:www/r/6b3e17a656/assets/app/with-files.js
    if (!document.getElementById('with-files-css')) document.head.append(h('link', { rel: 'stylesheet', href: '/r/6b3e17a656/assets/with-files.css', id: 'with-files-css' }))
========
    if (!document.getElementById('with-files-css')) document.head.append(h('link', { rel: 'stylesheet', href: '/r/1ac65c6b9e/assets/with-files.css', id: 'with-files-css' }))
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/app/with-files.js
    let files = [], urls = []
    const list = h('ul', { class: 'added-files', id: 'added-files' }), says = h('p', { class: 'muted', id: 'with-files-says', hidden: '' }, 'Your words and these files go in one picture, and open only for them.'),
        unsigned = h('p', { class: 'muted', id: 'with-files-unsigned', hidden: '' }, 'With a file, they cannot see that it is from you. Tell them in the chat.'),          // when this browser cannot sign for them (Issues__Send #882)
        note = h('p', { id: 'with-files-note', hidden: '' })
    let on = true, keyless = false, signed = false
    const total = () => files.reduce((n, f) => n + f.size, 0), fits = () => !keyless || total() <= ONE_PICTURE
    const tell = () => {
        const over = on && !fits()
        place.classList.toggle('left-behind', !on && files.length > 0)
        says.hidden = !on || !files.length; unsigned.hidden = says.hidden || signed          // the line goes when they are signed (#882)
        note.hidden = !files.length || (on && !over)
        note.className = over ? 'error' : 'muted'
        note.textContent = !on ? 'These files do not go this way: only your words do.' : `Together this is ${bytesLabel(total())}. One picture holds 20 MB. Take a file out.`
    }
    const small = f => { if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(f.type)) return h('i', { 'aria-hidden': 'true', translate: 'no' }, /\.([a-z0-9]{1,4})$/i.exec(f.name)?.[1].toUpperCase() ?? '?'); const url = URL.createObjectURL(f); urls.push(url); return h('img', { src: url, alt: '', width: '64', height: '52' }) }
    const draw = () => {
        for (const u of urls.splice(0)) URL.revokeObjectURL(u)
        list.replaceChildren(...files.map((f, i) => h('li', {}, small(f), h('span', {}, h('span', { translate: 'no' }, plainName(f.name)), ' ', h('span', { class: 'muted' }, bytesLabel(f.size))), ' ',
            button('Remove', () => { files.splice(i, 1); draw(); changed() }, 'secondary', { 'aria-label': `Remove ${plainName(f.name)}`, 'data-remove': String(i) }))))
        tell()
    }
    place.append(list, says, unsigned, note)          // under Add a file, which stands in the page (send.html), so that no code comes before a file
    return {
        files: () => files,
        room: () => MOST_WORDS,
        show(o, k, s = false) { on = o; keyless = k; signed = s; tell(); return !on || fits() },
        add(more) { files.push(...more); draw(); changed() },
        clear() { files = []; draw() },
        called: text => { const n = files.length; return !text.trim() && n === 1 ? { name: plainName(files[0].name), one: true } : { name: !text.trim() ? `Your ${n} files` : n === 1 ? 'Your words and one file' : `Your words and ${n} files` } },
        async zip(text, most) {
            const items = files.map(file => ({ path: file.name, file })), all = text.trim() ? withWords(text, items) : reserved(items)          // the name of the words is never a chosen file's
            const file = await (await import('./several.js')).makeZip(all, 'words-and-files')
            return { file, inPicture: file.size <= most }
        },
    }
}
