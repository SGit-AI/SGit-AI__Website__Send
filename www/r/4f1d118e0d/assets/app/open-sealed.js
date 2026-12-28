/* app/open-sealed.js, with its comments: website/assets/app/open-sealed.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'
import * as S from './sealed-key.mjs'
import { sealedForm } from './sealed-form.js'

export function openSealed({ storage, box, noun, to, open }) {
    if (!S.hasFile(storage) || !S.publicParts(storage).some(k => k.fingerprint === to)) return null
    return new Promise(ok => {
        const says = h('p', { class: 'progress', role: 'status', id: 'sealed-says' })
        box.replaceChildren(h('div', { class: 'sg-note', id: 'open-sealed' }, h('p', {}, h('strong', {}, `This ${noun} is encrypted for your key, which is sealed in your identity.`)),
            h('p', {}, `Open your key, in this page only, to open the ${noun}.`),
            sealedForm({ storage, page: 'Open', failed: e => { says.textContent = e.message; says.className = 'progress error' }, opened: async keys => {
                const k = keys.find(k => k.fingerprint === to); if (!k) throw Object.assign(new Error(`Your key opened, but this ${noun} needs another one.`), { code: 'EPUBLIC' })
                const got = await open({ privateKey: k.privateKey }); box.replaceChildren(); ok({ got, asked: true })
            } }), says))
        box.querySelector('#unlock-words')?.focus({ preventScroll: true })
    })
}
