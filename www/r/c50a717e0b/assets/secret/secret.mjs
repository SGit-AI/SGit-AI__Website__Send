/* secret/secret.mjs, with its comments: website/assets/secret/secret.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { open, inspect, tidy, fromText, toText, randomWords, findSecret } from './api.mjs'
import { TEMPLATES, CARD, OPEN_LETTER, SAYS as SAYS_TEMPLATE, shownAs } from './templates.mjs'
import { KINDS, readPicture, getSoon } from './kinds/index.mjs'
import { loadPicture } from './picture.mjs'
import { keepCard, makePair, problem as why, size, LIMIT, PAGE, NAMES } from './live.mjs'
import { mountPicker } from './drawn/pick.mjs'
import { whatIs, untilWords } from './carry.mjs'
import { takeNote, leaveNote, small, FROM, AGAIN } from './pass-on.mjs'
import { given, filesIn, fromData, mayHold, easy, onlyAddress, ADDRESS_SAYS } from './given.mjs'

const WORD_COUNT = 6
const AWAY = 10 * 60000
const MAKER = ['make', 'send', 'say', 'pair', 'done']
const SCREENS = ['open', 'make', 'send', 'say', 'pair', 'done', 'ask', 'read', 'ended', 'unknown', 'person', 'paste']
const $ = id => document.getElementById(id)
const box = document.querySelector('.sealed'), job = box.dataset
const doors = $('doors'), HOME = '/secret/', SHARE = '/secret/share/'
const show = (el, on) => { el.hidden = !on }
const say = (id, text) => { $(id).textContent = text; if ($(id).classList.contains('msg')) show($(id), !!text) }

let mine = {}
let held = {}
let now = null
let left = 0, timer
let round = 0

function randomBelow(n) {
    const top = Math.floor(65536 / n) * n, two = new Uint16Array(1)
    do crypto.getRandomValues(two); while (two[0] >= top)
    return two[0] % n
}
function when(date) {
    const f = o => new Intl.DateTimeFormat('en-GB', o).format(date)
    const year = date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }
    return `${f({ weekday: 'long' })} ${f({ day: 'numeric', month: 'long', ...year })}, ${f({ hour: '2-digit', minute: '2-digit' })}`
}
const find = input => fromText(findSecret(input))
const plain = typed => tidy(typed.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' '))
const warn = e => { e.preventDefault(); e.returnValue = '' }
async function copy(text, status, done, field) {
    try { await navigator.clipboard.writeText(text); say(status, done); return true }
    catch { getSelection().selectAllChildren(field); if (field.select) { field.focus(); field.select() } say(status, matchMedia('(pointer: coarse)').matches ? 'Not copied. Hold the marked text, and choose Copy.' : `Not copied. Press ${/Mac/.test(navigator.platform) ? 'Cmd' : 'Ctrl'} + C now.`) }
}

const place = name => !doors ? location.pathname : MAKER.includes(name) ? SHARE : HOME
function display(name, { focus = true } = {}) {
    leaveStep(); now = name; round++
    for (const s of SCREENS) show($(s), s === name)
    box.dataset.step = name
    if (doors) { box.querySelector('.h-stage').toggleAttribute('data-costs-after', !MAKER.includes(name)); dispatchEvent(new Event('costs-place')) }
    say('notice', ''); show($('unsure'), ['open', 'ask'].includes(name)); showGiven()
    if (doors) {
        show(doors, ['open', 'make', 'paste'].includes(name))
        for (const a of doors.children) if (!a.lang && a.pathname === place(name)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current')
    }
    if (MAKER.includes(name)) { left = 0; clearTimeout(timer) } else away()
    enterStep()
    const title = $(name).querySelector('h1, h2')
    if (focus || !job.first) document.title = `${title.textContent}, send.sgit.ai`
    if (focus) { toTop(); (name === 'ask' && held.opens === 'passphrase' ? $('phrase') : title).focus({ preventScroll: true }) }
}
function go(name, options = {}) {
    const step = history.state?.step, to = [{ step: name }, '', place(name)]
    if (!step || step === name || options.instead) history.replaceState(...to); else history.pushState(...to)
    display(name, options)
}
function shown(step, options) {
    delete held.text; reading = false
    if (MAKER.includes(step)) {
        const has = { make: 'text' in mine, send: mine.made, say: mine.made?.words, pair: mine.pair, done: mine.kept }[step]
        if (has) display(step, options); else if ('text' in mine) display('make', options); else start({ ...options, instead: true })
    } else if (['ask', 'read'].includes(step) && held.sealed) { if (held.opens === 'open') openNow({ ...options, instead: true }); else display('ask', options) }
    else if (step === 'paste') { drawPaste(false); display('paste', options) }
    else { show($('open-who'), true); display('open', options) }
}
let then = null
const back = f => { then = f; history.back() }
const toTop = () => job.first ? box.scrollIntoView() : scrollTo(0, 0)
function enterStep() {
    if (now === 'make') { $('secret').value = mine.text ?? ''; $('words').value = mine.typed ?? ''; drawCount(); drawWords(); drawWays(); drawNow(); drawCard(live.state()) }
    if (now === 'say') { say('say-words', mine.made.words); say('say-status', mine.took) }
    if (now === 'send') { const shared = mine.took === SHARED; say('send-title', forFriend(shared ? 'Picture shared' : 'Now send it to them')); say('took', shared ? '' : mine.took); show($('send-arrived'), shared) }
    for (const id of ['say-tell', 'send-tell']) { say(id, mine.tell || ''); show($(id), !!mine.tell) }
    if (now === 'done') say('done-kept', mine.kept)
    if (now === 'pair') drawPair()
    if (now === 'ask') drawAsk()
}
function leaveStep() {
    if (now === 'make') { mine.text = $('secret').value; mine.typed = $('words').value }
    for (const id of ['secret', 'words', 'block', 'phrase', 'pasted', 'file']) $(id).value = ''
    for (const id of ['say-words', 'say-status', 'pair-status', 'took', 'read-text', 'read-label', 'steps', 'open-error', 'open-status', 'send-status', 'message-status', 'block-status', 'read-status']) $(id).replaceChildren()
    for (const id of ['secret-error', 'words-error', 'words-note', 'make-error', 'ask-error', 'paste-error']) say(id, '')
    for (const id of ['secret', 'words', 'phrase', 'pasted']) $(id).removeAttribute('aria-invalid')
    $('block-box').open = $('message-box').open = false
    busy($('ask-button'), false); dropVaultKey()
}
function clearMine() {
    leaveStep(); live.clear(); dropPair(); mine = {}; round++; left = 0; clearTimeout(timer); removeEventListener('beforeunload', warn)
    $('message').value = ''; for (const id of ['done-kept', 'send-until']) $(id).replaceChildren()
}
let reading = false
function showGiven() {
    const on = $('given').width > 0 && (['ask', 'read', 'ended', 'unknown', 'person'].includes(now) || now === 'open' && reading) && !(now === 'read' && held.shown === false)
    show($('given'), on); if (on) box.dataset.given = 'yes'; else delete box.dataset.given
}
function clearReceived({ keep = false } = {}) {
    held = {}; round++
    if (!keep) { reading = false; $('given').width = $('given').height = 0; showGiven() }
    for (const id of ['read-text', 'read-label', 'steps', 'open-error', 'ask-until', 'read-until', 'read-open', 'paste-damaged']) $(id).replaceChildren()
    for (const id of ['phrase', 'pasted', 'file']) $(id).value = ''
    for (const id of ['read-steps', 'read-next', 'paste-damaged']) show($(id), false)
    busy($('ask-button'), false); dropVaultKey()
}
const clear = () => { clearMine(); clearReceived() }
function away() {
    if (left || !('text' in mine)) return
    left = Date.now(); clearTimeout(timer); timer = setTimeout(clearMine, AWAY)
}
const tooLong = () => left > 0 && Math.abs(Date.now() - left) >= AWAY
function wrong(field, message, text) { say(message, text); $(field).setAttribute('aria-invalid', 'true'); $(field).focus() }
function right(field, message) { say(message, ''); $(field).removeAttribute('aria-invalid') }
function busy(button, on, text) {
    if (on) { button.dataset.was = button.textContent; button.textContent = text }
    else if (button.dataset.was) { button.textContent = button.dataset.was; delete button.dataset.was }
    button.disabled = on
}

const template = () => TEMPLATES[Number(document.querySelector('input[name=template]:checked').value)]

TEMPLATES.forEach((t, i) => {
    const label = document.createElement('label'), input = document.createElement('input')
    Object.assign(input, { type: 'radio', name: 'template', value: String(i), checked: i === 0, autocomplete: 'off' })
    label.append(input, ` ${t.name}`)
    $('templates').append(label)
})
const kindNow = () => KINDS.find(k => k.id === document.querySelector('input[name=kind]:checked').value)
KINDS.forEach((k, i) => {
    const label = document.createElement('label'), input = document.createElement('input')
    Object.assign(input, { type: 'radio', name: 'kind', value: k.id, checked: i === 0, autocomplete: 'off' })
    label.append(input, ` ${k.name}`)
    $('kinds').append(label)
})
const artwork = mountPicker($('art-picker'), undefined, { swatches: true, addressIn: $('with-address') })
const FORM = () => ({ text: $('secret').value, words: $('lock').checked ? $('words').value : null, weak: tidy($('words').value) !== mine.suggested && easy(tidy($('words').value)), days: Number(document.querySelector('input[name=days]:checked').value), template: template(), kind: kindNow(), artwork: artwork() })
const forFriend = text => text.split('\n').map(x => globalThis.sgWords?.(x) ?? x).join('\n')
const live = keepCard({ image: $('card'), pause: 900, gap: 1000, still: true, changed: drawCard, taken: (card, how) => how === 'drag' ? took(card, 'You dragged the picture out of this page.') : hold(card) })
const feed = soon => { if (now === 'make') live.set(FORM(), { soon }) }
const SAYS = { example: 'An example, until you type', making: 'Making it', ready: 'Ready. This is your message.', long: 'Too long, so there is no picture', words: 'The passphrase is empty', easy: 'The passphrase is too easy', error: 'There is no picture' }
function drawCard(state, more) {
    if (now !== 'make' || !SAYS[state]) return
    const card = live.now()
    say('card-says', SAYS[state === 'making' && more === 'example' ? more : state]); say('make-error', state === 'error' ? failure(more) : '')
    $('message').value = !card ? '' : forFriend(card.words
        ? `I sent you a secret as a picture. Save the picture, then open it here: ${PAGE}\nIt asks for a passphrase. I will tell you that another way.`
        : `I sent you a secret as a picture. Save the picture, then open it here: ${PAGE}\nPlease do not pass the picture on.`)
    say('send-until', card ? `Our page opens this picture until ${untilWords(card.endsAt, when)}.` : '')
    $('block').value = $('block-box').open && card?.block || ''
    show($('to-say'), !!mine.made?.words)
}
const failure = e => e?.code === 'ECHECK' ? 'Your browser changes pictures, so this one would not open. Nothing was made. Try another browser, or switch off its protection against fingerprinting for this page.' : 'It did not work in this browser. Nothing was made.'
function drawKind() { const drawn = kindNow().shape === 'drawn'; show($('art-picker'), drawn); show($('with-address'), drawn); drawNow() }
function drawNow() {
    const kind = kindNow()
    say('choices-now', [template().name, document.querySelector('input[name=days]:checked').parentElement.textContent.trim(), ...kind.shape === 'drawn' ? [] : [NAMES[kind.id] ?? kind.name]].join(', '))
    drawLock(); feed(true)
}
function drawTemplate() {
    say('secret-label', !template().id && job.field || template().field); say('template-hint', template().hint); show($('template-hint'), !!template().hint)
}
function drawCount() {
    const n = size($('secret').value)
    show($('limit'), n > LIMIT * .75 || n !== $('secret').value.length)
    say('count', `${n} of ${LIMIT} bytes${n > LIMIT ? `: ${n - LIMIT} too many` : ''}`)
    if (n <= LIMIT) right('secret', 'secret-error')
}
const WHOLE = 'The picture is the whole secret, and it stays in chats, photo libraries and their backups.'
function drawLock() {
    const on = $('lock').checked
    say('lock-state', on ? 'ON' : 'OFF'); show($('lock-on'), on)
    $('lock-off').replaceChildren(); show($('lock-off'), !on)
    if (!on) $('lock-off').textContent = 'Anyone who gets this picture, or a backup of it, can read it. So can the chat or e-mail service, unless it is end-to-end encrypted. Send it only to the right person.'
    say('until', `Our page opens it until ${untilWords(new Date(Date.now() + Number(document.querySelector('input[name=days]:checked').value) * 864e5), when)}. Other tools can read it after that too.`)
}
function drawWords() {
    const own = tidy($('words').value)
    right('words', 'words-error')
    say('words-label', own === mine.suggested ? 'Suggested passphrase' : 'Your own passphrase')
    say('words-note', !own || own === mine.suggested ? '' : !easy(own) ? 'Words that a person chooses are easier to guess than random ones.'
        : 'This is too easy to guess. Someone with the picture can let a program try millions. Use the suggested words.')
    say('words-help', mine.made?.words && own === mine.made.words ? 'The same words as for the picture that you just made. They open both.' : 'They need these words to open it. They do not open an earlier picture.')
}
function suggest() {
    mine.suggested = randomWords(WORD_COUNT).join(' ')
    $('words').value = mine.suggested; drawWords()
}
function start(options) {
    clear()
    for (const input of document.querySelectorAll('input[name=template]')) input.checked = input.value === '0'
    for (const input of document.querySelectorAll('input[name=days]')) input.checked = input.value === '7'
    for (const input of document.querySelectorAll('input[name=kind]')) input.checked = input.value === KINDS[0].id
    $('more-choices').open = false; $('lock').checked = false
    now = null; mine = { text: '', suggested: randomWords(WORD_COUNT).join(' ') }; mine.typed = mine.suggested
    drawKind(); drawTemplate(); drawLock(); go('make', options)
}

function drawWays() {
    const can = navigator.clipboard?.write && window.ClipboardItem, share = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [new File([], 'send-picture.png', { type: 'image/png' })] })
    show($('copy-picture'), !!can); show($('share-picture'), share)
    $('copy-picture').classList.toggle('second', share); $('save-picture').classList.toggle('second', !!can || share)
}
function wanted() {
    const form = FORM(), over = size(form.text) - LIMIT, no = why(form); live.set(form, { soon: true })
    if (no === 'example') return wrong('secret', 'secret-error', 'Type a secret first, or use a made-up one.'), null
    if (no === 'long') return wrong('secret', 'secret-error', `This is ${over} ${over === 1 ? 'byte' : 'bytes'} too long. Make it shorter until the count is ${LIMIT} or less, or share it in parts. Nothing was made.`), null
    if (no === 'words') return wrong('words', 'words-error', 'Type a passphrase, or switch it off.'), null
    if (no === 'easy') return wrong('words', 'words-error', 'This is too easy to guess. Someone with the picture can let a program try millions. Use the suggested words.'), null
    say('send-status', live.now() ? '' : 'Making the picture. One moment.')
    const card = live.ready(); card.catch(() => {}); return card
}
function hold(card) {
    mine.made = { words: card.words }; show($('to-say'), !!card.words && now === 'make')
    if (card.words) addEventListener('beforeunload', warn); else removeEventListener('beforeunload', warn)
}
function took(card, line) { hold(card); mine.took = line; mine.tell = template().tell; if (now === 'make') go(card.words ? 'say' : 'send') }
const PASTE = 'Paste it in the chat.', SHARED = 'Picture shared.'
let asked = false
async function hand(what, line, no) {
    if (asked) return
    const card = wanted(); if (!card) return
    asked = true
    try { await what(card); took(await card, line) }
    catch (e) { say('send-status', e?.code === 'ECHECK' || live.state() === 'error' ? '' : no(e)) }
    finally { asked = false }
}
const copyPicture = () => hand(card => { const file = live.now()?.file ?? card.then(c => c.file); file.catch?.(() => {}); return navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]) }, `Picture copied. ${PASTE}`, () => 'Not copied. Save the picture, and send it from your chat.')
const sharePicture = () => hand(async card => { const { file } = live.now() ?? await card, both = { files: [file], text: $('message').value }; await navigator.share(navigator.canShare(both) ? both : { files: [file] }) }, SHARED,
    e => e.name === 'AbortError' ? 'Nothing was shared.' : e.name === 'NotAllowedError' && live.now() ? 'The picture is ready now. Press Share once more.' : 'Your browser did not let us share. Save the picture, and send it from your chat.')
const savePicture = () => hand(async card => {
    const { file } = live.now() ?? await card, url = URL.createObjectURL(file), a = document.createElement('a')
    a.href = url; a.download = file.name; a.click(); document.dispatchEvent(new CustomEvent('saved', { detail: { blob: file, name: file.name } })); setTimeout(() => URL.revokeObjectURL(url), 60000)
}, 'Picture saved. Send it in any chat.', () => 'Not saved.')
async function toPair() {
    if (asked) return
    const form = { ...FORM(), words: null }, no = why(form), over = size(form.text) - LIMIT
    if (no === 'example') return wrong('secret', 'secret-error', 'Type a secret first, or use a made-up one.')
    if (no === 'long') return wrong('secret', 'secret-error', `This is ${over} ${over === 1 ? 'byte' : 'bytes'} too long. Make it shorter until the count is ${LIMIT} or less. Nothing was made.`)
    dropPair(); const ours = mine; ours.text = $('secret').value; asked = true; go('pair')
    try {
        const made = await makePair(form, () => mine === ours && now === 'pair'); if (!made || mine !== ours) return
        ours.pair = { ...made, urls: { part: URL.createObjectURL(made.part.file), key: URL.createObjectURL(made.key.file) } }
        if (now === 'pair') drawPair()
    } catch (e) { if (mine === ours && now === 'pair') say('pair-status', e?.code === 'ECHECK' ? 'There are no pictures: this browser changes pictures, so they would not open. Try another browser.' : 'There are no pictures: something went wrong. Go back, and try once more.') }
    finally { asked = false }
}
function drawPair() {
    const p = mine.pair, can = !!(navigator.clipboard?.write && window.ClipboardItem)
    for (const half of ['part', 'key']) {
        const img = $(`pair-${half}`); if (p) img.src = p.urls[half]; else img.removeAttribute('src'); img.alt = p?.[half].alt ?? ''
        show($(`copy-${half}`), can); $(`save-${half}`).classList.toggle('second', can); for (const id of [`copy-${half}`, `save-${half}`]) $(id).disabled = !p
    }
    say('pair-status', p ? `Pair ${p.mark}: the same mark is on both pictures.` : 'Making the two pictures. One moment.')
}
function dropPair() {
    const p = mine.pair; if (!p) return
    for (const url of Object.values(p.urls)) URL.revokeObjectURL(url)
    for (const half of ['part', 'key']) { $(`pair-${half}`).removeAttribute('src'); $(`pair-${half}`).alt = '' }
    delete mine.pair
}
const HALF = { part: ['The data is copied. Paste it in one chat.', 'The data is saved. Send it one way.'], key: ['The key is copied. Send it another way than the data: a mail, or another app.', 'The key is saved. Send it another way than the data.'] }
async function copyHalf(half) {
    const file = mine.pair?.[half]?.file; if (!file) return
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]); say('pair-status', HALF[half][0]) }
    catch { say('pair-status', 'Not copied. Save the picture, and send it from your app.') }
}
function saveHalf(half) {
    const file = mine.pair?.[half]?.file; if (!file) return
    const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000)
    say('pair-status', HALF[half][1])
}
const copyBlock = () => hand(async card => { $('block').value = (live.now() ?? await card).block; if (!await copy($('block').value, 'block-status', '', $('block'))) throw 0 }, `Encrypted text copied. ${PASTE}`, () => '')

const UNKNOWN = {
    ESERVER: 'It has a limit on how often it opens, and this page cannot count. Nothing was opened.',
    ECONTENT: 'It holds something that this page cannot show.',
    EFILECARD: 'It holds the key of a file, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.',
    ECARD: 'It holds an access key for sending files, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.',
}
const PROBLEMS = {
    EANSWERS: ['This picture is for Messages.', 'Paste it there:'],
    EFILEPIC: ['This is a file in a picture. A file opens on the page Open what you got.', 'Give the same picture there:'],
    ENONE: ['There is no secret in this picture that we can find.', 'Look for the picture that says "send.sgit.ai", and choose that one. Is this the right one? Then ask the sender to send it again, as a file if the chat can do that.'],
    ESMALL: ['This picture is very small, so we could not read it.', 'Open it large in your chat, save it, and choose it here. If that does not help, ask the sender to send it again, as a file if the chat can do that.'],
    EFOREIGN: ['This picture has a QR code, but it is not one of ours.', 'Look for the picture that says "send.sgit.ai", and choose that one.'],
    EDAMAGED: ['There may be a code in this picture, but we could not read it.', 'A part may be missing, or the picture may be too small. Open the picture large in your chat, save it, and choose it here. If that does not help, ask the sender to send it again, as a file if the chat can do that.'],
    EPUBLIC: ['This is the picture of a public key, and not of a secret.', 'With it you can encrypt something for its owner. Give it to the page that sends, or keep it in your contacts.'],
    EPRIVATE: ['This is the picture of a PRIVATE key, and not of a secret.', 'We did not keep it. A private key is only for its owner, so show it to nobody. Only the keys of our test agents are public on purpose.'],
    ESWAP: ['This is a key card, and not a secret.', 'Go to the home page.'],
    ELETTER: ['This is a letter, and not a secret.', 'Go to the page Open on this site, and choose the picture there. It opens where your key is.'],
    EFILE: ['This picture opens a file, and not a secret to read.', 'Go to the page Open on this site, and choose the picture there.'],
    EACCESS: ['This is an access key for sending files, and not a secret to read.', 'Go to Settings on this site, and choose the picture there.'],
    ENEWER: ['This picture was made with a newer version of our page.', 'Load this page again, and choose the picture once more. If that does not help, ask the sender for a new one.'],
    ETWO: ['There are two different secrets in this picture.', 'Tap one of the pictures first, so that you see it alone, and take the screenshot then. If you are not sure which one is for you, ask the sender.'],
    EMORE: ['There may be more than one code in this picture.', 'Tap one of the pictures first, so that you see it alone, and take the screenshot then. If you are not sure which one is for you, ask the sender.'],
    ELOAD: ['A part of this page did not arrive, so we could not look for every kind of code in this picture.', 'Load the page again, and choose the picture once more.'],
    ESLOW: ['It took too long to look for a secret in this picture.', 'Take a screenshot of only the card that says "send.sgit.ai", and choose the screenshot.'],
    EBROKEN: ['This picture is not complete.', 'Save it from the chat again. If that does not help, ask the sender to send it again.'],
    EKIND: ['Our page cannot read this kind of picture.', 'Take a screenshot of it, and choose the screenshot. A PNG or a JPEG works.'],
    ENOTPICTURE: ['This file is not a picture.', 'Choose the picture that you got. It says "send.sgit.ai".'],
    ELARGE: ['This picture is too large for our page.', 'Take a screenshot of it, and choose the screenshot.'],
    EPAIR: ['These two pictures do not belong together.', 'Ask for both pictures again.'],
    EMANY: ['That was more than one picture.', 'We open one at a time. Choose the first one, and then come back for the next.'],
    EEMPTY: ['There was no picture in that.', 'Take a screenshot of the picture, or save it, and choose that here.'],
    EADDRESS: ADDRESS_SAYS.split(/(?=Take)/),
    EDENIED: ['Your browser did not let us paste.', 'Save the picture, and choose it here.'],
}
function problem(code) {
    clearReceived({ keep: true }); go('open')
    const [what, next] = PROBLEMS[code] ?? PROBLEMS.EBROKEN, a = document.createElement('p'), b = document.createElement('p')
    a.className = 'msg err'; a.textContent = `${what} Nothing was opened.`; b.textContent = next + ' '
    b.append(code === 'EFILEPIC' ? Object.assign(document.createElement('a'), { href: '/open/', id: 'to-open', textContent: 'Open what you got' }) : code === 'EANSWERS' ? Object.assign(document.createElement('a'), { href: '/feedback/', id: 'to-messages', textContent: 'Open Messages' }) : Object.assign(document.createElement('a'), { href: code === 'ELETTER' ? '/learn/problems/letter/#open' : '/learn/problems/#picture', textContent: 'What you can do', target: '_blank', rel: 'noopener' }))
    $('open-error').replaceChildren(a, b); show($('open-who'), false)
}
const begin = options => job.first === 'make' || location.pathname === SHARE ? start(options) : openStart(options)
function openStart(options) { clearReceived(); show($('open-who'), true); go('open', options) }

const unfinished = () => MAKER.includes(now) && (!!mine.made?.words || !!$('secret').value)
function busySending() {
    if (!unfinished()) return false
    say('notice', 'You are still sharing a secret. Finish that first, or open the picture in a new tab.'); toTop()
    return true
}
async function filePicture(file) {
    const b = new Uint8Array(await file.slice(0, 33).arrayBuffer().catch(() => new ArrayBuffer(0))); if (b.length < 33) return false
    const v = new DataView(b.buffer), w = v.getUint32(16), tall = v.getUint32(20)
    return [137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => b[i] === x) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR' && w >= 1000 && w <= 4096 && tall * 3 >= w * 4 - 6 && tall * 2 <= w * 3 + 4 && b[24] === 8 && (b[25] === 2 || b[25] === 6)
}
async function take(files, beside, { half = false } = {}) {
    if (busySending()) return
    if (!files.length && beside) { openStart({ focus: false }); try { return receive(fromText(beside)) } catch { /* it was changed on the way */ } }
    if (!files.length) return problem('EEMPTY')
    if (files.length === 2) { if (await take([files[0]], null, { half: true })) take([files[1]], null, { half: true }); return }
    if (files.length > 1) return problem('EMANY')
    openStart({ focus: false }); say('open-status', 'Reading the picture'); reading = true
    const turn = round
    await new Promise(ok => setTimeout(ok, 30))
    let bytes, code, picture
    try { picture = await loadPicture(files[0]); if (turn === round) { picture.show($('given'), 900); showGiven() } bytes = await readPicture(picture); code = { 'public-key': 'EPUBLIC', 'private-key': 'EPRIVATE', card: 'ESWAP', answer: 'ESWAP', letter: 'ELETTER' }[whatIs(bytes).kind] } catch (e) { code = e.code ?? 'EBROKEN' }
    if (picture && ['ENONE', 'EDAMAGED', 'EMORE'].includes(code) && Math.max(picture.width, picture.height) < 500) code = 'ESMALL'
    if (['EMORE', 'ENONE', 'EDAMAGED'].includes(code) && await filePicture(files[0])) code = 'EFILEPIC'
    picture?.close()
    if (turn !== round) return
    if (code) return problem(code)
    let { kind, sealed } = whatIs(bytes)
    if (half && kind !== 'part' && kind !== 'key') { (await import('./pair-hold.mjs')).forget(); return problem('EMANY') }
    if (kind === 'part' || kind === 'key') {
        const [P, hold] = await Promise.all([import('./pair.mjs'), import('./pair-hold.mjs')]); let r
        try { r = hold.give(P.which(bytes)) } catch (e) { return say('open-status', e.message) }
        if (r.waiting) { say('open-status', `${r.waiting} Choose the picture with the ${r.next} now, or paste or drop it here.`); return true }
        pairMark = r.joined.mark; if (!r.joined.inner) return receive(r.joined.sealed)
        if (r.joined.inner === 'access.') { hold.forget(); say('open-status', 'These two pictures are an access key for sending files. Give both to the page that opens pictures, /open/: this page passes no access key in two pictures on.'); return true }
        kind = r.joined.inner === 'file.' ? 'file' : 'access-key'; sealed = r.joined.sealed
    }
    if (!['access-key', 'file'].includes(kind)) return receive(bytes)
    if (kind === 'file') {
        if (!leaveNote(toText(sealed), kind, small($('given')))) return problem('EFILE')
        say('open-status', 'This picture opens a file. That is on another page, because this one can talk to nobody. Going there'); location.href = '/open/'; return
    }
    if (!leaveNote(toText(sealed), kind)) return problem('EACCESS')
    say('open-status', 'This is an access key for sending files. It opens in Settings, because this page can talk to nobody. Going there'); location.href = '/settings/'
}
async function takeGiven(got) { const files = await filesIn(got); if (!files.length && got.address) problem('EADDRESS'); else if (files.length || got.sealed || !got.text) take(files, got.sealed); else takeText(got.text) }
function takeText(text) {
    if (busySending()) return
    if (/(^|[\s#])s\.[\w-]{20}/.test(text)) receive(text); else problem('EEMPTY')
}
async function pasteButton() {
    let files = [], text = '', html = ''
    try {
        for (const item of await navigator.clipboard.read()) {
            const type = item.types.find(t => t.startsWith('image/'))
            if (type) files.push(await item.getType(type)); else for (const t of ['text/plain', 'text/html', 'text/uri-list']) if (item.types.includes(t)) { const x = await (await item.getType(t)).text(); if (t === 'text/html') html += x; else if (t === 'text/plain' || !text) text += x }
        }
    } catch { return problem('EDENIED') }
    if (!files.length && onlyAddress(html, text)) problem('EADDRESS'); else if (files.length || !text) take(files); else takeText(text)
}

function drawPaste(damaged, again) {
    say('paste-title', damaged ? 'This is not complete' : 'Open a secret')
    say('paste-damaged', !damaged ? '' : again ? 'This is still not the whole of it. Nothing was opened.' : 'A part of it was lost on the way. Nothing was opened.')
    say('paste-help', damaged ? 'You did nothing wrong. Go back to the message, and copy all of the encrypted text or the whole link. Then paste it here. If that does not help, ask the person who sent it to send it again.' : 'Paste the encrypted text that you got, or a link from before. It stays in your browser.')
}
const FOR_MESSAGES = /^answers\.\{/
function refuse(e, noun) {
    const again = !$('paste').hidden && !$('paste-damaged').hidden
    clearReceived({ keep: noun === 'picture' })
    if (e.code === 'EENDED') { say('ended-on', when(e.endsAt)); return go('ended') }
    if (noun === 'picture' && e.code === 'EDAMAGED') return problem('EDAMAGED')
    if (e.code === 'EDAMAGED' || e.code === 'EMARK') { drawPaste(true, again); return go('paste') }
    say('unknown-why', UNKNOWN[e.code] ?? 'It was made with another version of Send. Nothing was opened.')
    go('unknown')
}
function receive(input, noun = typeof input !== 'string' ? 'picture' : /#\s*s\./.test(input) ? 'link' : 'text', options) {
    let sealed, label
    try {
        sealed = typeof input !== 'string' ? input : find(input); label = inspect(sealed)
        if (label.ended) throw { code: 'EENDED', endsAt: label.endsAt }
    } catch (e) { return refuse(e, noun) }
    clearReceived({ keep: noun === 'picture' })
    if (label.opens === 'person') {
        if (noun === 'picture' && navigator.onLine && leaveNote(toText(sealed), 'person', small($('given')))) { go('open', { focus: false }); say('open-status', 'This one is for one person. It opens on the page that has your key. Going there'); location.href = '/open/'; return }
        if (noun === 'link') held = { pass: toText(sealed) }
        say('person-next', { link: 'Nothing was opened here. The secret goes along, still encrypted, inside your browser.', picture: 'Nothing was opened here. Choose the picture once more there: this page did not keep it.', text: 'Nothing was opened here. Paste the text once more there: this page did not keep it.' }[noun])
        return go('person')
    }
    held = { sealed, noun, opens: label.opens, endsAt: label.endsAt }
    if (label.opens === 'open') return openNow(options)
    go('ask')
}
let pairMark = null
async function openNow(options) {
    const { sealed, noun } = held, turn = round, m = pairMark; let got, error; pairMark = null
    try { got = await open(sealed); if (m && got.template !== m && !String(got.template ?? '').endsWith('-' + m)) error = { code: 'EPAIR' } } catch (e) { error = e }
    if (turn !== round) return
    if (error?.code === 'EOPEN') { go('ask', options); return say('ask-error', `It did not open. The ${noun} was changed on the way. Ask for a new one.`) }
    { const named = String(got?.template ?? '').replace(/-[a-hj-km-np-z2-9]{4}$/, ''); if (['access-key', 'file', 'key'].includes(named)) error = { code: named === 'access-key' ? 'ECARD' : 'EFILECARD' } }
    if (error) return refuse(error, noun)
    if (FOR_MESSAGES.test(got.text)) return problem('EANSWERS')
    if (got.template === 'feedback' && got.text.startsWith('feedback.')) return toFeedback(got.text, options)
    let from = null
    if (got.template === 'card-key') { try { const K = await import('./card-key.mjs'); from = await K.unpack(got.text); from.note = K.noteOf(from) } catch (e) { error = e } if (turn !== round) return; if (error) return refuse(error, noun); got = { ...got, template: CARD.id, text: from.text } }
    show($('copy-secret'), true); show($('hide'), true); show($('to-feedback-row'), false)
    go('read', options); held.text = got.text; drawSecret(got, false, m ? 'pair' : noun, from); drawVaultKey(got.template, false, m ? 'pair' : noun)
}
function toFeedback(text, options) {
    go('read', options); held.text = ''; say('read-label', 'This picture sets up feedback'); say('read-text', 'What you write there goes to whoever made this picture, and this page cannot tell who that is. Go on only if you know them.')
    show($('copy-secret'), false); show($('hide'), false); show($('to-feedback-row'), true)
    $('to-feedback').onclick = () => { if (leaveNote(text, 'feedback')) location.href = '/feedback/'; else say('read-status', 'This browser keeps no note for the next page, so it cannot go on.') }
}
function drawAsk() {
    const { noun, opens, endsAt } = held, locked = opens === 'passphrase'
    say('ask-until', endsAt ? `Our page opens this ${noun} until ${untilWords(endsAt, when)}.` : '')
    show($('ask-words'), locked); show($('ask-button'), locked); say('ask-button', 'Open')
}
async function openIt(event) {
    event.preventDefault()
    if ($('ask-button').disabled) return
    const turn = round
    if (!tidy($('phrase').value)) return wrong('phrase', 'ask-error', 'Type the passphrase. The sender has it.')
    right('phrase', 'ask-error'); busy($('ask-button'), true, 'Opening')
    const { sealed, noun } = held, typed = $('phrase').value, tries = [...new Set([tidy(typed), plain(typed)])].filter(Boolean)
    let got, error
    for (const passphrase of tries) {
        error = undefined
        try { got = await open(sealed, { passphrase }) } catch (e) { error = e }
        if (turn !== round) return
        if (error?.code !== 'EOPEN') break
    }
    busy($('ask-button'), false)
    if (error?.code === 'EOPEN') {
        say('ask-button', 'Try again')
        return wrong('phrase', 'ask-error', 'It did not open. Check each word, and the order, with the sender. If the sender made up their own passphrase, capitals and signs count too. If all of it is right, ask for a new picture.')
    }
    { const named = String(got?.template ?? '').replace(/-[a-hj-km-np-z2-9]{4}$/, ''); if (['access-key', 'file', 'key'].includes(named)) error = { code: named === 'access-key' ? 'ECARD' : 'EFILECARD' } }
    if (error) return refuse(error, noun)
    if (FOR_MESSAGES.test(got.text)) return problem('EANSWERS')
    go('read'); held.text = got.text
    drawSecret(got, true, noun); drawVaultKey(got.template, true, noun)
}
function drawSecret({ template: id, endsAt }, locked, noun, from = null) {
    const t = shownAs(id)
    say('read-label', t.opened); reveal(true)
    $('steps').replaceChildren(...t.steps.map(parts => {
        const li = document.createElement('li')
        li.append(...parts.map(p => { if (typeof p === 'string') return p; const a = document.createElement('a'); Object.assign(a, { href: p.href, textContent: p.text, target: '_blank', rel: 'noopener noreferrer' }); return a }))
        return li
    }))
    show($('read-steps'), t.steps.length > 0); const pair = noun === 'pair'
    const back = $('read-next-link'), letter = t === OPEN_LETTER; back.href = t === CARD ? '/tools/cards/' : letter ? '/use-cases/write-to-each-other/' : '/secret/share/'; back.textContent = t === CARD ? 'Make one back' : letter ? 'Write one back' : 'Send them something back'; show($('read-next'), true)
    { const pair = $('copy-secret').parentElement; back.classList.toggle('second', t !== CARD); $('copy-secret').classList.toggle('second', t === CARD); t === CARD ? pair.before($('read-next')) : $('read-status').after($('read-next')) }
    drawFrom(from)
    back.onclick = () => { if (letter || t === CARD) try { sessionStorage.setItem(`send.sgit.ai.${letter ? 'letter' : 'card'}-back`, letter ? '1' : JSON.stringify({ at: Date.now() })) } catch { /* the page opens on its button */ } if ((t === CARD || letter) && /^pt/.test(document.documentElement.lang) && !back.getAttribute('href').startsWith('/pt/')) back.href = `/pt${back.getAttribute('href')}` }
    say('read-open', locked ? '' : pair ? 'Anyone else who has both pictures can read it too.' : `Anyone else who has this ${noun} can read it too. So can the chat or e-mail service that carried it, unless the chat is end-to-end encrypted, and so can whoever has its backups.`)
    say('read-until', `${t.keep ?? 'Save it where you keep passwords. '}Our page opens ${pair ? 'these two pictures' : `this ${noun}`}${endsAt ? ` until ${untilWords(endsAt, when)},` : ''} for anyone who ${locked ? 'also has the passphrase' : pair ? 'has both' : 'has it'}.`)
}
function drawFrom(from) {
    for (const id of ['card-from', 'card-goes', 'card-number', 'card-problem', 'card-answer']) $(id)?.remove()
    show($('read-next-link'), true); if (!from) return
    const p = (id, cls, ...parts) => { const e = document.createElement('p'); e.id = id; e.className = cls; e.append(...parts); return e }, next = $('read-next')
    if (from.problem) { show(next, false); return next.before(p('card-problem', 'msg warn', 'The key in this card cannot be used, so you cannot answer it here.', ' ', from.problem)) }
    const name = document.createElement('strong'), number = document.createElement('details'), sum = document.createElement('summary'), digits = p('card-digits', 'mono', from.read.compare); name.textContent = from.read.name; name.translate = digits.translate = false
    sum.textContent = 'The number of this key'; number.id = 'card-number'; number.append(sum, digits, p('card-number-why', 'note', 'If it matters, compare it on a call. They find it under "Only I can open the answer", where they make a card.'))
    if (from.note) {
        const go = document.createElement('button'); go.type = 'button'; go.className = 'btn'; go.id = 'card-answer'; go.textContent = 'Make one back'; show($('read-next-link'), false); next.append(go)
        go.onclick = async () => { const { leave, NO_NOTE } = await import('./card-key.mjs'); if (leave(from.note)) location.href = (/^pt/.test(document.documentElement.lang) ? '/pt' : '') + '/tools/cards/'; else say('read-status', NO_NOTE) }
    }
    next.before(p('card-from', '', 'It says it is from ', name, '. ', 'Nobody checked that.'))
    next.after(p('card-goes', 'note', from.note ? 'Your answer goes back to the key that came with this card. Nothing else opens it.' : 'No key came with this card, so whoever has the picture of your answer can open it.'), number)
}
function dropVaultKey() { const c = document.getElementById('vault-key'); c?.forget(); c?.remove() }
async function drawVaultKey(template, locked, noun) {
    dropVaultKey()
    const plain = [$('read-text').parentElement, $('copy-secret').parentElement], turn = round, says = String(template ?? '').replace(/-[a-hj-km-np-z2-9]{4}$/, '') === SAYS_TEMPLATE.id
    for (const e of plain) show(e, !says)
    if (!says) return
    const { vaultKeyIn, vaultCard } = await import('./vault-card.mjs').catch(() => ({})), fields = turn === round && vaultKeyIn?.(template, held.text)
    if (turn !== round) return
    for (const e of plain) show(e, !fields)
    if (!fields) return
    $('read-text').textContent = ''
    $('copy-secret').parentElement.before(vaultCard(fields, { anyone: locked ? 'words' : noun === 'pair' ? 'pair' : noun }))
}
function reveal(on) { say('read-status', ''); say('read-text', on ? held.text : 'Hidden'); say('hide', on ? 'Hide' : 'Show') ; held.shown = on; showGiven() }

$('make-form').addEventListener('submit', e => { e.preventDefault(); feed(true) })
$('ask-form').addEventListener('submit', openIt)
$('paste-form').addEventListener('submit', e => {
    e.preventDefault()
    if (!$('pasted').value.trim()) return wrong('pasted', 'paste-error', 'Paste the text or the link first.')
    receive($('pasted').value)
})
$('templates').addEventListener('change', () => { drawTemplate(); drawNow() })
$('days-box').addEventListener('change', drawNow)
$('art-picker').addEventListener('change', drawNow)
$('kinds').addEventListener('change', drawKind)
$('secret').addEventListener('input', () => { drawCount(); feed() })
$('words').addEventListener('input', () => { drawWords(); feed() })
$('phrase').addEventListener('input', () => right('phrase', 'ask-error'))
$('lock').addEventListener('change', () => { drawLock(); right('words', 'words-error'); feed(true) })
$('with-address').addEventListener('change', drawNow)
const on = (id, f) => $(id).addEventListener('click', f)
const newTab = e => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey
doors?.addEventListener('click', e => {
    const a = e.target.closest('a'), to = a?.pathname; if (!to || a.lang || newTab(e)) return
    e.preventDefault()
    if (to === HOME) return openStart()
    if (mine.text === undefined || mine.made) start(); else if (now !== 'make') go('make')
})
on('person-link', e => { if (!newTab(e) && held.pass && !leaveNote(held.pass, 'person')) { e.preventDefault(); held = {}; say('person-next', 'Your browser keeps no notes for us. Go there, and paste your link once more.') } })
on('made-up', () => { $('secret').value = `${randomWords(2).join('-')}-${10 + randomBelow(90)}`; drawCount(); feed(true) })
on('other-words', () => { suggest(); feed(true) })
on('have-one', () => { clearReceived(); drawPaste(false); go('paste') })
on('have-picture', () => openStart())
on('to-open', () => openStart())
on('choose', () => $('file').click())
$('file').addEventListener('change', () => { const files = [...$('file').files]; if (files.length) takeGiven({ files }) })
window.sendEarly?.ready(f => takeGiven({ files: [...f] }))
on('paste-button', pasteButton)
on('share-picture', sharePicture)
on('copy-picture', copyPicture)
on('save-picture', savePicture)
$('block-box').addEventListener('toggle', () => { $('block').value = $('block-box').open && live.now()?.block || ''; say('block-status', '') })
on('copy-block', copyBlock)
on('copy-message', () => copy($('message').value, 'message-status', 'Message copied.', $('message')))
on('to-say', () => go('say'))
on('to-pair', toPair)
for (const half of ['part', 'key']) { on(`copy-${half}`, () => copyHalf(half)); on(`save-${half}`, () => saveHalf(half)) }
on('back-pair', () => back())
on('pair-done', () => { const m = mine.pair?.mark; clear(); mine.kept = `This page kept nothing. The two pictures${m ? ` of pair ${m}` : ''} may still be on this device, and in the chats and mails that you sent them by.`; go('done', { instead: true }) })
for (const id of ['back-link', 'back-open']) on(id, () => back())
for (const [id, kept] of [
    ['told', 'This page kept nothing, and the words are gone from it. If you copied or saved the picture, it may still be on this device. Without the words it does not open.'],
    ['open-done', `This page kept nothing. ${WHOLE} On a shared computer, delete the file, copy some other text now, and sign out of your chat.`],
]) on(id, () => { clear(); mine.kept = kept; go('done', { instead: true }) })
on('again', () => start({ instead: true }))
on('to-make', () => start())
on('copy-secret', () => { if (!held.shown) reveal(true); copy(held.text, 'read-status', 'Copied. It stays on your clipboard until you copy something else.', $('read-text')) })
on('hide', () => reveal(!held.shown))

const ONCE_MORE = 'That is one of our pictures. Please give it to this page once more: the page before this one did not keep it, and did not pass it on.'
function arrive(options) {
    const hash = location.hash
    if (hash) history.replaceState(hash === '#main' && now ? { step: now } : null, '', location.pathname + location.search)
    if (hash === '#main') return options && begin(options)
    if (hash === '#share') { if (!busySending()) start() }
    else if (hash.length > 1) receive(hash); else if (options) begin(options)
}
async function showNote(address) {
    const file = address && fromData(address), turn = held.sealed; if (!file || !turn) return
    try { const picture = await loadPicture(file); if (held.sealed === turn) { picture.show($('given'), 900); showGiven() } picture.close() } catch { /* then without it */ }
}
say('limit', `Up to ${LIMIT} bytes, so that the picture stays easy to read. A plain letter takes 1. A letter like é, or an emoji, takes more.`)
history.replaceState(null, ''); history.scrollRestoration = 'manual'
const SIGNAL = 'send.sgit.ai/take-the-note', inOpen = (() => { try { return window.parent !== window && window.parent === window.top && window.parent.location.origin === location.origin && /^\/(pt\/)?open\/$/.test(window.parent.location.pathname) } catch { return false } })()
const note = inOpen ? null : takeNote([...FROM, AGAIN])
if (window.top !== window.self && !inOpen) show($('framed'), true)
else {
    if (inOpen) addEventListener('message', e => {
        if (e.origin !== location.origin || e.source !== window.parent || e.data !== SIGNAL) return
        const n = takeNote([...FROM, AGAIN]); if (n?.sealed) { pairMark = n.mark ?? null; receive(n.sealed, n.noun, { instead: window.frameElement?.hasAttribute('data-auto-example') }); showNote(n.picture) }
    }), document.documentElement.dataset.waits = '1', document.documentElement.dataset.inOpen = '1'
    if (!note || location.hash.length > 1) arrive({ focus: false })
    else if (note.noun === AGAIN) { openStart({ focus: false }); say('notice', ONCE_MORE) }
    else { pairMark = note.mark ?? null; receive(note.sealed, note.noun); showNote(note.picture) }
    show($('paste-button'), !!navigator.clipboard?.read)
    const field = e => e.target.closest?.('textarea:not([readonly]), input[type=text]')
    const ours = e => !ownDrag && (mayHold(e.dataTransfer, true) || !field(e))
    let ownDrag = false; $('card').addEventListener('dragstart', e => { ownDrag = !e.defaultPrevented }); $('card').addEventListener('dragend', () => { ownDrag = false })
    const lit = on => document.body.classList.toggle('dropping', on)
    addEventListener('dragover', e => { if (ours(e)) { e.preventDefault(); if (mayHold(e.dataTransfer)) e.dataTransfer.dropEffect = 'copy'; lit(true) } })
    addEventListener('dragleave', e => { if (!e.relatedTarget) lit(false) })
    addEventListener('drop', e => {
        lit(false)
        if (!ours(e)) return
        e.preventDefault()
        takeGiven(given(e.dataTransfer))
    })
    addEventListener('paste', e => {
        const got = given(e.clipboardData)
        if (field(e) && (got.text || !(got.files.length || got.images.length || got.sealed))) return
        e.preventDefault(); takeGiven(got)
    })
    addEventListener('hashchange', () => arrive())
    addEventListener('popstate', e => {
        if (location.hash) return
        const f = then; then = null
        if (tooLong()) clearMine()
        shown(e.state?.step ?? (location.pathname === SHARE || job.first === 'make' ? 'make' : 'open')); f?.()
    })
    addEventListener('pagehide', e => {
        if (!e.persisted) return clear()
        live.uncover(); clearReceived(); leaveStep(); away()
    })
    addEventListener('pageshow', e => {
        if (!e.persisted) return
        const step = now, late = tooLong(); if (late) clearMine()
        now = null
        if (!MAKER.includes(step)) return begin({ focus: false, instead: true })
        shown(step, { focus: false })
        if (late) say('notice', 'You were away for more than ten minutes. This page has cleared your secret and the words.')
    })
}
getSoon()
