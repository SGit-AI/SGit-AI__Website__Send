/* with-words.js (Issues__Send #844): a line along with a file that was chosen first, for one person. with-files.js is the same from the other side: words first, then files.
 * send.js loads it when a file goes to one person. With words in the field, the file goes as the zip of words.mjs (the words first), and their page shows the words above it; without words nothing
 * changes. Only for one person: that is the one way whose reader shows words with a file. Nothing is kept: the words stay in this page until they are sent or it is started again. */
import { h } from './ui.js'
import { withWords } from './words.mjs'

const MOST = 4000          // signs; at most 3 bytes each, so always within MOST_WORDS

/** place: the last part of what the page says about the chosen person; the field stands right under it. */
export function start(place) {
    const field = h('textarea', { id: 'line-text', rows: '2', maxlength: String(MOST), autocomplete: 'off', translate: 'no', 'aria-describedby': 'line-why' }), node = h('div', { id: 'line-with-it' }, h('label', { for: 'line-text' }, 'Write a line with it'), field, h('p', { class: 'muted', id: 'line-why' }, 'If you like. They read it above the file, and nobody else can.'))
    place.after(node)
    return {
        show(on) { node.hidden = !on },
        /** Whether something is written. */
        said: () => !!field.value.trim(),
        clear() { field.value = '' },
        /** What goes, in words for the page after. */
        called: n => ({ name: n === 1 ? 'Your words and one file' : `Your words and ${n} files` }),
        zip: async items => (await import('./several.js')).makeZip(withWords(field.value, items), 'words-and-files'),
    }
}
