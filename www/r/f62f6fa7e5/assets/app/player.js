/* app/player.js, with its comments: website/assets/app/player.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'

const PATIENCE = 4000                                          // a phone that saves data says nothing until the person presses play. Then the player is there, and says itself when it cannot

export async function player(bytes, { type, tag }, name) {
    const url = URL.createObjectURL(new Blob([bytes], { type })), node = h('div', { class: 'file-player' })
    const stop = x => { x.onerror = x.onloadedmetadata = null; x.pause(); x.removeAttribute('src'); x.load() }
    let playing, closed = false
    const close = () => { closed = true; if (playing) stop(playing); playing = null; URL.revokeObjectURL(url) }
    const start = async tag => {
        const x = h(tag, { controls: true, playsinline: tag === 'video', preload: 'metadata', controlslist: 'nodownload', class: `file-${tag}`, 'aria-label': `${tag === 'video' ? 'The movie' : 'The sound'}${name ? ` ${name}` : ''}` })
        playing = x
        const good = await new Promise(ok => { x.onloadedmetadata = () => ok(true); x.onerror = () => ok(false); setTimeout(ok, PATIENCE, true); x.src = url })
        x.onloadedmetadata = null
        x.onerror = () => { if (closed) return; const had = node.contains(document.activeElement), says = h('p', { class: 'sg-warn', role: 'alert', tabindex: '-1' }, 'Your browser cannot play this. Save it, and open it on your device.'); close(); node.replaceChildren(says); if (had) says.focus() }
        return good && x
    }
    let x = await start(tag), shown = tag
    if (x && tag === 'video' && x.readyState && !x.videoWidth) { stop(x); x = await start(shown = 'audio') }          // a sound in the box of a movie, or a movie whose picture this browser cannot draw
    if (!x) { close(); return { node: null, tag, close() {} } }
    node.append(x)
    if (shown !== tag) node.append(h('p', { class: 'muted' }, 'You can only hear this one here. If it is a movie, save it, and open it on your device.'))
    return { node, tag: shown, close }
}
