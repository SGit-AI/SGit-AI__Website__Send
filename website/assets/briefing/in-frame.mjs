/* in-frame.mjs: loaded by /open/ and by the box of the home page, only when a picture has a briefing in it. Shows it in a frame of /briefing/, a page that can talk to nobody. */
import { TAKE, HERE, REPLY } from './words.mjs'
import { check } from './reply.mjs'
import { LINK } from './links.mjs'
export { mayBe } from './read.mjs'
/** The frame has an origin of its own (sandbox without allow-same-origin): it cannot reach the storage, the keys or the page around it, also when our code in it has a fault
 *  (cl-1.security.semgrep, 29 December 2026). So it is known by its window and by the origin "null", and what goes in has no address: frame-src allows only our page there.
 *  allow-downloads is for "Save it", which a person presses.
 *  place: where the frame goes. onReply: for a page that can send a reply (Messages). It is called with the checked reply of reply.mjs at each press; without it the button in
 *  the frame copies the text. onWords: for a page that can open Messages beside it (into-messages.mjs, #848): it is called with the answers as text. Never both. Gives the frame once the bytes are handed over; it throws when the page did not come. */
export async function inFrame(place, file, { onReply = null, onWords = null } = {}) {
    if (onReply && onWords) throw new TypeError('onReply or onWords, not both')
    const bytes = await file.arrayBuffer(), f = document.createElement('iframe'), from = e => e.source === f.contentWindow && e.origin === 'null'
    f.setAttribute('sandbox', 'allow-scripts allow-downloads'); f.setAttribute('allow', 'clipboard-write; fullscreen'); f.title = 'The briefing in the picture'; f.className = 'briefing-frame'; f.src = `/briefing/?lang=${document.documentElement.lang.slice(0, 2)}`
    if (!document.querySelector('link[href^="/assets/briefing/frame.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/assets/briefing/frame.css' }))
    await new Promise((ok, no) => {
        const end = setTimeout(() => { removeEventListener('message', here); f.remove(); no(new Error('The page that shows a briefing did not come. Check the connection, and give the picture again.')) }, 20000)
        const here = e => { if (!from(e) || e.data !== HERE) return; clearTimeout(end); removeEventListener('message', here); f.contentWindow.postMessage({ what: TAKE, bytes, reply: !!onReply, words: !!onWords, theme: document.documentElement.dataset.theme }, '*', [bytes]); ok() }
        addEventListener('message', here); place.replaceChildren(f)
    })
    if (onReply || onWords) { const heard = e => { if (!f.isConnected) return removeEventListener('message', heard); if (!from(e) || e.data?.what !== REPLY) return; const r = check(e.data.reply, { words: !!onWords }); if (r) onReply ? onReply(r) : r.words && onWords(r.words) }; addEventListener('message', heard) }
    const pressed = e => { if (!f.isConnected) return removeEventListener('message', pressed); if (from(e) && e.data?.what === LINK && typeof e.data.url === 'string') import('./leave.mjs').then(m => f.isConnected && m.ask(e.data.url, f)).catch(() => {}) }; addEventListener('message', pressed)          // a link of the briefing: this page looks at it again, and asks (#931)
    return f
}
