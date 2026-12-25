/* hand-on.mjs: "Send or keep it", the part under the result of a tool (Issues__Send #415, the first slice). It is loaded at the first press, so the page of a tool
 * stays as small as it was, and it is the same for every tool.
 *
 *   asPicture(place, { name })   the live picture of Send (../secret/live.mjs) with what was just made in it, encrypted and opened by six words that stand beside it.
 *                                Copy, drag or save it; it opens on /open/. Gives { set(text), clear() }: set() after every new result, clear() when the page is left.
 *   toKeys(sealed)               the backup of a key pair, encrypted with its words, goes on to /keys/, which asks for the words
 *   toSend(der)                  a public key that was read goes on to /send/, with its owner chosen
 *
 * What goes on to another page goes as the note of this tab (../secret/pass-on.mjs and ../for.js): one tab, one minute, read once, never in an address.
 * Nothing here sends anything: the pages of the tools refuse every connection (their policy), and tests/test_tools.mjs proves it. */
import { h, saveAs, askFirst } from '../app/ui.js'
import { keepCard } from '../secret/live.mjs'
import { ROOM } from '../secret/carry.mjs'
import { randomWords } from '../secret/api.mjs'
import { leaveNote } from '../secret/pass-on.mjs'
import { keys } from './api.mjs'

const WORDS = 6, DAYS = 7, KIND = { id: 'drawn', shape: 'drawn' }, ART = { drawing: 0, mood: 0 }
const SAYS = { making: 'Making it', ready: 'Ready. This picture opens it, with the words.', long: 'Too long for a picture', error: 'There is no picture' }
const canCopy = () => !!(navigator.clipboard?.write && window.ClipboardItem)

export function asPicture(place, { name = 'send-secret.png' } = {}) {
    const image = h('img', { id: 'tool-card', alt: 'The picture with what you made, encrypted', width: '1200', height: '1500' }), says = h('p', { class: 'live-says', id: 'tool-card-says' })
    const did = h('p', { class: 't-says', id: 'tool-card-did', role: 'status' }), fresh = () => randomWords(WORDS).join(' ')
    let words = fresh(), taken = false, told = true          // words that went out with one picture never open another one
    const live = keepCard({ image, name, limit: ROOM, changed: state => { says.textContent = SAYS[state] ?? '' }, taken: (card, how) => { gone(); if (how === 'drag') did.textContent = 'You dragged the picture out of this page.' } })
    const line = h('b', {}, words), said = h('button', { type: 'button', class: 'btn secondary', id: 'tool-told', hidden: true }, 'I have told them')
    const gone = () => { taken = true; told = false; said.hidden = false; askFirst(line, () => told) }          // the words are on this page only
    said.addEventListener('click', () => { told = true; said.hidden = true; did.textContent = 'Good. You can close this page.' })
    const card = () => live.now() ? Promise.resolve(live.now()) : live.ready()
    const copy = canCopy() && h('button', { type: 'button', class: 'btn', id: 'copy-tool-card' }, 'Copy the picture'), save = h('button', { type: 'button', class: copy ? 'btn secondary' : 'btn', id: 'save-tool-card' }, 'Save the picture')
    copy?.addEventListener('click', async () => {          // the promise goes in at once, in the press, because some browsers allow it only there
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': card().then(c => c.file) })]); gone(); did.textContent = 'Picture copied. Paste it in the chat.' } catch { did.textContent = 'Not copied. Save the picture instead.' }
    })
    save.addEventListener('click', async () => { try { const c = await card(); saveAs(c.file, c.file.name, 'image/png'); gone(); did.textContent = 'Picture saved. Send it in any chat.' } catch { did.textContent = 'There is no picture yet.' } })
    place.replaceChildren(h('div', { class: 'live', id: 'tool-live' }, image, says),
        h('p', { id: 'tool-words', translate: 'no' }, 'The words that open it: ', line, '. Say them on a call, not in the same chat.'),
        h('div', { class: 'h-btns' }, copy || '', save, said), did,
        h('p', { class: 'muted' }, `Whoever has the picture and the words opens it at send.sgit.ai, for ${DAYS} days. It was encrypted in this browser, and nothing was sent.`))
    return {
        set: text => { did.textContent = taken ? `The picture that you took opens with: ${words}` : did.textContent.startsWith('The picture that') ? did.textContent : ''; if (taken) { words = line.textContent = fresh(); taken = false } live.set({ text, words, days: DAYS, template: { id: '' }, kind: KIND, artwork: ART }, { soon: true }) },
        clear: () => live.clear(),
    }
}

/** false: this browser keeps no notes, and nothing was left. */
export function toKeys(sealed) {
    if (!leaveNote(sealed, 'backup')) return false
    location.href = '/keys/'; return true
}

const pem = der => `-----BEGIN PUBLIC KEY-----\n${btoa(String.fromCharCode(...der)).replace(/.{64}/g, '$&\n').trim()}\n-----END PUBLIC KEY-----`
export async function toSend(der) {
    const text = await keys.publicKeyText((await keys.readPublicKey(pem(der))).publicKey)
    ;(await import('../for.js')).goTo(text, '/send/')
}
