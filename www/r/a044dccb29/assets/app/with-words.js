/* app/with-words.js, with its comments: website/assets/app/with-words.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'
import { withWords } from './words.mjs'

const MOST = 4000          // signs; at most 3 bytes each, so always within MOST_WORDS

export function start(place) {
    const field = h('textarea', { id: 'line-text', rows: '2', maxlength: String(MOST), autocomplete: 'off', translate: 'no', 'aria-describedby': 'line-why' }), node = h('div', { id: 'line-with-it' }, h('label', { for: 'line-text' }, 'Write a line with it'), field, h('p', { class: 'muted', id: 'line-why' }, 'If you like. They read it above the file, and nobody else can.'))
    place.after(node)
    return {
        show(on) { node.hidden = !on },
        said: () => !!field.value.trim(),
        clear() { field.value = '' },
        called: n => ({ name: n === 1 ? 'Your words and one file' : `Your words and ${n} files` }),
        zip: async items => (await import('./several.js')).makeZip(withWords(field.value, items), 'words-and-files'),
    }
}
