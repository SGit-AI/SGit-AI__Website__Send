/* open-mine.js: who one is here, on /open/ with a file open (Issues__Send #840, #843): the way back to one's own area, and for a file that this browser sent, where it is. It reads the list in this browser, and asks nobody. */
import { h } from './ui.js'
import { accountNow } from './api.js'

/** entry: what this browser knows of the file, if it sent it. null when there is nothing to say: a visitor with no persona who got a file. */
export function mine(entry) {
    const me = accountNow(); if (!me && !entry) return null
    return h('div', { id: 'mine' }, ...[
        entry && h('p', { id: 'mine-sent' }, h('strong', {}, 'You sent this'), ` on ${new Date(entry.created).toLocaleDateString('en-GB', { dateStyle: 'long' })}. `),
        entry && h('p', { class: 'o-ways' }, entry.fileId && h('a', { id: 'mine-drive', href: `https://drive.google.com/file/d/${encodeURIComponent(entry.fileId)}/view`, target: '_blank', rel: 'noopener noreferrer' }, 'See it in my Google Drive'), h('a', { id: 'mine-list', href: '/sent/' }, 'All that I sent')),
        me && h('p', { class: 'o-ways' }, h('span', {}, 'You are here as ', h('strong', { translate: 'no' }, me.name || 'a persona with no name')), h('a', { id: 'mine-area', href: '/login/' }, 'Back to my area')) ].filter(Boolean))
}
