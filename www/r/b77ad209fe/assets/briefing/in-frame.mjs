/* briefing/in-frame.mjs, with its comments: website/assets/briefing/in-frame.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { TAKE, HERE, REPLY } from './words.mjs'
import { check } from './reply.mjs'
import { LINK } from './links.mjs'
export { mayBe } from './read.mjs'
export async function inFrame(place, file, { onReply = null, onWords = null } = {}) {
    if (onReply && onWords) throw new TypeError('onReply or onWords, not both')
    const bytes = await file.arrayBuffer(), f = document.createElement('iframe'), from = e => e.source === f.contentWindow && e.origin === 'null'
    f.setAttribute('sandbox', 'allow-scripts allow-downloads'); f.setAttribute('allow', 'clipboard-write; fullscreen'); f.title = 'The briefing in the picture'; f.className = 'briefing-frame'; f.src = `/briefing/?lang=${document.documentElement.lang.slice(0, 2)}`
    if (!document.querySelector('link[href^="/r/b77ad209fe/assets/briefing/frame.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/b77ad209fe/assets/briefing/frame.css' }))
    await new Promise((ok, no) => {
        const end = setTimeout(() => { removeEventListener('message', here); f.remove(); no(new Error('The page that shows a briefing did not come. Check the connection, and give the picture again.')) }, 20000)
        const here = e => { if (!from(e) || e.data !== HERE) return; clearTimeout(end); removeEventListener('message', here); f.contentWindow.postMessage({ what: TAKE, bytes, reply: !!onReply, words: !!onWords, theme: document.documentElement.dataset.theme }, '*', [bytes]); ok() }
        addEventListener('message', here); place.replaceChildren(f)
    })
    if (onReply || onWords) { const heard = e => { if (!f.isConnected) return removeEventListener('message', heard); if (!from(e) || e.data?.what !== REPLY) return; const r = check(e.data.reply, { words: !!onWords }); if (r) onReply ? onReply(r) : r.words && onWords(r.words) }; addEventListener('message', heard) }
    const pressed = e => { if (!f.isConnected) return removeEventListener('message', pressed); if (from(e) && e.data?.what === LINK && typeof e.data.url === 'string') import('./leave.mjs').then(m => f.isConnected && m.ask(e.data.url, f)).catch(() => {}) }; addEventListener('message', pressed)
    return f
}
