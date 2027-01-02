/* card-own-key.mjs: the box "Only I can open the answer" of the card creator (Issues__Send #1103), off at the start. Switched on, the key card of this browser goes inside the card, and a number that the answer gives back.
 * Switching it on makes nothing: a first key is made at a press of its own. The code of the keys loads only when the box is switched on. */
import { $, h, say } from './common.mjs'
import { pack, text64, bytes64, CARD_KEY } from '../secret/card-key.mjs'

/** redo(): the card has to be made again. Gives { on, waits, wrap(text, template), handed(), off() }. */
export function ownKey(after, redo) {
    const tick = h('input', { type: 'checkbox', id: 'own-key', autocomplete: 'off', 'aria-describedby': 'own-key-more' }), more = h('div', { id: 'own-key-more', hidden: '' }), says = h('p', { class: 't-note', role: 'status', id: 'own-key-says' })
    after.after(h('div', { class: 'c-own', id: 'own-key-box' }, h('label', {}, tick, h('span', {}, 'Only I can open the answer')), more))
    let code = null, mine = null, number = null, gone = false
    const load = async () => code ??= await (async () => { const [api, swap, { myKeys }, kc, kept] = await Promise.all([import('../app/api.js'), import('../app/swap.js'), import('../app/keystore.js'), import('../secret/key-card.mjs'), import('../app/cards-kept.mjs')]); return { api, swap, myKeys, kc, kept, send: await api.loadApi() } })()
    /** The key that stays, with a name of its own on it. None yet: null. */
    async function there() {
        const now = code.api.accountNow(); if (now && now.ends !== 'never') throw new Error('Your persona here ends with this tab, or after a day, and then nobody can open the answer. Choose one that stays, on Persona.')
        const k = code.swap.chosen(await code.myKeys.list(), !!now)          // the same one that "Swap keys" gives
        return k?.card && k.signingKey && !k.until && k.name !== 'You' && (!now || now.name === k.name) ? k : null
    }
    async function use(k) {
        const read = await code.kc.readCard(bytes64(k.card)); mine = k; fresh()
        more.replaceChildren(h('p', {}, 'The card says that it is from ', h('strong', { translate: 'no', id: 'own-key-name' }, read.name), '.'),
            ...told(),
            h('details', {}, h('summary', {}, 'The number of your key'), h('p', { class: 'mono', translate: 'no', id: 'own-key-number' }, read.compare), h('p', { class: 't-note' }, 'If it matters, compare it on a call with whoever answers.')))
        redo()
    }
    /** Said before a key goes in, and after (cl-2.security, 1 January 2027). */
    const told = () => [h('p', { class: 't-note' }, 'This name and your key go to everybody who has the picture, and it is the same key in each of these cards. Your key opens nothing: it only lets them encrypt the answer for you.'),
        h('p', { class: 't-note' }, 'The answer opens in this browser, where your key is. Whoever has the card on the way can put in another key, and then the answer opens for them, and not for you.')]
    const fresh = () => { number = crypto.getRandomValues(new Uint8Array(16)); gone = false }
    /** name: of a persona, or of a key, that has one already. Then it is not asked, and a card never changes it (cl-2.send.persona). */
    function ask(name = '', persona = true) {          // persona: false in a browser with a key from before and no persona: then only the key gets the name
        const field = h('input', { class: 'c-text', id: 'own-key-field', type: 'text', maxlength: '40', autocomplete: 'off', spellcheck: 'false' }), go = h('button', { type: 'button', class: 'btn', id: 'own-key-make' }, 'Put my key in the card')
        go.addEventListener('click', async () => {
            const wanted = name || field.value.trim(); if (!wanted) { say(says, 'Write the name that they know you by.'); field.setAttribute('aria-invalid', 'true'); field.focus(); return }
            if (new TextEncoder().encode(wanted.normalize('NFC')).length > 64) { say(says, 'This name is too long for the card. Take a shorter one.'); field.setAttribute('aria-invalid', 'true'); field.focus(); return }          // as in swap.js
            go.disabled = true; field.removeAttribute('aria-invalid'); say(says, 'Making your key, in this browser')
            try {
                let k = await code.swap.mine(code.send, wanted)          // it begins a persona with this name when there is none (#843)
                const now = code.api.accountNow(); if (!name && now && now.name !== wanted) { const called = (await import('../app/accounts.mjs')).rename(now.id, wanted); await code.api.rebind(); globalThis.sendBar?.(called); k = await code.swap.mine(code.send) }          // a persona with no name yet, and only after the key is there
                if (k.until) throw new Error('Your key here is for one exchange, and ends after a day. Make one that stays on Keys first.')
                if (tick.checked) await use(k)
            } catch (e) { say(says, e.message); go.disabled = false }
        })
        more.replaceChildren(...(name ? [h('p', {}, 'The card says that it is from ', h('strong', { translate: 'no' }, name), '.')] : [h('label', { class: 't-label', for: 'own-key-field' }, 'Your name'), field, h('p', { class: 't-note' }, 'Everybody who has the picture can read it. A made-up name is fine.', persona && ' ', persona && h('span', {}, 'Your persona here gets this name.'))]), ...told(), h('div', { class: 'h-btns' }, go), says); say(says, '')
    }
    tick.addEventListener('change', async () => {
        mine = null; more.hidden = !tick.checked; redo(); if (!tick.checked) return more.replaceChildren()
        more.replaceChildren(says); say(says, 'Looking for your key')
        try { await load(); const k = await there(); if (!tick.checked || mine) return; if (k) await use(k); else { const now = code.api.accountNow(), all = await code.myKeys.list(), n = now ? now.name : all.find(x => !x.until)?.name; ask(n && n !== 'You' ? n : '', !!now || !all.length) } } catch (e) { say(says, e.message) }
    })
    /** The persona can have been removed in another tab: then nobody could open the answer. */
    document.addEventListener('visibilitychange', async () => {
        if (document.hidden || !mine) return
        const had = mine; let k = null; try { k = await there() } catch { /* its keys are gone */ }
        if (mine === had && k?.fingerprint !== had.fingerprint) { mine = null; more.replaceChildren(says); say(says, 'Your key is not here any more. Load this page again.'); redo() }
    })
    return {
        waits: () => tick.checked && !mine,
        on: () => tick.checked,
        wrap: text => { if (gone) fresh(); return { template: CARD_KEY, text: pack({ number, card: bytes64(mine.card), text }) } },
        /** The card left this page: its number is kept, so that the answer is known. */
        handed() { if (mine && number) { code.kept.sent(text64(number)); gone = true } },
        off() { tick.checked = false; mine = null; more.hidden = true; more.replaceChildren() },
    }
}
