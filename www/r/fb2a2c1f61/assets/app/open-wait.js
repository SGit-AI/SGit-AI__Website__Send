/* app/open-wait.js, with its comments: website/assets/app/open-wait.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, bytesLabel } from './ui.js'

export function aboutCard(node) {
    let url = null
    const close = () => { if (url) URL.revokeObjectURL(url); url = null }
    return { close,
        size(n) { if (!n || node.dataset.full) return; node.hidden = false; node.replaceChildren(h('p', { class: 'muted' }, h('strong', { id: 'about-size' }, bytesLabel(n)), h('span', {}, 'Its name is encrypted too, and comes with it.'))) },
        async preview(p) {
            const { describe, clock } = await import('./preview.mjs'); close(); node.dataset.full = 'yes'; node.hidden = false
            const picture = p.picture && h('img', { class: 'o-preview', alt: 'A small preview of it', src: url = URL.createObjectURL(new Blob([p.picture], { type: 'image/jpeg' })) })
            if (picture && p.width && p.height) picture.style.aspectRatio = `${p.width} / ${p.height}`
            node.replaceChildren(...[picture, h('p', { id: 'about-name' }, h('strong', { translate: 'no' }, p.name || 'A file with no name'), h('span', { class: 'muted' }, [describe(p), p.size && bytesLabel(p.size), p.seconds && clock(p.seconds)].filter(Boolean).join(', '))),
                h('p', { class: 'muted o-small' }, 'A preview that the sender\'s browser made.')].filter(Boolean))
        } }
}
