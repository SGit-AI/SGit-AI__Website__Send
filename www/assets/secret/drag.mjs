/* drag.mjs: a picture on the page that a person can drag into a chat, a mail or another page of ours. file(): the picture now, or nothing. done(): it was dropped somewhere that took it.
 * A browser that does not take a file along starts no drag, and the buttons beside the picture still work. */
export function dragOut(el, file, done) {
    el.draggable = true
    let url
    el.addEventListener('dragstart', e => {
        const f = file()
        if (!f || !e.dataTransfer.items?.add(f)) return e.preventDefault()
        e.dataTransfer.effectAllowed = 'copy'
        url = URL.createObjectURL(f); e.dataTransfer.setData('DownloadURL', `${f.type}:${f.name}:${url}`)          // some browsers need this to drop it in a folder
    })
    el.addEventListener('dragend', e => { if (url) { setTimeout(URL.revokeObjectURL, 60000, url); if (e.dataTransfer?.dropEffect !== 'none') done?.() } url = null })
}
