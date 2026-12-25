/* gallery.js: the pictures of a zip, small and beside each other (issue 399). It loads only when a zip has pictures. The name of a file only says that it
 * may be a picture: whether it is one, its first bytes say, when it is unpacked. The small ones are made one after another, and only when they come near
 * the screen, so a zip with a thousand photos opens as fast as one with three, and never two large pictures stand in the memory at once. */
import { h } from './ui.js'
import { pictureType } from './file-look.js'

const SIDE = 320, MOST_BYTES = 40 * 1024 * 1024, MOST_PIXELS = 60_000_000        // of a small one, and of the picture that it is made from. A larger one opens with a press

/** The middle of a picture, as a small square canvas, or null when it is too large. An error when the browser cannot show it. */
export async function square(blob) {
    const url = URL.createObjectURL(blob), picture = new Image()
    try {
        await new Promise((ok, no) => { picture.onload = ok; picture.onerror = no; picture.src = url })
        const { naturalWidth: w, naturalHeight: t } = picture; if (!w || !t || w * t > MOST_PIXELS) return null
        const k = Math.min(1, SIDE / Math.min(w, t)), side = Math.min(w, t), one = h('canvas', { width: Math.max(1, Math.round(side * k)), height: Math.max(1, Math.round(side * k)) }), draw = one.getContext('2d')
        draw.imageSmoothingQuality = 'high'; draw.drawImage(picture, (w - side) / 2, (t - side) / 2, side, side, 0, 0, one.width, one.height)
        return one
    } finally { picture.removeAttribute('src'); URL.revokeObjectURL(url) }
}

/** pictures: the files. unpack: gives the bytes of one. open: shows it large, with its button. { node, buttons, close }, buttons in the order of pictures. */
export function gallery(pictures, unpack, open) {
    const waiting = new Set(), urls = []; let busy = false, closed = false
    const buttons = pictures.map(f => { const b = h('button', { type: 'button', class: 'zip-tile', 'aria-label': f.name, onclick: () => open(f, b) }); return b }), fileOf = new Map(buttons.map((b, i) => [b, pictures[i]]))
    const near = new IntersectionObserver(seen => { for (const { target, isIntersecting } of seen) waiting[isIntersecting ? 'add' : 'delete'](target); work() }, { rootMargin: '300px' })
    for (const b of buttons) near.observe(b)

    async function work() {
        if (busy) return
        busy = true
        for (let b; !closed && ([b] = waiting) && b;) {
            waiting.delete(b); near.unobserve(b); const file = fileOf.get(b), made = await small(file).catch(() => null)
            if (closed) break
            if (made) { const url = URL.createObjectURL(made); urls.push(url); b.append(h('img', { src: url, alt: '' })) } else { b.classList.add('zip-tile--none'); b.append(h('span', {}, 'No preview')) }
        }
        busy = false
    }
    async function small(file) {
        const bytes = await unpack(file, MOST_BYTES), type = pictureType(bytes); if (!type || closed) return null
        const one = await square(new Blob([bytes], { type })); return one && await new Promise(ok => one.toBlob(ok, 'image/webp', 0.8))
    }
    return { node: h('ul', { class: 'zip-pictures' }, buttons.map(b => h('li', {}, b))), buttons, close() { closed = true; near.disconnect(); waiting.clear(); for (const url of urls) URL.revokeObjectURL(url) } }
}
