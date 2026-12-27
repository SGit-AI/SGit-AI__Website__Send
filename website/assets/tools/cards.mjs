/* cards.mjs: /tools/cards/, the card creator (Issues__Send #525). A picture for any occasion, and its drawing is a message that opens on /open/. The key is inside the picture.
 * From a first version by cl-1.send.crm@dinis, and an idea of Dinis Cruz. Made in the browser; nothing is sent or kept. */
import { $, say, saveAs, leaving, copy } from './common.mjs'
import { keepCard } from '../secret/live.mjs'
import { DRAWINGS } from '../secret/drawn/index.mjs'
import { KINDS } from '../secret/kinds/index.mjs'
import { CARD } from '../secret/templates.mjs'
import { toText } from '../secret/api.mjs'
import { CARDS } from '../lang/cards.mjs'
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
const line = title => `${title.replace(/[^.!?]$/, '$&.')} There is a message inside this picture. Save it, and open it here: https://send.sgit.ai/open/`
/** The languages that a card can have (#554). Each one but English comes when it is chosen: its occasions, its line, and the words on the picture (website/lang/<language>/card.json). */
const LANGUAGES = [['English', async () => ({ EVENTS, TITLE: CARD.title, line })], ...CARDS.map(([code, name]) => [name, async () => (await import('./card-lang.mjs')).cardsIn(code, EVENTS)])]
const PATIENCE = 4000          // some browsers on a phone never answer when a page asks them to copy a picture
const canCopy = !!(window.ClipboardItem && navigator.clipboard?.write)
const MOST = 1400, NAME = 'a-card-for-you.png', kind = KINDS.find(k => k.shape === 'drawn')
const SAYS = { ready: 'Your card is ready.', making: 'Making the card', example: 'Write a message, and the card is made.', long: 'This message is too long for a card. Make it shorter.', error: 'The card could not be made. Load the page again.' }
const chosen = name => Number(document.querySelector(`input[name=${name}]:checked`).value)
let file = null, made = null, given = { title: '', text: '', line: '' }, words = { EVENTS, TITLE: CARD.title, line }, sealed = null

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
const make = soon => { const title = $('title').value.trim() || words.TITLE; live.set({ text: $('text').value, words: null, days: 0, template: { ...CARD, title }, kind, artwork: { drawing: chosen('drawing'), mood: chosen('mood'), address: false }, as: words.card?.(title, bytes => { sealed = bytes }) }, { soon }) }
const moods = (on = 0) => choices('moods', 'mood', DRAWINGS[chosen('drawing')].moods.map((m, i) => [i, m.name]), on)

/** What came from an occasion is replaced by the next one, or by the same one in another language. What the person wrote never is. */
function replaced(title, text) {
    const now = { title, text, line: words.line(title) }
    for (const id of ['title', 'text', 'line']) if ($(id).value === given[id]) $(id).value = now[id]
    given = now
}
function occasion() {
    const [, title, drawing, mood, text] = words.EVENTS[chosen('event')]; $('title').value = given.title; replaced(title, text)
    choices('drawings', 'drawing', DRAWINGS.map((d, i) => [i, d.name]), DRAWINGS.findIndex(d => d.id === drawing)); moods(mood)
}
const events = (on = 0) => choices('events', 'event', words.EVENTS.map(([name], i) => [i, name]), on)
/** The drawing and the colours stay as they are. */
async function language(i) {
    try { words = await LANGUAGES[i][1]() } catch { $('languages').querySelector('input').checked = true; words = await LANGUAGES[0][1](); say($('says'), 'That language did not load. Load the page again.') }
    const on = chosen('event'); events(on); replaced(words.EVENTS[on][1], words.EVENTS[on][4]); make(true)
}
function begin() {
    const mine = Math.max(0, 1 + CARDS.findIndex(([code]) => code === navigator.language.slice(0, 2)))
    given = { title: '', text: '', line: '' }; words = { EVENTS, TITLE: CARD.title, line }; for (const id of ['title', 'text', 'line']) $(id).value = ''
    choices('languages', 'language', LANGUAGES.map(([name], i) => [i, name]), mine); events(); occasion(); if (mine) language(mine); else make(true)
}

$('languages').addEventListener('change', () => language(chosen('language')))
$('events').addEventListener('change', () => { occasion(); make(true) })
$('drawings').addEventListener('change', () => { moods(); make(true) })
$('moods').addEventListener('change', () => make(true))
for (const id of ['title', 'text']) $(id).addEventListener('input', () => make(false))
$('save').addEventListener('click', async () => { saveAs(new Uint8Array(await file.arrayBuffer()), file.name, 'image/png'); say($('says'), 'Saved. Send it in any chat, with the line below.') })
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
    if (!leaveNote(made.block || toText(sealed), 'picture', small(pic))) return say($('says'), 'Your browser keeps no notes for us. Save the card, and open it at send.sgit.ai/open/.')
    if (window.open('/secret/', '_blank')) takeNote()          // the new tab has a copy of its own, and this one keeps nothing
    else location.href = '/secret/'
})
$('copy-line').addEventListener('click', () => copy($('line').value, $('says'), $('line'), 'The line is copied.'))
leaving(() => { live.clear(); file = made = sealed = null; $('text').value = '' }, begin)
begin()
