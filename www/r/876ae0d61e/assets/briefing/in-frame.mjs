/* briefing/in-frame.mjs, with its comments: website/assets/briefing/in-frame.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { TAKE, HERE, REPLY } from './words.mjs'
import { check } from './reply.mjs'
export { mayBe } from './read.mjs'
export async function inFrame(place, file, { onReply = null } = {}) {
    const bytes = await file.arrayBuffer(), f = document.createElement('iframe'), from = e => e.source === f.contentWindow && e.origin === 'null'
    f.setAttribute('sandbox', 'allow-scripts allow-downloads'); f.setAttribute('allow', 'clipboard-write; fullscreen'); f.title = 'The briefing in the picture'; f.className = 'briefing-frame'; f.src = `/briefing/?lang=${document.documentElement.lang.slice(0, 2)}`
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/briefing/in-frame.mjs
    if (!document.querySelector('link[href^="/r/876ae0d61e/assets/briefing/frame.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/876ae0d61e/assets/briefing/frame.css' }))
========
    if (!document.querySelector('link[href^="/r/789bdc0289/assets/briefing/frame.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/789bdc0289/assets/briefing/frame.css' }))
>>>>>>>> o/dwb:www/r/789bdc0289/assets/briefing/in-frame.mjs
=======
    if (!document.querySelector('link[href^="/r/876ae0d61e/assets/briefing/frame.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/876ae0d61e/assets/briefing/frame.css' }))
>>>>>>> 3e0e9d42e
    await new Promise((ok, no) => {
        const end = setTimeout(() => { removeEventListener('message', here); f.remove(); no(new Error('The page that shows a briefing did not come. Check the connection, and give the picture again.')) }, 20000)
        const here = e => { if (!from(e) || e.data !== HERE) return; clearTimeout(end); removeEventListener('message', here); f.contentWindow.postMessage({ what: TAKE, bytes, reply: !!onReply, theme: document.documentElement.dataset.theme }, '*', [bytes]); ok() }
        addEventListener('message', here); place.replaceChildren(f)
    })
    if (onReply) { const heard = e => { if (!f.isConnected) return removeEventListener('message', heard); if (!from(e) || e.data?.what !== REPLY) return; const r = check(e.data.reply); if (r) onReply(r) }; addEventListener('message', heard) }
    return f
}
