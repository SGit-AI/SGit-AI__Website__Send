/* open-sealed.js: opens something encrypted for the sealed key of an account (Issues__Send #507, security's plan C), in the page that has it.
 * Loaded by unlock.js only for somebody with an account, so the pages cost nobody else anything. The key is opened in this page for this one
 * thing, checked against its sealed copy, and used as a key that cannot be taken out. Gives null when the key is not this account's. */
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
