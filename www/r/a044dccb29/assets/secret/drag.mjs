/* secret/drag.mjs, with its comments: website/assets/secret/drag.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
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
