/* app/file-key.js, with its comments: website/assets/app/file-key.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, row, failed } from './ui.js'
import { unlockSecret } from './unlock.js'
import { unpack, belongs } from '../secret/file-card.mjs'

export async function readKey({ send, box, sealed, want, mark = null }) {          // mark: the two halves of a pair were joined (#522), and the template ends in it
    try {
        const { got: opened, as } = await unlockSecret({ send, box, sealed, noun: 'file' }), got = unpack(mark ? { ...opened, template: (await import('../secret/pair.mjs')).checked(opened, mark) } : opened)
        if (got.address || !want) return { ...got, as }
        return await belongs(want) === got.part ? { address: want, key: got.key, as, record: got.record } : { wrong: 'This picture is the key of another file. Look for the one that belongs to this link.' }
    } catch (e) {
        return { wrong: e.code === 'EFILENEW' || e.code === 'EVERSION' ? 'A newer version of our page made this picture. Load this page again, and try once more.' : e.code === 'EFILE' ? 'What is in this picture is not the key of a file that our pages make. Ask the sender for a new one.' : 'This picture did not open. It was changed on the way. Ask the sender for a new one.' }
    }
}

export function askKey({ el, head, current, words, field, place, pressRow, more, keyPicture, state, gone, focus }) {
    if (!current()) return
    head('Now drop the picture with the key here', words.replace(/ It opens in your browser\.$/, ''))
    const input = h('input', { type: 'file', id: 'key-picture', class: 'o-file', accept: 'image/png,image/jpeg,image/webp,image/gif', onchange: () => { const files = [...input.files]; input.value = ''; if (files.length) keyPicture(files) } })
    const line = h('p', { class: 'muted', id: 'file-state', role: 'status' })
    const ask = async () => { try { const text = await state(); if (current()) line.textContent = text } catch (e) { if (!current()) return; if (!gone(e)) return failed(line, e); el.box.replaceChildren(); head('This link opens nothing', ''); failed(el.prog, e) } }
    el.box.replaceChildren(...[
        h('div', { class: 'o-drop' }, h('p', {}, input, h('label', { class: 'btn', for: 'key-picture' }, 'Choose the picture')), h('p', { class: 'muted' }, 'The sender gave it to you another way than this link. You can paste it too.')),
        state && line, state && row(button('Is the file still there?', e => { e.currentTarget.disabled = true; ask() }, 'secondary', { id: 'ask-state' })),
        h('details', { id: 'key-as-text' }, h('summary', {}, 'I got the key as text'), h('label', { for: 'key' }, 'The key, which travelled separately'), field, place, pressRow), more].filter(Boolean))
    if (focus) input.focus()
}
