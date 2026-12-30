/* app/with-files.js, with its comments: website/assets/app/with-files.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, bytesLabel } from './ui.js'
import { plainName } from './file-look.js'
import { MOST_WORDS, withWords, reserved } from './words.mjs'

export function start(place, changed) {
    let files = []
    const list = h('ul', { class: 'added-files', id: 'added-files' }), says = h('p', { class: 'muted', id: 'with-files-says', hidden: '' }, 'Your words and these files go in one picture, and open only for them.')
    const draw = () => {
        list.replaceChildren(...files.map((f, i) => h('li', {}, h('span', { translate: 'no' }, plainName(f.name)), ' ', h('span', { class: 'muted' }, bytesLabel(f.size)), ' ',
            button('Remove', () => { files.splice(i, 1); draw(); changed() }, 'secondary', { 'aria-label': `Remove ${plainName(f.name)}`, 'data-remove': String(i) }))))
        says.hidden = !files.length
    }
    place.append(list, says)          // under Add a file, which stands in the page (send.html), so that no code comes before a file
    return {
        files: () => files,
        room: () => MOST_WORDS,
        add(more) { files.push(...more); draw(); changed() },
        clear() { files = []; draw() },
        async zip(text, most) {
            const items = files.map(file => ({ path: file.name, file })), all = text.trim() ? withWords(text, items) : reserved(items)          // the name of the words is never a chosen file's
            const file = await (await import('./several.js')).makeZip(all, 'words-and-files')
            return { file, inPicture: file.size <= most }
        },
    }
}
