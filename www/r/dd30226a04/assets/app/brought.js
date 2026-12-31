/* app/brought.js, with its comments: website/assets/app/brought.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, row } from './ui.js'
import { styled } from './send-look.js'
import { changedKey, keepBoth } from './people.js'
import { keepAs, about, replaceBox } from './swap.js'

export async function box(send, b) {
    await styled(); const { other, warn } = await about(b.card), name = b.card.name, says = h('div', { role: 'status', id: 'brought-says' }), place = h('div', { class: 'letter-place' }); let kept = null
    async function keep(then, both = !!other) {
        if (kept) return then(kept); back.disabled = save.disabled = true
        const done = c => { kept = c; save.remove(); back.disabled = false; says.replaceChildren(h('p', {}, h('strong', {}, `Kept in your contacts as ${c.name}, not compared yet.`))); then(c) }
        try {
            const r = await keepAs(send, b.card, b.bytes, b.extra, both)
            if (r.conflict) return says.replaceChildren(replaceBox(r.conflict, b.bytes, b.extra, done)); done(r.contact)
        } catch (e) {
            if (e.code === 'ENAME') return says.replaceChildren(h('div', { class: 'sg-warn' }, ...changedKey(e, b.card.fingerprint), keepBoth(name, () => keep(then, true))))
            back.disabled = save.disabled = false; says.replaceChildren(h('p', { class: 'sg-danger' }, e.message))
        }
    }
    const back = button(`Write back to ${name} (not compared)`, () => keep(c => { back.disabled = true; import('./letter-write.js').then(m => m.writeBox({ send, place, contact: c })).catch(e => { back.disabled = false; place.replaceChildren(h('p', { class: 'sg-danger' }, e.message)) }) }), 'secondary', { id: 'brought-back' })
    const save = button('Save as a contact', () => keep(() => {}), 'secondary', { id: 'brought-save' })
    return h('div', { id: 'brought' }, h('p', {}, 'Their key came with it, so you can answer.'), warn || '', row(back, save), says, place)
}
