/* app/open-mine.js, with its comments: website/assets/app/open-mine.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'
import { accountNow } from './api.js'

export function mine(entry) {
    const me = accountNow(); if (!me && !entry) return null
    return h('div', { id: 'mine' }, ...[
        entry && h('p', { id: 'mine-sent' }, h('strong', {}, 'You sent this'), ` on ${new Date(entry.created).toLocaleDateString('en-GB', { dateStyle: 'long' })}. `),
        entry && h('p', { class: 'o-ways' }, entry.fileId && h('a', { id: 'mine-drive', href: `https://drive.google.com/file/d/${encodeURIComponent(entry.fileId)}/view`, target: '_blank', rel: 'noopener noreferrer' }, 'See it in my Google Drive'), h('a', { id: 'mine-list', href: '/sent/' }, 'All that I sent')),
        me && h('p', { class: 'o-ways' }, h('span', {}, 'You are here as ', h('strong', { translate: 'no' }, me.name || 'a persona with no name')), h('a', { id: 'mine-area', href: '/login/' }, 'Back to my area')) ].filter(Boolean))
}
