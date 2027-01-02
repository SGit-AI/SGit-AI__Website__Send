/* letter-write.js: write a letter (Issues__Send #574) to somebody whose card I have: under a letter that was opened ("Write back"), and from the contacts.
 * It loads only at that press. The letter is made here and given as a picture; nothing is sent anywhere. What is printed on the picture proves nothing:
 * the names and the pattern of my key stand there only when I switch them on, and the page that opens it checks everything again. */
import { h, button, row, status, saveAs } from './ui.js'
import { contacts, myKeys } from './keystore.js'
import { styled } from './send-look.js'
import { lookAlikes, alikeWarning } from './people.js'
import { mine, firstKey, hexOf, b64, fromB64 } from './swap.js'

const enc = s => new TextEncoder().encode(s)
/** place: where the box goes. contact: from keystore.js, with a card. name: a name typed on the screen before, for a first key. */
export async function writeBox({ send, place, contact, name = '', made = () => {} }) {          // made(card): the letter is there, written with the key of this card
    await styled()
    const [L, kc] = await Promise.all([import('../secret/letter.mjs'), import('../secret/key-card.mjs')]), letterWords = L.letterWords
    const compared = !!contact.compared && contact.comparedCard === await kc.readCard(fromB64(contact.card)).then(r => hexOf(r.id), () => null)          // compared for this very card (security round 193)
    const alike = alikeWarning(contact, lookAlikes(await contacts.list().catch(() => []), contact))          // two people with one name: said where one writes, whichever way one came (the page scrolls to this field, past what stands above)
    const text = h('textarea', { id: 'letter-write', rows: '5', maxlength: '800' }), left = h('p', { class: 'muted', role: 'status', id: 'letter-left' }), says = h('p', { class: 'progress', role: 'status', id: 'letter-write-says' }), out = h('div', { id: 'letter-made' })
    const shown = h('input', { type: 'checkbox', id: 'letter-names' }), go = button('Make the letter', make, '', { id: 'letter-make', disabled: '' })
    const count = () => { const n = L.LIMITS.text - enc(text.value.normalize('NFC')).length; left.textContent = n < 0 ? `${-n} too many.` : n < 200 ? `Room for ${n} more.` : ''; go.disabled = n < 0 || !text.value.trim() }
    // Track edits per box, including a new draft beside a finished letter. Keep no copy of the words.
    let edits = 0
    text.addEventListener('input', () => { edits++; text.toggleAttribute('data-draft', !!text.textLength); count() })
    { const before = globalThis.sendHalf; globalThis.sendHalf = () => (text.isConnected && text.value.trim() && !document.querySelector('#letter-done') ? 'A letter is begun, and not made yet.' : '') || before?.() || '' }          // the menu of the personas asks before it changes this tab (#665)
    if (globalThis.sendFirst?.pending) await globalThis.sendFirst.keep().catch(() => null)          // a letter is a first act: the persona in memory is kept, and writes it (#843)
    let first = (await myKeys.list().catch(() => [])).length ? null : firstKey(says, name || undefined, 'letter')          // no key in this browser yet: the name and how long, as Swap keys asks, before it is made (cl-1.send.crm, live)
    const keyTitle = h('h4', {}, 'Your key, made now for this letter')
    const stampNote = h('p', { class: 'muted', id: 'letter-names-note' }, 'Your name, their name and your stamp are shown on the picture. Anyone who sees two of your letters can tell they come from the same key.'); stampNote.hidden = true
    shown.addEventListener('change', () => { stampNote.hidden = !shown.checked })          // security's sentence, while the switch is on
    async function make() {
        const revision = edits
        go.disabled = true; status(says, 'Making your letter, in this browser…')
        try {
            const r = first ? first.read() : {}; if (!r) { go.disabled = false; return }
            const k = await mine(send, r.name, r.once); if (first) { first.nodes.forEach(n => n.remove()); keyTitle.remove(); first = null }
            const me = await kc.readCard(fromB64(k.card)), now = await contacts.get(contact.fingerprint) ?? contact, to = await kc.readCard(fromB64(now.card))
            const echo = now.echo && now.mineCard === hexOf(me.id) ? fromB64(now.echo) : null
            const { bytes, ask } = await L.writeLetter({ send, kc, mine: { card: fromB64(k.card), signingKey: k.signingKey }, to, text: text.value, echo })
            await contacts.update(now.fingerprint, () => ({ expect: b64(ask), mineCard: hexOf(me.id), gave: hexOf(me.id) }))          // their answer brings this number back
            const names = shown.checked ? { from: k.name, to: now.name } : {}, [{ drawCard, own }, { envelope }, { toPng }] = await Promise.all([import('../secret/drawn/engine.mjs'), import('../secret/drawn/stamp.mjs'), import('../secret/drawn/png.mjs')])
            const canvas = h('canvas', { role: 'img', id: 'letter-picture', 'aria-label': `The picture of your letter${shown.checked ? ` to ${now.name}` : ''}: an envelope with a stamp and a seal. Its small marks are the encrypted letter.` })
            const drawing = envelope({ key: shown.checked ? me.id : true, turn: s => own({ s }).s }); drawCard(canvas, { bytes: L.toStrip(bytes), drawing, mood: 0, words: own({ says: drawing.says, ...letterWords(names) }) })          // in the language of the page, as every picture that one makes (#820)
            const blob = await toPng(canvas), file = new File([blob], 'a-letter.png', { type: 'image/png' }), done = h('p', { class: 'progress', role: 'status', id: 'letter-done' })
            const ways = [navigator.canShare?.({ files: [file] }) && button('Share the picture', async () => { try { await navigator.share({ files: [file] }); status(done, 'Shared.') } catch (e) { if (e.name !== 'AbortError') status(done, 'That did not work here. Save the picture.') } }, '', { id: 'letter-share' }),
                globalThis.ClipboardItem && navigator.clipboard?.write && button('Copy the picture', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); status(done, 'Copied. Paste it in your chat.') } catch { status(done, 'Not copied. Save the picture.') } }, 'secondary', { id: 'letter-copy' }),
                button('Save the picture', async () => { saveAs(new Uint8Array(await blob.arrayBuffer()), 'a-letter.png', 'image/png'); status(done, 'Saved as a-letter.png.') }, 'secondary', { id: 'letter-save' })].filter(Boolean)
            status(says, ''); out.replaceChildren(h('h3', {}, 'Your letter is ready'), h('p', {}, 'Send this picture in your chat. It has your message, your public key and your signature. Only their key opens it.'), h('p', { id: 'letter-answer-here' }, 'Their answer opens in this browser, where your key is.'), h('div', { class: 'letter-picture' }, canvas), row(...ways), done)
            if (revision === edits) text.removeAttribute('data-draft')
            const ready = out.querySelector('h3'); ready.tabIndex = -1; ready.focus({ preventScroll: true }); ready.scrollIntoView({ block: 'start' }); made(me)          // two of three people looked for the finished picture below the screen (#649)
        } catch (e) { status(says, e.message, 'error') }
        go.disabled = false
    }
    place.replaceChildren(h('div', { class: 'letter-write-box', id: 'letter-write-box' },
        h('h3', {}, `A letter to ${contact.name}`), compared ? '' : h('p', { class: 'muted', id: 'letter-not-compared' }, `Only the key that you have for ${contact.name} opens it. You have not checked with them that it is theirs. `, h('span', {}, 'If it matters, read the number together on a call.'), ' ', h('a', { href: '/learn/what-a-letter-proves/', target: '_blank', rel: 'noopener', id: 'letter-how-compare' }, 'How to compare')),
        ...(first ? [keyTitle, ...first.nodes] : []),
        alike || '',
        h('label', { for: 'letter-write' }, `Your message to ${contact.name}`), text, left,
        h('p', { class: 'check' }, shown, h('label', { for: 'letter-names' }, ' Show the names and your stamp on the picture')),
        stampNote,
        h('p', { class: 'muted', id: 'letter-signed' }, `Your signature goes with it, so that ${contact.name} can be sure that it is from your key. Whoever gets this letter can show others that your key signed it.`),
        row(go), says, out))
    text.focus()
}
