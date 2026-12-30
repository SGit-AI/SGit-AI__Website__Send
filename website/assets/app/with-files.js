/* with-files.js (Issues__Send #844): words and files in one picture, for one person, as in the drawing that Dinis Cruz approved (cl-1.send.design).
 * send.js loads it when the first file is added beside the words, for a person chosen to write to; when it is sent, the words and the files become one zip
 * (several.js, which takes the hidden data out of photos), with the words first (words.mjs), locked as any file for that person's key. It goes inside the
 * picture when it fits, and else by a link, as a file for one person goes. Nothing is kept: the files stay in this page's memory until it is sent or started again. */
import { h, button, bytesLabel } from './ui.js'
import { plainName } from './file-look.js'
import { MOST_WORDS, withWords, reserved } from './words.mjs'

/** place: the box under the words, with Add a file in it. changed: called when files come or go. */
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
        /** The words and the files, as one zip for this person. Gives { file, inPicture }: inPicture when it fits in one picture. */
        async zip(text, most) {
            const items = files.map(file => ({ path: file.name, file })), all = text.trim() ? withWords(text, items) : reserved(items)          // the name of the words is never a chosen file's
            const file = await (await import('./several.js')).makeZip(all, 'words-and-files')
            return { file, inPicture: file.size <= most }
        },
    }
}
