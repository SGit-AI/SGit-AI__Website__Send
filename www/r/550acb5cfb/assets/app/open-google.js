/* app/open-google.js, with its comments: website/assets/app/open-google.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, bytesLabel, status } from './ui.js'
import { openFile } from './open-file.js'
import * as google from './google.js'

export async function openGoogle({ send, el, link: { fileId, key }, current, broken, ...card }) {
    const only = (kind, words) => { broken(); el.box.replaceChildren(h('p', { class: kind }, words)) }
    if (!fileId || (key && !send.link.parseKeyPart(key))) return only('sg-danger', 'A piece of this link is missing. Copy the whole link again, or ask the sender for it.')
    if (!google.configured()) return only('sg-note', 'This link leads to a file in the sender\'s own Google Drive. Send cannot open those yet.')
    let locked = null, size = 0, bar = null, what = null                    // fetched once, also when the first key was wrong
    const top = h('div', { id: 'about-file', hidden: true }), bare = !!key && !send.link.parseKeyPart(key).sealedKey
    const ahead = async () => {
        const [seen, { aboutCard }] = await Promise.all([google.about(fileId), import('./open-wait.js')]); if (!current() || locked) return
        what = aboutCard(top); size = seen.size; what.size(size); label()
        if (!seen.preview) return
        const P = await import('./preview.mjs'), p = await P.open(send, await google.get(seen.preview, { most: P.MOST }), key); if (p && current()) await what.preview(p)
    }
    const label = () => { const b = document.getElementById('get'); if (b && size && !b.disabled) b.textContent = `Download, ${bytesLabel(size)}` }
    if (bare && !card.pressed) ahead().catch(() => {})
    const { keep, own = async () => null } = card
    return openFile({
        send, el, current, ...card, keyPart: key, fallback: 'file.bin', top, keep: f => keep(() => { what?.close(); f() }), mine: () => own(e => e.fileId === fileId),
        words: 'It is encrypted, in the sender\'s own Google Drive. It opens in your browser.',
        state: !key && (async () => { const { size } = await google.about(fileId); return `It is there${size ? `, ${bytesLabel(size)}` : ''}, encrypted.` }),
        noKey: () => status(el.prog, 'Type or paste the key first. The sender has it.', 'error'),
        async get(keyString) {
            status(el.prog, 'Getting it from the sender\'s Google Drive…')          // said before Google is asked: the words on a picture are from whoever made it
            try {
                if (!locked) {
                    size ||= (await google.about(fileId).catch(() => ({}))).size ?? 0; if (!current()) return
                    const halt = new AbortController(), { progressBar } = await import('./progress.js'); bar = progressBar({ label: 'The download', onStop: () => halt.abort() })
                    el.box.append(bar.el); el.box.classList.add('o-going'); bar.set(0, size); bar.el.querySelector('.pg-stop').focus({ preventScroll: true }); status(el.prog, '')
                    locked = await google.get(fileId, { signal: halt.signal, wait: () => { if (current()) status(el.prog, 'Google has a problem. Trying again.') }, onProgress: n => { if (current()) bar.set(n, size) } })
                }
                if (current()) { status(el.prog, 'Opening it in this browser…'); bar?.done('All of it is here.') }
                return { ...await send.openFile(locked, keyString), size: locked.length, stored: locked }
            } finally { bar?.end(); bar?.el.remove(); if (current()) el.box.classList.remove('o-going') }
        } })
}
