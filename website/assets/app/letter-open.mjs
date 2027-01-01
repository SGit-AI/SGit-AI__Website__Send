/* letter-open.mjs: "Write a letter" on /use-cases/write-to-each-other/ (Issues__Send #1127). Somebody new writes at once, and gets a picture to send: a letter that
 * whoever has the picture can open, as a card from /tools/cards/ is, and the page says so in one line. A letter for one person only stays the next step: it needs their key.
 * The draft is kept in this tab (sessionStorage), so a reload, a change of language or a page that was left and brought back does not lose it. It is not kept when the tab
 * is closed: the site keeps nothing that a person wrote as plain text in its storage (feedback/page.mjs), and somebody new has no key yet to close it with.
 * It loads only when "Write a letter" is pressed. Nothing is sent: the picture is made in this browser. */
import { h, saveAs } from './ui.js'
import { keepCard } from '../secret/live.mjs'
import { KINDS } from '../secret/kinds/index.mjs'
import { OPEN_LETTER } from '../secret/templates.mjs'

const DRAFT = 'send.sgit.ai.letter-draft', MOST = 1400,          // a letter for one person holds 800 (letter.mjs). The page says both, under "How long can a letter be?"
      NAME = 'a-letter-for-you.png', kind = KINDS.find(k => k.shape === 'drawn')
const LINE = 'I wrote you a letter. Save the picture, and open it at https://send.sgit.ai/open/'
const SAYS = { ready: 'Your letter is in the picture.', making: 'Sealing the letter', example: 'Write your letter, and it is sealed in the picture.', long: 'This letter is too long for one picture. Make it shorter, or send it as a file.', error: 'The letter could not be sealed. Load the page again.' }
const kept = () => { try { return sessionStorage.getItem(DRAFT) ?? '' } catch { return '' } }
const keep = text => { try { if (text) sessionStorage.setItem(DRAFT, text); else sessionStorage.removeItem(DRAFT) } catch { /* no storage: the draft lives as long as the page */ } }
const size = text => new TextEncoder().encode(text).length

/** Puts the writing in `place`, in the place of what was there. */
export function writeOpenLetter(place) {
    const text = h('textarea', { id: 'lo-text', rows: 7, autocomplete: 'off', 'aria-describedby': 'lo-who lo-count' }), count = h('p', { class: 'muted', id: 'lo-count' })
    const image = h('img', { id: 'lo-pic', class: 'lo-pic', alt: '' }), says = h('p', { id: 'lo-says', role: 'status' })
    const save = h('button', { type: 'button', class: 'btn', id: 'lo-save', disabled: true }, 'Save the picture'), share = h('button', { type: 'button', class: 'btn', id: 'lo-share', hidden: true, disabled: true }, 'Share the picture')
    const clear = h('button', { type: 'button', class: 'btn link', id: 'lo-clear' }, 'Start again, with an empty page')
    let file = null
    const live = keepCard({ image, limit: MOST, name: NAME, pause: 700, gap: 800, still: true, changed(state, why) {
        file = state === 'ready' ? why.file : null; save.disabled = share.disabled = !file
        if (file) share.hidden = !navigator.canShare?.({ files: [file] })
        says.textContent = state === 'error' ? SAYS.error : state === 'making' && typeof why === 'string' ? SAYS[why] ?? '' : SAYS[state] ?? ''
    } })
    const make = soon => {
        const words = text.value; keep(words)
        count.textContent = `${size(words)} of ${MOST} bytes, about as many plain letters.`
        live.set({ text: words, words: null, days: 0, template: OPEN_LETTER, kind, artwork: { drawing: 0, mood: 0, address: false } }, { soon })
    }
    text.value = kept()
    text.addEventListener('input', () => make(false))
    save.addEventListener('click', async () => { if (file) { saveAs(new Uint8Array(await file.arrayBuffer()), file.name, 'image/png'); says.textContent = 'Saved. Send it in any chat, with the line under it.' } })
    share.addEventListener('click', async () => { try { await navigator.share({ files: [file], text: LINE }) } catch (e) { if (e.name !== 'AbortError') says.textContent = 'Not shared. Save it, and send it from your pictures.' } })
    clear.addEventListener('click', () => { text.value = ''; make(true); text.focus() })
    place.replaceChildren(h('div', { class: 'lo-box', id: 'lo-box' },
        h('h2', {}, 'Your letter'),
        h('label', { for: 'lo-text' }, 'Write it here'), text, count,
        h('p', { id: 'lo-who', class: 'lo-who' }, h('strong', {}, 'Whoever has the picture can open it'), ', and so can the chat that carries it. To seal a letter for one person only, you need their key first.'),
        h('div', { class: 'lo-pic-box' }, image), says,
        h('p', { class: 'row-actions' }, share, ' ', save),
        h('p', { class: 'muted' }, 'In the chat, with the picture: ', h('span', { id: 'lo-line' }, LINE)),
        h('p', { class: 'muted' }, 'The draft stays in this tab until you close it. ', clear)))
    make(true); text.focus()
}
