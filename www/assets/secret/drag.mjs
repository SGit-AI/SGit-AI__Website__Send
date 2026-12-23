/* drag.mjs: a picture on a canvas that a person can drag into a chat, a mail or another page of ours. file(): the picture now, or nothing.
 * A browser that does not take a file along starts no drag, and the buttons beside the picture still work. */
export function dragOut(canvas, file) {
    canvas.draggable = true
    let url
    canvas.addEventListener('dragstart', e => {
        const f = file()
        if (!f || !e.dataTransfer.items?.add(f)) return e.preventDefault()
        e.dataTransfer.effectAllowed = 'copy'
        url = URL.createObjectURL(f); e.dataTransfer.setData('DownloadURL', `${f.type}:${f.name}:${url}`)          // some browsers need this to drop it in a folder
    })
    canvas.addEventListener('dragend', () => { if (url) setTimeout(URL.revokeObjectURL, 60000, url); url = null })
}
