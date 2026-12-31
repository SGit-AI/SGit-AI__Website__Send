/* briefing/in-frame.mjs, with its comments: website/assets/briefing/in-frame.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { TAKE, HERE, REPLY } from './words.mjs'
import { check } from './reply.mjs'
import { LINK } from './links.mjs'
export { mayBe } from './read.mjs'
export async function inFrame(place, file, { onReply = null } = {}) {
    const bytes = await file.arrayBuffer(), f = document.createElement('iframe'), from = e => e.source === f.contentWindow && e.origin === 'null'
    f.setAttribute('sandbox', 'allow-scripts allow-downloads'); f.setAttribute('allow', 'clipboard-write; fullscreen'); f.title = 'The briefing in the picture'; f.className = 'briefing-frame'; f.src = `/briefing/?lang=${document.documentElement.lang.slice(0, 2)}`
<<<<<<<< HEAD:www/r/6b3e17a656/assets/briefing/in-frame.mjs
    if (!document.querySelector('link[href^="/r/6b3e17a656/assets/briefing/frame.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/6b3e17a656/assets/briefing/frame.css' }))
========
    if (!document.querySelector('link[href^="/r/1ac65c6b9e/assets/briefing/frame.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/1ac65c6b9e/assets/briefing/frame.css' }))
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/briefing/in-frame.mjs
    await new Promise((ok, no) => {
        const end = setTimeout(() => { removeEventListener('message', here); f.remove(); no(new Error('The page that shows a briefing did not come. Check the connection, and give the picture again.')) }, 20000)
        const here = e => { if (!from(e) || e.data !== HERE) return; clearTimeout(end); removeEventListener('message', here); f.contentWindow.postMessage({ what: TAKE, bytes, reply: !!onReply, theme: document.documentElement.dataset.theme }, '*', [bytes]); ok() }
        addEventListener('message', here); place.replaceChildren(f)
    })
    if (onReply) { const heard = e => { if (!f.isConnected) return removeEventListener('message', heard); if (!from(e) || e.data?.what !== REPLY) return; const r = check(e.data.reply); if (r) onReply(r) }; addEventListener('message', heard) }
    const pressed = e => { if (!f.isConnected) return removeEventListener('message', pressed); if (from(e) && e.data?.what === LINK && typeof e.data.url === 'string') import('./leave.mjs').then(m => f.isConnected && m.ask(e.data.url, f)).catch(() => {}) }; addEventListener('message', pressed)          // a link of the briefing: this page looks at it again, and asks (#931)
    return f
}
