/* drag.mjs: a picture on the page that a person can drag into a chat, a mail, a folder or another page of ours. file(): the picture now, or nothing.
 *   more()    { bytes, block }: the bytes of the file and the encrypted text, for a browser that gives no file to another window. given.mjs reads them there
 *   done()    it was dropped somewhere that took it
 * An <img> goes along by itself in most browsers, and a <canvas> does not: use an <img> where the policy of the page has `pictures: own`.
 * The encrypted text goes under a name of our own and never as plain text: dropped on an address bar, plain text would go to a search engine.
 * A browser that does not take a file along starts no drag, and the buttons beside the picture still work. */
import { OWN } from './given.mjs'
const base64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s) }

export function dragOut(el, file, { more, done } = {}) {
    el.draggable = true
    let url
    el.addEventListener('dragstart', e => {
        const f = file(), data = e.dataTransfer
        if (!f || !data.items || !([...data.types].includes('Files') || data.items.add(f))) return e.preventDefault()
        data.effectAllowed = 'copy'
        url = URL.createObjectURL(f); data.setData('DownloadURL', `${f.type}:${f.name}:${url}`)          // some browsers need this to drop it in a folder
        const has = more?.(); if (!has) return
        data.setData('text/html', `<img src="data:${f.type};base64,${base64(has.bytes)}" alt="">`); if (has.block) data.setData(OWN, has.block)
    })
    el.addEventListener('dragend', e => { if (url) { setTimeout(URL.revokeObjectURL, 60000, url); if (e.dataTransfer?.dropEffect !== 'none') done?.() } url = null })
}
