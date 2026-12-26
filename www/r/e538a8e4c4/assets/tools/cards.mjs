/* cards.mjs: /tools/cards/, the card creator (Issues__Send #525). A picture for any occasion, and its drawing is a message that opens on /open/. The key is inside the picture.
 * From a first version by cl-1.send.crm@dinis, and an idea of Dinis Cruz. Made in the browser; nothing is sent or kept. */
import { $, say, saveAs, leaving, copy } from './common.mjs'
import { keepCard } from '../secret/live.mjs'
import { DRAWINGS } from '../secret/drawn/index.mjs'
import { KINDS } from '../secret/kinds/index.mjs'
import { CARD } from '../secret/templates.mjs'
import { leaveNote, takeNote, small } from '../secret/pass-on.mjs'

/** To add an occasion, add a line: its name, the large words, the drawing, its colours, and a message to begin with. */
export const EVENTS = [
    ['New Year', 'Happy New Year!', 'liftoff', 0, 'May the new year be kind to you.'],
    ['Birthday', 'Happy Birthday!', 'balloon', 0, 'Have a wonderful day, and a slice of cake for me.'],
    ['Congratulations', 'Congratulations!', 'blossom', 0, 'You did it! I am very happy for you.'],
    ['Thank you', 'Thank you!', 'monarch', 0, 'Thank you. It meant a lot to me.'],
    ['Good luck', 'Good luck!', 'alpine', 0, 'You are ready for this. I am thinking of you.'],
    ['My own words', CARD.title, 'saturn', 0, ''],
]
const PATIENCE = 4000          // some browsers on a phone never answer when a page asks them to copy a picture
const canCopy = !!(window.ClipboardItem && navigator.clipboard?.write)
const MOST = 1400, NAME = 'a-card-for-you.png', kind = KINDS.find(k => k.shape === 'drawn')
const SAYS = { ready: 'Your card is ready.', making: 'Making the card', example: 'Write a message, and the card is made.', long: 'This message is too long for a card. Make it shorter.', error: 'The card could not be made. Load the page again.' }
const chosen = name => Number(document.querySelector(`input[name=${name}]:checked`).value)
let file = null, made = null, given = { text: '', line: '' }

function choices(box, name, rows, on = 0) {
    $(box).lastElementChild.replaceChildren(...rows.map(([value, text], i) => {
        const label = document.createElement('label'), input = Object.assign(document.createElement('input'), { type: 'radio', name, value, checked: i === on, autocomplete: 'off' })
        label.append(input, text); return label
    }))
}
const live = keepCard({ image: $('card'), limit: MOST, name: NAME, changed(state, card) {
    made = state === 'ready' ? card : null; file = made?.file ?? null
    for (const id of ['copy', 'save', 'share', 'try']) $(id).disabled = !file
    if (file) $('share').hidden = !navigator.canShare?.({ files: [file] })
    $('card').classList.toggle('c-press', !!file && !$('share').hidden)
    $('copy').classList.toggle('secondary', !$('share').hidden)
    say($('says'), SAYS[state] ?? '')
} })
const make = soon => live.set({ text: $('text').value, words: null, days: 0, template: { ...CARD, title: $('title').value.trim() || CARD.title }, kind, artwork: { drawing: chosen('drawing'), mood: chosen('mood'), address: false } }, { soon })
const moods = (on = 0) => choices('moods', 'mood', DRAWINGS[chosen('drawing')].moods.map((m, i) => [i, m.name]), on)

/** What came from an occasion is replaced by the next one. What the person wrote never is. */
function occasion() {
    const [, title, drawing, mood, text] = EVENTS[chosen('event')], line = `${title.replace(/[^.!?]$/, '$&.')} There is a message inside this picture. Save it, and open it here: https://send.sgit.ai/open/`
    $('title').value = title
    if ($('text').value === given.text) $('text').value = text
    if ($('line').value === given.line) $('line').value = line
    given = { text, line }
    choices('drawings', 'drawing', DRAWINGS.map((d, i) => [i, d.name]), DRAWINGS.findIndex(d => d.id === drawing)); moods(mood)
}
function begin() { given = { text: '', line: '' }; $('text').value = $('line').value = ''; choices('events', 'event', EVENTS.map(([name], i) => [i, name])); occasion(); make(true) }

$('events').addEventListener('change', () => { occasion(); make(true) })
$('drawings').addEventListener('change', () => { moods(); make(true) })
$('moods').addEventListener('change', () => make(true))
for (const id of ['title', 'text']) $(id).addEventListener('input', () => make(false))
$('save').addEventListener('click', async () => { saveAs(new Uint8Array(await file.arrayBuffer()), NAME, 'image/png'); say($('says'), 'Saved. Send it in any chat, with the line below.') })
$('copy').hidden = !canCopy; if (!canCopy) $('save').classList.remove('secondary')
$('copy').addEventListener('click', async () => {
    const button = $('copy'), label = 'Copy the picture', word = (text, then) => { button.textContent = text; if (then) setTimeout(() => { button.textContent = label }, 2500) }; let timer
    word('Copying'); say($('says'), 'Copying the picture')
    try {
        await Promise.race([navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]), new Promise((_, no) => { timer = setTimeout(no, PATIENCE) })])
        word('Copied', true); say($('says'), 'Copied. Paste it in the chat.')
    } catch { word('Not copied', true); say($('says'), $('share').hidden ? 'Your browser did not copy it. Save it, and send it from there.' : 'Your browser did not copy it. Press "Share the card": you can send or copy it there.') } finally { clearTimeout(timer) }
})
const share = async () => { try { await navigator.share({ files: [file], text: $('line').value }) } catch (e) { if (e.name !== 'AbortError') say($('says'), 'It was not shared. Save it, and send it from there.') } }
$('share').addEventListener('click', share)
$('card').addEventListener('click', () => { if (file && !$('share').hidden) share() })          // on a phone a press on the picture does what the button does
/** The card as the friend reads it, in a new tab: the encrypted message goes there as a note of the tab, as from /open/, and never in an address. */
$('try').addEventListener('click', () => {
    const pic = document.createElement('canvas'), img = $('card'); pic.width = 720; pic.height = 900; pic.getContext('2d').drawImage(img, 0, 0, 720, 900)
    if (!leaveNote(made.block, 'picture', small(pic))) return say($('says'), 'Your browser keeps no notes for us. Save the card, and open it at send.sgit.ai/open/.')
    if (window.open('/secret/', '_blank')) takeNote()          // the new tab has a copy of its own, and this one keeps nothing
    else location.href = '/secret/'
})
$('copy-line').addEventListener('click', () => copy($('line').value, $('says'), $('line'), 'The line is copied.'))
leaving(() => { live.clear(); file = made = null; $('text').value = '' }, begin)
begin()
