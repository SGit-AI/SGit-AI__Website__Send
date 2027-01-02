/* tools/cards.mjs, with its comments: website/assets/tools/cards.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { $, say, saveAs, leaving, copy } from './common.mjs'
import { keepCard, size } from '../secret/live.mjs'
import { DRAWINGS } from '../secret/drawn/index.mjs'
import { holds } from '../secret/drawn/engine.mjs'
import { KINDS } from '../secret/kinds/index.mjs'
import { CARD } from '../secret/templates.mjs'
import { messageDrawing, cardAlt } from '../secret/message-card.mjs'
import { toText } from '../secret/api.mjs'
import { CARDS } from '../lang/cards.mjs'
import { leaveNote, dropNote, small } from '../secret/pass-on.mjs'
import { asked, around, answering, answers, along, stale, BACK } from './card-back.mjs'
import { ownKey } from './card-own-key.mjs'
import { packAnswer, CARD_ANSWER } from '../secret/card-key.mjs'

export const EVENTS = [
    ['New Year', 'Happy New Year!', 'liftoff', 0, 'May the new year be kind to you.', '{year}'],
    ['Birthday', 'Happy Birthday!', 'balloon', 0, 'Have a wonderful day, and a slice of cake for me.', 'BIRTHDAY'],
    ['Congratulations', 'Congratulations!', 'blossom', 0, 'You did it! I am very happy for you.', 'BRAVO'],
    ['Thank you', 'Thank you!', 'monarch', 0, 'Thank you. It meant a lot to me.', 'THANKS'],
    ['Good luck', 'Good luck!', 'alpine', 0, 'You are ready for this. I am thinking of you.', 'GOOD LUCK'],
    ['My own words', CARD.title, 'saturn', 0, '', 'HELLO'],
]
const line = title => `${title.replace(/[^.!?]$/, '$&.')} There is a message inside this picture. Save it, and open it here: https://send.sgit.ai/open/`
const back = asked(), three = !!back && !back.all, HERE = three ? BACK : EVENTS
let to = await answering(back)
const LANGUAGES = [['English', async () => ({ EVENTS: HERE, TITLE: CARD.title, line })], ...CARDS.map(([code, name]) => [name, async () => (await import('./card-lang.mjs')).cardsIn(code, HERE, three)])]
const PATIENCE = 4000
const canCopy = !!(window.ClipboardItem && navigator.clipboard?.write)
const MOST = 1400, WITH_KEY = 800, NAME = 'a-card-for-you.png', kind = KINDS.find(k => k.shape === 'drawn')
const MODES = ['In the drawing', 'In one large word', 'In large words, with no drawing'], YEAR = String(new Date(Date.now() + 183 * 86400000).getFullYear())
const WHERE = ['Your message is hidden in the drawing. Your friend reads it when they open the picture.', 'Your message is hidden in the large words. Your friend reads it when they open the picture.']
const NOTES = ['', 'At most 12 letters: a name, a year, a greeting. Everybody who sees the picture can read it.', 'Up to three short lines, of at most 12 letters each. Everybody who sees the picture can read them.']
const NOT = { ELONG: 'At most 12 letters in a line, please.', EFINE: 'This word has too many small details for a card. Take fewer letters, or another drawing.', ESMALL: 'These letters are too small to hold a message. Take fewer of them.', ELOAD: 'The part of this page that draws words did not load. Load the page again.' }
const SAYS = { ready: 'Your card is ready.', making: 'Making the card', example: 'Write a message, and the card is made.', long: 'This message is too long for a card. Make it shorter.', error: 'The card could not be made. Load the page again.' }
const step = name => document.dispatchEvent(new CustomEvent('send-job', { detail: ['make-a-card', name] }))
const chosen = name => Number(document.querySelector(`input[name=${name}]:checked`).value)
const seen = Object.assign(document.createElement('div'), { id: 'card-seen' }), seenCard = Object.assign(document.createElement('canvas'), { width: 144, height: 180 }), seenSays = document.createElement('p')
seen.ariaHidden = 'true'; seen.append(seenCard, seenSays)
async function showSeen(card) {
    if (!card) return
    try {
        const picture = await createImageBitmap(card.file, { resizeWidth: 144, resizeHeight: 180, resizeQuality: 'high' })
        if (made === card) seenCard.getContext('2d').drawImage(picture, 0, 0, 144, 180)
        picture.close()
    } catch { seenCard.hidden = true }
}
let own = null, told = '', file = null, made = null, maker = null, given = { title: '', text: '', line: '', word: '' }, words = { EVENTS: HERE, TITLE: CARD.title, line }, sealed = null

function choices(box, name, rows, on = 0) {
    $(box).lastElementChild.replaceChildren(...rows.map(([value, text], i) => {
        const label = document.createElement('label'), words = Object.assign(document.createElement('span'), { textContent: text }), input = Object.assign(document.createElement('input'), { type: 'radio', name, value, checked: i === on, autocomplete: 'off' })
        label.append(input, words); return label
    }))
}
const invitation = $('invitation-example'), options = invitation ? $('invitation-options') : $('card-options')
const editWords = Object.assign(document.createElement('button'), {
    id: 'edit-words', type: 'button', className: 'btn', textContent: 'Edit words', hidden: true
})
function notice(state, card) {
    if (editWords) {
        const limit = state === 'error' && card?.code === 'ELONG'
        editWords.hidden = !limit
        if (limit) {
            $('word').setAttribute('aria-invalid', 'true')
            return chosen('mode') === 1
                ? 'In “The words that carry your message”, use one line of up to 12 letters.'
                : 'In “The words that carry your message”, use up to three lines with at most 12 letters each.'
        }
        $('word').removeAttribute('aria-invalid')
    }
    if (state === 'example' && (to?.problem || own?.waits())) return to?.problem ?? 'Your key is not in the card yet. See under the box.'
    if (state !== 'error') return SAYS[state] ?? ''
    if (card?.over) return chosen('mode') === 1
        ? `This message is about ${card.over} letters too long for this card. Make it shorter, or take a shorter word.`
        : `This message is about ${card.over} letters too long for this card. Make it shorter.`
    return NOT[card?.code] || SAYS.error
}
const live = keepCard({ image: $('card'), limit: MOST, name: NAME, pause: 900, gap: 1000, still: true, taken: () => own?.handed(), changed(state, card) {
    made = state === 'ready' ? card : null; file = made?.file ?? null
    for (const id of ['copy', 'save', 'share', 'try']) $(id).disabled = !file
    if (file) $('share').hidden = !navigator.canShare?.({ files: [file] })
    $('card').classList.toggle('c-press', !!file && !$('share').hidden)
    $('save').classList.toggle('secondary', !$('share').hidden)
    const now = notice(state, card)
    seen.dataset.ready = !!made; seenSays.textContent = now; showSeen(made)
    if (now !== told || state !== 'making') say($('says'), now); told = now
} })
function lines(mode) { const all = text => text.toUpperCase().normalize('NFC').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean), own = all($('word').value), l = own.length ? own : all(given.word); return mode === 1 ? [l.join(' ')] : l }
function inWords(as, mode, { drawing, mood }) {
    const text = lines(mode), d = DRAWINGS[drawing]; let art = null
    const has = what => ({ ...what, artwork: { drawing: art ??= maker.wordDrawing({ lines: text, drawing: mode === 1 ? d : null, colours: d.moods[mood], says: words.HOW?.[mode - 1] }), mood: 0 } })
    return { ...as, id: `${as.id} ${mode} ${text.join('\n')}`, alt: what => as.alt(has(what)), *drawing(canvas, what) {
        const all = has(what), over = what.bytes.length - holds(art); if (over > 0) throw Object.assign(new Error('Too long for these words.'), { code: 'ESIZE', over }); yield
        return yield* as.drawing(canvas, all)
    } }
}
function holding(text) {
    if (!text.trim() || to?.problem || own?.waits()) return { text: '', id: CARD.id }
    const mine = own?.on() ? own.wrap(text) : { template: CARD.id, text }, all = to ? packAnswer({ number: to.number, ...mine }) : mine.text
    return { text: all, id: to ? CARD_ANSWER : mine.template, limit: size(all) - size(text) + (to && own?.on() ? WITH_KEY : MOST) }
}
const forOne = (title, took) => ({ id: `${title} ${to.read.fingerprint}`, name: NAME, mark: sealed => { took(sealed); return sealed }, drawing: (canvas, all) => messageDrawing(canvas, { ...all, title, alarm: false, theirs: true }), alt: all => cardAlt({ ...all, title, alarm: false, theirs: true }) })
const cardTitle = () => $('title').value.trim() || words.TITLE
function make(soon) {
    const title = cardTitle(), mode = chosen('mode'), took = bytes => { sealed = bytes }, artwork = { drawing: chosen('drawing'), mood: chosen('mood'), address: false }
    const held = holding($('text').value), person = to?.person, answer = held.id === CARD_ANSWER
    let as = words.card?.(title, took, answer && person) ?? (answer ? forOne(title, took) : undefined); if (mode) as = inWords(as ?? { id: title, name: NAME, mark: sealed => { took(sealed); return sealed }, drawing: messageDrawing, alt: cardAlt }, mode, artwork)
    live.set({ text: held.text, limit: held.limit, words: null, days: 0, template: { ...CARD, id: held.id, title }, kind, artwork, as, ...answer && { person } }, { soon })
}
async function mode() {
    const m = chosen('mode'); $('word-box').hidden = !m; $('drawings').hidden = m === 2; $('word').rows = m === 2 ? 3 : 1; $('word-note').textContent = NOTES[m]; where(m)
    if (m && !maker) try { maker = await import('../secret/drawn/words.mjs') } catch { $('modes').querySelector('input').checked = true; mode(); say($('says'), NOT.ELOAD); return }
    make(true)
}
const where = m => { if (!invitation) $('where').textContent = WHERE[m && 1] }
const moods = (on = 0) => choices('moods', 'mood', DRAWINGS[chosen('drawing')].moods.map((m, i) => [i, m.name]), on)

function replaced([, title, , , text, word]) {
    const sample = $('invitation-example')
    if (sample && !text) {
        title = sample.querySelector('b').textContent
        text = sample.querySelector('span').textContent
    }
    const now = { title, text, word: word.replace('{year}', YEAR) }
    for (const id of ['title', 'text', 'word']) if ($(id).value === given[id]) $(id).value = now[id]
    if (given.title === null) now.title = null
    now.line = words.line(sample ? cardTitle() : title)
    if ($('line').value === given.line) $('line').value = now.line
    else if (sample) now.line = null
    given = now
}
function occasion() {
    const now = words.EVENTS[chosen('event')], [, , drawing, mood] = now; replaced(now)
    choices('drawings', 'drawing', DRAWINGS.map((d, i) => [i, d.name]), DRAWINGS.findIndex(d => d.id === drawing)); moods(mood)
}
const events = (on = 0) => choices('events', 'event', words.EVENTS.map(([name], i) => [i, name]), on)
async function language(i) {
    try { words = await LANGUAGES[i][1]() } catch { $('languages').querySelector('input').checked = true; words = await LANGUAGES[0][1](); say($('says'), 'That language did not load. Load the page again.') }
    const on = chosen('event'); events(on); replaced(words.EVENTS[on]); make(true)
}
function begin() {
    const mine = Math.max(0, 1 + CARDS.findIndex(([code]) => code === (/^(?!en)\w\w/.exec(document.documentElement.lang)?.[0] ?? navigator.language.slice(0, 2))))
    given = { title: '', text: '', line: '', word: '' }; words = { EVENTS: HERE, TITLE: CARD.title, line }; for (const id of ['title', 'text', 'line', 'word']) $(id).value = ''; choices('modes', 'mode', MODES.map((name, i) => [i, name])); $('word-box').hidden = true; $('drawings').hidden = false; where(0)
    choices('languages', 'language', LANGUAGES.map(([name], i) => [i, name]), mine)
    events($('invitation-example') ? EVENTS.findIndex(e => e[0] === 'My own words') : 0)
    occasion()
    if (mine) language(mine); else make(true)
}

options.querySelector('summary').after(seen)
if (!invitation) own = ownKey($('line').closest('.c-line'), () => make(true))
editWords.setAttribute('aria-controls', 'word')
editWords.setAttribute('aria-describedby', 'says')
editWords.addEventListener('click', () => {
    options.open = true
    $('word').focus()
})
$('save').parentElement.prepend(editWords)
if (invitation) {
    const all = $('card-options').parentElement, of = name => all.querySelector(`.${name}`), form = document.createElement('div'), card = of('c-card')
    options.append(...['languages', 'events', 'modes', 'word-box', 'drawings', 'moods'].map(id => $(id)))
    $('text').rows = 5; $('text').setAttribute('aria-describedby', 'text-note'); $('where').remove(); $('card-options').before(of('c-title-box')); $('card-options').remove()
    all.className = 'c-two'; form.className = 't-card'; card.classList.add('t-card'); all.prepend(form)
    form.append(of('c-title-box'), of('c-text-box'), options); card.append($('says'), $('save').parentElement, ...of('c-line').children, of('c-try')); of('c-do').remove(); of('c-line').remove()
    if (canCopy) {
        const hint = Object.assign(document.createElement('p'), {
            id: 'paste-first', className: 't-note',
            textContent: 'If you copied the picture, paste it into the chat before you copy this line.'
        })
        $('line').after(hint)
        $('copy-line').setAttribute('aria-describedby', hint.id)
    }
    options.hidden = false
}
$('languages').addEventListener('change', () => language(chosen('language')))
$('events').addEventListener('change', () => { occasion(); make(true) })
$('drawings').addEventListener('change', () => { moods(); make(true) })
$('moods').addEventListener('change', () => make(true))
$('modes').addEventListener('change', mode)
for (const id of ['title', 'text', 'word']) $(id).addEventListener('input', () => { step('write'); make(false) })
if ($('invitation-example')) $('title').addEventListener('input', () => {
    given.title = null
    if ($('line').value === given.line) {
        given.line = words.line(cardTitle())
        $('line').value = given.line
    }
})
$('save').addEventListener('click', async () => { own?.handed(); saveAs(new Uint8Array(await file.arrayBuffer()), file.name, 'image/png'); say($('says'), 'Saved. Send it in any chat, with the line below.'); step('hand-over') })
$('copy').hidden = !canCopy
$('copy').addEventListener('click', async () => {
    own?.handed(); const button = $('copy'), label = 'Copy the picture', word = (text, then) => { button.textContent = text; if (then) setTimeout(() => { button.textContent = label }, 2500) }; let timer
    word('Copying'); say($('says'), 'Copying the picture')
    try {
        await Promise.race([navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]), new Promise((_, no) => { timer = setTimeout(no, PATIENCE) })])
        word('Copied', true); step('hand-over'); say($('says'), 'Copied. Paste it in the chat.')
    } catch { word('Not copied', true); say($('says'), $('share').hidden ? 'Your browser did not copy it. Save it, and send it from there.' : 'Your browser did not copy it. Press "Share the card": you can send or copy it there.') } finally { clearTimeout(timer) }
})
const share = async () => { own?.handed(); menu?.going(); try { await navigator.share({ files: [file], text: $('line').value }); step('hand-over'); menu ? menu.came(true) : say($('says'), to ? 'Shared. We do not see it, and we do not know when it is opened.' : 'Shared. They open it at send.sgit.ai/open/') } catch (e) { menu?.came(false); if (e.name !== 'AbortError') say($('says'), 'It was not shared. Save it, and send it from there.') } }
const menu = three ? around(share) : null
const become = now => { to = now; if (to) answers(to, become); make(true) }
if (to) answers(to, become)
along()
$('share').addEventListener('click', share)
let draggingCard = false
$('card').addEventListener('dragstart', e => { draggingCard = !!file && !e.defaultPrevented })
$('card').addEventListener('dragend', e => {
    const ready = draggingCard
    draggingCard = false
    if (ready && ['copy', 'move', 'link'].includes(e.dataTransfer?.dropEffect)) { own?.handed(); step('hand-over') }
})
$('card').addEventListener('click', () => { if (file && !$('share').hidden) share() })
$('try').addEventListener('click', () => {
    const pic = document.createElement('canvas'), img = $('card'); pic.width = 720; pic.height = 900; pic.getContext('2d').drawImage(img, 0, 0, 720, 900)
    if (!leaveNote(made.block || toText(sealed), 'picture', small(pic))) return say($('says'), 'Your browser keeps no notes for us. Save the card, and open it at send.sgit.ai/open/.')
    if (window.open('/secret/', '_blank')) dropNote()
    else location.href = '/secret/'
})
$('copy-line').addEventListener('click', () => copy($('line').value, $('says'), $('line'), 'The line is copied.'))
addEventListener('pageshow', e => { if (e.persisted && !to?.held && stale()) location.reload() })
leaving(() => { own?.off(); live.clear(); seenCard.width = 144; file = made = sealed = null; $('text').value = $('word').value = '' }, begin)
begin()
